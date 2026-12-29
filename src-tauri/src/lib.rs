mod achievements;
mod autosave;
mod captures;
mod carry;
mod catalog;
mod catalog_sync;
mod community;
mod community_art;
mod diagnose;
mod emu;
mod exe_icon;
mod facts;
mod covers;
mod files;
mod fps;
mod github;
mod history;
mod install;
mod library;
mod ludusavi;
mod manifest;
mod meta;
mod mods;
mod pad;
mod pcinfo;
mod pcscan;
mod play;
mod precheck;
mod profiles;
mod ra;
mod reg;
mod roms;
mod saves;
mod i18n;
mod shortcut;
mod steam;
mod sync;
mod steam_ach;
mod stores;
mod tray;

use base64::Engine;
use serde::Serialize;
use std::collections::{BTreeMap, HashMap, HashSet, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use catalog::GameDef;
use files::FilesStatus;
use github::Release;
use library::Library;

pub struct AppState {
    pub library: Mutex<Library>,
    pub library_path: PathBuf,
    pub latest: Mutex<HashMap<String, Release>>,
    pub sessions: Mutex<play::Sessions>,
    pub installing: Mutex<HashSet<String>>,
    /// Game page to show, asked for by a shortcut before the page loaded.
    pub pending_open: Mutex<Option<String>>,
    pub settings: Mutex<covers::Settings>,
    pub settings_path: PathBuf,
    pub covers: covers::Dirs,
    /// Where Shelfport installs ports; only folders under it are ever deleted.
    pub games_root: PathBuf,
    /// Saves moved out of uninstalled ports, one folder per port id.
    pub pending_root: PathBuf,
    /// Dated .zip files from "Backup dos saves".
    pub backups_root: PathBuf,
    /// Automatic backups, one folder per game (autosave.rs).
    pub auto_root: PathBuf,
    /// Aba Comunidade cache (community.json).
    pub community_path: PathBuf,
    /// SteamGridDB and IGDB lookups (meta/<id>.json and pictures).
    pub meta_dir: PathBuf,
    /// One record per play session (history.json).
    pub history: Mutex<history::History>,
    pub history_path: PathBuf,
    /// Players on this PC (profiles.rs); progress of the inactive ones in profiles_dir.
    pub profiles: Mutex<profiles::Profiles>,
    pub profiles_path: PathBuf,
    pub profiles_dir: PathBuf,
    /// Unlocked achievements, one file per profile.
    pub achievements_dir: PathBuf,
    /// RetroAchievements cache: game list, progress per profile, badges.
    pub ra_dir: PathBuf,
    /// Steam achievement icons, downloaded once.
    pub steam_icons: PathBuf,
    /// Central de Mods: Thunderstore lists, installed packages, profile choices, collections.
    pub mods_dir: PathBuf,
    /// Notices waiting for the window over the game.
    pub overlay_queue: Mutex<VecDeque<Notice>>,
    /// Emuladores: emulators installed or found, games folders, choices (emulators.json).
    pub emu: Mutex<emu::State>,
    pub emu_path: PathBuf,
    /// Files the last search could not tell apart, waiting for the player to pick a console.
    pub emu_unknown: Mutex<Vec<roms::Unknown>>,
    /// Disc lists (.m3u) made for multi-disc games.
    pub m3u_dir: PathBuf,
}

/// Everything the interface shows about one game.
#[derive(Serialize)]
struct GameView {
    id: String,
    /// "port" (from the catalog) or "pc_game" (added by the player)
    kind: &'static str,
    title: String,
    family: &'static str,
    port_name: String,
    port_authors: String,
    project_url: String,
    /// Community port: its GitHub repository.
    repo: Option<String>,
    needs: &'static str,
    files_help: &'static str,
    files_kind: &'static str,
    requirements: &'static str,
    guide: &'static [String],
    guide_links: &'static [catalog::GuideLink],
    tags: Vec<String>,
    /// The catalog's own tags (platform, genre), for the Descobrir tab.
    catalog_tags: &'static [String],
    /// "not_installed", "needs_files", "ready", "starting", "running" or "installing"
    status: &'static str,
    /// Unix time the running session started.
    session_started: Option<u64>,
    in_library: bool,
    install_dir: Option<String>,
    version: Option<String>,
    latest_version: Option<String>,
    update_available: bool,
    /// The player turned off "versão nova" notices for this port.
    ignore_updates: bool,
    /// Release tag the player chose to skip.
    skipped_version: Option<String>,
    /// Installed by Shelfport, the folder is there, but the port's files are not: usually the
    /// antivirus removed them.
    lost_files: bool,
    /// The drive ("E:") the game is on, when it is not connected now: the game is not gone.
    drive_off: Option<String>,
    /// Installed by Shelfport (it may uninstall it), not added from the player's folder.
    installed_by_hub: bool,
    /// Saves kept from an uninstall, waiting for the next install.
    pending_saves: bool,
    favorite: bool,
    hidden: bool,
    launch_args: String,
    env: Vec<library::EnvVar>,
    run_as_admin: bool,
    /// Central de Mods available (Thunderstore community).
    has_mods: bool,
    /// library::Completion as text ("none", "playing", "beaten"…).
    completion: library::Completion,
    play_count: u32,
    notes: String,
    /// PC store the game was found in ("Steam", "Epic Games", "GOG"); None otherwise.
    store: Option<&'static str>,
    /// "Onde eu parei": the note left when the game last closed.
    resume: Option<library::ResumeNote>,
    /// The active profile's picture behind the game in the Modo TV.
    background: Option<String>,
    files: Option<FilesStatus>,
    total_seconds: u64,
    last_played: Option<u64>,
    cover: Option<String>,
    /// Where the cover came from: "custom", "own_files", "downloaded", "api" or none.
    cover_source: Option<&'static str>,
    /// A PC game's program icon, shown when there is no cover.
    icon: Option<String>,
    /// Emulated game: its console (emu::SYSTEMS id).
    system: Option<&'static str>,
    /// Emulated game: the name of the emulator that opens it.
    emulator: Option<String>,
    /// Port whose project GitHub says is gone (deleted, private or blocked): the game page says
    /// so calmly, and there are no update notices.
    gone: Option<github::Gone>,
}

/// The cover shown for a game, in order: the player's choice, their own files, a download.
/// The cover shown for a game, in order of preference, and where it came from.
fn cover_file(state: &AppState, id: &str, own: Option<PathBuf>) -> Option<(PathBuf, &'static str)> {
    // The active profile's own cover comes first (Perfil > Minhas capas).
    profile_cover(state, id)
        .map(|p| (p, "profile"))
        .or_else(|| covers::find(&state.covers.custom, id).map(|p| (p, "custom")))
        .or_else(|| own.map(|p| (p, "own_files")))
        .or_else(|| covers::find(&state.covers.downloaded, id).map(|p| (p, "downloaded")))
        .or_else(|| meta::image(&state.meta_dir, id, "cover").map(|p| (p, "api")))
}

fn pick_cover(state: &AppState, id: &str, own: Option<PathBuf>) -> (Option<String>, Option<&'static str>) {
    match cover_file(state, id, own) {
        Some((p, source)) => (cover_url(state, &p), Some(source)),
        None => (None, None),
    }
}

/// A cover for the lists: its small copy when there is one (covers::thumb), the file itself
/// the first time.
fn cover_url(state: &AppState, path: &Path) -> Option<String> {
    match covers::thumb(&state.covers.thumbs, path) {
        Some(bytes) => Some(format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes))),
        None => data_url(path),
    }
}

fn data_url(path: &Path) -> Option<String> {
    let mime = match path.extension()?.to_str()?.to_lowercase().as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "svg" => "image/svg+xml",
        "webp" => "image/webp",
        _ => return None,
    };
    let bytes = std::fs::read(path).ok()?;
    Some(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
}

/// Modification time of the port's program, for copies added from a folder (no known tag).
fn modified(path: &Path) -> Option<u64> {
    let t = std::fs::metadata(path).ok()?.modified().ok()?;
    t.duration_since(std::time::UNIX_EPOCH).ok().map(|d| d.as_secs())
}

fn drive_off_text(drive: &str) -> String {
    format!("O disco {drive}, onde este jogo está, não está conectado. Ligue o disco e tente de novo.")
}

fn view(state: &AppState, game: &'static GameDef) -> GameView {
    let entry = state.library.lock().unwrap().games.get(game.id.as_str()).cloned();
    let latest = state.latest.lock().unwrap().get(game.id.as_str()).cloned();
    let (running, launching, session_started) = {
        let s = state.sessions.lock().unwrap();
        (s.is_running(game.id.as_str()), s.is_launching(game.id.as_str()), s.started(game.id.as_str()))
    };
    let installing = state.installing.lock().unwrap().contains(game.id.as_str());

    let dir = entry.as_ref().map(|e| PathBuf::from(&e.install_dir));
    let installed = dir.as_deref().map(|d| game.matches(d)).unwrap_or(false);
    let files = dir.as_deref().filter(|_| installed).map(|d| files::status(game, d));

    let update_available = match (&entry, &latest, installed) {
        (Some(e), Some(l), true) if !e.ignore_updates && e.skipped_version.as_ref() != Some(&l.tag) => match &e.version {
            Some(v) => v != &l.tag,
            // Added from a folder: newer if the release came out a day after the copy's program.
            None => modified(&dir.as_ref().unwrap().join(game.program_in(dir.as_ref().unwrap())))
                .map(|m| l.published > m + 86_400)
                .unwrap_or(false),
        },
        _ => false,
    };
    let gone = entry.as_ref().and_then(|e| e.gone);
    let update_available = update_available && gone.is_none();

    let (cover, cover_source) = pick_cover(state, &game.id, files::cover(game, dir.as_deref().filter(|_| installed)));

    let status = if installing {
        "installing"
    } else if running {
        "running"
    } else if launching {
        "starting"
    } else if !installed {
        "not_installed"
    } else if files.as_ref().map(|f| f.ok).unwrap_or(false) {
        "ready"
    } else {
        "needs_files"
    };

    GameView {
        id: game.id.to_string(),
        kind: "port",
        title: game.title.to_string(),
        family: game.family.as_str(),
        port_name: game.port_name.clone(),
        port_authors: game.port_authors.clone(),
        project_url: game.project_url.clone(),
        repo: None,
        needs: game.needs.as_str(),
        files_help: game.files_help.as_str(),
        files_kind: game.files_kind(),
        requirements: game.requirements.as_str(),
        guide: &game.guide,
        guide_links: &game.guide_links,
        catalog_tags: &game.tags,
        tags: entry.as_ref().map(|e| e.tags.clone()).unwrap_or_default(),
        status,
        session_started,
        in_library: entry.is_some(),
        install_dir: entry.as_ref().map(|e| e.install_dir.clone()),
        version: entry.as_ref().and_then(|e| e.version.clone()),
        latest_version: latest.map(|l| l.tag),
        update_available,
        files,
        total_seconds: entry.as_ref().map(|e| e.total_seconds).unwrap_or(0),
        last_played: entry.as_ref().and_then(|e| e.last_played),
        cover,
        cover_source,
        icon: None,
        ignore_updates: entry.as_ref().map(|e| e.ignore_updates).unwrap_or(false),
        skipped_version: entry.as_ref().and_then(|e| e.skipped_version.clone()),
        lost_files: !installed
            && dir.as_deref().map(|d| d.is_dir() && d.starts_with(&state.games_root)).unwrap_or(false),
        drive_off: dir.as_deref().filter(|_| status == "not_installed").and_then(library::drive_off),
        installed_by_hub: entry.as_ref().map(|e| e.version.is_some() && Path::new(&e.install_dir).starts_with(&state.games_root)).unwrap_or(false),
        pending_saves: state.pending_root.join(&game.id).is_dir(),
        favorite: entry.as_ref().map(|e| e.favorite).unwrap_or(false),
        hidden: entry.as_ref().map(|e| e.hidden).unwrap_or(false),
        launch_args: entry.as_ref().map(|e| e.launch_args.clone()).unwrap_or_default(),
        env: entry.as_ref().map(|e| e.env.clone()).unwrap_or_default(),
        run_as_admin: entry.as_ref().map(|e| e.run_as_admin).unwrap_or(false),
        has_mods: game.mods.is_some(),
        completion: entry.as_ref().map(|e| e.completion).unwrap_or_default(),
        play_count: entry.as_ref().map(|e| e.play_count).unwrap_or(0),
        notes: entry.as_ref().map(|e| e.notes.clone()).unwrap_or_default(),
        store: None,
        resume: entry.as_ref().and_then(|e| e.resume.clone()),
        background: profile_background(state, game.id.as_str()),
        system: None,
        emulator: None,
        gone,
    }
}

/// A PC game the player added: Shelfport only opens it and times it.
fn view_pc(state: &AppState, id: &str, entry: &library::Entry) -> GameView {
    let (running, launching, session_started) = {
        let s = state.sessions.lock().unwrap();
        (s.is_running(id), s.is_launching(id), s.started(id))
    };
    let community = entry.kind == library::EntryKind::Community;
    let installing = state.installing.lock().unwrap().contains(id);
    let exe = pc_exe(entry);
    // Steam keeps the game's library art on this PC.
    let store_cover = (entry.store.as_deref() == Some("steam")).then(|| id.strip_prefix("steam-").and_then(stores::steam_cover_for)).flatten();
    let (cover, cover_source) = pick_cover(state, id, store_cover);
    // A game the store opens only needs its folder; the store knows the program.
    let store_ready = entry.launch_url.is_some() && Path::new(&entry.install_dir).is_dir();
    let status = if installing {
        "installing"
    } else if running {
        "running"
    } else if launching {
        "starting"
    } else if (store_ready || exe.as_deref().map(Path::is_file).unwrap_or(false)) && needs_copy(entry) {
        "needs_copy"
    } else if store_ready || exe.as_deref().map(Path::is_file).unwrap_or(false) {
        "ready"
    } else if community && entry.exe.is_none() {
        "needs_exe"
    } else {
        "missing"
    };
    let repo = entry.repo.clone().filter(|_| community);
    let latest = repo.as_ref().and_then(|_| state.latest.lock().unwrap().get(id).map(|r| r.tag.clone()));
    let installed_by_hub = community && Path::new(&entry.install_dir).starts_with(&state.games_root);
    GameView {
        id: id.to_string(),
        kind: if community { "community" } else { "pc_game" },
        title: entry.title.clone().unwrap_or_else(|| "Jogo sem nome".into()),
        family: if community { "Comunidade" } else { entry.store.as_deref().map(stores::store_name).unwrap_or("PC") },
        port_name: repo.as_ref().and_then(|r| r.split('/').nth(1)).unwrap_or("").to_string(),
        port_authors: repo.as_ref().and_then(|r| r.split('/').next()).unwrap_or("").to_string(),
        project_url: repo.as_ref().map(|r| format!("https://github.com/{r}")).unwrap_or_default(),
        repo: repo.clone(),
        needs: "",
        files_help: "",
        files_kind: "",
        requirements: "",
        guide: &[],
        guide_links: &[],
        catalog_tags: &[],
        tags: entry.tags.clone(),
        status,
        session_started,
        in_library: true,
        install_dir: if community { Some(entry.install_dir.clone()) } else { exe.map(|p| p.display().to_string()).or_else(|| entry.store.as_ref().map(|_| entry.install_dir.clone())) },
        version: entry.version.clone().filter(|_| community),
        update_available: !entry.ignore_updates
            && entry.gone.is_none()
            && latest.is_some()
            && latest != entry.version
            && latest != entry.skipped_version
            && !matches!(status, "installing" | "running" | "starting"),
        latest_version: latest,
        files: None,
        total_seconds: entry.total_seconds,
        last_played: entry.last_played,
        cover,
        cover_source,
        icon: covers::find(&state.covers.icons, id).and_then(|p| data_url(&p)),
        ignore_updates: entry.ignore_updates,
        skipped_version: entry.skipped_version.clone(),
        lost_files: community && status == "missing" && Path::new(&entry.install_dir).is_dir(),
        drive_off: (status == "missing").then(|| library::drive_off(Path::new(&entry.install_dir))).flatten(),
        installed_by_hub,
        pending_saves: state.pending_root.join(id).is_dir(),
        favorite: entry.favorite,
        hidden: entry.hidden,
        launch_args: entry.launch_args.clone(),
        env: entry.env.clone(),
        run_as_admin: entry.run_as_admin,
        has_mods: false,
        completion: entry.completion,
        play_count: entry.play_count,
        notes: entry.notes.clone(),
        store: entry.store.as_deref().map(stores::store_name),
        resume: entry.resume.clone(),
        background: profile_background(state, id),
        system: None,
        emulator: None,
        gone: entry.gone.filter(|_| community),
    }
}

/// The port's file asks for the player's copy and it is not picked yet.
fn needs_copy(entry: &library::Entry) -> bool {
    match port_manifest(entry) {
        Some((_, Ok(m))) => manifest_starts(entry, &m) && !m.missing(&entry.picked).is_empty(),
        _ => false,
    }
}

/// The port's own recomplauncher.json (manifest.rs): where it is and what it says. Only for
/// ports and PC games (not store games, not emulated ones).
fn port_manifest(entry: &library::Entry) -> Option<(PathBuf, Result<manifest::Manifest, String>)> {
    if entry.launch_url.is_some() || matches!(entry.kind, library::EntryKind::Emulated) {
        return None;
    }
    let dir = Path::new(&entry.install_dir);
    let path = manifest::locate(dir, entry.exe.as_deref())?;
    let read = manifest::read(&path);
    Some((path, read))
}

/// The file's `start` applies: a community port, or a PC game whose chosen program is the
/// file's (a catalog port keeps the catalog's way to start).
fn manifest_starts(entry: &library::Entry, m: &manifest::Manifest) -> bool {
    let dir = Path::new(&entry.install_dir);
    let Some(program) = m.program(dir) else { return false };
    match entry.kind {
        library::EntryKind::Community => true,
        library::EntryKind::PcGame => entry.exe.as_deref().map(|e| e.replace('/', "\\").eq_ignore_ascii_case(&program.replace('/', "\\"))).unwrap_or(true),
        _ => false,
    }
}

fn pc_exe(entry: &library::Entry) -> Option<PathBuf> {
    entry.exe.as_ref().map(|e| Path::new(&entry.install_dir).join(e))
}

/// Any game the interface can ask about: a catalog port or a PC game in the library.
fn view_any(state: &AppState, id: &str) -> Result<GameView, String> {
    if let Some(game) = catalog::get(id) {
        return Ok(view(state, game));
    }
    let entry = state.library.lock().unwrap().games.get(id).cloned();
    match entry {
        Some(e) if e.kind != library::EntryKind::Port => Ok(view_entry(state, id, &e)),
        _ => Err("Este jogo não está mais na biblioteca.".into()),
    }
}

fn game_or_err(id: &str) -> Result<&'static GameDef, String> {
    catalog::get(id).ok_or_else(|| format!("Jogo desconhecido: {id}"))
}

fn save(state: &AppState) -> Result<(), String> {
    state.library.lock().unwrap().save(&state.library_path)
}

/// The whole cover, for the game page (the lists carry a small copy).
#[tauri::command(async)]
fn game_cover(app: AppHandle, id: String) -> Option<String> {
    let state = app.state::<AppState>();
    let dir = state.library.lock().unwrap().games.get(&id).map(|e| PathBuf::from(&e.install_dir));
    let own = catalog::get(&id)
        .and_then(|g| files::cover(g, dir.as_deref()))
        .or_else(|| id.strip_prefix("steam-").and_then(stores::steam_cover_for));
    let found = cover_file(&state, &id, own).and_then(|(p, _)| data_url(&p));
    found
}

#[tauri::command(async)]
fn get_library(app: AppHandle) -> Vec<GameView> {
    let state = app.state::<AppState>();
    let mut list: Vec<GameView> = catalog::games().iter().map(|g| view(&state, g)).collect();
    let pc: Vec<(String, library::Entry)> = state
        .library
        .lock()
        .unwrap()
        .games
        .iter()
        .filter(|(_, e)| e.kind != library::EntryKind::Port)
        .map(|(id, e)| (id.clone(), e.clone()))
        .collect();
    let mut pc: Vec<GameView> = pc.iter().map(|(id, e)| view_entry(&state, id, e)).collect();
    pc.sort_by_key(|g| g.title.to_lowercase());
    list.extend(pc);
    list
}

#[tauri::command]
fn get_game(app: AppHandle, id: String) -> Result<GameView, String> {
    view_any(&app.state::<AppState>(), &id)
}

/// Folders a PC game must not be timed by: everything else running there would count.
fn too_broad(dir: &Path) -> bool {
    if dir.parent().is_none() {
        return true;
    }
    let norm = |p: &Path| p.to_string_lossy().trim_end_matches('\\').to_lowercase();
    let here = norm(dir);
    ["WINDIR", "ProgramFiles", "ProgramFiles(x86)", "USERPROFILE"]
        .iter()
        .filter_map(|v| std::env::var_os(v))
        .map(PathBuf::from)
        .flat_map(|p| [p.join("Desktop"), p.join("Downloads"), p])
        .any(|p| norm(&p) == here)
}

/// "Adicionar outro jogo de PC": the player points at the game's program.
/// Ok(None) when the player closed the dialog.
#[tauri::command]
async fn add_pc_game(app: AppHandle) -> Result<Option<GameView>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha o programa do jogo (.exe)"))
        .add_filter(crate::i18n::t("Programa"), &["exe"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(exe) = picked else { return Ok(None) };
    let dir = exe.parent().map(Path::to_path_buf).ok_or("Escolha um arquivo .exe.")?;

    // A catalog port gets its full page (files check, updates) instead.
    if let Some((game, port_dir)) = catalog::identify(&dir) {
        let state = app.state::<AppState>();
        state.library.lock().unwrap().add(&game.id, &port_dir, None);
        save(&state)?;
        return Ok(Some(view(&state, game)));
    }
    if too_broad(&dir) {
        return Err(format!(
            "O jogo está direto em {}. Coloque-o numa pasta só dele: o Shelfport conta o tempo de jogo por pasta, e aqui contaria outros programas também.",
            dir.display()
        ));
    }

    let id = pc_game_id(&exe);
    let state = app.state::<AppState>();
    if state.library.lock().unwrap().games.contains_key(&id) {
        return Err("Este jogo já está na biblioteca.".into());
    }
    let title = exe.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "Jogo".into());
    state.library.lock().unwrap().add_pc_game(&id, &exe, &title);
    save(&state)?;
    // Without a cover the card shows the program's own icon; failing to read it is harmless.
    let _ = covers::extract_icon(&state.covers, &id, &exe);
    view_any(&state, &id).map(Some)
}

/// What the last "Procurar jogos numa pasta" found: only these may be added by pc_add_found.
static PC_FOUND: std::sync::Mutex<Vec<pcscan::FoundGame>> = std::sync::Mutex::new(Vec::new());

fn pc_game_id(exe: &Path) -> String {
    format!("pc-{:016x}", xxhash_rust::xxh3::xxh3_64(exe.to_string_lossy().to_lowercase().as_bytes()))
}

#[derive(Serialize)]
struct PcScanView {
    folder: String,
    #[serde(flatten)]
    scan: pcscan::Scan,
    /// Games found that are already in the library.
    known: usize,
}

/// "Procurar jogos de PC numa pasta": the games installed in a folder the player picks, for
/// the player to choose from. Nothing is added here. Ok(None): the dialog was closed.
#[tauri::command]
async fn pc_scan_folder(app: AppHandle) -> Result<Option<PcScanView>, String> {
    let picked = app.dialog().file().set_title(crate::i18n::t("Escolha a pasta dos seus jogos")).blocking_pick_folder().and_then(|p| p.into_path().ok());
    let Some(root) = picked else { return Ok(None) };
    tauri::async_runtime::spawn_blocking(move || {
        let mut scan = pcscan::scan(&root, !too_broad(&root));
        // Already here, from a store or added by hand: the same folder, or one inside the other.
        let norm = |s: &str| format!("{}\\", s.trim_end_matches('\\').to_lowercase());
        // An entry whose program is gone does not count: the game may have been installed again.
        let state = app.state::<AppState>();
        let have: Vec<String> = {
            let lib = state.library.lock().unwrap();
            lib.games
                .values()
                .filter(|e| e.exe.as_ref().map(|x| Path::new(&e.install_dir).join(x).is_file()).unwrap_or(true))
                .map(|e| norm(&e.install_dir))
                .filter(|d| d.len() > 4)
                .collect()
        };
        let before = scan.games.len();
        scan.games.retain(|g| {
            let d = norm(&g.dir.to_string_lossy());
            !have.iter().any(|h| h.starts_with(&d) || d.starts_with(h.as_str()))
        });
        *PC_FOUND.lock().unwrap() = scan.games.clone();
        Ok(Some(PcScanView { folder: root.display().to_string(), known: before - scan.games.len(), scan }))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(serde::Deserialize)]
struct PcPick {
    dir: PathBuf,
    exe: String,
    title: String,
}

/// Adds the games the player marked on the list of pc_scan_folder. Returns their ids.
#[tauri::command]
async fn pc_add_found(app: AppHandle, picks: Vec<PcPick>) -> Result<Vec<String>, String> {
    let found = PC_FOUND.lock().unwrap().clone();
    let state = app.state::<AppState>();
    let mut added = Vec::new();
    for p in &picks {
        if !found.iter().any(|g| g.dir == p.dir && g.exes.contains(&p.exe)) {
            return Err("Esse jogo não está na lista da última busca.".into());
        }
        let exe = p.dir.join(&p.exe);
        if !exe.is_file() {
            continue;
        }
        // A catalog port gets its full page (files check, updates) instead.
        if let Some((game, port_dir)) = catalog::identify(&p.dir) {
            state.library.lock().unwrap().add(&game.id, &port_dir, None);
            added.push(game.id.clone());
            continue;
        }
        let id = pc_game_id(&exe);
        let title: String = p.title.trim().chars().take(120).collect();
        let title = if title.is_empty() { p.exe.clone() } else { title };
        {
            let mut lib = state.library.lock().unwrap();
            if lib.games.contains_key(&id) {
                continue;
            }
            lib.add_pc_game(&id, &exe, &title);
        }
        let _ = covers::extract_icon(&state.covers, &id, &exe);
        added.push(id);
    }
    save(&state)?;
    Ok(added)
}

#[derive(Serialize, Clone)]
struct StoreImport {
    /// Names of the games new in the library.
    added: Vec<String>,
    /// Names of the games that left because the store uninstalled them.
    gone: Vec<String>,
    /// Games found in all stores (new or not).
    found: usize,
    /// Stores that had games ("Steam", "Epic Games", "GOG").
    stores: Vec<&'static str>,
}

/// Looks for games in Steam, Epic and GOG and brings the library up to date (stores.rs).
fn import_stores(app: &AppHandle) -> Result<StoreImport, String> {
    let found = stores::all();
    let state = app.state::<AppState>();
    let mut added = Vec::new();
    let mut gone = Vec::new();
    let mut icons = Vec::new();
    {
        let mut lib = state.library.lock().unwrap();
        for store in ["steam", "epic", "gog"] {
            let ids: Vec<String> = found.iter().filter(|f| f.store == store).map(|f| f.id()).collect();
            gone.extend(lib.drop_uninstalled(store, &ids));
        }
        for f in &found {
            // The player already added this game by hand: not a second card.
            let dir = f.dir.display().to_string().to_lowercase();
            if lib.games.values().any(|e| e.store.is_none() && e.install_dir.to_lowercase() == dir) {
                continue;
            }
            let id = f.id();
            if lib.upsert_store_game(&id, f.store, &f.title, &f.dir, f.exe.clone(), f.launch_url.clone()) {
                added.push(f.title.clone());
                if let Some(exe) = &f.exe {
                    icons.push((id, f.dir.join(exe)));
                }
            }
        }
    }
    save(&state)?;
    // Without a cover the card shows the program's own icon; failing to read it is harmless.
    for (id, exe) in icons {
        let _ = covers::extract_icon(&state.covers, &id, &exe);
    }
    let mut names: Vec<&'static str> = found.iter().map(|f| stores::store_name(f.store)).collect();
    names.dedup();
    Ok(StoreImport { added, gone, found: found.len(), stores: names })
}

/// "Procurar jogos nas lojas".
#[tauri::command]
async fn import_store_games(app: AppHandle) -> Result<StoreImport, String> {
    tauri::async_runtime::spawn_blocking(move || import_stores(&app)).await.map_err(|e| e.to_string())?
}

/// Store games the player removed come back on the next search.
#[tauri::command]
fn clear_store_exclusions(app: AppHandle) -> Result<usize, String> {
    let state = app.state::<AppState>();
    let n = {
        let mut lib = state.library.lock().unwrap();
        let n = lib.excluded.len();
        lib.excluded.clear();
        n
    };
    save(&state)?;
    Ok(n)
}

#[tauri::command]
fn rename_game(app: AppHandle, id: String, title: String) -> Result<GameView, String> {
    let title = title.trim().to_string();
    if title.is_empty() {
        return Err("O nome não pode ficar vazio.".into());
    }
    let state = app.state::<AppState>();
    {
        let mut lib = state.library.lock().unwrap();
        let entry = lib.games.get_mut(&id).filter(|e| e.kind != library::EntryKind::Port);
        entry.ok_or("Só jogos adicionados por você podem ser renomeados.")?.title = Some(title);
    }
    save(&state)?;
    view_any(&state, &id)
}

/// The player's labels: trimmed, without repeats, at most 12.
#[tauri::command]
fn set_tags(app: AppHandle, id: String, tags: Vec<String>) -> Result<GameView, String> {
    let mut clean: Vec<String> = Vec::new();
    for t in tags {
        let t = t.trim().chars().take(30).collect::<String>();
        if !t.is_empty() && !clean.iter().any(|c| c.to_lowercase() == t.to_lowercase()) {
            clean.push(t);
        }
    }
    clean.truncate(12);
    let state = app.state::<AppState>();
    {
        let mut lib = state.library.lock().unwrap();
        lib.games.get_mut(&id).ok_or("Adicione o jogo à biblioteca primeiro.")?.tags = clean;
    }
    save(&state)?;
    view_any(&state, &id)
}

/// "Escolher capa": any game in the library can use a picture from the player's PC.
#[tauri::command]
async fn choose_cover(app: AppHandle, id: String) -> Result<Option<GameView>, String> {
    let state = app.state::<AppState>();
    if !state.library.lock().unwrap().games.contains_key(&id) {
        return Err("Adicione o jogo à biblioteca primeiro.".into());
    }
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha a imagem da capa"))
        .add_filter(crate::i18n::t("Imagem"), covers::IMAGE_EXTS)
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(picture) = picked else { return Ok(None) };
    covers::set_custom(&state.covers, &id, &picture)?;
    view_any(&state, &id).map(Some)
}

/// The picture of the back of the case, when the player chose one.
#[tauri::command(async)]
fn game_back(app: AppHandle, id: String) -> Option<String> {
    let state = app.state::<AppState>();
    let found = covers::find(&state.covers.backs, &id).and_then(|p| data_url(&p));
    found
}

/// "Imagem do verso": a picture from the player's PC for the back of the case.
/// Ok(None) when the player closed the dialog.
#[tauri::command]
async fn choose_back(app: AppHandle, id: String) -> Result<Option<String>, String> {
    let state = app.state::<AppState>();
    if !state.library.lock().unwrap().games.contains_key(&id) {
        return Err("Adicione o jogo à biblioteca primeiro.".into());
    }
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha a imagem do verso da caixa"))
        .add_filter(crate::i18n::t("Imagem"), covers::IMAGE_EXTS)
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(picture) = picked else { return Ok(None) };
    let kept = covers::set_back(&state.covers, &id, &picture)?;
    Ok(data_url(&kept))
}

#[tauri::command]
fn clear_back(app: AppHandle, id: String) {
    covers::clear_back(&app.state::<AppState>().covers, &id);
}

#[tauri::command]
fn clear_cover(app: AppHandle, id: String) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    covers::clear(&state.covers, &id);
    view_any(&state, &id)
}

#[derive(Serialize)]
struct CoverDownload {
    downloaded: usize,
    missing: Vec<String>,
    library: Vec<GameView>,
}

/// "Baixar capas que faltam", as PCSX2's cover downloader: for each game in the library
/// without a cover, the catalog's curated addresses first, then the player's templates.
#[tauri::command]
async fn download_covers(app: AppHandle) -> Result<CoverDownload, String> {
    let todo: Vec<(String, String, Vec<String>)> = {
        let state = app.state::<AppState>();
        let templates = state.settings.lock().unwrap().cover_templates.clone();
        get_library(app.clone())
            .into_iter()
            .filter(|g| g.in_library && g.cover.is_none())
            .map(|g| {
                let game = catalog::get(&g.id);
                let serial = game.and_then(|d| files::serial(d, g.install_dir.as_deref().map(Path::new)));
                let mut urls: Vec<String> = game.map(|d| d.cover_urls.iter().map(|u| u.to_string()).collect()).unwrap_or_default();
                urls.extend(templates.iter().filter_map(|t| covers::fill(t, serial.as_deref(), &g.title)));
                (g.id, g.title, urls)
            })
            .collect()
    };
    let mut downloaded = 0;
    let mut missing = Vec::new();
    let state = app.state::<AppState>();
    for (id, title, urls) in todo {
        if !urls.is_empty() && covers::download(&state.covers, &id, &urls).await {
            downloaded += 1;
        } else {
            missing.push(title);
        }
    }
    Ok(CoverDownload { downloaded, missing, library: get_library(app.clone()) })
}

#[tauri::command]
fn get_cover_templates(app: AppHandle) -> Vec<String> {
    app.state::<AppState>().settings.lock().unwrap().cover_templates.clone()
}

#[tauri::command]
fn set_cover_templates(app: AppHandle, lines: Vec<String>) -> Result<Vec<String>, String> {
    let clean = covers::clean_templates(&lines)?;
    let state = app.state::<AppState>();
    let mut settings = state.settings.lock().unwrap();
    settings.cover_templates = clean.clone();
    settings.save(&state.settings_path)?;
    Ok(clean)
}

/// Help pages the screens point to with fixed addresses: where to make a GitHub token or a
/// Twitch app, Microsoft's Visual C++ page and the video drivers.
const HELP_PAGES: &[&str] = &[
    "https://github.com/settings/tokens/new?description=Shelfport",
    "https://dev.twitch.tv/console/apps",
    pcinfo::VC_PAGE,
];

fn help_page(url: &str) -> bool {
    HELP_PAGES.contains(&url) || ["NVIDIA", "AMD", "Intel"].iter().any(|v| pcinfo::driver_page(v) == Some(url))
}

#[tauri::command]
fn open_link(app: AppHandle, url: String) -> Result<(), String> {
    // Only pages the catalog lists, the community list and the GitHub pages of the
    // community ports it shows: never an address from elsewhere.
    let state = app.state::<AppState>();
    let known = catalog::games().iter().any(|g| g.links().any(|l| l == url))
        || url == community::LIST_PAGE
        || url == meta::SGDB_KEY_PAGE
        || url == meta::IGDB_KEY_PAGE
        || url == ludusavi::PROJECT_PAGE
        || url == ra::KEY_PAGE
        || help_page(&url)
        || emu::known_page(&url)
        || known_ra_page(&state, &url)
        || known_mod_page(&state, &url)
        || known_igdb_page(&state, &url)
        || url
            .strip_prefix("https://github.com/")
            .map(|repo| known_community_repo(&state, repo))
            .unwrap_or(false)
        || facts_page(&state, &url);
    if !known {
        return Err("Link fora do catálogo.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// Asks each project's GitHub page for its newest release. Offline is not an error here.
#[tauri::command]
async fn check_updates(app: AppHandle) -> Vec<GameView> {
    // A newer catalog from the project's repository first, so new ports are checked too.
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = catalog_sync::refresh(&dir).await;
    }
    for game in catalog::games() {
        let in_library = app.state::<AppState>().library.lock().unwrap().games.contains_key(game.id.as_str());
        match github::latest(game).await {
            Ok(release) => {
                app.state::<AppState>().latest.lock().unwrap().insert(game.id.to_string(), release);
                mark_gone(&app.state::<AppState>(), &game.id, github::RepoState::There);
            }
            // Only for ports in the library: one more request, to the repository itself.
            Err(_) if in_library => {
                let answer = github::repo_state(&game.repo).await;
                mark_gone(&app.state::<AppState>(), &game.id, answer);
            }
            Err(_) => {}
        }
    }
    // Community ports in the library: one GitHub call each.
    let community_ports: Vec<(String, String)> = app
        .state::<AppState>()
        .library
        .lock()
        .unwrap()
        .games
        .iter()
        .filter(|(_, e)| e.kind == library::EntryKind::Community)
        .filter_map(|(id, e)| Some((id.clone(), e.repo.clone()?)))
        .collect();
    for (id, repo) in community_ports {
        let answer = community::latest_release(&repo).await;
        let state = match &answer {
            Ok(_) => github::RepoState::There,
            Err(_) => github::repo_state(&repo).await,
        };
        mark_gone(&app.state::<AppState>(), &id, state);
        if let Ok(Some(r)) = answer {
            let release = github::Release { tag: r.tag, published: r.published, asset_url: String::new(), asset_size: 0, sha256_url: None, sha256: None };
            app.state::<AppState>().latest.lock().unwrap().insert(id, release);
        }
    }
    get_library(app)
}

/// Keeps a port's "saiu do GitHub" mark as GitHub answered (github::next_gone: no connection
/// changes nothing). The library is saved only when the mark changed.
fn mark_gone(state: &AppState, id: &str, answer: github::RepoState) {
    let changed = {
        let mut lib = state.library.lock().unwrap();
        let Some(entry) = lib.games.get_mut(id) else { return };
        let next = github::next_gone(entry.gone, answer, library::now());
        let changed = next != entry.gone;
        entry.gone = next;
        changed
    };
    if changed {
        let _ = save(state);
    }
}

// Dialogs block until closed: only call these from async commands, never the main thread.
fn pick_folder(app: &AppHandle, title: &str) -> Option<PathBuf> {
    app.dialog().file().set_title(crate::i18n::t(&title)).blocking_pick_folder().and_then(|p| p.into_path().ok())
}

fn pick_file(app: &AppHandle, title: &str) -> Option<PathBuf> {
    app.dialog()
        .file()
        .set_title(crate::i18n::t(&title))
        .add_filter(crate::i18n::t("ROM de N64"), &["z64", "n64", "v64", "rom", "bin"])
        .add_filter(crate::i18n::t("Todos os arquivos"), &["*"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok())
}

/// "Adicionar jogo": the player points at a folder with a port already installed.
/// Ok(None) when the player closed the dialog.
#[tauri::command]
async fn add_existing(app: AppHandle) -> Result<Option<GameView>, String> {
    let Some(dir) = pick_folder(&app, "Escolha a pasta do jogo já instalado") else {
        return Ok(None);
    };
    let Some((game, port_dir)) = catalog::identify(&dir) else {
        let names: Vec<_> = catalog::games().iter().map(|g| format!("{} ({})", g.title, g.port_name)).collect();
        return Err(format!(
            "Não reconheci nenhum port nesta pasta. Os jogos do catálogo são: {}. Escolha a pasta onde está o programa do port.",
            names.join(", ")
        ));
    };
    let state = app.state::<AppState>();
    state.library.lock().unwrap().add(&game.id, &port_dir, None);
    save(&state)?;
    Ok(Some(view(&state, game)))
}

/// Installs or updates a port from its official release.
#[tauri::command]
async fn install_game(app: AppHandle, id: String, tag: Option<String>) -> Result<GameView, String> {
    let game = game_or_err(&id)?;
    {
        let state = app.state::<AppState>();
        if state.sessions.lock().unwrap().is_running(game.id.as_str()) {
            return Err("Feche o jogo antes de atualizar.".into());
        }
        if !state.installing.lock().unwrap().insert(game.id.to_string()) {
            return Err("A instalação já está em andamento.".into());
        }
    }
    let result = install_inner(&app, game, tag).await;
    let state = app.state::<AppState>();
    state.installing.lock().unwrap().remove(game.id.as_str());
    result?;
    Ok(view(&state, game))
}

/// A backup of the saves before a new version goes over the port. Without it nothing is
/// installed: a version that breaks a save must leave a way back.
async fn backup_before_update(app: &AppHandle, id: &str) -> Result<(), String> {
    let (app, id) = (app.clone(), id.to_string());
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return Ok(());
        }
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        autosave::make(&state.auto_root, &id, &sources, "antes de atualizar", usize::MAX, library::now())
            .map_err(|e| format!("Nada foi instalado: não consegui guardar os seus saves antes. {e}"))?;
        autosave::trim(&state.auto_root, &id, keep);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Installs the newest release, or `tag` ("Escolher versão"). An older pick turns off the
/// "versão nova" notice so the port is not swapped back behind the player's back.
async fn install_inner(app: &AppHandle, game: &'static GameDef, tag: Option<String>) -> Result<(), String> {
    let list = github::releases(game, 20).await?;
    let newest = list.first().cloned().ok_or("Nenhuma versão para Windows encontrada na página do projeto.")?;
    let release = match &tag {
        Some(t) => list.iter().find(|r| &r.tag == t).cloned().ok_or(format!("A versão {t} não está mais disponível."))?,
        None => newest.clone(),
    };
    let state = app.state::<AppState>();
    state.latest.lock().unwrap().insert(game.id.to_string(), newest.clone());

    let existing = state.library.lock().unwrap().install_dir(game.id.as_str());
    let target = match existing {
        Some(d) if game.matches(&d) => d,
        _ => state.games_root.join(game.id.as_str()),
    };
    backup_before_update(app, &game.id).await?;
    install::install(app, game, &release, &target).await?;
    // Saves kept from an earlier uninstall go back in place.
    saves::restore(&state.pending_root.join(&game.id), &target)?;

    {
        let mut lib = state.library.lock().unwrap();
        lib.add(&game.id, &target, Some(release.tag.clone()));
        if let Some(e) = lib.games.get_mut(&game.id) {
            e.ignore_updates = release.tag != newest.tag;
        }
    }
    save(&state)
}

/// Changes one library entry and saves; the closure returns false to refuse.
fn update_entry(app: &AppHandle, id: &str, f: impl FnOnce(&mut library::Entry)) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    {
        let mut lib = state.library.lock().unwrap();
        f(lib.games.get_mut(id).ok_or("Adicione o jogo à biblioteca primeiro.")?);
    }
    save(&state)?;
    tray::refresh(app);
    view_any(&state, id)
}

#[tauri::command]
fn set_favorite(app: AppHandle, id: String, favorite: bool) -> Result<GameView, String> {
    update_entry(&app, &id, |e| e.favorite = favorite)
}

#[tauri::command]
fn set_hidden(app: AppHandle, id: String, hidden: bool) -> Result<GameView, String> {
    update_entry(&app, &id, |e| e.hidden = hidden)
}

#[tauri::command]
fn set_completion(app: AppHandle, id: String, completion: String) -> Result<GameView, String> {
    let c = library::Completion::parse(&completion).ok_or("Estado desconhecido.")?;
    update_entry(&app, &id, |e| e.completion = c)
}

#[tauri::command]
fn set_notes(app: AppHandle, id: String, notes: String) -> Result<GameView, String> {
    if notes.chars().count() > 10_000 {
        return Err("As anotações passam de 10 mil caracteres.".into());
    }
    update_entry(&app, &id, |e| e.notes = notes.trim_end().to_string())
}

#[derive(Serialize)]
struct GameHistory {
    /// Newest first, at most 30.
    sessions: Vec<history::Record>,
    /// Sessions in the history (older ones may have been played before Shelfport 0.12).
    recorded: u32,
    average_seconds: u64,
    longest_seconds: u64,
}

#[tauri::command]
fn get_history(app: AppHandle, id: String) -> GameHistory {
    let state = app.state::<AppState>();
    let profile = state.profiles.lock().unwrap().active.clone();
    let h = state.history.lock().unwrap();
    let all = h.of(&id, &profile, usize::MAX);
    let total: u64 = all.iter().map(|r| r.seconds).sum();
    GameHistory {
        sessions: all.iter().take(30).cloned().collect(),
        recorded: all.len() as u32,
        average_seconds: if all.is_empty() { 0 } else { total / all.len() as u64 },
        longest_seconds: all.iter().map(|r| r.seconds).max().unwrap_or(0),
    }
}

#[derive(Serialize)]
struct StatsView {
    #[serde(flatten)]
    stats: history::Stats,
    /// id -> name, for games no longer in the library too.
    titles: HashMap<String, String>,
    /// Counted by library::Completion, for games in the library.
    completion: HashMap<String, u32>,
    library_seconds: u64,
    library_games: u32,
}

/// "Estatísticas". `offset_minutes` is the page's own time zone (minutes east of UTC), so
/// days and weeks start at the player's midnight.
/// Every session of the active profile, oldest first, for the year's recap (the page does the sums).
#[tauri::command(async)]
fn get_sessions(app: AppHandle) -> Vec<history::Record> {
    let state = app.state::<AppState>();
    let profile = state.profiles.lock().unwrap().active.clone();
    let h = state.history.lock().unwrap();
    let out: Vec<history::Record> = h.sessions.iter().filter(|r| r.profile == profile).cloned().collect();
    out
}

/// "Salvar relatório em .zip": one file to attach to an issue, with this PC, the library in
/// short, the game's last diagnosis and the end of its logs. The Windows user name is hidden and
/// no key or password goes in. Ok(None) when the player closed the dialog.
#[tauri::command]
async fn problem_report(app: AppHandle, id: Option<String>) -> Result<Option<String>, String> {
    let Some(dest) = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Salvar o relatório de problema"))
        .set_file_name("shelfport-relatorio.zip")
        .add_filter(crate::i18n::t("Arquivo zip"), &["zip"])
        .blocking_save_file()
        .and_then(|p| p.into_path().ok())
    else {
        return Ok(None);
    };
    let library: Vec<String> = get_library(app.clone())
        .iter()
        .filter(|g| g.in_library)
        .map(|g| format!("{} | {} | {} | {}", g.title, g.kind, g.status, g.version.as_deref().unwrap_or("-")))
        .collect();
    let last = id.as_deref().and_then(diagnose::last);
    let shown = dest.display().to_string();
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        use std::io::Write;
        let profile = std::env::var("USERPROFILE").ok();
        let user = std::env::var("USERNAME").ok();
        let hide = |t: &str| diagnose::anonymize(t, profile.as_deref(), user.as_deref());
        let info = pcinfo::get(false);
        let mut text = format!(
            "Relatório de problema do Shelfport\n\n{}\n\nBiblioteca ({} jogos): nome | tipo | estado | versão\n{}\n",
            pcinfo::report(&info),
            library.len(),
            library.join("\n")
        );
        if let Some(d) = &last {
            text.push_str(&format!("\nÚltimo diagnóstico ({}):\n{}\n", d.id, d.report));
        }
        let file = std::fs::File::create(&dest).map_err(|e| format!("Não consegui criar o arquivo: {e}"))?;
        let mut zip = zip::ZipWriter::new(file);
        let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
        zip.start_file("relatorio.txt", options).map_err(|e| e.to_string())?;
        zip.write_all(hide(&text).as_bytes()).map_err(|e| e.to_string())?;
        if let Some(d) = &last {
            for (i, log) in d.logs.iter().take(4).enumerate() {
                let Some(tail) = diagnose::log_tail(Path::new(log)) else { continue };
                zip.start_file(format!("log-{}.txt", i + 1), options).map_err(|e| e.to_string())?;
                zip.write_all(hide(&tail).as_bytes()).map_err(|e| e.to_string())?;
            }
        }
        zip.finish().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(Some(shown))
}

#[tauri::command(async)]
fn get_stats(app: AppHandle, offset_minutes: i64) -> StatsView {
    let stats = {
        let state = app.state::<AppState>();
        let profile = state.profiles.lock().unwrap().active.clone();
        let h = state.history.lock().unwrap();
        history::stats(&h, &profile, library::now(), offset_minutes.clamp(-14 * 60, 14 * 60) * 60, 12)
    };
    let library = get_library(app.clone());
    let mut titles: HashMap<String, String> = library.iter().map(|g| (g.id.clone(), g.title.clone())).collect();
    {
        let state = app.state::<AppState>();
        let lib = state.library.lock().unwrap();
        for (id, e) in &lib.removed {
            titles.entry(id.clone()).or_insert_with(|| e.title.clone().unwrap_or_else(|| id.clone()));
        }
    }
    let mut completion: HashMap<String, u32> = HashMap::new();
    for g in library.iter().filter(|g| g.in_library) {
        let key = match g.completion {
            library::Completion::None if g.total_seconds == 0 => library::Completion::NotPlayed,
            library::Completion::None => library::Completion::Playing,
            c => c,
        };
        let key = serde_json::to_value(key).ok().and_then(|v| v.as_str().map(String::from)).unwrap_or_default();
        *completion.entry(key).or_default() += 1;
    }
    let in_library: Vec<&GameView> = library.iter().filter(|g| g.in_library).collect();
    StatsView {
        stats,
        titles,
        completion,
        library_seconds: in_library.iter().map(|g| g.total_seconds).sum(),
        library_games: in_library.len() as u32,
    }
}

/// "Opções de inicialização": arguments and environment variables for the game's program.
#[tauri::command]
fn set_launch_options(app: AppHandle, id: String, args: String, env: Vec<library::EnvVar>) -> Result<GameView, String> {
    let args = args.trim().chars().take(1000).collect::<String>();
    let mut clean: Vec<library::EnvVar> = Vec::new();
    for v in env {
        let name = v.name.trim().to_string();
        if name.is_empty() {
            continue;
        }
        if !play::valid_env_name(&name) {
            return Err(format!("\"{name}\" não é um nome de variável válido: use letras, números e _, sem começar com número."));
        }
        clean.retain(|c| !c.name.eq_ignore_ascii_case(&name));
        clean.push(library::EnvVar { name, value: v.value.chars().take(2000).collect() });
    }
    clean.truncate(30);
    update_entry(&app, &id, |e| {
        e.launch_args = args;
        e.env = clean;
    })
}

#[derive(Serialize)]
struct AppSettings {
    show_hidden: bool,
    version: &'static str,
    /// Only whether keys are saved; the keys themselves never go back to the page.
    has_steamgriddb: bool,
    has_igdb: bool,
    has_github_token: bool,
    store_import: bool,
    sgdb_key_page: &'static str,
    igdb_key_page: &'static str,
}

#[tauri::command]
fn get_settings(app: AppHandle) -> AppSettings {
    let s = app.state::<AppState>().settings.lock().unwrap().clone();
    let keys = s.keys();
    AppSettings {
        show_hidden: s.show_hidden,
        version: env!("CARGO_PKG_VERSION"),
        has_steamgriddb: !keys.sgdb.is_empty(),
        has_igdb: keys.igdb(),
        has_github_token: !s.github_token.is_empty(),
        store_import: s.store_import,
        sgdb_key_page: meta::SGDB_KEY_PAGE,
        igdb_key_page: meta::IGDB_KEY_PAGE,
    }
}

#[derive(Serialize)]
struct KeyTest {
    ok: bool,
    message: String,
}

/// "Salvar e testar": an empty field keeps the key already saved; `clear` forgets all of them.
#[tauri::command]
async fn set_api_keys(
    app: AppHandle,
    steamgriddb: String,
    igdb_client_id: String,
    igdb_client_secret: String,
    clear: bool,
) -> Result<Vec<KeyTest>, String> {
    let values: Vec<String> = [steamgriddb, igdb_client_id, igdb_client_secret].iter().map(|v| v.trim().to_string()).collect();
    if values.iter().any(|v| v.len() > 200 || v.chars().any(|c| c.is_whitespace() || c.is_control())) {
        return Err("Uma das chaves tem espaços ou é longa demais. Copie de novo do site.".into());
    }
    let keys = {
        let state = app.state::<AppState>();
        let mut guard = state.settings.lock().unwrap();
        let s: &mut covers::Settings = &mut guard;
        for (field, value) in [&mut s.steamgriddb_key, &mut s.igdb_client_id, &mut s.igdb_client_secret].into_iter().zip(values) {
            if clear {
                field.clear();
            }
            if !value.is_empty() {
                *field = value;
            }
        }
        s.save(&state.settings_path)?;
        s.keys()
    };
    Ok(meta::test(&keys).await.into_iter().map(|(ok, message)| KeyTest { ok, message }).collect())
}

/// "Salvar e testar" of the GitHub token: tested before it is saved. `clear` forgets it.
#[tauri::command]
async fn set_github_token(app: AppHandle, token: String, clear: bool) -> Result<String, String> {
    let token = if clear { String::new() } else { token.trim().to_string() };
    if !clear && !github::valid_token(&token) {
        return Err("Isso não parece um token do GitHub. Ele começa com ghp_ ou github_pat_; copie de novo da página do GitHub.".into());
    }
    let message = if clear {
        "Token apagado. O Shelfport volta a usar o limite de 60 consultas por hora.".to_string()
    } else {
        let (remaining, limit) = github::rate_limit(&token).await?;
        format!("Token funcionando: {remaining} de {limit} consultas por hora disponíveis.")
    };
    let state = app.state::<AppState>();
    let mut s = state.settings.lock().unwrap();
    s.github_token = token;
    s.save(&state.settings_path)?;
    github::set_token(&s.github_token);
    Ok(message)
}

/// What the game page shows from SteamGridDB and IGDB.
#[derive(Serialize)]
struct MetaView {
    /// The player has keys for at least one site.
    keys: bool,
    /// Looked up at least once (found or not).
    cached: bool,
    found: bool,
    term: String,
    name: Option<String>,
    summary: Option<String>,
    released: Option<i64>,
    genres: Vec<String>,
    igdb_url: Option<String>,
    cover_from: Option<String>,
    banner_from: Option<String>,
    banner: Option<String>,
    errors: Vec<String>,
    game: GameView,
}

fn meta_view(state: &AppState, id: &str, meta: Option<meta::Meta>, keys: bool) -> Result<MetaView, String> {
    let game = view_any(state, id)?;
    let m = meta.unwrap_or_default();
    Ok(MetaView {
        keys,
        cached: m.fetched_at > 0,
        found: m.found(),
        term: m.term,
        name: m.name,
        summary: m.summary,
        released: m.released,
        genres: m.genres,
        igdb_url: m.igdb_url,
        cover_from: m.cover_from,
        banner_from: m.banner_from,
        banner: meta::image(&state.meta_dir, id, "banner").and_then(|p| data_url(&p)),
        errors: m.errors,
        game,
    })
}

/// The game page asks for its information: from the cache when there is one; looked up
/// only when there is none yet (or a miss is a week old) and the player has keys.
/// `term` (a name the player typed) or `again` always looks it up.
#[tauri::command]
async fn game_meta(app: AppHandle, id: String, term: Option<String>, again: bool) -> Result<MetaView, String> {
    let (keys, dir, title) = {
        let state = app.state::<AppState>();
        if !state.library.lock().unwrap().games.contains_key(&id) {
            return Err("Adicione o jogo à biblioteca primeiro.".into());
        }
        let keys = state.settings.lock().unwrap().keys();
        (keys, state.meta_dir.clone(), view_any(&state, &id)?.title)
    };
    let cached = meta::load(&dir, &id);
    let term = term.map(|t| t.trim().to_string()).filter(|t| !t.is_empty() && t.len() <= 120);
    let wanted = term.is_some() || again || meta::stale(cached.as_ref(), library::now());
    let meta = if wanted && keys.any() {
        let term = term.or_else(|| cached.as_ref().map(|m| m.term.clone()).filter(|t| !t.is_empty())).unwrap_or(title);
        Some(meta::fetch(&dir, &id, &term, &keys).await)
    } else {
        cached
    };
    meta_view(&app.state::<AppState>(), &id, meta, keys.any())
}

#[derive(Serialize)]
struct MetaAll {
    looked_up: usize,
    found: usize,
    library: Vec<GameView>,
}

/// "Buscar informações da biblioteca": only games never looked up (or a week-old miss).
#[tauri::command]
async fn fetch_meta_all(app: AppHandle) -> Result<MetaAll, String> {
    let (keys, dir, todo) = {
        let state = app.state::<AppState>();
        let keys = state.settings.lock().unwrap().keys();
        if !keys.any() {
            return Err("Coloque sua chave da SteamGridDB ou da IGDB em Configurações primeiro.".into());
        }
        let now = library::now();
        let todo: Vec<(String, String)> = get_library(app.clone())
            .into_iter()
            .filter(|g| g.in_library)
            .filter_map(|g| {
                let cached = meta::load(&state.meta_dir, &g.id);
                meta::stale(cached.as_ref(), now)
                    .then(|| (g.id.clone(), cached.map(|m| m.term).filter(|t| !t.is_empty()).unwrap_or(g.title)))
            })
            .collect();
        (keys, state.meta_dir.clone(), todo)
    };
    let mut found = 0;
    for (id, term) in &todo {
        if meta::fetch(&dir, id, term, &keys).await.found() {
            found += 1;
        }
    }
    Ok(MetaAll { looked_up: todo.len(), found, library: get_library(app.clone()) })
}

/// An IGDB game page saved in the cache by a lookup.
fn known_igdb_page(state: &AppState, url: &str) -> bool {
    url.starts_with("https://www.igdb.com/games/")
        && state
            .library
            .lock()
            .unwrap()
            .games
            .keys()
            .any(|id| meta::load(&state.meta_dir, id).and_then(|m| m.igdb_url).as_deref() == Some(url))
}

#[tauri::command]
fn set_settings(app: AppHandle, show_hidden: bool, store_import: bool) -> Result<AppSettings, String> {
    {
        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.show_hidden = show_hidden;
        s.store_import = store_import;
        s.save(&state.settings_path)?;
    }
    Ok(get_settings(app))
}

/// "Modo tela cheia" (the Big Picture-style library).
#[tauri::command]
fn set_fullscreen(app: AppHandle, on: bool) -> Result<(), String> {
    let w = app.get_webview_window("main").ok_or("Janela não encontrada.")?;
    w.set_fullscreen(on).map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct AppUpdate {
    version: String,
    url: String,
    /// The release has the Windows installer: "Atualizar agora" can do it all.
    can_install: bool,
}

#[derive(serde::Deserialize)]
struct AppRelease {
    tag_name: String,
    html_url: String,
    #[serde(default)]
    assets: Vec<AppAsset>,
}

#[derive(serde::Deserialize, Clone)]
struct AppAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
    /// "sha256:…", given by GitHub for each file of a release.
    #[serde(default)]
    digest: Option<String>,
}

/// The newest release of Shelfport, when it is newer than this one.
async fn newer_release() -> Option<AppRelease> {
    let resp = github::api(&format!("https://api.github.com/repos/{APP_REPO}/releases/latest"))
        .send()
        .await
        .ok()?;
    let rel: AppRelease = resp.error_for_status().ok()?.json().await.ok()?;
    let newer = version_tuple(&rel.tag_name)? > version_tuple(env!("CARGO_PKG_VERSION"))?;
    (newer && release_page(&rel.html_url)).then_some(rel)
}

/// The Windows installer among a release's files ("Black.Flag_0.49.0_x64-setup.exe").
fn setup_asset(assets: &[AppAsset]) -> Option<&AppAsset> {
    assets.iter().find(|a| {
        let n = a.name.to_ascii_lowercase();
        n.ends_with("_x64-setup.exe") && a.browser_download_url.starts_with("https://github.com/")
    })
}

/// Shelfport's own releases, as Ports Launcher checks its GitHub page. While the repository
/// is private the API answers 404 and nothing is shown.
#[tauri::command]
async fn check_app_update() -> Option<AppUpdate> {
    let rel = newer_release().await?;
    let can_install = setup_asset(&rel.assets).is_some();
    Some(AppUpdate { version: rel.tag_name, url: rel.html_url, can_install })
}

#[derive(Serialize, Clone)]
struct UpdateProgress {
    got: u64,
    total: u64,
}

/// The script that waits for Shelfport to close, runs the installer without questions (/P:
/// only its progress bar; /R: it opens Shelfport again) and opens it again if it did not.
fn update_script(setup: &Path, exe: &Path) -> String {
    format!(
        "@echo off\r\ntimeout /t 2 /nobreak >nul\r\n\"{}\" /P /R\r\nstart \"\" \"{}\"\r\n",
        setup.display(),
        exe.display()
    )
}

/// "Atualizar agora": downloads the new installer from the project's own release (checked
/// against GitHub's sha256 when there is one), then closes Shelfport and installs it. The
/// library, saves and profiles stay: they live in AppData, not where the program is installed.
#[tauri::command]
async fn install_app_update(app: AppHandle) -> Result<(), String> {
    use futures_util::StreamExt;
    use sha2::Digest;
    if !app.state::<AppState>().sessions.lock().unwrap().running.is_empty() {
        return Err("Feche o jogo aberto antes de atualizar o Shelfport.".into());
    }
    let rel = newer_release().await.ok_or("Não achei a versão nova no GitHub. Tente de novo daqui a pouco.")?;
    let asset = setup_asset(&rel.assets).cloned().ok_or("Esta versão não tem o instalador para Windows; use Ver novidades.")?;
    let resp = github::client()
        .get(&asset.browser_download_url)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| format!("Não deu para baixar: {e}"))?;
    // The download ends on GitHub's own file servers.
    let host = resp.url().host_str().unwrap_or("").to_string();
    if !(host == "github.com" || host.ends_with(".githubusercontent.com")) {
        return Err("O download foi para um servidor desconhecido; parei por segurança.".into());
    }
    let total = resp.content_length().unwrap_or(asset.size);
    let mut bytes = Vec::with_capacity(total as usize);
    let mut stream = resp.bytes_stream();
    let mut last = 0;
    while let Some(chunk) = stream.next().await {
        bytes.extend_from_slice(&chunk.map_err(|e| format!("O download parou: {e}"))?);
        if bytes.len() as u64 > 512 * 1024 * 1024 {
            return Err("O arquivo é grande demais para ser o instalador.".into());
        }
        if bytes.len() - last > 256 * 1024 {
            last = bytes.len();
            let _ = app.emit("app-update-progress", UpdateProgress { got: last as u64, total });
        }
    }
    if let Some(want) = asset.digest.as_deref().and_then(|d| d.strip_prefix("sha256:")) {
        let got = sha2::Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect::<String>();
        if !got.eq_ignore_ascii_case(want) {
            return Err("O arquivo baixado não confere com o do GitHub; não instalei.".into());
        }
    }
    let dir = std::env::temp_dir().join("Shelfport-atualizacao");
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name: String = asset.name.chars().filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-')).collect();
    let setup = dir.join(name);
    std::fs::write(&setup, &bytes).map_err(|e| e.to_string())?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let script = dir.join("atualizar.cmd");
    std::fs::write(&script, update_script(&setup, &exe)).map_err(|e| e.to_string())?;
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("cmd")
            .arg("/C")
            .arg(&script)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Não deu para abrir o instalador: {e}"))?;
    }
    app.exit(0);
    Ok(())
}

const APP_REPO: &str = "recomphub-app/recomphub";
/// Where the project goes when the GitHub organization and repository take the new name
/// (decision 63); GitHub then sends the old address there.
const APP_REPO_NEXT: &[&str] = &["shelfport-app/shelfport", "blackflag-app/blackflag"];

/// The longest address the draft of "Contar como foi" may have; GitHub refuses much longer ones.
const DRAFT_URL_MAX: usize = 7000;

/// "Contar como foi" (decision 110): a new issue on Shelfport's own GitHub, filled in with the
/// report the player has just read on the session summary. Always this repository, never a
/// port's: the port's authors did not ask for reports from a launcher. The text is cut, whole
/// characters only, until the address fits.
fn report_draft_url(title: &str, body: &str) -> String {
    let base = format!("https://github.com/{APP_REPO}/issues/new");
    let title: String = title.chars().take(120).collect();
    let mut text: String = body.chars().take(3000).collect();
    loop {
        let url = reqwest::Url::parse_with_params(&base, &[("title", title.as_str()), ("body", text.as_str())])
            .map(|u| u.to_string())
            .unwrap_or_else(|_| base.clone());
        let n = text.chars().count();
        if url.len() <= DRAFT_URL_MAX || n == 0 {
            return url;
        }
        text = text.chars().take(n * 9 / 10).collect();
    }
}

/// Opens the draft in the browser. Nothing is sent by Shelfport: GitHub shows the text, and the
/// player decides there whether to publish it.
#[tauri::command]
fn open_report_draft(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.opener().open_url(report_draft_url(&title, &body), None::<&str>).map_err(|e| e.to_string())
}

/// A release page of this project, under the current or the next name.
fn release_page(url: &str) -> bool {
    std::iter::once(&APP_REPO).chain(APP_REPO_NEXT.iter()).any(|r| url.starts_with(&format!("https://github.com/{r}/releases/")))
}

/// "v0.7.0" → (0, 7, 0).
fn version_tuple(v: &str) -> Option<(u32, u32, u32)> {
    let mut parts = v.trim_start_matches('v').split('.').map(|p| p.parse::<u32>().ok());
    Some((parts.next()??, parts.next()??, parts.next().flatten().unwrap_or(0)))
}

#[tauri::command]
fn open_app_update(app: AppHandle, url: String) -> Result<(), String> {
    if !release_page(&url) {
        return Err("Link desconhecido.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

// ---- Aba Comunidade ----

#[derive(Serialize)]
struct CommunityItemView {
    #[serde(flatten)]
    item: community::Item,
    /// Same project in Shelfport's verified catalog: its id.
    catalog_id: Option<String>,
    /// Already in the library as a community port: its id.
    installed_id: Option<String>,
    /// Looks like a lure (community::suspects): hidden unless the player asks.
    suspect: bool,
}

#[derive(Serialize)]
struct CommunityView {
    items: Vec<CommunityItemView>,
    fetched_at: u64,
    errors: Vec<String>,
    list_page: &'static str,
    /// Ports the player is waiting for ("Avisar quando sair").
    watching: Vec<String>,
    /// Watched ports that got a first or new release on this refresh.
    news: Vec<String>,
    /// Ports (not lures) that came into the list on this refresh.
    fresh: usize,
    /// The list came from the feed made by GitHub Actions.
    from_feed: bool,
}

/// The catalog port for a repository, also when the project moved (same repository name).
fn catalog_for_repo(repo: &str) -> Option<&'static GameDef> {
    let name = |r: &str| r.split('/').nth(1).unwrap_or("").to_lowercase();
    catalog::games()
        .iter()
        .find(|g| g.repo.eq_ignore_ascii_case(repo))
        .or_else(|| catalog::games().iter().find(|g| name(&g.repo) == name(repo)))
}

#[tauri::command]
async fn get_community(app: AppHandle, force: bool) -> CommunityView {
    let path = app.state::<AppState>().community_path.clone();
    let cache = community::refresh(&path, force).await;
    let state = app.state::<AppState>();
    // Watched ports with a release: a notice on the desktop too, as for an update.
    for n in &cache.news {
        let _ = app.emit("community-news", n);
    }
    // Pictures still missing are looked for in the background (community_art.rs).
    {
        let keys = state.settings.lock().unwrap().keys();
        let dir = community_art_dir(&state);
        community_art::fill(app.clone(), dir.clone(), dir.join("meta"), cache.items.clone(), keys);
    }
    let lib = state.library.lock().unwrap();
    let suspects = community::suspects(&cache.items, crate::library::now());
    let fresh = cache.fresh.iter().filter(|r| !suspects.contains(&r.to_lowercase())).count();
    let items = cache
        .items
        .into_iter()
        .map(|item| {
            let id = community::id_for(&item.repo);
            let installed_id = lib.games.contains_key(&id).then_some(id);
            CommunityItemView {
                catalog_id: catalog_for_repo(&item.repo).map(|g| g.id.clone()),
                // A port the player installed or that is in the catalog is never hidden.
                suspect: installed_id.is_none() && catalog_for_repo(&item.repo).is_none() && suspects.contains(&item.repo.to_lowercase()),
                installed_id,
                item,
            }
        })
        .collect();
    CommunityView {
        items,
        fetched_at: cache.fetched_at,
        errors: cache.errors,
        list_page: community::LIST_PAGE,
        watching: cache.watching,
        news: cache.news,
        fresh,
        from_feed: cache.feed_at > 0,
    }
}

/// "Avisar quando sair" / "Parar de acompanhar".
#[tauri::command(async)]
fn community_watch(app: AppHandle, repo: String, on: bool) -> Result<Vec<String>, String> {
    let state = app.state::<AppState>();
    if on && !known_community_repo(&state, &repo) {
        return Err("Port fora da lista da Comunidade.".into());
    }
    Ok(community::set_watching(&state.community_path, &repo, on))
}

fn community_art_dir(state: &AppState) -> PathBuf {
    state.community_path.with_file_name("comunidade-imagens")
}

/// The Comunidade pictures found so far: id -> (data URL, source).
#[tauri::command]
async fn get_community_art(app: AppHandle) -> Result<std::collections::HashMap<String, (String, String)>, String> {
    let dir = community_art_dir(&app.state::<AppState>());
    tauri::async_runtime::spawn_blocking(move || community_art::all(&dir)).await.map_err(|e| e.to_string())
}

/// A repository the page may act on: listed in the Comunidade cache or installed from it.
fn known_community_repo(state: &AppState, repo: &str) -> bool {
    community::valid_repo(repo)
        && (community::load(&state.community_path).items.iter().any(|i| i.repo.eq_ignore_ascii_case(repo))
            || state.library.lock().unwrap().games.values().any(|e| e.repo.as_deref() == Some(repo)))
}

/// The links of the facts sheet: a catalog or Comunidade port's GitHub page, its versions and
/// its problems.
fn facts_page(state: &AppState, url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://github.com/") else { return false };
    let mut parts = rest.splitn(3, '/');
    let (Some(owner), Some(name)) = (parts.next(), parts.next()) else { return false };
    if !matches!(parts.next(), None | Some("releases") | Some("issues")) {
        return false;
    }
    let repo = format!("{owner}/{name}");
    community::valid_repo(&repo)
        && (catalog::games().iter().any(|g| g.repo.eq_ignore_ascii_case(&repo)) || known_community_repo(state, &repo))
}

// ---- Capturas (captures.rs): the screenshots and clips already on the PC ----

#[derive(Serialize)]
struct CaptureView {
    #[serde(flatten)]
    capture: captures::Capture,
    /// A small JPEG of a picture, as a data URL; None for clips.
    thumb: Option<String>,
}

#[tauri::command]
async fn game_captures(app: AppHandle, id: String) -> Result<Vec<CaptureView>, String> {
    let title = view_any(&app.state::<AppState>(), &id)?.title;
    let cache = app.state::<AppState>().community_path.with_file_name("capturas-miniaturas");
    tauri::async_runtime::spawn_blocking(move || {
        use base64::Engine;
        captures::list(&title, steam_ach::app_of(&id))
            .into_iter()
            .map(|c| {
                let thumb = (!c.video)
                    .then(|| captures::thumbnail(&cache, Path::new(&c.path)))
                    .flatten()
                    .map(|b| format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(b)));
                CaptureView { capture: c, thumb }
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}

/// "Álbum": the captures of every game in the library. The small pictures come one by one
/// (`capture_thumb`), as the page scrolls.
#[tauri::command]
async fn capture_album(app: AppHandle) -> Result<Vec<captures::AlbumShot>, String> {
    let ids: Vec<String> = {
        let state = app.state::<AppState>();
        let lib = state.library.lock().unwrap();
        lib.games.iter().filter(|(_, e)| !e.hidden).map(|(id, _)| id.clone()).collect()
    };
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let games: Vec<(String, String)> = ids.into_iter().filter_map(|id| title_of(&state, &id).map(|t| (id, t))).collect();
        captures::album(&games)
    })
    .await
    .map_err(|e| e.to_string())
}

/// A game's name, without building its whole page.
fn title_of(state: &AppState, id: &str) -> Option<String> {
    let entry = state.library.lock().unwrap().games.get(id).cloned()?;
    Some(match (entry.kind, catalog::get(id)) {
        (library::EntryKind::Port, Some(game)) => game.title.to_string(),
        (library::EntryKind::Emulated, _) => roms::strip_serial(&entry.title?).to_string(),
        _ => entry.title?,
    })
}

#[tauri::command]
async fn capture_thumb(app: AppHandle, path: String) -> Result<Option<String>, String> {
    let cache = app.state::<AppState>().community_path.with_file_name("capturas-miniaturas");
    tauri::async_runtime::spawn_blocking(move || {
        use base64::Engine;
        let p = PathBuf::from(&path);
        if !captures::allowed(&p) {
            return Err("Arquivo fora das pastas de capturas.".to_string());
        }
        Ok(captures::thumbnail(&cache, &p).map(|b| format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(b))))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// A capture in full, for the viewer.
#[tauri::command]
async fn capture_picture(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = PathBuf::from(&path);
        if !captures::allowed(&p) {
            return Err("Arquivo fora das pastas de capturas.".to_string());
        }
        let bytes = captures::picture_bytes(&p).ok_or("Não deu para abrir a imagem.")?;
        let mime = if path.to_ascii_lowercase().ends_with(".png") { "image/png" } else if path.to_ascii_lowercase().ends_with(".webp") { "image/webp" } else { "image/jpeg" };
        use base64::Engine;
        Ok(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// A clip in the player Windows uses for videos, or a capture's folder in the Explorer.
#[tauri::command]
fn open_capture(app: AppHandle, path: String, folder: bool) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !captures::allowed(&p) {
        return Err("Arquivo fora das pastas de capturas.".into());
    }
    if folder {
        return app.opener().reveal_item_in_dir(&p).map_err(|e| e.to_string());
    }
    app.opener().open_path(path, None::<&str>).map_err(|e| e.to_string())
}

fn facts_dir(state: &AppState) -> PathBuf {
    state.community_path.with_file_name("fichas")
}

/// The facts sheet beside a port's page (facts.rs): catalog ports and the Comunidade's.
#[tauri::command]
async fn port_facts(app: AppHandle, repo: String) -> Result<facts::Facts, String> {
    let state = app.state::<AppState>();
    let in_catalog = catalog::games().iter().any(|g| g.repo.eq_ignore_ascii_case(&repo));
    if !(in_catalog || known_community_repo(&state, &repo)) {
        return Err("Port fora do catálogo e da Comunidade.".into());
    }
    let dir = facts_dir(&state);
    facts::get(&dir, &repo).await
}

/// The sheets fetched before, for the Instalar ports shelves (no request to GitHub).
#[tauri::command]
fn saved_port_facts(app: AppHandle) -> HashMap<String, facts::Facts> {
    facts::all_saved(&facts_dir(&app.state::<AppState>()))
}

#[tauri::command]
async fn community_release(app: AppHandle, repo: String) -> Result<Option<community::CommunityRelease>, String> {
    if !known_community_repo(&app.state::<AppState>(), &repo) {
        return Err("Port fora da lista da Comunidade.".into());
    }
    community::latest_release(&repo).await
}

/// Files kept when a community port is updated or uninstalled (common save/config places).
// Windows folder names ignore case, so one spelling each.
const COMMUNITY_KEEP: &[&str] = &["portable.txt", "saves/", "save/", "savedata/", "user/", "config/"];

/// "Instalar (experimental)": a community port's Windows .zip from its latest release.
/// `asset` None picks the most likely Windows file (used by "Atualizar").
#[tauri::command]
async fn install_community(app: AppHandle, repo: String, asset: Option<String>, title: String) -> Result<GameView, String> {
    if !known_community_repo(&app.state::<AppState>(), &repo) {
        return Err("Port fora da lista da Comunidade.".into());
    }
    let id = community::id_for(&repo);
    {
        let state = app.state::<AppState>();
        let s = state.sessions.lock().unwrap();
        if s.is_running(&id) || s.is_launching(&id) {
            return Err("Feche o jogo antes de atualizar.".into());
        }
        drop(s);
        if !state.installing.lock().unwrap().insert(id.clone()) {
            return Err("A instalação já está em andamento.".into());
        }
    }
    let result = install_community_inner(&app, &id, &repo, asset, &title).await;
    let state = app.state::<AppState>();
    state.installing.lock().unwrap().remove(&id);
    result?;
    tray::refresh(&app);
    view_any(&state, &id)
}

async fn install_community_inner(app: &AppHandle, id: &str, repo: &str, asset: Option<String>, title: &str) -> Result<(), String> {
    let asset = match asset {
        Some(a) => a,
        None => community::latest_release(repo)
            .await?
            .and_then(|r| r.assets.into_iter().next())
            .map(|a| a.name)
            .ok_or("Este port não tem mais uma versão para Windows.")?,
    };
    let release = community::release_for(repo, &asset).await?;
    let state = app.state::<AppState>();
    let target = state.games_root.join("community").join(id);
    let keep: Vec<String> = COMMUNITY_KEEP.iter().map(|s| s.to_string()).collect();
    backup_before_update(app, id).await?;
    install::install_release(app, id, &release, &target, &keep).await?;
    saves::restore(&state.pending_root.join(id), &target)?;
    let exes = community::find_executables(&target);
    if exes.is_empty() {
        return Err("O arquivo baixado não tem nenhum programa (.exe). Talvez este port precise ser compilado: veja a página do projeto.".into());
    }
    // The port's recomplauncher.json says which program is the game.
    let named = manifest::locate(&target, None).and_then(|p| manifest::read(&p).ok()).and_then(|m| m.program(&target));
    let exe = named.or_else(|| (exes.len() == 1).then(|| exes[0].clone()));
    let title = if title.trim().is_empty() { repo.split('/').nth(1).unwrap_or(repo) } else { title.trim() };
    {
        let mut lib = state.library.lock().unwrap();
        lib.add_community(id, &target, repo, title, &release.tag, exe);
    }
    state.latest.lock().unwrap().insert(id.to_string(), release);
    save(&state)
}

/// Programs a community port's Play button can start ("Escolher programa").
#[tauri::command]
fn list_executables(app: AppHandle, id: String) -> Result<Vec<String>, String> {
    let dir = app.state::<AppState>().library.lock().unwrap().install_dir(&id).ok_or("Jogo fora da biblioteca.")?;
    Ok(community::find_executables(&dir))
}

#[tauri::command]
fn set_executable(app: AppHandle, id: String, exe: String) -> Result<GameView, String> {
    let dir = app.state::<AppState>().library.lock().unwrap().install_dir(&id).ok_or("Jogo fora da biblioteca.")?;
    if !community::valid_exe(&dir, &exe) {
        return Err("Escolha um programa .exe de dentro da pasta do port.".into());
    }
    update_entry(&app, &id, |e| e.exe = Some(exe))
}

#[derive(Serialize)]
struct VersionInfo {
    tag: String,
    published: u64,
    size: u64,
}

/// "Escolher versão": the last releases with a Windows build.
#[tauri::command]
async fn list_versions(id: String) -> Result<Vec<VersionInfo>, String> {
    let game = game_or_err(&id)?;
    Ok(github::releases(game, 8)
        .await?
        .into_iter()
        .map(|r| VersionInfo { tag: r.tag, published: r.published, size: r.asset_size })
        .collect())
}

#[tauri::command]
fn set_ignore_updates(app: AppHandle, id: String, ignore: bool) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    state.library.lock().unwrap().games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?.ignore_updates = ignore;
    save(&state)?;
    view_any(&state, &id)
}

#[derive(Serialize)]
struct PcView {
    info: pcinfo::PcInfo,
    report: String,
}

/// "Seu PC" in Configurações. `refresh` reads everything again (after a driver update).
#[tauri::command]
async fn get_pc_info(refresh: bool) -> Result<PcView, String> {
    let info = tauri::async_runtime::spawn_blocking(move || pcinfo::get(refresh)).await.map_err(|e| e.to_string())?;
    Ok(PcView { report: pcinfo::report(&info), info })
}

/// What this PC means for one game ("Antes de jogar"): blocking problems first, then common
/// causes of trouble. For an installed game also its own files (precheck.rs). PC games only get
/// the checks of their own files; the port requirements say nothing about them.
#[tauri::command]
async fn pc_check(app: AppHandle, id: String) -> Result<Vec<pcinfo::Finding>, String> {
    let port = catalog::get(&id);
    let required = port.map(|g| g.cpu_features.clone()).unwrap_or_default();
    let entry = app.state::<AppState>().library.lock().unwrap().games.get(&id).cloned();
    let exe = entry.as_ref().and_then(|e| program_of(&id, e).map(|x| Path::new(&e.install_dir).join(x)));
    let kind = entry.as_ref().map(|e| e.kind).unwrap_or_default();
    let keeps_saves_inside = match kind {
        library::EntryKind::Community => true,
        library::EntryKind::Port => port.is_some_and(|g| g.saves.iter().any(|s| s.contains("{install}"))),
        library::EntryKind::PcGame | library::EntryKind::Emulated => false,
    };
    tauri::async_runtime::spawn_blocking(move || {
        let mut out = if kind == library::EntryKind::PcGame { Vec::new() } else { pcinfo::check(&pcinfo::get(false), &required, library::now()) };
        let own = exe.map(|x| precheck::check_game(&x, keeps_saves_inside)).unwrap_or_default();
        if !own.is_empty() {
            // The same fix found twice (Visual C++ missing for the PC and for this game): keep
            // the game's, which says which files.
            out.retain(|f| f.level != "ok" && !own.iter().any(|o| o.fix.is_some() && o.fix == f.fix));
            out.extend(own);
        }
        out.sort_by_key(|f| match f.level {
            "bad" => 0,
            "warn" => 1,
            _ => 2,
        });
        out
    })
    .await
    .map_err(|e| e.to_string())
}

/// "Instalar Visual C++" / "Instalar DirectX": from Microsoft only, signature checked, one
/// administrator prompt. Returns the message for the player.
#[tauri::command]
async fn install_runtime(which: String) -> Result<String, String> {
    let rt = precheck::runtime(&which).ok_or("Pacote desconhecido.")?;
    let msg = tauri::async_runtime::spawn_blocking(move || precheck::install(rt)).await.map_err(|e| e.to_string())??;
    // The page asks again with what is installed now.
    tauri::async_runtime::spawn_blocking(|| pcinfo::get(true)).await.map_err(|e| e.to_string())?;
    Ok(msg)
}

/// "Baixar agora": brings the game's OneDrive cloud-only files to this PC.
#[tauri::command]
async fn hydrate_game(app: AppHandle, id: String) -> Result<usize, String> {
    let dir = app.state::<AppState>().library.lock().unwrap().games.get(&id).map(|e| PathBuf::from(&e.install_dir)).ok_or("Jogo fora da biblioteca.")?;
    tauri::async_runtime::spawn_blocking(move || precheck::hydrate(&dir)).await.map_err(|e| e.to_string())?
}

/// The game's program, for Windows' per-program graphics setting.
fn game_exe(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    let entry = app.state::<AppState>().library.lock().unwrap().games.get(id).cloned().ok_or("Jogo fora da biblioteca.")?;
    match catalog::get(id) {
        Some(game) => Ok(Path::new(&entry.install_dir).join(game.program_in(Path::new(&entry.install_dir)))),
        None => pc_exe(&entry).ok_or_else(|| "Jogo sem programa definido.".to_string()),
    }
}

#[derive(Serialize)]
struct GraphicsView {
    /// Video cards other than Windows' basic adapter.
    gpus: Vec<String>,
    /// 0 = Windows decides, 1 = power saving, 2 = high performance.
    preference: u8,
    /// N64: Recompiled ports: "Auto", "D3D12" or "Vulkan"; None otherwise or before the first run.
    api: Option<String>,
    n64: bool,
}

#[tauri::command]
async fn get_graphics(app: AppHandle, id: String) -> Result<GraphicsView, String> {
    let exe = game_exe(&app, &id)?;
    let info = tauri::async_runtime::spawn_blocking(|| pcinfo::get(false)).await.map_err(|e| e.to_string())?;
    let dir = app.state::<AppState>().library.lock().unwrap().games.get(&id).map(|e| PathBuf::from(&e.install_dir));
    let game = catalog::get(&id);
    let n64 = game.map(|g| matches!(g.files, catalog::Verifier::N64Rom { .. })).unwrap_or(false);
    let api = match (game, dir.as_deref()) {
        (Some(g), Some(d)) if n64 => files::n64_graphics_api(g, d),
        _ => None,
    };
    Ok(GraphicsView {
        gpus: info.gpus.iter().filter(|g| pcinfo::is_card(g)).map(|g| g.name.clone()).collect(),
        preference: pcinfo::gpu_preference(&exe),
        api,
        n64,
    })
}

#[derive(Serialize)]
struct ShaderView {
    bytes: u64,
    files: u64,
    /// No cache yet: the next start compiles everything.
    first_time: bool,
    /// The video driver changed since the game last closed.
    driver_changed: bool,
    /// "Desfazer limpeza" is possible.
    backup: bool,
}

fn shader_target(app: &AppHandle, id: &str) -> Result<Vec<PathBuf>, String> {
    let game = game_or_err(id)?;
    let dir = app.state::<AppState>().library.lock().unwrap().games.get(id).map(|e| PathBuf::from(&e.install_dir)).ok_or("Jogo fora da biblioteca.")?;
    Ok(files::shader_dirs(game, &dir))
}

/// The game page's "Cache de shaders"; None for ports without one.
#[tauri::command]
async fn get_shader_cache(app: AppHandle, id: String) -> Result<Option<ShaderView>, String> {
    let dirs = match catalog::get(&id) {
        Some(_) => shader_target(&app, &id)?,
        None => return Ok(None),
    };
    if dirs.is_empty() {
        return Ok(None);
    }
    let recorded = app.state::<AppState>().library.lock().unwrap().games.get(&id).and_then(|e| e.shader_driver.clone());
    let dirs2 = dirs.clone();
    let (bytes, files, current) = tauri::async_runtime::spawn_blocking(move || {
        let (b, f) = dirs2.iter().map(|d| files::dir_size(d)).fold((0, 0), |a, x| (a.0 + x.0, a.1 + x.1));
        (b, f, pcinfo::driver_signature(&pcinfo::get(false)))
    })
    .await
    .map_err(|e| e.to_string())?;
    Ok(Some(ShaderView {
        bytes,
        files,
        first_time: files == 0,
        driver_changed: files > 0 && !current.is_empty() && recorded.map(|r| r != current).unwrap_or(false),
        backup: dirs.iter().any(|d| files::shader_backup(d).is_dir()),
    }))
}

/// Remembers the video drivers a game's shader cache was built with (when it closes).
pub(crate) fn remember_shader_driver(app: &AppHandle, id: &str) {
    if catalog::get(id).map(|g| g.shader_cache.is_empty()).unwrap_or(true) {
        return;
    }
    let signature = pcinfo::driver_signature(&pcinfo::get(false));
    if signature.is_empty() {
        return;
    }
    let state = app.state::<AppState>();
    if let Some(e) = state.library.lock().unwrap().games.get_mut(id) {
        e.shader_driver = Some(signature);
    }
    let _ = save(&state);
}

/// "Limpar cache de shaders": the cache moves aside (one copy kept for "Desfazer"); the port
/// compiles everything again on its next start.
#[tauri::command]
async fn clear_shader_cache(app: AppHandle, id: String) -> Result<(), String> {
    if app.state::<AppState>().sessions.lock().unwrap().is_running(&id) {
        return Err("Feche o jogo antes de limpar o cache de shaders.".into());
    }
    let dirs = shader_target(&app, &id)?;
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        for d in dirs.iter().filter(|d| d.is_dir()) {
            let backup = files::shader_backup(d);
            // The older copy steps aside first and is only deleted once the cache moved, so a
            // failure leaves everything as it was.
            let old = backup.with_extension("recomphub-apagar");
            let had_old = backup.exists();
            if had_old {
                let _ = std::fs::remove_dir_all(&old);
                std::fs::rename(&backup, &old).map_err(|e| format!("Não consegui mexer na cópia anterior do cache: {e}"))?;
            }
            if let Err(e) = std::fs::rename(d, &backup) {
                if had_old {
                    let _ = std::fs::rename(&old, &backup);
                }
                return Err(format!("Não consegui limpar o cache (o jogo está aberto?): {e}"));
            }
            if had_old {
                let _ = std::fs::remove_dir_all(&old);
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;
    // The new cache will be built by the driver in use now.
    remember_shader_driver(&app, &id);
    Ok(())
}

/// "Desfazer limpeza": the copy comes back, replacing whatever the port rebuilt since.
#[tauri::command]
async fn undo_shader_clear(app: AppHandle, id: String) -> Result<(), String> {
    if app.state::<AppState>().sessions.lock().unwrap().is_running(&id) {
        return Err("Feche o jogo antes.".into());
    }
    let dirs = shader_target(&app, &id)?;
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        for d in &dirs {
            let backup = files::shader_backup(d);
            if !backup.is_dir() {
                continue;
            }
            if d.exists() {
                std::fs::remove_dir_all(d).map_err(|e| e.to_string())?;
            }
            std::fs::rename(&backup, d).map_err(|e| format!("Não consegui devolver o cache: {e}"))?;
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn set_gpu_preference(app: AppHandle, id: String, preference: u8) -> Result<(), String> {
    pcinfo::set_gpu_preference(&game_exe(&app, &id)?, preference)
}

#[tauri::command]
fn set_graphics_api(app: AppHandle, id: String, api: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    if state.sessions.lock().unwrap().is_running(&id) {
        return Err("Feche o jogo antes: ele regrava as configurações de vídeo ao sair.".into());
    }
    let game = game_or_err(&id)?;
    let dir = state.library.lock().unwrap().games.get(&id).map(|e| PathBuf::from(&e.install_dir)).ok_or("Jogo fora da biblioteca.")?;
    files::set_n64_graphics_api(game, &dir, &api)
}

/// Segurança do Windows > Proteção contra vírus e ameaças, where quarantined files are.
#[tauri::command]
fn open_windows_security(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    app.opener().open_url("windowsdefender://threat/", None::<&str>).map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct FpsStatus {
    /// PresentMon downloaded.
    tool: bool,
    /// The account may read the frame events in this sign-in.
    permission: bool,
    /// Granted, but Windows only applies it after signing out and in.
    pending_sign_in: bool,
    enabled: bool,
    error: Option<String>,
}

#[tauri::command]
async fn fps_status(app: AppHandle) -> Result<FpsStatus, String> {
    let tool = fps::tool_path(&app).map(|p| p.is_file()).unwrap_or(false);
    let permission = tauri::async_runtime::spawn_blocking(fps::has_permission).await.map_err(|e| e.to_string())?;
    let s = app.state::<AppState>().settings.lock().unwrap().clone();
    Ok(FpsStatus { tool, permission, pending_sign_in: !permission && s.fps_permission_granted, enabled: s.fps_overlay, error: fps::last_error() })
}

#[tauri::command]
async fn fps_download(app: AppHandle) -> Result<String, String> {
    let tag = fps::download(&app).await?;
    Ok(format!("PresentMon {tag} baixado e conferido (assinatura digital da Intel)."))
}

#[tauri::command]
async fn fps_request_permission(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(fps::request_permission).await.map_err(|e| e.to_string())??;
    let state = app.state::<AppState>();
    let mut s = state.settings.lock().unwrap();
    s.fps_permission_granted = true;
    s.save(&state.settings_path)
}

#[tauri::command]
fn set_fps_overlay(app: AppHandle, enabled: bool) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.fps_overlay = enabled;
        s.save(&state.settings_path)?;
    }
    if !enabled {
        fps::stop(&app, None);
    }
    Ok(())
}

/// "Pular esta versão" (`skip`) or "Avisar de novo". Skips the newest release known now.
#[tauri::command]
fn skip_update(app: AppHandle, id: String, skip: bool) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    let latest = state.latest.lock().unwrap().get(&id).map(|r| r.tag.clone());
    if skip && latest.is_none() {
        return Err("Ainda não sei qual é a versão nova. Clique em Verificar atualizações e tente de novo.".into());
    }
    state.library.lock().unwrap().games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?.skipped_version =
        if skip { latest } else { None };
    save(&state)?;
    view_any(&state, &id)
}

#[tauri::command]
fn reset_playtime(app: AppHandle, id: String) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    {
        let mut lib = state.library.lock().unwrap();
        let e = lib.games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?;
        e.total_seconds = 0;
        e.last_played = None;
        e.play_count = 0;
    }
    save(&state)?;
    {
        let mut history = state.history.lock().unwrap();
        let profile = state.profiles.lock().unwrap().active.clone();
        history.sessions.retain(|r| r.id != id || r.profile != profile);
        history.save(&state.history_path)?;
    }
    view_any(&state, &id)
}

/// What "Desinstalar" is about to erase, shown in the warning before anything goes.
#[derive(Serialize)]
struct UninstallInfo {
    path: String,
    files: u64,
    bytes: u64,
    /// Saves and settings inside the folder that can be kept for the next install.
    saves: Vec<String>,
    /// The folder was chosen by the player (not installed by Shelfport).
    own_folder: bool,
}

/// A folder chosen by the player can be erased only when it is clearly a game's own folder:
/// at least two levels deep, and not Windows, the user's folder or one of its known folders
/// (Desktop, Documentos, Downloads...), nor a folder that holds any of those.
fn safe_to_delete(dir: &Path, home: Option<&Path>, windows: Option<&Path>) -> bool {
    let same = |a: &Path, b: &Path| a.to_string_lossy().trim_end_matches(['\\', '/']).eq_ignore_ascii_case(b.to_string_lossy().trim_end_matches(['\\', '/']));
    let inside = |a: &Path, b: &Path| a.to_string_lossy().to_lowercase().starts_with(&b.to_string_lossy().to_lowercase());
    if !dir.is_absolute() || dir.components().count() < 4 {
        return false;
    }
    if let Some(w) = windows {
        if inside(dir, w) {
            return false;
        }
    }
    if let Some(h) = home {
        // The user's folder, anything above it, and its known folders themselves.
        if inside(h, dir) {
            return false;
        }
        const KNOWN: &[&str] = &[
            "Desktop", "Documents", "Downloads", "Pictures", "Music", "Videos", "OneDrive", "AppData",
            r"AppData\Roaming", r"AppData\Local", r"AppData\LocalLow", "Saved Games", "Favorites",
        ];
        if KNOWN.iter().any(|k| same(dir, &h.join(k))) {
            return false;
        }
    }
    true
}

/// The port's folder, its saves, and whether the player chose it; refused for anything that is
/// not a port, a missing folder, or a folder not safe to erase.
fn uninstall_target(state: &AppState, id: &str) -> Result<(PathBuf, Vec<PathBuf>, bool), String> {
    let game = catalog::get(id);
    let entry = state.library.lock().unwrap().games.get(id).cloned().ok_or("Jogo fora da biblioteca.")?;
    if entry.kind == library::EntryKind::Emulated {
        return Err("Jogos de console não se desinstalam: use \"Remover da biblioteca\". O arquivo do jogo continua onde está.".into());
    }
    if game.is_none() && entry.repo.is_none() {
        return Err("Só ports se desinstalam por aqui. Jogos da Steam, Epic e GOG saem pela própria loja; os outros, pelo Windows (Configurações > Aplicativos).".into());
    }
    let dir = PathBuf::from(&entry.install_dir);
    if !dir.is_dir() {
        return Err("A pasta do jogo não existe mais. Use \"Remover da biblioteca\".".into());
    }
    let own = !(dir.starts_with(&state.games_root) && dir != state.games_root);
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from);
    let windows = std::env::var_os("SystemRoot").map(PathBuf::from);
    if own && (state.games_root.starts_with(&dir) || !safe_to_delete(&dir, home.as_deref(), windows.as_deref())) {
        return Err(format!(
            "Por segurança, o Shelfport não apaga {}: é uma pasta do sistema ou do usuário. Apague à mão o que quiser e use \"Remover da biblioteca\".",
            dir.display()
        ));
    }
    let owned = match game {
        Some(game) => saves::owned_paths(&dir, &game.keep_on_update, files::save_dir(game, &dir).as_deref()),
        None => {
            let keep: Vec<String> = COMMUNITY_KEEP.iter().map(|s| s.to_string()).collect();
            saves::owned_paths(&dir, &keep, None)
        }
    };
    let owned = owned.into_iter().filter(|r| dir.join(r).exists()).collect();
    Ok((dir, owned, own))
}

/// Files and bytes under a folder, without following links (capped, it is only for the warning).
fn folder_size(dir: &Path) -> (u64, u64) {
    let (mut files, mut bytes) = (0u64, 0u64);
    let mut stack = vec![dir.to_path_buf()];
    while let Some(d) = stack.pop() {
        let Ok(list) = std::fs::read_dir(&d) else { continue };
        for e in list.flatten() {
            let Ok(m) = std::fs::symlink_metadata(e.path()) else { continue };
            if m.is_dir() {
                stack.push(e.path());
            } else {
                files += 1;
                bytes += m.len();
            }
            if files > 500_000 {
                return (files, bytes);
            }
        }
    }
    (files, bytes)
}

#[tauri::command]
fn uninstall_info(app: AppHandle, id: String) -> Result<UninstallInfo, String> {
    let state = app.state::<AppState>();
    let (dir, owned, own_folder) = uninstall_target(&state, &id)?;
    let (files, bytes) = folder_size(&dir);
    Ok(UninstallInfo {
        path: dir.display().to_string(),
        files,
        bytes,
        saves: owned.iter().map(|p| p.display().to_string()).collect(),
        own_folder,
    })
}

/// Deletes a port's whole folder. `keep_saves` first moves its saves and settings aside, and
/// they come back on the next install.
#[tauri::command]
fn uninstall_game(app: AppHandle, id: String, keep_saves: bool) -> Result<Vec<String>, String> {
    let state = app.state::<AppState>();
    {
        let s = state.sessions.lock().unwrap();
        if s.is_running(&id) || s.is_launching(&id) {
            return Err("Feche o jogo antes de desinstalar.".into());
        }
    }
    if state.installing.lock().unwrap().contains(&id) {
        return Err("Espere a instalação terminar.".into());
    }
    let (dir, owned, _) = uninstall_target(&state, &id)?;
    let kept = if keep_saves { saves::preserve(&dir, &owned, &state.pending_root.join(&id))? } else { Vec::new() };
    std::fs::remove_dir_all(&dir).map_err(|e| format!("Não consegui apagar {}: {e}. Feche o que estiver usando a pasta e tente de novo.", dir.display()))?;
    state.library.lock().unwrap().remove(&id);
    save(&state)?;
    Ok(kept)
}

#[derive(Serialize)]
struct BackupResult {
    path: String,
    games: usize,
    files: usize,
}

/// "Backup dos saves": every port's saves in one dated .zip.
#[tauri::command]
async fn backup_saves(app: AppHandle) -> Result<BackupResult, String> {
    let (items, folder) = {
        let state = app.state::<AppState>();
        let lib = state.library.lock().unwrap();
        let items: Vec<(String, PathBuf)> = lib
            .games
            .iter()
            .filter_map(|(id, e)| {
                let game = catalog::get(id)?;
                Some((id.clone(), files::save_dir(game, Path::new(&e.install_dir))?))
            })
            .collect();
        (items, state.backups_root.clone())
    };
    if items.is_empty() {
        return Err("Nenhum port da biblioteca tem saves ainda.".into());
    }
    let games = items.len();
    let date = library::date(library::now());
    let (path, files) = tauri::async_runtime::spawn_blocking(move || saves::backup(&items, &folder, &date))
        .await
        .map_err(|e| e.to_string())??;
    Ok(BackupResult { path: path.display().to_string(), games, files })
}

/// Folders whose contents count as the game's saves, labelled for the backup .zip.
/// Catalog port: the port's save folder. Community port: its save folders inside the port.
/// PC game: none (Ludusavi knows them).
pub(crate) fn save_sources(state: &AppState, id: &str) -> Vec<(String, PathBuf)> {
    let Some(entry) = state.library.lock().unwrap().games.get(id).cloned() else { return vec![] };
    let dir = PathBuf::from(&entry.install_dir);
    match entry.kind {
        library::EntryKind::Port => catalog::get(id)
            .and_then(|game| files::save_dir(game, &dir))
            .map(|d| vec![("saves".to_string(), d)])
            .unwrap_or_default(),
        library::EntryKind::Community | library::EntryKind::PcGame => {
            // The port says where it saves: that wins over a guess.
            if let Some((_, Ok(m))) = port_manifest(&entry) {
                let places = manifest::Places { install: &dir, picked: &entry.picked, pad: "" };
                let found = manifest::save_folders(&m, &places);
                if !found.is_empty() {
                    return found;
                }
            }
            if entry.kind == library::EntryKind::PcGame {
                return vec![];
            }
            ["saves", "save", "savedata", "user"]
                .iter()
                .map(|n| (n.to_string(), dir.join(n)))
                .filter(|(_, p)| p.is_dir())
                .collect()
        }
        library::EntryKind::Emulated => vec![],
    }
}

#[derive(Serialize, Clone)]
struct BackupEvent {
    id: String,
    title: String,
    /// "created", "unchanged", "empty", "synced", "sync_error", "ludusavi", "ludusavi_error" or "error"
    result: &'static str,
    /// What the toast says; empty when there is nothing to tell aloud.
    message: String,
}

/// What the page hears about the backup made when a game closes. Every outcome is told, so the
/// session summary (decision 110) can say whether the saves are safe; "unchanged" (the same as
/// the newest backup) and "empty" (no save yet) carry no message, so no toast.
fn backup_news(made: &Result<autosave::Made, String>, title: &str) -> (&'static str, String) {
    match made {
        Ok(autosave::Made::Created(_)) => ("created", format!("Backup dos saves de {title} feito.")),
        Ok(autosave::Made::Unchanged) => ("unchanged", String::new()),
        Ok(autosave::Made::Empty) => ("empty", String::new()),
        Err(e) => ("error", format!("{title}: {e}")),
    }
}

/// The copy of the newest backup for the player's other PCs. Its failure is "sync_error", not
/// "error": the backup on this PC was made (or was already there), only the copy failed.
fn sync_news(pushed: &Result<bool, String>, title: &str) -> Option<(&'static str, String)> {
    match pushed {
        Ok(true) => Some(("synced", format!("Save de {title} enviado para os seus outros PCs."))),
        Ok(false) => None,
        Err(e) => Some(("sync_error", format!("O save de {title} está guardado neste PC, mas não foi para os seus outros PCs: {e}"))),
    }
}

/// After a session: a backup of the saves (when they changed), and for PC games, Ludusavi's
/// backup when the player turned it on. Runs on its own thread.
pub(crate) fn backup_after_session(app: AppHandle, id: String) {
    std::thread::spawn(move || {
        let state = app.state::<AppState>();
        let settings = state.settings.lock().unwrap().clone();
        let Ok(view) = view_any(&state, &id) else { return };
        let title = view.title.clone();
        let emit = |result: &'static str, message: String| {
            let _ = app.emit("backup", BackupEvent { id: id.clone(), title: title.clone(), result, message });
        };
        let sources = save_sources(&state, &id);
        if settings.auto_backup && !sources.is_empty() {
            let made = autosave::make(&state.auto_root, &id, &sources, "ao fechar o jogo", settings.backup_keep as usize, library::now());
            let (result, message) = backup_news(&made, &title);
            emit(result, message);
            // And the copy for the player's other PCs, when a shared folder is chosen.
            if let Some(shared) = sync_config(&state).folder() {
                if let Some((result, message)) = sync_news(&sync::push(&shared, &state.auto_root, &id, &sync::pc_name()), &title) {
                    emit(result, message);
                }
            }
        }
        if settings.ludusavi_auto && view.kind == "pc_game" {
            if let Some(exe) = ludusavi::locate(&settings.ludusavi_path) {
                match ludusavi_backup_now(&state, &id, &exe) {
                    Ok(o) if o.processed => emit("ludusavi", format!("Ludusavi: backup de {} ({} arquivo(s)).", o.name, o.files)),
                    Ok(_) => {}
                    // Its own word: Shelfport's backup above may be fine.
                    Err(e) => emit("ludusavi_error", format!("Ludusavi, {title}: {e}")),
                }
            }
        }
    });
}

fn ludusavi_backup_now(state: &AppState, id: &str, exe: &Path) -> Result<ludusavi::Outcome, String> {
    let (known, title) = {
        let lib = state.library.lock().unwrap();
        let e = lib.games.get(id).ok_or("Jogo fora da biblioteca.")?;
        (e.ludusavi_name.clone(), e.title.clone().unwrap_or_default())
    };
    let name = match known {
        Some(n) => n,
        None => {
            let n = ludusavi::find(exe, &title)?.ok_or_else(|| {
                format!("o Ludusavi não conhece \"{title}\". Escreva o nome como o Ludusavi chama o jogo na página do jogo.")
            })?;
            if let Some(e) = state.library.lock().unwrap().games.get_mut(id) {
                e.ludusavi_name = Some(n.clone());
            }
            save(state)?;
            n
        }
    };
    ludusavi::backup(exe, &name)
}

#[derive(Serialize)]
struct GameBackups {
    backups: Vec<autosave::BackupInfo>,
    /// Where the saves are (label, folder).
    sources: Vec<(String, String)>,
    last_change: Option<u64>,
    keep: u32,
    auto_backup: bool,
    /// PC game: Ludusavi found on this PC, and the name it knows the game by.
    ludusavi: Option<String>,
    ludusavi_name: Option<String>,
}

#[tauri::command]
async fn get_backups(app: AppHandle, id: String) -> Result<GameBackups, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let settings = state.settings.lock().unwrap().clone();
        let sources = save_sources(&state, &id);
        let ludusavi_name = state.library.lock().unwrap().games.get(&id).and_then(|e| e.ludusavi_name.clone());
        GameBackups {
            backups: autosave::list(&state.auto_root, &id),
            last_change: autosave::newest_change(&sources),
            sources: sources.iter().map(|(l, p)| (l.clone(), p.display().to_string())).collect(),
            keep: settings.backup_keep,
            auto_backup: settings.auto_backup,
            ludusavi: ludusavi::locate(&settings.ludusavi_path).map(|p| p.display().to_string()),
            ludusavi_name,
        }
    })
    .await
    .map_err(|e| e.to_string())
}

// ---- Saves em outros PCs (sync.rs) ----

fn sync_path(state: &AppState) -> PathBuf {
    state.settings_path.with_file_name("sync.json")
}

fn sync_config(state: &AppState) -> sync::Config {
    sync::Config::load(&sync_path(state))
}

#[derive(Serialize)]
struct SyncView {
    /// The shared folder, or empty.
    dir: String,
    /// False when the folder is chosen but not there now (a pen drive out, a drive offline).
    reachable: bool,
    /// This PC as the others see it.
    pc: String,
}

fn sync_view(state: &AppState) -> SyncView {
    let c = sync_config(state);
    SyncView { reachable: c.folder().is_some(), dir: c.dir, pc: sync::pc_name() }
}

#[tauri::command]
fn get_sync(app: AppHandle) -> SyncView {
    sync_view(&app.state::<AppState>())
}

/// "Escolher pasta": a folder the player already keeps in sync between their PCs.
#[tauri::command]
async fn choose_sync_dir(app: AppHandle) -> Result<Option<SyncView>, String> {
    let Some(dir) = pick_folder(&app, "Escolha uma pasta que você já sincroniza (OneDrive, Google Drive, Dropbox)") else {
        return Ok(None);
    };
    let state = app.state::<AppState>();
    sync::Config { dir: dir.display().to_string() }.save(&sync_path(&state))?;
    Ok(Some(sync_view(&state)))
}

/// "Parar de sincronizar": forgets the folder; what is in it stays there.
#[tauri::command]
fn clear_sync_dir(app: AppHandle) -> Result<SyncView, String> {
    let state = app.state::<AppState>();
    sync::Config::default().save(&sync_path(&state))?;
    Ok(sync_view(&state))
}

/// How this PC's saves of one game stand against the other PCs'. None: no folder chosen, the
/// folder is away, or Shelfport does not know where this game keeps its saves.
#[tauri::command]
async fn sync_status(app: AppHandle, id: String) -> Result<Option<sync::Status>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let shared = sync_config(&state).folder()?;
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return None;
        }
        let local = autosave::fingerprint_now(&sources);
        Some(sync::status(&shared, &id, &sync::pc_name(), local.as_deref()))
    })
    .await
    .map_err(|e| e.to_string())
}

/// "Trazer o save": the other PC's saves take the place of this PC's, which are backed up first.
#[tauri::command]
async fn sync_pull(app: AppHandle, id: String, pc: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        not_running(&state, &id)?;
        let shared = sync_config(&state).folder().ok_or("A pasta de sincronização não está disponível agora.")?;
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return Err("O Shelfport não sabe onde este jogo guarda os saves.".to_string());
        }
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        // What this PC has now is kept, and nothing is trimmed until the swap is done.
        autosave::make(&state.auto_root, &id, &sources, "antes de trazer o save de outro PC", usize::MAX, library::now())?;
        let file = sync::fetch(&shared, &state.auto_root, &id, &pc)?;
        let n = autosave::restore(&state.auto_root, &id, &file, &sources)?;
        autosave::trim(&state.auto_root, &id, keep);
        Ok(format!("Save de {pc} no lugar ({n} arquivo(s)). O que estava neste PC ficou num backup."))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// "Enviar o deste PC": backs up the saves as they are and sends that copy, so this PC's
/// becomes the newest one.
#[tauri::command]
async fn sync_push(app: AppHandle, id: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let shared = sync_config(&state).folder().ok_or("A pasta de sincronização não está disponível agora.")?;
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return Err("O Shelfport não sabe onde este jogo guarda os saves.".to_string());
        }
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        if let autosave::Made::Empty = autosave::make(&state.auto_root, &id, &sources, "para enviar aos outros PCs", keep, library::now())? {
            return Err("Ainda não há saves deste jogo neste PC.".to_string());
        }
        // The newest backup may be older than another PC's copy (same saves, backed up before):
        // a fresh one makes this PC's the one the others are offered.
        let pc = sync::pc_name();
        let behind = sync::status(&shared, &id, &pc, None).other.map(|o| o.created).unwrap_or(0);
        let newest = autosave::list(&state.auto_root, &id).first().map(|b| b.created).unwrap_or(0);
        if newest <= behind {
            autosave::make_again(&state.auto_root, &id, &sources, "para enviar aos outros PCs", keep, library::now())?;
        }
        sync::push(&shared, &state.auto_root, &id, &pc)?;
        Ok("Save deste PC enviado. Os outros PCs vão oferecer este.".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn not_running(state: &AppState, id: &str) -> Result<(), String> {
    let s = state.sessions.lock().unwrap();
    if s.is_running(id) || s.is_launching(id) {
        return Err("Feche o jogo primeiro.".into());
    }
    Ok(())
}

/// "Fazer backup agora".
#[tauri::command]
async fn backup_now(app: AppHandle, id: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return Err("O Shelfport não sabe onde este jogo guarda os saves.".to_string());
        }
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        match autosave::make(&state.auto_root, &id, &sources, "manual", keep, library::now())? {
            autosave::Made::Created(b) => Ok(format!("Backup feito: {} arquivo(s).", b.files)),
            autosave::Made::Unchanged => Ok("Os saves não mudaram desde o último backup.".to_string()),
            autosave::Made::Empty => Err("Ainda não há saves deste jogo.".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Puts a backup back, after backing up the saves as they are now.
#[tauri::command]
async fn restore_backup(app: AppHandle, id: String, file: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        not_running(&state, &id)?;
        let sources = save_sources(&state, &id);
        if sources.is_empty() {
            return Err("O Shelfport não sabe onde este jogo guarda os saves.".to_string());
        }
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        // Nothing is trimmed until the restore is done, so the chosen backup cannot go away.
        autosave::make(&state.auto_root, &id, &sources, "antes de restaurar", usize::MAX, library::now())?;
        let n = autosave::restore(&state.auto_root, &id, &file, &sources)?;
        autosave::trim(&state.auto_root, &id, keep);
        Ok(format!("Backup restaurado ({n} arquivo(s)). Os saves de antes ficaram num backup \"antes de restaurar\"."))
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---- Traga seu progresso: the save of an N64 emulator goes on in the port (carry.rs) ----

/// What carrying a save needs to know about a port: its save reader, its save file and a word
/// of the game's name. None for games whose save Shelfport cannot read.
fn carry_target(state: &AppState, id: &str) -> Option<(&'static str, PathBuf, &'static str)> {
    let game = catalog::get(id)?;
    let reader = achievements::builtin().games.get(id)?.reader.as_str();
    let catalog::Verifier::N64Rom { name_hint, .. } = &game.files else { return None };
    let dir = state.library.lock().unwrap().install_dir(id)?;
    Some((reader, files::n64_save_file(game, &dir)?, name_hint.as_str()))
}

/// Where the N64 emulators on this PC leave their saves: the ones Shelfport opens, and the
/// usual folders of RetroArch and Project64.
fn n64_save_places(state: &AppState) -> Vec<(String, carry::Place)> {
    use carry::Place::{Beside, Folder};
    let st = state.emu.lock().unwrap().clone();
    let env = |v: &str| std::env::var_os(v).map(PathBuf::from);
    let mut out = Vec::new();
    let rmg = emu::emulator("rmg").and_then(|e| emu::locate(&st, e, &[])).and_then(|f| f.exe.parent().map(Path::to_path_buf));
    out.extend(rmg.into_iter().chain(env("APPDATA").map(|p| p.join("RMG"))).map(|d| ("RMG".to_string(), Folder(d.join("Save").join("Game")))));
    let ares = emu::emulator("ares").and_then(|e| emu::locate(&st, e, &[])).and_then(|f| f.exe.parent().map(Path::to_path_buf));
    for base in ares.into_iter().chain(env("LOCALAPPDATA").map(|p| p.join("ares"))) {
        let chosen = std::fs::read_to_string(base.join("settings.bml")).ok().and_then(|t| carry::ares_saves(&t));
        out.extend([Some(base.join("Saves")), chosen].into_iter().flatten().map(|d| ("ares".to_string(), Folder(d.join("Nintendo 64")))));
    }
    // ares keeps the save beside the game unless the player chose a folder.
    let games = state.library.lock().unwrap().games.clone();
    for e in games.values().filter(|e| e.kind == library::EntryKind::Emulated && e.system.as_deref() == Some("n64")) {
        out.push(("ares".to_string(), Beside(Path::new(&e.install_dir).join(e.exe.as_deref().unwrap_or("")))));
    }
    let retroarch = [env("APPDATA").map(|p| p.join("RetroArch")), env("SystemDrive").map(|p| PathBuf::from(format!("{}\\RetroArch-Win64", p.display())))];
    out.extend(retroarch.into_iter().flatten().map(|d| ("RetroArch".to_string(), Folder(d.join("saves")))));
    for base in [env("ProgramFiles(x86)"), env("ProgramFiles")].into_iter().flatten() {
        out.extend(["Project64", "Project64 3.0"].iter().map(|n| ("Project64".to_string(), Folder(base.join(n).join("Save")))));
    }
    out
}

#[derive(Serialize)]
struct CarryView {
    /// What the port's own save says now; empty when there is none.
    port: BTreeMap<String, u64>,
    port_date: Option<u64>,
    found: Vec<carry::Found>,
}

/// The game's saves in the emulators of this PC, compared with the port's. Only reads.
#[tauri::command]
async fn find_emulator_saves(app: AppHandle, id: String) -> Result<Option<CarryView>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let (reader, file, hint) = carry_target(&state, &id)?;
        let now = std::fs::read(&file).ok();
        Some(CarryView {
            found: carry::find(reader, hint, &n64_save_places(&state), now.as_deref()),
            port: now.as_deref().map(|b| achievements::read_bytes(reader, b)).unwrap_or_default(),
            port_date: now.as_ref().map(|_| carry::modified(&file)),
        })
    })
    .await
    .map_err(|e| e.to_string())
}

/// "Escolher o arquivo do save": for an emulator kept somewhere else. Only reads.
#[tauri::command]
async fn pick_emulator_save(app: AppHandle, id: String) -> Result<Option<carry::Found>, String> {
    let (reader, file, _) = carry_target(&app.state::<AppState>(), &id).ok_or("O Shelfport ainda não sabe ler o save deste jogo.")?;
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha o save do emulador"))
        .add_filter(crate::i18n::t("Save de N64"), &["eep", "eeprom", "sra", "ram", "fla", "flash", "srm"])
        .add_filter(crate::i18n::t("Todos os arquivos"), &["*"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(path) = picked else { return Ok(None) };
    carry::describe(reader, &path, "", std::fs::read(&file).ok().as_deref()).map(Some)
}

/// "Continuar de onde parei": puts a converted copy of the emulator's save in the port, after
/// backing up what the port has. Only on the player's click, and the emulator's own save is
/// never touched (decision 112).
#[tauri::command]
async fn bring_emulator_save(app: AppHandle, id: String, path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        not_running(&state, &id)?;
        let (reader, file, _) = carry_target(&state, &id).ok_or("O Shelfport ainda não sabe ler o save deste jogo.")?;
        let save = carry::read(reader, Path::new(&path))?;
        let folder = file.parent().ok_or("Pasta de saves inválida.")?.to_path_buf();
        std::fs::create_dir_all(&folder).map_err(|e| format!("Não consegui criar a pasta de saves: {e}"))?;
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        let sources = vec![("saves".to_string(), folder)];
        let made = autosave::make(&state.auto_root, &id, &sources, "antes de trazer o save do emulador", usize::MAX, library::now())?;
        carry::write(&file, &save.data)?;
        autosave::trim(&state.auto_root, &id, keep);
        Ok(match made {
            autosave::Made::Empty => "Pronto: o port continua de onde você parou no emulador.",
            _ => "Pronto: o port continua de onde você parou no emulador. O save que estava no port ficou num backup.",
        }
        .to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn set_backup_locked(app: AppHandle, id: String, file: String, locked: bool) -> Result<(), String> {
    autosave::set_locked(&app.state::<AppState>().auto_root, &id, &file, locked)
}

#[tauri::command]
fn open_game_backups(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    if !state.library.lock().unwrap().games.contains_key(&id) {
        return Err("Jogo fora da biblioteca.".into());
    }
    let folder = state.auto_root.join(&id);
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    app.opener().open_path(folder.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct BackupSettings {
    auto_backup: bool,
    backup_keep: u32,
    ludusavi_auto: bool,
    /// Where ludusavi.exe was found, if anywhere.
    ludusavi: Option<String>,
    ludusavi_page: &'static str,
}

#[tauri::command]
fn get_backup_settings(app: AppHandle) -> BackupSettings {
    let s = app.state::<AppState>().settings.lock().unwrap().clone();
    BackupSettings {
        auto_backup: s.auto_backup,
        backup_keep: s.backup_keep,
        ludusavi_auto: s.ludusavi_auto,
        ludusavi: ludusavi::locate(&s.ludusavi_path).map(|p| p.display().to_string()),
        ludusavi_page: ludusavi::PROJECT_PAGE,
    }
}

#[tauri::command]
fn set_backup_settings(app: AppHandle, auto_backup: bool, backup_keep: u32, ludusavi_auto: bool) -> Result<BackupSettings, String> {
    {
        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.auto_backup = auto_backup;
        s.backup_keep = backup_keep.clamp(1, 100);
        s.ludusavi_auto = ludusavi_auto;
        s.save(&state.settings_path)?;
    }
    Ok(get_backup_settings(app))
}

/// "Escolher o ludusavi.exe".
#[tauri::command]
async fn choose_ludusavi(app: AppHandle) -> Result<Option<BackupSettings>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha o ludusavi.exe"))
        .add_filter(crate::i18n::t("Ludusavi"), &["exe"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(path) = picked else { return Ok(None) };
    if !path.file_name().map(|n| n.to_string_lossy().eq_ignore_ascii_case("ludusavi.exe")).unwrap_or(false) {
        return Err("Escolha o arquivo ludusavi.exe.".into());
    }
    {
        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.ludusavi_path = path.display().to_string();
        s.save(&state.settings_path)?;
    }
    Ok(Some(get_backup_settings(app)))
}

/// PC game: the name Ludusavi uses ("" forgets it, so it is looked up again).
#[tauri::command]
fn set_ludusavi_name(app: AppHandle, id: String, name: String) -> Result<GameView, String> {
    let name = name.trim().to_string();
    if name.len() > 200 {
        return Err("Nome longo demais.".into());
    }
    update_entry(&app, &id, |e| e.ludusavi_name = Some(name).filter(|n| !n.is_empty()))
}

#[tauri::command]
async fn ludusavi_backup(app: AppHandle, id: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let path = state.settings.lock().unwrap().ludusavi_path.clone();
        let exe = ludusavi::locate(&path).ok_or("Não encontrei o Ludusavi neste PC.")?;
        let o = ludusavi_backup_now(&state, &id, &exe)?;
        if o.failed {
            Ok(format!("Ludusavi: backup de {} com falhas em alguns arquivos.", o.name))
        } else if o.processed {
            Ok(format!("Ludusavi: backup de {} feito ({} arquivo(s)), na pasta de backups do Ludusavi.", o.name, o.files))
        } else {
            Ok(format!("Ludusavi: nenhum save de {} encontrado neste PC.", o.name))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---- Central de Mods (Thunderstore) ----

/// The game's mods setup: catalog entry, its data folder (mods/ and mods.json live there).
fn mods_target(state: &AppState, id: &str) -> Result<(&'static GameDef, &'static catalog::ModsDef, PathBuf), String> {
    let game = game_or_err(id)?;
    let def = game.mods.as_ref().ok_or("Este jogo não tem Central de Mods.")?;
    let dir = state.library.lock().unwrap().install_dir(id).ok_or("Instale o jogo primeiro.")?;
    let data = files::n64_data_dir(game, &dir).ok_or("Não encontrei a pasta de dados do port (LOCALAPPDATA).")?;
    Ok((game, def, data))
}

fn game_closed(state: &AppState, id: &str) -> Result<(), String> {
    let s = state.sessions.lock().unwrap();
    if s.is_running(id) || s.is_launching(id) {
        return Err("Feche o jogo antes de mexer nos mods: o jogo reescreve a lista de mods ligados.".into());
    }
    Ok(())
}

#[derive(Serialize)]
struct ModRow {
    #[serde(flatten)]
    package: mods::Package,
    installed: Option<String>,
    as_dependency: bool,
    enabled: bool,
    update: bool,
}

#[derive(Serialize)]
struct ModsView {
    community: String,
    fetched_at: u64,
    error: Option<String>,
    rows: Vec<ModRow>,
    /// Installed packages that are no longer on Thunderstore.
    gone: Vec<String>,
    collections: Vec<mods::Collection>,
    mods_folder: String,
    running: bool,
}

fn mods_view(state: &AppState, id: &str, list: mods::ListCache, error: Option<String>) -> Result<ModsView, String> {
    let (_, def, data) = mods_target(state, id)?;
    let installed = mods::InstalledSet::load(&state.mods_dir, id);
    let enabled = mods::enabled_in(&data.join("mods.json"));
    let running = state.sessions.lock().unwrap().is_running(id);
    let rows: Vec<ModRow> = list
        .packages
        .into_iter()
        .filter(|p| !p.nsfw)
        .filter(|p| !p.deprecated || installed.packages.contains_key(&p.full_name))
        .map(|p| {
            let i = installed.packages.get(&p.full_name);
            ModRow {
                installed: i.map(|i| i.version.clone()),
                as_dependency: i.map(|i| i.as_dependency).unwrap_or(false),
                enabled: i.map(|i| !i.mod_ids.is_empty() && i.mod_ids.iter().all(|m| enabled.contains(m))).unwrap_or(false),
                update: i.map(|i| i.version != p.version).unwrap_or(false),
                package: p,
            }
        })
        .collect();
    let gone = installed.packages.keys().filter(|k| !rows.iter().any(|r| &r.package.full_name == *k)).cloned().collect();
    Ok(ModsView {
        community: def.thunderstore.clone(),
        fetched_at: list.fetched_at,
        error,
        rows,
        gone,
        collections: mods::collections(&state.mods_dir, id),
        mods_folder: mods::mods_dir(&data).display().to_string(),
        running,
    })
}

#[tauri::command]
async fn get_mods(app: AppHandle, id: String, force: bool) -> Result<ModsView, String> {
    let (community, dir) = {
        let state = app.state::<AppState>();
        let (_, def, _) = mods_target(&state, &id)?;
        (def.thunderstore.clone(), state.mods_dir.join("lista"))
    };
    let (list, error) = match mods::list(&dir, &community, force, library::now()).await {
        Ok(l) => (l, None),
        Err(e) => (mods::ListCache::default(), Some(e)),
    };
    mods_view(&app.state::<AppState>(), &id, list, error)
}

#[derive(Serialize, Clone)]
struct ModProgress {
    id: String,
    package: String,
    done: u64,
    total: u64,
    step: usize,
    steps: usize,
}

/// Downloads one package zip (only from Thunderstore) into `path`, reporting progress.
async fn download_package(app: &AppHandle, id: &str, p: &mods::Package, path: &Path, step: usize, steps: usize) -> Result<(), String> {
    use futures_util::StreamExt;
    use std::io::Write;
    let resp = github::client().get(&p.download_url).send().await.map_err(|_| "sem conexão com a Thunderstore.".to_string())?;
    let host_ok = resp.url().host_str().map(|h| h == "thunderstore.io" || h.ends_with(".thunderstore.io")).unwrap_or(false);
    if !resp.status().is_success() || resp.url().scheme() != "https" || !host_ok {
        return Err(format!("não consegui baixar {} da Thunderstore.", p.full_name));
    }
    let total = resp.content_length().unwrap_or(p.file_size);
    let mut file = std::fs::File::create(path).map_err(|e| e.to_string())?;
    let mut done = 0u64;
    let mut last = 0u64;
    let mut stream = resp.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|_| "a conexão caiu durante o download.".to_string())?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        done += chunk.len() as u64;
        if done - last > 512 * 1024 || done == total {
            last = done;
            let _ = app.emit("mod-progress", ModProgress { id: id.into(), package: p.full_name.clone(), done, total, step, steps });
        }
    }
    Ok(())
}

/// Installs (or updates) a package and everything it needs, then turns it on.
#[tauri::command]
async fn install_mod(app: AppHandle, id: String, package: String) -> Result<ModsView, String> {
    if !mods::valid_package(&package) {
        return Err("Pacote inválido.".into());
    }
    let (def_game_id, data, list_dir, mods_dir, sources, keep) = {
        let state = app.state::<AppState>();
        game_closed(&state, &id)?;
        let (_, def, data) = mods_target(&state, &id)?;
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        let sources = save_sources(&state, &id);
        (def.game_id.clone(), data, state.mods_dir.join("lista"), state.mods_dir.clone(), sources, keep)
    };
    let community = game_or_err(&id)?.mods.as_ref().map(|m| m.thunderstore.clone()).unwrap_or_default();
    let list = mods::list(&list_dir, &community, false, library::now()).await?;
    let (order, missing) = mods::resolve(&list.packages, &package);
    if !missing.is_empty() {
        return Err(format!("Faltam na Thunderstore: {}.", missing.join(", ")));
    }
    // Saves first: a mod can change how the game saves.
    if !sources.is_empty() {
        let state = app.state::<AppState>();
        autosave::make(&state.auto_root, &id, &sources, &format!("antes de instalar o mod {package}"), usize::MAX, library::now())?;
        autosave::trim(&state.auto_root, &id, keep);
    }
    let mut installed = mods::InstalledSet::load(&mods_dir, &id);
    let target = mods::mods_dir(&data);
    std::fs::create_dir_all(&target).map_err(|e| e.to_string())?;
    let todo: Vec<mods::Package> = order
        .into_iter()
        .filter(|p| p.full_name == package || installed.packages.get(&p.full_name).map(|i| i.version != p.version).unwrap_or(true))
        .collect();
    let steps = todo.len();
    for (step, p) in todo.iter().enumerate() {
        let tmp = mods_dir.join("baixando").join(format!("{}.zip", p.full_name));
        std::fs::create_dir_all(tmp.parent().unwrap()).map_err(|e| e.to_string())?;
        download_package(&app, &id, p, &tmp, step + 1, steps).await?;
        let staging = mods_dir.join("baixando").join(&p.full_name);
        let tmp2 = tmp.clone();
        let staging2 = staging.clone();
        let names = tauri::async_runtime::spawn_blocking(move || {
            let _ = std::fs::remove_dir_all(&staging2);
            let file = std::fs::File::open(&tmp2).map_err(|e| e.to_string())?;
            mods::extract(file, &staging2)
        })
        .await
        .map_err(|e| e.to_string())??;
        let _ = std::fs::remove_file(&tmp);
        if names.is_empty() {
            let _ = std::fs::remove_dir_all(&staging);
            return Err(format!("{} não tem arquivos de mod (.nrm ou .rtz). Veja a página dele na Thunderstore.", p.full_name));
        }
        // Every .nrm must be for this game; its id goes to mods.json.
        let mut ids = Vec::new();
        for n in names.iter().filter(|n| n.to_lowercase().ends_with(".nrm")) {
            match mods::nrm_manifest_file(&staging.join(n)) {
                Some((mid, gid)) if gid.is_empty() || gid == def_game_id => ids.push(mid),
                Some((_, gid)) => {
                    let _ = std::fs::remove_dir_all(&staging);
                    return Err(format!("{} é um mod de outro jogo (\"{gid}\").", p.full_name));
                }
                None => {
                    let _ = std::fs::remove_dir_all(&staging);
                    return Err(format!("{}: o arquivo {n} não é um mod válido.", p.full_name));
                }
            }
        }
        // A file another package owns is never overwritten.
        for n in &names {
            if let Some((other, _)) = installed
                .packages
                .iter()
                .find(|(k, i)| *k != &p.full_name && i.files.iter().any(|f| f.eq_ignore_ascii_case(n)))
            {
                let _ = std::fs::remove_dir_all(&staging);
                return Err(format!("{} traz o arquivo {n}, que já é do mod {other}.", p.full_name));
            }
        }
        // The old version's files go; the new ones come in.
        if let Some(old) = installed.packages.get(&p.full_name) {
            for f in &old.files {
                let _ = std::fs::remove_file(target.join(f));
            }
        }
        for n in &names {
            let dst = target.join(n);
            let _ = std::fs::remove_file(&dst);
            saves::move_tree(&staging.join(n), &dst).map_err(|e| format!("Não consegui copiar {n}: {e}"))?;
        }
        let _ = std::fs::remove_dir_all(&staging);
        let was_dependency = installed.packages.get(&p.full_name).map(|i| i.as_dependency).unwrap_or(true);
        installed.packages.insert(
            p.full_name.clone(),
            mods::Installed {
                version: p.version.clone(),
                files: names,
                mod_ids: ids,
                installed_at: library::now(),
                as_dependency: p.full_name != package && was_dependency,
                dependencies: p.dependencies.clone(),
            },
        );
        installed.save(&mods_dir, &id)?;
    }
    if let Some(i) = installed.packages.get_mut(&package) {
        i.as_dependency = false;
    }
    installed.save(&mods_dir, &id)?;
    let state = app.state::<AppState>();
    choose_mod(&state, &id, &package, true)?;
    mods_view(&state, &id, list, None)
}

/// Turns a package on (with what it needs) or off for the active profile, in mods.json too.
fn choose_mod(state: &AppState, id: &str, package: &str, on: bool) -> Result<(), String> {
    let (_, _, data) = mods_target(state, id)?;
    let installed = mods::InstalledSet::load(&state.mods_dir, id);
    let profile = state.profiles.lock().unwrap().active.clone();
    let mut chosen = mods::profile_set(&state.mods_dir, &profile, id).unwrap_or_else(|| {
        // First choice of this profile: start from what the port has on now.
        let enabled = mods::enabled_in(&data.join("mods.json"));
        installed
            .packages
            .iter()
            .filter(|(_, i)| !i.as_dependency && !i.mod_ids.is_empty() && i.mod_ids.iter().all(|m| enabled.contains(m)))
            .map(|(k, _)| k.clone())
            .collect()
    });
    if on {
        chosen.insert(package.to_string());
    } else {
        chosen.remove(package);
    }
    mods::save_profile_set(&state.mods_dir, &profile, id, &chosen)?;
    apply_mods(state, id, &installed, &chosen, &data)
}

/// mods.json gets exactly the chosen packages (and their dependencies) on, among the ones
/// Shelfport installed; mods the player put there by hand are left alone.
fn apply_mods(_state: &AppState, _id: &str, installed: &mods::InstalledSet, chosen: &std::collections::BTreeSet<String>, data: &Path) -> Result<(), String> {
    let on_packages = mods::with_dependencies(installed, chosen);
    let mut on = Vec::new();
    let mut off = Vec::new();
    for (k, i) in &installed.packages {
        if on_packages.contains(k) {
            on.extend(i.mod_ids.iter().cloned());
        } else {
            off.extend(i.mod_ids.iter().cloned());
        }
    }
    off.retain(|m| !on.contains(m));
    mods::set_enabled(&data.join("mods.json"), &on, &off)
}

/// Before the game opens: the active profile's mods (when it ever chose any).
pub(crate) fn apply_profile_mods(state: &AppState, id: &str) {
    let Ok((_, _, data)) = mods_target(state, id) else { return };
    let profile = state.profiles.lock().unwrap().active.clone();
    if let Some(chosen) = mods::profile_set(&state.mods_dir, &profile, id) {
        let installed = mods::InstalledSet::load(&state.mods_dir, id);
        let _ = apply_mods(state, id, &installed, &chosen, &data);
    }
}

#[tauri::command]
async fn set_mod_enabled(app: AppHandle, id: String, package: String, on: bool) -> Result<ModsView, String> {
    let state = app.state::<AppState>();
    game_closed(&state, &id)?;
    if !mods::InstalledSet::load(&state.mods_dir, &id).packages.contains_key(&package) {
        return Err("Este mod não está instalado.".into());
    }
    let sources = save_sources(&state, &id);
    if on && !sources.is_empty() {
        let keep = state.settings.lock().unwrap().backup_keep as usize;
        autosave::make(&state.auto_root, &id, &sources, &format!("antes de ligar o mod {package}"), usize::MAX, library::now())?;
        autosave::trim(&state.auto_root, &id, keep);
    }
    choose_mod(&state, &id, &package, on)?;
    let (_, def, _) = mods_target(&state, &id)?;
    let list = mods::load_list(&state.mods_dir.join("lista"), &def.thunderstore).unwrap_or_default();
    mods_view(&state, &id, list, None)
}

/// Removes a package's files (and dependencies nothing else needs).
#[tauri::command]
async fn uninstall_mod(app: AppHandle, id: String, package: String) -> Result<ModsView, String> {
    let state = app.state::<AppState>();
    game_closed(&state, &id)?;
    let (_, def, data) = mods_target(&state, &id)?;
    let mut installed = mods::InstalledSet::load(&state.mods_dir, &id);
    if !installed.packages.contains_key(&package) {
        return Err("Este mod não está instalado.".into());
    }
    let needed_by: Vec<String> = installed
        .packages
        .iter()
        .filter(|(k, i)| *k != &package && i.dependencies.contains(&package))
        .map(|(k, _)| k.clone())
        .collect();
    if !needed_by.is_empty() {
        return Err(format!("{package} é usado por: {}. Desinstale esses antes.", needed_by.join(", ")));
    }
    let target = mods::mods_dir(&data);
    let mut gone = vec![package.clone()];
    if let Some(i) = installed.packages.get_mut(&package) {
        i.as_dependency = true;
    }
    gone.extend(mods::orphans(&installed).into_iter().filter(|o| *o != package));
    let mut ids = Vec::new();
    for g in &gone {
        if let Some(i) = installed.packages.remove(g) {
            for f in &i.files {
                let _ = std::fs::remove_file(target.join(f));
            }
            ids.extend(i.mod_ids);
        }
    }
    installed.save(&state.mods_dir, &id)?;
    mods::set_enabled(&data.join("mods.json"), &[], &ids)?;
    let profile = state.profiles.lock().unwrap().active.clone();
    if let Some(mut chosen) = mods::profile_set(&state.mods_dir, &profile, &id) {
        for g in &gone {
            chosen.remove(g);
        }
        mods::save_profile_set(&state.mods_dir, &profile, &id, &chosen)?;
    }
    let list = mods::load_list(&state.mods_dir.join("lista"), &def.thunderstore).unwrap_or_default();
    mods_view(&state, &id, list, None)
}

/// "Salvar coleção": the active profile's chosen mods under a name.
#[tauri::command]
fn save_mod_collection(app: AppHandle, id: String, name: String) -> Result<Vec<mods::Collection>, String> {
    let name = name.trim().chars().filter(|c| !c.is_control()).collect::<String>();
    if name.is_empty() || name.chars().count() > 40 {
        return Err("Dê um nome de até 40 letras para a coleção.".into());
    }
    let state = app.state::<AppState>();
    let (_, _, data) = mods_target(&state, &id)?;
    let installed = mods::InstalledSet::load(&state.mods_dir, &id);
    let profile = state.profiles.lock().unwrap().active.clone();
    let chosen = mods::profile_set(&state.mods_dir, &profile, &id).unwrap_or_else(|| {
        let enabled = mods::enabled_in(&data.join("mods.json"));
        installed
            .packages
            .iter()
            .filter(|(_, i)| !i.as_dependency && !i.mod_ids.is_empty() && i.mod_ids.iter().all(|m| enabled.contains(m)))
            .map(|(k, _)| k.clone())
            .collect()
    });
    let mut list = mods::collections(&state.mods_dir, &id);
    list.retain(|c| c.name != name);
    list.push(mods::Collection { name, packages: chosen.into_iter().collect() });
    mods::save_collections(&state.mods_dir, &id, &list)?;
    Ok(list)
}

/// "Usar coleção": its installed mods on, every other one off. Returns what is missing.
#[tauri::command]
async fn apply_mod_collection(app: AppHandle, id: String, name: String) -> Result<(ModsView, Vec<String>), String> {
    let state = app.state::<AppState>();
    game_closed(&state, &id)?;
    let (_, def, data) = mods_target(&state, &id)?;
    let collection = mods::collections(&state.mods_dir, &id).into_iter().find(|c| c.name == name).ok_or("Coleção não encontrada.")?;
    let installed = mods::InstalledSet::load(&state.mods_dir, &id);
    let (chosen, missing): (Vec<String>, Vec<String>) = collection.packages.into_iter().partition(|p| installed.packages.contains_key(p));
    let chosen: std::collections::BTreeSet<String> = chosen.into_iter().collect();
    let profile = state.profiles.lock().unwrap().active.clone();
    mods::save_profile_set(&state.mods_dir, &profile, &id, &chosen)?;
    apply_mods(&state, &id, &installed, &chosen, &data)?;
    let list = mods::load_list(&state.mods_dir.join("lista"), &def.thunderstore).unwrap_or_default();
    Ok((mods_view(&state, &id, list, None)?, missing))
}

#[tauri::command]
fn delete_mod_collection(app: AppHandle, id: String, name: String) -> Result<Vec<mods::Collection>, String> {
    let state = app.state::<AppState>();
    let mut list = mods::collections(&state.mods_dir, &id);
    list.retain(|c| c.name != name);
    mods::save_collections(&state.mods_dir, &id, &list)?;
    Ok(list)
}

#[tauri::command]
fn open_mods_folder(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let (_, _, data) = mods_target(&state, &id)?;
    let folder = mods::mods_dir(&data);
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    app.opener().open_path(folder.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

/// A Thunderstore package page or project site from a cached list.
fn known_mod_page(state: &AppState, url: &str) -> bool {
    let communities = catalog::games().iter().filter_map(|g| g.mods.as_ref().map(|m| m.thunderstore.clone())).collect::<Vec<_>>();
    communities.iter().any(|c| {
        mods::load_list(&state.mods_dir.join("lista"), c)
            .map(|l| l.packages.iter().any(|p| p.page == url || (p.website == url && url.starts_with("https://"))))
            .unwrap_or(false)
    })
}

// ---- Conquistas ----

/// The numbers a game's achievements can use: play time and sessions of the active profile,
/// and what the game's save says (when Shelfport knows how to read it).
fn game_stats(state: &AppState, id: &str) -> BTreeMap<String, u64> {
    let mut stats = BTreeMap::new();
    let Some(entry) = state.library.lock().unwrap().games.get(id).cloned() else { return stats };
    let profile = state.profiles.lock().unwrap().active.clone();
    stats.insert("play_seconds".to_string(), entry.total_seconds);
    stats.insert("play_count".to_string(), entry.play_count as u64);
    {
        let h = state.history.lock().unwrap();
        let sessions = h.of(id, &profile, usize::MAX);
        stats.insert("longest_session".to_string(), sessions.iter().map(|r| r.seconds).max().unwrap_or(0));
        let days: HashSet<u64> = sessions.iter().map(|r| r.start / 86_400).collect();
        stats.insert("days_played".to_string(), days.len() as u64);
    }
    if let (Some(game), Some(set)) = (catalog::get(id), achievements::builtin().games.get(id)) {
        if let Some(path) = files::n64_save_file(game, Path::new(&entry.install_dir)) {
            stats.extend(achievements::read_save(&set.reader, &path));
        }
    }
    stats
}

/// What the small window over the game shows.
#[derive(Serialize, Clone)]
pub struct Notice {
    /// "main", "complete" (every achievement of the game) or "test".
    kind: &'static str,
    game: String,
    title: String,
    description: String,
    badge: String,
    points: u32,
    sound: bool,
    /// The badge as a picture (RetroAchievements); `badge` is the emoji otherwise.
    picture: Option<String>,
}

/// Shows notices in the window over the game, opening it if needed. It closes by itself.
fn show_overlay(app: &AppHandle, notices: Vec<Notice>) {
    if notices.is_empty() {
        return;
    }
    let state = app.state::<AppState>();
    state.overlay_queue.lock().unwrap().extend(notices);
    if app.get_webview_window("conquista").is_some() {
        return;
    }
    let (w, h) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| {
            let s = m.size().to_logical::<f64>(m.scale_factor());
            (s.width, s.height)
        })
        .unwrap_or((1280.0, 720.0));
    let built = tauri::WebviewWindowBuilder::new(app, "conquista", tauri::WebviewUrl::App("overlay.html".into()))
        .title("Conquista")
        .inner_size(420.0, 140.0)
        .position(w - 440.0, h - 200.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        // Same as the main window (tauri.conf.json): WebView2 needs the same arguments for both.
        .additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required")
        .build();
    if let Ok(window) = built {
        // Clicks go through to the game.
        let _ = window.set_ignore_cursor_events(true);
    }
}

#[tauri::command]
fn take_overlay_notice(app: AppHandle) -> Option<Notice> {
    app.state::<AppState>().overlay_queue.lock().unwrap().pop_front()
}

#[derive(Serialize, Clone)]
struct AchievementEvent {
    id: String,
    game: String,
    unlocked: Vec<achievements::View>,
    complete: bool,
}

/// Checks a game's achievements for the active profile; new unlocks go to the page and,
/// when `overlay`, to the window over the game.
pub(crate) fn check_achievements(app: &AppHandle, id: &str, overlay: bool) -> Vec<achievements::View> {
    let state = app.state::<AppState>();
    let stats = game_stats(&state, id);
    let profile = state.profiles.lock().unwrap().active.clone();
    let mut unlocks = achievements::Unlocks::load(&state.achievements_dir, &profile);
    let (all, new) = achievements::evaluate(achievements::builtin(), id, &stats, &mut unlocks, library::now());
    if new.is_empty() {
        return all;
    }
    let _ = unlocks.save(&state.achievements_dir, &profile);
    let title = view_any(&state, id).map(|g| g.title).unwrap_or_else(|_| id.to_string());
    let complete = all.iter().all(|a| a.unlocked_at.is_some());
    let _ = app.emit("achievement", AchievementEvent { id: id.to_string(), game: title.clone(), unlocked: new.clone(), complete });
    let settings = state.settings.lock().unwrap().clone();
    if overlay && settings.achievement_overlay {
        let mut notices: Vec<Notice> = new
            .iter()
            .map(|a| Notice {
                kind: "main",
                game: title.clone(),
                title: a.title.clone(),
                description: a.description.clone(),
                badge: a.badge.clone(),
                points: a.points,
                sound: settings.achievement_sound,
                picture: None,
            })
            .collect();
        if complete {
            notices.push(Notice {
                kind: "complete",
                game: title.clone(),
                title: "100% das conquistas!".into(),
                description: format!("Você desbloqueou todas as conquistas de {title}."),
                badge: "💯".into(),
                points: all.iter().map(|a| a.points).sum(),
                sound: settings.achievement_sound,
                picture: None,
            });
        }
        show_overlay(app, notices);
    }
    all
}

#[derive(Serialize)]
struct GameAchievements {
    list: Vec<achievements::View>,
    unlocked: usize,
    total: usize,
    points: u32,
    total_points: u32,
    /// Where the save layout came from, for game-specific achievements.
    source: Option<String>,
    /// The game's save could be read (game-specific achievements can move).
    save_read: bool,
}

#[tauri::command]
async fn get_achievements(app: AppHandle, id: String) -> Result<GameAchievements, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        if !state.library.lock().unwrap().games.contains_key(&id) {
            return Err("Adicione o jogo à biblioteca primeiro.".to_string());
        }
        let list = check_achievements(&app, &id, false);
        let set = achievements::builtin().games.get(&id);
        let save_read = set.is_some() && game_stats(&state, &id).keys().any(|k| !achievements::GENERIC_STATS.contains(&k.as_str()));
        Ok(GameAchievements {
            unlocked: list.iter().filter(|a| a.unlocked_at.is_some()).count(),
            total: list.len(),
            points: list.iter().filter(|a| a.unlocked_at.is_some()).map(|a| a.points).sum(),
            total_points: list.iter().map(|a| a.points).sum(),
            source: set.map(|s| s.source.clone()),
            save_read,
            list,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Serialize)]
struct AchievementSummary {
    games: Vec<(String, String, usize, usize)>,
    unlocked: usize,
    total: usize,
    points: u32,
    recent: Vec<achievements::View>,
}

/// For the Estatísticas page: every game in the library, for the active profile.
#[tauri::command]
async fn get_achievement_summary(app: AppHandle) -> Result<AchievementSummary, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let library: Vec<GameView> = get_library(app.clone()).into_iter().filter(|g| g.in_library).collect();
        let mut out = AchievementSummary { games: vec![], unlocked: 0, total: 0, points: 0, recent: vec![] };
        for g in library {
            let list = check_achievements(&app, &g.id, false);
            let done = list.iter().filter(|a| a.unlocked_at.is_some()).count();
            let total = list.len();
            out.unlocked += done;
            out.total += list.len();
            out.points += list.iter().filter(|a| a.unlocked_at.is_some()).map(|a| a.points).sum::<u32>();
            out.recent.extend(list.into_iter().filter(|a| a.unlocked_at.is_some()));
            out.games.push((g.id, g.title, done, total));
        }
        out.recent.sort_by(|a, b| b.unlocked_at.cmp(&a.unlocked_at));
        out.recent.truncate(8);
        Ok(out)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Serialize)]
struct AchievementSettings {
    overlay: bool,
    sound: bool,
}

#[tauri::command]
fn get_achievement_settings(app: AppHandle) -> AchievementSettings {
    let s = app.state::<AppState>().settings.lock().unwrap().clone();
    AchievementSettings { overlay: s.achievement_overlay, sound: s.achievement_sound }
}

#[tauri::command]
fn set_achievement_settings(app: AppHandle, overlay: bool, sound: bool) -> Result<AchievementSettings, String> {
    {
        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.achievement_overlay = overlay;
        s.achievement_sound = sound;
        s.save(&state.settings_path)?;
    }
    Ok(get_achievement_settings(app))
}

/// "Testar aviso", as Steam Achievement Notifier's test notification.
#[tauri::command]
fn test_achievement_notice(app: AppHandle) {
    let sound = app.state::<AppState>().settings.lock().unwrap().achievement_sound;
    let app2 = app.clone();
    std::thread::spawn(move || {
        show_overlay(
            &app2,
            vec![Notice {
                kind: "test",
                game: "Shelfport".into(),
                title: "Aviso de teste".into(),
                description: "É assim que as conquistas aparecem por cima do jogo.".into(),
                badge: "🏆".into(),
                points: 10,
                sound,
                picture: None,
            }],
        )
    });
}

// ---- Controller state (pad.rs) ----

#[derive(Serialize, Clone)]
struct PadAlertEvent {
    kind: &'static str,
    title: String,
    description: String,
}

/// The words of a controller alert: (kind, title, description).
fn pad_alert_text(alert: pad::Alert) -> (&'static str, String, String) {
    match alert {
        pad::Alert::Lost(n) => ("pad", format!("Controle {n} desconectado"), "Ligue o controle de novo ou ponha o cabo. O jogo continua aberto.".into()),
        pad::Alert::Back(n) => ("pad-ok", format!("Controle {n} conectado de novo"), "Pode voltar a jogar.".into()),
        pad::Alert::Low(n) => ("pad", format!("Bateria fraca no controle {n}"), "Ponha para carregar ou troque as pilhas quando der.".into()),
        pad::Alert::Empty(n) => ("pad", format!("Bateria acabando no controle {n}"), "O controle vai desligar logo. Ponha o cabo ou troque as pilhas.".into()),
    }
}

/// Over the game when one runs; the page shows the same as a toast.
pub(crate) fn pad_alert(app: &AppHandle, alert: pad::Alert, guest: bool) {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().unwrap().clone();
    if !settings.pad_alerts {
        return;
    }
    let (kind, title, description) = match alert {
        pad::Alert::Lost(n) if guest => ("pad", "Um convidado do Parsec saiu".to_string(), format!("Era o controle {n}. O jogo continua aberto.")),
        pad::Alert::Back(_) if guest => ("pad-ok", "Um convidado do Parsec voltou".to_string(), "Pode continuar a jogar.".to_string()),
        _ => pad_alert_text(alert),
    };
    let _ = app.emit("pad-alert", PadAlertEvent { kind, title: title.clone(), description: description.clone() });
    let playing = !state.sessions.lock().unwrap().running.is_empty();
    if playing {
        show_overlay(
            app,
            vec![Notice { kind, game: String::new(), title, description, badge: String::new(), points: 0, sound: settings.achievement_sound, picture: None }],
        );
    }
}

#[derive(Serialize)]
struct PadStatus {
    alerts: bool,
    pads: Vec<pad::PadInfo>,
}

#[tauri::command]
fn get_pad_status(app: AppHandle) -> PadStatus {
    let alerts = app.state::<AppState>().settings.lock().unwrap().pad_alerts;
    PadStatus { alerts, pads: pad::status() }
}

#[tauri::command]
fn set_pad_alerts(app: AppHandle, on: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut s = state.settings.lock().unwrap();
    s.pad_alerts = on;
    s.save(&state.settings_path)
}

/// "Ver aviso de exemplo" on the controller screen.
#[tauri::command]
fn test_pad_notice(app: AppHandle) {
    let sound = app.state::<AppState>().settings.lock().unwrap().achievement_sound;
    let (kind, title, description) = pad_alert_text(pad::Alert::Low(1));
    let app2 = app.clone();
    std::thread::spawn(move || {
        show_overlay(&app2, vec![Notice { kind, game: String::new(), title, description, badge: String::new(), points: 0, sound, picture: None }])
    });
}

// ---- RetroAchievements (só leitura) ----

/// The active profile's RetroAchievements account. An empty field keeps what is saved;
/// `clear` forgets both. Returns the result of a test request.
#[tauri::command]
async fn set_ra_account(app: AppHandle, user: String, key: String, clear: bool) -> Result<String, String> {
    let user = user.trim().to_string();
    let key = key.trim().to_string();
    if user.len() > 40 || !user.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.') {
        return Err("Nome de usuário inválido.".into());
    }
    if key.len() > 64 || key.chars().any(|c| !c.is_ascii_alphanumeric()) {
        return Err("A chave de API tem caracteres estranhos. Copie de novo do site.".into());
    }
    let (user, key) = {
        let state = app.state::<AppState>();
        let mut p = state.profiles.lock().unwrap();
        let active = p.active.clone();
        let profile = p.list.iter_mut().find(|x| x.id == active).ok_or("Perfil não encontrado.")?;
        if clear {
            profile.ra_user.clear();
            profile.ra_key.clear();
        }
        if !user.is_empty() {
            profile.ra_user = user;
        }
        if !key.is_empty() {
            profile.ra_key = key;
        }
        let pair = (profile.ra_user.clone(), profile.ra_key.clone());
        p.save(&state.profiles_path)?;
        let _ = std::fs::remove_dir_all(state.ra_dir.join("perfis").join(&active));
        pair
    };
    if clear || user.is_empty() || key.is_empty() {
        return Ok("Conta do RetroAchievements desconectada deste perfil.".into());
    }
    tauri::async_runtime::spawn_blocking(move || ra::test(&user, &key)).await.map_err(|e| e.to_string())?
}

#[derive(Serialize)]
struct RaBadge {
    #[serde(flatten)]
    a: ra::Achievement,
    picture: Option<String>,
}

#[derive(Serialize, Default)]
struct RaView {
    /// The active profile has a username and key.
    linked: bool,
    user: String,
    /// What to tell the player when there is nothing to show.
    message: Option<String>,
    game_id: u64,
    title: String,
    console: String,
    total: u32,
    earned: u32,
    earned_hardcore: u32,
    completion: String,
    fetched_at: u64,
    page: Option<String>,
    achievements: Vec<RaBadge>,
}

#[tauri::command]
async fn get_ra(app: AppHandle, id: String, force: bool) -> Result<RaView, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let (profile, user, key) = {
            let p = state.profiles.lock().unwrap();
            let a = p.active();
            (a.id.clone(), a.ra_user.clone(), a.ra_key.clone())
        };
        let mut view = RaView { linked: !user.is_empty() && !key.is_empty(), user: user.clone(), ..Default::default() };
        if !view.linked {
            return Ok(view);
        }
        let ps2 = state
            .library
            .lock()
            .unwrap()
            .games
            .get(&id)
            .map(|e| e.kind == library::EntryKind::Emulated && e.system.as_deref() == Some("ps2"))
            .unwrap_or(false);
        let rom = {
            let lib = state.library.lock().unwrap();
            let dir = lib.games.get(&id).map(|e| PathBuf::from(&e.install_dir));
            catalog::get(&id).zip(dir).and_then(|(g, d)| files::n64_rom_file(g, &d))
        };
        let rom = rom.filter(|r| r.is_file());
        if !ps2 && rom.is_none() {
            view.message = Some("O RetroAchievements identifica o jogo pela ROM. Forneça a ROM na caixa \"Arquivos do jogo\" primeiro.".into());
            return Ok(view);
        }
        let cache_dir = state.ra_dir.join("perfis").join(&profile);
        let cache = cache_dir.join(format!("{id}.json"));
        let now = library::now();
        let cached: Option<ra::Progress> = std::fs::read(&cache).ok().and_then(|b| serde_json::from_slice(&b).ok());
        let progress = match cached {
            Some(c) if !force && now < c.fetched_at + ra::PROGRESS_MAX_AGE => c,
            _ => {
                let game_id = if ps2 {
                    match ps2_ra_game(&state, &id, &key)? {
                        Ok(g) => g,
                        Err(message) => {
                            view.message = Some(message);
                            return Ok(view);
                        }
                    }
                } else {
                    let rom = rom.ok_or("Não consegui ler a ROM.")?;
                    let md5 = ra::rom_md5(&rom).ok_or("Não consegui ler a ROM.")?;
                    let list = ra::game_list(&state.ra_dir, ra::N64, &key)?;
                    let Some((game_id, _)) = ra::find_by_hash(&list, &md5) else {
                        view.message = Some("Esta ROM não está na lista do RetroAchievements (ele aceita só versões conferidas).".into());
                        return Ok(view);
                    };
                    game_id
                };
                let p = ra::progress(&user, &key, game_id, now)?;
                std::fs::create_dir_all(&cache_dir).map_err(|e| e.to_string())?;
                let _ = std::fs::write(&cache, serde_json::to_vec(&p).unwrap_or_default());
                p
            }
        };
        let badges = state.ra_dir.join("badges");
        view.page = Some(format!("https://retroachievements.org/game/{}", progress.game_id));
        view.game_id = progress.game_id;
        view.title = progress.title;
        view.console = progress.console;
        view.total = progress.total;
        view.earned = progress.earned;
        view.earned_hardcore = progress.earned_hardcore;
        view.completion = progress.completion;
        view.fetched_at = progress.fetched_at;
        view.achievements = progress
            .achievements
            .into_iter()
            .map(|a| RaBadge { picture: ra::badge(&badges, &a.badge).and_then(|p| data_url(&p)), a })
            .collect();
        Ok(view)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The RetroAchievements game of an emulated PS2 game: the one saved, or found by the disc's
/// hash in the PS2 list. The inner Err is what to tell the player; the outer one, a failure.
fn ps2_ra_game(state: &AppState, id: &str, key: &str) -> Result<Result<u64, String>, String> {
    let entry = state.library.lock().unwrap().games.get(id).cloned().ok_or("Jogo não encontrado.")?;
    if let Some(g) = entry.ra_game {
        return Ok(Ok(g));
    }
    let disc = PathBuf::from(&entry.install_dir).join(entry.exe.as_deref().unwrap_or(""));
    let Some(hash) = roms::ps2_ra_hash(&disc) else {
        return Ok(Err("O Shelfport descobre este jogo no RetroAchievements na primeira vez que você jogar com o login feito no PCSX2 (um arquivo .chd não dá para ler antes).".into()));
    };
    let list = ra::game_list(&state.ra_dir, ra::PS2, key)?;
    let Some((game, _)) = ra::find_by_hash(&list, &hash) else {
        return Ok(Err("Esta versão do jogo não está na lista do RetroAchievements (ele aceita só versões conferidas).".into()));
    };
    set_ra_game(state, id, game);
    Ok(Ok(game))
}

fn set_ra_game(state: &AppState, id: &str, game: u64) {
    let mut lib = state.library.lock().unwrap();
    if let Some(e) = lib.games.get_mut(id) {
        if e.ra_game != Some(game) {
            e.ra_game = Some(game);
            let _ = lib.save(&state.library_path);
        }
    }
}

/// PCSX2's log while a game runs: Shelfport gives it a file of its own (-logfile, which PCSX2
/// writes and flushes line by line) and reads what is new every second. The game's hash finds
/// it on RetroAchievements; each unlock shows in the window over the game, with the badge.
fn spawn_ra_watch(app: AppHandle, id: String, log: PathBuf) {
    std::thread::spawn(move || {
        use std::io::{Read, Seek, SeekFrom};
        let mut pos = 0u64;
        let mut partial = String::new();
        loop {
            std::thread::sleep(std::time::Duration::from_millis(900));
            let alive = app.state::<AppState>().sessions.lock().unwrap().pids.contains_key(&id);
            if let Ok(mut f) = std::fs::File::open(&log) {
                let len = f.metadata().map(|m| m.len()).unwrap_or(0);
                if len < pos {
                    pos = 0;
                }
                let mut buf = Vec::new();
                if len > pos && f.seek(SeekFrom::Start(pos)).is_ok() && f.read_to_end(&mut buf).is_ok() {
                    pos += buf.len() as u64;
                    partial.push_str(&String::from_utf8_lossy(&buf));
                    while let Some(nl) = partial.find('\n') {
                        let line: String = partial.drain(..=nl).collect();
                        if let Some(event) = ra::parse_log_line(&line) {
                            ra_log_event(&app, &id, event);
                        }
                    }
                }
            }
            if !alive {
                // The last line, if PCSX2 closed before its line break.
                if let Some(event) = ra::parse_log_line(&partial) {
                    ra_log_event(&app, &id, event);
                }
                break;
            }
        }
        let _ = std::fs::remove_file(&log);
    });
}

#[derive(Serialize, Clone)]
struct RaUnlockEvent {
    id: String,
}

fn ra_log_event(app: &AppHandle, id: &str, event: ra::LogLine) {
    let state = app.state::<AppState>();
    let (profile, user, key) = {
        let p = state.profiles.lock().unwrap();
        let a = p.active();
        (a.id.clone(), a.ra_user.clone(), a.ra_key.clone())
    };
    let linked = !user.is_empty() && !key.is_empty();
    let known = state.library.lock().unwrap().games.get(id).and_then(|e| e.ra_game);
    let title = view_any(&state, id).map(|g| g.title).unwrap_or_else(|_| id.to_string());
    let settings = state.settings.lock().unwrap().clone();
    match event {
        ra::LogLine::Hash(hash) => {
            if known.is_none() && linked {
                if let Some((game, _)) = ra::game_list(&state.ra_dir, ra::PS2, &key).ok().and_then(|l| ra::find_by_hash(&l, &hash)) {
                    set_ra_game(&state, id, game);
                }
            }
        }
        ra::LogLine::Unlock { title: name, id: ach, game } => {
            // Another disc loaded from PCSX2's own menu: the notice shows, the game keeps its link.
            let ours = known.map(|k| k == game).unwrap_or(true);
            if ours {
                set_ra_game(&state, id, game);
            }
            // The cached list gets the unlock right away (the server may take a moment to have it).
            let now = library::now();
            let cache_dir = state.ra_dir.join("perfis").join(&profile);
            let cache = cache_dir.join(format!("{id}.json"));
            let mut progress: Option<ra::Progress> =
                std::fs::read(&cache).ok().and_then(|b| serde_json::from_slice(&b).ok()).filter(|p: &ra::Progress| p.game_id == game);
            if linked && progress.as_ref().map(|p| !p.achievements.iter().any(|a| a.id == ach)).unwrap_or(true) {
                progress = ra::progress(&user, &key, game, now).ok();
            }
            let mut found = if ours { None } else { progress.as_ref().and_then(|p| p.achievements.iter().find(|a| a.id == ach)).cloned() };
            if let Some(p) = progress.as_mut().filter(|_| ours) {
                if let Some(a) = p.achievements.iter_mut().find(|a| a.id == ach) {
                    if a.earned.is_none() {
                        a.earned = Some(ra::date_text(now));
                    }
                    found = Some(a.clone());
                }
                p.earned = p.achievements.iter().filter(|a| a.earned.is_some() || a.earned_hardcore.is_some()).count() as u32;
                let _ = std::fs::create_dir_all(&cache_dir);
                let _ = std::fs::write(&cache, serde_json::to_vec(&p).unwrap_or_default());
            }
            let _ = app.emit("ra-unlock", RaUnlockEvent { id: id.to_string() });
            if settings.achievement_overlay {
                let picture = found.as_ref().and_then(|a| ra::badge(&state.ra_dir.join("badges"), &a.badge)).and_then(|p| data_url(&p));
                show_overlay(
                    app,
                    vec![Notice {
                        kind: "main",
                        game: title,
                        title: name,
                        description: found.as_ref().map(|a| a.description.clone()).unwrap_or_else(|| "RetroAchievements".into()),
                        badge: "🏆".into(),
                        points: found.map(|a| a.points).unwrap_or(0),
                        sound: settings.achievement_sound,
                        picture,
                    }],
                );
            }
        }
        ra::LogLine::Complete(_) => {
            if settings.achievement_overlay {
                show_overlay(
                    app,
                    vec![Notice {
                        kind: "complete",
                        game: title.clone(),
                        title: "100% no RetroAchievements!".into(),
                        description: format!("Você desbloqueou todas as conquistas de {title}."),
                        badge: "💯".into(),
                        points: 0,
                        sound: settings.achievement_sound,
                        picture: None,
                    }],
                );
            }
        }
    }
}

// ---- Steam achievements (read from the Steam client's own files) ----

#[derive(Serialize)]
struct SteamBadge {
    #[serde(flatten)]
    a: steam_ach::Achievement,
    picture: Option<String>,
}

#[derive(Serialize, Default)]
struct SteamAchView {
    /// Steam has the game's achievements on this PC.
    found: bool,
    total: usize,
    unlocked: usize,
    achievements: Vec<SteamBadge>,
}

/// The icons of a list, eight downloads at a time (each one only the first time).
fn steam_pictures(dir: &Path, app: u32, list: &[steam_ach::Achievement]) -> Vec<Option<String>> {
    let mut out = vec![None; list.len()];
    for (chunk, slots) in list.chunks(8).zip(out.chunks_mut(8)) {
        std::thread::scope(|s| {
            let jobs: Vec<_> = chunk.iter().map(|a| s.spawn(move || steam_ach::icon(dir, app, &a.icon).and_then(|p| data_url(&p)))).collect();
            for (slot, job) in slots.iter_mut().zip(jobs) {
                *slot = job.join().ok().flatten();
            }
        });
    }
    out
}

/// The game page's "Conquistas da Steam": every achievement, the unlocked ones first by date.
#[tauri::command]
async fn get_steam_achievements(app: AppHandle, id: String) -> Result<SteamAchView, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(app_id) = steam_ach::app_of(&id) else { return Ok(SteamAchView::default()) };
        let Some(root) = steam::steam_root() else { return Ok(SteamAchView::default()) };
        let Some(mut list) = steam_ach::list(&root, app_id) else { return Ok(SteamAchView::default()) };
        list.sort_by_key(|a| (a.unlocked_at.is_none(), std::cmp::Reverse(a.unlocked_at.unwrap_or(0))));
        let dir = app.state::<AppState>().steam_icons.clone();
        let pictures = steam_pictures(&dir, app_id, &list);
        let unlocked = list.iter().filter(|a| a.unlocked_at.is_some()).count();
        Ok(SteamAchView {
            found: true,
            total: list.len(),
            unlocked,
            achievements: list.into_iter().zip(pictures).map(|(a, picture)| SteamBadge { a, picture }).collect(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// While a Steam game runs, its file of unlocked achievements is looked at every 2 seconds;
/// what is new since the session began shows in the window over the game (Steam shows its own
/// too). The file is the Steam client's; Shelfport only reads it.
fn spawn_steam_watch(app: AppHandle) {
    std::thread::spawn(move || {
        // id -> (file time, unlocked)
        let mut seen: HashMap<String, (std::time::SystemTime, std::collections::BTreeSet<(u32, u32)>)> = HashMap::new();
        loop {
            std::thread::sleep(std::time::Duration::from_secs(2));
            let running: Vec<String> = {
                let state = app.state::<AppState>();
                let s = state.sessions.lock().unwrap();
                s.running.keys().filter(|id| id.starts_with("steam-")).cloned().collect()
            };
            seen.retain(|id, _| running.contains(id));
            if running.is_empty() {
                continue;
            }
            let Some(root) = steam::steam_root() else { continue };
            for id in running {
                let Some(app_id) = steam_ach::app_of(&id) else { continue };
                let Some(file) = steam_ach::progress_file(&root, app_id) else { continue };
                let Ok(when) = std::fs::metadata(&file).and_then(|m| m.modified()) else { continue };
                if seen.get(&id).map(|(t, _)| *t == when).unwrap_or(false) {
                    continue;
                }
                let now: std::collections::BTreeSet<(u32, u32)> =
                    std::fs::read(&file).map(|b| steam_ach::parse_progress(&b).into_keys().collect()).unwrap_or_default();
                let before = seen.insert(id.clone(), (when, now.clone()));
                let Some((_, before)) = before else { continue };
                let new: Vec<(u32, u32)> = now.difference(&before).copied().collect();
                if new.is_empty() {
                    continue;
                }
                let _ = app.emit("steam-ach", RaUnlockEvent { id: id.clone() });
                let state = app.state::<AppState>();
                let settings = state.settings.lock().unwrap().clone();
                if !settings.achievement_overlay {
                    continue;
                }
                let title = view_any(&state, &id).map(|g| g.title).unwrap_or_else(|_| id.clone());
                let list = steam_ach::list(&root, app_id).unwrap_or_default();
                let notices = new
                    .iter()
                    .filter_map(|key| list.iter().find(|a| (a.stat, a.bit) == *key))
                    .map(|a| Notice {
                        kind: "main",
                        game: title.clone(),
                        title: a.title.clone(),
                        description: a.description.clone(),
                        badge: "🏆".into(),
                        points: 0,
                        sound: settings.achievement_sound,
                        picture: steam_ach::icon(&state.steam_icons, app_id, &a.icon).and_then(|p| data_url(&p)),
                    })
                    .collect();
                show_overlay(&app, notices);
            }
        }
    });
}

/// A RetroAchievements game page Shelfport itself linked to (from a cached lookup).
fn known_ra_page(state: &AppState, url: &str) -> bool {
    let Some(id) = url.strip_prefix("https://retroachievements.org/game/") else { return false };
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    let Ok(dirs) = std::fs::read_dir(state.ra_dir.join("perfis")) else { return false };
    dirs.flatten().filter(|d| d.path().is_dir()).any(|d| {
        std::fs::read_dir(d.path()).into_iter().flatten().flatten().any(|f| {
            std::fs::read(f.path())
                .ok()
                .and_then(|b| serde_json::from_slice::<ra::Progress>(&b).ok())
                .map(|p| p.game_id.to_string() == id)
                .unwrap_or(false)
        })
    })
}

// ---- Perfis ----

/// A profile as the page sees it: never the RetroAchievements key.
#[derive(Serialize, Clone)]
struct ProfileView {
    id: String,
    name: String,
    color: String,
    ra_user: String,
    has_ra_key: bool,
    /// Name on yourgamerprofile.com.
    gamer_profile: String,
    /// The profile's pictures as data: addresses.
    avatar: Option<String>,
    banner: Option<String>,
    accent: bool,
    look: profiles::Look,
}

/// A picture of a profile (by the file name Shelfport gave it) as a data: address.
fn art_url(state: &AppState, profile: &str, file: Option<&str>) -> Option<String> {
    let f = file.filter(|f| profiles::safe_file(f))?;
    data_url(&profiles::art_dir(&state.profiles_dir, profile).join(f))
}

fn profile_view(state: &AppState, p: &profiles::Profile) -> ProfileView {
    ProfileView {
        id: p.id.clone(),
        name: p.name.clone(),
        color: p.color.clone(),
        ra_user: p.ra_user.clone(),
        has_ra_key: !p.ra_key.is_empty(),
        gamer_profile: p.gamer_profile.clone(),
        avatar: art_url(state, &p.id, p.avatar.as_deref()),
        banner: art_url(state, &p.id, p.banner.as_deref()),
        accent: p.accent,
        look: p.look.clone(),
    }
}

#[derive(Serialize)]
struct ProfilesView {
    active: ProfileView,
    list: Vec<ProfileView>,
    ask_on_start: bool,
    separate_saves: Vec<String>,
    colors: &'static [&'static str],
}

fn profiles_view(state: &AppState) -> ProfilesView {
    let p = state.profiles.lock().unwrap().clone();
    ProfilesView {
        active: profile_view(state, p.active()),
        list: p.list.iter().map(|x| profile_view(state, x)).collect(),
        ask_on_start: p.ask_on_start,
        separate_saves: p.separate_saves.clone(),
        colors: profiles::COLORS,
    }
}

/// Any "#rrggbb" color (the page's color picker); anything else becomes the first ready color.
fn clean_color(color: &str) -> String {
    if profiles::valid_color(color) {
        color.to_lowercase()
    } else {
        profiles::COLORS[0].to_string()
    }
}

#[tauri::command]
fn get_profiles(app: AppHandle) -> ProfilesView {
    profiles_view(&app.state::<AppState>())
}

#[tauri::command]
fn create_profile(app: AppHandle, name: String, color: String) -> Result<ProfilesView, String> {
    let name = profiles::clean_name(&name)?;
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        if p.list.len() >= 12 {
            return Err("O Shelfport guarda até 12 perfis.".into());
        }
        let id = profiles::new_id(&p, &name, library::now());
        p.list.push(profiles::Profile { id, name, color: clean_color(&color), created: library::now(), ..Default::default() });
        p.save(&state.profiles_path)?;
    }
    Ok(profiles_view(&state))
}

#[tauri::command]
fn edit_profile(app: AppHandle, id: String, name: String, color: String) -> Result<ProfilesView, String> {
    let name = profiles::clean_name(&name)?;
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        let profile = p.list.iter_mut().find(|x| x.id == id).ok_or("Perfil não encontrado.")?;
        profile.name = name;
        profile.color = clean_color(&color);
        p.save(&state.profiles_path)?;
    }
    tray::refresh(&app);
    Ok(profiles_view(&state))
}

/// The active profile's name on yourgamerprofile.com (empty clears it). Only a link: Shelfport
/// reads nothing from that site and sends nothing to it (its terms ask for permission first).
#[tauri::command]
fn set_gamer_profile(app: AppHandle, name: String) -> Result<ProfilesView, String> {
    let name = profiles::clean_gamer_profile(&name)?;
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        let active = p.active.clone();
        let profile = p.list.iter_mut().find(|x| x.id == active).ok_or("Perfil não encontrado.")?;
        profile.gamer_profile = name;
        p.save(&state.profiles_path)?;
    }
    Ok(profiles_view(&state))
}

/// "Abrir meu perfil": the page in the player's browser.
#[tauri::command]
fn open_gamer_profile(app: AppHandle) -> Result<(), String> {
    let name = app.state::<AppState>().profiles.lock().unwrap().active().gamer_profile.clone();
    let url = profiles::gamer_profile_page(&name).ok_or("Escreva primeiro o seu nome no Your Gamer Profile.")?;
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// The language the page uses, for what Rust shows by itself (file dialogs, the tray menu).
#[tauri::command]
fn set_ui_language(app: AppHandle, lang: String) {
    i18n::set_english(lang == "en");
    tray::refresh(&app);
}

/// Deletes a profile that is not in use: its progress, history and waiting saves.
#[tauri::command]
fn delete_profile(app: AppHandle, id: String) -> Result<ProfilesView, String> {
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        if p.active == id {
            return Err("Troque para outro perfil antes de apagar este.".into());
        }
        if p.get(&id).is_none() {
            return Err("Perfil não encontrado.".into());
        }
        p.list.retain(|x| x.id != id);
        p.save(&state.profiles_path)?;
    }
    let _ = std::fs::remove_file(state.profiles_dir.join(format!("{id}.json")));
    let _ = std::fs::remove_dir_all(state.profiles_dir.join("saves").join(&id));
    let _ = std::fs::remove_dir_all(profiles::art_dir(&state.profiles_dir, &id));
    let _ = std::fs::remove_file(state.achievements_dir.join(format!("{id}.json")));
    let _ = std::fs::remove_dir_all(state.ra_dir.join("perfis").join(&id));
    {
        let mut h = state.history.lock().unwrap();
        h.sessions.retain(|r| r.profile != id);
        h.save(&state.history_path)?;
    }
    Ok(profiles_view(&state))
}

#[tauri::command]
fn set_profile_options(app: AppHandle, ask_on_start: bool) -> Result<ProfilesView, String> {
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        p.ask_on_start = ask_on_start;
        p.save(&state.profiles_path)?;
    }
    Ok(profiles_view(&state))
}

// ---- Personalização: pictures and look of each profile, the player's own art per game ----

/// The picture dialog; None when the player closes it.
fn pick_picture(app: &AppHandle, title: &str) -> Option<PathBuf> {
    app.dialog().file().set_title(crate::i18n::t(&title)).add_filter(crate::i18n::t("Imagem"), covers::IMAGE_EXTS).blocking_pick_file().and_then(|p| p.into_path().ok())
}

/// Copies a picture into the profile's folder as `<stem>.<png|jpg|webp>` (the type from its
/// bytes) and returns the file name.
fn store_art(state: &AppState, profile: &str, stem: &str, src: &Path) -> Result<String, String> {
    let size = std::fs::metadata(src).map(|m| m.len()).map_err(|e| e.to_string())?;
    if size > covers::MAX_IMAGE_BYTES {
        return Err("A imagem passa de 10 MB. Escolha uma menor.".into());
    }
    let bytes = std::fs::read(src).map_err(|e| e.to_string())?;
    let path = covers::store(&profiles::art_dir(&state.profiles_dir, profile), stem, &bytes)?;
    Ok(path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default())
}

/// Deletes a picture of a profile that is no longer used.
fn drop_art(state: &AppState, profile: &str, file: Option<&str>) {
    if let Some(f) = file.filter(|f| profiles::safe_file(f)) {
        let _ = std::fs::remove_file(profiles::art_dir(&state.profiles_dir, profile).join(f));
    }
}

/// A name for a new picture that never repeats (the page caches pictures by content anyway).
fn art_stem(kind: &str, game: Option<&str>) -> String {
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    match game {
        Some(g) => format!("{kind}-{}-{t}", stores::id_safe(g)),
        None => format!("{kind}-{t}"),
    }
}

/// "Escolher foto" / "Escolher capa do perfil", from a file or from a game's cover.
#[tauri::command]
async fn choose_profile_picture(app: AppHandle, id: String, which: String, game: Option<String>) -> Result<Option<ProfilesView>, String> {
    if which != "avatar" && which != "banner" {
        return Err("Imagem desconhecida.".into());
    }
    let state = app.state::<AppState>();
    if state.profiles.lock().unwrap().get(&id).is_none() {
        return Err("Perfil não encontrado.".into());
    }
    let src = match &game {
        // A wide picture comes from the game's banner when there is one.
        Some(g) => (which == "banner").then(|| meta::image(&state.meta_dir, g, "banner")).flatten()
            .or_else(|| cover_file(&state, g, None).map(|(p, _)| p))
            .ok_or("Este jogo ainda não tem imagem.")?,
        None => {
            let title = if which == "avatar" { "Escolha a foto do perfil" } else { "Escolha a capa do perfil (imagem larga)" };
            match pick_picture(&app, title) {
                Some(p) => p,
                None => return Ok(None),
            }
        }
    };
    let file = store_art(&state, &id, &art_stem(&which, None), &src)?;
    let old = {
        let mut p = state.profiles.lock().unwrap();
        let profile = p.list.iter_mut().find(|x| x.id == id).ok_or("Perfil não encontrado.")?;
        let slot = if which == "avatar" { &mut profile.avatar } else { &mut profile.banner };
        let old = slot.replace(file);
        p.save(&state.profiles_path)?;
        old
    };
    drop_art(&state, &id, old.as_deref());
    Ok(Some(profiles_view(&state)))
}

#[tauri::command]
fn clear_profile_picture(app: AppHandle, id: String, which: String) -> Result<ProfilesView, String> {
    let state = app.state::<AppState>();
    let old = {
        let mut p = state.profiles.lock().unwrap();
        let profile = p.list.iter_mut().find(|x| x.id == id).ok_or("Perfil não encontrado.")?;
        let old = if which == "avatar" { profile.avatar.take() } else { profile.banner.take() };
        p.save(&state.profiles_path)?;
        old
    };
    drop_art(&state, &id, old.as_deref());
    Ok(profiles_view(&state))
}

/// Perfil > Aparência: the profile's color as accent, cover size, tabs, sounds…
#[tauri::command]
fn set_profile_look(app: AppHandle, id: String, accent: bool, look: profiles::Look) -> Result<ProfilesView, String> {
    let state = app.state::<AppState>();
    {
        let mut p = state.profiles.lock().unwrap();
        let profile = p.list.iter_mut().find(|x| x.id == id).ok_or("Perfil não encontrado.")?;
        profile.accent = accent;
        profile.look = look.cleaned();
        p.save(&state.profiles_path)?;
    }
    Ok(profiles_view(&state))
}

/// The active profile's own cover for a game, when it chose one.
fn profile_cover(state: &AppState, game: &str) -> Option<PathBuf> {
    let p = state.profiles.lock().unwrap();
    let prof = p.active();
    let f = prof.art.get(game)?.active_cover().filter(|f| profiles::safe_file(f))?;
    let path = profiles::art_dir(&state.profiles_dir, &prof.id).join(f);
    path.is_file().then_some(path)
}

/// The active profile's picture behind a game in the Modo TV.
fn profile_background(state: &AppState, game: &str) -> Option<String> {
    let (id, file) = {
        let p = state.profiles.lock().unwrap();
        let prof = p.active();
        (prof.id.clone(), prof.art.get(game)?.background.clone())
    };
    art_url(state, &id, file.as_deref())
}

#[derive(Serialize)]
struct ArtPictureView {
    image: Option<String>,
    caption: String,
}

/// "Minhas capas" on the game page, for the active profile.
#[derive(Serialize)]
struct ArtView {
    profile: String,
    covers: Vec<ArtPictureView>,
    active: Option<usize>,
    background: Option<String>,
}

fn art_view(state: &AppState, game: &str) -> ArtView {
    let (id, name, art) = {
        let p = state.profiles.lock().unwrap();
        let prof = p.active();
        (prof.id.clone(), prof.name.clone(), prof.art.get(game).cloned().unwrap_or_default())
    };
    ArtView {
        profile: name,
        covers: art.covers.iter().map(|c| ArtPictureView { image: art_url(state, &id, Some(&c.file)), caption: c.caption.clone() }).collect(),
        active: art.active,
        background: art_url(state, &id, art.background.as_deref()),
    }
}

#[tauri::command]
fn get_game_art(app: AppHandle, id: String) -> ArtView {
    art_view(&app.state::<AppState>(), &id)
}

/// Changes the active profile's art for a game and saves the profiles.
fn edit_art<T>(state: &AppState, game: &str, f: impl FnOnce(&mut profiles::GameArt) -> T) -> Result<T, String> {
    let mut p = state.profiles.lock().unwrap();
    let active = p.active.clone();
    let profile = p.list.iter_mut().find(|x| x.id == active).ok_or("Perfil não encontrado.")?;
    let art = profile.art.entry(game.to_string()).or_default();
    let out = f(art);
    if art.covers.is_empty() && art.background.is_none() {
        profile.art.remove(game);
    }
    p.save(&state.profiles_path)?;
    Ok(out)
}

/// Covers one profile keeps for one game.
const MAX_GAME_COVERS: usize = 12;

/// "Adicionar capa" (a new picture becomes the one shown) or "Escolher fundo".
#[tauri::command]
async fn add_game_art(app: AppHandle, id: String, kind: String) -> Result<Option<ArtView>, String> {
    let state = app.state::<AppState>();
    let profile = state.profiles.lock().unwrap().active.clone();
    if kind != "background" {
        let full = state.profiles.lock().unwrap().active().art.get(&id).map(|a| a.covers.len() >= MAX_GAME_COVERS).unwrap_or(false);
        if full {
            return Err(format!("Você já tem {MAX_GAME_COVERS} capas para este jogo. Tire uma antes de adicionar outra."));
        }
    }
    let title = if kind == "background" { "Escolha o fundo do jogo no Modo TV (imagem larga)" } else { "Escolha uma capa sua para o jogo" };
    let Some(src) = pick_picture(&app, title) else { return Ok(None) };
    let file = store_art(&state, &profile, &art_stem(if kind == "background" { "fundo" } else { "capa" }, Some(&id)), &src)?;
    let old = edit_art(&state, &id, |art| {
        if kind == "background" {
            art.background.replace(file)
        } else {
            if art.covers.len() >= MAX_GAME_COVERS {
                return Some(file);
            }
            art.covers.push(profiles::ArtPicture { file, caption: String::new() });
            art.active = Some(art.covers.len() - 1);
            None
        }
    })?;
    drop_art(&state, &profile, old.as_deref());
    Ok(Some(art_view(&state, &id)))
}

/// Which of the player's covers is shown; None: the library's cover again.
#[tauri::command]
fn set_game_art(app: AppHandle, id: String, active: Option<usize>) -> Result<ArtView, String> {
    let state = app.state::<AppState>();
    edit_art(&state, &id, |art| art.active = active.filter(|i| *i < art.covers.len()))?;
    Ok(art_view(&state, &id))
}

#[tauri::command]
fn caption_game_art(app: AppHandle, id: String, index: usize, caption: String) -> Result<ArtView, String> {
    let caption: String = caption.trim().chars().filter(|c| !c.is_control()).take(40).collect();
    let state = app.state::<AppState>();
    edit_art(&state, &id, |art| {
        if let Some(c) = art.covers.get_mut(index) {
            c.caption = caption;
        }
    })?;
    Ok(art_view(&state, &id))
}

/// Removes one of the player's covers (index) or the background (None).
#[tauri::command]
fn remove_game_art(app: AppHandle, id: String, index: Option<usize>) -> Result<ArtView, String> {
    let state = app.state::<AppState>();
    let profile = state.profiles.lock().unwrap().active.clone();
    let old = edit_art(&state, &id, |art| match index {
        None => art.background.take(),
        Some(i) if i < art.covers.len() => {
            let gone = art.covers.remove(i);
            art.active = match art.active {
                Some(a) if a == i => None,
                Some(a) if a > i => Some(a - 1),
                other => other,
            };
            Some(gone.file)
        }
        Some(_) => None,
    })?;
    drop_art(&state, &profile, old.as_deref());
    Ok(art_view(&state, &id))
}

/// "Onde eu parei": the note left when the game closed; an empty text removes it.
#[tauri::command]
fn set_resume_note(app: AppHandle, id: String, text: String, seconds: u64) -> Result<GameView, String> {
    let text: String = text.trim().chars().filter(|c| !c.is_control()).take(140).collect();
    let state = app.state::<AppState>();
    {
        let mut lib = state.library.lock().unwrap();
        let e = lib.games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?;
        e.resume = (!text.is_empty()).then(|| library::ResumeNote { text, at: library::now(), seconds });
    }
    save(&state)?;
    view_any(&state, &id)
}

// ---- Exportar e importar perfil ----

const PROFILE_FILE: &str = "perfil.json";
const PROGRESS_FILE: &str = "progresso.json";
const MAX_PROFILE_JSON: u64 = 20 * 1024 * 1024;
/// All the pictures of one imported profile together.
const MAX_PROFILE_PICTURES_BYTES: u64 = 150 * 1024 * 1024;

/// One .zip with the profile (no RetroAchievements key), its progress and its pictures.
#[tauri::command]
async fn export_profile(app: AppHandle, id: String) -> Result<Option<String>, String> {
    let state = app.state::<AppState>();
    let (mut profile, active) = {
        let p = state.profiles.lock().unwrap();
        (p.get(&id).cloned().ok_or("Perfil não encontrado.")?, p.active == id)
    };
    profile.ra_key.clear();
    let progress = if active { profiles::extract(&state.library.lock().unwrap()) } else { profiles::load_progress(&state.profiles_dir, &id) };
    let Some(dest) = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Salvar o perfil"))
        .set_file_name(&format!("perfil-{}.zip", stores::id_safe(&profile.name)))
        .add_filter(crate::i18n::t("Perfil do Shelfport"), &["zip"])
        .blocking_save_file()
        .and_then(|p| p.into_path().ok())
    else {
        return Ok(None);
    };
    let art = profiles::art_dir(&state.profiles_dir, &id);
    let name = profile.name.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        use std::io::Write;
        let file = std::fs::File::create(&dest).map_err(|e| format!("Não consegui criar o arquivo: {e}"))?;
        let mut zip = zip::ZipWriter::new(file);
        let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
        zip.start_file(PROFILE_FILE, options).map_err(|e| e.to_string())?;
        zip.write_all(&serde_json::to_vec_pretty(&profile).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        zip.start_file(PROGRESS_FILE, options).map_err(|e| e.to_string())?;
        zip.write_all(&serde_json::to_vec_pretty(&progress).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        if let Ok(entries) = std::fs::read_dir(&art) {
            for e in entries.flatten() {
                let name = e.file_name().to_string_lossy().to_string();
                if !profiles::safe_file(&name) {
                    continue;
                }
                let bytes = std::fs::read(e.path()).map_err(|e| e.to_string())?;
                zip.start_file(format!("arte/{name}"), options).map_err(|e| e.to_string())?;
                zip.write_all(&bytes).map_err(|e| e.to_string())?;
            }
        }
        zip.finish().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(Some(name))
}

/// Reads one file of the profile .zip, refusing anything larger than `limit`.
fn zip_bytes(z: &mut zip::ZipArchive<std::fs::File>, index: usize, limit: u64) -> Result<Vec<u8>, String> {
    use std::io::Read;
    let entry = z.by_index(index).map_err(|e| e.to_string())?;
    if entry.size() > limit {
        return Err("O arquivo do perfil tem uma parte grande demais.".into());
    }
    let mut out = Vec::new();
    entry.take(limit + 1).read_to_end(&mut out).map_err(|e| e.to_string())?;
    if out.len() as u64 > limit {
        return Err("O arquivo do perfil tem uma parte grande demais.".into());
    }
    Ok(out)
}

/// A profile .zip becomes a new profile (never replaces one), with its pictures and progress.
#[tauri::command]
async fn import_profile(app: AppHandle) -> Result<Option<ProfilesView>, String> {
    let Some(src) = app
        .dialog()
        .file()
        .set_title(crate::i18n::t("Escolha o arquivo do perfil (.zip)"))
        .add_filter(crate::i18n::t("Perfil do Shelfport"), &["zip"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok())
    else {
        return Ok(None);
    };
    let state = app.state::<AppState>();
    let file = std::fs::File::open(&src).map_err(|e| e.to_string())?;
    let mut z = zip::ZipArchive::new(file).map_err(|_| "Este arquivo não é um perfil do Shelfport.".to_string())?;
    let mut profile: Option<profiles::Profile> = None;
    let mut progress: BTreeMap<String, profiles::Progress> = BTreeMap::new();
    let mut pictures: Vec<(String, Vec<u8>)> = Vec::new();
    let mut total: u64 = 0;
    for i in 0..z.len().min(200) {
        let name = z.by_index(i).map_err(|e| e.to_string())?.name().to_string();
        if name == PROFILE_FILE {
            profile = serde_json::from_slice(&zip_bytes(&mut z, i, MAX_PROFILE_JSON)?).ok();
        } else if name == PROGRESS_FILE {
            // A progress file that cannot be read stops the import instead of becoming an empty
            // profile that looks fine.
            progress = serde_json::from_slice(&zip_bytes(&mut z, i, MAX_PROFILE_JSON)?)
                .map_err(|_| "O progresso dentro do arquivo do perfil está danificado; nada foi importado.".to_string())?;
        } else if let Some(pic) = name.strip_prefix("arte/").filter(|n| profiles::safe_file(n)) {
            let bytes = zip_bytes(&mut z, i, covers::MAX_IMAGE_BYTES)?;
            total += bytes.len() as u64;
            if total > MAX_PROFILE_PICTURES_BYTES {
                return Err("As imagens do arquivo do perfil passam de 150 MB; nada foi importado.".into());
            }
            pictures.push((pic.to_string(), bytes));
        }
    }
    let mut profile = profile.ok_or("Este arquivo não é um perfil do Shelfport.")?;
    let name = profiles::clean_name(&profile.name)?;
    let id = {
        let p = state.profiles.lock().unwrap();
        if p.list.len() >= 12 {
            return Err("O Shelfport guarda até 12 perfis.".into());
        }
        profiles::new_id(&p, &name, library::now())
    };
    // Pictures keep their names when the bytes are what the extension says; references to
    // anything else are dropped.
    let dir = profiles::art_dir(&state.profiles_dir, &id);
    let mut kept: Vec<String> = Vec::new();
    for (pic, bytes) in pictures {
        let stem = pic.rsplit_once('.').map(|(s, _)| s.to_string()).unwrap_or(pic.clone());
        if let Ok(path) = covers::store(&dir, &stem, &bytes) {
            if path.file_name().map(|n| n.to_string_lossy() == pic).unwrap_or(false) {
                kept.push(pic);
            } else {
                let _ = std::fs::remove_file(path);
            }
        }
    }
    let has = |f: &Option<String>| f.as_ref().map(|f| kept.contains(f)).unwrap_or(false);
    if !has(&profile.avatar) {
        profile.avatar = None;
    }
    if !has(&profile.banner) {
        profile.banner = None;
    }
    for art in profile.art.values_mut() {
        art.covers.retain(|c| kept.contains(&c.file));
        art.active = art.active.filter(|i| *i < art.covers.len());
        if !has(&art.background) {
            art.background = None;
        }
    }
    profile.art.retain(|_, a| !a.covers.is_empty() || a.background.is_some());
    profile.id = id.clone();
    profile.name = name;
    profile.color = clean_color(&profile.color);
    profile.look = profile.look.clone().cleaned();
    profile.ra_key.clear();
    profile.created = library::now();
    profiles::store_progress(&state.profiles_dir, &id, &progress)?;
    {
        let mut p = state.profiles.lock().unwrap();
        p.list.push(profile);
        p.save(&state.profiles_path)?;
    }
    Ok(Some(profiles_view(&state)))
}

fn nothing_running(state: &AppState) -> Result<(), String> {
    if !state.sessions.lock().unwrap().running.is_empty() {
        return Err("Feche os jogos abertos antes de trocar de perfil.".into());
    }
    if !state.installing.lock().unwrap().is_empty() {
        return Err("Espere a instalação terminar antes de trocar de perfil.".into());
    }
    Ok(())
}

/// Moves everything inside `from` into `to` (created if needed), leaving `from` empty.
fn move_contents(from: &Path, to: &Path) -> Result<(), String> {
    let Ok(entries) = std::fs::read_dir(from) else { return Ok(()) };
    std::fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for e in entries.flatten() {
        let dst = to.join(e.file_name());
        if dst.exists() {
            let _ = if dst.is_dir() { std::fs::remove_dir_all(&dst) } else { std::fs::remove_file(&dst) };
        }
        saves::move_tree(&e.path(), &dst).map_err(|err| format!("Não consegui mover {}: {err}", e.path().display()))?;
    }
    Ok(())
}

/// Games with "saves separados por perfil": a backup first, then the leaving profile's saves
/// go to its waiting folder and the arriving profile's come back (none: an empty folder).
/// The save folders themselves stay, so the ports keep finding them.
fn swap_saves(state: &AppState, from: &str, to: &str, to_name: &str) -> Result<(), String> {
    let games = state.profiles.lock().unwrap().separate_saves.clone();
    let keep = state.settings.lock().unwrap().backup_keep as usize;
    for id in games {
        let sources = save_sources(state, &id);
        if sources.is_empty() {
            continue;
        }
        autosave::make(&state.auto_root, &id, &sources, &format!("antes de trocar para o perfil {to_name}"), usize::MAX, library::now())?;
        autosave::trim(&state.auto_root, &id, keep);
        for (label, folder) in &sources {
            move_contents(folder, &profiles::stash(&state.profiles_dir, from, &id, label))?;
            let waiting = profiles::stash(&state.profiles_dir, to, &id, label);
            move_contents(&waiting, folder)?;
            let _ = std::fs::remove_dir_all(&waiting);
        }
    }
    Ok(())
}

#[tauri::command]
async fn switch_profile(app: AppHandle, id: String) -> Result<ProfilesView, String> {
    let app2 = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let state = app2.state::<AppState>();
        nothing_running(&state)?;
        let (from, to_name) = {
            let p = state.profiles.lock().unwrap();
            let to = p.get(&id).ok_or("Perfil não encontrado.")?;
            (p.active.clone(), to.name.clone())
        };
        if from == id {
            return Ok(());
        }
        swap_saves(&state, &from, &id, &to_name)?;
        let mut lib = state.library.lock().unwrap();
        let mut p = state.profiles.lock().unwrap();
        profiles::switch(&mut lib, &mut p, &state.profiles_dir, &id)?;
        lib.save(&state.library_path)?;
        p.save(&state.profiles_path)
    })
    .await
    .map_err(|e| e.to_string())??;
    tray::refresh(&app);
    Ok(profiles_view(&app.state::<AppState>()))
}

/// "Saves separados por perfil" for one game. Turning it on: the saves there now belong to
/// the active profile; other profiles start with no saves. Turning it off: the active
/// profile's saves stay; the other profiles' wait in their folders.
#[tauri::command]
fn set_separate_saves(app: AppHandle, id: String, on: bool) -> Result<ProfilesView, String> {
    let state = app.state::<AppState>();
    not_running(&state, &id)?;
    if on && save_sources(&state, &id).is_empty() {
        return Err("Ainda não há pasta de saves deste jogo. Jogue e salve uma vez antes.".into());
    }
    {
        let mut p = state.profiles.lock().unwrap();
        p.separate_saves.retain(|g| *g != id);
        if on {
            p.separate_saves.push(id);
        }
        p.save(&state.profiles_path)?;
    }
    Ok(profiles_view(&state))
}

#[tauri::command]
fn open_backups(app: AppHandle) -> Result<(), String> {
    let folder = app.state::<AppState>().backups_root.clone();
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    app.opener().open_path(folder.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

/// The player picks their game files (or dropped them on the window, or accepted the one
/// found in Downloads: `path`); they are checked and handed to the port.
/// Ok(None) when the player closed the dialog.
#[tauri::command]
async fn provide_files(app: AppHandle, id: String, path: Option<String>) -> Result<Option<FilesStatus>, String> {
    let game = game_or_err(&id)?;
    let dir = app
        .state::<AppState>()
        .library
        .lock()
        .unwrap()
        .install_dir(game.id.as_str())
        .ok_or("Instale o jogo primeiro.")?;
    let picked = if let Some(p) = path.filter(|p| !p.trim().is_empty()) {
        Some(PathBuf::from(p))
    } else if game.files_kind() == "folder" {
        pick_folder(&app, "Escolha a pasta com o dump do jogo")
    } else {
        pick_file(&app, "Escolha o arquivo da ROM")
    };
    let Some(path) = picked else { return Ok(None) };
    let status = tauri::async_runtime::spawn_blocking(move || files::provide(game, &dir, &path))
        .await
        .map_err(|e| e.to_string())?;
    Ok(Some(status))
}

/// "Procurar a ROM no PC": only when the player clicks, only ROM files, and only an exact match
/// comes back. Looks in Downloads and in the folders the player already uses for Nintendo 64
/// games in Emuladores, nowhere else. The player still confirms before the port gets it.
#[tauri::command]
async fn find_rom(app: AppHandle, id: String) -> Result<Option<String>, String> {
    let game = game_or_err(&id)?;
    let mut roots: Vec<PathBuf> = app.path().download_dir().into_iter().collect();
    {
        let state = app.state::<AppState>();
        let st = state.emu.lock().unwrap();
        roots.push(emu::games_dir(&st.root(), "n64"));
        roots.extend(st.folders.iter().filter(|f| f.system.as_deref().map_or(true, |s| s == "n64")).map(|f| PathBuf::from(&f.path)));
    }
    let found = tauri::async_runtime::spawn_blocking(move || files::find_rom_in(game, &roots))
        .await
        .map_err(|e| e.to_string())?;
    Ok(found.map(|p| p.display().to_string()))
}

#[tauri::command]
fn play(app: AppHandle, id: String, tv: Option<bool>, pad: Option<String>) -> Result<(), String> {
    let state = app.state::<AppState>();
    let v = view_any(&state, &id)?;
    if let Some(drive) = &v.drive_off {
        return Err(drive_off_text(drive));
    }
    match v.status {
        "ready" => {}
        "needs_copy" => return Err("Escolha a sua cópia do jogo na página do port (Sua cópia do jogo).".into()),
        "running" => {
            // Clicking Jogar again brings the game's window to the front instead of a second copy.
            let pid = state.sessions.lock().unwrap().pids.get(&id).copied();
            if let Some(pid) = pid {
                return if play::focus_emulated(pid) { Ok(()) } else { Err("O jogo já está aberto.".into()) };
            }
            let entry = state.library.lock().unwrap().games.get(&id).cloned().ok_or("Jogo fora da biblioteca.")?;
            let name = program_of(&id, &entry).and_then(|x| play::exe_name(&x));
            return if play::focus(Path::new(&entry.install_dir), name.as_deref()) { Ok(()) } else { Err("O jogo já está aberto.".into()) };
        }
        "starting" => return Err("O jogo já está aberto.".into()),
        "needs_files" => return Err("Faltam os arquivos do jogo. Veja os detalhes na página do jogo.".into()),
        "needs_emulator" => return Err(format!("Falta o {}. Instale em Emuladores (menu Adicionar).", v.emulator.as_deref().unwrap_or("emulador"))),
        "installing" => return Err("Espere a instalação terminar.".into()),
        "missing" => return Err("O programa do jogo não está mais no lugar. Ele foi movido ou apagado?".into()),
        _ => return Err("O jogo não está instalado.".into()),
    }
    let entry = state.library.lock().unwrap().games.get(&id).cloned().ok_or("Jogo fora da biblioteca.")?;
    if entry.kind == library::EntryKind::Emulated {
        return play_emulated(&app, &id, &entry);
    }
    let dir = PathBuf::from(&entry.install_dir);
    // Steam and Epic open their games themselves (DRM, cloud saves, updates); the session is
    // still timed by the game's folder.
    if let Some(url) = &entry.launch_url {
        return play::start_url(&app, &id, url, entry.store.as_deref().map(stores::store_name).unwrap_or("a loja"));
    }
    let mut exe = program_of(&id, &entry).ok_or("Jogo sem programa definido.")?;
    let mut args = entry.launch_args.clone();
    let mut env = entry.env.clone();
    // A port that describes itself: its program, its arguments with the player's copy, and the
    // variables that tell it a launcher set it up.
    if let Some((_, Ok(m))) = port_manifest(&entry) {
        if manifest_starts(&entry, &m) {
            let pad = pad.as_deref().unwrap_or("");
            let places = manifest::Places { install: &dir, picked: &entry.picked, pad };
            let _ = std::fs::create_dir_all(places.data());
            if let Some(p) = m.program(&dir) {
                exe = p;
            }
            let mut all = manifest::start_args(&m, &places);
            all.extend(play::split_args(&entry.launch_args));
            args = play::join_args(&all);
            let mut vars: Vec<library::EnvVar> = m
                .env
                .iter()
                .filter_map(|(k, v)| Some(library::EnvVar { name: k.clone(), value: places.fill(v)? }))
                .chain(manifest::protocol_env(&places, tv.unwrap_or(false)).into_iter().map(|(name, value)| library::EnvVar { name, value }))
                .collect();
            // The player's own variables come last, so they win.
            vars.extend(env);
            env = vars;
        }
    }
    apply_profile_mods(&state, &id);
    let started = play::start(&app, &id, &dir, &exe, &args, &env, entry.run_as_admin)?;
    if started == play::Started::Admin && !entry.run_as_admin {
        // Next time straight to the prompt, and the page says why.
        if let Some(e) = state.library.lock().unwrap().games.get_mut(&id) {
            e.run_as_admin = true;
        }
        save(&state)?;
        let _ = app.emit("notify", "Este jogo pede permissão de administrador. Daqui em diante o Shelfport já abre pedindo a permissão do Windows.");
    }
    Ok(())
}

/// The game's program inside its folder: the catalog's for ports, the chosen one otherwise.
pub(crate) fn program_of(id: &str, entry: &library::Entry) -> Option<String> {
    if entry.kind == library::EntryKind::Emulated {
        return None;
    }
    match catalog::get(id) {
        Some(game) => Some(game.program_in(Path::new(&entry.install_dir))),
        None => entry.exe.clone(),
    }
}

// ---- Ports que se descrevem (manifest.rs) ----

#[derive(Serialize)]
struct PortSupport {
    #[serde(flatten)]
    support: manifest::Support,
    /// The file's `start` is the one Play uses.
    used: bool,
    /// input id -> the path the player picked.
    picked: BTreeMap<String, String>,
    /// Save folders taken from the file.
    save_folders: Vec<String>,
}

#[tauri::command(async)]
fn port_support(app: AppHandle, id: String) -> Result<PortSupport, String> {
    let state = app.state::<AppState>();
    let entry = state.library.lock().unwrap().games.get(&id).cloned().ok_or("Jogo fora da biblioteca.")?;
    let found = port_manifest(&entry);
    let support = manifest::Manifest::support(found.as_ref().map(|(p, _)| p.as_path()), found.as_ref().map(|(_, r)| r));
    let (used, save_folders) = match &found {
        Some((_, Ok(m))) => {
            let dir = PathBuf::from(&entry.install_dir);
            let places = manifest::Places { install: &dir, picked: &entry.picked, pad: "" };
            (manifest_starts(&entry, m), manifest::save_folders(m, &places).into_iter().map(|(_, p)| p.display().to_string()).collect())
        }
        _ => (false, vec![]),
    };
    Ok(PortSupport { support, used, picked: entry.picked.clone(), save_folders })
}

/// "Escolher arquivo" / "Escolher pasta" for one of the copies the port asks for.
#[tauri::command]
async fn pick_input(app: AppHandle, id: String, input: String, folder: bool) -> Result<Option<GameView>, String> {
    let state = app.state::<AppState>();
    let entry = state.library.lock().unwrap().games.get(&id).cloned().ok_or("Jogo fora da biblioteca.")?;
    let Some((_, Ok(m))) = port_manifest(&entry) else { return Err("Este port não diz o que precisa.".into()) };
    let wanted = m.inputs.iter().find(|i| i.id == input).ok_or("O port não pede isso.")?.clone();
    let title = if folder { "Escolha a pasta da sua cópia do jogo" } else { "Escolha o arquivo da sua cópia do jogo" };
    let dialog = app.dialog().file().set_title(crate::i18n::t(&title));
    let picked = if folder {
        dialog.blocking_pick_folder()
    } else if wanted.extensions.is_empty() {
        dialog.blocking_pick_file()
    } else {
        let exts: Vec<&str> = wanted.extensions.iter().map(String::as_str).collect();
        dialog.add_filter(crate::i18n::t("Cópia do jogo"), &exts).blocking_pick_file()
    };
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else { return Ok(None) };
    manifest::check_pick(&wanted, &path)?;
    {
        let mut lib = state.library.lock().unwrap();
        lib.games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?.picked.insert(input, path.display().to_string());
    }
    save(&state)?;
    view_any(&state, &id).map(Some)
}

#[tauri::command]
fn clear_input(app: AppHandle, id: String, input: String) -> Result<GameView, String> {
    let state = app.state::<AppState>();
    state.library.lock().unwrap().games.get_mut(&id).ok_or("Jogo fora da biblioteca.")?.picked.remove(&input);
    save(&state)?;
    view_any(&state, &id)
}

/// "Fechar jogo": asks the game to close, as the X of its window does, so it can save. True:
/// it closed. False: it is still open, and the page offers `force`, which ends it at once.
#[tauri::command]
async fn stop_game(app: AppHandle, id: String, force: Option<bool>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let entry = state.library.lock().unwrap().games.get(&id).cloned().ok_or("Jogo fora da biblioteca.")?;
        let name = program_of(&id, &entry).and_then(|x| play::exe_name(&x));
        let dir = PathBuf::from(&entry.install_dir);
        let pid = {
            let mut s = state.sessions.lock().unwrap();
            // Marked first: the watcher may see the game end before this returns.
            s.mark_stopped(&id);
            s.pids.get(&id).copied()
        };
        if !force.unwrap_or(false) {
            match play::ask_to_close(&dir, name.as_deref(), pid) {
                play::Closing::Closed => return Ok(true),
                play::Closing::StillOpen => {
                    state.sessions.lock().unwrap().unmark_stopped(&id);
                    return Ok(false);
                }
                // Nothing to ask: the player already agreed to close it.
                play::Closing::NoWindow => {}
            }
        }
        match pid {
            Some(pid) => play::stop_emulated(pid),
            None => play::stop(&dir, name.as_deref())?,
        };
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---- "O jogo fechou com erro" (diagnose.rs) ----

/// Looks at how a session ended (since `since`, Unix time). When there is a sign of trouble (a
/// crash code, a Windows error record, a crash dump or a session too short to be play) the
/// diagnosis is kept for the game page and announced; `asked` ("Procurar o erro") always
/// returns one and announces nothing.
pub(crate) fn check_crash(app: &AppHandle, id: &str, since: u64, seconds: Option<u64>, exit_code: Option<u32>, asked: bool) -> Option<diagnose::Diagnosis> {
    let state = app.state::<AppState>();
    let entry = state.library.lock().unwrap().games.get(id).cloned()?;
    // The emulator is not in the game's folder: Windows' records say nothing of the game.
    if entry.kind == library::EntryKind::Emulated {
        return None;
    }
    let dir = PathBuf::from(&entry.install_dir);
    // The port explains its own exit codes; "ok" is how it quits normally.
    let said = exit_code.and_then(|c| match port_manifest(&entry) {
        Some((_, Ok(m))) => m.exit_message(c).map(String::from),
        _ => None,
    });
    if said.as_deref() == Some("ok") && !asked {
        return None;
    }
    let said = said.filter(|s| s != "ok");
    let game = catalog::get(id);
    let names = diagnose::exe_names(&dir);
    let events = diagnose::events_since(since.saturating_sub(5));
    let event = diagnose::newest_for(&events, &dir, &names).cloned();
    // Windows' record names the module too; the exit code covers what never reaches it.
    let code = event.as_ref().map(|e| e.code).or(exit_code.filter(|c| diagnose::is_crash_code(*c) || said.is_some()));
    let module = event.as_ref().map(|e| e.module.clone()).filter(|m| !m.is_empty());
    let dumps = diagnose::dumps_dir().map(|d| diagnose::dumps_since(&d, &names, since)).unwrap_or_default();
    let short = seconds.is_some_and(|s| s < diagnose::SHORT_SESSION_SECS);
    if !asked && code.is_none() && dumps.is_empty() && !short {
        return None;
    }

    let info = pcinfo::get(false);
    let logs: Vec<PathBuf> = game
        .map(|g| g.logs.iter().filter_map(|t| catalog::expand(t, Some(dir.as_path()))).filter(|p| p.is_file()).collect())
        .unwrap_or_default();
    let n64 = game.filter(|g| matches!(g.files, catalog::Verifier::N64Rom { .. }));
    let current = pcinfo::driver_signature(&info);
    let ctx = diagnose::Context {
        code,
        module: module.clone(),
        seconds,
        cpu_missing: game
            .map(|g| g.cpu_features.iter().filter(|f| !info.cpu_features.contains(&f.as_str())).cloned().collect())
            .unwrap_or_default(),
        vc_runtime: info.vc_runtime,
        has_shader_cache: game.is_some_and(|g| !g.shader_cache.is_empty()),
        driver_changed: !current.is_empty() && entry.shader_driver.as_ref().is_some_and(|r| *r != current),
        n64_api: n64.and_then(|g| files::n64_graphics_api(g, &dir)),
        gpus: info.gpus.iter().filter(|g| pcinfo::is_card(g)).count(),
        mods_on: game
            .filter(|g| g.mods.is_some())
            .and_then(|g| files::n64_data_dir(g, &dir))
            .map(|d| mods::enabled_in(&d.join("mods.json")).len())
            .unwrap_or(0),
        dumps: dumps.len(),
        has_logs: !logs.is_empty(),
        driver_pages: info.gpus.iter().filter_map(|g| pcinfo::driver_page(g.vendor).map(|u| (g.vendor, u))).collect(),
    };
    let mut d = diagnose::Diagnosis {
        id: id.to_string(),
        at: event.as_ref().map(|e| e.at).unwrap_or_else(library::now),
        seconds,
        code: code.map(diagnose::code_text),
        module,
        findings: said
            .iter()
            .map(|s| diagnose::Finding { level: "bad", text: format!("O port explicou o que houve: {s}"), action: None })
            .chain(diagnose::findings(&ctx))
            .collect(),
        dumps: dumps.iter().map(|p| p.display().to_string()).collect(),
        logs: logs.iter().map(|p| p.display().to_string()).collect(),
        report: String::new(),
    };
    let tails: Vec<(String, String)> =
        logs.iter().filter_map(|p| Some((p.file_name()?.to_string_lossy().to_string(), diagnose::log_tail(p)?))).collect();
    let title = match game {
        Some(g) => format!("{} ({})", g.title, g.repo),
        None => format!("{}{}", entry.title.clone().unwrap_or_else(|| id.to_string()), entry.repo.as_ref().map(|r| format!(" ({r})")).unwrap_or_default()),
    };
    let version = entry.version.clone().unwrap_or_else(|| "não identificada".into());
    let text = diagnose::report(&title, &version, &d, &pcinfo::report(&info), &tails);
    d.report = diagnose::anonymize(&text, std::env::var("USERPROFILE").ok().as_deref(), std::env::var("USERNAME").ok().as_deref());
    diagnose::remember(d.clone());
    if !asked {
        let _ = app.emit("crash", &d);
    }
    Some(d)
}

#[tauri::command]
fn get_diagnosis(id: String) -> Option<diagnose::Diagnosis> {
    diagnose::last(&id)
}

/// "Procurar o erro": the newest error of the game in the last 7 days, and the report.
#[tauri::command]
async fn diagnose_now(app: AppHandle, id: String) -> Result<diagnose::Diagnosis, String> {
    let since = library::now().saturating_sub(7 * 86_400);
    tauri::async_runtime::spawn_blocking(move || check_crash(&app, &id, since, None, None, true))
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Jogo fora da biblioteca.".to_string())
}

#[tauri::command]
fn dismiss_diagnosis(id: String) {
    diagnose::forget(&id);
}

/// "Abrir pasta do despejo" / "Abrir pasta do log".
#[tauri::command]
fn open_crash_folder(app: AppHandle, id: String, what: String) -> Result<(), String> {
    let d = diagnose::last(&id).ok_or("Nada para abrir.")?;
    let path = match what.as_str() {
        "dumps" => diagnose::dumps_dir().ok_or("Pasta não encontrada.")?,
        _ => d.logs.first().and_then(|l| Path::new(l).parent().map(Path::to_path_buf)).ok_or("Este port não tem log conhecido.")?,
    };
    app.opener().open_path(path.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

/// "Abrir como administrador" on the game page.
#[tauri::command]
fn set_run_as_admin(app: AppHandle, id: String, on: bool) -> Result<GameView, String> {
    update_entry(&app, &id, |e| e.run_as_admin = on)
}

#[tauri::command]
fn open_saves(app: AppHandle, id: String) -> Result<(), String> {
    let game = game_or_err(&id)?;
    let dir = app.state::<AppState>().library.lock().unwrap().install_dir(&id).ok_or("Jogo fora da biblioteca.")?;
    let saves = files::save_dir(game, &dir).ok_or("O jogo ainda não criou a pasta de saves. Jogue uma vez e tente de novo.")?;
    app.opener().open_path(saves.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

/// The name and icon a shortcut to the game gets.
fn shortcut_target(app: &AppHandle, id: &str) -> Result<(String, PathBuf), String> {
    let entry = app.state::<AppState>().library.lock().unwrap().games.get(id).cloned().ok_or("Jogo fora da biblioteca.")?;
    let dir = PathBuf::from(&entry.install_dir);
    Ok(match catalog::get(id) {
        Some(game) => {
            let icon = Some(dir.join(&game.icon)).filter(|p| p.is_file()).unwrap_or_else(|| dir.join(game.program_in(&dir)));
            (game.title.to_string(), icon)
        }
        // A PC game's program carries its own icon.
        None => (
            entry.title.clone().unwrap_or_else(|| "Jogo".into()),
            pc_exe(&entry).ok_or("Jogo sem programa definido.")?,
        ),
    })
}

/// "Adicionar à Steam": a non-Steam shortcut that opens the game through Shelfport, with the
/// game's cover and banner as its artwork.
#[tauri::command]
async fn add_to_steam(app: AppHandle, id: String) -> Result<String, String> {
    // The id goes into the shortcut's launch options, so only plain ids are accepted.
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("Jogo inválido.".into());
    }
    let (title, icon) = shortcut_target(&app, &id)?;
    let (cover, banner) = {
        let state = app.state::<AppState>();
        let dir = state.library.lock().unwrap().games.get(&id).map(|e| PathBuf::from(&e.install_dir));
        let own = catalog::get(&id).and_then(|g| files::cover(g, dir.as_deref()));
        let cover = cover_file(&state, &id, own).map(|(p, _)| p);
        let banner = meta::image(&state.meta_dir, &id, "banner");
        (cover, banner)
    };
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let sc = steam::Shortcut { name: title.clone(), exe, icon, launch_options: format!("--play {id}") };
    let added = tauri::async_runtime::spawn_blocking(move || steam::add(&sc, cover.as_deref(), banner.as_deref()))
        .await
        .map_err(|e| e.to_string())??;
    let what = if added.updated { "O atalho da Steam foi atualizado" } else { "Pronto: o jogo foi adicionado à Steam" };
    let art = if added.art { ", com capa" } else { "" };
    Ok(format!("{what}{art}. Abra a Steam e procure por {title} na biblioteca."))
}

/// `location`: "desktop" or "start_menu".
#[tauri::command]
fn create_shortcut(app: AppHandle, id: String, location: String) -> Result<String, String> {
    let (title, icon) = shortcut_target(&app, &id)?;
    let folder = match location.as_str() {
        "desktop" => app.path().desktop_dir().map_err(|e| e.to_string())?,
        _ => app
            .path()
            .data_dir()
            .map_err(|e| e.to_string())?
            .join("Microsoft\\Windows\\Start Menu\\Programs\\Shelfport"),
    };
    shortcut::create(&folder, &title, &id, &icon).map(|p| p.display().to_string())
}

#[tauri::command]
fn take_pending_open(app: AppHandle) -> Option<String> {
    app.state::<AppState>().pending_open.lock().unwrap().take()
}

/// A game chosen in the tray menu.
pub fn play_from_tray(app: &AppHandle, id: &str) -> Result<(), String> {
    play(app.clone(), id.to_string(), None, None)
}

/// A message for the page's toast (from the tray or the background).
pub fn notify(app: &AppHandle, message: &str) {
    let _ = app.emit("notify", message);
}

/// "--play <id>" (from a shortcut): open that game if it is ready, else show its page.
fn handle_args(app: &AppHandle, args: &[String]) {
    let Some(i) = args.iter().position(|a| a == "--play") else { return };
    let Some(id) = args.get(i + 1) else { return };
    let Ok(v) = view_any(&app.state::<AppState>(), id) else { return };
    let ready = v.status == "ready";
    let launched = ready && play(app.clone(), id.clone(), None, None).is_ok();
    if !launched {
        // The page may not be loaded yet (Shelfport just started): it asks on load.
        *app.state::<AppState>().pending_open.lock().unwrap() = Some(id.clone());
        let _ = app.emit("open-game", id);
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.unminimize();
            let _ = w.set_focus();
        }
    }
}

#[tauri::command]
fn remove_game(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    state.library.lock().unwrap().remove(&id);
    save(&state)
}

#[tauri::command]
fn open_project(app: AppHandle, id: String) -> Result<(), String> {
    let game = game_or_err(&id)?;
    app.opener().open_url(&game.project_url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_folder(app: AppHandle, id: String) -> Result<(), String> {
    let dir = app.state::<AppState>().library.lock().unwrap().install_dir(&id).ok_or("Jogo fora da biblioteca.")?;
    app.opener().open_path(dir.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

// ---- Emuladores: consoles, emulators, BIOS and console games (emu.rs, roms.rs) ----

/// The emulator a game uses: the one the player chose for it, else its console's.
fn game_emulator(st: &emu::State, entry: &library::Entry, system: &'static emu::System, programs: &[(String, PathBuf)]) -> (&'static emu::Emulator, Option<emu::Found>) {
    if let Some(e) = entry.emulator.as_deref().filter(|e| system.emulators.contains(e)).and_then(emu::emulator) {
        return (e, emu::locate(st, e, programs));
    }
    emu::pick(st, system, programs)
}

/// An emulated game as the interface shows it: the PC game view, with its console, its
/// emulator, and "Falta o emulador" when there is none yet.
fn view_emulated(state: &AppState, id: &str, entry: &library::Entry) -> GameView {
    let mut v = view_pc(state, id, entry);
    v.kind = "emulated";
    // Games added before the name lost the disc serial ("SLUS_216.78.DBZ BT3").
    v.title = roms::strip_serial(&v.title).to_string();
    v.install_dir = Some(entry.install_dir.clone());
    v.icon = None;
    let Some(system) = entry.system.as_deref().and_then(emu::system) else { return v };
    v.family = system.name;
    v.system = Some(system.id);
    let st = state.emu.lock().unwrap().clone();
    let (e, found) = game_emulator(&st, entry, system, &[]);
    v.emulator = Some(e.name.to_string());
    if v.status == "ready" && found.is_none() {
        v.status = "needs_emulator";
    }
    v
}

fn view_entry(state: &AppState, id: &str, entry: &library::Entry) -> GameView {
    if entry.kind == library::EntryKind::Emulated {
        view_emulated(state, id, entry)
    } else {
        view_pc(state, id, entry)
    }
}

/// Emulators that need a long first start (shaders, PPU modules): said once, before the
/// first game, so a slow start is not taken for a crash.
const SLOW_FIRST_START: &[&str] = &["rpcs3", "cemu", "xenia", "shadps4", "ryujinx", "dolphin"];

fn play_emulated(app: &AppHandle, id: &str, entry: &library::Entry) -> Result<(), String> {
    let state = app.state::<AppState>();
    let st = state.emu.lock().unwrap().clone();
    let system = entry.system.as_deref().and_then(emu::system).ok_or("Console desconhecido. Escolha o console na página do jogo.")?;
    let (e, found) = game_emulator(&st, entry, system, &[]);
    let found = found.ok_or_else(|| format!("Falta o {}. Instale em Emuladores (menu Adicionar).", e.name))?;
    let root = st.root();
    if found.managed {
        emu::prepare(e, &found.exe, &root, &pad::players())?;
    }
    let need = emu::needs_status(system, &root, Some(&found));
    if need.blocks {
        return Err(need.text);
    }
    let mut game = PathBuf::from(&entry.install_dir).join(entry.exe.as_deref().unwrap_or(""));
    if !game.exists() {
        return Err(format!("O arquivo do jogo não está mais em {}. Ele foi movido ou apagado?", game.display()));
    }
    // A PS1 game on several discs opens as a list (.m3u), so DuckStation swaps the discs.
    if system.id == "ps1" {
        let discs = roms::sibling_discs(&game);
        if discs.len() > 1 {
            let list = state.m3u_dir.join(format!("{id}.m3u"));
            let text: String = discs.iter().map(|d| format!("{}\r\n", d.display())).collect();
            if std::fs::create_dir_all(&state.m3u_dir).and_then(|_| std::fs::write(&list, text)).is_ok() {
                game = list;
            }
        }
    }
    let mut args = play::split_args(&entry.launch_args);
    let ra_log = (e.id == "pcsx2").then(|| state.ra_dir.join("ao-vivo").join(format!("{id}.log")));
    if let Some(log) = &ra_log {
        let _ = std::fs::create_dir_all(log.parent().unwrap_or(Path::new(".")));
        let _ = std::fs::remove_file(log);
        args.push("-logfile".into());
        args.push(log.display().to_string());
    }
    args.extend(emu::launch_args(e.id, system.id, &game));
    play::start_emulated(app, id, &found.exe, &args)?;
    if let Some(log) = ra_log {
        spawn_ra_watch(app.clone(), id.to_string(), log);
    }
    if entry.play_count == 0 && entry.total_seconds == 0 && SLOW_FIRST_START.contains(&e.id) {
        let _ = app.emit("notify", format!("Primeira vez no {}: ele pode demorar alguns minutos preparando os gráficos. Não feche, é normal.", e.name));
    }
    Ok(())
}

#[derive(Serialize)]
struct EmuRow {
    id: &'static str,
    name: &'static str,
    /// Prepared by Shelfport (nível completo).
    full: bool,
    /// Shelfport can download it.
    can_install: bool,
    page: &'static str,
    found: Option<emu::Found>,
    latest: Option<String>,
    update: bool,
    installing: bool,
    /// Consoles it plays, by name.
    consoles: Vec<&'static str>,
    /// PCSX2: RetroAchievements switched on there, and who is logged in.
    ra: Option<emu::Pcsx2Ra>,
}

#[derive(Serialize)]
struct SystemRow {
    id: &'static str,
    name: &'static str,
    emulator: &'static str,
    /// Emulators the player may choose between: (id, name).
    choices: Vec<(&'static str, &'static str)>,
    needs: emu::NeedStatus,
    games_dir: String,
    games: usize,
}

#[derive(Serialize)]
struct EmuOverview {
    root: String,
    emulators: Vec<EmuRow>,
    systems: Vec<SystemRow>,
    folders: Vec<emu::GameFolder>,
    unknown: Vec<roms::Unknown>,
}

fn emu_save(state: &AppState, st: &emu::State) -> Result<(), String> {
    st.save(&state.emu_path)?;
    *state.emu.lock().unwrap() = st.clone();
    Ok(())
}

/// "Ligar as conquistas" on the PCSX2 card (only in the one Shelfport installed).
#[tauri::command]
fn emu_ra_enable(app: AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let st = state.emu.lock().unwrap().clone();
    let e = emu::EMULATORS.iter().find(|e| e.id == "pcsx2").ok_or("PCSX2 desconhecido.")?;
    let found = emu::locate(&st, e, &emu::installed_programs()).ok_or("O PCSX2 não está neste PC.")?;
    if !found.managed {
        return Err("Este PCSX2 é o seu: ligue as conquistas nele, em Configurações > Conquistas.".into());
    }
    emu::pcsx2_ra_enable(&found.exe)
}

/// Each emulator on this PC with its own art: the icon inside its program, read from the player's
/// copy (decisão 113). One we cannot read is left out, and the page draws ours.
#[tauri::command]
async fn emu_art(app: AppHandle) -> HashMap<&'static str, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let st = app.state::<AppState>().emu.lock().unwrap().clone();
        let programs = emu::installed_programs();
        emu::EMULATORS
            .iter()
            .filter_map(|e| {
                let png = exe_icon::png(&emu::locate(&st, e, &programs)?.exe)?;
                Some((e.id, format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(png))))
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

/// The Emuladores page: every console with its emulator, what it needs and its games.
#[tauri::command]
async fn emu_overview(app: AppHandle) -> Result<EmuOverview, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let mut st = state.emu.lock().unwrap().clone();
        let root = st.root();
        let _ = emu::make_folders(&root);
        let programs = emu::installed_programs();
        let installing = state.installing.lock().unwrap().clone();
        let mut emulators = Vec::new();
        let mut found_by_id = HashMap::new();
        for e in emu::EMULATORS {
            let found = emu::locate(&st, e, &programs);
            match &found {
                Some(f) if f.how == "detected" => {
                    st.detected.insert(e.id.to_string(), f.exe.display().to_string());
                }
                None => {
                    st.detected.remove(e.id);
                }
                _ => {}
            }
            let latest = st.latest.get(e.id).cloned();
            let update = found.as_ref().map(|f| f.managed && latest.is_some() && f.version != latest).unwrap_or(false);
            found_by_id.insert(e.id, found.clone());
            let ra = found.as_ref().filter(|_| e.id == "pcsx2").map(|f| emu::pcsx2_ra(&f.exe));
            emulators.push(EmuRow {
                id: e.id,
                name: e.name,
                full: e.full,
                can_install: !matches!(e.source, emu::Source::Manual),
                page: e.page,
                found,
                latest,
                update,
                installing: installing.contains(&format!("emu-{}", e.id)),
                consoles: emu::SYSTEMS.iter().filter(|s| s.emulators.contains(&e.id)).map(|s| s.name).collect(),
                ra,
            });
        }
        let counts: HashMap<String, usize> = {
            let lib = state.library.lock().unwrap();
            let mut c = HashMap::new();
            for e in lib.games.values().filter(|e| e.kind == library::EntryKind::Emulated) {
                *c.entry(e.system.clone().unwrap_or_default()).or_insert(0) += 1;
            }
            c
        };
        let systems = emu::SYSTEMS
            .iter()
            .map(|s| {
                let (e, _) = emu::pick(&st, s, &[]);
                let found = found_by_id.get(e.id).cloned().flatten();
                SystemRow {
                    id: s.id,
                    name: s.name,
                    emulator: e.id,
                    choices: s.emulators.iter().filter_map(|id| emu::emulator(id)).map(|e| (e.id, e.name)).collect(),
                    needs: emu::needs_status(s, &root, found.as_ref()),
                    games_dir: emu::games_dir(&root, s.id).display().to_string(),
                    games: counts.get(s.id).copied().unwrap_or(0),
                }
            })
            .collect();
        let _ = emu_save(&state, &st);
        let unknown = state.emu_unknown.lock().unwrap().clone();
        Ok(EmuOverview { root: root.display().to_string(), emulators, systems, folders: st.folders.clone(), unknown })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// "Instalar" / "Atualizar": the newest Windows build from the emulator's official page, into
/// Shelfport's Emuladores folder, in the emulator's portable mode. An update keeps the
/// player's data inside the folder (memory cards, saves, settings).
#[tauri::command]
async fn emu_install(app: AppHandle, id: String) -> Result<(), String> {
    let e = emu::emulator(&id).ok_or("Emulador desconhecido.")?;
    let key = format!("emu-{id}");
    let (target, previous) = {
        let state = app.state::<AppState>();
        if !state.installing.lock().unwrap().insert(key.clone()) {
            return Err("Esse emulador já está sendo instalado.".into());
        }
        let st = state.emu.lock().unwrap().clone();
        let previous = st.installed.get(&id).map(|i| PathBuf::from(&i.dir));
        (previous.clone().unwrap_or_else(|| emu::emulator_dir(&st.root(), &id)), previous)
    };
    let result = async {
        // Not over an emulator that is open: its files are in use.
        if previous.is_some() {
            let state = app.state::<AppState>();
            let open: Vec<String> = state.sessions.lock().unwrap().pids.keys().cloned().collect();
            let st = state.emu.lock().unwrap().clone();
            let lib = state.library.lock().unwrap();
            let busy = open.iter().filter_map(|g| lib.games.get(g)).any(|entry| {
                entry.system.as_deref().and_then(emu::system).map(|s| game_emulator(&st, entry, s, &[]).0.id == e.id).unwrap_or(false)
            });
            if busy {
                return Err(format!("Feche o {} antes de atualizar.", e.name));
            }
        }
        let release = emu::latest(e).await?;
        let keep: Vec<String> = e.keep.iter().map(|k| k.to_string()).collect();
        install::install_release(&app, &key, &release, &target, &keep).await?;
        emu::make_portable(&target, e)?;
        let exe = emu::find_exe(&target, e).ok_or_else(|| format!("O pacote do {} não tem o programa esperado. A página oficial pode ter mudado.", e.name))?;
        let rel = exe.strip_prefix(&target).map(|p| p.display().to_string()).unwrap_or_default();
        let state = app.state::<AppState>();
        let mut st = state.emu.lock().unwrap().clone();
        st.installed.insert(id.clone(), emu::Installed { version: release.tag.clone(), dir: target.display().to_string(), exe: rel });
        st.latest.insert(id.clone(), release.tag);
        st.detected.remove(&id);
        emu_save(&state, &st)
    }
    .await;
    app.state::<AppState>().installing.lock().unwrap().remove(&key);
    result
}

/// "Procurar atualizações": the newest version on each installed emulator's page.
#[tauri::command]
async fn emu_check_updates(app: AppHandle) -> Result<usize, String> {
    let ids: Vec<String> = app.state::<AppState>().emu.lock().unwrap().installed.keys().cloned().collect();
    let mut newer = 0;
    for id in ids {
        let Some(e) = emu::emulator(&id) else { continue };
        if let Ok(r) = emu::latest(e).await {
            let state = app.state::<AppState>();
            let mut st = state.emu.lock().unwrap().clone();
            if st.installed.get(&id).map(|i| i.version != r.tag).unwrap_or(false) {
                newer += 1;
            }
            st.latest.insert(id.clone(), r.tag);
            emu_save(&state, &st)?;
        }
    }
    Ok(newer)
}

/// "Já tenho": the player points at the emulator's program.
#[tauri::command]
async fn emu_locate(app: AppHandle, id: String) -> Result<bool, String> {
    let e = emu::emulator(&id).ok_or("Emulador desconhecido.")?;
    let picked = app
        .dialog()
        .file()
        .set_title(crate::i18n::t(&format!("Escolha o programa do {} (.exe)", e.name)))
        .add_filter(crate::i18n::t("Programa"), &["exe"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(exe) = picked else { return Ok(false) };
    let name = exe.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    if !emu::is_program(e, &name) {
        return Err(format!("{name} não parece ser o {}. Escolha o programa dele (por exemplo {}).", e.name, e.exes[0].trim_end_matches('*')));
    }
    let state = app.state::<AppState>();
    let mut st = state.emu.lock().unwrap().clone();
    st.own.insert(id, exe.display().to_string());
    emu_save(&state, &st)?;
    Ok(true)
}

/// Forgets an emulator the player pointed at (the program stays where it is).
#[tauri::command]
fn emu_forget(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut st = state.emu.lock().unwrap().clone();
    st.own.remove(&id);
    st.detected.remove(&id);
    emu_save(&state, &st)
}

/// Which emulator plays a console that has more than one.
#[tauri::command]
fn emu_choose(app: AppHandle, system: String, emulator: String) -> Result<(), String> {
    let s = emu::system(&system).ok_or("Console desconhecido.")?;
    if !s.emulators.contains(&emulator.as_str()) {
        return Err("Esse emulador não joga esse console.".into());
    }
    let state = app.state::<AppState>();
    let mut st = state.emu.lock().unwrap().clone();
    st.chosen.insert(system, emulator);
    emu_save(&state, &st)
}

/// The emulator one game uses (None: its console's).
#[tauri::command]
fn emu_set_game_emulator(app: AppHandle, id: String, emulator: Option<String>) -> Result<GameView, String> {
    update_entry(&app, &id, |e| e.emulator = emulator.clone().filter(|x| !x.is_empty()))
}

/// Opens one of Shelfport's emulation folders: "root", "bios", "games" (with a console) or
/// "emulator" (the emulator's own folder).
#[tauri::command]
fn emu_open(app: AppHandle, what: String, id: Option<String>) -> Result<(), String> {
    let state = app.state::<AppState>();
    let st = state.emu.lock().unwrap().clone();
    let root = st.root();
    let path = match (what.as_str(), id.as_deref()) {
        ("root", _) => root.clone(),
        ("bios", Some(s)) if emu::system(s).is_some() => emu::bios_dir(&root, s),
        ("games", Some(s)) if emu::system(s).is_some() => emu::games_dir(&root, s),
        ("emulator", Some(e)) => {
            let e = emu::emulator(e).ok_or("Emulador desconhecido.")?;
            let f = emu::locate(&st, e, &[]).ok_or_else(|| format!("O {} não está neste PC.", e.name))?;
            f.exe.parent().map(Path::to_path_buf).unwrap_or_default()
        }
        _ => return Err("Pasta desconhecida.".into()),
    };
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    app.opener().open_path(path.display().to_string(), None::<&str>).map_err(|e| e.to_string())
}

/// "Abrir o emulador": its own window, to change its settings by hand.
#[tauri::command]
fn emu_run(app: AppHandle, id: String) -> Result<(), String> {
    let e = emu::emulator(&id).ok_or("Emulador desconhecido.")?;
    let st = app.state::<AppState>().emu.lock().unwrap().clone();
    let f = emu::locate(&st, e, &[]).ok_or_else(|| format!("O {} não está neste PC.", e.name))?;
    if f.managed {
        emu::prepare(e, &f.exe, &st.root(), &pad::players())?;
    }
    std::process::Command::new(&f.exe)
        .current_dir(f.exe.parent().unwrap_or(Path::new(".")))
        .args(emu::open_args(e.id))
        .spawn()
        .map(|_| ())
        .map_err(|err| play::antivirus_error(&err).unwrap_or_else(|| format!("O Windows não abriu o {}: {err}", e.name)))
}

/// "Instalar o firmware": RPCS3 installs the PS3UPDAT.PUP the player put in BIOS\ps3.
#[tauri::command]
fn emu_install_firmware(app: AppHandle) -> Result<(), String> {
    let st = app.state::<AppState>().emu.lock().unwrap().clone();
    let e = emu::emulator("rpcs3").ok_or("RPCS3 desconhecido.")?;
    let f = emu::locate(&st, e, &[]).ok_or("Instale o RPCS3 primeiro.")?;
    let pup = emu::ps3_pup(&emu::bios_dir(&st.root(), "ps3")).ok_or("Coloque o PS3UPDAT.PUP na pasta BIOS\\ps3 primeiro.")?;
    std::process::Command::new(&f.exe)
        .current_dir(f.exe.parent().unwrap_or(Path::new(".")))
        .arg("--installfw")
        .arg(&pup)
        .spawn()
        .map(|_| ())
        .map_err(|err| format!("O Windows não abriu o RPCS3: {err}"))
}

#[derive(Serialize)]
struct EmuScan {
    added: usize,
    total: usize,
    unknown: usize,
}

fn add_found(state: &AppState, found: &[roms::Found]) -> Result<usize, String> {
    let mut added = 0;
    {
        let mut lib = state.library.lock().unwrap();
        for f in found {
            if lib.upsert_emulated(&f.id, f.system, &f.dir, &f.file, &f.title, f.serial.as_deref()) {
                added += 1;
            }
        }
    }
    save(state)?;
    Ok(added)
}

/// "Procurar jogos": every console's folder and the player's games folders.
#[tauri::command]
async fn emu_scan(app: AppHandle) -> Result<EmuScan, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let st = state.emu.lock().unwrap().clone();
        let _ = emu::make_folders(&st.root());
        let scan = roms::scan_all(&st);
        let added = add_found(&state, &scan.found)?;
        let unknown = scan.unknown.len();
        *state.emu_unknown.lock().unwrap() = scan.unknown;
        Ok(EmuScan { added, total: scan.found.len(), unknown })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// "Adicionar uma pasta de jogos": a folder the player already has (`system`: all of one
/// console; None: told apart file by file). Searched right away.
#[tauri::command]
async fn emu_add_folder(app: AppHandle, system: Option<String>) -> Result<Option<EmuScan>, String> {
    let picked = app.dialog().file().set_title(crate::i18n::t("Escolha a pasta dos seus jogos")).blocking_pick_folder().and_then(|p| p.into_path().ok());
    let Some(dir) = picked else { return Ok(None) };
    let system = system.filter(|s| emu::system(s).is_some());
    {
        let state = app.state::<AppState>();
        let mut st = state.emu.lock().unwrap().clone();
        let path = dir.display().to_string();
        st.folders.retain(|f| !f.path.eq_ignore_ascii_case(&path));
        st.folders.push(emu::GameFolder { path, system });
        emu_save(&state, &st)?;
    }
    emu_scan(app).await.map(Some)
}

#[tauri::command]
fn emu_remove_folder(app: AppHandle, path: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut st = state.emu.lock().unwrap().clone();
    st.folders.retain(|f| f.path != path);
    emu_save(&state, &st)
}

/// A file the search could not tell apart, given its console by the player.
#[tauri::command]
fn emu_assign(app: AppHandle, path: String, system: String) -> Result<(), String> {
    let s = emu::system(&system).ok_or("Console desconhecido.")?;
    let state = app.state::<AppState>();
    let known = state.emu_unknown.lock().unwrap().iter().any(|u| u.path == path && u.options.contains(&s.id));
    if !known {
        return Err("Esse arquivo não está na lista para escolher.".into());
    }
    let p = PathBuf::from(&path);
    let dir = p.parent().ok_or("Caminho inválido.")?.to_path_buf();
    let file = p.file_name().map(|n| n.to_string_lossy().to_string()).ok_or("Caminho inválido.")?;
    let title = roms::clean_title(&p.file_stem().map(|n| n.to_string_lossy().to_string()).unwrap_or_default());
    let serial = if s.id == "ps1" || s.id == "ps2" { roms::disc_serial(&p) } else { None };
    add_found(&state, &[roms::Found { id: roms::game_id(s.id, &p), system: s.id, dir, file, title, serial }])?;
    state.emu_unknown.lock().unwrap().retain(|u| u.path != path);
    Ok(())
}

/// PS1 and PS2 covers by the disc's serial, from xlenore's collections on GitHub (the address
/// PCSX2's own cover downloader is set to). No key needed; only the serial goes out.
#[tauri::command]
async fn emu_cover(app: AppHandle, id: String) -> Result<Option<GameView>, String> {
    let url = {
        let state = app.state::<AppState>();
        let Some(e) = state.library.lock().unwrap().games.get(&id).cloned() else { return Ok(None) };
        let repo = match (e.kind, e.system.as_deref()) {
            (library::EntryKind::Emulated, Some("ps2")) => "ps2-covers",
            (library::EntryKind::Emulated, Some("ps1")) => "psx-covers",
            _ => return Ok(None),
        };
        let Some(serial) = e.serial.filter(|s| s.len() == 10 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')) else { return Ok(None) };
        if covers::find(&state.covers.downloaded, &id).is_some() {
            return view_any(&state, &id).map(Some);
        }
        format!("https://raw.githubusercontent.com/xlenore/{repo}/main/covers/default/{serial}.jpg")
    };
    let resp = github::client().get(&url).send().await.map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Ok(None);
    }
    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > 10 * 1024 * 1024 {
        return Ok(None);
    }
    let state = app.state::<AppState>();
    covers::store(&state.covers.downloaded, &id, &bytes)?;
    view_any(&state, &id).map(Some)
}

#[derive(Serialize, Clone)]
struct EmuGamesEvent {
    added: usize,
    unknown: usize,
}

/// The games folders, watched: every 10 seconds a quick look at their folders' times, and a
/// search when something changed (and once at start), so a game put in a folder shows up by
/// itself.
fn spawn_games_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last: Option<u64> = None;
        loop {
            std::thread::sleep(std::time::Duration::from_secs(if last.is_none() { 4 } else { 10 }));
            let st = app.state::<AppState>().emu.lock().unwrap().clone();
            let sig = roms::folders_signature(&st);
            if last == Some(sig) {
                continue;
            }
            let first = last.is_none();
            last = Some(sig);
            let scan = roms::scan_all(&st);
            let state = app.state::<AppState>();
            let added = add_found(&state, &scan.found).unwrap_or(0);
            let unknown = scan.unknown.len();
            *state.emu_unknown.lock().unwrap() = scan.unknown;
            if added > 0 || (!first && unknown > 0) {
                let _ = app.emit("emu-games", EmuGamesEvent { added, unknown });
            }
        }
    });
}

/// "Mudar a pasta": where Emuladores, BIOS and Jogos live from now on. Emulators already
/// installed stay where they are.
#[tauri::command]
async fn emu_set_root(app: AppHandle) -> Result<Option<String>, String> {
    let picked = app.dialog().file().set_title(crate::i18n::t("Onde o Shelfport guarda emuladores, BIOS e jogos")).blocking_pick_folder().and_then(|p| p.into_path().ok());
    let Some(dir) = picked else { return Ok(None) };
    let windows = std::env::var_os("SystemRoot").map(PathBuf::from);
    if windows.as_deref().map(|w| dir.starts_with(w)).unwrap_or(false) {
        return Err("Escolha outra pasta: essa é do Windows.".into());
    }
    let root = if dir.file_name().map(|n| n.eq_ignore_ascii_case("Shelfport")).unwrap_or(false) { dir } else { dir.join("Shelfport") };
    emu::make_folders(&root)?;
    let state = app.state::<AppState>();
    let mut st = state.emu.lock().unwrap().clone();
    st.root = Some(root.display().to_string());
    emu_save(&state, &st)?;
    Ok(Some(root.display().to_string()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // The elevated copy started to open a game with its environment variables: it opens the
    // game and ends here, before the single-instance check and any window.
    let args: Vec<String> = std::env::args().collect();
    // The elevated copy that adds the account to "Performance Log Users" (Contador de FPS).
    if args.get(1).map(String::as_str) == Some(fps::GRANT_FLAG) {
        std::process::exit(fps::grant(args.get(2).map(String::as_str).unwrap_or("")));
    }
    if args.get(1).map(String::as_str) == Some(play::ELEVATED_FLAG) {
        let payload = args.get(2).map(String::as_str).unwrap_or("");
        if let Err(e) = play::run_elevated_launch(payload) {
            play::show_error(&e);
        }
        return;
    }
    tauri::Builder::default()
        // A shortcut opened while Shelfport is running goes to the open window.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            tray::show_window(app);
            handle_args(app, &args);
        }))
        // Closing the main window quits for good: the tray icon and the controller thread go with
        // it (until 0.32 it hid in the tray, and the controller kept moving the hidden page). Only
        // the main one: the achievement notice and the FPS counter close by themselves over a
        // game, and until 0.40.1 that took Shelfport down with them.
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" {
                    window.app_handle().exit(0);
                }
            }
        })
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            catalog_sync::load_startup(&dir);
            let local = app.path().app_local_data_dir()?;
            let library_path = dir.join("library.json");
            let settings_path = dir.join("settings.json");
            app.manage(AppState {
                settings: Mutex::new(covers::Settings::load(&settings_path)),
                settings_path,
                covers: covers::Dirs::new(&dir),
                games_root: local.join("games"),
                pending_root: local.join("saves-pendentes"),
                backups_root: dir.join("Backups de saves"),
                auto_root: dir.join("Backups de saves").join("automaticos"),
                community_path: dir.join("community.json"),
                meta_dir: dir.join("meta"),
                history: Mutex::new(history::History::load(&dir.join("history.json"))),
                history_path: dir.join("history.json"),
                profiles: Mutex::new(profiles::Profiles::load(&dir.join("profiles.json"))),
                profiles_path: dir.join("profiles.json"),
                profiles_dir: dir.join("profiles"),
                achievements_dir: dir.join("achievements"),
                ra_dir: dir.join("retroachievements"),
                steam_icons: dir.join("steam-conquistas"),
                mods_dir: dir.join("mods"),
                overlay_queue: Mutex::new(VecDeque::new()),
                emu: Mutex::new(emu::State::load(&dir.join("emulators.json"))),
                emu_path: dir.join("emulators.json"),
                emu_unknown: Mutex::new(Vec::new()),
                m3u_dir: dir.join("m3u"),
                library: Mutex::new(Library::load(&library_path)),
                library_path,
                latest: Mutex::new(HashMap::new()),
                sessions: Mutex::new(play::Sessions::default()),
                installing: Mutex::new(HashSet::new()),
                pending_open: Mutex::new(None),
            });
            github::set_token(&app.state::<AppState>().settings.lock().unwrap().github_token);
            play::spawn_watcher(app.handle().clone());
            pad::spawn(app.handle().clone());
            spawn_games_watcher(app.handle().clone());
            spawn_steam_watch(app.handle().clone());
            // Games installed or uninstalled in the stores since last time.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                if !handle.state::<AppState>().settings.lock().unwrap().store_import {
                    return;
                }
                if let Ok(r) = import_stores(&handle) {
                    if !r.added.is_empty() || !r.gone.is_empty() {
                        let _ = handle.emit("stores", r);
                    }
                }
            });
            // After the new name: game shortcuts and Steam entries made by Black Flag open
            // Shelfport. A flag file per part; Steam is tried again while it is open.
            let flags = dir.clone();
            std::thread::spawn(move || {
                let lnk = flags.join("nome-shelfport-atalhos");
                if !lnk.exists() && shortcut::retarget_old().is_ok() {
                    let _ = std::fs::write(&lnk, "");
                }
                let steam_flag = flags.join("nome-shelfport-steam");
                if !steam_flag.exists() && steam::retarget_old().is_ok() {
                    let _ = std::fs::write(&steam_flag, "");
                }
            });
            tray::build(app.handle())?;
            let args: Vec<String> = std::env::args().collect();
            handle_args(app.handle(), &args);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_library,
            game_cover,
            get_sessions,
            problem_report,
            game_back,
            choose_back,
            clear_back,
            community_watch,
            set_gamer_profile,
            open_gamer_profile,
            set_ui_language,
            port_support,
            pick_input,
            clear_input,
            get_sync,
            choose_sync_dir,
            clear_sync_dir,
            sync_status,
            sync_pull,
            sync_push,
            get_game,
            check_updates,
            add_existing,
            install_game,
            provide_files,
            find_rom,
            set_api_keys,
            set_github_token,
            add_to_steam,
            game_meta,
            fetch_meta_all,
            set_completion,
            set_notes,
            get_history,
            get_stats,
            get_backups,
            backup_now,
            restore_backup,
            find_emulator_saves,
            pick_emulator_save,
            bring_emulator_save,
            set_backup_locked,
            open_game_backups,
            get_backup_settings,
            set_backup_settings,
            choose_ludusavi,
            set_ludusavi_name,
            ludusavi_backup,
            get_profiles,
            create_profile,
            edit_profile,
            delete_profile,
            set_profile_options,
            switch_profile,
            set_separate_saves,
            take_overlay_notice,
            get_achievements,
            get_achievement_summary,
            get_achievement_settings,
            set_achievement_settings,
            get_pad_status,
            set_pad_alerts,
            test_pad_notice,
            test_achievement_notice,
            set_ra_account,
            get_ra,
            get_mods,
            install_mod,
            set_mod_enabled,
            uninstall_mod,
            save_mod_collection,
            apply_mod_collection,
            delete_mod_collection,
            open_mods_folder,
            play,
            stop_game,
            set_run_as_admin,
            open_saves,
            create_shortcut,
            add_pc_game,
            pc_scan_folder,
            pc_add_found,
            rename_game,
            set_tags,
            open_link,
            open_report_draft,
            emu_overview,
            emu_art,
            emu_install,
            emu_check_updates,
            emu_locate,
            emu_forget,
            emu_choose,
            emu_set_game_emulator,
            emu_open,
            emu_run,
            emu_install_firmware,
            emu_scan,
            emu_add_folder,
            emu_remove_folder,
            emu_assign,
            emu_set_root,
            emu_ra_enable,
            get_steam_achievements,
            emu_cover,
            list_versions,
            get_community,
            community_release,
            install_community,
            list_executables,
            set_executable,
            set_ignore_updates,
            skip_update,
            get_pc_info,
            pc_check,
            install_runtime,
            import_store_games,
            choose_profile_picture,
            clear_profile_picture,
            set_profile_look,
            get_game_art,
            add_game_art,
            set_game_art,
            caption_game_art,
            remove_game_art,
            set_resume_note,
            export_profile,
            import_profile,
            clear_store_exclusions,
            hydrate_game,
            get_graphics,
            set_gpu_preference,
            set_graphics_api,
            get_shader_cache,
            get_community_art,
            get_diagnosis,
            diagnose_now,
            dismiss_diagnosis,
            open_crash_folder,
            clear_shader_cache,
            undo_shader_clear,
            open_windows_security,
            fps_status,
            fps_download,
            fps_request_permission,
            set_fps_overlay,
            reset_playtime,
            uninstall_game,
            uninstall_info,
            backup_saves,
            open_backups,
            choose_cover,
            clear_cover,
            download_covers,
            get_cover_templates,
            set_cover_templates,
            set_favorite,
            set_hidden,
            set_launch_options,
            get_settings,
            set_settings,
            set_fullscreen,
            check_app_update,
            open_app_update,
            install_app_update,
            port_facts,
            saved_port_facts,
            game_captures,
            capture_album,
            capture_thumb,
            capture_picture,
            open_capture,
            take_pending_open,
            remove_game,
            open_project,
            open_folder
        ])
        .build(tauri::generate_context!())
        .expect("error while starting Shelfport")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                play::flush(app);
            }
        });
}

#[cfg(test)]
mod tests {
    #[test]
    fn update_takes_the_windows_installer() {
        let a = |name: &str, url: &str| super::AppAsset { name: name.into(), browser_download_url: url.into(), size: 0, digest: None };
        let gh = "https://github.com/recomphub-app/recomphub/releases/download/v0.50.0/";
        let assets = vec![
            a("latest.json", &format!("{gh}latest.json")),
            a("Black.Flag_0.50.0_x64-setup.exe", "https://example.com/Black.Flag_0.50.0_x64-setup.exe"),
            a("Black.Flag_0.50.0_x64-setup.exe", &format!("{gh}Black.Flag_0.50.0_x64-setup.exe")),
        ];
        assert_eq!(super::setup_asset(&assets).unwrap().browser_download_url, format!("{gh}Black.Flag_0.50.0_x64-setup.exe"));
        assert!(super::setup_asset(&assets[..2]).is_none());
        let s = super::update_script(std::path::Path::new(r"C:\T\setup.exe"), std::path::Path::new(r"C:\BF\recomphub.exe"));
        assert!(s.contains("\"C:\\T\\setup.exe\" /P /R\r\n") && s.ends_with("start \"\" \"C:\\BF\\recomphub.exe\"\r\n"));
    }

    #[test]
    fn only_game_folders_are_erased() {
        use std::path::Path;
        let home = Some(Path::new(r"C:\Users\Ana"));
        let win = Some(Path::new(r"C:\Windows"));
        let ok = |p: &str| super::safe_to_delete(Path::new(p), home, win);
        assert!(ok(r"D:\Games\SpartanPort"));
        assert!(ok(r"C:\Users\Ana\Downloads\SpartanPort"));
        assert!(!ok(r"D:\Games"), "too shallow");
        assert!(!ok(r"C:\Users\Ana\Downloads"));
        assert!(!ok(r"C:\Users\Ana\desktop\"));
        assert!(!ok(r"C:\Users\Ana"));
        assert!(!ok(r"C:\Windows\System32\x"));
        assert!(!ok(r"C:\Users\Ana\AppData\Roaming"));
    }

    #[test]
    fn help_pages_open() {
        assert!(super::help_page("https://github.com/settings/tokens/new?description=Shelfport"));
        assert!(super::help_page("https://www.nvidia.com/pt-br/drivers/"));
        assert!(super::help_page(super::pcinfo::VC_PAGE));
        assert!(!super::help_page("https://github.com/settings/tokens"));
    }

    #[test]
    fn report_draft_goes_to_shelfport_only() {
        let url = super::report_draft_url("Relato: Banjo & co #1", "Como rodou: bem?\nPlaca: GTX 1660 (driver 560.94)\n100% = ok");
        assert!(url.starts_with(&format!("https://github.com/{}/issues/new?", super::APP_REPO)));
        let parsed = reqwest::Url::parse(&url).unwrap();
        assert_eq!(parsed.host_str(), Some("github.com"));
        let q: std::collections::HashMap<String, String> = parsed.query_pairs().into_owned().collect();
        assert_eq!(q["title"], "Relato: Banjo & co #1");
        assert_eq!(q["body"], "Como rodou: bem?\nPlaca: GTX 1660 (driver 560.94)\n100% = ok");
        // A very long text is cut until the address fits, whole characters only.
        let long = super::report_draft_url("t", &"ação ".repeat(2000));
        assert!(long.len() <= super::DRAFT_URL_MAX);
        let body = reqwest::Url::parse(&long).unwrap().query_pairs().find(|(k, _)| k == "body").unwrap().1.into_owned();
        assert!(!body.is_empty() && "ação ".repeat(2000).starts_with(&body));
    }

    #[test]
    fn every_backup_outcome_is_told() {
        use super::autosave::{BackupInfo, Made};
        let info = BackupInfo { file: "a.zip".into(), created: 1, reason: "ao fechar o jogo".into(), files: 1, bytes: 1, locked: false };
        assert_eq!(super::backup_news(&Ok(Made::Created(info)), "Banjo"), ("created", "Backup dos saves de Banjo feito.".to_string()));
        assert_eq!(super::backup_news(&Ok(Made::Unchanged), "Banjo"), ("unchanged", String::new()));
        assert_eq!(super::backup_news(&Ok(Made::Empty), "Banjo"), ("empty", String::new()));
        assert_eq!(super::backup_news(&Err("disco cheio".into()), "Banjo"), ("error", "Banjo: disco cheio".to_string()));
        // The copy for the other PCs failing is told apart: the backup here is fine.
        assert_eq!(super::sync_news(&Ok(false), "Banjo"), None);
        assert_eq!(super::sync_news(&Ok(true), "Banjo").unwrap().0, "synced");
        let (kind, text) = super::sync_news(&Err("pasta fora do ar".into()), "Banjo").unwrap();
        assert_eq!(kind, "sync_error");
        assert!(text.contains("Banjo") && text.contains("pasta fora do ar"));
    }

    #[test]
    fn versions_compare_by_number() {
        assert_eq!(super::version_tuple("v0.10.2"), Some((0, 10, 2)));
        assert_eq!(super::version_tuple("1.2"), Some((1, 2, 0)));
        assert!(super::version_tuple("v0.10.0") > super::version_tuple("0.9.9"));
        assert_eq!(super::version_tuple("latest"), None);
    }
}
