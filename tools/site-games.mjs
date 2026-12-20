// Builds the site's game pages: ports.html (Descobrir: the verified ports on a stage, what is hot,
// what just came, the consoles), todos.html (every game, with search and filters), novidades.html
// (new versions of the verified ports and new Comunidade ports, by week) and one page per game
// (port-<id>.html for the ports Shelfport verifies, jogo-<slug>.html for the community ones). Run
// when the site is published and once a day:
//
//   node tools/site-games.mjs site       (GITHUB_TOKEN raises GitHub's limits; SGDB_KEY adds art)
//
// The games are the same the program shows: its verified catalog, and the Comunidade list (the
// curated awesome-unofficial-pc-ports list plus GitHub topic searches, as community.rs does), with
// the lures left out. Pages are plain HTML, readable without JavaScript and by search engines;
// games.js only adds the stage tabs, the row arrows and the filters. Art comes from SteamGridDB
// (credited on each page) and is kept in img/games/ between runs (the workflow caches it), so each
// day only new games are looked up. A game with no art gets a cover drawn in CSS, as in the program.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || 'site';
const catalog = JSON.parse(readFileSync(join(out, 'catalog.json'), 'utf8'));
const APP = 'https://github.com/recomphub-app/recomphub';
const SITE = 'https://recomphub-app.github.io/recomphub/';
const LIST_URL = 'https://raw.githubusercontent.com/Sebastrion/awesome-unofficial-pc-ports/main/README.md';
// Word searches, as the program does (community.rs QUERIES): many new ports have no topic.
const QUERIES = ['recomp+in:name,description+stars:>=5', 'recompilation+in:description+stars:>=5', '%22pc+port%22+in:name,description+stars:>=5',
  '%22native+port%22+in:name,description+stars:>=5', '%22static+recompilation%22+in:description+stars:>=5'];
const NOT_A_PORT = ['tracker', 'trackers', 'tools', 'status', 'monitor', 'benchmark', 'archive', 'icons', 'wallpaper', 'website', 'mirror', 'launcher', 'map',
  'tool', 'toolkit', 'template', 'guide', 'awesome', 'list of', 'widget', 'discord', 'bot'];
const looksLikeATool = (name, desc) => {
  const n = String(name).toLowerCase().replace(/[-_]/g, ' ').split(/\s+/);
  const d = String(desc || '').toLowerCase();
  return NOT_A_PORT.some((w) => n.some((x) => x === w) || d.startsWith(`${w} `)) || d.includes('tracker') || d.includes('progress of') || d.includes('port status');
};
// A word search also finds software ports ("native port of Redis"): only those about a game stay.
const GAME_WORDS = ['nintendo', 'switch', 'n64', 'gamecube', 'wii', 'snes', 'nes ', 'game boy', 'gba', '3ds', 'playstation', 'ps1', 'ps2', 'ps3',
  'ps4', 'ps5', 'psp', 'vita', 'xbox', 'x360', 'dreamcast', 'saturn', 'sega', 'genesis', 'mega drive', 'arcade', 'zelda', 'mario',
  'pokemon', 'pokémon', 'sonic', 'halo', 'gta', 'grand theft', 'metroid', 'kirby', 'crash', 'spyro', 'god of war', ' game'];
const aboutAGame = (name, desc) => {
  const n = String(name).toLowerCase();
  const d = ` ${String(desc || '').toLowerCase()} `;
  return n.includes('recomp') || n.includes('decomp') || GAME_WORDS.some((w) => d.includes(w));
};
const TOPICS = ['pc-port', 'native-port', 'game-port', 'n64recomp', 'xenonrecomp', 'rexglue', 'ps3recomp', 'ps2recomp', 'pc-ports', 'unofficial-port'];
const NOTES = 5;
const ART_DIR = join(out, 'img', 'games');
const ART_INDEX = join(ART_DIR, 'index.json');
/// New art lookups per run (each is three SteamGridDB requests); the rest wait for the next day.
const ART_PER_RUN = Number(process.env.ART_PER_RUN || 150);
const ART_RETRY_DAYS = 14;
const DAY = 86400e3;
const now = Date.now();

// ---- Small helpers ----

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const numberPt = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  : n >= 1e4 ? `${Math.round(n / 1e3).toLocaleString('pt-BR')} mil`
  : n >= 1e3 ? `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(n));
const datePt = (t) => (t ? new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
const ago = (t) => {
  if (!t) return '';
  const d = Math.max(0, Math.floor((now - new Date(t).getTime()) / DAY));
  return d === 0 ? 'hoje' : d === 1 ? 'ontem' : d < 30 ? `há ${d} dias` : d < 365 ? `há ${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? 'mês' : 'meses'}` : `há ${Math.round(d / 365)} ${Math.round(d / 365) === 1 ? 'ano' : 'anos'}`;
};
const version = (tag) => String(tag || '').replace(/^[a-z-]*?v(?=\d)/i, 'v');
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const slugOf = (repo) => `gh-${repo.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 60)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A word-ish name from a repository's: "mojo-ps2-recomp" -> "mojo ps2 recomp".
const pretty = (name) => name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
// "Em alta": stars that keep counting while the project is alive (the program's own rule).
const trending = (g) => ((g.stars || 0) + 1) / (1 + (g.pushed ? Math.max(0, (now - g.pushed) / DAY) : 3650) / 30);

async function api(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'Shelfport-site' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(path.startsWith('http') ? path : `https://api.github.com/${path}`, { headers });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

// Runs `fn` over `list`, `n` at a time.
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) {
      const k = i++;
      await fn(list[k], k);
    }
  }));
}

// ---- Consoles: one name and one colour each ----

const CONSOLES = [
  [/nintendo 64|n64/i, 'Nintendo 64', '#e3342f'],
  [/gamecube/i, 'GameCube', '#7b5cd6'],
  [/wii u/i, 'Wii U', '#2fa3d6'],
  [/\bwii\b/i, 'Wii', '#9aa5b1'],
  [/switch 2/i, 'Nintendo Switch 2', '#e60012'],
  // "Switch" alone is a common word ("switch between..."): only as a name.
  [/nintendo switch|^switch$|\(switch\b|\bswitch (game|port|version|recomp)/i,'Nintendo Switch', '#e60012'],
  [/super nintendo|snes/i, 'Super Nintendo', '#8c7ae6'],
  [/game boy advance|gba/i, 'Game Boy Advance', '#5c6bc0'],
  [/game boy/i, 'Game Boy', '#8bac0f'],
  [/nintendo ds|\bnds\b|\bds\b/i, 'Nintendo DS', '#b0b7c3'],
  [/3ds/i, 'Nintendo 3DS', '#d12229'],
  [/\bnes\b|famicom/i, 'NES', '#c0392b'],
  [/playstation 5|ps5/i, 'PlayStation 5', '#3d7be0'],
  [/playstation 4|ps4/i, 'PlayStation 4', '#2f6bd6'],
  [/playstation 3|ps3/i, 'PlayStation 3', '#4a7fd1'],
  [/playstation 2|ps2/i, 'PlayStation 2', '#3657c8'],
  [/\bpsp\b|playstation portable/i, 'PSP', '#6c7a89'],
  [/vita/i, 'PS Vita', '#3f6fb6'],
  [/playstation|ps1|psx/i, 'PlayStation', '#8e9aaf'],
  [/xbox 360|x360/i, 'Xbox 360', '#5fb33a'],
  [/xbox one|xbox series/i, 'Xbox One', '#3a9a2f'],
  [/xbox/i, 'Xbox', '#2ca02c'],
  [/dreamcast/i, 'Dreamcast', '#f39c12'],
  [/saturn/i, 'Saturn', '#7f8c8d'],
  // Not "Sega" alone: Sega made games for every console (Sonic Unleashed is an Xbox 360 port).
  [/mega drive|genesis/i, 'Mega Drive', '#2980b9'],
  [/arcade|neo ?geo/i, 'Arcade', '#d35400'],
  // Every port here runs on Windows: "PC" only for games that came from DOS.
  [/\bms-?dos\b/i, 'PC', '#95a5a6'],
];
function consoleOf(text) {
  for (const [re, name, color] of CONSOLES) if (re.test(text || '')) return { name, color };
  return { name: '', color: '#8a8378' };
}
// A guessed "game" that is only a console's name ("Playstation 2"): its art would be the console's logo.
const CONSOLE_WORDS = new Set(['playstation', 'ps1', 'psx', 'ps2', 'ps3', 'ps4', 'ps5', 'psp', 'vita', 'psvita', 'xbox', 'x360', 'xbox360', 'xboxone',
  'nintendo', 'switch', 'n64', 'gamecube', 'wii', 'wiiu', 'ds', 'nds', '3ds', 'gba', 'gameboy', 'snes', 'nes', 'sega', 'segagenesis', 'genesis',
  'megadrive', 'segamegadrive', 'neogeo', 'neogeomvs', 'neogeoaes', 'mvs', 'dreamcast', 'segadreamcast', 'saturn', 'segasaturn', 'arcade', 'pc', 'windows', 'dos', 'msdos', 'console',
  ...CONSOLES.map(([, name]) => plain(name))]);
const isConsoleName = (s) => CONSOLE_WORDS.has(plain(s));
const TOPIC_CONSOLE = { n64recomp: 'Nintendo 64', xenonrecomp: 'Xbox 360', rexglue: 'Xbox 360', ps3recomp: 'PlayStation 3', ps2recomp: 'PlayStation 2' };

// ---- The game a repository ports, from its description (as community.rs guess_game) ----

const GAME_KEYS = ['port', 'recompilation', 'recomp', 'decompilation', 'decomp', 'reimplementation', 'remake', 'rewrite'];
const TITLE_STOPS = [' for windows', ' for pc', ' for linux', ' for the ', ' using ', ' via ', ' with ', ' built ', ' running ', ' from ', ' powered ', ' to native', ' into ', ' on pc', ' on windows', ' as a ', ' done', ' game'];
const SENTENCE_STARTS = ['a ', 'an ', 'the original', 'the game', 'the xbox', 'your ', 'native ', 'unofficial', 'experimental', 'pc ', 'play ', 'how ', 'library', 'shared', 'advanced', 'moved', 'here ', 'matching', 'this ', 'my ', 'fully', 'community', 'official', 'static', 'rt64', 'n64modernruntime', 'definitive', 'run ', 'build', 'decomp ', 'native', 'ge'];
function cutTitle(t) {
  let end = t.length;
  for (const e of ['(', '[', ',', ';', '. ', '|', '—', '–', ' - ', ' // ']) { const i = t.indexOf(e); if (i >= 0) end = Math.min(end, i); }
  const l = t.toLowerCase();
  for (const s of TITLE_STOPS) { const i = l.indexOf(s); if (i >= 0) end = Math.min(end, i); }
  return t.slice(0, end).trim().replace(/[.:]+$/, '').trim();
}
function plausible(name) {
  const l = name.toLowerCase();
  // A title starts with a capital or a digit ("the Xbox 360 version of..." is a sentence).
  return name.length >= 2 && name.length <= 50 && /^[A-Z0-9]/.test(name) && !SENTENCE_STARTS.some((b) => l.startsWith(b))
    && !GAME_KEYS.some((k) => l.endsWith(k)) && !/\b(windows|linux|macos)\b/.test(l);
}
function guessGame(desc) {
  const d = String(desc || '').split(/[|\n]/)[0];
  const l = d.toLowerCase();
  for (const k of GAME_KEYS) {
    const at = l.indexOf(k);
    if (at < 0) continue;
    const of = l.indexOf(' of ', at);
    if (of < 0 || of - at > 40) continue;
    let name = cutTitle(d.slice(of + 4));
    // "of the Xbox 360 version of Need for Speed": the game comes after the version.
    const v = name.toLowerCase().indexOf(' version of ');
    if (v >= 0) name = name.slice(v + 12).trim();
    if (plausible(name)) return name;
  }
  // A title at the start: "Gears of War 2 native PC port".
  let end = d.length;
  for (const w of [' native', ' pc port', ' port', ' static', ' running', ' as a ', ' recomp', ' decomp', ': a ', ' (', ' —', ' –', ' - ', '. ']) {
    const i = l.indexOf(w);
    if (i > 0 && i < end) end = i;
  }
  const start = d.slice(0, end).trim().replace(/[.:]+$/, '').trim();
  return plausible(start) ? start : '';
}
const notForPc = (d) => {
  const s = ` ${String(d || '').toLowerCase()} `;
  return ['3ds', 'ps vita', 'psvita', 'nintendo switch', 'wii u', 'android port', 'for android', 'iphone', 'ipad', ' ios'].some((o) => s.includes(o))
    && ![' pc', 'pc ', 'windows', 'linux', 'desktop', 'steam deck'].some((p) => s.includes(p));
};

// ---- Lures (as the program's community::suspects) ----

// Words in a repository's name that a port never needs and a lure always wants (whole words).
const LURE_WORDS = ['updated', 'download', 'downloads', 'crack', 'cracked', 'torrent', 'keygen', 'repack', 'activated', 'setup'];
const LURE_PHRASES = [' repack', ' keygen', 'dlc unlocker', 'free download', 'full version'];
// Games lure waves use while no real port can exist yet: young projects about them are lures.
const LURE_GAMES = /\b(gta ?(6|vi)|gta-(6|vi)|gtavi|leonida)\b/;
const LURE_AGE = 90 * DAY;
const COPY_WINDOW = 180 * DAY;
const COPIES = 4;
const wordSet = (t) => new Set(String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
const jaccard = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n || 1); };
// Repositories (lowercase) that look like lures: download words, a young project about a lure game
// with no release, or one of many near-copies of the same text made by different accounts. The
// list's ports never are.
async function lures(items) {
  const out = new Set();
  const candidates = items.filter((i) => !i.fromList && !i.recommended);
  const young = [];
  for (const i of candidates) {
    const name = String(i.name).toLowerCase();
    const desc = ` ${String(i.description || '').toLowerCase()} `;
    if (name.split(/[^a-z0-9]+/).some((w) => LURE_WORDS.includes(w)) || name.replace(/[-_ .]/g, '').includes('fullversion')
      || LURE_PHRASES.some((p) => desc.includes(p))) out.add(i.repo.toLowerCase());
    else if (i.created && now - i.created < LURE_AGE && LURE_GAMES.test(`${name} ${desc}`)) young.push(i);
  }
  // A young project about a lure game is a port once it publishes a release (one request each).
  await pool(young, 8, async (i) => {
    let released = false;
    try { released = (await api(`repos/${i.repo}/releases?per_page=1`)).length > 0; } catch {}
    if (!released) out.add(i.repo.toLowerCase());
  });
  const recent = candidates.filter((i) => i.created && now - i.created < COPY_WINDOW);
  const sets = recent.map((i) => wordSet(i.description));
  const parent = recent.map((_, k) => k);
  const root = (k) => { while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; };
  for (let a = 0; a < recent.length; a++) {
    if (sets[a].size < 4) continue;
    for (let b = a + 1; b < recent.length; b++) if (sets[b].size >= 4 && jaccard(sets[a], sets[b]) >= 0.7) parent[root(a)] = root(b);
  }
  const groups = new Map();
  recent.forEach((i, k) => { const r = root(k); groups.set(r, [...(groups.get(r) || []), i]); });
  for (const list of groups.values()) {
    if (new Set(list.map((i) => i.repo.split('/')[0].toLowerCase())).size >= COPIES) list.forEach((i) => out.add(i.repo.toLowerCase()));
  }
  return out;
}

// ---- Gathering the games ----

function parseAwesome(md) {
  const items = [];
  let section = '';
  let game = '';
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('## ')) section = line.slice(3).replace(/^[^\p{L}\p{N}]+/u, '').trim();
    else if (line.startsWith('<summary><strong>')) game = line.slice(17).split('</strong>')[0].trim();
    else if (line.startsWith('### ')) {
      let rest = line.slice(4);
      const recommended = rest.startsWith('⭐');
      rest = rest.replace(/^⭐\s*/, '');
      const m = rest.match(/^\[([^\]]+)\]\((https?:\/\/github\.com\/[^)\s]+)\)/);
      if (!m || /utilit/i.test(section)) continue;
      const parts = m[2].replace(/^https?:\/\/github\.com\//, '').split(/[/#?]/);
      if (parts.length < 2 || !parts[0] || !parts[1]) continue;
      items.push({ repo: `${parts[0]}/${parts[1].replace(/\.git$/, '')}`, name: m[1], game, section, recommended });
    }
  }
  return items;
}

async function community() {
  const byRepo = new Map();
  const add = (it) => {
    const key = it.repo.toLowerCase();
    const had = byRepo.get(key);
    byRepo.set(key, had ? { ...it, ...had, game: had.game || it.game, console: had.console || it.console, recommended: had.recommended || it.recommended } : it);
  };
  try {
    const r = await fetch(LIST_URL);
    // The list's sections are makers ("SEGA", "Xbox"), not consoles: the console comes from the project.
    if (r.ok) for (const it of parseAwesome(await r.text())) add({ repo: it.repo, name: it.name, game: it.game, console: '', recommended: it.recommended, fromList: true });
  } catch (e) {
    console.warn(`lista: ${e.message}`);
  }
  const searches = [...QUERIES.map((q) => [`${q}+archived:false`, 'updated', true]), ...QUERIES.map((q) => [`${q}+archived:false`, 'stars', true]),
    ...TOPICS.flatMap((t) => ['stars', 'updated'].map((sort) => [`topic:${t}+fork:true+archived:false`, sort, false]))];
  for (const [query, sort, words] of searches) {
    {
      const topic = words ? '' : query.slice(6, query.indexOf('+'));
      try {
        const res = await api(`search/repositories?q=${query}&sort=${sort}&order=desc&per_page=100`);
        for (const i of res.items || []) {
          if (i.archived || (i.fork && i.stargazers_count < 20) || /awesome/i.test(i.name) || (i.topics || []).some((t) => t.startsWith('awesome'))) continue;
          if (notForPc(i.description) || (words && (looksLikeATool(i.name, i.description) || !aboutAGame(i.name, i.description)))) continue;
          add({
            repo: i.full_name, name: i.name, game: guessGame(i.description), description: i.description || '',
            console: TOPIC_CONSOLE[topic] || (i.topics || []).map((t) => consoleOf(t.replace(/-/g, ' ')).name).find(Boolean) || consoleOf(i.description).name,
            stars: i.stargazers_count, pushed: Date.parse(i.pushed_at) || 0, created: Date.parse(i.created_at) || 0,
            license: i.license && i.license.spdx_id !== 'NOASSERTION' ? i.license.spdx_id : '', topics: i.topics || [], owner: i.owner && i.owner.login,
          });
        }
      } catch (e) {
        console.warn(`busca ${topic}/${sort}: ${e.message}`);
      }
      await sleep(process.env.GITHUB_TOKEN ? 2200 : 6500);
    }
  }
  // The list's ports the searches did not show: their numbers, one request each.
  const missing = [...byRepo.values()].filter((g) => g.stars === undefined);
  await pool(missing, 8, async (g) => {
    try {
      const r = await api(`repos/${g.repo}`);
      Object.assign(g, {
        repo: r.full_name, description: r.description || '', stars: r.stargazers_count, pushed: Date.parse(r.pushed_at) || 0, created: Date.parse(r.created_at) || 0,
        license: r.license && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : '', owner: r.owner && r.owner.login, archived: r.archived,
      });
      if (!g.console) g.console = consoleOf(r.description).name;
    } catch {
      g.gone = true;
    }
  });
  return [...byRepo.values()].filter((g) => !g.gone && !g.archived);
}

// The facts sheet of a verified port, as in the program (facts.rs).
async function facts(port) {
  try {
    const [repo, list] = await Promise.all([api(`repos/${port.repo}`), api(`repos/${port.repo}/releases?per_page=100`)]);
    const shown = list.filter((r) => !r.draft);
    const stable = shown.find((r) => !r.prerelease) || shown[0];
    const win = stable && stable.assets.find((a) => a.name.startsWith(port.asset_prefix) && a.name.endsWith(port.asset_suffix));
    return {
      description: repo.description || '', stars: repo.stargazers_count || 0, issues: repo.open_issues_count || 0,
      pushed: Date.parse(repo.pushed_at) || 0, created: Date.parse(repo.created_at) || 0,
      license: repo.license && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : '',
      releases: shown.length, downloads: shown.flatMap((r) => r.assets).reduce((n, a) => n + (a.download_count || 0), 0),
      first: shown.map((r) => r.published_at).filter(Boolean).sort()[0] || '',
      latest: stable ? { tag: stable.tag_name, when: stable.published_at, size: win ? win.size : 0 } : null,
      notes: (shown.some((r) => !r.prerelease) ? shown.filter((r) => !r.prerelease) : shown).slice(0, NOTES).map((r) => ({ tag: r.tag_name, when: r.published_at, body: (r.body || '').trim().slice(0, 3000) })),
    };
  } catch (e) {
    console.warn(`sem ficha para ${port.repo}: ${e.message}`);
    return null;
  }
}

// ---- Art from SteamGridDB, kept between runs ----
//
// Every game gets SteamGridDB's small copies (thumbs: 267x400 covers, ~850 px banners), enough for a
// card. The heroes (the verified ports and the ones most watched, whose banner fills a screen) also
// get the full picture, resized to FULL_WIDTH and turned into WebP by sharp (the workflow installs
// it; without it they keep the thumbs). Each kept image remembers its full URL, so an old entry is
// upgraded with one download; entries saved before that (no URL) are looked up again, within
// ART_PER_RUN. A hero whose full picture fails keeps its thumb and is tried again after ART_RETRY_DAYS.

const SGDB = 'https://www.steamgriddb.com/api/v2';
const FILTERS = 'types=static&nsfw=false&humor=false&epilepsy=false';
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_FULL = 30 * 1024 * 1024;
const FULL_WIDTH = { cover: 600, banner: 1600 };
/// How many games, besides the verified ports, get full pictures (the most watched first).
const HEROES = Number(process.env.ART_HEROES || 40);
let artIndex = {};
try { artIndex = JSON.parse(readFileSync(ART_INDEX, 'utf8')); } catch {}
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { console.warn('sem sharp: as imagens cheias ficam para depois (os heróis usam o thumb)'); }

async function sgdb(path) {
  const r = await fetch(`${SGDB}${path}`, { headers: { Authorization: `Bearer ${process.env.SGDB_KEY}` } });
  if (r.status === 429) { await sleep(5000); throw new Error('SteamGridDB 429'); }
  if (!r.ok) throw new Error(`SteamGridDB ${r.status}`);
  return (await r.json()).data;
}

// Only https pictures from SteamGridDB's own servers.
function sgdbUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && /(^|\.)steamgriddb\.com$/.test(url.hostname) && /\.(png|jpe?g|webp)$/i.test(url.pathname) ? url : null;
  } catch { return null; }
}

async function download(url, max) {
  const r = await fetch(url);
  // A redirect must still end on SteamGridDB's servers.
  if (!r.ok || (r.url && !sgdbUrl(r.url)) || Number(r.headers.get('content-length') || 0) > max) return null;
  const bytes = Buffer.from(await r.arrayBuffer());
  return bytes && bytes.length <= max ? bytes : null;
}

// The full picture of a kept image, as `img/games/<file>-<width>.webp`; '' when it cannot be made.
async function sharpen(img, file, width) {
  const url = sgdbUrl(img.url);
  if (!sharp || !url) return '';
  try {
    const bytes = await download(url, MAX_FULL);
    if (!bytes) return '';
    const webp = await sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 78, effort: 5 }).toBuffer();
    const name = `${file}-${width}.webp`;
    writeFileSync(join(ART_DIR, name), webp);
    return `img/games/${name}`;
  } catch (e) {
    console.warn(`sem imagem cheia para ${file}: ${e.message}`);
    return '';
  }
}

// The first usable image of a SteamGridDB list: its thumb kept, plus the full picture for a hero.
async function keep(list, file, width) {
  for (const it of list || []) {
    const thumb = sgdbUrl(it.thumb || it.url);
    if (!thumb) continue;
    const bytes = await download(thumb, MAX_IMAGE);
    if (!bytes) continue;
    const name = `${file}.${thumb.pathname.match(/\.(png|jpe?g|webp)$/i)[1].toLowerCase()}`;
    writeFileSync(join(ART_DIR, name), bytes);
    const got = { src: `img/games/${name}`, author: (it.author && it.author.name) || '', url: sgdbUrl(it.url) ? it.url : '' };
    if (width) {
      const full = await sharpen(got, file, width);
      if (full) got.full = full;
    }
    return got;
  }
  return null;
}

let lookups = 0;
let upgrades = 0;
// Paths from the kept index stay inside img/games.
const kept = (src) => typeof src === 'string' && /^img\/games\/[\w.-]+$/.test(src) && !src.includes('..') && existsSync(join(out, src));
const present = (a) => a && kept(a.src);
const fullPresent = (a) => !a || kept(a.full);

async function lookup(slug, title, hero) {
  lookups++;
  const found = await sgdb(`/search/autocomplete/${encodeURIComponent(title)}`);
  const want = plain(title);
  const game = (found || []).find((g) => plain(g.name) === want) || (found || [])[0];
  if (!game) return { tried: now, for: want, cover: null, banner: null };
  const tall = await sgdb(`/grids/game/${game.id}?dimensions=600x900,660x930&${FILTERS}`);
  const heroes = await sgdb(`/heroes/game/${game.id}?${FILTERS}`);
  return {
    tried: now, for: want, ...(hero && sharp ? { fullTried: now } : {}),
    cover: await keep(tall, `${slug}-capa`, hero && FULL_WIDTH.cover), banner: await keep(heroes, `${slug}-banner`, hero && FULL_WIDTH.banner),
  };
}

// A hero kept from an earlier run with thumbs only: its full pictures, from the URL it kept or, for
// entries older than that, from a new lookup. Never loses the thumbs it had.
async function upgrade(slug, title, had) {
  if (!sharp || now - (had.fullTried || 0) < ART_RETRY_DAYS * DAY) return had;
  const parts = ['cover', 'banner'].filter((k) => had[k] && !fullPresent(had[k]));
  if (parts.every((k) => sgdbUrl(had[k].url))) {
    let made = 0;
    for (const k of parts) {
      const full = await sharpen(had[k], `${slug}-${k === 'cover' ? 'capa' : 'banner'}`, FULL_WIDTH[k]);
      if (full) { had[k].full = full; made++; }
    }
    if (made) upgrades++;
    had.fullTried = now;
    return had;
  }
  if (!process.env.SGDB_KEY || lookups >= ART_PER_RUN) return had;
  try {
    const got = await lookup(slug, title, true);
    if ((got.cover && got.cover.full) || (got.banner && got.banner.full)) upgrades++;
    artIndex[slug] = { ...got, cover: got.cover || had.cover, banner: got.banner || had.banner, fullTried: now };
    return artIndex[slug];
  } catch (e) {
    console.warn(`sem imagem cheia para ${title}: ${e.message}`);
    return had;
  }
}

// Cover (tall, as a box on a shelf) and banner for a game; null when there is none. A hero also
// gets the full pictures (`full` beside `src`).
async function art(slug, title, hero) {
  if (!title) return null;
  const had = artIndex[slug];
  // An entry for another title (the guess changed) is looked up again.
  const same = had && (!had.for || had.for === plain(title));
  const fresh = same && (had.cover || had.banner || now - (had.tried || 0) < ART_RETRY_DAYS * DAY);
  if (fresh && (!had.cover || present(had.cover)) && (!had.banner || present(had.banner))) {
    return hero && (had.cover || had.banner) && !(fullPresent(had.cover) && fullPresent(had.banner)) ? upgrade(slug, title, had) : had;
  }
  if (!process.env.SGDB_KEY || lookups >= ART_PER_RUN) return same && (present(had.cover) || present(had.banner)) ? had : null;
  try {
    artIndex[slug] = await lookup(slug, title, hero);
    return artIndex[slug];
  } catch (e) {
    console.warn(`sem arte para ${title}: ${e.message}`);
    return same ? had : null;
  }
}

// Banners picked by hand for the stage. The first one SteamGridDB lists is not always a good backdrop
// for the big title on the left (a white picture, a leaf texture).
const PINNED_BANNER = {
  gow3: { url: 'https://cdn2.steamgriddb.com/hero/27908be590d3ec381df976ecbf65df81.png', author: { name: 'Mikachuuu_' } },
  dk64: { url: 'https://cdn2.steamgriddb.com/hero/a7abe5b03718c89f0e82d7a4a228aab6.png', author: { name: 'BrochachoTheBro' } },
};
async function pinned(slug, got) {
  const pin = PINNED_BANNER[slug];
  if (!pin || !sharp) return got;
  const had = got && got.banner;
  if (had && had.url === pin.url && kept(had.full) && kept(had.src)) return got;
  const full = await sharpen(pin, `${slug}-banner`, FULL_WIDTH.banner);
  const thumb = full && (await sharpen(pin, `${slug}-banner`, 850));
  if (!full || !thumb) return got;
  artIndex[slug] = { ...(got || { tried: now, cover: null }), banner: { src: thumb, full, author: pin.author.name, url: pin.url } };
  return artIndex[slug];
}

// The sharpest copy of a kept image: the full picture of a hero, the thumb otherwise.
const best = (img) => (!img ? '' : kept(img.full) ? img.full : img.src);

// ---- Markup ----

// Markdown from each project, shown as text (its HTML never enters the page).
function notesText(body) {
  return esc(body)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^#{1,6}\s*(.+)$/gm, '<b>$1</b>')
    .replace(/^\s*[-*]\s+/gm, '• ').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^&gt;\s?/gm, '')
    .replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n');
}

// One of four patterns for a game without art, picked by its name (as the program's genCover).
function seed(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// A cover that travels to its game's page (cross-document view transitions, CSS only; style.css opts
// in). One name per game and per page, as the browser wants; Todos os jogos (hundreds of covers) gives
// none. The home page's small shelf uses the same names (cover-<id>).
let vtNames = null;
const vtName = (g) => {
  if (!vtNames || !g.slug || vtNames.has(g.slug)) return '';
  vtNames.add(g.slug);
  return ` style="view-transition-name: cover-${esc(g.slug)}"`;
};

const ICON_SEARCH = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';

// A game's cover: its art (the full picture when `sharp` is asked and there is one) or, with no
// art, a quiet cover with the console small and the name large, as in the program.
function coverArt(g, { sharp: crisp = false, lazy = true } = {}) {
  if (g.art && g.art.cover) {
    return `<img src="${esc(crisp ? best(g.art.cover) : g.art.cover.src)}" alt="" width="267" height="400"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
  }
  const h = seed(g.title);
  // A long single word ("RecompLauncher") is set smaller rather than broken in the middle.
  const long = Math.max(0, ...String(g.title || '').split(/\s+/).map((w) => w.length)) > 11;
  return `<span class="gen" style="--c:${g.color};--x:${h % 70 + 15}%" aria-hidden="true">${g.console ? `<small>${esc(g.console)}</small>` : ''}<b${long ? ' class="long"' : ''}>${esc(g.title)}</b></span>`;
}

const starsPt = (n) => (n ? `★ ${numberPt(n)}` : '');
// The line under a card's title: the port (when it is not the title), the console, the stars.
const metaLine = (g) => [plain(g.name) !== plain(g.title) ? g.name : '', g.console, starsPt(g.stars)].filter(Boolean).join(' · ');

function card(g, { rank = 0, crisp = false } = {}) {
  return `<a class="vcard${rank ? ' ranked' : ''}" href="${esc(g.page)}" data-name="${esc(plain(`${g.title} ${g.name} ${g.console} ${g.owner || ''}`))}" data-title="${esc(g.title)}" data-console="${esc(g.console)}" data-stars="${g.stars || 0}" data-pushed="${g.pushed || 0}" data-created="${g.created || 0}" data-trend="${trending(g).toFixed(3)}" data-verified="${g.verified ? 1 : 0}">
    ${rank ? `<span class="rank" aria-hidden="true">${rank}</span>` : ''}<span class="vc-cover"${vtName(g)}>${coverArt(g, { sharp: crisp })}${g.verified ? '<i class="vc-ok">Verificado</i>' : ''}</span>
    <b class="vc-title">${esc(g.title)}</b>
    <span class="vc-meta">${esc(metaLine(g)) || '&nbsp;'}</span>
  </a>`;
}

// A section with a kicker and a thin title, and a row of covers that scrolls sideways.
function row(kicker, title, list, { more = '', moreLabel = 'Ver todos', ranks = false, crisp = false } = {}) {
  if (!list.length) return '';
  const id = `r-${plain(kicker + title)}`;
  return `
    <section class="vsec" aria-labelledby="${id}">
      <div class="wrap vhead">
        <div><p class="kicker">${esc(kicker)}</p><h2 class="title-thin" id="${id}">${esc(title)}</h2></div>
        <div class="vhead-side">${more ? `<a class="link-arrow go" href="${esc(more)}">${esc(moreLabel)}</a>` : ''}<span class="rail-arrows" hidden><button class="nav-arrow" data-dir="-1" aria-label="Voltar"></button><button class="nav-arrow next" data-dir="1" aria-label="Avançar"></button></span></div>
      </div>
      <div class="vrow${ranks ? ' ranks' : ''}">${list.map((g, i) => card(g, { rank: ranks ? i + 1 : 0, crisp })).join('')}</div>
    </section>`;
}

// The top of every page. `over`: the bar lies on the page's art (Descobrir and the game pages).
function head(title, description, path, image, current, { over = false, preload = '' } = {}) {
  const link = (href, label, key) => `<a href="${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE}${image || 'img/biblioteca.jpg'}">
  <meta name="theme-color" content="#08080a">
  <link rel="icon" href="img/icone.png">
  <link rel="preload" href="fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>${preload ? `
  <link rel="preload" href="${esc(preload)}" as="image" fetchpriority="high">` : ''}
  <link rel="stylesheet" href="style.css?v=10">
  <link rel="stylesheet" href="games.css?v=4">
  <script>document.documentElement.classList.add('js');</script>
  <script src="games.js?v=3" defer></script>
</head>
<body class="vit">
  <a class="skip" href="#conteudo">Pular para o conteúdo</a>
  <div class="glow" aria-hidden="true"></div>
  <header class="vbar${over ? ' over' : ''}">
    <a class="brand" href="./" aria-label="Shelfport: visão geral"><img class="logo" src="img/logo.svg" alt="" width="28" height="28"><span class="brand-word">Shelf<span>port</span></span></a>
    <nav class="vnav" aria-label="Seções do site">
      <a class="vhome" href="./">Visão geral</a>${link('ports.html', 'Descobrir', 'discover')}${link('todos.html', 'Todos<span class="long"> os jogos</span>', 'all')}${link('novidades.html', 'Novidades', 'new')}
    </nav>
    <a class="vbar-search" href="todos.html#busca" aria-label="Buscar um jogo">${ICON_SEARCH}</a>
    <a class="button small" href="${APP}/releases/latest">Baixar</a>
  </header>`;
}

const foot = (built) => `
  <footer class="vfoot">
    <p><b>Nenhum arquivo de jogo aqui.</b> O Shelfport e os projetos listados trazem só os ports e as ferramentas. Todo jogo
      precisa da sua própria cópia, obtida legalmente. Os ports pertencem aos seus autores; marcas e jogos pertencem aos seus
      donos. O Shelfport não tem ligação com Nintendo, Sony, Microsoft ou outras empresas.</p>
    <p class="muted">Números lidos do GitHub de cada projeto em ${esc(built)}. Os ports da Comunidade vêm da lista
      <a href="https://github.com/Sebastrion/awesome-unofficial-pc-ports">awesome-unofficial-pc-ports</a> e de buscas no GitHub, e
      não são verificados pelo Shelfport. Capas e banners da SteamGridDB, enviados pela comunidade dela, com o crédito em cada
      página. Se uma imagem é sua e você quer que ela saia, <a href="${APP}/issues">abra um pedido no GitHub do Shelfport</a>.</p>
    <p><a href="./">Visão geral</a><a href="${APP}">Código no GitHub</a><a href="${APP}/issues">Relatar um problema</a><a href="${APP}/releases">Todas as versões</a></p>
  </footer>
</body>
</html>
`;

function artCredit(a) {
  if (!a || !(a.cover || a.banner)) return '';
  const by = (x, word) => (x.author ? ` ${word} por ${esc(x.author)}` : '');
  const parts = [a.cover && `capa${by(a.cover, 'enviada')}`, a.banner && `banner${by(a.banner, 'enviado')}`].filter(Boolean);
  return `<p class="fine">Imagens da <a href="https://www.steamgriddb.com/">SteamGridDB</a>: ${parts.join('; ')}.</p>`;
}

// ---- Curation: what Descobrir and Novidades put forward ----

// Helpers that are not games: launchers, trackers, SDKs... (they stay in Todos os jogos).
const isTool = (g) => looksLikeATool(g.name, g.description)
  || /(launcher|tracker|installer|sdk|toolkit|template|patcher|editor|manager|modloader|modmenu|mods|cheats|trainer)$/.test(String(g.name).toLowerCase().replace(/[^a-z0-9]/g, ''))
  || /\b(launcher|mod menu|mod manager|trainer)\b/i.test(String(g.description || '').split(/[.!]/)[0]);
// Ports made for phones, handhelds or Macs ("BadCompanyiOS", "DMC-Android", "...-Vita-Edition"): listed, never put forward.
const notForPcPort = (g) => /ios$|[-_ ]ios\b|android|vita\b|arm64|macos|macintosh/i.test(g.name)
  || /\b(for|on|to) (the )?(ios|iphone|android|ps ?vita|playstation vita|vita|arm64|macos|mac)\b|\b(ios|android|vita|macintosh) (port|version|native)\b/i.test(g.description || '');
// One entry per game: ports of the same game share this key.
const gameKey = (g) => (g.game ? plain(g.game) : `repo:${g.repo.toLowerCase()}`);
function onePerGame(list) {
  const seen = new Set();
  return list.filter((g) => !seen.has(gameKey(g)) && seen.add(gameKey(g)));
}
// The most starred port of each game, over every game the site knows.
let topOfGame = null;
function isTopOfGame(g, all) {
  if (!topOfGame) {
    topOfGame = new Map();
    for (const x of all) { const k = gameKey(x); if (!topOfGame.has(k) || (x.stars || 0) > (topOfGame.get(k).stars || 0)) topOfGame.set(k, x); }
  }
  return topOfGame.get(gameKey(g)) === g;
}
const NEW_DAYS = 30;
// A new Comunidade port worth telling: at most NEW_DAYS old, with a cover and a few stars (or many
// stars), a game for the PC (not a tool, not a phone port) and the most starred port of its game.
// Lures never reach here.
const newPorts = (all, days = NEW_DAYS) => all.filter((g) => !g.verified && g.created && now - g.created < days * DAY
  && ((g.art && g.art.cover && (g.stars || 0) >= 3) || (g.stars || 0) >= 25) && !isTool(g) && !notForPcPort(g) && isTopOfGame(g, all))
  .sort((a, b) => b.created - a.created);
// The new versions of the verified ports in the last NEW_DAYS, newest first.
const newReleases = (all) => all.filter((g) => g.verified && g.facts).flatMap((g) => g.facts.notes
  .filter((n) => n.when && Date.parse(n.when) <= now && now - Date.parse(n.when) < NEW_DAYS * DAY).map((n) => ({ g, ...n, at: Date.parse(n.when) }))).sort((a, b) => b.at - a.at);
// What a new version brought, in one sentence: the catalog's own line in Portuguese ("news_pt":
// { "<tag>": "..." } in the port's entry), or else the first sentence of the notes.
function releaseLine(g, n) {
  const own = g.port && g.port.news_pt && g.port.news_pt[n.tag];
  if (own) return own;
  const text = String(n.body || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '')
    .split('\n').map((l) => l.replace(/^\s*(#{1,6}|[-*>]|\d+\.)\s*/, '').replace(/[*_`]/g, '').trim())
    .find((l) => l.length > 24 && !/^(what'?s new|changes|changelog|release notes|full changelog)/i.test(l)) || '';
  const one = (text.match(/^.+?[.!?](\s|$)/) || [text])[0].trim();
  return one.length > 200 ? `${one.slice(0, 197).trimEnd()}…` : one;
}
const dayMonth = (t) => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '').replace(' de ', ' ');
const monthYear = (t) => new Date(t).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// ---- Pages ----

// Descobrir's stage: the verified ports, one at a time, picked by the tabs under them (no timer).
function stage(list, total) {
  const short = (t) => t.replace(/^The Legend of Zelda: /, 'Zelda: ');
  const arts = list.map((g, i) => {
    const b = g.art && g.art.banner;
    const src = b ? best(b) : g.art && g.art.cover ? best(g.art.cover) : '';
    return src ? `<figure class="stage-art${i === 0 ? ' on' : ''}${b ? '' : ' blur'}" data-i="${i}"><img src="${esc(src)}" alt="" width="1600" height="517"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"></figure>` : '';
  }).join('');
  const copies = list.map((g, i) => {
    const f = g.facts;
    const v = f && f.latest ? `${version(f.latest.tag)}, ${ago(f.latest.when)}` : '';
    return `<div class="stage-copy" data-i="${i}"${i ? ' hidden' : ''}>
          <p class="stage-pill">Verificado pelo Shelfport</p>
          <h2 class="stage-title">${esc(g.title)}</h2>
          <p class="stage-by">${[esc(g.name), esc(g.console), esc(v)].filter(Boolean).join(' <i aria-hidden="true"></i> ')}</p>
          <div class="cta left"><a class="button big" href="${esc(g.page)}">Ver o jogo</a><a class="link-arrow go" href="todos.html">Todos os ${total} jogos</a></div>
        </div>`;
  }).join('');
  return `
    <section class="stage" aria-label="Verificados pelo Shelfport">
      ${arts}
      <div class="stage-in">
        <h1 class="kicker stage-k">Vitrine <span>Jogos de console, nativos no PC</span></h1>
        ${copies}
        <ol class="stage-tabs" style="--n:${list.length}">${list.map((g, i) => `<li${i === 0 ? ' class="on"' : ''}><a href="${esc(g.page)}" data-i="${i}"${i === 0 ? ' aria-current="true"' : ''}><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${esc(short(g.title))}</span></a></li>`).join('')}</ol>
      </div>
    </section>`;
}

const miniCover = (g, cls) => `<span class="${cls}"${vtName(g)}>${coverArt(g)}</span>`;

function discoverPage(all, built) {
  vtNames = new Set();
  // The verified ports with art first, so the stage never opens on an empty picture.
  const verified = all.filter((g) => g.verified).sort((a, b) => !!(b.art && (b.art.banner || b.art.cover)) - !!(a.art && (a.art.banner || a.art.cover)));
  const byTrend = [...all].sort((a, b) => trending(b) - trending(a));
  const hot = onePerGame(byTrend.filter((g) => g.art && g.art.cover && !isTool(g) && !notForPcPort(g))).slice(0, 10);
  let fresh = newPorts(all).filter((g) => g.art && g.art.cover);
  if (fresh.length < 3) fresh = newPorts(all, 90).filter((g) => g.art && g.art.cover);
  const counts = all.reduce((m, g) => { if (g.console) m[g.console] = (m[g.console] || 0) + 1; return m; }, {});
  const tiles = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => ({
    c, n, color: all.find((g) => g.console === c).color, covers: onePerGame(byTrend.filter((g) => g.console === c && g.art && g.art.cover)).slice(0, 3),
  }));
  const quick = tiles.slice(0, 3).map((t) => `<a href="todos.html?console=${encodeURIComponent(t.c)}">${esc(t.c)}</a>`).join('');
  const first = verified.find((g) => g.art && (g.art.banner || g.art.cover));
  return `${head('Jogos de console nativos no PC | Shelfport', 'Ports e recomps de jogos de console que rodam nativos no Windows: os verificados pelo Shelfport e centenas da comunidade, com o que está em alta, o que saiu agora e o que foi atualizado.', 'ports.html', first && best(first.art.banner || first.art.cover), 'discover', { over: true })}
  <main class="disc" id="conteudo">
    ${stage(verified, all.length)}
    ${row('Em alta', 'Os mais seguidos agora.', hot, { more: 'todos.html', moreLabel: 'Ver a lista', ranks: true, crisp: true })}
    ${fresh.length ? `
    <section class="vsec" aria-labelledby="r-fresh">
      <div class="wrap vhead">
        <div><p class="kicker">Novidades</p><h2 class="title-thin" id="r-fresh">Chegaram agora.</h2></div>
        <div class="vhead-side"><a class="link-arrow go" href="novidades.html">Todas as novidades</a></div>
      </div>
      <ul class="wrap fresh">${fresh.slice(0, 6).map((g) => `<li><a href="${esc(g.page)}">
        ${miniCover(g, 'fr-cover')}
        <span class="fr-text"><b>${esc(g.title)}</b><span>${esc([plain(g.name) !== plain(g.title) ? g.name : '', g.console].filter(Boolean).join(' · ') || 'Comunidade')}</span></span>
        <span class="fr-side"><em>${ago(g.created)}</em><span>${starsPt(g.stars)}</span></span></a></li>`).join('')}</ul>
    </section>` : ''}
    <section class="vsec" aria-labelledby="r-consoles">
      <div class="wrap vhead"><div><p class="kicker">Consoles</p><h2 class="title-thin" id="r-consoles">De onde vieram.</h2></div></div>
      <ul class="wrap ctiles">${tiles.map((t) => `<li><a href="todos.html?console=${encodeURIComponent(t.c)}" style="--c:${t.color}">
        <b>${esc(t.c)}</b><span>${t.n} ${t.n === 1 ? 'jogo' : 'jogos'}</span>
        <span class="ct-covers" aria-hidden="true">${t.covers.map((g) => `<img src="${esc(g.art.cover.src)}" alt="" width="267" height="400" loading="lazy" decoding="async">`).join('')}</span></a></li>`).join('')}</ul>
    </section>
    <section class="vsec finale-search" aria-labelledby="r-busca">
      <span class="beam" aria-hidden="true"></span>
      <h2 class="title-thin" id="r-busca">${all.length} jogos.<br><strong>Ache o seu.</strong></h2>
      <form class="bigsearch" action="todos.html" method="get" role="search"><label>${ICON_SEARCH}<input type="search" name="q" placeholder="Buscar um jogo ou port" aria-label="Buscar um jogo ou port"></label><button class="button" type="submit">Buscar</button></form>
      <p class="quick"><a href="todos.html?verificados=1">Só os verificados</a>${quick}<a href="todos.html?ordem=estrelas">Mais estrelas</a></p>
    </section>
  </main>${foot(built)}`;
}

// Novidades: new versions of the verified ports and new Comunidade ports, by week.
function newsPage(all, built) {
  vtNames = new Set();
  const releases = newReleases(all).map((r) => ({ kind: 'versao', at: r.at, r }));
  let ports = newPorts(all).map((g) => ({ kind: 'port', at: g.created, g }));
  let relaxed = false;
  // Nothing in the last NEW_DAYS: the last ports that came, whatever their age.
  if (!releases.length && !ports.length) {
    relaxed = true;
    ports = onePerGame(all.filter((g) => !g.verified && g.created && g.art && g.art.cover && !isTool(g) && !notForPcPort(g)).sort((a, b) => b.created - a.created)).slice(0, 12)
      .map((g) => ({ kind: 'port', at: g.created, g }));
  }
  const range = (from, to) => {
    const a = new Date(now - to * DAY);
    const b = new Date(now - from * DAY);
    const d = (x, withMonth) => x.toLocaleDateString('pt-BR', withMonth ? { day: 'numeric', month: 'long', timeZone: 'UTC' } : { day: 'numeric', timeZone: 'UTC' });
    return a.getUTCMonth() === b.getUTCMonth() ? `${d(a)} a ${d(b, true)}` : `${d(a, true)} a ${d(b, true)}`;
  };
  const weeks = relaxed ? [['Os últimos que chegaram', '', ports]] : [['Esta semana', 0, 7], ['Semana passada', 7, 14], ['Antes', 14, NEW_DAYS]]
    .map(([label, from, to]) => [label, range(from, to - 1), [...releases, ...ports].filter((e) => now - e.at >= from * DAY && now - e.at < to * DAY)]);
  const release = ({ r }) => {
    const g = r.g;
    const b = g.art && g.art.banner;
    const src = b ? best(b) : g.art && g.art.cover ? best(g.art.cover) : '';
    const line = releaseLine(g, r);
    return `<li class="nrel-li" data-kind="versao"><a class="nrel" href="${esc(g.page)}">
      ${src ? `<img class="nrel-bg${b ? '' : ' blur'}" src="${esc(src)}" alt="" width="1600" height="517" loading="lazy" decoding="async">` : ''}
      <span class="nrel-in"><span class="nr-tag gold">Versão nova</span>
      <b>${esc(g.title)}</b><span class="nrel-v">${esc(g.name)} ${esc(version(r.tag))} <i aria-hidden="true"></i> <time datetime="${esc(r.when)}">${dayMonth(r.at)}</time></span>
      ${line ? `<span class="nrel-note">${esc(line)}</span>` : ''}</span></a></li>`;
  };
  const portRow = ({ g }) => `<li data-kind="port"><a class="nrow" href="${esc(g.page)}">
      ${miniCover(g, 'nr-cover')}
      <span class="nr-text"><b>${esc(g.title)}</b><span>${esc([plain(g.name) !== plain(g.title) ? g.name : '', g.console].filter(Boolean).join(' · ') || 'Comunidade')}</span></span>
      <span class="nr-side"><time datetime="${new Date(g.created).toISOString()}">${dayMonth(g.created)}</time><span>${starsPt(g.stars)}</span></span></a></li>`;
  const body = weeks.filter(([, , list]) => list.length).map(([label, dates, list]) => `
      <section class="week">
        <h2><span>${esc(label)}</span>${dates ? `<small>${esc(dates)}</small>` : ''}</h2>
        <div>
          ${list.some((e) => e.kind === 'versao') ? `<ul class="nrels">${list.filter((e) => e.kind === 'versao').map(release).join('')}</ul>` : ''}
          ${list.some((e) => e.kind === 'port') ? `<ol class="nports">${list.filter((e) => e.kind === 'port').slice(0, 24).map(portRow).join('')}</ol>` : ''}
        </div>
      </section>`).join('');
  const nRel = releases.length;
  const nPorts = ports.length;
  return `${head('Novidades: versões e ports novos | Shelfport', 'O que chegou nos últimos 30 dias: versões novas dos ports verificados pelo Shelfport e ports novos da Comunidade, lidos do GitHub todo dia.', 'novidades.html', null, 'new')}
  <main class="news-pg" id="conteudo">
    <header class="opening">
      <span class="beam" aria-hidden="true"></span>
      <p class="kicker">Novidades</p>
      <h1 class="title-thin">O que chegou.</h1>
      <p>${relaxed ? 'Nada novo nos últimos 30 dias: estes são os últimos ports que chegaram.' : `${nRel ? `${nRel} ${nRel === 1 ? 'versão nova' : 'versões novas'} dos verificados e ` : ''}${nPorts} ${nPorts === 1 ? 'port novo' : 'ports novos'} da Comunidade nos últimos 30 dias, lidos do GitHub todo dia.`}</p>
    </header>
    ${nRel && nPorts ? `<div class="wrap nfilter"><div class="seg" role="group" aria-label="Mostrar"><button type="button" data-kind="" aria-pressed="true">Tudo</button><button type="button" data-kind="versao" aria-pressed="false">Versões novas</button><button type="button" data-kind="port" aria-pressed="false">Ports novos</button></div></div>` : ''}
    <div class="wrap weeks">${body}</div>
    <p class="wrap news-more"><a class="link-arrow go" href="todos.html?ordem=novos">Todos os jogos, dos mais novos aos mais antigos</a></p>
  </main>${foot(built)}`;
}

// The orders of Todos os jogos: the key in the address, the button, the line under the filters.
const ORDERS = [['alta', 'Em alta', 'os mais seguidos agora primeiro'], ['estrelas', 'Estrelas', 'os mais estrelados primeiro'],
  ['novos', 'Recentes', 'os mais novos no GitHub primeiro'], ['nome', 'A–Z', 'em ordem alfabética']];

function allPage(all, built) {
  vtNames = null;
  const counts = all.reduce((m, g) => { if (g.console) m[g.console] = (m[g.console] || 0) + 1; return m; }, {});
  const consoles = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const SHOWN = 12;
  const list = [...all].sort((a, b) => trending(b) - trending(a));
  const nVerified = all.filter((g) => g.verified).length;
  return `${head('Todos os jogos | Shelfport', `Os ${all.length} ports e recomps de jogos de console para PC que o Shelfport conhece, com busca e filtro por console.`, 'todos.html', null, 'all')}
  <main class="cat" id="conteudo">
    <header class="wrap cat-head">
      <div><p class="kicker">Catálogo</p><h1 class="title-thin">Todos os jogos.</h1>
        <p class="sub">Ports e recomps de jogos de console que rodam nativos no PC. Os verificados instalam com um clique; os da Comunidade, com aviso.</p></div>
      <p class="cat-n"><b>${all.length}</b><span>jogos<br><span>${nVerified} verificados</span></span></p>
    </header>
    <div class="tools-wrap" id="busca"><div class="wrap tools">
      <label class="tsearch">${ICON_SEARCH}<input type="search" id="q" placeholder="Buscar um jogo ou port" aria-label="Buscar por jogo, port, console ou autor" autocomplete="off"></label>
      <div class="tools-more" id="filtros">
        <div class="seg" role="group" aria-label="Ordem">${ORDERS.map(([k, label], i) => `<button type="button" data-ordem="${k}" aria-pressed="${i === 0}">${label}</button>`).join('')}</div>
        <button type="button" class="tog" id="only-verified" aria-pressed="false"><i aria-hidden="true"></i>Só verificados</button>
      </div>
      <button type="button" class="mfilter" aria-expanded="false" aria-controls="filtros">Filtros</button>
    </div></div>
    <div class="wrap cons-line" role="group" aria-label="Console">
      <button type="button" class="on" data-console="">Todos <span>${all.length}</span></button>${consoles.slice(0, SHOWN).map(([c, n]) => `<button type="button" data-console="${esc(c)}">${esc(c)} <span>${n}</span></button>`).join('')}
      ${consoles.length > SHOWN ? `<label class="more-sel"><select id="more-console" aria-label="Outros consoles"><option value="">Mais ${consoles.length - SHOWN}</option>${consoles.slice(SHOWN).map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${n})</option>`).join('')}</select></label>` : ''}
    </div>
    <p class="wrap result" id="result" aria-live="polite"><b>${all.length} jogos</b>, ${ORDERS[0][2]}</p>
    <div class="wrap vgrid" id="grid">${list.map((g) => card(g)).join('')}</div>
    <p class="wrap muted empty" id="empty" hidden>Nenhum jogo com essa busca. Tente o nome do port, do console ou só uma palavra.</p>
  </main>${foot(built)}`;
}

// A big thin number with its unit small: "5,2 mil" -> 5,2<small>mil</small>.
const statNumber = (text) => esc(text).replace(/^([\d.,]+)\s+(.+)$/, '$1<small>$2</small>');
// How long ago, for a stat: "hoje", "ontem", or the number with its unit small.
const agoStat = (t) => { const a = ago(t).replace(/^há /, ''); return /^\d/.test(a) ? statNumber(a) : esc(a); };
const stat = ([n, label, sub]) => `<li><b class="stat-n">${n}</b><span class="stat-l">${label}</span>${sub ? `<span class="stat-s">${sub}</span>` : ''}</li>`;

function gamePage(g, all, built) {
  vtNames = new Set();
  const p = g.port;
  const f = g.facts;
  const owner = g.owner || g.repo.split('/')[0];
  const gh = `https://github.com/${g.repo}`;
  const banner = g.art && g.art.banner;
  const coverImg = g.art && g.art.cover;
  const heroSrc = banner ? best(banner) : coverImg ? best(coverImg) : '';
  const consoleCount = g.console ? all.filter((x) => x.console === g.console).length : 0;
  const more = onePerGame(all.filter((x) => x !== g && g.console && x.console === g.console && gameKey(x) !== gameKey(g) && x.art && x.art.cover)
    .sort((a, b) => trending(b) - trending(a))).slice(0, 12);

  const stats = (p ? [
    f && f.latest && [esc(version(f.latest.tag)), 'versão', `saiu ${ago(f.latest.when)}`],
    f && f.releases && [statNumber(numberPt(f.downloads)), 'downloads', 'de todas as versões'],
    g.stars && [statNumber(numberPt(g.stars)), 'estrelas', 'no GitHub'],
    f && f.latest && f.latest.size && [`${Math.max(1, Math.round(f.latest.size / 1048576))}<small>MB</small>`, 'download', 'para Windows'],
    f && f.releases && [String(f.releases), f.releases === 1 ? 'versão publicada' : 'versões publicadas', f.first ? `desde ${monthYear(f.first)}` : ''],
  ] : [
    g.stars && [statNumber(numberPt(g.stars)), 'estrelas', 'no GitHub'],
    g.pushed && [agoStat(g.pushed), 'última atualização', datePt(g.pushed)],
    g.created && [agoStat(g.created), 'de projeto', `criado em ${datePt(g.created)}`],
  ]).filter(Boolean);

  const steps = (list) => `<ol class="gsteps">${list.map(([b, t], i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><b>${b}</b><p>${t}</p></li>`).join('')}</ol>`;
  const latest = f && f.notes[0];
  const tagUrl = (tag) => `${gh}/releases/tag/${encodeURIComponent(tag)}`;
  const body = p ? `
    <section class="wrap gsec" aria-labelledby="s-como">
      <div class="gsec-h"><p class="kicker">Como jogar</p><h2 class="title-thin" id="s-como">Três passos.</h2></div>
      ${steps([['Baixe o Shelfport', 'E abra a seção Instalar ports.'],
    [`Instale o ${esc(p.port_name)}`, 'Ele vem da página oficial do projeto, já na versão mais nova.'],
    ['Aponte a sua cópia', 'O Shelfport confere os arquivos e diz o que falta. Depois é só jogar.']])}
      <div class="gneed">
        <div><p class="kicker">Você fornece</p><p class="gneed-main">${esc(p.needs)}</p><p class="muted">O Shelfport nunca baixa arquivos de jogos. ${esc(p.files_help || '')}</p></div>
        ${(p.guide || []).length ? `<ul class="checks">${p.guide.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </div>
      <p class="fine">Requisitos: ${esc(p.requirements)}${(p.guide_links || []).map((l) => ` <a href="${esc(l.url)}">${esc(l.label)} ↗</a>`).join('')}</p>
    </section>
    ${latest ? `
    <section class="wrap gsec gnotes" aria-labelledby="s-mudou">
      <div><p class="kicker">O que mudou</p><h2 class="title-thin" id="s-mudou">${esc(version(latest.tag))}<small>${datePt(latest.when)}</small></h2>
        <div class="gnote-body">${latest.body ? notesText(latest.body) : '<span class="muted">Sem notas nesta versão.</span>'}</div>
        <a class="link-arrow go" href="${esc(tagUrl(latest.tag))}">Ler as notas inteiras</a></div>
      <aside class="upnext" aria-label="Versões"><h3>Versões</h3><ul>${f.notes.map((n) => `<li><a href="${esc(tagUrl(n.tag))}">${esc(version(n.tag))}</a><span>${n.when ? `${dayMonth(Date.parse(n.when))} ${new Date(n.when).getUTCFullYear()}` : ''}</span></li>`).join('')}</ul>
        <a class="muted" href="${gh}/releases">Todas as ${f.releases} versões ↗</a></aside>
    </section>` : ''}` : `
    <section class="wrap gsec" aria-labelledby="s-como">
      <div class="gwarn"><p class="kicker">Port da Comunidade</p><p>Achado no GitHub e listado como veio. O Shelfport não testou este port nem confere a sua cópia: leia o README do projeto antes de instalar e só instale se confiar nele.</p></div>
      <div class="gsec-h"><p class="kicker">Como jogar</p><h2 class="title-thin" id="s-como">Três passos.</h2></div>
      ${steps([['Baixe o Shelfport', 'E abra a aba Comunidade.'],
    [`Procure ${esc(g.name)}`, 'Instalar baixa a versão para Windows da página do projeto no GitHub.'],
    ['Leia o README', 'Ele diz que cópia do jogo o port pede. Se o port trouxer instruções para launchers, o Shelfport já pede a cópia certa.']])}
      ${g.description ? `<figure class="gquote"><blockquote>${esc(g.description)}</blockquote><figcaption>Descrição do projeto no GitHub</figcaption></figure>` : ''}
    </section>`;

  const sheet = (p ? [
    ['Port', esc(p.port_name)], ['Autores', esc(p.port_authors)], ['Criado em', datePt(g.created)], ['Atualizado', g.pushed ? ago(g.pushed) : ''],
    ['Problemas abertos', f ? numberPt(f.issues) : ''], ['Licença', esc(g.license || (f && f.license) || 'não informada')],
  ] : [
    ['Port', esc(g.name)], ['Autor', esc(owner)], ['Criado em', datePt(g.created)], ['Atualizado', g.pushed ? ago(g.pushed) : ''],
    ['Licença', esc(g.license || 'não informada')], ['Na lista da comunidade', g.recommended ? 'recomendado' : g.fromList ? 'sim' : ''],
  ]).filter(([, v]) => v);

  const title = g.verified ? `${g.game} no PC: ${g.name} | Shelfport` : `${g.name}${g.game ? `: ${g.game} no PC` : ''} | Shelfport`;
  const desc = `${g.name}${g.game && plain(g.game) !== plain(g.name) ? `, ${g.game}` : ''} rodando nativo no PC. ${g.description ? g.description.slice(0, 140) : 'Você fornece a sua própria cópia do jogo.'}`;
  return `${head(title, desc, g.page, heroSrc, '', { over: true, preload: heroSrc })}
  <main class="gpage" id="conteudo">
    <section class="ghero${heroSrc ? '' : ' bare'}">
      ${heroSrc ? `<img class="gh-bg${banner ? '' : ' blur'}" src="${esc(heroSrc)}" alt="" width="1600" height="517" fetchpriority="high" decoding="async">` : ''}
      <div class="wrap gh-in">
        <span class="gh-cover"${vtName(g)}>${coverArt(g, { sharp: true, lazy: false })}</span>
        <div class="gh-text">
          <p class="gh-k">${g.console ? `<span class="dot" style="background:${g.color}"></span>${esc(g.console)}<i aria-hidden="true"></i>` : ''}${g.verified ? '<span class="okk">Verificado pelo Shelfport</span>' : '<span class="warnk">Comunidade, não verificado</span>'}</p>
          <h1 class="gh-title">${esc(g.title)}</h1>
          <p class="gh-by">${plain(g.title) !== plain(g.name) ? `<b>${esc(g.name)}</b>, por` : 'Por'} <a href="https://github.com/${esc(owner)}">${esc(p ? p.port_authors : owner)}</a></p>
          <div class="cta left">
            <a class="button big" href="${APP}/releases/latest">Baixar o Shelfport</a>
            <a class="link-arrow go" href="${esc(gh)}">Ver no GitHub</a>
          </div>
          <p class="gh-how">${g.verified ? `No Shelfport, em <b>Instalar ports</b>: instala com um clique e confere a sua cópia.` : `No Shelfport, na aba <b>Comunidade</b>. Instalação experimental: só se confiar no projeto.`}</p>
        </div>
      </div>
    </section>
    ${stats.length ? `<ul class="stats gstats" style="--n:${stats.length}">${stats.map(stat).join('')}</ul>` : ''}
    ${body}
    <section class="wrap gsec gsheet" aria-label="Ficha">
      <dl>${sheet.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <p class="gl"><a href="${esc(gh)}">Ver no GitHub ↗</a><a href="${esc(gh)}/releases">Todas as versões ↗</a><a href="${esc(gh)}/issues">Relatar um problema no port ↗</a></p>
      ${artCredit(g.art)}
    </section>
    ${more.length ? row(`Mais de ${g.console}`, 'Do mesmo console.', more, { more: `todos.html?console=${encodeURIComponent(g.console)}`, moreLabel: `Ver os ${consoleCount}` }) : ''}
  </main>${foot(built)}`;
}

// ---- Build ----

const built = new Date().toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
mkdirSync(ART_DIR, { recursive: true });

const verified = [];
for (const p of catalog.ports) {
  const f = await facts(p);
  const c = consoleOf(p.family);
  verified.push({
    slug: p.id, page: `port-${p.id}.html`, verified: true, port: p, facts: f, repo: p.repo, name: p.port_name, game: p.title,
    console: c.name || p.family, color: c.color, description: f ? f.description : '', stars: f ? f.stars : 0, pushed: f ? f.pushed : 0, created: f ? f.created : 0,
    license: f ? f.license : '', owner: p.repo.split('/')[0],
  });
}
const verifiedRepos = new Set(verified.map((g) => g.repo.toLowerCase()));
const found = (await community()).filter((g) => !verifiedRepos.has(g.repo.toLowerCase()));
// Lures stay out of the site, as the program hides them.
const lured = await lures(found);
const others = found
  .filter((g) => !lured.has(g.repo.toLowerCase()))
  .map((g) => {
    const c = consoleOf(g.console);
    const slug = slugOf(g.repo);
    // A "game" that is a console's name is no game: the page goes by the port's name, with no art.
    const game = g.game && !isConsoleName(g.game) ? g.game : '';
    return { ...g, game, slug, page: `jogo-${slug.slice(3)}.html`, name: g.name.length > 3 && /[A-Z]/.test(g.name) ? g.name : pretty(g.name), console: c.name, color: c.color };
  });
const all = [...verified, ...others];
// What a card and a page are called: the game when it is known, the port otherwise.
for (const g of all) g.title = g.game || g.name;

// Art: the verified ports and the most watched first, so a capped run spends its lookups well. The
// heroes (the verified and the HEROES most watched) get full pictures.
const byWatch = [...others].sort((a, b) => trending(b) - trending(a));
const heroes = new Set([...verified, ...byWatch.slice(0, HEROES)]);
for (const g of [...verified, ...byWatch]) g.art = await pinned(g.slug, await art(g.slug, g.game || (g.fromList ? g.name : ''), heroes.has(g)));
writeFileSync(ART_INDEX, JSON.stringify(artIndex));

for (const g of all) writeFileSync(join(out, g.page), gamePage(g, all, built));
writeFileSync(join(out, 'ports.html'), discoverPage(all, built));
writeFileSync(join(out, 'todos.html'), allPage(all, built));
writeFileSync(join(out, 'novidades.html'), newsPage(all, built));
// The map search engines read (sent in Google Search Console): every page above, made again at each
// publication so it never lists a page that is gone.
const mapped = ['', 'en/', 'ports.html', 'todos.html', 'novidades.html', 'imprensa.html', ...new Set(all.map((g) => g.page))];
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${mapped.map((p) => `  <url><loc>${esc(SITE + encodeURI(p))}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${all.length} jogos (${verified.length} verificados, ${lured.size} iscas fora), ${all.filter((g) => g.art && g.art.cover).length} com capa, ${all.filter((g) => g.art && g.art.banner).length} com banner, ${all.filter((g) => g.art && [g.art.cover, g.art.banner].some((x) => x && x.full)).length} com imagem cheia; ${lookups} buscas de arte, ${upgrades} heróis melhorados`);
