//! Desktop and Start Menu shortcuts. As in Hydra, a shortcut opens the game through the
//! launcher ("recomphub.exe --play <id>"), so the session is still timed.

use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

// The values travel in environment variables, so no path needs quoting inside the script.
const SCRIPT: &str = "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:RH_LNK); \
$s.TargetPath = $env:RH_TARGET; $s.Arguments = $env:RH_ARGS; \
$s.WorkingDirectory = $env:RH_WORKDIR; $s.IconLocation = $env:RH_ICON; \
$s.Description = $env:RH_DESC; $s.Save()";

/// Characters Windows does not allow in file names.
fn file_name(title: &str) -> String {
    title.chars().filter(|c| !r#"<>:"/\|?*"#.contains(*c)).collect::<String>().trim().to_string()
}

/// Names this program had before Shelfport; each installed in a folder of its own.
const OLD_FOLDERS: &[&str] = &["Black Flag", "RecompHUB"];

/// The program of an older install (".../Black Flag/recomphub.exe"), not this one.
pub fn is_old_copy(target: &Path, me: &Path) -> bool {
    let name_is = |p: &Path, n: &str| p.file_name().map(|f| f.to_string_lossy().eq_ignore_ascii_case(n)).unwrap_or(false);
    name_is(target, "recomphub.exe")
        && target.parent().map(|d| OLD_FOLDERS.iter().any(|o| name_is(d, o))).unwrap_or(false)
        && !target.as_os_str().eq_ignore_ascii_case(me.as_os_str())
}

// Every game shortcut on the desktop and in the Start menu that opens an older install now opens
// this one. Same test as is_old_copy, in PowerShell.
const RETARGET: &str = "$sh = New-Object -ComObject WScript.Shell; $n = 0; \
foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) { \
if (-not $d) { continue }; \
Get-ChildItem -LiteralPath $d -Filter *.lnk -Recurse -ErrorAction SilentlyContinue | ForEach-Object { \
$s = $sh.CreateShortcut($_.FullName); $t = $s.TargetPath; \
if ($t -and ([IO.Path]::GetFileName($t) -ieq 'recomphub.exe') -and (@('Black Flag','RecompHUB') -icontains [IO.Path]::GetFileName([IO.Path]::GetDirectoryName($t))) -and ($t -ine $env:RH_ME)) { \
if ($s.IconLocation -like ($t + '*')) { $s.IconLocation = $env:RH_ME + ',0' }; \
$s.TargetPath = $env:RH_ME; $s.WorkingDirectory = $env:RH_DIR; $s.Save(); $n++ } } }; $n";

/// Points the old shortcuts at this program; returns how many changed.
pub fn retarget_old() -> Result<u32, String> {
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    let out = std::process::Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", RETARGET])
        .env("RH_ME", &me)
        .env("RH_DIR", me.parent().unwrap_or(Path::new(".")))
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().parse().unwrap_or(0))
}

pub fn create(folder: &Path, title: &str, id: &str, icon: &Path) -> Result<PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    let lnk = folder.join(format!("{}.lnk", file_name(title)));
    let status = std::process::Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SCRIPT])
        .env("RH_LNK", &lnk)
        .env("RH_TARGET", &exe)
        .env("RH_ARGS", format!("--play {id}"))
        .env("RH_WORKDIR", exe.parent().unwrap_or(Path::new(".")))
        .env("RH_ICON", format!("{},0", icon.display()))
        .env("RH_DESC", format!("{title} (Shelfport)"))
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .map_err(|e| format!("Não consegui criar o atalho: {e}"))?;
    if !status.success() || !lnk.is_file() {
        return Err("O Windows não criou o atalho.".into());
    }
    Ok(lnk)
}

#[cfg(test)]
mod tests {
    #[test]
    fn only_the_old_copies_are_moved() {
        let me = std::path::Path::new(r"C:\Users\a\AppData\Local\Shelfport\recomphub.exe");
        let old = |p: &str| super::is_old_copy(std::path::Path::new(p), me);
        assert!(old(r"C:\Users\a\AppData\Local\Black Flag\recomphub.exe"));
        assert!(old(r"D:\Programas\RecompHUB\RECOMPHUB.EXE"));
        assert!(!old(r"C:\Users\a\AppData\Local\Shelfport\recomphub.exe"));
        assert!(!old(r"C:\Jogos\Black Flag\outro.exe"));
        assert!(!old(r"C:\Jogos\Outro\recomphub.exe"));
    }

    #[test]
    fn titles_become_valid_file_names() {
        assert_eq!(super::file_name("The Legend of Zelda: Majora's Mask"), "The Legend of Zelda Majora's Mask");
        assert_eq!(super::file_name(r" a/b\c?*<>| "), "abc");
    }
}
