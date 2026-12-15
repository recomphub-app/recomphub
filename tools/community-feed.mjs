// Feed da aba Comunidade. Roda no GitHub Actions a cada 2 horas (.github/workflows/community-feed.yml)
// com o token do repositório: faz as buscas que o Shelfport faria no PC de cada jogador e publica
// um arquivo só, na branch "feed". O app lê esse arquivo (community.rs, FEED_URL) e passa cada
// projeto pelos mesmos filtros das buscas dele; aqui só sai o que nunca serve (arquivado, fork
// pequeno). Uso: node tools/community-feed.mjs saida.json
//
// Os tópicos e as palavras incluem os do app (community.rs, SEARCHES e QUERIES) e mais alguns que
// o app não consegue buscar sem token.

import { writeFileSync } from 'node:fs';

const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT = process.argv[2] || 'community-feed.json';
const MIN_FORK_STARS = 20;

// [tópico, páginas por estrelas, páginas por atualização]
const TOPICS = [
  ['pc-port', 3, 2], ['native-port', 2, 1], ['game-port', 2, 1], ['n64recomp', 2, 1], ['xenonrecomp', 2, 1],
  ['rexglue', 2, 1], ['ps3recomp', 1, 1], ['ps2recomp', 1, 1], ['pc-ports', 1, 1], ['unofficial-port', 1, 1],
  ['xbox360-recomp', 1, 1], ['switch-recomp', 1, 1], ['ps1-recomp', 1, 1], ['native-pc-port', 1, 1],
  ['recompiled', 1, 1], ['recomp', 2, 1], ['static-recompilation', 1, 1],
];
// [busca, páginas por atualização, páginas por estrelas]
const QUERIES = [
  ['recomp in:name,description stars:>=5', 3, 2],
  ['recompilation in:description stars:>=5', 2, 1],
  ['recompiled in:name,description stars:>=5', 2, 1],
  ['"pc port" in:name,description stars:>=5', 2, 1],
  ['"native port" in:name,description stars:>=5', 1, 1],
  ['"native pc port" in:name,description stars:>=5', 1, 1],
  ['"static recompilation" in:description stars:>=5', 1, 1],
];
// Projetos novos ou mexidos há menos que isso têm as releases conferidas aqui.
const RELEASE_WINDOW = 45 * 86400;
const MAX_RELEASE_CHECKS = 450;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'shelfport-community-feed',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function api(url, tries = 4) {
  for (let t = 0; t < tries; t++) {
    const r = await fetch(url, { headers });
    if (r.ok) return r.json();
    if (r.status === 403 || r.status === 429) {
      const reset = Number(r.headers.get('x-ratelimit-reset') || 0) * 1000;
      const retry = Number(r.headers.get('retry-after') || 0) * 1000;
      const wait = Math.min(90000, Math.max(retry, reset - Date.now(), 15000));
      console.log(`limite (${r.status}), esperando ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    if (r.status === 404 || r.status === 451 || r.status === 422) return null;
    await sleep(3000);
  }
  return null;
}

const found = new Map(); // repo em minúsculas -> entrada

function keep(repo, source) {
  if (repo.archived || (repo.fork && repo.stargazers_count < MIN_FORK_STARS)) return;
  const key = repo.full_name.toLowerCase();
  const old = found.get(key);
  if (old) {
    if (!old.sources.includes(source)) old.sources.push(source);
    return;
  }
  found.set(key, {
    full_name: repo.full_name,
    name: repo.name,
    description: repo.description || '',
    stargazers_count: repo.stargazers_count,
    pushed_at: repo.pushed_at,
    created_at: repo.created_at,
    topics: repo.topics || [],
    fork: !!repo.fork,
    archived: false,
    sources: [source],
  });
}

// A busca do GitHub com token aceita 30 por minuto: uma a cada 2,2 segundos.
let searches = 0;
async function search(q, sort, page, source) {
  await sleep(2200);
  searches++;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q + ' archived:false')}&sort=${sort}&order=desc&per_page=100&page=${page}`;
  const r = await api(url);
  if (!r || !Array.isArray(r.items)) return 0;
  r.items.forEach((i) => keep(i, source));
  return r.items.length;
}

for (const [q, upd, stars] of QUERIES) {
  for (let p = 1; p <= upd; p++) if ((await search(q, 'updated', p, 'busca')) < 100) break;
  for (let p = 1; p <= stars; p++) if ((await search(q, 'stars', p, 'busca')) < 100) break;
}
for (const [t, stars, upd] of TOPICS) {
  const q = `topic:${t} fork:true`;
  for (let p = 1; p <= stars; p++) if ((await search(q, 'stars', p, 'tópico')) < 100) break;
  for (let p = 1; p <= upd; p++) if ((await search(q, 'updated', p, 'tópico')) < 100) break;
}
console.log(`${searches} buscas, ${found.size} projetos`);

// ---- Releases: as mesmas regras de community.rs (windows_rank, is_installer, pick) ----
const OTHER = ['linux', 'macos', 'mac-', '-mac', '_mac', 'osx', 'darwin', 'android', 'apk', 'appimage', 'flatpak', '-ios', '_ios',
  'arm64', 'aarch64', 'source', 'src.zip', 'symbols', 'pdb', 'debuginfo', 'switch', 'vita', 'web', 'wasm', 'steamdeck'];
const otherPlatform = (n) => OTHER.some((o) => n.includes(o));
const isInstaller = (n) => !otherPlatform(n) && (n.endsWith('.msi') || (n.endsWith('.exe') && (n.includes('setup') || n.includes('install'))));
function usableAsset(name) {
  const n = name.toLowerCase();
  if (isInstaller(n)) return true;
  if (n.endsWith('.exe')) return !otherPlatform(n);
  return (n.endsWith('.zip') || n.endsWith('.7z')) && !otherPlatform(n);
}

const now = Date.now() / 1000;
const age = (s) => (s ? now - Date.parse(s) / 1000 : Infinity);
const toCheck = [...found.values()]
  .filter((e) => age(e.pushed_at) < RELEASE_WINDOW || age(e.created_at) < RELEASE_WINDOW)
  .sort((a, b) => b.stargazers_count - a.stargazers_count)
  .slice(0, MAX_RELEASE_CHECKS);
let checked = 0;
for (const e of toCheck) {
  const list = await api(`https://api.github.com/repos/${e.full_name}/releases?per_page=10`, 2);
  if (!Array.isArray(list)) continue;
  checked++;
  const real = list.filter((r) => !r.draft);
  const usable = real.filter((r) => (r.assets || []).some((a) => usableAsset(a.name)));
  const picked = usable.find((r) => !r.prerelease) || usable[0];
  e.released = real.length > 0;
  e.latest_tag = picked ? picked.tag_name : real[0] ? real[0].tag_name : null;
}
console.log(`${checked} releases conferidas`);

const feed = { version: 1, generated_at: Math.floor(Date.now() / 1000), items: [...found.values()] };
writeFileSync(OUT, JSON.stringify(feed));
console.log(`gravado ${OUT}: ${feed.items.length} projetos`);
if (feed.items.length < 200) {
  console.error('Poucos projetos: algo deu errado nas buscas. O feed anterior fica no ar.');
  process.exit(1);
}
