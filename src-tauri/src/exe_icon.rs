//! The icon inside a Windows program, at its largest size (Windows' own helper, used for the
//! small icons in `covers.rs`, stops at 32 pixels).
//!
//! It shows each installed emulator with its own art on the Emuladores page. The picture is read
//! from the player's copy of the emulator and only shown: Shelfport ships and downloads no logos.
//! Only the few pages that matter are read, never the whole program, and every offset comes from
//! the file, so each one is checked.

use std::collections::HashMap;
use std::io::{Cursor, Read, Seek, SeekFrom};
use std::path::Path;

const RT_ICON: u32 = 3;
const RT_GROUP_ICON: u32 = 14;
const IN_FOLDER: u32 = 0x8000_0000;
/// The side of the picture handed to the page.
const SIZE: u32 = 256;
const MAX_ICON_BYTES: u32 = 8 * 1024 * 1024;

fn u16_at(b: &[u8], at: usize) -> Option<u16> {
    Some(u16::from_le_bytes(b.get(at..at.checked_add(2)?)?.try_into().ok()?))
}

fn u32_at(b: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(b.get(at..at.checked_add(4)?)?.try_into().ok()?))
}

struct Pe<R> {
    file: R,
    /// Sections: address in memory, size in memory, size in the file, place in the file.
    sections: Vec<(u32, u32, u32, u32)>,
    /// Where the resources start in the file.
    resources: u64,
}

impl<R: Read + Seek> Pe<R> {
    fn open(mut file: R) -> Option<Self> {
        let dos = read(&mut file, 0, 64)?;
        if &dos[..2] != b"MZ" {
            return None;
        }
        let pe = u32_at(&dos, 60)? as u64;
        let head = read(&mut file, pe, 24)?;
        if &head[..4] != b"PE\0\0" {
            return None;
        }
        let count = u16_at(&head, 6)?.min(96) as usize;
        let optional = u16_at(&head, 20)? as usize;
        let table = read(&mut file, pe + 24, optional + count * 40)?;
        // The data directories come after 112 bytes in a 64-bit program, 96 in a 32-bit one.
        let dirs = if u16_at(&table, 0)? == 0x20b { 112 } else { 96 };
        if dirs + 24 > optional {
            return None;
        }
        let rva = u32_at(&table, dirs + 16)?;
        let mut sections = Vec::new();
        for i in 0..count {
            let s = optional + i * 40;
            sections.push((u32_at(&table, s + 12)?, u32_at(&table, s + 8)?, u32_at(&table, s + 16)?, u32_at(&table, s + 20)?));
        }
        let mut me = Pe { file, sections, resources: 0 };
        me.resources = me.place(rva).filter(|_| rva != 0)?;
        Some(me)
    }

    /// A memory address as a place in the file.
    fn place(&self, rva: u32) -> Option<u64> {
        self.sections
            .iter()
            .find(|(va, vs, rs, _)| rva >= *va && rva - va < (*vs).max(*rs))
            .map(|(va, _, _, raw)| *raw as u64 + (rva - va) as u64)
    }

    /// The entries of a resource folder: (id or name, offset).
    fn folder(&mut self, offset: u32) -> Option<Vec<(u32, u32)>> {
        let at = self.resources + offset as u64;
        let head = read(&mut self.file, at, 16)?;
        let n = u16_at(&head, 12)? as usize + u16_at(&head, 14)? as usize;
        let body = read(&mut self.file, at + 16, n.min(4096) * 8)?;
        body.chunks_exact(8).map(|e| Some((u32_at(e, 0)?, u32_at(e, 4)?))).collect()
    }

    /// The first file below an entry (name, then language).
    fn data(&mut self, mut offset: u32) -> Option<Vec<u8>> {
        for _ in 0..3 {
            if offset & IN_FOLDER == 0 {
                break;
            }
            offset = self.folder(offset & !IN_FOLDER)?.first()?.1;
        }
        if offset & IN_FOLDER != 0 {
            return None;
        }
        let entry = read(&mut self.file, self.resources + offset as u64, 16)?;
        let (rva, size) = (u32_at(&entry, 0)?, u32_at(&entry, 4)?);
        if size > MAX_ICON_BYTES {
            return None;
        }
        let at = self.place(rva)?;
        read(&mut self.file, at, size as usize)
    }
}

fn read<R: Read + Seek>(file: &mut R, at: u64, len: usize) -> Option<Vec<u8>> {
    file.seek(SeekFrom::Start(at)).ok()?;
    let mut b = vec![0; len];
    file.read_exact(&mut b).ok()?;
    Some(b)
}

/// The largest picture of the program's first icon, the one Windows shows.
fn largest<R: Read + Seek>(file: R) -> Option<image::RgbaImage> {
    let mut pe = Pe::open(file)?;
    let top = pe.folder(0)?;
    let kind = |id: u32| top.iter().find(|(k, o)| *k == id && o & IN_FOLDER != 0).map(|(_, o)| o & !IN_FOLDER);
    let (icons, groups) = (kind(RT_ICON)?, kind(RT_GROUP_ICON)?);
    let icons: HashMap<u32, u32> = pe.folder(icons)?.into_iter().collect();
    let first = pe.folder(groups)?.first()?.1;
    let group = pe.data(first)?;
    // Each picture: width (0 is 256 or more), height, ..., bits (6), bytes (8), id (12).
    let mut sizes: Vec<(u32, u16, u32)> = Vec::new();
    for i in 0..u16_at(&group, 4)? as usize {
        let e = group.get(6 + i * 14..6 + (i + 1) * 14)?;
        sizes.push((if e[0] == 0 { 256 } else { e[0] as u32 }, u16_at(e, 6)?, u16_at(e, 12)? as u32));
    }
    sizes.sort_by(|a, b| b.cmp(a));
    sizes.into_iter().find_map(|(_, _, id)| decode(&pe.data(*icons.get(&id)?)?))
}

/// A PNG, or the bitmap of older icons: 32 bits, upside down, with a mask after it.
fn decode(b: &[u8]) -> Option<image::RgbaImage> {
    if b.starts_with(b"\x89PNG") {
        let mut reader = image::ImageReader::with_format(Cursor::new(b), image::ImageFormat::Png);
        let mut limits = image::Limits::default();
        limits.max_image_width = Some(2048);
        limits.max_image_height = Some(2048);
        reader.limits(limits);
        return Some(reader.decode().ok()?.to_rgba8());
    }
    let head = u32_at(b, 0)? as usize;
    let (w, h) = (u32_at(b, 4)?, u32_at(b, 8)? / 2);
    if head < 40 || u16_at(b, 14)? != 32 || u32_at(b, 16)? != 0 || !(1..=1024).contains(&w) || !(1..=1024).contains(&h) {
        return None;
    }
    let px = b.get(head..head.checked_add((w * h * 4) as usize)?)?;
    let opaque = px.chunks_exact(4).all(|p| p[3] == 0);
    Some(image::RgbaImage::from_fn(w, h, |x, y| {
        let at = (((h - 1 - y) * w + x) * 4) as usize;
        image::Rgba([px[at + 2], px[at + 1], px[at], if opaque { 255 } else { px[at + 3] }])
    }))
}

/// The icon of `exe` as a PNG of at most 256 pixels; None when it has none we can read.
pub fn png(exe: &Path) -> Option<Vec<u8>> {
    let img = largest(std::io::BufReader::new(std::fs::File::open(exe).ok()?))?;
    let img = image::DynamicImage::ImageRgba8(img);
    let img = if img.width() > SIZE || img.height() > SIZE { img.resize(SIZE, SIZE, image::imageops::FilterType::Lanczos3) } else { img };
    let mut out = Cursor::new(Vec::new());
    img.write_to(&mut out, image::ImageFormat::Png).ok()?;
    Some(out.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn put(b: &mut [u8], at: usize, v: &[u8]) {
        b[at..at + v.len()].copy_from_slice(v);
    }

    /// A 32-bit icon bitmap, all of one colour but for a red pixel at the top left.
    fn bitmap(side: u32, bgra: [u8; 4]) -> Vec<u8> {
        let mut b = Vec::new();
        for v in [40, side, side * 2] {
            b.extend(u32::to_le_bytes(v));
        }
        b.extend([1, 0, 32, 0]);
        b.extend([0; 24]);
        for y in 0..side {
            for x in 0..side {
                b.extend(if y == side - 1 && x == 0 { [0, 0, 255, bgra[3]] } else { bgra });
            }
        }
        b
    }

    /// A program with nothing but two icons, 16 and 32 pixels wide.
    fn program() -> Vec<u8> {
        const RES: usize = 0x400;
        const RVA: u32 = 0x1000;
        let icons = [bitmap(16, [1, 2, 3, 255]), bitmap(32, [200, 100, 50, 128])];
        let mut group = vec![0, 0, 1, 0, 2, 0];
        for (i, side) in [16u8, 32].iter().enumerate() {
            group.extend([*side, *side, 0, 0, 1, 0, 32, 0]);
            group.extend(u32::to_le_bytes(icons[i].len() as u32));
            group.extend([i as u8 + 1, 0]);
        }
        let mut r = vec![0u8; 0x200];
        let dir = |r: &mut Vec<u8>, at: usize, entries: &[(u32, u32)]| {
            put(r, at + 14, &(entries.len() as u16).to_le_bytes());
            for (i, (id, o)) in entries.iter().enumerate() {
                put(r, at + 16 + i * 8, &id.to_le_bytes());
                put(r, at + 20 + i * 8, &o.to_le_bytes());
            }
        };
        dir(&mut r, 0, &[(3, IN_FOLDER | 0x30), (14, IN_FOLDER | 0x60)]);
        dir(&mut r, 0x30, &[(1, IN_FOLDER | 0x80), (2, IN_FOLDER | 0xa0)]);
        dir(&mut r, 0x60, &[(101, IN_FOLDER | 0xc0)]);
        for (i, (at, data)) in [(0x80, &icons[0]), (0xa0, &icons[1]), (0xc0, &group)].into_iter().enumerate() {
            let entry = 0x100 + i * 16;
            dir(&mut r, at, &[(1033, entry as u32)]);
            let here = r.len() as u32;
            put(&mut r, entry, &(RVA + here).to_le_bytes());
            put(&mut r, entry + 4, &(data.len() as u32).to_le_bytes());
            r.extend(data);
        }
        let mut f = vec![0u8; RES];
        put(&mut f, 0, b"MZ");
        put(&mut f, 60, &0x80u32.to_le_bytes());
        put(&mut f, 0x80, b"PE\0\0");
        put(&mut f, 0x86, &1u16.to_le_bytes());
        put(&mut f, 0x94, &240u16.to_le_bytes());
        put(&mut f, 0x98, &0x20bu16.to_le_bytes());
        put(&mut f, 0x98 + 128, &RVA.to_le_bytes());
        let s = 0x98 + 240;
        put(&mut f, s + 8, &(r.len() as u32).to_le_bytes());
        put(&mut f, s + 12, &RVA.to_le_bytes());
        put(&mut f, s + 16, &(r.len() as u32).to_le_bytes());
        put(&mut f, s + 20, &(RES as u32).to_le_bytes());
        f.extend(r);
        f
    }

    #[test]
    fn takes_the_largest_picture_the_right_way_up() {
        let img = largest(Cursor::new(program())).unwrap();
        assert_eq!(img.dimensions(), (32, 32));
        assert_eq!(img.get_pixel(0, 0).0, [255, 0, 0, 128], "o pixel de cima fica em cima");
        assert_eq!(img.get_pixel(5, 5).0, [50, 100, 200, 128], "BGR vira RGB");
    }

    #[test]
    fn a_bitmap_without_transparency_is_opaque() {
        assert_eq!(decode(&bitmap(8, [10, 20, 30, 0])).unwrap().get_pixel(4, 4).0, [30, 20, 10, 255]);
    }

    #[test]
    fn a_big_png_is_read_and_made_smaller() {
        let mut png_bytes = Cursor::new(Vec::new());
        let big = image::RgbaImage::from_pixel(1024, 1024, image::Rgba([9, 8, 7, 255]));
        big.write_to(&mut png_bytes, image::ImageFormat::Png).unwrap();
        assert_eq!(decode(png_bytes.get_ref()).unwrap().dimensions(), (1024, 1024));
    }

    #[test]
    fn a_broken_program_gives_nothing() {
        let good = program();
        assert!(largest(Cursor::new(b"not a program".to_vec())).is_none());
        for cut in [10, 70, 0x100, 0x400, 0x480, 0x520, good.len() - 5000] {
            assert!(largest(Cursor::new(good[..cut].to_vec())).is_none(), "cortado em {cut}");
        }
        // Any byte of the headers and of the folders changed: never a panic.
        for at in (0..0x600).step_by(3) {
            let mut bad = good.clone();
            bad[at] = 0xff;
            let _ = largest(Cursor::new(bad));
        }
    }

    /// Git for Windows is on the machine that runs the tests.
    #[test]
    fn reads_a_real_program() {
        let exe = Path::new("C:\\Program Files\\Git\\git-bash.exe");
        if exe.is_file() {
            let img = image::load_from_memory(&png(exe).unwrap()).unwrap();
            assert!(img.width() >= 48 && img.width() <= SIZE, "{} px", img.width());
        }
    }
}
