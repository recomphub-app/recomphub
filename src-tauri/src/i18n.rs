//! The language chosen in the interface, for the few texts Rust shows by itself: file dialogs
//! and the tray menu. Everything else reaches the page and is translated there. Same dictionary
//! as the page (ui/i18n-en.js): Portuguese text -> English, "{}" for a part that changes.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

static ENGLISH: AtomicBool = AtomicBool::new(false);
const SOURCE: &str = include_str!("../../ui/i18n-en.js");
const MARK: &str = "window.SHELFPORT_EN = ";

struct Dict {
    exact: HashMap<String, String>,
    /// (the Portuguese split at "{}", English), longest fixed text first.
    patterns: Vec<(Vec<String>, String)>,
}

fn dict() -> &'static Dict {
    static D: OnceLock<Dict> = OnceLock::new();
    D.get_or_init(|| {
        let map: HashMap<String, String> = SOURCE
            .find(MARK)
            .and_then(|i| {
                let body = SOURCE[i + MARK.len()..].trim_end().trim_end_matches(';');
                serde_json::from_str(body).ok()
            })
            .unwrap_or_default();
        let mut exact = HashMap::new();
        let mut patterns = Vec::new();
        for (pt, en) in map {
            if pt.contains("{}") {
                patterns.push((pt.split("{}").map(str::to_string).collect::<Vec<_>>(), en));
            } else {
                exact.insert(pt, en);
            }
        }
        patterns.sort_by_key(|(parts, _)| std::cmp::Reverse(parts.iter().map(String::len).sum::<usize>()));
        Dict { exact, patterns }
    })
}

pub fn set_english(on: bool) {
    ENGLISH.store(on, Ordering::Relaxed);
}

/// The parts of `text` that fill the "{}" of a pattern, or None when it does not fit.
fn fit(parts: &[String], text: &str) -> Option<Vec<String>> {
    let (first, rest) = parts.split_first()?;
    let mut left = text.strip_prefix(first.as_str())?;
    let mut caps = Vec::new();
    for (i, p) in rest.iter().enumerate() {
        if i == rest.len() - 1 {
            let cap = left.strip_suffix(p.as_str())?;
            caps.push(cap.to_string());
            left = "";
        } else {
            let at = left.find(p.as_str()).filter(|_| !p.is_empty())?;
            caps.push(left[..at].to_string());
            left = &left[at + p.len()..];
        }
    }
    left.is_empty().then_some(caps)
}

fn fill(en: &str, caps: &[String]) -> String {
    let mut out = String::new();
    let mut next = 0;
    let mut rest = en;
    while let Some(open) = rest.find('{') {
        out.push_str(&rest[..open]);
        let Some(close) = rest[open..].find('}').map(|c| open + c) else { break };
        let inner = &rest[open + 1..close];
        let (num, plural) = match inner.strip_suffix(":s") {
            Some(n) => (n, true),
            None => (inner, false),
        };
        let idx = if num.is_empty() {
            next += 1;
            Some(next - 1)
        } else {
            num.parse::<usize>().ok().map(|n| n.saturating_sub(1))
        };
        match idx.and_then(|i| caps.get(i)) {
            Some(v) if plural => {
                if v.trim() != "1" {
                    out.push('s');
                }
            }
            Some(v) => out.push_str(v),
            None if idx.is_none() => out.push_str(&rest[open..=close]),
            None => {}
        }
        rest = &rest[close + 1..];
    }
    out.push_str(rest);
    out
}

fn english_of(text: &str) -> String {
    let d = dict();
    if let Some(en) = d.exact.get(text) {
        return en.clone();
    }
    for (parts, en) in &d.patterns {
        if let Some(caps) = fit(parts, text) {
            let caps: Vec<String> = caps.iter().map(|c| d.exact.get(c).cloned().unwrap_or_else(|| c.clone())).collect();
            return fill(en, &caps);
        }
    }
    text.to_string()
}

/// `text` in the interface's language.
pub fn t(text: &str) -> String {
    if ENGLISH.load(Ordering::Relaxed) {
        english_of(text)
    } else {
        text.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_dictionary_is_read_here_too() {
        assert!(dict().exact.len() > 1000, "{}", dict().exact.len());
        assert_eq!(english_of("Sair"), "Exit");
        assert_eq!(english_of("Escolha a imagem da capa"), "Choose the cover image");
        assert_eq!(english_of("Jogar Banjo-Kazooie"), "Play Banjo-Kazooie");
        assert_eq!(english_of("Escolha o programa do PCSX2 (.exe)"), "Choose the PCSX2 program (.exe)");
        assert_eq!(english_of("texto que não existe"), "texto que não existe");
    }

    #[test]
    fn numbered_parts_and_plurals() {
        let caps = vec!["3".to_string(), "s".to_string()];
        assert_eq!(fill("{1} game{1:s}", &caps), "3 games");
        assert_eq!(fill("{1} game{1:s}", &["1".to_string()]), "1 game");
        assert_eq!(fill("{} of {}", &["a".to_string(), "b".to_string()]), "a of b");
    }

    #[test]
    fn portuguese_stays_portuguese() {
        set_english(false);
        assert_eq!(t("Sair"), "Sair");
    }
}
