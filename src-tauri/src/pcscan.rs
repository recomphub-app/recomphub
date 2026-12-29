//! "Procurar jogos numa pasta": PC games already installed in a folder the player points at.
//! Only looks at names and sizes: nothing found here is opened, and nothing leaves the PC.
//! The player picks from the list what goes to the library.

use std::path::{Path, PathBuf};

use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FoundGame {
    pub title: String,
    pub dir: PathBuf,
    /// The programs that may be the game, inside `dir`, the likeliest first.
    pub exes: Vec<String>,
}

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Scan {
    pub games: Vec<FoundGame>,
    /// Folders with only an installer inside: the game was not installed yet.
    pub installers: Vec<String>,
    /// The folder was too big to be looked at whole.
    pub cut: bool,
}

/// Folders looked at in one search, so pointing at a whole disk still ends.
const MAX_DIRS: usize = 6000;
const MAX_CHOICES: usize = 8;
/// How deep a game's folder may be: the folder, a category, one more.
const MAX_LEVEL: usize = 3;

/// Where games keep their program when it is not at the top.
const PROGRAM_DIRS: &[&str] = &["bin", "bin32", "bin64", "binaries", "win32", "win64", "win_x64", "x64", "x86", "x86_64", "game", "retail", "release", "shipping", "system", "exe", "app", "build"];

/// Folders that never hold the game itself.
const SKIP_DIRS: &[&str] = &[
    "windows", "program files", "program files (x86)", "programdata", "users", "system volume information", "recovery", "perflogs",
    "redist", "_redist", "_commonredist", "commonredist", "redistributables", "directx", "dotnet", "vcredist", "__installer", "installer",
    "support", "engine", "easyanticheat", "battleye", "md5", "tools", "crack", "nodvd", "mono", "monobleedingedge", "steamapps", "node_modules",
];

fn helper_dir(name: &str) -> bool {
    let n = name.to_lowercase();
    n.starts_with('.') || n.starts_with('$') || SKIP_DIRS.contains(&n.as_str())
}

/// Only letters and digits, to compare a program's name with its folder's.
fn plain(s: &str) -> String {
    s.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

fn installer(name: &str) -> bool {
    let n = plain(name);
    n == "install" || n == "installer" || n.starts_with("setup") || n.ends_with("setup")
}

/// Programs that come along with a game: installers, crash reporters, anti-cheat...
fn helper_exe(name: &str) -> bool {
    let n = plain(name);
    const PARTS: &[&str] = &[
        "unins", "redist", "dxwebsetup", "dxsetup", "directx", "dotnet", "crashhandler", "crashreport", "crashpad", "crashsender", "bugsplat", "bugreport",
        "quicksfv", "anticheat", "battleye", "bootstrap", "touchup", "cleanup", "helper", "subprocess", "prereq", "webview", "steamerrorreporter",
    ];
    const STARTS: &[&str] = &["eac", "beservice", "ndp4", "oalinst", "physx", "cefprocess", "unitycrash", "vcredist"];
    const WHOLE: &[&str] = &["update", "updater", "patcher", "patch", "config", "configuration", "settings", "register", "language", "languageselector", "server", "dedicatedserver", "editor", "cmd", "7z", "ffmpeg", "python"];
    installer(name) || PARTS.iter().any(|p| n.contains(p)) || STARTS.iter().any(|p| n.starts_with(p)) || WHOLE.contains(&n.as_str())
}

/// How much a program's name looks like the folder's: 3 the same, 2 one inside the other,
/// 1 its initials.
fn likeness(exe: &str, folder: &str) -> u8 {
    let (e, f) = (plain(exe), plain(folder));
    if e.is_empty() || f.is_empty() {
        return 0;
    }
    if e == f {
        return 3;
    }
    if (e.len() >= 3 && f.contains(&e)) || (f.len() >= 3 && e.contains(&f)) {
        return 2;
    }
    let initials: String = folder.split(|c: char| !c.is_alphanumeric()).filter_map(|w| w.chars().next()).flat_map(char::to_lowercase).collect();
    u8::from(initials.len() >= 2 && e.starts_with(&initials))
}

/// The game's name from its folder: no [notes], no version, dots and underscores as spaces.
pub fn title_of(folder: &str) -> String {
    let mut out = String::new();
    let mut depth = 0i32;
    for c in folder.chars() {
        match c {
            '[' | '(' | '{' => depth += 1,
            ']' | ')' | '}' => depth = (depth - 1).max(0),
            _ if depth > 0 => {}
            '_' => out.push(' '),
            '.' if !folder.contains(' ') => out.push(' '),
            _ => out.push(c),
        }
    }
    let mut words: Vec<&str> = Vec::new();
    for w in out.split_whitespace() {
        // "v1.2.3" and what follows it is about the copy, not the name.
        let digits = w.strip_prefix(['v', 'V']).unwrap_or("");
        if !words.is_empty() && digits.starts_with(|c: char| c.is_ascii_digit()) && digits.chars().all(|c| c.is_ascii_alphanumeric() || c == '.') {
            break;
        }
        words.push(w);
    }
    let title = words.join(" ").trim_matches([' ', '-', ',']).to_string();
    if title.is_empty() { folder.trim().to_string() } else { title }
}

struct Listing {
    exes: Vec<(String, u64)>,
    dirs: Vec<(String, PathBuf)>,
}

fn list(dir: &Path) -> Listing {
    let mut out = Listing { exes: Vec::new(), dirs: Vec::new() };
    let Ok(read) = std::fs::read_dir(dir) else { return out };
    for e in read.flatten() {
        // A link could lead out of the folder, or around in circles.
        let Ok(kind) = e.file_type() else { continue };
        let name = e.file_name().to_string_lossy().to_string();
        if kind.is_dir() {
            out.dirs.push((name, e.path()));
        } else if kind.is_file() && name.to_lowercase().ends_with(".exe") {
            out.exes.push((name, e.metadata().map(|m| m.len()).unwrap_or(0)));
        }
    }
    out.dirs.sort_by_key(|(n, _)| n.to_lowercase());
    out
}

fn stem(exe: &str) -> &str {
    let file = exe.rsplit('\\').next().unwrap_or(exe);
    file.get(..file.len().saturating_sub(4)).unwrap_or(file)
}

/// The programs inside `dirs` that are where games keep them (bin\x64...), as paths from the game's folder.
fn inner_programs(dirs: &[(String, PathBuf)], prefix: &str, depth: usize, left: &mut usize, out: &mut Vec<(String, u64)>) {
    for (name, path) in dirs {
        if !PROGRAM_DIRS.contains(&name.to_lowercase().as_str()) || *left == 0 {
            continue;
        }
        *left -= 1;
        let inside = list(path);
        let here = format!("{prefix}{name}\\");
        out.extend(inside.exes.into_iter().filter(|(n, _)| !helper_exe(stem(n))).map(|(n, s)| (format!("{here}{n}"), s)));
        if depth > 1 {
            inner_programs(&inside.dirs, &here, depth - 1, left, out);
        }
    }
}

fn look(dir: &Path, name: &str, level: usize, itself: bool, left: &mut usize, scan: &mut Scan) {
    if *left == 0 {
        scan.cut = true;
        return;
    }
    *left -= 1;
    let here = list(dir);
    if itself {
        let mut exes: Vec<(String, u64)> = here.exes.iter().filter(|(n, _)| !helper_exe(stem(n))).cloned().collect();
        if exes.is_empty() {
            inner_programs(&here.dirs, "", 3, left, &mut exes);
        }
        if !exes.is_empty() {
            // The name first, then the game before its launcher, then the biggest program.
            exes.sort_by_key(|(n, size)| {
                let s = stem(n);
                std::cmp::Reverse((likeness(s, name), !plain(s).contains("launcher"), *size))
            });
            scan.games.push(FoundGame { title: title_of(name), dir: dir.to_path_buf(), exes: exes.into_iter().take(MAX_CHOICES).map(|(n, _)| n).collect() });
            return;
        }
        if here.exes.iter().any(|(n, _)| installer(stem(n))) {
            scan.installers.push(title_of(name));
            return;
        }
    }
    if level == 0 {
        return;
    }
    for (n, p) in here.dirs.iter().filter(|(n, _)| !helper_dir(n)) {
        look(p, n, level - 1, true, left, scan);
    }
}

/// The games in `root`. `root_is_game`: the folder may itself be one game (not a disk, nor
/// the Desktop, where a loose program is not a game's folder).
pub fn scan(root: &Path, root_is_game: bool) -> Scan {
    let mut out = Scan::default();
    let mut left = MAX_DIRS;
    let name = root.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    look(root, &name, MAX_LEVEL, root_is_game && !name.is_empty(), &mut left, &mut out);
    out.games.sort_by_key(|g| g.title.to_lowercase());
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str, files: &[(&str, usize)]) -> PathBuf {
        let root = std::env::temp_dir().join(format!("shelfport-pcscan-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        for (f, size) in files {
            let p = root.join(f);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, vec![0u8; *size]).unwrap();
        }
        root
    }

    #[test]
    fn finds_the_game_among_its_helpers() {
        let root = folder("helpers", &[
            (r"DreamWorks Shrek 2 Remastered\BugSplatMonitor.exe", 60),
            (r"DreamWorks Shrek 2 Remastered\Shrek.exe", 70),
            (r"DreamWorks Shrek 2 Remastered\unins000.exe", 90),
            (r"DreamWorks Shrek 2 Remastered\_Redist\vc_redist.x64.exe", 250),
            (r"INAZUMA ELEVEN - Victory Road\EACLauncher.exe", 40),
            (r"INAZUMA ELEVEN - Victory Road\GameBootstrapper.exe", 26),
            (r"INAZUMA ELEVEN - Victory Road\nie.exe", 300),
            (r"INAZUMA ELEVEN - Victory Road\EasyAntiCheat\EasyAntiCheat_EOS_Setup.exe", 10),
        ]);
        let s = scan(&root, true);
        let got: Vec<(&str, Vec<&str>)> = s.games.iter().map(|g| (g.title.as_str(), g.exes.iter().map(String::as_str).collect())).collect();
        assert_eq!(got, vec![("DreamWorks Shrek 2 Remastered", vec!["Shrek.exe"]), ("INAZUMA ELEVEN - Victory Road", vec!["nie.exe"])]);
        assert!(s.installers.is_empty() && !s.cut);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn looks_in_categories_and_in_the_usual_program_folders() {
        let root = folder("deep", &[
            (r"RPG\The Game\bin\x64\thegame.exe", 50),
            (r"RPG\The Game\bin\x64\crashpad_handler.exe", 90),
            (r"Corrida\Pista\Pista.exe", 5),
            (r"Corrida\Pista\PistaLauncher.exe", 50),
            (r"Fotos\leia.txt", 5),
        ]);
        let s = scan(&root, true);
        assert_eq!(s.games.len(), 2);
        assert_eq!(s.games[0].exes, vec!["Pista.exe", "PistaLauncher.exe"]);
        assert_eq!(s.games[1].title, "The Game");
        assert_eq!(s.games[1].exes, vec![r"bin\x64\thegame.exe"]);
        // Pointing at the game's own folder works too.
        assert_eq!(scan(&root.join("RPG").join("The Game"), true).games.len(), 1);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn an_installer_is_not_a_game() {
        let root = folder("installer", &[(r"Jogo Novo [nota]\setup.exe", 5), (r"Jogo Novo [nota]\dados-01.bin", 50), ("solto.exe", 5)]);
        let s = scan(&root, false);
        assert!(s.games.is_empty());
        assert_eq!(s.installers, vec!["Jogo Novo"]);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn names_come_out_clean() {
        assert_eq!(title_of("Hollow.Knight.v1.5.78"), "Hollow Knight");
        assert_eq!(title_of("Stardew_Valley (64-bit) [PT-BR]"), "Stardew Valley");
        assert_eq!(title_of("Dr. Mario World v2"), "Dr. Mario World");
        assert_eq!(title_of("V Rising"), "V Rising");
        assert_eq!(title_of("[nota]"), "[nota]");
        assert_eq!(likeness("tw3", "The Witcher 3"), 1);
    }
}
