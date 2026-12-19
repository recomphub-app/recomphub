//! "Traga seu progresso": the save the player made in an N64 emulator goes on in the port.
//!
//! The emulator's save is only read. Emulators keep the same cartridge memory in different
//! byte orders, and the ports keep it as the console does:
//! - EEPROM (Banjo-Kazooie) is in the console's order everywhere;
//! - SRAM and flash are swapped every 4 bytes by Mupen64Plus (RMG) and Project64, and are in
//!   the console's order in ares;
//! - RetroArch's .srm holds EEPROM, four Controller Paks, SRAM and flash one after the other
//!   (mupen64plus-libretro-nx, `save_memory_data`).
//!
//! An order is accepted only when the save reader of achievements.rs recognises the result, so
//! what is written to the port is always something Shelfport could read.

use crate::achievements;
use serde::Serialize;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

/// The biggest save here is RetroArch's .srm (290 KB); anything past this is something else.
const MAX_FILE: u64 = 1024 * 1024;
const SRM_SIZE: usize = 0x800 + 4 * 0x8000 + 0x8000 + 0x20000;

struct Kind {
    reader: &'static str,
    /// Extensions the emulators give this memory (besides RetroArch's .srm).
    exts: &'static [&'static str],
    /// Bytes of the cartridge's own memory.
    size: usize,
    /// Where it is inside RetroArch's .srm.
    srm_at: usize,
    /// Size of the port's file. Banjo: Recompiled keeps notes and settings of its own after the
    /// cartridge's 512 bytes; they must be zero, and Mupen64Plus fills that part with 0xFF.
    port_size: usize,
    /// Byte orders to try, as the XOR applied to each position.
    orders: &'static [usize],
    /// What tells which save is further along, most important first.
    rank: &'static [&'static str],
    /// The save has no name inside that tells the game: its file name must.
    by_name: bool,
}

const KINDS: &[Kind] = &[
    Kind { reader: "bk_eeprom", exts: &["eep", "eeprom"], size: 0x200, srm_at: 0, port_size: 0x800, orders: &[0], rank: &["jiggies", "notes"], by_name: true },
    Kind { reader: "mm_flash", exts: &["fla", "flash"], size: 0x20000, srm_at: 0x28800, port_size: 0x20000, orders: &[0, 3, 1], rank: &["remains", "masks", "hearts", "songs"], by_name: false },
    Kind { reader: "hm64_sram", exts: &["sra", "ram"], size: 0x8000, srm_at: 0x20800, port_size: 0x20000, orders: &[0, 3, 1], rank: &["year", "gold"], by_name: false },
];

fn kind(reader: &str) -> Option<&'static Kind> {
    KINDS.iter().find(|k| k.reader == reader)
}

pub type Stats = BTreeMap<String, u64>;

/// A save as the port would keep it, and what it says.
pub struct Converted {
    pub data: Vec<u8>,
    pub stats: Stats,
}

fn reordered(bytes: &[u8], xor: usize) -> Vec<u8> {
    let mut out = bytes.to_vec();
    if xor != 0 {
        for (to, from) in out.chunks_exact_mut(4).zip(bytes.chunks_exact(4)) {
            for (i, b) in from.iter().enumerate() {
                to[i ^ xor] = *b;
            }
        }
    }
    out
}

/// The save in the port's format; None when the reader does not recognise it in any order.
pub fn convert(reader: &str, bytes: &[u8]) -> Option<Converted> {
    let k = kind(reader)?;
    let cart = if bytes.len() == SRM_SIZE { &bytes[k.srm_at..k.srm_at + k.size] } else { bytes.get(..k.size)? };
    k.orders.iter().find_map(|&xor| {
        let mut data = reordered(cart, xor);
        let stats = achievements::read_bytes(reader, &data);
        if stats.is_empty() {
            return None;
        }
        data.resize(k.port_size, 0);
        Some(Converted { data, stats })
    })
}

/// Reads and converts a file, never changing it.
pub fn read(reader: &str, path: &Path) -> Result<Converted, String> {
    let size = std::fs::metadata(path).map_err(|e| format!("Não consegui ler o arquivo: {e}"))?.len();
    if size > MAX_FILE {
        return Err("Este arquivo é grande demais para ser um save de N64. Save state não serve: precisa ser o save do próprio jogo.".into());
    }
    let bytes = std::fs::read(path).map_err(|e| format!("Não consegui ler o arquivo: {e}"))?;
    if bytes.starts_with(b"#RZIP") {
        return Err("O RetroArch guardou este save compactado. Desligue a compressão de saves nele, salve de novo no jogo e tente outra vez.".into());
    }
    convert(reader, &bytes).ok_or_else(|| "Não reconheci um save deste jogo neste arquivo. Save state não serve: precisa ser o save do próprio jogo.".into())
}

/// Whether `a` is further along than `b`.
pub fn ahead(reader: &str, a: &Stats, b: &Stats) -> bool {
    let Some(k) = kind(reader) else { return false };
    let rank = |s: &Stats| k.rank.iter().map(|r| s.get(*r).copied().unwrap_or(0)).collect::<Vec<_>>();
    b.is_empty() || rank(a) > rank(b)
}

/// The file name says the game is not the American version, the one the ports use.
fn other_region(path: &Path) -> bool {
    let name = path.file_stem().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
    ["(e)", "(europe", "(j)", "(japan", "(g)", "(germany", "(f)", "(france", "(a)", "(australia"].iter().any(|r| name.contains(r))
}

/// Where an emulator leaves its saves.
pub enum Place {
    /// A folder with the saves of every game, loose or one folder down (Project64 keeps one
    /// folder for each game, RetroArch one for each core).
    Folder(PathBuf),
    /// A game file: the save is beside it, with the same name.
    Beside(PathBuf),
}

#[derive(Serialize, Clone, Debug)]
pub struct Found {
    pub path: String,
    pub file: String,
    /// The emulator's name.
    pub emulator: String,
    pub modified: u64,
    pub stats: Stats,
    /// Further along than the port's save.
    pub ahead: bool,
    /// The port already has exactly this save.
    pub same: bool,
    pub other_region: bool,
}

/// Describes one save file against the port's.
pub fn describe(reader: &str, path: &Path, emulator: &str, port: Option<&[u8]>) -> Result<Found, String> {
    let c = read(reader, path)?;
    let here = port.map(|p| achievements::read_bytes(reader, p)).unwrap_or_default();
    let cart = kind(reader).map(|k| k.size).unwrap_or(0);
    Ok(Found {
        path: path.display().to_string(),
        file: path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(),
        emulator: emulator.to_string(),
        modified: modified(path),
        ahead: ahead(reader, &c.stats, &here),
        // Only the cartridge's part: the port keeps things of its own after it.
        same: port.and_then(|p| p.get(..cart)) == Some(&c.data[..cart]),
        other_region: other_region(path),
        stats: c.stats,
    })
}

fn files_of(dir: &Path) -> Vec<PathBuf> {
    std::fs::read_dir(dir).map(|l| l.flatten().map(|e| e.path()).collect()).unwrap_or_default()
}

/// The folder for saves the player chose in ares (settings.bml, "Saves" under "Paths").
pub fn ares_saves(settings: &str) -> Option<PathBuf> {
    let mut in_paths = false;
    for line in settings.lines() {
        if !line.starts_with(' ') {
            in_paths = line.trim() == "Paths";
        } else if in_paths {
            if let Some(v) = line.trim().strip_prefix("Saves:") {
                return Some(v.trim()).filter(|v| !v.is_empty()).map(PathBuf::from);
            }
        }
    }
    None
}

pub fn modified(path: &Path) -> u64 {
    std::fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// The game's saves in those places, the one furthest along first. `hint` is a word of the
/// game's name.
pub fn find(reader: &str, hint: &str, places: &[(String, Place)], port: Option<&[u8]>) -> Vec<Found> {
    let Some(k) = kind(reader) else { return vec![] };
    let fits = |p: &Path| {
        let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
        let name = p.file_stem().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
        (k.exts.contains(&ext.as_str()) || ext == "srm") && (!k.by_name || (name.contains(&hint.to_lowercase()) && !name.contains("tooie")))
    };
    let mut paths: Vec<(String, PathBuf)> = Vec::new();
    for (emulator, place) in places {
        match place {
            Place::Folder(dir) => {
                let mut inside = files_of(dir);
                let below: Vec<PathBuf> = inside.iter().filter(|p| p.is_dir()).flat_map(|d| files_of(d)).collect();
                inside.extend(below);
                paths.extend(inside.into_iter().filter(|p| fits(p) && p.is_file()).map(|p| (emulator.clone(), p)));
            }
            Place::Beside(rom) => {
                for ext in k.exts.iter().chain(["srm"].iter()) {
                    let p = rom.with_extension(ext);
                    if p.is_file() && fits(&p) {
                        paths.push((emulator.clone(), p));
                    }
                }
            }
        }
    }
    paths.sort_by(|a, b| a.1.cmp(&b.1));
    paths.dedup_by(|a, b| a.1 == b.1);
    let mut found: Vec<Found> = paths.iter().filter_map(|(e, p)| describe(reader, p, e, port).ok()).collect();
    let rank = |f: &Found| k.rank.iter().map(|r| f.stats.get(*r).copied().unwrap_or(0)).collect::<Vec<_>>();
    found.sort_by(|a, b| rank(b).cmp(&rank(a)).then(b.modified.cmp(&a.modified)));
    found
}

/// Puts the converted save in the port's place, whole or not at all.
pub fn write(target: &Path, data: &[u8]) -> Result<(), String> {
    let mut name = target.file_name().map(|n| n.to_os_string()).ok_or("Pasta de saves inválida.")?;
    name.push(".recomphub-tmp");
    let tmp = target.with_file_name(name);
    std::fs::write(&tmp, data).and_then(|_| std::fs::rename(&tmp, target)).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Não consegui gravar o save do port: {e}")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("recomphub-carry-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    /// `n` jiggies in the first file of a 4 Kbit EEPROM.
    fn banjo(n: usize) -> Vec<u8> {
        let mut b = vec![0u8; 0x200];
        b[0] = 0x11;
        b[1] = 1;
        for i in 0..n {
            b[2 + i / 8] |= 1 << (i % 8);
        }
        b
    }

    fn majora(masks: usize) -> Vec<u8> {
        let mut b = vec![0u8; 0x20000];
        b[0x24..0x2A].copy_from_slice(b"ZELDA3");
        b[0x34..0x36].copy_from_slice(&0x30u16.to_be_bytes());
        b[0x70..0xA0].fill(0xFF);
        for i in 0..masks {
            b[0x70 + 24 + i] = 0x36 + i as u8;
        }
        b
    }

    fn harvest() -> Vec<u8> {
        let mut b = vec![0u8; 0x8000];
        b[..16].copy_from_slice(b"PACKINSOFT FARM2");
        b[0x10] = 2;
        b[0x20..0x24].copy_from_slice(&5000u32.to_be_bytes());
        b
    }

    #[test]
    fn banjo_loses_the_filler_after_the_cartridge() {
        // Mupen64Plus: 2 KB, the game's 512 bytes and 0xFF after them.
        let mut eep = banjo(45);
        eep.resize(0x800, 0xFF);
        let c = convert("bk_eeprom", &eep).unwrap();
        assert_eq!(c.stats["jiggies"], 45);
        assert_eq!(c.data.len(), 0x800);
        assert_eq!(&c.data[..0x200], &banjo(45)[..]);
        assert!(c.data[0x200..].iter().all(|b| *b == 0), "o port guarda dados próprios ali");
    }

    #[test]
    fn every_byte_order_ends_up_as_the_console_keeps_it() {
        for xor in [0, 3, 1] {
            let c = convert("mm_flash", &reordered(&majora(5), xor)).unwrap();
            assert_eq!(c.data, majora(5), "ordem {xor}");
            assert_eq!(c.stats["masks"], 5);
            let c = convert("hm64_sram", &reordered(&harvest(), xor)).unwrap();
            assert_eq!(&c.data[..0x8000], &harvest()[..]);
            assert_eq!(c.stats["gold"], 5000);
        }
    }

    #[test]
    fn retroarch_keeps_every_memory_in_one_file() {
        let mut srm = vec![0u8; SRM_SIZE];
        srm[..0x200].copy_from_slice(&banjo(10));
        srm[0x20800..0x28800].copy_from_slice(&reordered(&harvest(), 3));
        srm[0x28800..].copy_from_slice(&reordered(&majora(7), 3));
        assert_eq!(convert("bk_eeprom", &srm).unwrap().stats["jiggies"], 10);
        assert_eq!(convert("hm64_sram", &srm).unwrap().stats["year"], 2);
        assert_eq!(convert("mm_flash", &srm).unwrap().data, majora(7));
    }

    #[test]
    fn ares_says_where_it_saves() {
        assert_eq!(ares_saves("Video\n  Driver: x\nPaths\n  Home: C:/a/\n  Saves: D:/Meus saves/\n"), Some(PathBuf::from("D:/Meus saves/")));
        assert_eq!(ares_saves("Paths\n  Home\n  Saves\nOutro\n  Saves: C:/x/\n"), None);
        assert_eq!(ares_saves("Paths\n  Saves: \n"), None);
    }

    #[test]
    fn other_files_are_refused() {
        assert!(convert("mm_flash", &vec![0u8; 0x20000]).is_none());
        assert!(convert("mm_flash", &[1, 2, 3]).is_none());
        assert!(convert("bk_eeprom", &vec![0xFFu8; 0x800]).is_none());
        assert!(convert("desconhecido", &banjo(3)).is_none());
        let dir = temp("recusa");
        std::fs::write(dir.join("a.srm"), b"#RZIPv1#....").unwrap();
        assert!(read("mm_flash", &dir.join("a.srm")).err().unwrap().contains("compactado"));
        std::fs::write(dir.join("estado.st0"), vec![0u8; 2 * 1024 * 1024]).unwrap();
        assert!(read("mm_flash", &dir.join("estado.st0")).err().unwrap().contains("Save state"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn finds_the_best_save_and_leaves_it_alone() {
        let dir = temp("acha");
        let (saves, roms) = (dir.join("Save/Game"), dir.join("roms"));
        std::fs::create_dir_all(&saves).unwrap();
        std::fs::create_dir_all(&roms).unwrap();
        std::fs::create_dir_all(saves.join("BANJO KAZOOIE-1")).unwrap();
        std::fs::write(saves.join("BANJO KAZOOIE-1/Banjo-Kazooie (U).eep"), banjo(12)).unwrap();
        std::fs::write(saves.join("Banjo-Tooie (U) [!]-40E98FAA.eep"), banjo(90)).unwrap();
        std::fs::write(saves.join("Paper Mario (U) [!]-A722F8161.eep"), banjo(80)).unwrap();
        std::fs::write(roms.join("Banjo-Kazooie (Europe).eeprom"), banjo(45)).unwrap();
        let places = [
            ("RMG".to_string(), Place::Folder(saves.clone())),
            ("ares".to_string(), Place::Beside(roms.join("Banjo-Kazooie (Europe).z64"))),
            ("ares".to_string(), Place::Folder(dir.join("nao-existe"))),
        ];
        let mut port = banjo(12);
        port.resize(0x800, 7); // the port's own data after the cartridge's part
        let f = find("bk_eeprom", "banjo", &places, Some(&port));
        assert_eq!(f.iter().map(|x| (x.emulator.as_str(), x.stats["jiggies"])).collect::<Vec<_>>(), vec![("ares", 45), ("RMG", 12)]);
        assert!(f[0].ahead && !f[0].same && f[0].other_region);
        assert!(!f[1].ahead && f[1].same && !f[1].other_region);
        assert!(find("bk_eeprom", "banjo", &places, None).iter().all(|x| x.ahead && !x.same), "sem save no port, tudo está à frente");

        let target = dir.join("bk.n64.us.1.0.bin");
        std::fs::write(&target, b"velho").unwrap();
        write(&target, &read("bk_eeprom", Path::new(&f[0].path)).unwrap().data).unwrap();
        assert_eq!(achievements::read_save("bk_eeprom", &target)["jiggies"], 45);
        assert_eq!(std::fs::read(roms.join("Banjo-Kazooie (Europe).eeprom")).unwrap(), banjo(45), "o save do emulador não muda");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
