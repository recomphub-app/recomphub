const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

let games = [];
let openId = null;
let tab = 'all';          // 'all', 'port', 'pc_game', 'community', or 'discover' (the catalog, from Adicionar)
let tagFilter = null;     // a tag (the player's, or the catalog's in Descobrir), or null
let search = '';
const progress = {};      // id -> { stage, done, total }
const filesResult = {};   // id -> last check after the player picked files

const STATUS_TEXT = {
  ready: 'Instalado',
  needs_files: 'Precisa de arquivos',
  not_installed: 'Não instalado',
  starting: 'Abrindo…',
  running: 'Jogando',
  installing: 'Instalando',
  missing: 'Programa não encontrado',
  needs_exe: 'Escolher programa',
  needs_copy: 'Escolher sua cópia',
  needs_emulator: 'Falta o emulador',
};

const IN_GAME = ['starting', 'running'];

// A game on a disk that is unplugged is not gone: that is what its card and page say.
const statusText = (g) => (g.drive_off ? 'Disco desconectado' : STATUS_TEXT[g.status] || '');

function sessionLength(g) {
  if (!g.session_started) return '';
  return playTime(Math.floor(Date.now() / 1000) - g.session_started).toLowerCase();
}

const $ = (sel) => document.querySelector(sel);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function versionLabel(tag) {
  return tag ? tag.replace(/^windows-/, '') : null;
}

function playTime(seconds) {
  if (!seconds) return 'Nunca jogado';
  if (seconds < 60) return 'Menos de 1 min';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

function lastPlayed(unix) {
  if (!unix) return '—';
  return new Date(unix * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

let toastTimer;
// A dialog that opens plays its entrance once; later redraws of its card stay still.
function popIn(el) {
  el.classList.add('pop');
  setTimeout(() => el.classList.remove('pop'), 450);
}

function toast(message, bad = false) {
  const t = $('#toast');
  t.textContent = message;
  t.className = bad ? 'toast bad' : 'toast';
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), bad ? 9000 : 4000);
}

async function call(cmd, args) {
  try {
    return await invoke(cmd, args);
  } catch (e) {
    toast(String(e), true);
    throw e;
  }
}

// ---- Game cases (decisão 90): each console's own box around the cover, the way it sits on a shelf ----
// Our own table and drawing; the idea comes from Boxshelf (GPL), no code of it is used.
// ratio = width / height of the front; side = the plastic seen on the spine; band = the strip the
// real covers print on top. pack: keep (moulded case), jewel (CD case), card (cardboard box), pc.
const CASES = {
  ps1:    { ratio: 1, pack: 'jewel', side: '#0b0b0e', band: null },
  ps2:    { ratio: .705, pack: 'keep', side: '#06070b', band: ['#10121a', '#e9ecf5', 'PS2'] },
  ps3:    { ratio: .787, pack: 'keep', side: '#101b2e', band: ['#0b0c0f', '#ffffff', 'PS3'] },
  ps4:    { ratio: .787, pack: 'keep', side: '#163ca3', band: ['#1e4fd6', '#ffffff', 'PS4'] },
  psp:    { ratio: .58, pack: 'keep', side: '#07070a', band: ['#0a0a0d', '#ffffff', 'PSP'] },
  gc:     { ratio: .712, pack: 'keep', side: '#0d0d11', band: ['#2a2a33', '#cfd0dc', 'GAMECUBE'] },
  wii:    { ratio: .711, pack: 'keep', side: '#d6d8dd', band: ['#ffffff', '#8b919c', 'Wii'] },
  wiiu:   { ratio: .711, pack: 'keep', side: '#156fa3', band: ['#1d8fd1', '#ffffff', 'Wii U'] },
  switch: { ratio: .62, pack: 'keep', side: '#a30b17', band: ['#d8101f', '#ffffff', 'SWITCH'] },
  xbox:   { ratio: .711, pack: 'keep', side: '#0a0a0a', band: ['#121212', '#7ac142', 'XBOX'] },
  x360:   { ratio: .711, pack: 'keep', side: '#11591a', band: ['#107c10', '#ffffff', 'XBOX 360'] },
  n64:    { ratio: 1.37, pack: 'card', side: '#1c1c20', band: null },
  nes:    { ratio: .72, pack: 'card', side: '#1c1c20', band: null },
  snes:   { ratio: 1.37, pack: 'card', side: '#1c1c20', band: null },
  gb:     { ratio: .9, pack: 'card', side: '#1c1c20', band: null },
  gbc:    { ratio: .9, pack: 'card', side: '#1c1c20', band: null },
  gba:    { ratio: .92, pack: 'card', side: '#1c1c20', band: null },
  nds:    { ratio: .9, pack: 'keep', side: '#1b1c20', band: ['#ffffff', '#2b2b2b', 'NINTENDO DS'] },
  '3ds':  { ratio: .9, pack: 'keep', side: '#dcdde2', band: ['#ffffff', '#d40f2a', 'NINTENDO 3DS'] },
  md:     { ratio: .71, pack: 'keep', side: '#060606', band: null },
  sms:    { ratio: .71, pack: 'keep', side: '#060606', band: null },
  gg:     { ratio: .8, pack: 'card', side: '#1c1c20', band: null },
  pce:    { ratio: .85, pack: 'keep', side: '#0b0b0e', band: null },
  dc:     { ratio: 1, pack: 'jewel', side: '#d9d9de', band: null },
  pc:     { ratio: .667, pack: 'pc', side: '#0b0b0e', band: null },
};
// The real box scans already carry the console's strip; a second one would be drawn over it.
const PRINTED = ['downloaded', 'own_files', 'custom', 'profile'];

const caseOf = (g) => (g.kind === 'emulated' && g.system && CASES[g.system]) || CASES.pc;
const boxesOn = () => {
  const l = (profiles && profiles.active && profiles.active.look) || {};
  return l.boxes !== false && !l.list;
};

function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// A game with no picture still gets a cover of its own: a colour and one of four patterns picked
// by its name, the name set large. HTML, so the text stays sharp at any size.
function genCover(g, sys, logo) {
  const h = seedOf(g.title || g.id);
  return `
    <div class="gen-cover m${h % 4}" style="--a:${h % 160 + 10}deg;--x:${h % 70 + 15}%;--gh:${h % 360}">
      ${logo ? `<img class="gen-logo" src="${esc(logo)}" alt="">` : ''}
      <span class="gen-title">${esc(g.title)}</span>
      <span class="gen-sys">${esc(sys)}</span>
    </div>`;
}

// The case. `face` adds the back (the game page turns it over).
function boxHtml(g, { back = '', flipped = false } = {}) {
  const c = caseOf(g);
  const svg = g.cover && g.cover.startsWith('data:image/svg');
  const art = g.cover && !svg;
  const band = c.band && !(art && PRINTED.includes(g.cover_source)) ? c.band : null;
  const sys = g.kind === 'emulated' ? g.family : g.kind === 'port' ? `Port de ${g.family}` : g.kind === 'community' ? 'Port da comunidade' : g.family || 'PC';
  const inner = art
    ? `<img class="gbox-img" src="${esc(g.cover)}" alt="" decoding="async" loading="lazy">`
    : genCover(g, sys, svg ? g.cover : g.icon);
  return `
    <div class="gbox pack-${c.pack}${c.ratio >= 1 ? ' wide' : ''}${c.ratio < .62 ? ' tall' : ''}${back ? ' two-sided' : ''}${back && flipped ? ' flipped' : ''}" style="--ratio:${c.ratio};--side:${c.side}${band ? `;--bb:${band[0]};--bf:${band[1]}` : ''}">
      <div class="gbox-front">
        ${band ? `<div class="gbox-band"><span>${esc(band[2])}</span></div>` : ''}
        <div class="gbox-art">${inner}</div>
        <i class="gbox-glare"></i>
      </div>
      <div class="gbox-spine"><span>${esc(g.title)}</span></div>
      <div class="gbox-edge"></div>
      ${back}
    </div>`;
}

// The art sits in a case of another shape (a square picture in a DVD case): shown whole over a
// blurred copy of itself instead of cut.
function fitArt(img) {
  const box = img.closest('.gbox-art');
  if (!box || !img.naturalWidth) return;
  const want = box.clientWidth / Math.max(1, box.clientHeight);
  const have = img.naturalWidth / img.naturalHeight;
  const loose = Math.abs(have - want) / want > 0.2;
  box.classList.toggle('loose', loose);
  if (loose && !box.querySelector('.gbox-img-bg')) {
    const bg = img.cloneNode();
    bg.className = 'gbox-img-bg';
    box.prepend(bg);
  }
}
document.addEventListener('load', (e) => {
  if (e.target && e.target.classList && e.target.classList.contains('gbox-img')) fitArt(e.target);
}, true);

// The back of the case on the game page: what the player and the game have done, set like the
// back of a real box.
function boxBackHtml(g) {
  const photo = backArt[g.id];
  if (photo) {
    return `
    <div class="gbox-back photo">
      <img class="gbox-back-img" src="${esc(photo)}" alt="">
      <div class="gbox-back-strip"><b>${esc(g.title)}</b>
        <span>${playTime(g.total_seconds)} · ${g.play_count || 0}× · ${esc(completionLabel(completionOf(g)))}</span></div>
    </div>`;
  }
  const m = metaCache[g.id];
  const blurb = m && m.summary ? m.summary : g.description || '';
  const c = caseOf(g);
  const origin = g.kind === 'emulated' ? `Emulado: ${g.family}` : g.kind === 'port' ? `Port ${g.port_name}`
    : g.kind === 'community' ? `Port da comunidade ${g.port_name}` : g.store || 'Jogo de PC';
  const known = m && typeof m === 'object' && !m.error;
  const facts = [
    ['Tempo de jogo', playTime(g.total_seconds)],
    ['Vezes jogado', g.play_count || 0],
    ['Última vez', lastPlayed(g.last_played)],
    ['Estado', esc(completionLabel(completionOf(g)))],
  ];
  if (known && m.released) facts.push(['Lançamento', new Date(m.released * 1000).getFullYear()]);
  if (known && m.genres && m.genres.length) facts.push(['Gênero', esc(m.genres.slice(0, 2).join(', '))]);
  if (g.version) facts.push(['Versão', esc(g.version)]);
  if (g.gone) facts.push(['Projeto', 'fora do GitHub']);
  return `
    <div class="gbox-back"${c.band ? ` style="--bb:${c.band[0]};--bf:${c.band[1]}"` : ''}>
      ${c.band ? `<div class="gbox-band"><span>${esc(c.band[2])}</span></div>` : ''}
      <div class="gbox-back-body">
        <b class="gbox-back-title">${esc(g.title)}</b>
        ${blurb ? `<p>${esc(blurb.length > 320 ? `${blurb.slice(0, 317).trimEnd()}…` : blurb)}</p>` : ''}
        <dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <span class="gbox-back-foot">${esc(origin)}</span>
      </div>
    </div>`;
}

// The lists carry a small copy of each cover; the game page asks for the whole picture once and
// keeps it while the small one stays the same.
const fullCover = {};   // id -> { small, whole }

function wholeCover(g) {
  if (!g.cover || g.cover.startsWith('data:image/svg')) return g;
  const have = fullCover[g.id];
  if (have && have.small === g.cover) return have.whole ? { ...g, cover: have.whole } : g;
  const rec = (fullCover[g.id] = { small: g.cover, whole: null });
  invoke('game_cover', { id: g.id }).then((url) => {
    if (!url || fullCover[g.id] !== rec || url === rec.small) return;
    rec.whole = url;
    if (openId !== g.id) return;
    document.querySelectorAll('#detail .box-stage .gbox-img, #detail .box-stage .gbox-img-bg').forEach((img) => { img.src = url; });
  }).catch(() => {});
  return g;
}

// The back of the case as a picture the player chose (Imagem do verso), asked for once per game.
const backArt = {};   // id -> picture, or null when there is none

function loadBack(g) {
  if (backArt[g.id] !== undefined) return;
  backArt[g.id] = null;
  invoke('game_back', { id: g.id }).then((url) => {
    if (!url) return;
    backArt[g.id] = url;
    document.querySelectorAll(`.card[data-id="${CSS.escape(g.id)}"] .gbox-back`).forEach((b) => { b.outerHTML = boxBackHtml(g); });
    if (openId === g.id) render();
  }).catch(() => {});
}

// Which game pages show the back; the page is drawn again as its parts arrive.
const boxFlipped = {};

function flipBox() {
  const b = document.querySelector('#detail .gbox.two-sided');
  if (!b || !openId) return false;
  boxFlipped[openId] = !boxFlipped[openId];
  tvSound('flip');
  b.classList.toggle('flipped', boxFlipped[openId]);
  const label = b.classList.contains('flipped') ? 'Ver a frente' : 'Virar a caixa';
  const btn = document.querySelector('#detail .cover-actions [data-act="box-flip"]');
  if (btn) btn.textContent = label;
  const circle = document.querySelector('#detail .stage-circle[data-act="box-flip"]');
  if (circle) {
    // Through the dictionary, as the page's own text: the attributes are set by hand here.
    const said = window.i18n ? i18n.t(label) : label;
    circle.setAttribute('aria-label', said);
    circle.title = said;
    circle.setAttribute('aria-pressed', String(b.classList.contains('flipped')));
  }
  return true;
}

// On the shelf a case turns over where it stands (the corner button, F, or Y on the controller).
// The back is only built the first time it is asked for.
const shelfFlipped = {};
const FLIP_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15"/><path d="M4 20v-5h5"/></svg>';

function flipCard(card) {
  const g = card && games.find((x) => x.id === card.dataset.id);
  const box = card && card.querySelector('.shelf-slot .gbox');
  if (!g || !box || !g.in_library) return false;
  if (!box.querySelector('.gbox-back')) {
    box.insertAdjacentHTML('beforeend', boxBackHtml(g));
    box.classList.add('two-sided');
    void box.offsetWidth;   // the back is in place before the turn starts
  }
  const on = !box.classList.contains('flipped');
  box.classList.toggle('flipped', on);
  shelfFlipped[g.id] = on;
  tvSound('flip');
  const btn = card.querySelector('.gbox-flip');
  if (btn) btn.title = `${on ? 'Ver a frente' : 'Virar a caixa'} (F)`;
  if (on) backMeta(g.id);
  if (on) loadBack(g);
  return true;
}

// The year, the genre and the summary for a back turned before the game page was ever opened.
async function backMeta(id) {
  if (metaCache[id] !== undefined || !coverKeys()) return;
  try {
    const m = await invoke('game_meta', { id, term: null, again: false });
    if (metaCache[id] === undefined) metaCache[id] = m;
  } catch {
    return;
  }
  const g = games.find((x) => x.id === id);
  if (!g) return;
  document.querySelectorAll(`.card[data-id="${CSS.escape(id)}"] .gbox-back`).forEach((b) => { b.outerHTML = boxBackHtml(g); });
}

// The corner button never opens the game under it.
document.addEventListener('click', (e) => {
  const f = e.target.closest && e.target.closest('.gbox-flip');
  if (!f) return;
  e.stopPropagation();
  e.preventDefault();
  flipCard(f.closest('.card'));
}, true);

// The card read aloud: the game, where it runs, what state it is in.
function cardLabel(g) {
  const where = g.kind === 'port' ? `port de ${g.family}` : g.family || 'PC';
  return `${g.title}, ${where}, ${g.update_available ? 'atualização disponível' : statusText(g)}`;
}

// What is said under a case: only what matters right now. The rest is on the back.
function shelfLine(g) {
  if (g.status === 'running') return ['live', `Jogando há ${sessionLength(g)}`];
  if (!g.in_library) return ['', `Port ${esc(g.port_name)}`];
  if (g.update_available) return ['live', 'Atualização disponível'];
  if (g.status !== 'ready') return ['warn', statusText(g)];
  return ['', `${g.hidden ? 'Oculto · ' : ''}${g.total_seconds ? playTime(g.total_seconds) : 'Ainda não jogado'}`];
}

function coverHtml(g) {
  if (!g.cover && g.icon) {
    return `<div class="cover"><div class="iconcover"><img src="${g.icon}" alt=""><span>${esc(g.title)}</span></div></div>`;
  }
  if (!g.cover) return `<div class="cover"><div class="placeholder">${esc(g.title)}</div></div>`;
  const contain = g.cover.startsWith('data:image/svg') ? ' contain' : '';
  return `<div class="cover${contain}"><img src="${g.cover}" alt=""></div>`;
}

let settings = { show_hidden: false, store_import: true, version: '' };

function chips(g) {
  let html = g.favorite ? '<span class="chip fav" title="Favorito">★</span>' : '';
  html += `<span class="chip family">${esc(g.family)}</span>`;
  if (g.hidden) html += '<span class="chip family">Oculto</span>';
  html += `<span class="chip ${g.status}">${statusText(g)}</span>`;
  if (g.update_available) html += `<span class="chip update">Atualização</span>`;
  return html;
}

// A tab for each store; one with no games stays out of the way.
const STORE_TABS = ['steam', 'epic', 'gog'];
// The game's store as a tab: GameView.store carries the store's name ("Steam", "Epic Games", "GOG").
const STORE_KEYS = { Steam: 'steam', 'Epic Games': 'epic', GOG: 'gog' };
const storeTab = (g) => (g.store ? STORE_KEYS[g.store] || g.store.toLowerCase() : null);

// Library tabs show what the player has; the catalog (Adicionar > Instalar um port) shows the other ports.
function inTab(g, t = tab) {
  if (t === 'discover') return g.kind === 'port' && !g.in_library;
  if (!g.in_library) return false;
  if (g.hidden && !settings.show_hidden) return false;
  if (t === 'port') return g.kind === 'port' || g.kind === 'community';
  if (t === 'emu') return g.kind === 'emulated';
  if (STORE_TABS.includes(t)) return storeTab(g) === t;
  if (t === 'pc_game') return g.kind === 'pc_game';
  return t === 'all';
}

// The tabs show how many games each one has.
function markTabs() {
  document.querySelectorAll('#tabs button[data-tab]').forEach((b) => {
    const t = b.dataset.tab;
    const n = t === 'community' ? (communityData ? communityData.items.length : null) : games.filter((g) => inTab(g, t)).length;
    const look = (profiles && profiles.active && profiles.active.look) || {};
    b.hidden = (look.hidden_tabs || []).includes(t) || (t !== 'all' && t !== 'community' && !n && tab !== t);
    if (!b.dataset.label) b.dataset.label = b.textContent;
    b.innerHTML = `${esc(b.dataset.label)}${n === null ? '' : ` <span class="count">${n}</span>`}`;
    b.classList.toggle('on', t === tab);
  });
}

// A dropdown filter: [label, current value, options as [value, text], on change].
function selectHtml(id, label, current, options) {
  return `<label class="filter">${label}
    <select id="${id}">${options.map(([v, text]) =>
      `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
}

// Favorites first, then the most recently played (as Ports Launcher), then by name.
function libraryOrder(a, b) {
  if (tab === 'discover') return a.title.localeCompare(b.title, 'pt-BR');
  return (b.favorite - a.favorite)
    || ((b.last_played || 0) - (a.last_played || 0))
    || a.title.localeCompare(b.title, 'pt-BR');
}

const tagsOf = (g) => (tab === 'discover' ? g.catalog_tags : tab === 'emu' ? [g.family] : tab === 'pc_game' ? [g.store ? g.family : 'Sem loja'] : g.tags);

function matchesSearch(g) {
  if (!search) return true;
  const hay = [g.title, g.port_name, g.family, ...g.tags, ...g.catalog_tags].join(' ').toLowerCase();
  return search.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function visibleGames() {
  return games
    .filter((g) => inTab(g) && matchesSearch(g) && (!tagFilter || tagsOf(g).includes(tagFilter)))
    .sort(libraryOrder);
}

function renderTabs() {
  markTabs();
  const shown = games.filter((g) => inTab(g));
  const tags = [...new Set(shown.flatMap(tagsOf))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (tagFilter && !tags.includes(tagFilter)) tagFilter = null;
  const discover = tab === 'discover';
  const count = (t) => shown.filter((g) => tagsOf(g).includes(t)).length;
  const byConsole = discover || tab === 'emu';
  $('#tagbar').innerHTML = tags.length > (tab === 'pc_game' ? 1 : 0) ? selectHtml('tag-select', byConsole ? 'Console' : tab === 'pc_game' ? 'Loja' : 'Etiqueta', tagFilter || '',
    [['', byConsole ? 'Todos' : 'Todas'], ...tags.map((t) => [t, `${t} (${count(t)})`])]) : '';
  const sel = $('#tag-select');
  if (sel) sel.addEventListener('change', () => { tagFilter = sel.value || null; render(); });
  renderShelfTabs();
}

// Prateleiras: each label the player gave their games is a shelf of its own beside the tabs.
function renderShelfTabs() {
  const bar = $('#tabs');
  bar.querySelectorAll('.tab-shelf').forEach((b) => b.remove());
  const mine = {};
  for (const g of games) {
    if (!g.in_library || (g.hidden && !settings.show_hidden)) continue;
    for (const t of g.tags || []) mine[t] = (mine[t] || 0) + 1;
  }
  const names = Object.keys(mine).sort((a, b) => mine[b] - mine[a] || a.localeCompare(b, 'pt-BR')).slice(0, 8);
  const here = tab === 'all' && tagFilter && mine[tagFilter] ? tagFilter : null;
  for (const t of names) {
    const b = document.createElement('button');
    b.className = `tab-shelf${here === t ? ' on' : ''}`;
    b.title = `Prateleira: ${t}`;
    b.innerHTML = `${esc(t)} <span class="count">${mine[t]}</span>`;
    b.addEventListener('click', () => {
      tagFilter = here === t ? null : t;
      tab = 'all';
      render();
    });
    bar.appendChild(b);
  }
  const all = bar.querySelector('[data-tab="all"]');
  if (all && here) all.classList.remove('on');
}

// On top of the library: the profile's wide picture, a greeting and "Continuar jogando" with the
// game played last (and the note left on it).
function renderLibHero() {
  const el = $('#lib-hero');
  if (!el) return;
  const p = profiles && profiles.active;
  const l = (p && p.look) || {};
  const last = p && games.filter((g) => g.in_library && !g.hidden && g.last_played && !['not_installed', 'missing'].includes(g.status))
    .sort((a, b) => b.last_played - a.last_played)[0];
  const art = p && (p.banner || (last && (last.background || last.cover)));
  if (!p || l.banner_home === false || (!art && !last)) {
    el.innerHTML = '';
    el.className = '';
    return;
  }
  const h = new Date().getHours();
  const hello = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  el.className = 'lib-hero';
  el.innerHTML = `
    ${art ? `<div class="lib-hero-art" style="background-image:url('${art}');background-position:${p.banner ? bannerPos(p) : 'center'}"></div>` : ''}
    <div class="lib-hero-who">${avatar(p, true)}<div><span class="hello">${hello},</span><b>${esc(p.name)}</b></div></div>
    ${last ? `
      <div class="lib-hero-go">
        <span class="go-label">Continuar jogando</span>
        <b>${esc(last.title)}</b>
        ${last.resume ? `<p>“${esc(last.resume.text)}”</p>` : `<p class="muted">Última vez ${lastPlayed(last.last_played)}</p>`}
        <div class="row">
          <button class="primary" data-hero="play" ${last.status === 'ready' || last.status === 'running' ? '' : 'disabled'}>${last.status === 'running' ? 'Mostrar o jogo' : 'Jogar'}</button>
          <button class="ghost" data-hero="open">Ver o jogo</button>
        </div>
      </div>` : ''}`;
  const play = el.querySelector('[data-hero="play"]');
  if (play) {
    play.addEventListener('click', async () => {
      await call('play', { id: last.id });
      setGame(await call('get_game', { id: last.id }));
    });
  }
  const open = el.querySelector('[data-hero="open"]');
  if (open) open.addEventListener('click', () => openGame(last.id));
}

// ---- Início (decisões 103 e 116) ----
// The library opens as a real shelf: every game stands as a case seen by its spine, the chosen one
// turns to face the room, and the room (light, shelf, button) takes the colours of its art. Our
// own drawing.
const HOME_MAX = 24;
const ROW_ARROW = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
let homeFocusId = null;
let homeSig = '';
let homeArtSeq = 0;
let homeSeen = false;   // the cases slide onto the shelf once, when the program opens

function homeGames() {
  const pool = games.filter((g) => g.in_library && !g.hidden);
  const played = pool.filter((g) => g.last_played).sort((a, b) => b.last_played - a.last_played);
  const rest = pool.filter((g) => !g.last_played)
    .sort((a, b) => (b.favorite - a.favorite) || ((realArt(b) ? 1 : 0) - (realArt(a) ? 1 : 0)) || a.title.localeCompare(b.title, 'pt-BR'));
  return [...played, ...rest].slice(0, HOME_MAX);
}

function homeOn() {
  const p = profiles && profiles.active;
  const l = (p && p.look) || {};
  return !openId && !tvOn && tab !== 'discover' && tab !== 'community' && l.banner_home !== false && games.some((g) => g.in_library && !g.hidden);
}

const homeReady = (g) => g.status === 'ready' || g.status === 'running';
const homeWide = (g) => (g.background && !g.background.startsWith('data:image/svg') ? g.background : null);
// The wide art of a game: the profile's own background, else the banner already downloaded.
function homeBanner(g) {
  const m = metaCache[g.id];
  return homeWide(g) || (m && m.banner && !m.banner.startsWith('data:image/svg') ? m.banner : null);
}
const homeCover = (g) => (g.cover && !g.cover.startsWith('data:image/svg') ? g.cover : null);

// A game's own colours, read from its art: h is the hue it shows most, h2 the strongest one away
// from it; c and c2 say how vivid they are. With no art, a hue picked by the name.
// Kept between runs, so the shelf opens already painted.
const homeColors = new Map((() => { try { return JSON.parse(localStorage.getItem('shelfport-home-colors') || '[]'); } catch { return []; } })());
let homeReading = Promise.resolve();   // one picture at a time: the wide ones are big
const homeColorKey = (g) => { const u = homeCover(g) || homeWide(g) || ''; return `${g.id}:${u.length}:${u.slice(-24)}`; };
function homeOwnColor(g) {
  const h = seedOf(g.title || g.id) % 360;
  return { h, c: .11, h2: (h + 50) % 360, c2: .13 };
}
function homeColorOf(g) {
  const key = homeColorKey(g);
  if (homeColors.has(key)) return Promise.resolve(homeColors.get(key));
  homeReading = homeReading.then(() => homeColors.get(key) || homeReadArt(g, key));
  return homeReading;
}
async function homeReadArt(g, key) {
  let out = homeOwnColor(g);
  const src = homeCover(g) || homeWide(g);
  if (src) {
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = cv.height = 48;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const small = await createImageBitmap(img, { resizeWidth: 48, resizeHeight: 48 });
      cx.drawImage(small, 0, 0);
      small.close();
      out = homeReadColors(cx.getImageData(0, 0, 48, 48).data) || out;
    } catch { /* unreadable picture: the colour of the name stays */ }
  }
  homeColors.set(key, out);
  try { localStorage.setItem('shelfport-home-colors', JSON.stringify([...homeColors].slice(-200))); } catch { /* only a cache */ }
  return out;
}
function homeReadColors(d) {
  const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const bins = Array.from({ length: 24 }, () => ({ w: 0, c: 0, x: 0, y: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [lin(d[i]), lin(d[i + 1]), lin(d[i + 2])];
    // sRGB to Oklab
    const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b);
    const m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b);
    const s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
    const light = .2105 * l + .7936 * m - .0041 * s;
    const A = 1.978 * l - 2.4286 * m + .4506 * s;
    const B = .0259 * l + .7828 * m - .8087 * s;
    const c = Math.hypot(A, B);
    if (light < .2 || c < .025) continue;
    const bin = bins[Math.floor((Math.atan2(B, A) / Math.PI * 180 + 360) % 360 / 15)];
    const w = c * c;
    bin.w += w; bin.c += c * w; bin.x += A / c * w; bin.y += B / c * w;
  }
  const hue = (k) => (Math.atan2(k.y, k.x) / Math.PI * 180 + 360) % 360;
  const first = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (!first.w) return null;
  const h = hue(first);
  const vivid = first.c / first.w;
  // A dark yellow turns to mustard: the room goes amber and the yellow stays for the light.
  if (h > 65 && h < 118) return { h: 48, c: Math.min(.12, Math.max(.075, vivid)), h2: 92, c2: .17 };
  const far = bins.filter((k) => k.w && Math.abs(((hue(k) - h + 540) % 360) - 180) > 50);
  const second = far.length ? far.reduce((a, b) => (b.w > a.w ? b : a)) : first;
  return { h, c: Math.min(.17, Math.max(.07, vivid * 1.1)), h2: hue(second), c2: Math.min(.18, Math.max(.11, second.c / second.w * 1.2)) };
}
function homePaint(el, p) {
  // The hue turns by the short way round.
  const near = (name, to) => {
    const from = parseFloat(el.style.getPropertyValue(name));
    return Number.isNaN(from) ? to : from + ((to - from) % 360 + 540) % 360 - 180;
  };
  el.style.setProperty('--h', near('--h', p.h).toFixed(1));
  el.style.setProperty('--h2', near('--h2', p.h2).toFixed(1));
  el.style.setProperty('--c', p.c.toFixed(3));
  el.style.setProperty('--c2', p.c2.toFixed(3));
}

// The case: the front and the spine. Cartridge boxes and CD cases are shorter than the others.
const HOME_SYS = { ps1: 'PS1', n64: 'N64', nes: 'NES', snes: 'SNES', gb: 'GB', gbc: 'GBC', gba: 'GBA', md: 'MD', sms: 'SMS', gg: 'GG', pce: 'PCE', dc: 'DC', gc: 'GC', switch: 'Switch', x360: 'X360', nds: 'DS', '3ds': '3DS' };
function homeSpineMark(g) {
  if (g.kind === 'emulated') return HOME_SYS[g.system] || (CASES[g.system] && CASES[g.system].band ? CASES[g.system].band[2] : g.family || '');
  if (g.kind === 'port' || g.kind === 'community') return 'Port';
  return g.family || 'PC';
}
function homeCaseHtml(g) {
  const r = caseOf(g).ratio;
  const cover = homeCover(g);
  const wide = cover ? null : homeWide(g);   // no cover: a piece of its wide art, with the name on it
  const art = cover || wide;
  const logo = art ? null : g.cover || g.icon;
  const place = g.kind === 'port' ? `Port de ${g.family}` : g.kind === 'community' ? 'Port da comunidade' : g.family || 'PC';
  return `<button class="home-tile" role="option" data-id="${esc(g.id)}" aria-label="${esc(g.title)}" title="${esc(g.title)}" style="--r:${r};--s:${r > 1.2 ? .66 : r >= .85 ? .8 : 1}">
    <span class="home-case">
      <span class="home-front">${cover ? `<img src="${esc(cover)}" alt="" decoding="async">`
        : `${wide ? `<img src="${esc(wide)}" alt="" decoding="async">` : ''}<span class="home-plain${wide ? ' over' : ''}">${logo ? `<img src="${esc(logo)}" alt="">` : ''}<b>${esc(g.title)}</b><i>${esc(place)}</i></span>`}</span>
      <span class="home-spine${art ? ' pic' : ''}">${art ? `<img src="${esc(art)}" alt="" decoding="async">` : ''}<b>${esc(g.title)}</b><i>${esc(homeSpineMark(g))}</i></span>
    </span>
  </button>`;
}

// Behind a game with no wide art: the covers of the shelf, as posters on the wall.
function homeWallHtml(list) {
  const covers = list.map(homeCover).filter((u, i, all) => u && all.indexOf(u) === i);
  if (covers.length < 4) return '';
  return Array.from({ length: 28 }, (_, i) => `<img src="${esc(covers[(i * 5 + (i / 7 | 0)) % covers.length])}" alt="" decoding="async" loading="lazy">`).join('');
}

function renderHome() {
  const el = $('#home');
  if (!el) return false;
  const on = homeOn();
  document.body.classList.toggle('home-on', on);
  el.hidden = !on;
  if (!on) {
    homeSig = '';
    return false;
  }
  const list = homeGames();
  if (!list.some((g) => g.id === homeFocusId)) homeFocusId = list[0].id;
  const sig = list.map((g) => [g.id, g.title, g.status, homeColorKey(g), (g.cover || '').length, g.last_played || 0].join(':')).join('|');
  if (sig !== homeSig) {
    homeSig = sig;
    const was = el.querySelector('.home-row');
    const at = was ? was.scrollLeft : 0;
    el.innerHTML = `
      <div class="home-wall" aria-hidden="true">${homeWallHtml(list)}</div>
      <div class="home-art" aria-hidden="true"></div>
      <div class="home-art" aria-hidden="true"></div>
      <div class="home-scrim" aria-hidden="true"></div>
      <div class="home-info"></div>
      <div class="home-row${homeSeen ? '' : ' first'}" role="listbox" aria-label="Jogados há pouco" aria-orientation="horizontal">${list.map(homeCaseHtml).join('')}</div>
      <div class="home-board">
        <button class="home-all" data-all="1">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>
          <span>Toda a estante</span>
        </button>
        <span class="home-nav" hidden><button data-step="-1" aria-label="Jogos anteriores" title="Jogos anteriores">${ROW_ARROW('M15 5l-7 7 7 7')}</button><button data-step="1" aria-label="Próximos jogos" title="Próximos jogos">${ROW_ARROW('M9 5l7 7-7 7')}</button></span>
      </div>`;
    homeSeen = true;
    bindHome(el);
    el.querySelector('.home-row').scrollLeft = at;
    const tiles = [...el.querySelectorAll('.home-tile')];
    list.forEach((g, i) => {
      tiles[i].style.setProperty('--i', i);
      homePaint(tiles[i], homeColors.get(homeColorKey(g)) || homeOwnColor(g));
      homeColorOf(g).then((p) => {
        homePaint(tiles[i], p);
        if (g.id === homeFocusId && tiles[i].isConnected) homeRoom(p);
      });
    });
  }
  homeShow(false);
  return true;
}

// The room and the page under it take the colours of the game in focus.
function homeRoom(p) {
  homePaint($('#home'), p);
  homePaint(document.body, p);
}

function homeShow(animate) {
  const el = $('#home');
  const g = games.find((x) => x.id === homeFocusId);
  if (!el || !g) return;
  el.querySelectorAll('.home-tile').forEach((t) => {
    const on = t.dataset.id === homeFocusId;
    t.classList.toggle('on', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  homeRoom(homeColors.get(homeColorKey(g)) || homeOwnColor(g));
  const info = el.querySelector('.home-info');
  const key = [g.id, g.title, g.status, g.total_seconds, g.last_played, g.resume ? g.resume.text : ''].join(':');
  if (info.dataset.key !== key) {
    info.dataset.key = key;
    const meta = [
      g.status === 'running' ? 'Jogando agora' : '',
      g.total_seconds ? `${playTime(g.total_seconds)} jogadas` : 'Ainda não jogado',
      g.last_played ? `última vez ${lastPlayed(g.last_played)}` : '',
      g.kind === 'emulated' || g.store ? g.family : '',
    ].filter(Boolean);
    const ready = homeReady(g);
    info.innerHTML = `
      <h2 class="home-title${g.title.length > 18 ? ' long' : ''}">${esc(g.title)}</h2>
      <p class="home-meta">${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</p>
      ${g.resume ? `<p class="home-note">“${esc(g.resume.text)}”</p>` : ''}
      <div class="home-actions">
        <button class="home-play" data-home="${ready ? 'play' : 'open'}">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ready ? '<path d="M8 5.5v13l10.5-6.5z"/>' : '<path d="M5 12h14M13 6l6 6-6 6"/>'}</svg>
          ${g.status === 'running' ? 'Mostrar o jogo' : ready ? 'Jogar' : 'Preparar o jogo'}
        </button>
        ${ready ? '<button class="home-more" data-home="open">Ver o jogo</button>' : ''}
      </div>`;
    if (animate) {
      info.classList.remove('swap');
      void info.offsetWidth;
      info.classList.add('swap');
    }
    info.querySelectorAll('[data-home]').forEach((b) => b.addEventListener('click', () => homeAct(g.id, b.dataset.home)));
  }
  homeArtTo(g);
}

// The art changes only once the new picture is decoded, so it never flashes half-drawn. The
// downloaded banner is read when the game is chosen; the art before it stays until it arrives.
let homeBack = '';
let homeWait = null;
function homeArtTo(g) {
  clearTimeout(homeWait);
  const m = metaCache[g.id];
  if (!homeBanner(g) && g.in_library && (m === undefined || m === 'loading')) {
    const again = () => {
      const now = games.find((x) => x.id === g.id);
      if (now && homeFocusId === g.id && homeOn()) homeArtShow(now);
    };
    // Walking along the shelf reads only where it stops.
    homeWait = setTimeout(() => {
      homeWait = setTimeout(again, 1200);   // a slow search: the cover meanwhile
      if (metaCache[g.id] === undefined) loadMeta(g.id).then(again);
    }, 110);
    if (document.querySelector('#home .home-art.on')) return;
  }
  homeArtShow(g);
}
function homeArtShow(g) {
  const el = $('#home');
  const layers = el ? [...el.querySelectorAll('.home-art')] : [];
  if (layers.length < 2) return;
  const wide = homeBanner(g);
  const url = wide || homeCover(g) || '';
  const soft = !wide;
  const front = layers.find((l) => l.classList.contains('on')) || null;
  const seq = ++homeArtSeq;
  if (front && front.dataset.url === url) return;
  const swap = () => {
    if (seq !== homeArtSeq) return;
    el.classList.toggle('no-wide', soft);
    el.classList.toggle('no-art', !url);
    homeBack = url;
    renderBackdrop();
    const next = front === layers[0] ? layers[1] : layers[0];
    next.dataset.url = url;
    next.style.backgroundImage = url ? `url("${url}")` : '';
    next.classList.toggle('soft', soft);
    next.classList.remove('on');
    void next.offsetWidth;
    if (url) next.classList.add('on');
    if (front) front.classList.remove('on');
  };
  if (!url) return swap();
  const img = new Image();
  img.src = url;
  (img.decode ? img.decode() : Promise.resolve()).then(swap, swap);
}

async function homeAct(id, what) {
  const g = games.find((x) => x.id === id);
  if (!g) return;
  if (what === 'play' && homeReady(g)) {
    await call('play', { id });
    setGame(await call('get_game', { id }));
  } else {
    openGame(id);
  }
}

function homeFocus(id) {
  if (!id || id === homeFocusId) return;
  const row = document.querySelector('#home .home-row');
  const tiles = [...row.querySelectorAll('.home-tile')];
  const i = tiles.findIndex((t) => t.dataset.id === id);
  // A case that is neither opening nor closing tells how wide a spine is.
  const still = tiles.find((t) => !t.classList.contains('on') && t.dataset.id !== id);
  const step = still ? still.offsetWidth + parseFloat(getComputedStyle(row).columnGap) : 0;
  homeFocusId = id;
  homeShow(true);
  // Only when the chosen case would not fit: the shelf slides just enough, with a neighbour in sight.
  const left = parseFloat(getComputedStyle(row).paddingLeft) + i * step;
  const right = left + tiles[i].querySelector('.home-case').offsetWidth + 100;
  let to = row.scrollLeft;
  if (left - step < to) to = Math.max(0, left - step * 1.6);
  else if (right + step > to + row.clientWidth) to = right + step * 1.6 - row.clientWidth;
  // After the controller's own scrollIntoView, which still sees the case closed.
  if (to !== row.scrollLeft) requestAnimationFrame(() => row.scrollTo({ left: to, behavior: motionOn() ? 'smooth' : 'instant' }));
}

function homeToShelf() {
  const tabs = $('#tabs');
  if (tabs) tabs.scrollIntoView({ block: 'start', behavior: motionOn() ? 'smooth' : 'auto' });
  const first = document.querySelector('#grid .card, #lib-emu [tabindex="0"], #lib-emu button');
  if (first) setTimeout(() => first.focus({ preventScroll: true }), motionOn() ? 350 : 0);
}

function bindHome(el) {
  const tiles = () => [...el.querySelectorAll('.home-tile')];
  tiles().forEach((t) => {
    let was = false;
    t.addEventListener('pointerdown', () => { was = t.classList.contains('on'); });
    t.addEventListener('focus', () => { if (t.dataset.id) homeFocus(t.dataset.id); });
    t.addEventListener('click', (e) => {
      // Controller and keyboard (no pointer): the console way, A plays. A mouse click picks the
      // game first, and a second click opens its page.
      if (e.detail === 0) return homeAct(t.dataset.id, 'play');
      if (was) openGame(t.dataset.id);
      else if (e.detail < 2) homeFocus(t.dataset.id);
    });
    t.addEventListener('dblclick', () => was && homeAct(t.dataset.id, 'play'));
    // Choosing a game moves its neighbours: the second click of a double one must not pick them.
    t.addEventListener('mousedown', (e) => { if (e.detail > 1 && !t.classList.contains('on')) e.preventDefault(); });
  });
  el.querySelector('.home-row').addEventListener('keydown', (e) => {
    const list = tiles();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    let to = null;
    if (e.key === 'ArrowRight') to = list[Math.min(list.length - 1, i + 1)];
    else if (e.key === 'ArrowLeft') to = list[Math.max(0, i - 1)];
    else if (e.key === 'ArrowUp') to = el.querySelector('.home-play');
    else if (e.key === 'ArrowDown') { homeToShelf(); e.preventDefault(); return; }
    else if (e.key === 'Home') to = list[0];
    else if (e.key === 'End') to = list[list.length - 1];
    if (to) { to.focus({ preventScroll: true }); e.preventDefault(); }
  });
  el.querySelector('.home-all').addEventListener('click', homeToShelf);
  // The mouse walks the shelf by its arrows; the wheel stays with the page.
  const row = el.querySelector('.home-row');
  const nav = el.querySelector('.home-nav');
  const mark = () => {
    nav.hidden = row.scrollWidth <= row.clientWidth + 4;
    nav.children[0].disabled = row.scrollLeft < 4;
    nav.children[1].disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 4;
  };
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (b) row.scrollBy({ left: Number(b.dataset.step) * row.clientWidth * 0.7, behavior: motionOn() ? 'smooth' : 'instant' });
  });
  row.addEventListener('scroll', mark, { passive: true });
  row.addEventListener('transitionend', mark);
  new ResizeObserver(mark).observe(row);
  el.querySelector('.home-info').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    const on = el.querySelector('.home-tile.on') || tiles()[0];
    if (on) { on.focus({ preventScroll: true }); e.preventDefault(); }
  });
}

// Over the art the bar on top is clear; once the page scrolls, it turns solid again.
function homeScrollState() {
  document.body.classList.toggle('scrolled', window.scrollY > 12);
}
window.addEventListener('scroll', homeScrollState, { passive: true });
new ResizeObserver(() => {
  const bar = document.querySelector('.topbar');
  if (bar) document.documentElement.style.setProperty('--topbar-h', bar.offsetHeight + 'px');
}).observe(document.querySelector('.topbar'));


function renderGrid() {
  // The catalog is a page of its own, opened from Adicionar, with the way back on top.
  const catalog = tab === 'discover';
  const community = tab === 'community';
  const home = !catalog && !community && renderHome();
  $('#lib-title').textContent = catalog ? 'Instalar um port' : community ? 'Comunidade' : home ? 'Sua estante' : 'Biblioteca';
  $('#lib-title').hidden = !catalog && !community && !home;
  $('#lib-title').classList.toggle('shelf-head', home);
  $('#lib-back').hidden = true;
  $('#tabs').hidden = catalog || community;
  if (catalog || community || home) { $('#lib-hero').innerHTML = ''; $('#lib-hero').className = ''; } else renderLibHero();
  renderSetupHint(!catalog && !community);
  $('#showcase').hidden = true;
  if (tab === 'community') return renderCommunityGrid();
  if (catalog && !search) {
    $('#community-head').hidden = true;
    return renderShowcase();
  }
  $('#community-head').hidden = true;
  renderTabs();
  const list = visibleGames();
  const empty = $('#empty');
  empty.hidden = list.length > 0;
  if (!list.length) {
    const filtered = tagFilter || search;
    empty.textContent = filtered ? 'Nenhum jogo com esse filtro.'
      : tab === 'pc_game' ? 'Nenhum jogo de PC ainda. Use Adicionar > Jogos da Steam, Epic e GOG, ou Adicionar > Jogos de PC numa pasta para achar os que já estão instalados.'
      : STORE_TABS.includes(tab) ? 'Nenhum jogo desta loja instalado neste PC.'
      : tab === 'emu' ? 'Nenhum jogo de console ainda. Abra Adicionar > Jogos de console (emuladores).'
      : tab === 'discover' ? 'Você já tem todos os ports do catálogo na biblioteca.'
      : 'Sua biblioteca está vazia. Use Adicionar para instalar um port, trazer os jogos da Steam, Epic e GOG ou escolher um jogo de PC.';
  }
  const gridEl = $('#grid');
  const lib = $('#library');
  const holder = $('#lib-emu');
  const themed = libEmuTheme(list);
  lib.classList.toggle('lib-themed', !!themed);
  if (themed) {
    const look = emuLook(themed.id);
    lib.style.setProperty('--emu', look.color);
    lib.style.setProperty('--emu-base', look.base);
    lib.style.setProperty('--emu-deep', look.deep);
    gridEl.hidden = true;
    gridEl._shelf = null;
    holder.hidden = false;
    holder.innerHTML = emuBackdrop(themed.id) + emuLibraryHtml(themed, list);
    bindEmuLib(holder, (id) => openGame(id));
    return;
  }
  ['--emu', '--emu-base', '--emu-deep'].forEach((k) => lib.style.removeProperty(k));
  holder.hidden = true;
  holder.innerHTML = '';
  gridEl.hidden = false;
  const html = list.map(gameCardHtml).join('');
  if (gridEl._shelf === html && gridEl.childElementCount === list.length) return;
  gridEl.innerHTML = html;
  gridEl._shelf = html;
  const byId = new Map(list.map((x) => [x.id, x]));
  document.querySelectorAll('#grid .card').forEach((el) => {
    el.addEventListener('click', () => openGame(el.dataset.id));
    const g = byId.get(el.dataset.id);
    const art = g && realArt(g);
    if (!art) return;
    el.addEventListener('mouseenter', () => setFocusArt(art));
    el.addEventListener('focus', () => setFocusArt(art));
  });
  $('#grid').onmouseleave = () => setFocusArt(null);
}

const downloadsFound = {};   // id -> 'searching' | 'none' | path found (Downloads and the Nintendo 64 folders)

function dropZone(g) {
  const what = g.files_kind === 'folder' ? 'a pasta do dump' : 'o arquivo da ROM';
  if (checkingDrop === g.id) return '<div class="dropzone busy">Conferindo o arquivo…</div>';
  return `<div class="dropzone" id="dropzone">Arraste ${what} e solte aqui</div>`;
}

function downloadsBox(g) {
  if (g.files_kind !== 'file') return '';
  const found = downloadsFound[g.id];
  if (found === 'searching') return '<p class="muted">Procurando em Downloads e nas suas pastas de jogos de Nintendo 64…</p>';
  if (found === 'none') {
    return '<p class="muted">Nenhuma ROM que sirva para este port em Downloads nem nas suas pastas de jogos de Nintendo 64. Se ela está em outro lugar, escolha o arquivo.</p>';
  }
  if (found) {
    return `
      <div class="found">
        <p>Encontrei a ROM certa: <b>${esc(found)}</b></p>
        <div class="row">
          <button class="primary" data-act="use-found">Usar este arquivo</button>
          <button class="ghost" data-act="dismiss-found">Não usar</button>
        </div>
      </div>`;
  }
  return '';
}

function filesBox(g) {
  const picked = filesResult[g.id];
  const files = picked && !picked.ok ? picked : g.files;
  const label = g.files_kind === 'folder' ? 'Escolher a pasta do dump' : 'Escolher a ROM';
  const searchBtn = g.files_kind === 'file' && !downloadsFound[g.id]
    ? '<button class="ghost" data-act="find-downloads">Procurar a ROM no PC</button>' : '';
  if (files && files.ok) {
    return `
      <div class="box ok">
        <h3>Arquivos do jogo: tudo certo</h3>
        <ul>${files.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        <p class="muted">${esc(files.path)}</p>
        <div class="row"><button data-act="files">${label.replace('Escolher', 'Trocar')}</button></div>
      </div>`;
  }
  const details = files ? files.details : [];
  return `
    <div class="box ${picked ? 'bad' : 'warn'}">
      <h3>${esc(files ? files.summary : 'Faltam os arquivos do jogo')}</h3>
      ${details.length ? `<ul>${details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
      <p><b>O que você precisa:</b> ${esc(g.needs)}</p>
      <p class="muted">${esc(g.files_help)} O Shelfport nunca baixa arquivos de jogos: eles vêm da sua cópia.</p>
      ${dropZone(g)}
      <div class="row"><button class="primary" data-act="files">${label}</button>${searchBtn}</div>
      ${downloadsBox(g)}
    </div>
    ${guideBox(g)}`;
}

// The page whose files box takes a dropped file: an installed catalog port that is open.
function dropTarget() {
  const g = games.find((x) => x.id === openId);
  if (!g || g.kind !== 'port' || !g.files_kind) return null;
  if (['not_installed', 'installing'].includes(g.status)) return null;
  return g;
}

let checkingDrop = null;

async function provideFiles(g, path) {
  const result = await call('provide_files', { id: g.id, path: path || null });
  if (!result) return;
  filesResult[g.id] = result;
  if (result.ok) {
    delete filesResult[g.id];
    delete downloadsFound[g.id];
    toast('Arquivos conferidos. O jogo está pronto.');
  }
  setGame(await call('get_game', { id: g.id }));
}

function guideBox(g) {
  if (!g.guide.length) return '';
  return `
    <div class="box">
      <h3>Como obter seus arquivos</h3>
      <ol>${g.guide.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      ${g.guide_links.length ? `<div class="row">${g.guide_links.map((l) =>
        `<button class="link" data-act="link" data-url="${esc(l.url)}">${esc(l.label)}</button>`).join('')}</div>` : ''}
    </div>`;
}

function tagsBox(g) {
  if (!g.in_library) return '';
  return `
    <div class="box">
      <h3>Etiquetas</h3>
      <div class="tags-edit">
        <input type="text" id="tags-input" placeholder="Ex.: favoritos, zerado, coop" value="${esc(g.tags.join(', '))}">
        <button data-act="tags">Salvar etiquetas</button>
      </div>
      <p class="muted">Separe com vírgulas. Cada etiqueta vira uma prateleira ao lado das abas da biblioteca.</p>
    </div>`;
}

// Where the game is on this PC, under Jogar on every game page: the path, "Abrir a pasta" and
// "Copiar caminho". Right after an install it stands out, so the new folder is one click away.
let justInstalled = null;   // id of the game installed in this visit to its page

function folderLine(g) {
  if (!g.in_library || !g.install_dir || g.status === 'installing') return '';
  const fresh = justInstalled === g.id;
  return `
    <div class="folder-line${fresh ? ' fresh' : ''}">
      <span class="k">${fresh ? 'Instalado nesta pasta' : 'Pasta do jogo'}</span>
      <code class="path" title="${esc(g.install_dir)}">${esc(g.install_dir)}</code>
      <button class="small${fresh ? ' primary' : ''}" data-act="folder">Abrir a pasta</button>
      <button class="ghost small" data-act="copy-path">Copiar caminho</button>
      ${g.kind === 'port' || g.kind === 'community' ? '<button class="ghost small danger" data-act="uninstall">Desinstalar</button>' : ''}
    </div>`;
}

// A warning before something that cannot be undone: the OK button works only after `wait`
// seconds, so the text gets read. Resolves to null (Cancelar) or the state of its checkboxes.
function askDanger({ title, html, ok, wait = 2 }) {
  return new Promise((resolve) => {
    const el = $('#ask');
    el.innerHTML = `
      <div class="ask-card" role="alertdialog" aria-modal="true" aria-labelledby="ask-title">
        <h2 id="ask-title">${title}</h2>
        <div class="ask-body">${html}</div>
        <div class="row">
          <span class="grow"></span>
          <button class="ghost" data-ask="no">Cancelar</button>
          <button class="primary danger-fill" data-ask="yes" disabled>${esc(ok)} (${wait})</button>
        </div>
      </div>`;
    el.hidden = false;
    const yes = el.querySelector('[data-ask=yes]');
    let left = wait;
    const timer = setInterval(() => {
      left -= 1;
      yes.textContent = left > 0 ? `${ok} (${left})` : ok;
      if (left <= 0) {
        clearInterval(timer);
        yes.disabled = false;
      }
    }, 1000);
    const done = (answer) => {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey, true);
      el.hidden = true;
      el.innerHTML = '';
      resolve(answer);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        done(null);
      }
    };
    document.addEventListener('keydown', onKey, true);
    el.querySelector('[data-ask=no]').addEventListener('click', () => done(null));
    yes.addEventListener('click', () => {
      const boxes = {};
      el.querySelectorAll('input[type=checkbox][id]').forEach((c) => (boxes[c.id] = c.checked));
      done(boxes);
    });
    el.querySelector('[data-ask=no]').focus();
  });
}

// "Fechar jogo": the game is asked to close, as the X of its window does, so it can save. Only
// when it stays open is forcing offered, and only a second yes does it.
const closingGames = new Set();

async function closeGame(g) {
  if (closingGames.has(g.id)) return;
  if (!confirm(`Fechar ${g.title}? Salve no jogo antes: o que não foi salvo pode se perder.`)) return;
  closingGames.add(g.id);
  render();
  let closed = true;
  try {
    closed = await invoke('stop_game', { id: g.id, force: false });
  } catch (e) {
    toast(String(e), true);
  }
  closingGames.delete(g.id);
  render();
  if (closed) return;
  const force = await askDanger({
    title: `${esc(g.title)} ainda está aberto`,
    ok: 'Forçar',
    html: `
      <p>O Shelfport pediu para o jogo fechar e esperou 10 segundos. Ele pode estar salvando, ou perguntando algo na tela.</p>
      <p>Forçar fecha na hora, sem esperar. <b>Um save no meio da gravação pode se perder.</b></p>`,
  });
  // It may have finished closing while the question was on screen.
  const now = await invoke('get_game', { id: g.id }).catch(() => null);
  if (force && now && now.status === 'running') await call('stop_game', { id: g.id, force: true });
}

// "Desinstalar": first what goes (the folder, files, size), then the whole folder is erased.
async function uninstallGame(g) {
  let info;
  try {
    info = await invoke('uninstall_info', { id: g.id });
  } catch (e) {
    toast(String(e), true);
    return;
  }
  const size = info.bytes >= 1073741824 ? `${(info.bytes / 1073741824).toFixed(1).replace('.', ',')} GB` : sizeLabel(info.bytes);
  const answer = await askDanger({
    title: `Desinstalar ${esc(g.title)}?`,
    ok: 'Desinstalar e apagar',
    html: `
      <p>Todos os arquivos do port vão ser <b>apagados deste PC</b>:</p>
      <code class="ask-path">${esc(info.path)}</code>
      <p class="ask-size">${info.files.toLocaleString('pt-BR')} arquivo${info.files === 1 ? '' : 's'} · ${size}</p>
      ${info.own_folder ? '<p class="bad-text"><b>Esta pasta foi escolhida por você</b>, não foi instalada pelo Shelfport. Tudo o que estiver dentro dela vai junto.</p>' : ''}
      ${info.saves.length ? `<label class="check"><input type="checkbox" id="ask-keep" checked>
        Guardar os saves e configurações (${info.saves.map(esc).join(', ')}) para quando instalar de novo.</label>` : ''}
      <p class="muted">Isto não pode ser desfeito. Os arquivos do seu jogo (ROM, dump) que estiverem fora desta pasta não são tocados.</p>`,
  });
  if (!answer) return;
  try {
    const kept = await invoke('uninstall_game', { id: g.id, keepSaves: !!answer['ask-keep'] });
    openId = null;
    await refresh();
    toast(kept.length ? `${g.title} desinstalado. Guardado para depois: ${kept.join(', ')}.` : `${g.title} desinstalado e apagado do PC.`);
  } catch (e) {
    toast(String(e), true);
  }
}

function playRow(g, what) {
  if (IN_GAME.includes(g.status)) {
    return `
      <div class="row">
        <button class="primary play" disabled>${g.status === 'running' ? `Jogando há ${sessionLength(g)}` : 'Abrindo…'}</button>
        ${g.status === 'running' ? '<button data-act="play">Mostrar o jogo</button><button class="danger" data-act="stop"' + (closingGames.has(g.id) ? ' disabled>Fechando…' : '>Fechar jogo') + '</button>' : ''}
      </div>
      <p class="muted">O tempo é contado enquanto ${what} estiver aberto e salvo a cada 30 segundos.</p>`;
  }
  return `
    <div class="row play-row">
      <button class="primary play" data-act="play" ${g.status !== 'ready' ? 'disabled' : ''}>Jogar</button>
      ${stageCircles(g)}
    </div>`;
}

// Beside Jogar, as the round button beside it on the Início: favorite and, with boxes, the box's back.
function stageCircles(g) {
  if (!g.in_library) return '';
  const star = g.favorite
    ? '<path class="fill" d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'
    : '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
  const fav = g.favorite ? 'Tirar dos favoritos' : 'Favoritar';
  return `
      <button class="stage-circle" data-act="favorite" data-v="circle" aria-pressed="${g.favorite ? 'true' : 'false'}" title="${fav}" aria-label="${fav}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${star}</svg></button>
      ${boxesOn() ? `<button class="stage-circle" data-act="box-flip" data-v="circle" title="${boxFlipped[g.id] ? 'Ver a frente' : 'Virar a caixa'}" aria-label="${boxFlipped[g.id] ? 'Ver a frente' : 'Virar a caixa'}" aria-pressed="${boxFlipped[g.id] ? 'true' : 'false'}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5A7.5 7.5 0 0 1 18 6.2l1.5 1.6"/><path d="M19.5 3.8v4h-4"/><path d="M19.5 14.5A7.5 7.5 0 0 1 6 17.8l-1.5-1.6"/><path d="M4.5 20.2v-4h4"/></svg></button>` : ''}`;
}

// ---- Página do jogo em palco (decisão 111): cards under Jogar, each leading to its tab ----

// The locked achievement closest to its goal (hidden ones stay hidden).
function nearestAchievement(c) {
  const open = c.list.filter((a) => !a.unlocked_at && !a.hidden && a.goal > 0);
  open.sort((a, b) => b.value / b.goal - a.value / a.goal);
  return open[0] || null;
}

function activityRow(g) {
  if (!g.in_library) return '';
  const cards = [];
  const card = (v, k, body, extra = '') => `
    <button class="act-card" data-act="page-tab" data-k="${esc(g.id)}" data-v="${v}"${extra}>${k ? `<span class="k">${k}</span>` : ''}${body}</button>`;
  if (g.resume) {
    const r = g.resume;
    const old = Date.now() / 1000 - r.at > 3 * 86400;
    cards.push(`
    <div class="act-card note${old ? ' old' : ''}">
      <span class="k">Onde você parou<span class="dot">${daysAgo(r.at)}</span>${r.seconds ? `<span class="dot">sessão de ${playTime(r.seconds).toLowerCase()}</span>` : ''}</span>
      <p translate="no">${esc(r.text)}</p>
      <button class="link small-text" data-act="resume-clear">Apagar recado</button>
    </div>`);
  }
  const c = achCache[g.id];
  if (c && typeof c === 'object' && Array.isArray(c.list) && c.total) {
    const near = nearestAchievement(c);
    if (near) {
      const pct = Math.min(99, Math.floor((near.value / near.goal) * 100));
      cards.push(card('conquistas', 'Conquista mais perto', `<b>${esc(near.title)}</b>
        <span class="act-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="sub">${pct}% · ${c.unlocked} de ${c.total} ganhas</span>`));
    } else if (c.unlocked === c.total) {
      cards.push(card('conquistas', 'Conquistas', `<b>Todas as ${c.total}</b><span class="sub">${c.points} pontos</span>`));
    }
  }
  const b = backupCache[g.id];
  if (b && typeof b === 'object' && Array.isArray(b.backups) && (b.backups.length || (b.sources && b.sources.length))) {
    const last = b.backups[0];
    cards.push(card('saves', 'Último backup', last
      ? `<b class="cap">${daysAgo(last.created)}</b><span class="sub">${b.backups.length} guardado${b.backups.length === 1 ? '' : 's'}</span>`
      : `<b>Nenhum ainda</b><span class="sub">${b.auto_backup ? 'Feito ao fechar o jogo' : 'Backup automático desligado'}</span>`));
  }
  if (g.has_mods && !['not_installed', 'installing'].includes(g.status)) {
    const m = modsState[g.id];
    const on = m && m.view && Array.isArray(m.view.rows) ? m.view.rows.filter((r) => r.installed && r.enabled).length : null;
    cards.push(`
    <button class="act-card" data-act="mods-open">
      <span class="k">Mods</span><b>${on === null ? 'Central de Mods' : on ? `${on} ligado${on === 1 ? '' : 's'}` : 'Nenhum ligado'}</b><span class="sub">Da comunidade, pela Thunderstore</span>
    </button>`);
  }
  const shots = capturesCache[g.id];
  if (Array.isArray(shots) && shots.length) {
    const pic = shots.find((x) => x.thumb);
    const when = new Date(shots[0].taken * 1000).toLocaleDateString('pt-BR');
    cards.push(card('capturas', '', `${pic ? `<img src="${pic.thumb}" alt="" loading="lazy">` : ''}<span class="act-shot"><span class="k">Capturas recentes</span><b>${shots.length} no PC</b><span class="sub">a última em ${when}</span></span>`,
      pic ? ' data-shot-card="1"' : ''));
  }
  if (!cards.length) return '';
  return `<div class="act-row" role="group" aria-label="Atividade">${cards.join('')}</div>`;
}

// After "Pular esta versão": which one was skipped, and the way back.
function skippedNote(g) {
  if (!g.skipped_version || g.update_available) return '';
  return `<p class="muted">Você pulou a versão ${esc(g.skipped_version)}. O Shelfport avisa de novo quando sair uma mais nova.
    <button class="link" data-act="unskip-update">Avisar desta também</button></p>`;
}

function shortcutsRow(g) {
  return `
    <div class="box">
      <h3>Atalhos</h3>
      <div class="row">
        <button data-act="shortcut-desktop">Na área de trabalho</button>
        <button data-act="shortcut-start">No menu Iniciar</button>
        <button data-act="steam-add">Na Steam</button>
        ${g.kind === 'port' ? '<button class="ghost" data-act="saves">Abrir pasta de saves</button>' : ''}
      </div>
      <p class="muted">Os atalhos abrem o jogo pelo Shelfport, então o tempo de jogo continua contando. Na Steam ele aparece
        como "jogo não Steam" e funciona no Big Picture; feche a Steam antes.</p>
    </div>`;
}

// ---- Quem joga: who each player is in the emulators Shelfport prepares (emu.rs) ----

// How many players Shelfport sets up there.
const PLAYERS_IN = { dolphin: 4, pcsx2: 2, duckstation: 2 };
let playersTimer = null;

// Who is here first, then the Parsec guests, as pad.rs `line_up` does.
function playersHtml(pads, g, emu) {
  const line = [...pads.filter((p) => !p.guest), ...pads.filter((p) => p.guest)];
  const direct = padKind === 'playstation' && !pads.some((p) => !p.guest);
  if (emu === 'dolphin' && direct) {
    return `<p class="players-note warn-text">O seu controle de PlayStation está ligado direto, e o Dolphin só reconhece
      controles no padrão Xbox. Antes de jogar, abra um programa que o traduza, como o DS4Windows.</p>`;
  }
  // PlayStation emulators: without an Xbox controller here, the emulator itself decides the order.
  if (line.length < 2 || (emu !== 'dolphin' && line[0].guest)) return '';
  const max = PLAYERS_IN[emu];
  const locals = line.filter((p) => !p.guest).length;
  return `<h3>Quem joga</h3>
    <ol class="players">${line.slice(0, max).map((p, i) => `<li${p.guest ? ' class="guest"' : ''}><b>Jogador ${i + 1}</b>
      <span>${p.guest ? 'Convidado do Parsec' : locals === 1 ? 'Seu controle' : `Controle ${p.number}, neste PC`}</span></li>`).join('')}</ol>
    <p class="muted">${line.length > max ? `Neste emulador, o Shelfport prepara ${max} jogadores. ` : ''}Vale para quem já está ligado
      quando você clica em Jogar. O jogo também precisa aceitar mais de um jogador.</p>`;
}

async function decoratePlayers(g) {
  clearTimeout(playersTimer);
  if (g.kind !== 'emulated' || !$('#players')) return;
  // Wii games keep the one emulated Wii Remote.
  if (g.system === 'wii') return;
  if (!emuData) {
    try { emuData = await invoke('emu_overview'); } catch { return; }
  }
  const emu = gameEmuId(g);
  const e = emuById(emu);
  if (!PLAYERS_IN[emu] || !e || !e.found || !e.found.managed) return;
  const look = async () => {
    const el = $('#players');
    if (openId !== g.id || !el) return;
    if (!document.hidden) {
      const s = await invoke('get_pad_status').catch(() => null);
      const html = s ? playersHtml(s.pads, g, emu) : '';
      if (el._html !== html) {
        el._html = html;
        el.innerHTML = html;
        el.hidden = !html;
      }
    }
    clearTimeout(playersTimer);
    playersTimer = setTimeout(look, 2500);
  };
  look();
}

function driveOffBox(g) {
  if (!g.drive_off) return '';
  return `
    <div class="box warn">
      <h3>O disco ${esc(g.drive_off)} não está conectado</h3>
      <p>Este jogo está em <code>${esc(g.install_dir)}</code>. Ligue o disco e ele volta como estava, sem instalar de novo.
        O tempo de jogo, a capa e os backups continuam guardados.</p>
      <div class="row"><button class="primary" data-act="drive-again">Verificar de novo</button></div>
    </div>`;
}

function renderPcDetail(g) {
  const missing = g.drive_off ? driveOffBox(g) : g.status === 'missing' ? `
    <div class="box bad">
      <h3>${g.kind === 'emulated' ? 'Arquivo do jogo não encontrado' : 'Programa não encontrado'}</h3>
      <p>O Shelfport não achou mais ${esc(g.install_dir)}. Se você moveu o jogo, ${g.kind === 'emulated' ? 'use Procurar jogos em Emuladores' : 'remova-o da biblioteca e adicione de novo'}.</p>
    </div>` : '';
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">${emuReturn === g.id ? `← ${esc(emuShort(emuById(emuTab) || { name: "Emuladores" }))}` : "← Biblioteca"}</button>
    <div class="detail">
      <div>${coverColumn(g)}</div>
      <div>
        <h2>${esc(g.title)}</h2>
        <div class="credit">${g.kind === 'emulated' ? `Jogo de ${esc(g.family)}, aberto pelo ${esc(g.emulator || 'emulador')}.` : g.store ? storeCredit(g) : 'Jogo de PC adicionado por você.'}</div>
        <div>${chips(g)}</div>
        <div class="stats">
          <div><div class="k">Tempo de jogo</div><div class="v">${playTime(g.total_seconds)}</div></div>
          <div><div class="k">Última sessão</div><div class="v">${lastPlayed(g.last_played)}</div></div>
        </div>
        ${playRow(g, 'o jogo')}
        ${folderLine(g)}
        ${missing}
        ${emuGameBox(g)}
        <div id="players" hidden></div>
        ${crashBox(g)}
        ${pcCheckBox(g, 'bad')}
        ${pcCheckBox(g, 'warn')}
        ${activityRow(g)}
        ${pageTabs(g.id, [
          ['geral', 'Visão geral', ''],
          ['saves', 'Saves', ''],
          ['conquistas', 'Conquistas', ''],
          ['capturas', 'Capturas', capturesBox(g)],
          ['ajustes', 'Ajustes', `
            ${artBox(g)}
            <div class="box">
              <h3>Nome</h3>
              <div class="tags-edit">
                <input type="text" id="title-input" value="${esc(g.title)}">
                <button data-act="rename">Renomear</button>
              </div>
            </div>
            ${gfxBox(g)}
            ${shortcutsRow(g)}
            ${launchBox(g)}
            ${tagsBox(g)}
            ${g.kind === "emulated" ? "" : crashScan(g)}
            ${manageRow(g)}`],
        ])}
      </div>
    </div>`;
}

function progressBox(g) {
  const p = progress[g.id] || { stage: 'download', done: 0, total: 0 };
  const label = { download: 'Baixando do GitHub do projeto', verify: 'Conferindo o download', extract: 'Descompactando' }[p.stage];
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const mb = (n) => (n / 1048576).toFixed(1);
  const amount = p.stage === 'download' && p.total ? ` · ${mb(p.done)} de ${mb(p.total)} MB` : '';
  return `
    <div class="box">
      <h3>${label}${amount}</h3>
      <div class="progress"><div style="width:${pct}%"></div></div>
    </div>`;
}

const COVER_SOURCE = {
  profile: 'Sua capa neste perfil (Ajustes > Minhas capas)',
  custom: 'Capa escolhida por você',
  own_files: 'Capa dos seus arquivos do jogo',
  downloaded: 'Capa baixada',
  api: 'Capa da SteamGridDB ou da IGDB',
};

// ---- SteamGridDB / IGDB: banner and "Sobre o jogo" on the game page ----

const metaCache = {};   // id -> 'loading' | MetaView | { error }

async function loadMeta(id, { term = null, again = false } = {}) {
  metaCache[id] = 'loading';
  if (openId === id) render();
  try {
    const m = await invoke('game_meta', { id, term, again });
    metaCache[id] = m;
    const i = games.findIndex((x) => x.id === id);
    if (i >= 0) games[i] = m.game;
  } catch (e) {
    metaCache[id] = { error: String(e) };
  }
  if (openId === id) render();
}

function metaCredits(m) {
  const parts = [];
  if (m.cover_from) parts.push(`capa: ${m.cover_from}`);
  if (m.banner_from) parts.push(`banner: ${m.banner_from}`);
  if (m.summary) parts.push('descrição: IGDB');
  return parts.length ? `Fontes: ${parts.join(' · ')}.` : '';
}

function metaSearch(m) {
  return `
    <details class="meta-search">
      <summary>Não é este jogo? Buscar com outro nome</summary>
      <div class="tags-edit">
        <input type="text" id="meta-term" value="${esc(m.term || '')}" maxlength="120">
        <button data-act="meta-search">Buscar</button>
      </div>
    </details>`;
}

function aboutBox(g) {
  const m = metaCache[g.id];
  if (m === 'loading') return '<div class="box"><p class="muted">Carregando capa, banner e descrição…</p></div>';
  if (!m) return '';
  if (m.error) return `<p class="muted">${esc(m.error)}</p>`;
  if (!m.cached) {
    if (m.keys) return '';
    return `
      <div class="box">
        <p class="muted">Para ver capa, banner e descrição deste jogo, coloque sua chave gratuita da SteamGridDB ou da IGDB em Configurações.</p>
        <div class="row"><button class="ghost" data-act="open-settings">Abrir Configurações</button></div>
      </div>`;
  }
  const errors = m.errors.length ? `<p class="muted">${m.errors.map(esc).join(' ')}</p>` : '';
  if (!m.found) {
    return `
      <div class="box warn">
        <h3>Não encontrei "${esc(m.term)}" na SteamGridDB nem na IGDB</h3>
        ${errors}
        <div class="tags-edit">
          <input type="text" id="meta-term" value="${esc(m.term)}" maxlength="120">
          <button data-act="meta-search">Buscar com este nome</button>
        </div>
      </div>`;
  }
  const facts = [
    m.released ? `Lançado em ${new Date(m.released * 1000).getFullYear()}` : '',
    m.genres.length ? m.genres.map(esc).join(', ') : '',
  ].filter(Boolean).join(' · ');
  return `
    <div class="box about">
      <h3>Sobre o jogo${m.name && m.name !== g.title ? `: ${esc(m.name)}` : ''}</h3>
      ${facts ? `<p class="muted">${facts}</p>` : ''}
      ${m.summary ? `<p>${esc(m.summary)}</p><p class="muted">Descrição em inglês, da IGDB.</p>` : ''}
      <p class="muted">${esc(metaCredits(m))} Guardado no seu PC; só é buscado de novo quando você pedir.</p>
      ${errors}
      <div class="row">
        ${m.igdb_url ? `<button class="link" data-act="link" data-url="${esc(m.igdb_url)}">Página na IGDB</button>` : ''}
        <button class="ghost" data-act="meta-again">Buscar de novo</button>
      </div>
      ${metaSearch(m)}
    </div>`;
}

// ---- "Seu progresso" (estado, histórico, anotações) and the Estatísticas page ----

const COMPLETION = [
  ['not_played', 'Não jogado'],
  ['planned', 'Na fila'],
  ['playing', 'Jogando'],
  ['on_hold', 'Pausado'],
  ['beaten', 'Zerado'],
  ['completed', 'Completo (100%)'],
  ['abandoned', 'Abandonado'],
];
const completionOf = (g) => (g.completion !== 'none' ? g.completion : g.total_seconds > 0 ? 'playing' : 'not_played');
const completionLabel = (key) => (COMPLETION.find((c) => c[0] === key) || [key, key])[1];
const historyCache = {};   // id -> 'loading' | { sessions, recorded, average_seconds, longest_seconds }

function shortTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  return m ? `${m} min` : `${seconds} s`;
}

function sessionDate(unix) {
  return new Date(unix * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function progressBoxHtml(g) {
  const h = historyCache[g.id];
  let history = '<p class="muted">Carregando o histórico…</p>';
  if (h && h !== 'loading') {
    history = h.sessions.length ? `
      <div class="stats">
        <div><div class="k">Vezes jogado</div><div class="v">${g.play_count}</div></div>
        <div><div class="k">Sessão média</div><div class="v">${shortTime(h.average_seconds)}</div></div>
        <div><div class="k">Maior sessão</div><div class="v">${shortTime(h.longest_seconds)}</div></div>
      </div>
      <details>
        <summary class="muted">Últimas sessões (${Math.min(h.sessions.length, 30)} de ${h.recorded})</summary>
        <ul class="sessions">${h.sessions.map((r) =>
          `<li><span>${sessionDate(r.start)}</span><b>${shortTime(r.seconds)}</b></li>`).join('')}</ul>
      </details>` : '<p class="muted">Nenhuma sessão registrada ainda. O histórico começa a contar a partir desta versão.</p>';
  }
  const current = completionOf(g);
  return `
    <div class="box progress-box">
      <h3>Seu progresso</h3>
      <div class="tags-edit">
        <label for="completion">Estado:</label>
        <select id="completion" data-change="completion">
          ${COMPLETION.map(([k, label]) => `<option value="${k}" ${k === current ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </div>
      ${history}
      <p><b>Anotações</b></p>
      <textarea id="notes" spellcheck="true" placeholder="Onde parou, códigos, o que falta fazer…">${esc(g.notes)}</textarea>
      <div class="row"><button data-act="notes-save">Salvar anotações</button></div>
    </div>`;
}

function decorateProgress(g) {
  if (!g.in_library) return;
  if (historyCache[g.id] === undefined) {
    historyCache[g.id] = 'loading';
    setTimeout(async () => {
      try {
        historyCache[g.id] = await invoke('get_history', { id: g.id });
      } catch {
        delete historyCache[g.id];
        return;
      }
      if (openId === g.id) render();
    }, 0);
  }
  const right = document.querySelector('#pane-geral');
  if (!right) return;
  right.insertAdjacentHTML('beforeend', progressBoxHtml(g));
  const select = document.getElementById('completion');
  if (select) {
    select.addEventListener('change', async () => {
      const updated = await call('set_completion', { id: g.id, completion: select.value });
      if (updated) setGame(updated);
    });
  }
}

// ---- Backups dos saves (automáticos, travar, restaurar; Ludusavi para jogos de PC) ----

const backupCache = {};   // id -> 'loading' | GameBackups
const REASON = { 'ao fechar o jogo': 'ao fechar o jogo', manual: 'manual', 'antes de restaurar': 'antes de restaurar' };

function sizeLabel(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function backupsBoxHtml(g) {
  const b = backupCache[g.id];
  if (!b || b === 'loading') return '<div class="box"><h3>Backups dos saves</h3><p class="muted">Carregando…</p></div>';
  if (g.kind === 'pc_game') {
    if (!b.ludusavi) {
      return `
        <div class="box">
          <h3>Backups dos saves</h3>
          <p class="muted">O Shelfport não sabe onde este jogo guarda os saves. Com o <b>Ludusavi</b> (gratuito, conhece mais de
            19 mil jogos) instalado neste PC, o Shelfport pede o backup a ele.</p>
          <div class="row">
            <button class="link" data-act="link" data-url="https://github.com/mtkennerly/ludusavi">Página do Ludusavi</button>
            <button class="ghost" data-act="open-settings">Configurar em Configurações</button>
          </div>
        </div>`;
    }
    return `
      <div class="box">
        <h3>Backups dos saves (pelo Ludusavi)</h3>
        <p class="muted">Nome do jogo no Ludusavi (deixe vazio para o Shelfport procurar pelo nome da biblioteca):</p>
        <div class="tags-edit">
          <input type="text" id="ludusavi-name" value="${esc(b.ludusavi_name || '')}" placeholder="${esc(g.title)}">
          <button data-act="ludusavi-name">Salvar nome</button>
        </div>
        <div class="row"><button data-act="ludusavi-backup">Fazer backup pelo Ludusavi</button></div>
        <p class="muted">O backup vai para a pasta de backups configurada no próprio Ludusavi; restaure por ele.</p>
      </div>`;
  }
  if (!b.sources.length) {
    return `
      <div class="box">
        <h3>Backups dos saves</h3>
        <p class="muted">Ainda não há pasta de saves deste jogo. Ela aparece depois que você salvar no jogo pela primeira vez.</p>
      </div>`;
  }
  const running = IN_GAME.includes(g.status);
  const list = b.backups.length ? `<ul class="backups">${b.backups.map((x) => `
      <li>
        <span><b>${sessionDate(x.created)}</b> · ${esc(REASON[x.reason] || x.reason)} · ${x.files} arquivo(s), ${sizeLabel(x.bytes)}</span>
        <span class="row">
          <button class="ghost small" data-act="backup-lock" data-file="${esc(x.file)}" data-locked="${x.locked}"
            title="${x.locked ? 'Travado: nunca é apagado automaticamente' : 'Travar para nunca ser apagado'}">${x.locked ? '🔒 Travado' : 'Travar'}</button>
          <button class="small" data-act="backup-restore" data-file="${esc(x.file)}" ${running ? 'disabled' : ''}>Restaurar</button>
        </span>
      </li>`).join('')}</ul>` : '<p class="muted">Nenhum backup ainda.</p>';
  return `
    <div class="box">
      <h3>Backups dos saves</h3>
      <p class="muted">${b.auto_backup
        ? `Backup automático ao fechar o jogo, só quando os saves mudaram. Ficam os ${b.keep} mais recentes, além dos travados.`
        : 'Backup automático desligado em Configurações.'}
        ${b.last_change ? `Último save: <b>${sessionDate(b.last_change)}</b>.` : ''}</p>
      ${list}
      ${profiles && profiles.list.length > 1 || (profiles && profiles.separate_saves.includes(g.id)) ? `
        <label class="check"><input type="checkbox" data-act="separate-saves" data-on="${profiles.separate_saves.includes(g.id)}"
          ${profiles.separate_saves.includes(g.id) ? 'checked' : ''} ${running ? 'disabled' : ''}>
          Saves separados por perfil: cada perfil tem os próprios saves deste jogo (trocados ao trocar de perfil, com backup antes).</label>` : ''}
      <div class="row">
        <button data-act="backup-now">Fazer backup agora</button>
        <button class="ghost" data-act="backup-folder">Abrir pasta dos backups</button>
      </div>
      <p class="muted">Restaurar troca a pasta de saves inteira pela do backup; antes disso, os saves atuais viram um backup
        "antes de restaurar". ${b.sources.map(([, p]) => esc(p)).join(' · ')}</p>
    </div>`;
}

function decorateBackups(g) {
  if (!g.in_library) return;
  if (backupCache[g.id] === undefined) {
    backupCache[g.id] = 'loading';
    setTimeout(async () => {
      try {
        backupCache[g.id] = await invoke('get_backups', { id: g.id });
      } catch {
        delete backupCache[g.id];
        return;
      }
      if (openId === g.id) render();
    }, 0);
  }
  const pane = document.querySelector('#pane-saves');
  if (pane) pane.insertAdjacentHTML('beforeend', backupsBoxHtml(g));
}

// ---- Traga seu progresso: an emulator's save goes on in the port (carry.rs) ----

const carryCache = {};   // id -> 'loading' | null (not for this game) | CarryView
const CARRY_LATER = 'shelfport-carry-later';
// The numbers that say how far a save is, in the order they are read out.
const CARRY_STATS = {
  banjo: [['jiggies', 'Jiggy', 'Jiggies'], ['notes', 'nota', 'notas']],
  mm: [['remains', 'máscara de chefe', 'máscaras de chefe'], ['masks', 'máscara', 'máscaras'], ['hearts', 'coração', 'corações']],
  hm64: [['year', 'ano na fazenda', 'anos na fazenda'], ['gold', 'G', 'G']],
};

function carryStats(id, stats) {
  return (CARRY_STATS[id] || []).map(([k, one, many]) => {
    const n = stats[k] || 0;
    return `<span class="n"><b>${n.toLocaleString(window.i18n && i18n.lang === 'en' ? 'en-US' : 'pt-BR')}</b> <span>${n === 1 ? one : many}</span></span>`;
  }).join('');
}

// Refused ("Agora não") until the emulator's save changes again.
function carryRefused(id, f) {
  try { return (JSON.parse(localStorage.getItem(CARRY_LATER) || '{}')[id] || 0) >= f.modified; } catch { return false; }
}

function carryRefuse(id, f) {
  try {
    const all = JSON.parse(localStorage.getItem(CARRY_LATER) || '{}');
    all[id] = f.modified;
    localStorage.setItem(CARRY_LATER, JSON.stringify(all));
  } catch { /* asks again next time */ }
}

const carryOf = (g) => (carryCache[g.id] && carryCache[g.id] !== 'loading' ? carryCache[g.id] : null);
const carryNews = (g) => {
  const c = carryOf(g);
  const f = c && c.found.find((x) => x.ahead && !x.same);
  return f && !carryRefused(g.id, f) ? f : null;
};
const carryRegion = (f) => (f.other_region
  ? '<p class="warn-text">Pelo nome, este save é de uma versão de outra região. O port usa a americana, e o jogo pode não aceitar.</p>' : '');

function carryCompareHtml(g, f) {
  const c = carryOf(g);
  const has = Object.keys(c.port).length > 0;
  return `
    <dl class="carry">
      <div class="from"><dt>${f.emulator ? `No emulador ${esc(f.emulator)}` : 'No arquivo'}</dt><dd>${carryStats(g.id, f.stats)}</dd>
        <dd class="when">${sessionDate(f.modified)}</dd></div>
      <div><dt>No port</dt><dd>${has ? carryStats(g.id, c.port) : '<span class="n">Nenhum progresso ainda</span>'}</dd>
        ${has && c.port_date ? `<dd class="when">${sessionDate(c.port_date)}</dd>` : ''}</div>
    </dl>`;
}

function carryBannerHtml(g) {
  const f = carryNews(g);
  if (!f || IN_GAME.includes(g.status)) return '';
  return `
    <div class="sync-banner carry-banner">
      <div><b>Achei o seu progresso no emulador</b>
        ${carryCompareHtml(g, f)}
        ${carryRegion(f)}</div>
      <div class="row">
        <button class="primary" data-act="carry-bring" data-path="${esc(f.path)}">Continuar de onde parei</button>
        <button class="ghost" data-act="carry-later">Agora não</button>
      </div>
    </div>`;
}

function carryBoxHtml(g) {
  const c = carryOf(g);
  if (!c) return '';
  const running = IN_GAME.includes(g.status);
  const list = c.found.length ? `<ul class="backups">${c.found.map((f) => `
      <li>
        <span><b>${f.emulator ? esc(f.emulator) : 'Arquivo escolhido'}</b> <span class="carry-line">${carryStats(g.id, f.stats)}</span>
          <span class="muted small-text">${sessionDate(f.modified)}</span>${carryRegion(f)}</span>
        ${f.same ? '<span class="muted">O port já está com este save</span>'
          : `<button class="small" data-act="carry-bring" data-path="${esc(f.path)}" ${running ? 'disabled' : ''}>Levar para o port</button>`}
      </li>`).join('')}</ul>` : '<p>Não achei save deste jogo nos emuladores deste PC.</p>';
  return `
    <div class="box carry-box">
      <h3>Progresso do emulador</h3>
      <p class="muted">Começou este jogo num emulador de Nintendo 64? O port pode continuar de onde você parou. O save do
        emulador não muda: o port recebe uma cópia.</p>
      ${list}
      <div class="row">
        <button data-act="carry-pick">Escolher o arquivo do save</button>
        <button class="ghost" data-act="carry-check">Procurar de novo</button>
      </div>
      <p class="muted">Serve o save do próprio jogo (.eep, .sra, .fla ou .srm). Save state não serve.</p>
    </div>`;
}

function decorateCarry(g) {
  if (!g.in_library || g.kind !== 'port' || !CARRY_STATS[g.id]) return;
  if (carryCache[g.id] === undefined) {
    carryCache[g.id] = 'loading';
    invoke('find_emulator_saves', { id: g.id })
      .then((c) => { carryCache[g.id] = c || null; if (openId === g.id) render(); })
      .catch(() => { carryCache[g.id] = null; });
    return;
  }
  const banner = carryBannerHtml(g);
  const back = document.querySelector('#detail .back');
  if (banner && back) back.insertAdjacentHTML('afterend', banner);
  const pane = document.querySelector('#pane-saves');
  if (pane) pane.insertAdjacentHTML('afterbegin', carryBoxHtml(g));
}

async function carryBring(g, path) {
  const c = carryOf(g);
  const f = c && c.found.find((x) => x.path === path);
  if (!f) return;
  const has = Object.keys(c.port).length > 0;
  const behind = has && !f.ahead ? `O save do port está mais adiantado que este. ` : '';
  if (has && !confirm(`${behind}Trocar o save do port pelo do emulador? Todos os arquivos de save do jogo no port são trocados; os de agora ficam num backup.`)) return;
  const msg = await call('bring_emulator_save', { id: g.id, path });
  if (msg) toast(msg);
  delete carryCache[g.id];
  delete backupCache[g.id];
  delete achCache[g.id];
  render();
}

// ---- Ports que se descrevem: the port's recomplauncher.json (manifest.rs) ----

const portCache = {};   // id -> 'loading' | null (no file) | PortSupport

function copyBoxHtml(g, s) {
  const wanted = s.inputs || [];
  if (!s.used || !wanted.length) return '';
  const rows = wanted.map((i) => {
    const have = s.picked[i.id];
    const name = have ? have.split(/[\\/]/).pop() : '';
    const buttons = [i.file ? `<button class="${have ? 'ghost small' : 'small primary'}" data-act="input-pick" data-input="${esc(i.id)}" data-folder="0">${have ? 'Trocar' : 'Escolher arquivo'}</button>` : '',
      i.folder ? `<button class="${have || i.file ? 'ghost small' : 'small primary'}" data-act="input-pick" data-input="${esc(i.id)}" data-folder="1">${have && !i.file ? 'Trocar' : 'Escolher pasta'}</button>` : '',
      have && i.optional ? `<button class="ghost small" data-act="input-clear" data-input="${esc(i.id)}">Tirar</button>` : ''].join('');
    return `
      <li class="${have ? 'done' : ''}">
        <div><b>${esc(i.label)}</b>${i.optional ? ' <span class="muted">(opcional)</span>' : ''}
          ${have ? `<code class="path" title="${esc(have)}">${esc(name)}</code>` : ''}</div>
        <div class="row">${buttons}</div>
      </li>`;
  }).join('');
  const unchecked = wanted.some((i) => i.unchecked);
  return `
    <div class="box copy-box${g.status === 'needs_copy' ? ' warn' : ''}">
      <h3>Sua cópia do jogo</h3>
      <p class="muted">O port diz o que precisa: escolha uma vez e o Jogar já abre com ela.</p>
      <ul class="copy-list">${rows}</ul>
      ${unchecked ? '<p class="muted small-text">O Shelfport confere o tipo do arquivo, mas não lê o disco para saber se é a versão certa. Se o jogo reclamar, confira a região pedida acima.</p>' : ''}
    </div>`;
}

function portBoxHtml(g, s) {
  if (!s.file) return '';
  if (s.broken) {
    return `<div class="box"><h3>Instruções do port</h3><p class="muted">O port traz um recomplauncher.json, mas o arquivo não está num formato que o Shelfport entende. O jogo abre do jeito comum.</p></div>`;
  }
  const yes = [];
  if (s.used) yes.push('como abrir o jogo, com a sua cópia');
  else if (s.start) yes.push('como abrir o jogo (o Jogar usa o programa que você escolheu)');
  if (s.save_folders.length) yes.push(`onde ficam os saves (${s.save_folders.length === 1 ? 'uma pasta' : `${s.save_folders.length} pastas`}), para o backup e os outros PCs`);
  if (s.exit_codes) yes.push('o que quer dizer cada jeito de fechar, para explicar um erro');
  return `
    <div class="box port-box">
      <h3>Instruções do port</h3>
      <p>Este port traz um <b>recomplauncher.json</b>, um arquivo em que o próprio autor explica o jogo para os launchers.
        O Shelfport usa:</p>
      <ul>${yes.map((x) => `<li>${x}</li>`).join('') || '<li>nada ainda: o arquivo não diz nada que o Shelfport use</li>'}</ul>
      ${s.unused.length ? `<p class="muted">Ainda não usa: ${s.unused.join(' e ')}.${s.unused.includes('passo de preparo') ? ' Se o jogo não abrir, rode o preparo pelo próprio programa do port, como o README explica.' : ''}</p>` : ''}
      ${s.save_folders.length ? `<p class="muted small-text">${s.save_folders.map(esc).join(' · ')}</p>` : ''}
    </div>`;
}

function decoratePort(g) {
  if (!g.in_library || !['community', 'pc_game'].includes(g.kind)) return;
  if (portCache[g.id] === undefined) {
    portCache[g.id] = 'loading';
    invoke('port_support', { id: g.id })
      .then((s) => { portCache[g.id] = s && s.file ? s : null; if (openId === g.id && portCache[g.id]) render(); })
      .catch(() => { portCache[g.id] = null; });
    return;
  }
  const s = portCache[g.id];
  if (!s || s === 'loading') return;
  const copy = copyBoxHtml(g, s);
  const play = document.querySelector('#detail .play');
  const row = play && play.closest('.row');
  if (copy && row) row.insertAdjacentHTML('afterend', copy);
  const pane = document.querySelector('#pane-geral');
  if (pane) pane.insertAdjacentHTML('afterbegin', portBoxHtml(g, s));
}

// ---- Saves em outros PCs: a folder the player already syncs carries the saves between PCs ----

let syncInfo;               // undefined (not asked) | 'loading' | { dir, reachable, pc }
const syncCache = {};       // id -> 'loading' | null (nothing to say) | { state, other, mine }
const syncLater = {};       // id -> the player said "Agora não" in this visit
const syncWarned = {};      // id -> Jogar already warned once
const syncable = (g) => g.in_library && (g.kind === 'port' || g.kind === 'community');
const syncNews = (g) => {
  const s = syncCache[g.id];
  return s && typeof s === 'object' && (s.state === 'newer' || s.state === 'conflict') ? s : null;
};

function syncBannerHtml(g) {
  const s = syncNews(g);
  if (!s || syncLater[g.id] || g.status === 'running' || g.status === 'starting') return '';
  const pc = esc(s.other.pc);
  const there = sessionDate(s.other.created);
  if (s.state === 'newer') {
    return `
      <div class="sync-banner">
        <div><b>Há um save mais novo em outro PC</b>
          <p>Feito em ${pc}, em ${there}. Quer continuar de onde você parou lá? O save deste PC fica guardado num backup.</p></div>
        <div class="row">
          <button class="primary" data-act="sync-pull" data-pc="${pc}">Trazer o save de ${pc}</button>
          <button class="ghost" data-act="sync-later">Agora não</button>
        </div>
      </div>`;
  }
  const b = backupCache[g.id];
  const here = b && b !== 'loading' && b.last_change ? sessionDate(b.last_change) : null;
  return `
    <div class="sync-banner conflict">
      <div><b>Os saves mudaram neste PC e em outro</b>
        <p>${here ? `Neste PC, a última mudança foi em ${here}. ` : ''}Em ${pc}, em ${there}.
          Escolha qual continua: o outro fica guardado num backup, nada é apagado.</p></div>
      <div class="row">
        <button class="primary" data-act="sync-pull" data-pc="${pc}">Usar o de ${pc}</button>
        <button data-act="sync-keep">Manter o deste PC</button>
        <button class="ghost" data-act="sync-later">Decidir depois</button>
      </div>
    </div>`;
}

function syncBoxHtml(g) {
  const i = syncInfo;
  if (!i || i === 'loading') return '';
  if (!i.dir) {
    return `
      <div class="box sync-box">
        <h3>Saves em outros PCs</h3>
        <p class="muted">Jogue num PC e continue em outro. Escolha uma pasta que você já sincroniza entre os seus PCs
          (OneDrive, Google Drive, Dropbox ou um pendrive). Ao fechar um jogo, o Shelfport põe o save lá; no outro PC,
          ele avisa que há um save mais novo e pergunta se você quer trazer. Não há conta nem servidor: a nuvem é a sua.</p>
        <p class="muted">Vale para ports e ports da comunidade. Nada é trocado sem perguntar.</p>
        <div class="row"><button class="primary" data-act="sync-choose">Escolher pasta</button></div>
      </div>`;
  }
  const s = syncCache[g.id];
  const line = !i.reachable ? '<span class="bad-text">A pasta não está disponível agora (pendrive fora ou unidade desligada).</span>'
    : s === 'loading' || s === undefined ? 'Conferindo…'
    : !s ? 'O Shelfport não sabe onde este jogo guarda os saves.'
    : s.state === 'none' ? (s.mine ? 'O save deste PC está na pasta. Nenhum outro PC enviou ainda.' : 'Nenhum PC enviou saves deste jogo ainda. O deste PC vai quando você fechar o jogo.')
    : s.state === 'synced' ? `Igual ao de ${esc(s.other.pc)}. Tudo em dia.`
    : s.state === 'ahead' ? `O save deste PC é o mais novo. ${esc(s.other.pc)} vai oferecer este.`
    : s.state === 'newer' ? `${esc(s.other.pc)} tem um save mais novo, de ${sessionDate(s.other.created)}.`
    : `Os saves mudaram neste PC e em ${esc(s.other.pc)}. Escolha no aviso no alto da página.`;
  return `
    <div class="box sync-box">
      <h3>Saves em outros PCs</h3>
      <p>${line}</p>
      <div class="row">
        ${i.reachable && syncNews(g) ? `<button class="primary" data-act="sync-pull" data-pc="${esc(s.other.pc)}">Trazer o save de ${esc(s.other.pc)}</button>` : ''}
        ${i.reachable && s && s !== 'loading' ? '<button data-act="sync-keep">Enviar o deste PC agora</button>' : ''}
        <button class="ghost" data-act="sync-check">Conferir de novo</button>
        <button class="ghost" data-act="sync-choose">Trocar a pasta</button>
        <button class="ghost" data-act="sync-off">Parar de sincronizar</button>
      </div>
      <p class="muted small-text">Pasta: ${esc(i.dir)} · este PC aparece para os outros como ${esc(i.pc)}.</p>
    </div>`;
}

// Asked for when a game page opens; drawn into the page as the answers arrive.
function decorateSync(g) {
  if (!syncable(g)) return;
  if (syncInfo === undefined) {
    syncInfo = 'loading';
    invoke('get_sync').then((v) => { syncInfo = v || { dir: '', reachable: false, pc: '' }; if (openId === g.id) render(); })
      .catch(() => { syncInfo = { dir: '', reachable: false, pc: '' }; });
    return;
  }
  if (syncInfo === 'loading') return;
  if (syncInfo.dir && syncInfo.reachable && syncCache[g.id] === undefined) {
    syncCache[g.id] = 'loading';
    invoke('sync_status', { id: g.id })
      .then((s) => { syncCache[g.id] = s || null; if (openId === g.id) render(); })
      .catch(() => { syncCache[g.id] = null; });
  }
  const banner = syncBannerHtml(g);
  const back = document.querySelector('#detail .back');
  if (banner && back) back.insertAdjacentHTML('afterend', banner);
  const pane = document.querySelector('#pane-saves');
  if (pane) pane.insertAdjacentHTML('beforeend', syncBoxHtml(g));
}

async function reloadBackups(id) {
  try {
    backupCache[id] = await invoke('get_backups', { id });
  } catch {
    delete backupCache[id];
  }
  if (openId === id) render();
}

// ---- Minhas capas: the active profile's own pictures for a game ----

const artCache = {};   // id -> 'loading' | ArtView

function artBox(g) {
  if (!g.in_library) return '';
  const a = artCache[g.id];
  if (a === undefined) {
    artCache[g.id] = 'loading';
    invoke('get_game_art', { id: g.id })
      .then((v) => { artCache[g.id] = v; if (openId === g.id) render(); })
      .catch(() => { delete artCache[g.id]; });
    return '';
  }
  if (a === 'loading') return '';
  return `
    <div class="box">
      <h3>Minhas capas</h3>
      <p class="muted">Só do perfil ${esc(a.profile)}: os outros perfis continuam vendo a capa da biblioteca.</p>
      <div class="art-list">
        <div class="art-item${a.active === null ? ' on' : ''}">
          <div class="art-library">Capa da biblioteca</div>
          <div class="row"><button class="small" data-act="art-use" data-v="">Mostrar</button></div>
        </div>
        ${a.covers.map((c, i) => `
          <div class="art-item${a.active === i ? ' on' : ''}">
            ${c.image ? `<img src="${c.image}" alt="">` : '<div class="art-library">imagem sumiu</div>'}
            <input type="text" class="art-caption" data-i="${i}" value="${esc(c.caption)}" placeholder="Legenda (ex.: minha versão)" maxlength="40">
            <div class="row">
              <button class="small" data-act="art-use" data-v="${i}">Mostrar</button>
              <button class="ghost small danger" data-act="art-remove" data-v="${i}">Tirar</button>
            </div>
          </div>`).join('')}
      </div>
      <div class="row"><button data-act="art-add" data-v="cover">Adicionar capa</button></div>
      <h4>Fundo no Modo TV</h4>
      ${a.background ? `<div class="profile-banner-preview" style="background-image:url('${a.background}')"></div>` : '<p class="muted">Sem fundo próprio: o Modo TV usa o banner ou a capa do jogo.</p>'}
      <div class="row">
        <button data-act="art-add" data-v="background">${a.background ? 'Trocar o fundo' : 'Escolher fundo'}</button>
        ${a.background ? '<button class="ghost danger" data-act="art-remove" data-v="">Tirar o fundo</button>' : ''}
      </div>
    </div>`;
}

// The banner preview follows the chosen part right away.
document.addEventListener('change', (e) => {
  if (e.target.id !== 'look-banner-pos') return;
  const prev = $('#banner-preview');
  if (prev) prev.style.backgroundPosition = `center ${e.target.value}`;
});

// A caption is kept when the field loses the focus.
document.addEventListener('change', async (e) => {
  if (!e.target.classList || !e.target.classList.contains('art-caption') || !openId) return;
  try {
    artCache[openId] = await invoke('caption_game_art', { id: openId, index: Number(e.target.dataset.i), caption: e.target.value });
    toast('Legenda salva.');
  } catch (err) {
    toast(String(err), true);
  }
});

async function artChanged(g, view) {
  if (!view) return;
  artCache[g.id] = view;
  setGame(await call('get_game', { id: g.id }));
}

// ---- Fim da sessão (decisão 110): the time, what the session earned, whether the saves are
// safe, the "Onde eu parei" note and, for ports, "Contar como foi". The note is shown when you
// come back to the game. ----

const RESUME_CHIPS = ['Num chefe', 'Explorando', 'Começando um capítulo novo', 'Fazendo missões secundárias', 'Juntando itens', 'Perto do fim'];
const RESUME_MIN_SECONDS = 120;
// "Contar como foi": only for ports, after a real session, once per version, never after a crash.
const TELL_MIN_SECONDS = 600;
const TELL_WAIT_MS = 2500;   // the crash check (lib.rs check_crash) answers within this
const TOLD_KEY = 'shelfport-told';
const TELL_VERDICTS = [['ok', 'Rodou bem'], ['fix', 'Rodou com ajuste'], ['bad', 'Não rodou bem']];
let resumeAsk = null;   // the session summary while it is open (sessionOpen)
const backupNews = {};  // id -> { result, at }: the last backup outcome lib.rs told (backup_news)

function daysAgo(at) {
  const days = Math.floor((Date.now() / 1000 - at) / 86400);
  return days <= 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`;
}

function toldVersions() {
  try { return JSON.parse(localStorage.getItem(TOLD_KEY) || '{}') || {}; } catch { return {}; }
}

function markTold(a) {
  const told = toldVersions();
  told[a.id] = a.version || '?';
  try { localStorage.setItem(TOLD_KEY, JSON.stringify(told)); } catch { /* asked again next time */ }
}

function canTell(a) {
  return (a.kind === 'port' || a.kind === 'community') && a.seconds >= TELL_MIN_SECONDS && !a.crashed
    && toldVersions()[a.id] !== (a.version || '?');
}

// The video card people compare with: the first one that is not Windows' basic adapter.
function pcGpu(pc) {
  const list = (pc && pc.gpus) || [];
  const g = list.find((x) => !/basic|microsoft/i.test(x.name)) || list[0];
  return g ? g.name.replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').trim() : '';
}

const SESSION_CHECK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

function sessionTiles(a) {
  const tile = (k, v, tone = '', sub = '') => `
    <div class="session-tile${tone ? ` ${tone}` : ''}"><span class="k">${k}</span><b>${v}</b>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
  const out = [];
  if (a.ach === 'loading') out.push(tile('Conquistas', '…', 'wait'));
  else if (Array.isArray(a.ach)) {
    out.push(a.ach.length
      ? tile('Conquistas', `+${a.ach.length} nesta sessão`, 'gold', a.ach.slice(0, 2).map((x) => esc(x.title)).join(' · '))
      : tile('Conquistas', 'Nenhuma nova', 'quiet'));
  }
  const backup = {
    loading: ['Guardando…', 'wait'],
    created: [`${SESSION_CHECK}Backup feito`, 'ok'],
    unchanged: [`${SESSION_CHECK}Já estavam guardados`, 'ok', 'Nada mudou desde o último backup'],
    empty: ['Nenhum save ainda', 'quiet'],
    off: ['Backup automático desligado', 'quiet'],
    error: ['O backup falhou', 'bad', 'O aviso embaixo diz por quê'],
  }[a.backup];
  if (backup) out.push(tile('Saves', backup[0], backup[1], a.syncFailed ? 'Não foi para os outros PCs' : backup[2]));
  out.push(tile('Total no jogo', playTime(a.total)));
  return out.join('');
}

function sessionTellRow(a) {
  if (a.told) return `<p class="session-told">${SESSION_CHECK}<span>${a.told}</span></p>`;
  if (!a.tellReady || !canTell(a)) return '';
  const gpu = pcGpu(a.pc);
  return `
    <div class="session-tell">
      <p>Ajude quem tem um PC parecido com o seu.${gpu ? ` <span class="session-pc" translate="no">${esc(gpu)}</span>` : ''}</p>
      <button class="link" data-resume="tell">Contar como foi ›</button>
      <span class="muted small-text">Nada é enviado daqui.</span>
    </div>`;
}

// The report the player reads before copying it or opening the draft: nothing else goes.
function tellReport(a) {
  const T = (s) => (window.i18n ? i18n.t(s) : s);
  const verdict = TELL_VERDICTS.find(([k]) => k === a.tell.verdict);
  const pc = a.pc || {};
  const gpus = (pc.gpus || []).map((x) => `${x.name}${x.driver_version ? ` (driver ${x.driver_version})` : ''}`).join('; ');
  const port = `${a.port || a.title}${a.version ? ` ${a.version}` : ''}`;
  const body = [
    `${T('Jogo')}: ${a.title}`,
    `${T('Port')}: ${port}${a.repo ? ` (github.com/${a.repo})` : ''}`,
    `${T('Como rodou')}: ${verdict ? T(verdict[1]) : T('(escolha acima)')}`,
    `${T('Sessão')}: ${T(playTime(a.seconds))}`,
    '',
    a.tell.text.trim() || T('(sem comentário)'),
    '',
    `${T('Sistema')}: ${pc.windows || '—'}`,
    `${T('Processador')}: ${pc.cpu || '—'}`,
    `${T('Memória')}: ${pc.ram_gb ? `${pc.ram_gb} GB` : '—'}`,
    `${T('Placa de vídeo')}: ${gpus || '—'}`,
    `Shelfport: ${settings.version || '?'}`,
  ].join('\n');
  return { title: `${T('Relato')}: ${a.title} (${port})${verdict ? `, ${T(verdict[1]).toLowerCase()}` : ''}`, body };
}

function sessionTellBox(a) {
  const t = a.tell;
  const ready = t.verdict ? '' : 'disabled';
  return `
    <h3 id="tell-title">Contar como foi</h3>
    <p class="muted">Monte o relato aqui. O Shelfport não envia nada: você copia o texto, ou abre um rascunho no GitHub do
      Shelfport, revê e só publica se quiser, com a sua conta.</p>
    <div class="tell-verdict" role="group" aria-label="Como rodou">${TELL_VERDICTS.map(([k, label]) =>
      `<button class="tag" data-verdict="${k}" aria-pressed="${t.verdict === k}">${label}</button>`).join('')}</div>
    <textarea id="tell-text" maxlength="600" rows="2" placeholder="O que você fez ou notou (opcional). Ex.: liguei o V-Sync e parou de travar.">${esc(t.text)}</textarea>
    <span class="k">O que vai no relato</span>
    <pre class="tell-preview" id="tell-preview">${esc(tellReport(a).body)}</pre>
    <div class="row">
      <button class="primary" data-tell="copy" ${ready}>Copiar o relato</button>
      <button data-tell="github" ${ready}>Abrir rascunho no GitHub</button>
      <button class="ghost" data-tell="back">Voltar</button>
    </div>
    <p class="muted small-text">O rascunho abre no GitHub do Shelfport, nunca no do port: os autores do port não pediram relatos daqui.</p>`;
}

// Only the parts that change are drawn again, so the note being typed is kept.
// A part is drawn again only when its HTML changed; the button in focus there gets it back (or,
// gone, the card keeps it, so the focus never falls out of the dialog).
function sessionSlot(slot, html) {
  if (!slot || slot._html === html) return;
  const card = slot.closest('.session-card');
  const had = slot.contains(document.activeElement) ? document.activeElement : null;
  const key = had && had.dataset.resume;
  slot._html = html;
  slot.innerHTML = html;
  if (!had) return;
  const same = key && slot.querySelector(`[data-resume="${key}"]`);
  const to = same || card.querySelector('[data-resume="save"]') || card;
  if (document.body.classList.contains('pad-on') && to !== card) padFocus(to);
  else to.focus({ preventScroll: true });
}

function sessionPaint(a) {
  if (resumeAsk !== a) return;
  const el = $('#resume');
  sessionSlot(el.querySelector('.session-tiles'), sessionTiles(a));
  sessionSlot(el.querySelector('.session-tell-slot'), sessionTellRow(a));
  const box = el.querySelector('.session-tellbox');
  const note = el.querySelector('.session-note');
  if (a.telling && (a.crashed || a.told)) a.telling = false;
  if (box && note && box.hidden === a.telling) {
    const inBox = box.contains(document.activeElement);
    box.hidden = !a.telling;
    note.hidden = a.telling;
    if (inBox && !a.telling) {
      const to = el.querySelector('[data-resume="tell"]') || el.querySelector('[data-resume="save"]');
      if (to) to.focus({ preventScroll: true });
    }
  }
}

function sessionOpen(g, seconds) {
  const now = Math.floor(Date.now() / 1000);
  const start = now - seconds;
  const d = diagnoses[g.id];
  const a = {
    id: g.id, title: g.title, seconds, start, total: g.total_seconds, kind: g.kind, version: g.version || null,
    port: g.port_name || '', repo: g.repo || null, ach: 'loading', backup: 'loading', pc: null,
    crashed: !!(d && typeof d === 'object' && d.at >= start - 5), tellReady: false, telling: false, tell: null, told: null,
    syncFailed: false,
  };
  resumeAsk = a;
  const el = $('#resume');
  el.innerHTML = `
    <div class="resume-card session-card" role="dialog" aria-modal="true" aria-labelledby="session-time" tabindex="-1">
      <p class="session-kicker"><span>Fim da sessão</span> · <span translate="no">${esc(g.title)}</span></p>
      <h2 id="session-time" class="session-time">${playTime(seconds)}</h2>
      <div class="session-tiles">${sessionTiles(a)}</div>
      <div class="session-note">
        <h3>Onde você parou?</h3>
        <p class="muted">Um recado para você do futuro, que aparece quando voltar a este jogo.</p>
        <div class="resume-chips">${RESUME_CHIPS.map((c) => `<button class="tag" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <input type="text" id="resume-text" maxlength="140" aria-label="Recado" placeholder="Ex.: no chefe do trem, falta a chave azul" value="${esc((g.resume && g.resume.text) || '')}">
        <div class="row">
          <button class="primary" data-resume="save">Guardar recado</button>
          <button class="ghost" data-resume="skip">Agora não</button>
        </div>
        <div class="session-tell-slot"></div>
      </div>
      <div class="session-tellbox" hidden></div>
    </div>`;
  el.hidden = false;
  el.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
    const input = $('#resume-text');
    input.value = input.value ? `${input.value}, ${b.dataset.chip.toLowerCase()}` : b.dataset.chip;
  }));
  el.querySelector('[data-resume="save"]').addEventListener('click', resumeSave);
  el.querySelector('[data-resume="skip"]').addEventListener('click', resumeClose);
  // The tell row and box are drawn again and again: one listener on the card for them.
  el.querySelector('.session-card').addEventListener('click', (e) => sessionClick(a, e));
  el.querySelector('.session-card').addEventListener('input', (e) => {
    if (e.target.id !== 'tell-text' || !a.telling) return;
    a.tell.text = e.target.value;
    $('#tell-preview').textContent = tellReport(a).body;
  });
  if (document.body.classList.contains('pad-on')) setTimeout(() => padFocus(el.querySelector('[data-chip]')), 0);
  else el.querySelector('.session-card').focus({ preventScroll: true });
  sessionLoad(a);
}

// Each part arrives on its own; whatever comes first is drawn first.
function sessionLoad(a) {
  const paint = () => sessionPaint(a);
  invoke('get_achievements', { id: a.id })
    .then((r) => { a.ach = ((r && r.list) || []).filter((x) => x.unlocked_at && x.unlocked_at >= a.start - 5); })
    .catch(() => { a.ach = null; })
    .finally(paint);
  invoke('get_backups', { id: a.id })
    .then((b) => {
      if (a.backup !== 'loading') return;   // lib.rs already told
      const heard = backupNews[a.id];
      const newest = b && Array.isArray(b.backups) && b.backups[0];
      if (heard && heard.at >= a.start) a.backup = heard.result;
      else if (!b || !b.sources || !b.sources.length) a.backup = null;
      else if (!b.auto_backup) a.backup = 'off';
      else if (newest && newest.created >= a.start) a.backup = 'created';
      // Otherwise the backup is still being made: the "backup" event finishes the tile.
    })
    .catch(() => { a.backup = null; })
    .finally(paint);
  setTimeout(() => {
    if (a.backup !== 'loading') return;
    a.backup = null;
    paint();
  }, 30000);
  if (a.kind === 'port' || a.kind === 'community') {
    invoke('get_pc_info', { refresh: false }).then((p) => { a.pc = (p && p.info) || null; }).catch(() => {}).finally(paint);
    setTimeout(() => { a.tellReady = true; paint(); }, TELL_WAIT_MS);
  }
}

async function sessionClick(a, e) {
  const b = e.target.closest('button');
  if (!b || resumeAsk !== a) return;
  if (b.dataset.resume === 'tell') {
    // Back to the report after "Voltar": the verdict and the comment are still there.
    a.tell = a.tell || { verdict: null, text: '' };
    a.telling = true;
    const box = $('#resume .session-tellbox');
    box.innerHTML = sessionTellBox(a);
    sessionPaint(a);
    const first = box.querySelector(`[data-verdict="${a.tell.verdict || 'ok'}"]`);
    if (document.body.classList.contains('pad-on')) padFocus(first);
    else first.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (b.dataset.verdict && a.telling) {
    a.tell.verdict = b.dataset.verdict;
    $('#resume').querySelectorAll('[data-verdict]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('#resume').querySelectorAll('[data-tell="copy"], [data-tell="github"]').forEach((x) => (x.disabled = false));
    $('#tell-preview').textContent = tellReport(a).body;
    return;
  }
  if (!b.dataset.tell || !a.telling) return;
  if (b.dataset.tell === 'back') {
    a.telling = false;
    sessionPaint(a);
    const link = $('#resume [data-resume="tell"]');
    if (link) (document.body.classList.contains('pad-on') ? padFocus(link) : link.focus({ preventScroll: true }));
    return;
  }
  const report = tellReport(a);
  try {
    if (b.dataset.tell === 'copy') {
      await navigator.clipboard.writeText(`${report.title}\n\n${report.body}`);
      a.told = 'Relato copiado. Cole onde quiser: no GitHub do Shelfport, num fórum, para um amigo.';
    } else {
      await invoke('open_report_draft', { title: report.title, body: report.body });
      a.told = 'O rascunho abriu no navegador. Ele só é publicado se você clicar em publicar lá.';
    }
  } catch (err) {
    toast(String(err), true);
    return;
  }
  markTold(a);
  a.tell = null;
  a.telling = false;
  sessionPaint(a);
  const save = $('#resume [data-resume="save"]');
  if (save) (document.body.classList.contains('pad-on') ? padFocus(save) : save.focus({ preventScroll: true }));
}

function resumeClose() {
  resumeAsk = null;
  $('#resume').hidden = true;
}

async function resumeSave() {
  const a = resumeAsk;
  const text = $('#resume-text').value.trim();
  resumeClose();
  if (!a || !text) return;
  try {
    setGame(await invoke('set_resume_note', { id: a.id, text, seconds: a.seconds }));
    toast('Recado guardado.');
  } catch (e) {
    toast(String(e), true);
  }
}

// Esc: from the report back to the summary; from the summary, closes it (as "Agora não").
document.addEventListener('keydown', (e) => {
  if (!resumeAsk || $('#resume').hidden) return;
  if (e.key === 'Tab') {
    const card = $('#resume .session-card');
    const all = [...card.querySelectorAll(FOCUSABLE)].filter(isShown);
    if (!all.length) return;
    const i = all.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? all[all.length - 1] : all[i - 1]) : (i < 0 || i === all.length - 1 ? all[0] : all[i + 1]);
    next.focus();
    e.preventDefault();
    return;
  }
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  if (resumeAsk.telling) {
    const back = $('#resume [data-tell="back"]');
    if (back) back.click();
  } else {
    resumeClose();
  }
}, true);

// ---- Perfis ----

let profiles = null;        // { active, list, ask_on_start, separate_saves, colors }
let profileForm = null;     // { id|null, name, color } while creating or editing

const avatar = (p, big = false) => p.avatar
  ? `<span class="avatar img${big ? ' big' : ''}" style="border-color:${esc(p.color)}"><img src="${p.avatar}" alt=""></span>`
  : `<span class="avatar${big ? ' big' : ''}" style="background:${esc(p.color)}">${esc((p.name || '?').trim().charAt(0).toUpperCase())}</span>`;

// The active profile's look: its color as the accent, cover size, text size, list, motion, tabs.
function applyLook() {
  const p = profiles && profiles.active;
  if (!p) return;
  const root = document.documentElement.style;
  if (p.accent) {
    root.setProperty('--red', p.color);
  } else {
    root.removeProperty('--red');
  }
  const l = p.look || {};
  const body = document.body.classList;
  body.toggle('cards-pequeno', l.cards === 'pequeno');
  body.toggle('cards-grande', l.cards === 'grande');
  body.toggle('big-text', !!l.big_text);
  body.toggle('list-view', !!l.list);
  body.toggle('no-motion', l.motion === false);
  body.toggle('boxes', l.boxes !== false && !l.list);
  const hidden = l.hidden_tabs || [];
  document.querySelectorAll('#tabs button[data-tab]').forEach((b) => (b.hidden = hidden.includes(b.dataset.tab)));
  if (hidden.includes(tab)) tab = 'all';
}

// Right after a profile is chosen (at start or by switching): its first tab and, at start, the TV.
let startingUp = true;
function profileReady() {
  applyLook();
  const l = (profiles && profiles.active.look) || {};
  if (l.home) tab = tabOf(l.home);
  openId = null;
  render();
  if (startingUp && l.start_tv) tvOpen();
  startingUp = false;
}

function renderProfileChip() {
  const btn = $('#btn-profile');
  if (!profiles) { btn.hidden = true; return; }
  btn.hidden = false;
  btn.innerHTML = `${avatar(profiles.active)}<span>${esc(profiles.active.name)}</span>`;
}

// Everything cached on screen belongs to the previous profile.
function forgetProfileCaches() {
  for (const c of [historyCache, backupCache, achCache, raCache, modsState, artCache]) for (const id of Object.keys(c)) delete c[id];
  raResult = null;
  statsData = null;
}

async function loadProfiles() {
  profiles = await call('get_profiles');
  renderProfileChip();
  applyLook();
}

async function switchProfile(id) {
  if (profiles && profiles.active.id === id) return true;
  try {
    profiles = await invoke('switch_profile', { id });
  } catch (e) {
    toast(String(e), true);
    return false;
  }
  forgetProfileCaches();
  renderProfileChip();
  applyLook();
  const home = profiles.active.look && profiles.active.look.home;
  if (home) tab = tabOf(home);
  await refresh();
  toast(`Perfil: ${profiles.active.name}.`);
  return true;
}

function profileFormHtml() {
  const f = profileForm;
  if (!f) return '';
  return `
    <div class="box">
      <h3>${f.id ? 'Editar perfil' : 'Novo perfil'}</h3>
      <div class="tags-edit">
        <input type="text" id="profile-name" maxlength="30" value="${esc(f.name)}" placeholder="Nome">
      </div>
      <div class="swatches">${profiles.colors.map((c) =>
        `<button class="swatch${c === f.color ? ' on' : ''}" style="background:${c}" data-act="profile-color" data-color="${c}" title="Cor"></button>`).join('')}
        <label class="color-pick" title="Qualquer cor"><input type="color" id="profile-color" value="${esc(f.color)}"> outra cor</label></div>
      ${f.id ? profileLookHtml(profiles.list.find((x) => x.id === f.id)) : '<p class="muted">Depois de criar, edite o perfil para pôr foto, capa e escolher a aparência.</p>'}
      <div class="row">
        <button class="primary" data-act="profile-save">${f.id ? 'Salvar' : 'Criar'}</button>
        <button class="ghost" data-act="profile-cancel">Cancelar</button>
        ${f.id && f.id !== profiles.active.id ? `<button data-act="profile-use" data-id="${esc(f.id)}">Usar este perfil</button>` : ''}
        ${f.id ? `<button class="ghost" data-act="profile-export" data-id="${esc(f.id)}">Exportar</button>` : ''}
        ${f.id && f.id !== profiles.active.id ? `<button class="ghost danger" data-act="profile-delete" data-id="${esc(f.id)}">Apagar perfil</button>` : ''}
      </div>
    </div>`;
}

const TAB_NAMES = { all: 'Todos', port: 'Ports', emu: 'Emulados', pc_game: 'Jogos de PC', community: 'Comunidade' };
// Steam, Epic and GOG had tabs of their own before 0.67: a profile that opened on one opens on Jogos de PC.
const tabOf = (t) => (STORE_TABS.includes(t) ? 'pc_game' : t);

// Pictures and look of one profile, inside its edit form.
function profileLookHtml(x) {
  if (!x) return '';
  const l = x.look || {};
  const opt = (v, label, cur) => `<option value="${v}"${v === cur ? ' selected' : ''}>${label}</option>`;
  const withCover = games.filter((g) => g.in_library && g.cover).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  return `
    <div class="profile-pics">
      <div>
        <h4>Foto</h4>
        ${avatar(x, true)}
        <div class="row">
          <button class="small" data-act="profile-pic" data-v="avatar">Escolher imagem</button>
          ${withCover.length ? `<select id="profile-pic-game"><option value="">ou a capa de um jogo…</option>${withCover.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select>
            <button class="small" data-act="profile-pic-game" data-v="avatar">Usar a capa</button>` : ''}
          ${x.avatar ? '<button class="ghost small danger" data-act="profile-pic-clear" data-v="avatar">Tirar</button>' : ''}
        </div>
      </div>
      <div>
        <h4>Capa do perfil</h4>
        <div class="profile-banner-preview" id="banner-preview"${x.banner ? ` style="background-image:url('${x.banner}');background-position:${bannerPos(x)}"` : ''}>${x.banner ? '' : '<span class="muted">sem capa</span>'}</div>
        <div class="row">
          <button class="small" data-act="profile-pic" data-v="banner">Escolher imagem larga</button>
          ${withCover.length ? `<select id="profile-banner-game"><option value="">ou a arte de um jogo…</option>${withCover.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select>
            <button class="small" data-act="profile-pic-game" data-v="banner">Usar a arte</button>` : ''}
          ${x.banner ? '<button class="ghost small danger" data-act="profile-pic-clear" data-v="banner">Tirar</button>' : ''}
        </div>
        ${x.banner ? `<label class="inline-field">Parte que aparece
          <select id="look-banner-pos">${opt('top', 'De cima', l.banner_pos)}${opt('center', 'Do meio', l.banner_pos)}${opt('bottom', 'De baixo', l.banner_pos)}</select></label>` : ''}
        <label class="check"><input type="checkbox" id="look-banner-home" ${l.banner_home !== false ? 'checked' : ''}>
          Mostrar a capa no alto da biblioteca, com "Continuar jogando".</label>
        <p class="muted small-text">Aparece também no "Quem vai jogar?", no alto de "Gerenciar perfis" e no fundo do Modo TV.</p>
      </div>
    </div>
    <h4>Aparência</h4>
    <label class="check"><input type="checkbox" id="look-accent" ${x.accent ? 'checked' : ''}>
      Usar a cor deste perfil no programa, no lugar do vermelho.</label>
    <div class="look-grid">
      <label>Capas na biblioteca <select id="look-cards">${opt('pequeno', 'Pequenas', l.cards)}${opt('medio', 'Médias', l.cards)}${opt('grande', 'Grandes', l.cards)}</select></label>
      <label>Fundo do programa <select id="look-page-bg">${opt('perfil', 'A capa do perfil', l.page_bg || 'perfil')}${opt('jogo', 'O último jogo jogado', l.page_bg)}${opt('nenhum', 'Preto, sem imagem', l.page_bg)}</select></label>
      <label>Abrir na aba <select id="look-home">${Object.entries(TAB_NAMES).map(([k, v]) => opt(k, v, l.home)).join('')}</select></label>
    </div>
    <label class="check"><input type="checkbox" id="look-boxes" ${l.boxes !== false ? 'checked' : ''}> Capas como caixas de jogo, cada console com a sua.</label>
    <label class="check"><input type="checkbox" id="look-list" ${l.list ? 'checked' : ''}> Biblioteca em lista, em vez de capas.</label>
    <label class="check"><input type="checkbox" id="look-big" ${l.big_text ? 'checked' : ''}> Letras maiores.</label>
    <label class="check"><input type="checkbox" id="look-motion" ${l.motion !== false ? 'checked' : ''}> Animações (capas que crescem, telas que deslizam).</label>
    <label class="check"><input type="checkbox" id="look-sounds" ${l.sounds !== false ? 'checked' : ''}> Sons e vibração do controle no Modo TV.</label>
    <label class="check"><input type="checkbox" id="look-tv" ${l.start_tv ? 'checked' : ''}> Abrir direto no Modo TV.</label>
    <div class="look-grid">
      <label>Protetor de tela no Modo TV <select id="look-saver">${[[0, 'Desligado'], [2, 'Depois de 2 minutos'], [5, 'Depois de 5 minutos'], [10, 'Depois de 10 minutos']]
        .map(([v, label]) => opt(String(v), label, String(l.screensaver || 0))).join('')}</select></label>
    </div>
    <label class="check"><input type="checkbox" id="look-saver-favs" ${l.screensaver_favs ? 'checked' : ''}> No protetor de tela, só os favoritos.</label>
    <p class="muted small-text">O protetor passa a arte dos jogos jogados por último quando ninguém mexe no Modo TV, sem jogo aberto. Qualquer botão tira o protetor, sem fazer mais nada.</p>
    <p class="muted">Abas que aparecem:</p>
    <div class="tags-edit">${Object.entries(TAB_NAMES).filter(([k]) => k !== 'all').map(([k, v]) =>
      `<label class="check inline"><input type="checkbox" class="look-tab" value="${k}" ${(l.hidden_tabs || []).includes(k) ? '' : 'checked'}> ${v}</label>`).join('')}</div>`;
}

// The look as the edit form has it now.
function lookFromForm() {
  return {
    cards: $('#look-cards').value,
    home: $('#look-home').value,
    list: $('#look-list').checked,
    big_text: $('#look-big').checked,
    motion: $('#look-motion').checked,
    sounds: $('#look-sounds').checked,
    start_tv: $('#look-tv').checked,
    boxes: $('#look-boxes').checked,
    hidden_tabs: [...document.querySelectorAll('.look-tab')].filter((c) => !c.checked).map((c) => c.value),
    banner_pos: $('#look-banner-pos') ? $('#look-banner-pos').value : 'center',
    banner_home: $('#look-banner-home').checked,
    page_bg: $('#look-page-bg').value,
    screensaver: Number($('#look-saver').value) || 0,
    screensaver_favs: $('#look-saver-favs').checked,
  };
}

// Only a link to the player's page there: nothing is read from that site or sent to it.
function gamerProfileBox() {
  const name = profiles.active.gamer_profile || '';
  return `
    <div class="box">
      <h3>Your Gamer Profile</h3>
      <p class="muted">Guarde o seu nome no yourgamerprofile.com para abrir a sua página daqui. É só um atalho para o navegador:
        o Shelfport não entra na sua conta, não lê nada do site e não envia as suas horas.</p>
      <div class="tags-edit">
        <input type="text" id="gamer-profile" maxlength="120" value="${esc(name)}" placeholder="Seu nome ou o endereço do perfil" aria-label="Seu nome no Your Gamer Profile">
      </div>
      <div class="row">
        <button data-act="gamer-profile-save">Salvar</button>
        ${name ? '<button class="primary" data-act="gamer-profile-open">Abrir meu perfil</button>' : ''}
      </div>
    </div>`;
}

function renderProfiles() {
  const p = profiles;
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="covers-page">
      ${(() => {
        const hp = (profileForm && profileForm.id && p.list.find((x) => x.id === profileForm.id)) || p.active;
        return hp.banner ? `<div class="profile-hero" style="background-image:url('${hp.banner}');background-position:${bannerPos(hp)}">${avatar(hp, true)}<b>${esc(hp.name)}</b></div>` : '';
      })()}
      <h2 class="manage-title">Gerenciar perfis</h2>
      <p class="muted manage-sub">Escolha um perfil para mudar foto, capa, cor e aparência. Cada um tem o próprio tempo de jogo,
        histórico, favoritos, conquistas e recados; os jogos instalados são os mesmos para todos.</p>
      <div class="who-list manage">
        ${p.list.map((x) => `
          <button class="who-item${profileForm && profileForm.id === x.id ? ' sel' : ''}" data-act="profile-edit" data-id="${esc(x.id)}">
            <span class="who-face">${avatar(x, true)}<span class="who-pen">✎</span></span>
            <span class="who-name">${esc(x.name)}${x.id === p.active.id ? '<small>em uso</small>' : ''}</span>
          </button>`).join('')}
        ${p.list.length < MAX_PROFILES ? `
          <button class="who-item who-add${profileForm && !profileForm.id ? ' sel' : ''}" data-act="profile-new">
            <span class="who-face"><span class="who-plus">+</span></span><span class="who-name">Adicionar perfil</span>
          </button>` : ''}
      </div>
      ${profileFormHtml()}
      <div class="box">
        <h3>Levar o perfil para outro PC</h3>
        <p class="muted">"Exportar" salva um arquivo .zip com o nome, a cor, a foto, a capa, a aparência, as suas capas dos jogos e o progresso (tempo, favoritos, anotações, recados). No outro PC, importe esse arquivo: ele vira um perfil novo, sem apagar nenhum.</p>
        <div class="row"><button data-act="profile-import">Importar perfil</button></div>
      </div>
      ${raAccountBox()}
      ${gamerProfileBox()}
      <div class="box">
        <label class="check"><input type="checkbox" id="profile-ask" ${p.ask_on_start ? 'checked' : ''}>
          Perguntar "Quem vai jogar?" ao abrir o Shelfport (quando houver mais de um perfil).</label>
        <div class="row"><button data-act="profile-options">Salvar</button></div>
      </div>
      <p class="muted">Saves separados por perfil: ligue na caixa "Backups dos saves" da página de cada jogo.
        Trocar de perfil é recusado com um jogo aberto.</p>
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, null, el)));
}

async function openProfiles() {
  await loadProfiles();
  raResult = null;
  profileForm = null;
  openId = '__profiles';
  render();
}

// "Quem vai jogar?", as the Netflix profile screen: big pictures in a row, the name under each,
// "Adicionar perfil" at the end and "Gerenciar perfis" below. Mouse, keyboard (setas + Enter)
// or controller (direcional + A). Opened by the profile button too, to switch at any time.
let whoSel = 0;          // 0..n-1 a profile, n "Adicionar perfil", -1 "Gerenciar perfis"
const whoPad = { held: {}, nextAt: 0 };
const MAX_PROFILES = 12;

// Where a wide picture is cut, as the profile chose (Perfil > Capa do perfil).
function bannerPos(p) {
  const pos = (p && p.look && p.look.banner_pos) || 'center';
  return `center ${pos}`;
}

function whoCanAdd() {
  return profiles.list.length < MAX_PROFILES;
}

function renderWho() {
  const el = $('#who');
  const n = profiles.list.length;
  const chosen = profiles.list[whoSel];
  const tile = (i, face, name, cls = '') => `
    <button class="who-item${cls}${i === whoSel ? ' sel' : ''}" data-i="${i}">
      <span class="who-face">${face}</span><span class="who-name">${name}</span>
    </button>`;
  el.innerHTML = `
    ${chosen && chosen.banner ? `<div class="who-art" style="background-image:url('${chosen.banner}');background-position:${bannerPos(chosen)}"></div>` : ''}
    <h1>Quem vai jogar?</h1>
    <div class="who-list">
      ${profiles.list.map((x, i) => tile(i, avatar(x, true), esc(x.name), x.id === profiles.active.id ? ' current' : '')).join('')}
      ${whoCanAdd() ? tile(n, '<span class="who-plus">+</span>', 'Adicionar perfil', ' who-add') : ''}
    </div>
    <button class="who-manage${whoSel === -1 ? ' sel' : ''}" data-manage>Gerenciar perfis</button>
    ${startingUp ? '' : `<p class="muted who-hint"><b>${padKind !== null ? padName('back') : 'Esc'}</b> volta sem trocar</p>`}`;
  el.querySelectorAll('.who-item').forEach((b) => {
    b.addEventListener('click', () => whoPick(Number(b.dataset.i)));
    b.addEventListener('mouseenter', () => { whoSel = Number(b.dataset.i); whoMark(); });
  });
  el.querySelector('[data-manage]').addEventListener('click', () => whoPick(-1));
}

// Only the marks change on hover, so the picture behind does not blink.
function whoMark() {
  document.querySelectorAll('#who .who-item').forEach((b) => b.classList.toggle('sel', Number(b.dataset.i) === whoSel));
  const m = document.querySelector('#who .who-manage');
  if (m) m.classList.toggle('sel', whoSel === -1);
  const chosen = profiles.list[whoSel];
  const art = document.querySelector('#who .who-art');
  if (chosen && chosen.banner) {
    if (art) {
      art.style.backgroundImage = `url('${chosen.banner}')`;
      art.style.backgroundPosition = bannerPos(chosen);
    } else {
      renderWho();
    }
  } else if (art) {
    art.remove();
  }
}

function whoOpen() {
  whoSel = Math.max(0, profiles.list.findIndex((x) => x.id === profiles.active.id));
  $('#who').hidden = false;
  renderWho();
  requestAnimationFrame(whoPoll);
}

function whoClose() {
  $('#who').hidden = true;
  if (startingUp) profileReady();
}

async function whoPick(i) {
  if (i === -1 || i === profiles.list.length) {
    // "Gerenciar perfis" / "Adicionar perfil": the profiles page, with the new profile form open.
    whoClose();
    await openProfiles();
    if (i !== -1) {
      profileForm = { id: null, name: '', color: profiles.colors[profiles.list.length % profiles.colors.length] };
      render();
    }
    return;
  }
  const p = profiles.list[i];
  if (!p) return;
  if (await switchProfile(p.id)) whoClose();
}

// Left and right go through the profiles (and "Adicionar"); down reaches "Gerenciar perfis".
function whoMove(dx, dy = 0) {
  const last = whoCanAdd() ? profiles.list.length : profiles.list.length - 1;
  if (dy > 0) whoSel = -1;
  else if (dy < 0 && whoSel === -1) whoSel = 0;
  else if (dx && whoSel !== -1) whoSel = Math.max(0, Math.min(last, whoSel + dx));
  whoMark();
}

function whoBack() {
  // At start someone has to be chosen; later the screen closes without switching.
  if (!startingUp) $('#who').hidden = true;
}

function whoPoll(t) {
  if ($('#who').hidden) return;
  const p = readPad();
  if (p) {
    if (p.changed) renderWho();
    const e = padEdges(whoPad, p, t, [400, 160]);
    if (e.ok) whoPick(whoSel);
    if (e.back) whoBack();
    if (e.dx || e.dy) whoMove(e.dx, e.dy);
  }
  requestAnimationFrame(whoPoll);
}

document.addEventListener('keydown', (e) => {
  if ($('#who').hidden) return;
  const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (keys[e.key]) { whoMove(...keys[e.key]); e.preventDefault(); }
  else if (e.key === 'Enter') { whoPick(whoSel); e.preventDefault(); }
  else if (e.key === 'Escape') { whoBack(); e.preventDefault(); }
});

// ---- Conquistas ----

const achCache = {};   // id -> 'loading' | GameAchievements
let achSettings = null;
let achSummary = null;

function achItem(a) {
  const locked = !a.unlocked_at;
  const secret = locked && a.hidden;
  const pct = a.goal ? Math.round((a.value / a.goal) * 100) : 0;
  return `
    <li class="ach${locked ? ' locked' : ''}">
      <span class="ach-badge">${secret ? '❔' : esc(a.badge || '🏆')}</span>
      <span class="ach-text">
        <b>${secret ? 'Conquista secreta' : esc(a.title)}</b>
        <span class="muted">${secret ? 'Continue jogando para descobrir.' : esc(a.description)}</span>
        ${locked && !secret && a.goal > 1 ? `<span class="ach-bar"><span style="width:${pct}%"></span></span>` : ''}
        ${a.unlocked_at ? `<span class="muted small-text">Desbloqueada em ${sessionDate(a.unlocked_at)}</span>` : ''}
      </span>
      <span class="ach-pts">${a.points}</span>
    </li>`;
}

function achievementsBoxHtml(g) {
  const c = achCache[g.id];
  if (!c || c === 'loading') return '<div class="box"><h3>Conquistas</h3><p class="muted">Carregando…</p></div>';
  const own = c.list.filter((a) => a.id && c.source && !['primeira-sessao', 'uma-hora', 'dez-horas', 'cinquenta-horas', 'maratona', 'frequentador'].includes(a.id));
  return `
    <details class="box ach-box" ${c.unlocked ? 'open' : ''}>
      <summary><h3>Conquistas: ${c.unlocked} de ${c.total} · ${c.points} de ${c.total_points} pontos</h3></summary>
      <div class="progress"><div style="width:${c.total ? Math.round((c.unlocked / c.total) * 100) : 0}%"></div></div>
      <ul class="achs">${c.list.map(achItem).join('')}</ul>
      <p class="muted">Conquistas do Shelfport, do perfil ${esc(profiles ? profiles.active.name : '')}: tempo de jogo e sessões${c.source ? `, além do progresso lido do seu save (só leitura; o save nunca é alterado). ${c.save_read ? '' : '<b>O save deste jogo ainda não foi encontrado.</b>'}` : '.'}
        Não são conquistas do RetroAchievements.</p>
      ${own.length && c.source ? `<p class="muted small-text">${esc(c.source)}</p>` : ''}
    </details>`;
}

function decorateAchievements(g) {
  if (!g.in_library) return;
  if (achCache[g.id] === undefined) {
    achCache[g.id] = 'loading';
    setTimeout(async () => {
      try {
        achCache[g.id] = await invoke('get_achievements', { id: g.id });
      } catch {
        delete achCache[g.id];
        return;
      }
      if (openId === g.id) render();
    }, 0);
  }
  const pane = document.querySelector('#pane-conquistas');
  if (pane) pane.insertAdjacentHTML('beforeend', achievementsBoxHtml(g));
}

function achievementSettingsBox() {
  const a = achSettings;
  if (!a) return '';
  return `
    <div class="box">
      <h3>Conquistas</h3>
      <label class="check"><input type="checkbox" id="set-ach-overlay" ${a.overlay ? 'checked' : ''}>
        Mostrar "Conquista desbloqueada" num canto da tela, por cima do jogo.</label>
      <label class="check"><input type="checkbox" id="set-ach-sound" ${a.sound ? 'checked' : ''}>
        Tocar um som junto com o aviso.</label>
      <div class="row">
        <button data-act="ach-settings-save">Salvar</button>
        <button class="ghost" data-act="ach-test">Testar aviso</button>
      </div>
      <p class="muted">O aviso aparece por cima de jogos em janela ou em "tela cheia sem bordas" (borderless). Em tela cheia
        exclusiva o Windows não deixa nenhuma janela aparecer por cima; a conquista fica registrada do mesmo jeito.</p>
    </div>`;
}

function achievementsSummaryHtml() {
  const a = achSummary;
  if (!a) return '<div class="box"><h3>Conquistas</h3><p class="muted">Carregando…</p></div>';
  return `
    <div class="box">
      <h3>Conquistas: ${a.unlocked} de ${a.total} · ${a.points} pontos</h3>
      ${a.recent.length ? `<p><b>Mais recentes</b></p><ul class="achs">${a.recent.map((x) => achItem(x).replace('<b>', `<b>${esc((games.find((g) => g.id === x.game) || {}).title || x.game)}: `)).join('')}</ul>` : '<p class="muted">Nenhuma conquista ainda. Jogue algo!</p>'}
      <ul class="top">${a.games.map(([id, title, done, total]) => `
        <li><span class="name">${esc(title)}</span>
          <span class="track"><span style="width:${total ? Math.round((done / total) * 100) : 0}%"></span></span>
          <span class="muted">${done} de ${total}</span></li>`).join('')}</ul>
    </div>`;
}

// ---- RetroAchievements (só leitura, jogo original em emuladores) ----

const raCache = {};   // id -> 'loading' | RaView | { error }
let raResult = null;  // last "Salvar e testar" on the Perfis page

function raBoxHtml(g) {
  const r = raCache[g.id];
  const emulated = g.kind === 'emulated';
  const head = emulated ? '<h3>RetroAchievements</h3>' : '<h3>RetroAchievements: o jogo original</h3>';
  if (!r || r === 'loading') return `<div class="box">${head}<p class="muted">Carregando…</p></div>`;
  if (r.error) return `<div class="box">${head}<p class="muted">${esc(r.error)}</p>
    <div class="row"><button class="ghost" data-act="ra-refresh">Tentar de novo</button></div></div>`;
  if (!r.linked) {
    return emulated ? `<div class="box">${head}<p class="muted">Jogando pelo PCSX2 com o login do RetroAchievements feito
      nele, cada conquista aparece por cima do jogo. Para ver a lista aqui, ponha o seu usuário e a chave de API em Gerenciar
      perfis.</p></div>` : '';
  }
  if (r.message) return `<div class="box">${head}<p class="muted">${esc(r.message)}</p></div>`;
  const earnedCount = r.achievements.filter((a) => a.earned || a.earned_hardcore).length;
  return `
    <details class="box ra-box">
      <summary>${head}</summary>
      <p><b>${esc(r.user)}</b>: ${r.earned} de ${r.total} conquistas${r.earned_hardcore ? ` (${r.earned_hardcore} no modo hardcore)` : ''}
        ${r.completion ? `· ${esc(r.completion)}` : ''}</p>
      <div class="progress"><div style="width:${r.total ? Math.round((r.earned / r.total) * 100) : 0}%"></div></div>
      <ul class="achs">${r.achievements.map((a) => `
        <li class="ach${a.earned || a.earned_hardcore ? '' : ' locked'}">
          <span class="ach-badge">${a.picture ? `<img src="${a.picture}" alt="">` : '🏆'}</span>
          <span class="ach-text"><b>${esc(a.title)}</b><span class="muted">${esc(a.description)}</span>
            ${a.earned_hardcore ? `<span class="muted small-text">Hardcore em ${esc(a.earned_hardcore)}</span>`
              : a.earned ? `<span class="muted small-text">Em ${esc(a.earned)}</span>` : ''}</span>
          <span class="ach-pts">${a.points}</span>
        </li>`).join('')}</ul>
      <p class="muted">${emulated ? `Conquistas do RetroAchievements neste jogo. Quem desbloqueia é o PCSX2, com o login feito
        nele; o Shelfport mostra cada uma por cima do jogo na hora e atualiza esta lista.`
        : 'Conquistas que você ganhou no RetroAchievements jogando o jogo original em emuladores aprovados por ele. O Shelfport só mostra; jogar o port não desbloqueia nada lá.'}
        Atualizado em ${sessionDate(r.fetched_at)} (no máximo a cada 6 horas). ${earnedCount ? '' : 'Ainda nenhuma ganha.'}</p>
      <div class="row">
        <button class="ghost" data-act="ra-refresh">Atualizar agora</button>
        ${r.page ? `<button class="link" data-act="link" data-url="${esc(r.page)}">Página do jogo no RetroAchievements</button>` : ''}
      </div>
    </details>`;
}

async function loadRa(id, force) {
  raCache[id] = 'loading';
  if (openId === id) render();
  try {
    raCache[id] = await invoke('get_ra', { id, force });
  } catch (e) {
    raCache[id] = { error: String(e) };
  }
  if (openId === id) render();
}

function decorateRa(g) {
  // N64 ports (found by the player's ROM) and PS2 games (by the disc, or what PCSX2 told).
  const ps2 = g.kind === 'emulated' && g.system === 'ps2';
  if (!g.in_library || (!ps2 && (g.kind !== 'port' || g.files_kind !== 'file'))) return;
  if (raCache[g.id] === undefined) {
    raCache[g.id] = 'loading';
    setTimeout(() => loadRa(g.id, false), 0);
  }
  const ach = document.querySelector('#detail .ach-box');
  const pane = document.querySelector('#detail #pane-conquistas');
  if (ach) ach.insertAdjacentHTML('afterend', raBoxHtml(g));
  else if (pane) pane.insertAdjacentHTML('afterbegin', raBoxHtml(g));
}

// ---- Steam achievements: read from the Steam client's files on this PC ----

const steamAchCache = {};   // id -> 'loading' | SteamAchView | { error }
let steamAchShowLocked = false;

async function loadSteamAch(id) {
  steamAchCache[id] = 'loading';
  try {
    steamAchCache[id] = await invoke('get_steam_achievements', { id });
  } catch (e) {
    steamAchCache[id] = { error: String(e) };
  }
  if (openId === id) render();
}

function steamAchHtml(g) {
  const r = steamAchCache[g.id];
  const head = '<h3>Conquistas da Steam</h3>';
  if (!r || r === 'loading') return `<div class="box">${head}<p class="muted">Lendo as conquistas que a Steam guarda neste PC…</p></div>`;
  if (r.error) return `<div class="box">${head}<p class="muted">${esc(r.error)}</p></div>`;
  if (!r.found) {
    return `<div class="box">${head}<p class="muted">A Steam ainda não guardou as conquistas deste jogo neste PC. Elas aparecem
      aqui depois da primeira vez que você abrir o jogo pela Steam (se o jogo tiver conquistas).</p></div>`;
  }
  const done = r.achievements.filter((a) => a.unlocked_at);
  const rest = r.achievements.filter((a) => !a.unlocked_at);
  const item = (a) => {
    const secret = a.hidden && !a.unlocked_at;
    return `<li class="ach${a.unlocked_at ? '' : ' locked'}">
      <span class="ach-badge">${a.picture && !secret ? `<img src="${a.picture}" alt="">` : secret ? '❔' : '🏆'}</span>
      <span class="ach-text"><b>${secret ? 'Conquista secreta' : esc(a.title)}</b>
        <span class="muted">${secret ? 'Ela aparece quando você desbloquear.' : esc(a.description)}</span>
        ${a.unlocked_at ? `<span class="muted small-text">Em ${sessionDate(a.unlocked_at)}</span>` : ''}</span>
    </li>`;
  };
  return `
    <details class="box ach-box steam-ach" open>
      <summary>${head}</summary>
      <p>${r.unlocked} de ${r.total} desbloqueadas</p>
      <div class="progress"><div style="width:${r.total ? Math.round((r.unlocked / r.total) * 100) : 0}%"></div></div>
      <ul class="achs">${done.map(item).join('')}${steamAchShowLocked ? rest.map(item).join('') : ''}</ul>
      ${rest.length ? `<div class="row"><button class="ghost" data-act="steam-ach-locked">${steamAchShowLocked ? 'Esconder as que faltam' : `Ver as ${rest.length} que faltam`}</button></div>` : ''}
      <p class="muted">Lidas dos arquivos que a própria Steam guarda neste PC; o Shelfport só mostra. Durante o jogo, cada
        conquista nova também aparece no aviso por cima do jogo.</p>
    </details>`;
}

function decorateSteamAch(g) {
  if (!g.in_library || storeTab(g) !== 'steam') return;
  if (steamAchCache[g.id] === undefined) {
    steamAchCache[g.id] = 'loading';
    setTimeout(() => loadSteamAch(g.id), 0);
  }
  const pane = document.querySelector('#detail #pane-conquistas');
  if (pane) pane.insertAdjacentHTML('afterbegin', steamAchHtml(g));
}

function raAccountBox() {
  const p = profiles.active;
  return `
    <div class="box">
      <h3>RetroAchievements do perfil ${esc(p.name)} (opcional)</h3>
      <p class="muted">Com seu usuário e sua chave de API (no site, em Configurações → Chaves → Web API Key), a página de cada
        port de N64 e de cada jogo de PS2 mostra as suas conquistas do RetroAchievements. Só leitura.</p>
      <div class="tags-edit">
        <input type="text" id="ra-user" maxlength="40" value="${esc(p.ra_user)}" placeholder="Usuário">
        <input type="password" id="ra-key" maxlength="64" autocomplete="off" placeholder="${p.has_ra_key ? 'Chave guardada (vazio mantém)' : 'Web API Key'}">
      </div>
      <div class="row">
        <button data-act="ra-save">Salvar e testar</button>
        ${p.has_ra_key ? '<button class="ghost danger" data-act="ra-clear">Desconectar</button>' : ''}
        <button class="link" data-act="link" data-url="https://retroachievements.org/settings">Abrir o site</button>
      </div>
      ${raResult ? `<p class="${raResult.ok ? 'ok-text' : 'bad-text'}">${esc(raResult.message)}</p>` : ''}
      <p class="muted">A chave fica só neste PC e só vai para o RetroAchievements.</p>
    </div>`;
}

// ---- Central de Mods (Thunderstore) ----

const modsState = {};   // id -> { view, loading, error, search, filter, sort, shown, busy, progress }

function modsOf(id) {
  if (!modsState[id]) modsState[id] = { view: null, loading: false, search: '', filter: 'all', sort: 'popular', shown: 40, busy: null, progress: null };
  return modsState[id];
}

async function loadMods(id, force) {
  const m = modsOf(id);
  m.loading = true;
  render();
  try {
    m.view = await invoke('get_mods', { id, force });
  } catch (e) {
    toast(String(e), true);
  }
  m.loading = false;
  render();
}

function openModsPage(id) {
  openId = 'm:' + id;
  const m = modsOf(id);
  if (!m.view) loadMods(id, false);
  else render();
}

function modsBox(g) {
  if (!g.has_mods || !g.in_library || ['not_installed', 'installing'].includes(g.status)) return '';
  return `
    <div class="box mods-teaser">
      <h3>Central de Mods</h3>
      <p class="muted">Mods da comunidade para ${esc(g.title)}, direto da Thunderstore: instale com um clique, com as dependências,
        e ligue ou desligue quando quiser. Cada perfil tem os próprios mods ligados.</p>
      <div class="row"><button class="primary" data-act="mods-open">Abrir Central de Mods</button></div>
    </div>`;
}

const fmtCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} mil` : String(n));

function modRowHtml(r, m, running) {
  const busy = m.busy === r.full_name;
  const p = busy && m.progress ? m.progress : null;
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  let actions;
  if (busy) {
    actions = `<div class="mod-busy"><span class="muted">${p ? `Baixando ${esc(p.package)} (${p.step} de ${p.steps}) · ${pct}%` : 'Preparando…'}</span>
      <div class="progress"><div style="width:${pct}%"></div></div></div>`;
  } else if (r.installed) {
    actions = `
      <label class="switch" title="Ligar ou desligar para o perfil em uso">
        <input type="checkbox" data-act="mod-toggle" data-pkg="${esc(r.full_name)}" ${r.enabled ? 'checked' : ''} ${running || m.busy ? 'disabled' : ''}>
        <span>${r.enabled ? 'Ligado' : 'Desligado'}</span></label>
      ${r.update ? `<button class="small" data-act="mod-install" data-pkg="${esc(r.full_name)}" ${running || m.busy ? 'disabled' : ''}>Atualizar para ${esc(r.version)}</button>` : ''}
      <button class="ghost small danger" data-act="mod-remove" data-pkg="${esc(r.full_name)}" ${running || m.busy ? 'disabled' : ''}>Desinstalar</button>`;
  } else {
    actions = `<button class="primary small" data-act="mod-install" data-pkg="${esc(r.full_name)}" ${running || m.busy ? 'disabled' : ''}>Instalar</button>`;
  }
  return `
    <li class="mod${r.installed ? ' installed' : ''}">
      ${r.icon ? `<img class="mod-icon" src="${esc(r.icon)}" alt="" loading="lazy">` : '<span class="mod-icon"></span>'}
      <div class="mod-main">
        <div class="mod-title"><b>${esc(r.name.replace(/_/g, ' '))}</b> <span class="muted">por ${esc(r.owner)} · v${esc(r.version)}</span>
          ${r.installed ? `<span class="chip ready">instalado${r.as_dependency ? ' (dependência)' : ''}</span>` : ''}
          ${r.update ? '<span class="chip update">versão nova</span>' : ''}
          ${r.deprecated ? '<span class="chip needs_files">descontinuado</span>' : ''}</div>
        <div class="mod-desc">${esc(r.description)}</div>
        <div class="muted small-text">${sizeLabel(r.file_size)} · ${fmtCount(r.downloads)} downloads · ${r.rating} curtidas
          ${r.dependencies.length ? ` · precisa de: ${r.dependencies.map((d) => esc(d.split('-').slice(1).join('-').replace(/_/g, ' '))).join(', ')}` : ''}
          · <button class="link small-text" data-act="link" data-url="${esc(r.page)}">página na Thunderstore</button></div>
      </div>
      <div class="mod-actions">${actions}</div>
    </li>`;
}

function renderModsPage(id) {
  const g = games.find((x) => x.id === id);
  const m = modsOf(id);
  const v = m.view;
  if (!g) { openId = null; render(); return; }
  let body = '<p class="muted">Buscando os mods na Thunderstore…</p>';
  if (v) {
    const q = m.search.trim().toLowerCase();
    let rows = v.rows.filter((r) => !q || (r.name + ' ' + r.owner + ' ' + r.description).toLowerCase().includes(q));
    if (m.filter === 'installed') rows = rows.filter((r) => r.installed);
    if (m.filter === 'updates') rows = rows.filter((r) => r.update);
    if (m.filter === 'libraries') rows = rows.filter((r) => r.categories.includes('Libraries'));
    const sorters = {
      popular: (a, b) => b.rating - a.rating || b.downloads - a.downloads,
      downloads: (a, b) => b.downloads - a.downloads,
      recent: (a, b) => (b.updated > a.updated ? 1 : -1),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    rows.sort((a, b) => (b.installed ? 1 : 0) - (a.installed ? 1 : 0) || sorters[m.sort](a, b));
    const installedCount = v.rows.filter((r) => r.installed).length;
    const updates = v.rows.filter((r) => r.update).length;
    body = `
      ${v.error ? `<div class="box warn"><p>${esc(v.error)}</p></div>` : ''}
      ${v.running ? '<div class="box warn"><p>O jogo está aberto. Feche o jogo para instalar, ligar ou desligar mods.</p></div>' : ''}
      <div class="mods-bar">
        <input type="text" id="mods-search" placeholder="Buscar mods" value="${esc(m.search)}">
        <select id="mods-filter">
          ${[['all', `Todos (${v.rows.length})`], ['installed', `Instalados (${installedCount})`], ['updates', `Com versão nova (${updates})`], ['libraries', 'Bibliotecas']]
            .map(([k, l]) => `<option value="${k}" ${m.filter === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <select id="mods-sort">
          ${[['popular', 'Mais curtidos'], ['downloads', 'Mais baixados'], ['recent', 'Atualizados agora'], ['name', 'Nome']]
            .map(([k, l]) => `<option value="${k}" ${m.sort === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <button class="ghost" data-act="mods-refresh">Atualizar lista</button>
      </div>
      <ul class="mods">${rows.slice(0, m.shown).map((r) => modRowHtml(r, m, v.running)).join('') || '<p class="muted">Nenhum mod encontrado.</p>'}</ul>
      ${rows.length > m.shown ? `<div class="row"><button class="ghost" data-act="mods-more">Mostrar mais (${rows.length - m.shown})</button></div>` : ''}
      <div class="box">
        <h3>Coleções</h3>
        <p class="muted">Guarde os mods ligados agora com um nome (por exemplo "Minha run HD") e troque de conjunto com um clique.</p>
        <div class="tags-edit">
          <input type="text" id="collection-name" maxlength="40" placeholder="Nome da coleção">
          <button data-act="collection-save">Salvar mods ligados</button>
        </div>
        ${v.collections.length ? `<ul class="collections">${v.collections.map((c) => `
          <li><b>${esc(c.name)}</b> <span class="muted">${c.packages.length} mod(s)</span>
            <button class="small" data-act="collection-apply" data-name="${esc(c.name)}" ${v.running ? 'disabled' : ''}>Usar</button>
            <button class="ghost small danger" data-act="collection-delete" data-name="${esc(c.name)}">Apagar</button></li>`).join('')}</ul>` : ''}
      </div>
      ${v.gone.length ? `<p class="muted">Instalados mas fora da Thunderstore agora: ${v.gone.map(esc).join(', ')}.</p>` : ''}
      <p class="muted">Mods são programas feitos pela comunidade: o Shelfport só baixa da Thunderstore e confere se cada mod é
        deste jogo, mas não garante o que eles fazem. Antes de instalar ou ligar um mod, ele faz backup dos seus saves.
        Mods nunca trazem arquivos do jogo original. Pasta dos mods: <code>${esc(v.mods_folder)}</code>
        <button class="link small-text" data-act="mods-folder">abrir</button></p>`;
  }
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="mods-back">← ${esc(g.title)}</button>
    <div class="covers-page mods-page">
      <h2>Central de Mods: ${esc(g.title)}</h2>
      <p class="muted">Da comunidade ${esc(v ? v.community : '')} na Thunderstore · perfil ${esc(profiles ? profiles.active.name : '')}
        ${v && v.fetched_at ? ` · lista de ${sessionDate(v.fetched_at)}` : ''}</p>
      ${body}
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener(el.type === 'checkbox' ? 'change' : 'click', () => act(el.dataset.act, g, el)));
  const search = document.getElementById('mods-search');
  if (search) {
    search.addEventListener('input', () => {
      m.search = search.value;
      m.shown = 40;
      const pos = search.selectionStart;
      render();
      const again = document.getElementById('mods-search');
      again.focus();
      again.setSelectionRange(pos, pos);
    });
  }
  const filter = document.getElementById('mods-filter');
  if (filter) filter.addEventListener('change', () => { m.filter = filter.value; m.shown = 40; render(); });
  const sort = document.getElementById('mods-sort');
  if (sort) sort.addEventListener('change', () => { m.sort = sort.value; render(); });
}

listen('mod-progress', (e) => {
  const m = modsState[e.payload.id];
  if (!m) return;
  m.progress = e.payload;
  if (openId === 'm:' + e.payload.id) render();
});

let statsData = null;

async function openStats() {
  openId = '__stats';
  statsData = null;
  achSummary = null;
  render();
  // getTimezoneOffset is minutes WEST of UTC; the backend wants east.
  statsData = await call('get_stats', { offsetMinutes: -new Date().getTimezoneOffset() });
  if (openId === '__stats') render();
  try {
    statsSessions = (await invoke('get_sessions')) || [];
  } catch {
    statsSessions = [];
  }
  if (openId === '__stats') render();
  achSummary = await call('get_achievement_summary');
  if (openId === '__stats') render();
}

// ---- Retrospectiva: one year of play, summed here from the sessions ----
let statsSessions = null;
let recapYear = null;
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function recapOf(sessions, year) {
  const r = { seconds: 0, sessions: 0, days: new Set(), games: {}, months: Array(12).fill(0), weekdays: Array(7).fill(0), longest: null };
  for (const s of sessions) {
    const d = new Date(s.start * 1000);
    if (d.getFullYear() !== year) continue;
    r.seconds += s.seconds;
    r.sessions += 1;
    r.days.add(`${d.getMonth()}-${d.getDate()}`);
    r.games[s.id] = (r.games[s.id] || 0) + s.seconds;
    r.months[d.getMonth()] += s.seconds;
    r.weekdays[d.getDay()] += s.seconds;
    if (!r.longest || s.seconds > r.longest.seconds) r.longest = s;
  }
  return r;
}

function recapHtml(title) {
  if (!statsSessions || !statsSessions.length) return '';
  const years = [...new Set(statsSessions.map((s) => new Date(s.start * 1000).getFullYear()))].sort((a, b) => b - a);
  const year = years.includes(recapYear) ? recapYear : years[0];
  const r = recapOf(statsSessions, year);
  const top = Object.entries(r.games).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = Math.max(1, ...top.map(([, s]) => s));
  const best = (list) => list.indexOf(Math.max(...list));
  const monthMax = Math.max(1, ...r.months);
  return `
    <div class="box recap">
      <div class="recap-head">
        <h3>Retrospectiva de ${year}</h3>
        ${years.length > 1 ? `<div class="recap-years">${years.map((y) => `<button class="${y === year ? 'on' : 'ghost'} small" data-recap="${y}">${y}</button>`).join('')}</div>` : ''}
      </div>
      <div class="recap-big">
        <div><b>${shortTime(r.seconds)}</b><span>de jogo</span></div>
        <div><b>${r.days.size}</b><span>dia(s) com jogo</span></div>
        <div><b>${Object.keys(r.games).length}</b><span>jogo(s) diferentes</span></div>
        <div><b>${r.sessions}</b><span>sessões</span></div>
      </div>
      <div class="recap-cols">
        <div>
          <h4>Os mais jogados do ano</h4>
          <ol class="recap-top">${top.map(([id, s], i) => `
            <li><span class="recap-n">${i + 1}</span><span class="name">${esc(title(id))}</span>
              <span class="track"><span style="width:${Math.round((s / max) * 100)}%"></span></span>
              <span class="muted">${shortTime(s)}</span></li>`).join('')}</ol>
        </div>
        <div>
          <h4>Mês a mês</h4>
          <div class="recap-months">${r.months.map((s, i) => `
            <span title="${MONTHS[i]}: ${shortTime(s)}"><i style="height:${Math.max(3, Math.round((s / monthMax) * 100))}%"${s === monthMax && s ? ' class="top"' : ''}></i><em>${MONTHS[i][0].toUpperCase()}</em></span>`).join('')}</div>
          <p class="muted">O mês mais jogado foi ${MONTHS[best(r.months)]}; o dia da semana, ${WEEKDAYS[best(r.weekdays)]}.
            ${r.longest ? `A maior sessão foi de ${shortTime(r.longest.seconds)}, em ${esc(title(r.longest.id))}.` : ''}</p>
        </div>
      </div>
    </div>`;
}

function bars(buckets, label) {
  const max = Math.max(1, ...buckets.map((b) => b.seconds));
  return `<div class="bars">${buckets.map((b) => `
    <div class="bar" title="${esc(dayDate(b.day).toLocaleDateString('pt-BR', { timeZone: 'UTC' }))}: ${shortTime(b.seconds)}">
      <div class="fill" style="height:${Math.round((b.seconds / max) * 100)}%"></div>
      <span>${esc(label(b))}</span>
    </div>`).join('')}</div>`;
}

// Day number (days since 1970-01-01 in the player's time zone) as a date.
const dayDate = (day) => new Date(day * 86400000);
const dayLabel = (b) => dayDate(b.day).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const weekdayLabel = (b) => dayDate(b.day).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');

function renderStats() {
  const s = statsData;
  let body = '<p class="muted">Calculando…</p>';
  if (s) {
    const title = (id) => s.titles[id] || id;
    const thisWeek = s.weeks.length ? s.weeks[s.weeks.length - 1].seconds : 0;
    const topMax = Math.max(1, ...s.games.map((g) => g.seconds));
    body = `
      <div class="stats big">
        <div><div class="k">Tempo total na biblioteca</div><div class="v">${playTime(s.library_seconds)}</div></div>
        <div><div class="k">Esta semana</div><div class="v">${shortTime(thisWeek)}</div></div>
        <div><div class="k">Sessões registradas</div><div class="v">${s.sessions}</div></div>
        <div><div class="k">Dias seguidos jogando</div><div class="v">${s.streak_days}</div></div>
      </div>
      <div class="box"><h3>Últimos 14 dias</h3>${bars(s.days, weekdayLabel)}</div>
      <div class="box"><h3>Últimas 12 semanas</h3>${bars(s.weeks, dayLabel)}
        <p class="muted">Cada barra é uma semana, de segunda a domingo, marcada pela segunda-feira.</p></div>
      <div class="box">
        <h3>Mais jogados</h3>
        ${s.games.length ? `<ul class="top">${s.games.slice(0, 10).map((g) => `
          <li>
            <span class="name">${esc(title(g.id))}</span>
            <span class="track"><span style="width:${Math.round((g.seconds / topMax) * 100)}%"></span></span>
            <span class="muted">${shortTime(g.seconds)} · ${g.sessions} sessão(ões)</span>
          </li>`).join('')}</ul>` : '<p class="muted">Ainda não há sessões registradas. Jogue algo pelo Shelfport!</p>'}
        ${s.longest ? `<p class="muted">Maior sessão: ${shortTime(s.longest.seconds)} de ${esc(title(s.longest.id))}, em ${sessionDate(s.longest.start)}.</p>` : ''}
      </div>
      ${recapHtml(title)}
      ${pickUpHtml()}
      <div class="box">
        <h3>Estado dos ${s.library_games} jogo(s) da biblioteca</h3>
        <div class="tags-edit">${COMPLETION.filter(([k]) => s.completion[k]).map(([k, label]) =>
          `<span class="tag">${label}: ${s.completion[k]}</span>`).join('') || '<span class="muted">Biblioteca vazia.</span>'}</div>
      </div>
      <p class="muted">As estatísticas por dia e semana vêm do histórico de sessões, que começou na versão 0.12.
        O tempo total inclui o que foi jogado antes.</p>
      ${achievementsSummaryHtml()}`;
  }
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="covers-page">
      <h2>Estatísticas</h2>
      ${body}
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, null, el)));
  document.querySelectorAll('#detail [data-recap]').forEach((el) => el.addEventListener('click', () => {
    recapYear = Number(el.dataset.recap);
    render();
  }));
  document.querySelectorAll('#detail [data-pick]').forEach((el) => el.addEventListener('click', async () => {
    const id = el.dataset.id;
    if (el.dataset.pick === 'open') return openGame(id);
    try {
      await invoke('play', { id });
      setGame(await invoke('get_game', { id }));
    } catch (e) {
      toast(String(e), true);
    }
  }));
}

// "Para retomar" (an hour or more, untouched for 45 days) and "Ainda esperando" (never opened).
function pickUpHtml() {
  const mine = games.filter((g) => g.in_library && !g.hidden && !['not_installed', 'missing'].includes(g.status));
  const resume = mine.filter(isResume).sort((a, b) => (b.total_seconds || 0) - (a.total_seconds || 0)).slice(0, 8);
  const waiting = mine.filter(isWaiting).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')).slice(0, 8);
  const row = (g, note) => `
    <li>${g.cover ? `<img src="${g.cover}" alt="">` : '<span class="pick-blank"></span>'}
      <span class="name">${esc(g.title)}<span class="muted">${note}</span></span>
      <button class="primary small" data-pick="play" data-id="${esc(g.id)}" ${g.status === 'ready' ? '' : 'disabled'}>Jogar</button>
      <button class="ghost small" data-pick="open" data-id="${esc(g.id)}">Ver</button></li>`;
  const box = (title, intro, list, note, none) => `
    <div class="box">
      <h3>${title}</h3>
      <p class="muted">${intro}</p>
      ${list.length ? `<ul class="pick-list">${list.map((g) => row(g, note(g))).join('')}</ul>` : `<p class="muted">${none}</p>`}
    </div>`;
  return `<div class="pick-up">
    ${box('Para retomar', 'Jogos em que você passou de 1 hora e que estão parados há mais de 45 dias.', resume,
      (g) => `${playTime(g.total_seconds)} · última vez ${daysAgo(g.last_played)}`, 'Nenhum jogo parado há tanto tempo.')}
    ${box('Ainda esperando', 'Jogos que estão na biblioteca e que você nunca abriu.', waiting, () => 'nunca jogado', 'Você já abriu todos os jogos da biblioteca.')}
  </div>`;
}

// Banner above the page and "Sobre o jogo" under the play time, for games in the library.
function decorateMeta(g) {
  if (!g.in_library) return;
  if (metaCache[g.id] === undefined) {
    // Asked after this render, so the page is not drawn twice inside itself.
    metaCache[g.id] = 'loading';
    setTimeout(() => loadMeta(g.id), 0);
  }
  const detail = document.querySelector('#detail .detail');
  if (!detail) return;
  const m = metaCache[g.id];
  const geral = document.querySelector('#pane-geral');
  if (geral) geral.insertAdjacentHTML('afterbegin', aboutBox(g));
}

function coverColumn(g) {
  if (!boxesOn()) return coverColumnFlat(g);
  if (g.in_library) loadBack(g);
  return `
    <div class="box-stage">${boxHtml(wholeCover(g), { back: g.in_library ? boxBackHtml(g) : '', flipped: !!boxFlipped[g.id] })}</div>
    ${g.in_library ? `
      <div class="cover-actions">
        <button data-act="box-flip">${boxFlipped[g.id] ? 'Ver a frente' : 'Virar a caixa'}</button>
        <button class="ghost" data-act="cover-choose">Escolher capa</button>
        ${['custom', 'downloaded'].includes(g.cover_source) ? '<button class="ghost" data-act="cover-clear">Restaurar</button>' : ''}
        <button class="ghost" data-act="back-choose">Imagem do verso</button>
        ${backArt[g.id] ? '<button class="ghost" data-act="back-clear">Tirar verso</button>' : ''}
      </div>
      ${g.cover_source ? `<p class="muted small-text">${COVER_SOURCE[g.cover_source]}</p>` : ''}` : ''}`;
}

function coverColumnFlat(g) {
  if (!g.in_library) return coverHtml(g);
  return `
    ${coverHtml(g)}
    ${g.cover_source ? `<p class="muted">${COVER_SOURCE[g.cover_source]}</p>` : ''}
    <div class="cover-actions">
      <button data-act="cover-choose">Escolher capa</button>
      ${['custom', 'downloaded'].includes(g.cover_source) ? '<button class="ghost" data-act="cover-clear">Restaurar</button>' : ''}
    </div>`;
}

let coverTemplates = null;   // loaded when the covers page opens
let coverReport = null;      // last "Baixar capas" result

function renderCovers() {
  const report = coverReport ? `
    <div class="box ${coverReport.missing.length ? 'warn' : 'ok'}">
      <h3>${coverReport.downloaded} capa(s) baixada(s)</h3>
      ${coverReport.missing.length ? `<p>Sem capa encontrada: ${coverReport.missing.map(esc).join(', ')}.</p>
        <p class="muted">Para esses, use "Escolher capa" na página do jogo ou adicione um endereço abaixo.</p>` : ''}
    </div>` : '';
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="covers-page">
      <h2>Capas</h2>
      <p>Funciona como o baixador de capas do PCSX2: para cada jogo da biblioteca sem capa, o Shelfport
        tenta os endereços abaixo e guarda a primeira imagem que encontrar. Cada capa é baixada uma vez só.</p>
      <div class="box">
        <h3>Ordem das capas</h3>
        <ol>
          <li>A imagem que você escolheu na página do jogo.</li>
          <li>A imagem dos seus próprios arquivos do jogo (por exemplo, o ícone do dump de PS4).</li>
          <li>Uma capa baixada: primeiro das fontes do catálogo do Shelfport, depois dos seus endereços.</li>
          <li>Uma capa da SteamGridDB ou da IGDB, se você colocou sua chave em Configurações.</li>
          <li>Para jogos de PC sem capa, o ícone do programa.</li>
        </ol>
      </div>
      <div class="row">
        <button class="primary" data-act="covers-download">Baixar capas que faltam</button>
        <button data-act="meta-all">Buscar na SteamGridDB e IGDB</button>
      </div>
      ${report}
      ${metaReport ? `
        <div class="box ${metaReport.found < metaReport.looked_up ? 'warn' : 'ok'}">
          <h3>${metaReport.looked_up ? `${metaReport.found} de ${metaReport.looked_up} jogo(s) encontrado(s)` : 'Todos os jogos já tinham sido buscados'}</h3>
          <p class="muted">Jogos já buscados não são buscados de novo. Para um jogo não encontrado, use "Buscar com outro nome" na página dele.</p>
        </div>` : ''}
      <div class="box">
        <h3>Seus endereços de capas (opcional)</h3>
        <p>Um endereço por linha, começando com <code>https://</code>. Use <code>\${serial}</code> para o código do jogo
          (como <code>CUSA01715</code>) e <code>\${title}</code> para o nome do jogo.</p>
        <textarea id="templates" spellcheck="false" placeholder="https://exemplo.com/capas/\${serial}.jpg">${esc((coverTemplates || []).join('\n'))}</textarea>
        <div class="row"><button data-act="covers-save">Salvar endereços</button></div>
        <p class="muted">As capas ficam só no seu PC. Os endereços são escolhidos por você; o Shelfport só aceita imagens (PNG, JPG ou WEBP) de até 10 MB.</p>
      </div>
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, null, el)));
}

async function openCovers() {
  openId = '__covers';
  coverReport = null;
  metaReport = null;
  coverTemplates = await call('get_cover_templates');
  render();
}

// ---- Seu PC: what stands between this PC and the game, graphics card and API ----

const pcChecks = {};   // id -> 'loading' | [{level, text, link}]
const gfx = {};        // id -> 'loading' | {gpus, preference, api, n64}
let pcInfo = null;     // {info, report} for Configurações

async function loadPcCheck(id) {
  pcChecks[id] = 'loading';
  try {
    pcChecks[id] = await invoke('pc_check', { id });
  } catch {
    pcChecks[id] = [];
  }
  if (openId === id) render();
}

async function loadGfx(id) {
  gfx[id] = 'loading';
  try {
    gfx[id] = await invoke('get_graphics', { id });
  } catch {
    gfx[id] = null;
  }
  if (openId === id) render();
}

const FIX_LABEL = { vc_x64: 'Instalar Visual C++', vc_x86: 'Instalar Visual C++ (x86)', directx: 'Instalar DirectX', hydrate: 'Baixar agora' };

function findingLink(f) {
  const fix = f.fix && FIX_LABEL[f.fix]
    ? ` <button class="small${f.level === 'bad' ? ' primary' : ''}" data-act="${f.fix === 'hydrate' ? 'fix-hydrate' : 'fix-runtime'}" data-v="${esc(f.fix)}">${FIX_LABEL[f.fix]}</button>`
    : '';
  return fix + (f.link ? ` <button class="link" data-act="link" data-url="${esc(f.link[1])}">${esc(f.link[0])}</button>` : '');
}

// After a fix everything is checked again (a runtime counts for every game).
async function recheckAll() {
  for (const k of Object.keys(pcChecks)) delete pcChecks[k];
  pcInfo = openId === '__settings' ? await invoke('get_pc_info', { refresh: false }).catch(() => pcInfo) : null;
  render();
}

// `which`: 'bad' for the top of the page (only when the game cannot run as it is), 'warn' for Ajustes.
function pcCheckBox(g, which = 'bad') {
  const list = pcChecks[g.id];
  if (list === undefined) {
    setTimeout(() => loadPcCheck(g.id), 0);
    return '';
  }
  if (!Array.isArray(list) || !list.length) return '';
  const bad = list.some((x) => x.level === 'bad');
  if ((which === 'bad') !== bad) return '';
  if (list.every((x) => x.level === 'ok')) {
    return `<p class="muted pc-ok">Seu PC: ${esc(list[0].text)}</p>`;
  }
  const items = list.filter((x) => x.level !== 'ok')
    .map((x) => `<li class="${x.level === 'bad' ? 'bad-text' : ''}">${esc(x.text)}${findingLink(x)}</li>`).join('');
  const fixable = list.some((x) => x.level === 'bad' && x.fix);
  const checked = g.kind === 'pc_game'
    ? 'O Shelfport conferiu os arquivos que o jogo usa (DLLs, OneDrive, caminhos longos).'
    : 'O Shelfport conferiu processador, placa de vídeo, driver, Windows, o Visual C++ e os arquivos que o jogo usa. Detalhes em Configurações > Seu PC.';
  return `
    <div class="box ${bad ? 'bad' : 'warn'}">
      <h3>${!bad ? 'Antes de jogar: pode dar problema' : fixable ? 'Antes de jogar: falta uma coisa' : 'Este jogo não deve abrir assim'}</h3>
      <ul>${items}</ul>
      <p class="muted">${checked}</p>
    </div>`;
}

// ---- Avisos em três tons (ideias R6 e R7 da rodada de 16/12/2026) ----
// One box, three moods, told apart by words first and colour second: `calm` (all is well, just so
// you know: no coloured edge), `action` (something to do, one button) and `error` (the game
// broke: the red of before). The icons are ours.
const NOTICE_ICONS = {
  calm: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r=".9" class="fill"/>',
  action: '<path d="M12 3.8 21 19.5H3z"/><path d="M12 10v4.4"/><circle cx="12" cy="17" r=".9" class="fill"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  // a closed box, its lid taped: the project packed up and left
  closed: '<path d="M3.5 8 12 3.8 20.5 8v8.6L12 20.8l-8.5-4.2z"/><path d="M3.5 8 12 12.2 20.5 8M12 12.2v8.6"/><path d="m7.6 5.9 8.6 4.2"/>',
};

function noticeBox({ tone = 'calm', icon = null, title, body = '', actions = '', extra = '' }) {
  return `
    <div class="box notice" data-tone="${tone}">
      <svg class="notice-ico" viewBox="0 0 24 24" aria-hidden="true">${NOTICE_ICONS[icon || tone]}</svg>
      <div class="notice-body">
        <h3>${title}</h3>
        ${body}
        ${actions ? `<div class="row">${actions}</div>` : ''}
        ${extra}
      </div>
    </div>`;
}

// R6: the project left GitHub (lib.rs check_updates marks it only on GitHub's own 404 or 451,
// never on a failed connection). Calm: nothing broke here.
function goneDay(g) {
  return new Date(g.gone.since * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function goneBox(g) {
  if (!g.gone || !g.in_library) return '';
  const b = backupCache[g.id];
  const last = b && typeof b === 'object' && Array.isArray(b.backups) && b.backups[0];
  const hasSaves = !!(b && typeof b === 'object' && Array.isArray(b.sources) && b.sources.length);
  const what = g.gone.blocked
    ? `O Shelfport notou em ${goneDay(g)} que o GitHub bloqueou o acesso à página do projeto.`
    : `O Shelfport notou em ${goneDay(g)} que a página do projeto não está mais no GitHub: foi apagada ou ficou privada.`;
  return noticeBox({
    tone: 'calm',
    icon: 'closed',
    title: g.gone.blocked ? 'O projeto deste port foi bloqueado no GitHub' : 'O projeto deste port saiu do GitHub',
    body: `<p>${what}</p>
      <p>O que você instalou continua funcionando${last ? `, e o último backup dos saves é de ${sessionDate(last.created)}` : ''}.
        Não haverá mais versões novas por aqui.</p>`,
    actions: `${hasSaves ? '<button data-act="backup-now">Fazer backup agora</button>' : ''}${hasSaves || last ? '<button class="ghost" data-act="backup-folder">Abrir pasta dos backups</button>' : ''}`,
  });
}

function lostFilesBox(g) {
  if (!g.lost_files) return '';
  return `
    <div class="box bad">
      <h3>Os arquivos do port sumiram da pasta</h3>
      <p>A pasta continua lá, mas o programa do jogo não. Quase sempre é o antivírus. Com programas novos e sem
        assinatura pode ser alarme falso, mas nem sempre é.</p>
      <p>Veja o arquivo em Segurança do Windows > Proteção contra vírus e ameaças > Histórico de proteção. Só restaure se o
        port veio da página oficial do projeto pelo Shelfport; na dúvida, pergunte no GitHub do projeto antes. Depois
        clique em Reinstalar. Seus saves são mantidos.</p>
      <div class="row">
        <button data-act="win-security">Abrir Segurança do Windows</button>
        <button class="ghost" data-act="${g.kind === 'community' ? 'community-update' : 'install'}">Reinstalar</button>
      </div>
    </div>`;
}

const diagnoses = {};   // id -> null | diagnosis (diagnose.rs), shown until dismissed

async function loadDiagnosis(id) {
  diagnoses[id] = null;
  try {
    diagnoses[id] = await invoke('get_diagnosis', { id });
  } catch { /* nothing to show */ }
  if (diagnoses[id] && openId === id) render();
}

listen('crash', (e) => {
  const d = e.payload;
  diagnoses[d.id] = d;
  delete shaderInfo[d.id];
  // The game broke: the session summary does not ask how it ran (the error box has the report).
  if (resumeAsk && resumeAsk.id === d.id) {
    resumeAsk.crashed = true;
    sessionPaint(resumeAsk);
  }
  const g = games.find((x) => x.id === d.id);
  toast(`${g ? g.title : d.id} fechou com erro. A página do jogo diz o que tentar.`, true);
  if (openId === d.id) render();
});

function crashAction(a) {
  const extra = a.value ? (a.act === 'link' ? ` data-url="${esc(a.value)}"` : ` data-v="${esc(a.value)}"`) : '';
  return ` <button class="link" data-act="${a.act}"${extra}>${esc(a.label)}</button>`;
}

function crashBox(g) {
  if (!g.in_library && g.kind !== 'community' && g.kind !== 'pc_game') return '';
  if (diagnoses[g.id] === undefined) {
    setTimeout(() => loadDiagnosis(g.id), 0);
    return '';
  }
  const d = diagnoses[g.id];
  if (!d) return '';
  if (d === 'loading') return '<p class="muted">Procurando o erro nos registros do Windows…</p>';
  const bad = d.findings.some((f) => f.level === 'bad');
  const when = new Date(d.at * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const items = d.findings.map((f) =>
    `<li class="${f.level === 'bad' ? 'bad-text' : ''}">${esc(f.text)}${f.action ? crashAction(f.action) : ''}</li>`).join('');
  // Red only when the game broke; a scan that found something to look at asks for action.
  return noticeBox({
    tone: bad ? 'error' : 'action',
    title: d.code || (d.seconds !== null && d.seconds !== undefined) ? 'O jogo fechou com erro' : 'Procura de erros',
    body: `<p class="muted">${esc(when)}${d.code ? ` · código ${esc(d.code)}` : ''}${d.module ? ` em ${esc(d.module)}` : ''}</p>
      <ul>${items}</ul>
      <details>
        <summary>Relatório para pedir ajuda</summary>
        <p class="muted">Copie e cole numa issue no GitHub do port. O nome da sua pasta de usuário é escondido; confira o texto antes de enviar.</p>
        <pre class="crash-report">${esc(d.report)}</pre>
      </details>`,
    actions: `
        <button data-act="crash-copy">Copiar relatório</button>
        <button class="ghost" data-act="report-zip">Salvar em .zip</button>
        <button class="ghost" data-act="project">Abrir o GitHub do port</button>
        <button class="ghost" data-act="crash-dismiss">Dispensar</button>`,
  });
}

const shaderInfo = {};   // id -> 'loading' | null | {bytes, files, first_time, driver_changed, backup}

async function loadShaders(id) {
  shaderInfo[id] = 'loading';
  try {
    shaderInfo[id] = await invoke('get_shader_cache', { id });
  } catch {
    shaderInfo[id] = null;
  }
  if (openId === id) render();
}

function shaderBox(g) {
  if (!g.in_library || ['not_installed', 'installing'].includes(g.status)) return '';
  const v = shaderInfo[g.id];
  if (v === undefined) {
    setTimeout(() => loadShaders(g.id), 0);
    return '';
  }
  if (!v || v === 'loading') return '';
  const running = IN_GAME.includes(g.status);
  const size = v.bytes >= 1073741824 ? `${(v.bytes / 1073741824).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(v.bytes / 1048576))} MB`;
  return `
    <details class="box ${v.driver_changed ? 'warn' : ''}" ${v.driver_changed || v.first_time ? 'open' : ''}>
      <summary><h3>Cache de shaders</h3></summary>
      ${v.first_time
        ? `<p>Na primeira vez, o port compila os shaders enquanto você joga: pode haver travadinhas, quedas de FPS e efeitos
            faltando nos primeiros minutos. É normal e melhora sozinho, porque o que já foi compilado fica guardado.</p>`
        : `<p>Guardado: <b>${size}</b> em ${v.files.toLocaleString('pt-BR')} arquivos. Fica guardado ao atualizar ou desinstalar o port.</p>`}
      ${v.driver_changed ? `<p class="bad-text">O driver de vídeo mudou desde a última vez que você jogou. O cache foi feito com o
          driver antigo: se o jogo passar a fechar ao abrir ou mostrar defeitos gráficos, limpe o cache.</p>` : ''}
      <div class="row">
        ${v.first_time ? '' : `<button data-act="shader-clear" ${running ? 'disabled' : ''}>Limpar cache de shaders</button>`}
        ${v.backup ? `<button class="ghost" data-act="shader-undo" ${running ? 'disabled' : ''}>Desfazer limpeza</button>` : ''}
      </div>
      <p class="muted">Limpar não conserta problemas em geral: o port compila tudo de novo, com travadinhas no começo. Vale
        depois de trocar o driver de vídeo ou quando o jogo passou a fechar ao abrir depois de uma atualização.</p>
    </details>`;
}

const GPU_PREFS = [[0, 'Deixar o Windows escolher'], [1, 'Economia de energia'], [2, 'Alto desempenho']];
const APIS = [['Auto', 'Automática'], ['D3D12', 'DirectX 12'], ['Vulkan', 'Vulkan']];

function gfxBox(g) {
  if (!g.in_library || ['not_installed', 'installing', 'missing', 'needs_exe'].includes(g.status)) return '';
  const v = gfx[g.id];
  if (v === undefined) {
    setTimeout(() => loadGfx(g.id), 0);
    return '';
  }
  if (!v || v === 'loading') return '';
  const multi = v.gpus.length >= 2;
  if (!multi && !v.n64) return '';
  const choice = (act, list, current) => list.map(([val, label]) =>
    `<button class="${String(val) === String(current) ? 'primary' : 'ghost'}" data-act="${act}" data-v="${val}">${label}</button>`).join('');
  const running = IN_GAME.includes(g.status);
  return `
    <details class="box" ${v.preference || (v.api && v.api !== 'Auto') ? 'open' : ''}>
      <summary><h3>Vídeo</h3></summary>
      ${multi ? `
        <p><b>Placa de vídeo para este jogo</b></p>
        <div class="row">${choice('gpu-pref', GPU_PREFS, v.preference)}</div>
        <p class="muted">Seu PC tem ${v.gpus.map(esc).join(' e ')}. Em notebook, "Alto desempenho" costuma ser a placa dedicada, a
          mais forte. É a mesma opção de Configurações do Windows > Tela > Gráficos e vale na próxima vez que o jogo abrir.</p>` : ''}
      ${v.n64 ? (v.api ? `
        <p><b>API gráfica</b></p>
        <div class="row">${choice('gfx-api', APIS, v.api)}</div>
        <p class="muted">Se o jogo abre com tela preta, fecha sozinho ou usa a placa integrada, tente Vulkan; se piorar,
          volte para Automática.${running ? ' Feche o jogo para trocar.' : ''}</p>`
        : '<p class="muted">Abra o jogo uma vez para poder escolher a API gráfica (DirectX 12 ou Vulkan) aqui.</p>') : ''}
    </details>`;
}

let fpsStatus = null;   // loaded when Configurações opens
let fpsMessage = null;

function fpsBox() {
  const f = fpsStatus;
  if (!f) return '';
  const done = (ok, text) => `<span class="chip ${ok ? 'ready' : ''}">${text}</span>`;
  const ready = f.tool && f.permission;
  return `
    <div class="box">
      <h3>Contador de FPS</h3>
      <p>Mostra o FPS no canto de cima da tela enquanto você joga. Quem mede é o PresentMon, da Intel, de código aberto e
        usado pelos programas de FPS: ele lê os quadros pelo próprio Windows, sem mexer no jogo, em DirectX e Vulkan.</p>
      <ol class="fps-steps">
        <li>${done(f.tool, f.tool ? 'baixado' : 'falta baixar')} PresentMon
          ${f.tool ? '' : '<button data-act="fps-download">Baixar o PresentMon (1 MB, da página oficial da Intel no GitHub)</button>'}</li>
        <li>${done(f.permission, f.permission ? 'liberado' : f.pending_sign_in ? 'falta sair e entrar' : 'falta liberar')} Permissão do Windows
          ${f.permission ? '' : f.pending_sign_in
            ? '<p class="muted">Já está liberado. Saia da sua conta do Windows e entre de novo (ou reinicie o PC) para valer.</p>'
            : `<button data-act="fps-permission">Liberar (o Windows pede administrador uma vez)</button>
               <p class="muted">Coloca a sua conta no grupo "Usuários de log de desempenho" do Windows, que pode ler as medições de desempenho.
                 É o mesmo que o PresentMon pede. Depois disso, nada mais pede administrador.</p>`}</li>
        <li><label class="check"><input type="checkbox" data-act="fps-toggle" ${f.enabled ? 'checked' : ''} ${ready || f.enabled ? '' : 'disabled'}>
          Mostrar o FPS por cima do jogo</label></li>
      </ol>
      ${fpsMessage ? `<p class="${fpsMessage.ok ? 'ok-text' : 'bad-text'}">${esc(fpsMessage.text)}</p>` : ''}
      ${f.error ? `<p class="bad-text">${esc(f.error)}</p>` : ''}
      <p class="muted">Aparece com o jogo em janela ou em tela cheia sem bordas. Em tela cheia exclusiva o Windows esconde
        qualquer janela por cima; nesse caso, troque o modo de tela nas opções do jogo.</p>
    </div>`;
}

function pcInfoBox() {
  if (!pcInfo) return '<div class="box"><h3>Seu PC</h3><p class="muted">Lendo as informações do PC…</p></div>';
  const i = pcInfo.info;
  const year = (t) => (t ? new Date(t * 1000).toLocaleDateString('pt-BR') : 'data desconhecida');
  const gpus = i.gpus.length ? i.gpus.map((g) => `<li>${esc(g.name)} · driver ${esc(g.driver_version || '?')} de ${year(g.driver_date)}
    ${g.vendor ? ` <button class="link" data-act="link" data-url="${esc(DRIVER_PAGES[g.vendor] || '')}">driver mais novo</button>` : ''}</li>`).join('')
    : '<li class="bad-text">Nenhuma placa de vídeo encontrada.</li>';
  return `
    <div class="box">
      <h3>Seu PC</h3>
      <dl class="pc-info">
        <dt>Sistema</dt><dd>${esc(i.windows)}</dd>
        <dt>Processador</dt><dd>${esc(i.cpu)}<br><span class="muted">Instruções: ${esc(i.cpu_features.join(', ').toUpperCase())}</span></dd>
        <dt>Memória</dt><dd>${i.ram_gb} GB</dd>
        <dt>Vídeo</dt><dd><ul>${gpus}</ul></dd>
        <dt>Visual C++</dt><dd>${i.vc_runtime ? 'instalado' : '<span class="bad-text">não encontrado</span> <button class="small primary" data-act="fix-runtime" data-v="vc_x64">Instalar Visual C++</button> <button class="link" data-act="link" data-url="https://learn.microsoft.com/pt-br/cpp/windows/latest-supported-vc-redist">página da Microsoft</button>'}</dd>
      </dl>
      <div class="row">
        <button data-act="pc-copy">Copiar informações</button>
        <button class="ghost" data-act="report-zip">Salvar relatório em .zip</button>
        <button class="ghost" data-act="pc-refresh">Ler de novo</button>
        <button class="ghost" data-act="win-security">Abrir Segurança do Windows</button>
      </div>
      <p class="muted">Cada port mostra na página dele se algo aqui impede o jogo de rodar. "Copiar informações" ajuda quando
        for pedir ajuda no GitHub do port.</p>
    </div>`;
}

const DRIVER_PAGES = {
  NVIDIA: 'https://www.nvidia.com/pt-br/drivers/',
  AMD: 'https://www.amd.com/pt/support/download/drivers.html',
  Intel: 'https://www.intel.com.br/content/www/br/pt/support/detect.html',
};

function launchBox(g) {
  if (!g.in_library) return '';
  const env = g.env.map((v) => `${v.name}=${v.value}`).join('\n');
  return `
    <details class="box" ${g.launch_args || g.env.length || g.run_as_admin ? 'open' : ''}>
      <summary><h3>Opções de inicialização</h3></summary>
      <label class="check"><input type="checkbox" data-act="run-admin" ${g.run_as_admin ? 'checked' : ''}>
        Abrir como administrador: o Windows pede a sua permissão toda vez que o jogo abrir. O Shelfport liga isto
        sozinho quando o jogo exige administrador. Nesse modo as variáveis de ambiente abaixo não são usadas.</label>
      <p class="muted">Para usuários avançados. Valem quando o jogo é aberto pelo Shelfport (botão Jogar, atalhos e bandeja).</p>
      <p><b>Argumentos</b></p>
      <input type="text" id="launch-args" class="wide" value="${esc(g.launch_args)}" placeholder='Ex.: --fullscreen  ou  --rom "C:\\Meus jogos\\rom.z64"'>
      <p><b>Variáveis de ambiente</b> (uma por linha, NOME=valor)</p>
      <textarea id="launch-env" spellcheck="false" placeholder="DXVK_HUD=fps">${esc(env)}</textarea>
      <div class="row"><button data-act="launch-save">Salvar opções</button></div>
    </details>`;
}

function manageRow(g) {
  return manageBox(g, 'Abrir pasta do jogo', 'Remover da biblioteca não apaga nenhum arquivo.');
}

// "Gerenciar", at the end of Ajustes: folder, favorite, hide, and the two ways out.
function manageBox(g, folderLabel, note) {
  if (!g.in_library) return '';
  return `
    <div class="box">
      <h3>Gerenciar</h3>
      <div class="row">
        <button data-act="folder">${folderLabel}</button>
        <button class="ghost" data-act="favorite">${g.favorite ? '★ Tirar dos favoritos' : '☆ Favoritar'}</button>
        <button class="ghost" data-act="hide">${g.hidden ? 'Mostrar na biblioteca' : 'Ocultar da biblioteca'}</button>
        <button class="ghost" data-act="reset-time">Zerar tempo de jogo</button>
      </div>
      <div class="row">
        ${g.kind === 'port' || g.kind === 'community' ? '<button class="danger" data-act="uninstall">Desinstalar</button>' : ''}
        <button class="ghost danger" data-act="remove">Remover da biblioteca</button>
      </div>
      <p class="muted">${note}</p>
      ${g.install_dir ? `<p class="muted path">${esc(g.install_dir)}</p>` : ''}
    </div>`;
}

// ---- The game page: what matters on top (Jogar and anything wrong), the rest in tabs ----

const pageTab = {};   // page key (game id, '__settings') -> open tab

function pageTabs(key, panes) {
  const cur = panes.some((p) => p[0] === pageTab[key]) ? pageTab[key] : panes[0][0];
  return `
    <nav class="tabs page-tabs">${panes.map(([k, label]) =>
      `<button class="${k === cur ? 'on' : ''}" data-act="page-tab" data-k="${esc(key)}" data-v="${k}">${label}</button>`).join('')}</nav>
    ${panes.map(([k, , html]) => `<div class="pane" id="pane-${k}" ${k === cur ? '' : 'hidden'}>${html}</div>`).join('')}`;
}

function crashScan(g) {
  if (['not_installed', 'installing'].includes(g.status)) return '';
  return `
    <div class="box">
      <h3>O jogo fecha sozinho?</h3>
      <p class="muted">O Shelfport procura o erro nos registros do Windows dos últimos 7 dias, explica o que encontrou e monta
        um relatório para pedir ajuda no GitHub do port.</p>
      <div class="row"><button data-act="crash-scan">Procurar o erro</button></div>
    </div>`;
}

let keyResults = null;   // last "Salvar e testar" of the SteamGridDB / IGDB keys
let metaReport = null;   // last "Buscar na SteamGridDB e IGDB" from the covers page

function keysBox() {
  const saved = (has) => (has ? '<span class="chip ready">chave guardada</span>' : '<span class="chip">sem chave</span>');
  const results = keyResults ? `<ul>${keyResults.map((r) =>
    `<li class="${r.ok ? 'ok-text' : 'bad-text'}">${esc(r.message)}</li>`).join('')}</ul>` : '';
  return `
    <div class="box">
      <h3>Capa, banner e descrição dos jogos</h3>
      <p>Com uma chave gratuita sua, o Shelfport busca na <b>SteamGridDB</b> (capas e banners feitos pela comunidade)
        e na <b>IGDB</b> (descrição, ano, gêneros, capa e arte) as informações dos jogos da sua biblioteca.
        Cada jogo é buscado uma vez e fica guardado no seu PC.</p>
      <p><b>SteamGridDB</b> ${saved(settings.has_steamgriddb)}
        <button class="link" data-act="link" data-url="${esc(settings.sgdb_key_page)}">pegar minha chave</button></p>
      <details class="key-help">
        <summary>Como pegar a chave da SteamGridDB (1 minuto)</summary>
        <ol>
          <li>Clique em "pegar minha chave": abre a página de API da SteamGridDB.</li>
          <li>Entre com a sua conta Steam (botão Login no alto da página).</li>
          <li>Clique em "Generate API Key" e copie a chave que aparece.</li>
          <li>Cole no campo abaixo e clique em "Salvar e testar".</li>
        </ol>
      </details>
      <input type="password" id="key-sgdb" class="wide" autocomplete="off" placeholder="${settings.has_steamgriddb ? 'Deixe vazio para manter a chave guardada' : 'Chave de API da SteamGridDB'}">
      <p><b>IGDB</b> ${saved(settings.has_igdb)}
        <button class="link" data-act="link" data-url="https://dev.twitch.tv/console/apps">abrir o console da Twitch</button></p>
      <details class="key-help">
        <summary>Como pegar a chave da IGDB (5 minutos)</summary>
        <ol>
          <li>A IGDB é da Twitch. Entre no console da Twitch com a sua conta; ela precisa ter a verificação em duas etapas ligada.</li>
          <li>Clique em "Register Your Application". Nome: qualquer um (ex.: Shelfport do Fulano). OAuth Redirect URL:
            <code>http://localhost</code>. Categoria: Application Integration. Tipo: Confidential.</li>
          <li>Depois de criar, clique em "Manage": copie o Client ID e clique em "New Secret" para gerar o Client Secret.</li>
          <li>Cole os dois abaixo e clique em "Salvar e testar".</li>
        </ol>
      </details>
      <input type="text" id="key-igdb-id" class="wide" autocomplete="off" placeholder="${settings.has_igdb ? 'Client ID (vazio mantém o guardado)' : 'Client ID'}">
      <input type="password" id="key-igdb-secret" class="wide" autocomplete="off" placeholder="${settings.has_igdb ? 'Client Secret (vazio mantém o guardado)' : 'Client Secret'}">
      <div class="row">
        <button data-act="keys-save">Salvar e testar</button>
        ${settings.has_steamgriddb || settings.has_igdb ? '<button class="ghost danger" data-act="keys-clear">Apagar as chaves</button>' : ''}
      </div>
      ${results}
      <p class="muted">As chaves ficam só neste PC (no arquivo de configurações do Shelfport) e só são enviadas para os próprios sites.
        Basta uma das duas; com as duas, a capa e o banner vêm primeiro da SteamGridDB e a descrição da IGDB.</p>
    </div>`;
}

let ghTokenResult = null;   // last "Salvar e testar" of the GitHub token

function githubTokenBox() {
  const result = ghTokenResult ? `<p class="${ghTokenResult.ok ? 'ok-text' : 'bad-text'}">${esc(ghTokenResult.message)}</p>` : '';
  return `
    <div class="box">
      <h3>Token do GitHub (opcional)</h3>
      <p>Sem login, o GitHub responde 60 consultas por hora para cada PC. Quem tem muitos jogos ou usa bastante a aba
        Comunidade pode chegar nesse limite. Com um token seu, ele sobe para 5.000 por hora.</p>
      <p>${settings.has_github_token ? '<span class="chip ready">token guardado</span>' : '<span class="chip">sem token</span>'}
        <button class="link" data-act="link" data-url="https://github.com/settings/tokens/new?description=Black%20Flag">criar um token no GitHub</button></p>
      <p class="muted">Na página do GitHub, escolha a validade e clique em Generate token sem marcar nenhuma permissão:
        o Shelfport só lê páginas públicas.</p>
      <input type="password" id="gh-token" class="wide" autocomplete="off" placeholder="${settings.has_github_token ? 'Deixe vazio para manter o token guardado' : 'ghp_… ou github_pat_…'}">
      <div class="row">
        <button data-act="gh-token-save">Salvar e testar</button>
        ${settings.has_github_token ? '<button class="ghost danger" data-act="gh-token-clear">Apagar o token</button>' : ''}
      </div>
      ${result}
      <p class="muted">O token fica só neste PC e só é enviado para a API do GitHub. Não mostre para ninguém.</p>
    </div>`;
}

let backupSettings = null;   // loaded when Configurações opens

function backupSettingsBox() {
  const b = backupSettings;
  if (!b) return '';
  return `
    <div class="box">
      <h3>Backups dos saves</h3>
      <label class="check"><input type="checkbox" id="set-autobackup" ${b.auto_backup ? 'checked' : ''}>
        Fazer backup dos saves quando o jogo fechar (só quando eles mudaram).</label>
      <div class="tags-edit">
        <label for="set-keep">Backups automáticos guardados por jogo:</label>
        <input type="number" id="set-keep" min="1" max="100" value="${b.backup_keep}">
      </div>
      <p class="muted">Os mais antigos são apagados quando passa desse número. Backups travados nunca são apagados.</p>
      <p><b>Ludusavi</b> (para os Outros jogos de PC): ${b.ludusavi
        ? `encontrado em <code>${esc(b.ludusavi)}</code>`
        : 'não encontrado neste PC.'}</p>
      <label class="check"><input type="checkbox" id="set-ludusavi-auto" ${b.ludusavi_auto ? 'checked' : ''} ${b.ludusavi ? '' : 'disabled'}>
        Pedir ao Ludusavi o backup dos jogos de PC quando eles fecharem.</label>
      <div class="row">
        <button data-act="backup-settings-save">Salvar</button>
        <button class="ghost" data-act="choose-ludusavi">Escolher o ludusavi.exe</button>
        <button class="link" data-act="link" data-url="${esc(b.ludusavi_page)}">Página do Ludusavi</button>
      </div>
      <p class="muted">O Shelfport não baixa nem instala o Ludusavi: instale pela página dele (ou pelo winget) e ele é encontrado sozinho.</p>
    </div>`;
}

function renderSettings() {
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="covers-page">
      <h2>Configurações</h2>
      ${pageTabs('__settings', [
        ['geral', 'Geral', `
          <div class="box">
            <label class="check"><input type="checkbox" id="set-hidden" ${settings.show_hidden ? 'checked' : ''}>
              Mostrar jogos ocultos na biblioteca.</label>
            <label class="check"><input type="checkbox" id="set-stores" ${settings.store_import ? 'checked' : ''}>
              Procurar jogos da Steam, da Epic e da GOG sempre que o Shelfport abrir. Ele só lê os arquivos das lojas neste PC, sem login.</label>
            <div class="row"><button data-act="settings-save">Salvar</button>
              <button class="ghost" data-act="stores-unexclude">Trazer de volta os jogos das lojas que removi</button></div>
          </div>
          <div class="box">
            <h3 translate="no">Idioma · Language</h3>
            <p class="muted">Idioma da interface. O programa recarrega para trocar.</p>
            <div class="row" translate="no">
              <button data-act="lang-pt" class="${i18n.lang === 'pt' ? 'primary' : 'ghost'}" aria-pressed="${i18n.lang === 'pt'}">Português (Brasil)</button>
              <button data-act="lang-en" class="${i18n.lang === 'en' ? 'primary' : 'ghost'}" aria-pressed="${i18n.lang === 'en'}">English</button>
            </div>
          </div>
          <div class="box">
            <h3>Tutorial</h3>
            <p class="muted">Um passo a passo curto: como instalar um port, onde fica cada coisa e como ligar as capas.</p>
            <div class="row"><button data-act="tour">Ver o tutorial</button></div>
          </div>
          <p class="muted">Shelfport versão ${esc(settings.version)}.</p>`],
        ['pc', 'Seu PC', pcInfoBox()],
        ['jogo', 'Durante o jogo', fpsBox() + achievementSettingsBox()],
        ['saves', 'Saves', backupSettingsBox()],
        ['contas', 'Capas e GitHub', keysBox() + githubTokenBox()],
      ])}
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, null, el)));
}

function renderDetail() {
  if (openId === '__covers') return renderCovers();
  if (openId === '__settings') return renderSettings();
  if (openId === '__album') return renderAlbum();
  if (openId === '__stats') return renderStats();
  if (openId === '__profiles') return renderProfiles();
  if (openId === '__emu') return renderEmulators();
  if (openId && openId.startsWith('c:')) return renderCommunityItem(openId.slice(2));
  if (openId && openId.startsWith('m:')) return renderModsPage(openId.slice(2));
  const g = games.find((x) => x.id === openId);
  if (!g) {
    openId = null;
    render();
    return;
  }
  if (g.kind === 'pc_game' || g.kind === 'emulated') renderPcDetail(g);
  else if (g.kind === 'community') renderCommunityDetail(g);
  else renderPortDetail(g);
  decorateStage(g);
  decorateMeta(g);
  decorateProgress(g);
  decorateBackups(g);
  decoratePort(g);
  decorateSync(g);
  decorateCarry(g);
  decoratePlayers(g);
  decorateAchievements(g);
  decorateRa(g);
  decorateSteamAch(g);
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, g, el)));
  bindEmuGameBox(g);
}

// The game's art fills the window under the bar, as on the Início (decisão 111): the profile's own
// background (Minhas capas) first, then the downloaded banner; a game with only a cover gets it
// sharp on the right, as the Início does with posters. It fades in only when the page opens, not on redraws.
let stageId = null;
function decorateStage(g) {
  const m = metaCache[g.id];
  const wide = [g.background, m && typeof m === 'object' ? m.banner : null].find((u) => u && !u.startsWith('data:image/svg'));
  const art = wide || realArt(g);
  const fresh = stageId !== g.id;
  stageId = g.id;
  if (!art) return;
  $('#detail').insertAdjacentHTML('afterbegin', `
    <div class="stage-art${wide ? '' : ' poster'}${fresh ? ' enter' : ''}" style="background-image:url('${art}')" aria-hidden="true"></div>
    <div class="stage-scrim" aria-hidden="true"></div>`);
}

const versions = {};   // id -> 'loading' | [{tag, published, size}] while "Escolher versão" is open

function versionBox(g) {
  if (!g.installed_by_hub) return '';
  const list = versions[g.id];
  let picker = '';
  if (list === 'loading') {
    picker = '<p class="muted">Buscando as versões no GitHub do projeto…</p>';
  } else if (Array.isArray(list)) {
    picker = `
      <ul class="versions">${list.map((v) => `
        <li>
          <span><b>${esc(versionLabel(v.tag))}</b> · ${new Date(v.published * 1000).toLocaleDateString('pt-BR')} · ${(v.size / 1048576).toFixed(0)} MB</span>
          ${v.tag === g.version ? '<span class="muted">instalada</span>'
            : `<button data-act="install" data-tag="${esc(v.tag)}" ${IN_GAME.includes(g.status) ? 'disabled' : ''}>Instalar esta</button>`}
        </li>`).join('')}
      </ul>
      <p class="muted">Escolher uma versão mais antiga desliga o aviso de versão nova deste port. Saves e configurações são mantidos.</p>
      <div class="row"><button class="ghost" data-act="versions-close">Fechar lista</button></div>`;
  }
  return `
    <div class="box">
      <h3>Versão do port</h3>
      <div class="row">
        ${list ? '' : '<button data-act="versions">Escolher versão</button>'}
        <button class="ghost" data-act="ignore-updates">Avisar sobre versões novas: ${g.ignore_updates ? 'desligado' : 'ligado'}</button>
      </div>
      ${picker}
    </div>`;
}

function renderPortDetail(g) {
  const latest = versionLabel(g.latest_version);
  const version = versionLabel(g.version) || (g.status !== 'not_installed' ? 'não identificada (adicionada de uma pasta)' : null);

  let main = '';
  if (g.status === 'installing') {
    main = progressBox(g);
  } else if (g.status === 'not_installed') {
    main = driveOffBox(g) + lostFilesBox(g) + pcCheckBox(g, 'bad') + `
      <div class="box">
        <h3>${g.drive_off ? 'Instalar de novo, neste PC' : 'Instalar'}</h3>
        <p>O Shelfport baixa a versão mais recente do port na página oficial do projeto${latest ? ` (${esc(latest)})` : ''} e depois pede os arquivos da sua cópia.</p>
        <p class="muted">Requisitos: ${esc(g.requirements)}</p>
        ${g.pending_saves ? '<p><b>Seus saves da instalação anterior estão guardados</b> e voltam para o lugar quando você instalar.</p>' : ''}
        <div class="row">
          <button class="${g.drive_off ? 'ghost' : 'primary'}" data-act="install">Instalar</button>
          <button class="ghost" data-act="add">Já tenho instalado: escolher a pasta</button>
        </div>
      </div>
      ${pcCheckBox(g, 'warn')}
      ${guideBox(g)}
      ${notesBox(g.repo)}`;
  } else {
    const picked = filesResult[g.id];
    const filesOk = g.files && g.files.ok && !(picked && !picked.ok);
    main += playRow(g, 'o port');
    main += folderLine(g);
    main += goneBox(g);
    if (g.update_available) {
      main += `
        <div class="box warn">
          <h3>Versão nova disponível${latest ? `: ${esc(latest)}` : ''}</h3>
          <p>Seus saves e configurações são mantidos.</p>
          <div class="row"><button data-act="install" ${IN_GAME.includes(g.status) ? 'disabled' : ''}>Atualizar</button>
            <button class="ghost" data-act="skip-update">Pular esta versão</button></div>
        </div>`;
    }
    main += skippedNote(g);
    main += crashBox(g);
    main += pcCheckBox(g, 'bad');
    if (!filesOk) main += filesBox(g);
    main += activityRow(g);
    main += pageTabs(g.id, [
      ['geral', 'Visão geral', ''],
      ...(g.has_mods ? [['mods', 'Mods', modsBox(g)]] : []),
      ['saves', 'Saves', ''],
      ['conquistas', 'Conquistas', ''],
      ['capturas', 'Capturas', capturesBox(g)],
      ...(notesBox(g.repo) ? [['novidades', 'Atualizações', notesBox(g.repo)]] : []),
      ['ajustes', 'Ajustes', pcCheckBox(g, 'warn') + artBox(g) + (filesOk ? filesBox(g) : '') + gfxBox(g) + shaderBox(g) + versionBox(g)
        + shortcutsRow(g) + launchBox(g) + tagsBox(g) + crashScan(g)
        + manageBox(g, 'Abrir pasta do port', g.installed_by_hub
          ? 'Desinstalar apaga a pasta do port, mas guarda seus saves e configurações para a próxima instalação. Remover da biblioteca não apaga nada.'
          : 'Este port foi adicionado de uma pasta sua: o Shelfport nunca apaga esses arquivos. Remover da biblioteca não apaga nada.')],
    ]);
  }

  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">${emuReturn === g.id ? `← ${esc(emuShort(emuById(emuTab) || { name: 'Emuladores' }))}`
      : g.in_library ? '← Biblioteca' : '← Instalar ports'}</button>
    <div class="detail">
      <div>${coverColumn(g)}${factsHtml(g.repo, g.in_library ? '' : g.needs, g.gone)}</div>
      <div>
        <h2>${esc(g.title)}</h2>
        <div class="credit">Port <b>${esc(g.port_name)}</b>, feito por ${esc(g.port_authors)}${g.gone ? '' : ` ·
          <button class="link" data-act="project">página do projeto</button>`}</div>
        <div>${chips(g)}</div>
        <div class="stats">
          <div><div class="k">Tempo de jogo</div><div class="v">${playTime(g.total_seconds)}</div></div>
          <div><div class="k">Última sessão</div><div class="v">${lastPlayed(g.last_played)}</div></div>
          <div><div class="k">Versão do port</div><div class="v">${esc(version || '—')}</div></div>
        </div>
        ${main}
      </div>
    </div>`;
}

function render() {
  const inDetail = openId !== null;
  const stage = inDetail && games.some((x) => x.id === openId);
  document.body.classList.toggle('stage-on', stage);
  if (!stage) stageId = null;
  $('#library').hidden = inDetail;
  $('#detail').hidden = !inDetail;
  if (inDetail || tab === 'community' || tab === 'discover') renderHome();
  if (inDetail) renderDetail();
  else renderGrid();
  markNav();
  renderBackdrop();
  if (tvOn) renderTv();
}

// Behind every page, blurred and dark, so the sides of a wide window are not plain black: the
// game's own art on its page, elsewhere what the profile chose (Perfil > Aparência > Fundo).
function backdropArt() {
  // Under the shelf of the Início: the art of the game chosen on it.
  if (document.body.classList.contains('home-on')) return homeBack;
  const art = (g) => g && (g.background || g.cover);
  const open = openId && games.find((g) => g.id === openId);
  if (open && art(open)) return art(open);
  if (!openId && focusArt) return focusArt;
  const p = profiles && profiles.active;
  const want = (p && p.look && p.look.page_bg) || 'perfil';
  if (want === 'nenhum') return null;
  const last = games.filter((g) => g.in_library && !g.hidden && g.last_played && art(g))
    .sort((a, b) => b.last_played - a.last_played)[0];
  if (want === 'perfil' && p && p.banner) return p.banner;
  return art(last) || null;
}

// Two layers, so a new picture fades in over the old one instead of replacing it.
function renderBackdrop() {
  const a = $('#backdrop');
  const b = $('#backdrop2');
  if (!a || !b) return;
  const url = backdropArt() || '';
  const front = a.classList.contains('on') ? a : b.classList.contains('on') ? b : null;
  if ((front ? front.dataset.url : '') === url) return;
  const next = front === a ? b : a;
  if (front) front.classList.remove('on');
  if (!url) return;
  next.dataset.url = url;
  next.style.backgroundImage = `url('${url}')`;
  next.classList.add('on');
}

// The library's one authored moment, as on a console's home: the game under the pointer or the
// controller lights the room with its own art. Short waits keep a pass across the grid calm.
let focusArt = null;
let focusTimer = null;
const realArt = (g) => [g.background, g.cover].find((u) => u && !u.startsWith('data:image/svg')) || null;
function setFocusArt(url) {
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => {
    focusArt = url;
    renderBackdrop();
  }, url ? 160 : 700);
}

// Page changes as one movement: the cover of the game being opened travels to its place on the
// game page and back (View Transitions). A plain swap where the WebView lacks them, in the TV
// mode, or when motion is reduced.
function coverOf(id) {
  if (!$('#detail').hidden) return document.querySelector('#detail .detail .gbox-front, #detail .detail .cover');
  return id ? document.querySelector(`#grid .card[data-id="${CSS.escape(id)}"] .gbox-front, #grid .card[data-id="${CSS.escape(id)}"] .cover`) : null;
}

function moveTo(change, id) {
  const still = document.body.classList.contains('no-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || still || tvOn) return change();
  const from = coverOf(id);
  if (from) from.style.viewTransitionName = 'capa';
  const t = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = '';
    change();
    const to = coverOf(id);
    if (to) to.style.viewTransitionName = 'capa';
  });
  t.finished.finally(() => {
    const to = coverOf(id);
    if (to) to.style.viewTransitionName = '';
  });
}

function setGame(g) {
  const i = games.findIndex((x) => x.id === g.id);
  if (i >= 0) games[i] = g;
  else games.push(g);
  render();
}

async function refresh() {
  games = await call('get_library');
  render();
  coversInBackground();
}

// ---- Capas em segundo plano: os jogos sem capa são buscados um por vez, sem abrir a página de cada um ----

const coverTried = new Set();   // asked once per run; a game not found waits for the next start
let coverBusy = false;

function coverKeys() {
  return settings.has_steamgriddb || settings.has_igdb;
}

// PS1 and PS2 discs get their cover by serial (xlenore's collections), with no key.
const serialCovers = (g) => g.kind === 'emulated' && (g.system === 'ps1' || g.system === 'ps2');

function coverTodo() {
  return games.filter((g) => g.in_library && !g.cover && !coverTried.has(g.id) && (coverKeys() || serialCovers(g)));
}

async function coversInBackground() {
  if (coverBusy) return;
  coverBusy = true;
  try {
    for (let g = coverTodo()[0]; g; g = coverTodo()[0]) {
      coverTried.add(g.id);
      coverStatus(g);
      try {
        let got = serialCovers(g) ? await invoke('emu_cover', { id: g.id }) : null;
        if (!(got && got.cover) && coverKeys()) {
          const m = await invoke('game_meta', { id: g.id, term: null, again: false });
          if (metaCache[g.id] === undefined) metaCache[g.id] = m;
          got = m.game;
        }
        const i = games.findIndex((x) => x.id === g.id);
        if (got && i >= 0) {
          games[i] = got;
          coverPaint(got);
        }
      } catch { /* offline: tried again on the next start */ }
    }
  } finally {
    coverBusy = false;
    coverStatus(null);
  }
}

// Only the card changes, so the page does not jump while the covers arrive.
function coverPaint(g) {
  if (!g.cover) return;
  const slot = document.querySelector(`#grid .card[data-id="${CSS.escape(g.id)}"] .shelf-slot`);
  if (slot) slot.innerHTML = boxHtml(g);
  const c = document.querySelector(`#grid .card[data-id="${CSS.escape(g.id)}"] .cover`);
  if (c) c.outerHTML = coverHtml(g);
  if (tvOn) renderTv();
}

function coverStatus(g) {
  const el = $('#cover-status');
  if (!el) return;
  el.hidden = !g;
  if (g) el.innerHTML = `<span class="spin" aria-hidden="true"></span> Buscando capas: ${esc(g.title)} · faltam ${coverTodo().length + 1}`;
}

function openGame(id) {
  if (id !== justInstalled) justInstalled = null;
  focusArt = null;
  moveTo(() => {
    openId = id;
    render();
    window.scrollTo(0, 0);
  }, id);
}

async function act(action, g, el) {
  switch (action) {
    case 'link':
      await call('open_link', { url: el.dataset.url });
      break;
    case 'steam-ach-locked':
      steamAchShowLocked = !steamAchShowLocked;
      render();
      break;
    case 'box-flip':
      flipBox();
      break;
    case 'cover-choose': {
      const updated = await call('choose_cover', { id: g.id });
      if (updated) setGame(updated);
      break;
    }
    case 'cover-clear':
      setGame(await call('clear_cover', { id: g.id }));
      break;
    case 'back-choose': {
      const url = await call('choose_back', { id: g.id });
      if (url) {
        backArt[g.id] = url;
        boxFlipped[g.id] = true;
        $('#grid')._shelf = null;
        render();
      }
      break;
    }
    case 'back-clear':
      await call('clear_back', { id: g.id });
      backArt[g.id] = null;
      $('#grid')._shelf = null;
      render();
      break;
    case 'covers-save': {
      const lines = $('#templates').value.split('\n');
      coverTemplates = await call('set_cover_templates', { lines });
      toast(coverTemplates.length ? 'Endereços salvos.' : 'Nenhum endereço salvo.');
      render();
      break;
    }
    case 'covers-download': {
      el.disabled = true;
      el.textContent = 'Baixando capas…';
      try {
        coverReport = await call('download_covers');
        games = coverReport.library;
      } finally {
        render();
      }
      break;
    }
    case 'tags': {
      const tags = $('#tags-input').value.split(',');
      setGame(await call('set_tags', { id: g.id, tags }));
      toast('Etiquetas salvas.');
      break;
    }
    case 'rename':
      setGame(await call('rename_game', { id: g.id, title: $('#title-input').value }));
      toast('Nome salvo.');
      break;
    case 'back': {
      const was = openId;
      // A game opened from an emulator's tab goes back to that tab.
      if (emuReturn && emuReturn === was) {
        emuReturn = null;
        await openEmulators();
        break;
      }
      emuReturn = null;
      moveTo(() => {
        openId = null;
        render();
      }, was);
      break;
    }
    case 'album':
      albumGame = '';
      await openAlbum();
      break;
    case 'emulators':
      await openEmulators();
      break;
    case 'project':
      if (g.kind === 'community') await call('open_link', { url: g.project_url });
      else await call('open_project', { id: g.id });
      break;
    case 'exe-list':
      exeChoices[g.id] = await call('list_executables', { id: g.id });
      render();
      break;
    case 'exe-set':
      setGame(await call('set_executable', { id: g.id, exe: el.dataset.exe }));
      delete exeChoices[g.id];
      render();
      toast('Programa escolhido. Agora é só jogar.');
      break;
    case 'community-update':
      progress[g.id] = { id: g.id, stage: 'download', done: 0, total: 0 };
      g.status = 'installing';
      render();
      try {
        justInstalled = g.id;
        setGame(await invoke('install_community', { repo: g.repo, asset: null, title: g.title }));
        toast(`${g.title} atualizado.`);
      } catch (e) {
        toast(String(e), true);
        await refresh();
      }
      break;
    case 'folder':
      await call('open_folder', { id: g.id });
      break;
    case 'copy-path':
      try {
        await navigator.clipboard.writeText(g.install_dir);
        toast('Caminho copiado.');
      } catch {
        toast(g.install_dir);
      }
      break;
    case 'add':
      await addExisting();
      break;
    case 'install': {
      const tag = el && el.dataset.tag ? el.dataset.tag : null;
      progress[g.id] = { stage: 'download', done: 0, total: 0 };
      g.status = 'installing';
      delete versions[g.id];
      render();
      try {
        justInstalled = g.id;
        setGame(await invoke('install_game', { id: g.id, tag }));
        toast(tag ? `${g.title}: versão ${versionLabel(tag)} instalada.` : `${g.title} instalado.`);
      } catch (e) {
        toast(String(e), true);
        await refresh();
      }
      break;
    }
    case 'files':
      await provideFiles(g, null);
      break;
    case 'find-downloads': {
      downloadsFound[g.id] = 'searching';
      render();
      let found = null;
      try {
        found = await invoke('find_rom', { id: g.id });
      } catch (e) {
        toast(String(e), true);
      }
      downloadsFound[g.id] = found || 'none';
      render();
      break;
    }
    case 'use-found': {
      const path = downloadsFound[g.id];
      delete downloadsFound[g.id];
      await provideFiles(g, path);
      break;
    }
    case 'dismiss-found':
      delete downloadsFound[g.id];
      render();
      break;
    case 'input-pick': {
      const updated = await call('pick_input', { id: g.id, input: el.dataset.input, folder: el.dataset.folder === '1' });
      if (updated) {
        delete portCache[g.id];
        setGame(updated);
        toast(updated.status === 'ready' ? 'Pronto: o Jogar já abre com a sua cópia.' : 'Cópia escolhida.');
      }
      break;
    }
    case 'input-clear':
      delete portCache[g.id];
      setGame(await call('clear_input', { id: g.id, input: el.dataset.input }));
      break;
    case 'sync-choose': {
      const v = await call('choose_sync_dir');
      if (v) {
        syncInfo = v;
        Object.keys(syncCache).forEach((k) => delete syncCache[k]);
        toast('Pasta escolhida. O save de cada jogo vai para lá quando você fechar o jogo.');
        render();
      }
      break;
    }
    case 'sync-off': {
      if (!confirm('Parar de sincronizar os saves? O que já está na pasta continua lá.')) break;
      const v = await call('clear_sync_dir');
      if (v) syncInfo = v;
      Object.keys(syncCache).forEach((k) => delete syncCache[k]);
      render();
      break;
    }
    case 'sync-pull': {
      const pc = el.dataset.pc;
      if (!confirm(`Trazer o save de ${pc}? Os saves de ${g.title} neste PC serão trocados por ele; os de agora ficam num backup.`)) break;
      const msg = await call('sync_pull', { id: g.id, pc });
      if (msg) toast(msg);
      delete syncCache[g.id];
      delete backupCache[g.id];
      render();
      break;
    }
    case 'sync-keep': {
      const msg = await call('sync_push', { id: g.id });
      if (msg) toast(msg);
      delete syncCache[g.id];
      delete backupCache[g.id];
      render();
      break;
    }
    case 'carry-bring':
      el.disabled = true;
      await carryBring(g, el.dataset.path);
      el.disabled = false;
      break;
    case 'carry-later': {
      const f = carryNews(g);
      if (f) carryRefuse(g.id, f);
      toast('Tudo bem. Se mudar de ideia, está na aba Saves.');
      render();
      break;
    }
    case 'carry-check':
      delete carryCache[g.id];
      render();
      break;
    case 'carry-pick': {
      const f = await call('pick_emulator_save', { id: g.id });
      const c = carryOf(g);
      if (f && c) {
        c.found = [f, ...c.found.filter((x) => x.path !== f.path)];
        render();
      }
      break;
    }
    case 'sync-later':
      syncLater[g.id] = true;
      syncWarned[g.id] = true;
      render();
      break;
    case 'sync-check':
      delete syncCache[g.id];
      render();
      break;
    case 'play':
      // A newer save waits on another PC: say so once before starting over the older one.
      if (syncNews(g) && !syncWarned[g.id]) {
        syncWarned[g.id] = true;
        toast('Há um save mais novo em outro PC. Escolha no aviso no alto da página, ou clique em Jogar de novo para seguir com o deste PC.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      }
      await call('play', { id: g.id, tv: false, pad: padForPort() });
      setGame(await call('get_game', { id: g.id }));
      break;
    case 'stop':
      await closeGame(g);
      break;
    case 'drive-again':
      await refresh();
      if ((games.find((x) => x.id === g.id) || {}).drive_off) toast(`O disco ${g.drive_off} ainda não apareceu no Windows.`, true);
      break;
    case 'saves':
      await call('open_saves', { id: g.id });
      break;
    case 'shortcut-desktop':
    case 'shortcut-start': {
      const location = action === 'shortcut-desktop' ? 'desktop' : 'start_menu';
      await call('create_shortcut', { id: g.id, location });
      toast(location === 'desktop' ? 'Atalho criado na área de trabalho.' : 'Atalho criado no menu Iniciar (pasta Shelfport).');
      break;
    }
    case 'remove':
      await call('remove_game', { id: g.id });
      await refresh();
      break;
    case 'favorite':
      setGame(await call('set_favorite', { id: g.id, favorite: !g.favorite }));
      break;
    case 'hide':
      setGame(await call('set_hidden', { id: g.id, hidden: !g.hidden }));
      if (!g.hidden && !settings.show_hidden) toast(`${g.title} foi ocultado. Para ver ocultos, use Configurações.`);
      break;
    case 'launch-save': {
      const env = $('#launch-env').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const i = l.indexOf('=');
        return i < 0 ? { name: l, value: '' } : { name: l.slice(0, i), value: l.slice(i + 1) };
      });
      setGame(await call('set_launch_options', { id: g.id, args: $('#launch-args').value, env }));
      toast('Opções de inicialização salvas.');
      break;
    }
    case 'notes-save': {
      const updated = await call('set_notes', { id: g.id, notes: $('#notes').value });
      if (updated) {
        setGame(updated);
        toast('Anotações salvas.');
      }
      break;
    }
    case 'backup-now':
      el.disabled = true;
      try {
        toast(await invoke('backup_now', { id: g.id }));
      } catch (e) {
        toast(String(e), true);
      }
      await reloadBackups(g.id);
      break;
    case 'backup-folder':
      await call('open_game_backups', { id: g.id });
      break;
    case 'backup-lock':
      await call('set_backup_locked', { id: g.id, file: el.dataset.file, locked: el.dataset.locked !== 'true' });
      await reloadBackups(g.id);
      break;
    case 'backup-restore': {
      const when = el.closest('li').querySelector('b').textContent;
      if (!confirm(`Restaurar o backup de ${when}? Os saves atuais de ${g.title} serão trocados por ele `
        + '(antes, eles viram um backup "antes de restaurar").')) break;
      el.disabled = true;
      try {
        toast(await invoke('restore_backup', { id: g.id, file: el.dataset.file }));
      } catch (e) {
        toast(String(e), true);
      }
      await reloadBackups(g.id);
      break;
    }
    case 'ludusavi-name': {
      const updated = await call('set_ludusavi_name', { id: g.id, name: $('#ludusavi-name').value });
      if (updated) {
        toast('Nome salvo.');
        await reloadBackups(g.id);
      }
      break;
    }
    case 'ludusavi-backup':
      el.disabled = true;
      el.textContent = 'Fazendo backup…';
      try {
        toast(await invoke('ludusavi_backup', { id: g.id }));
      } catch (e) {
        toast(String(e), true);
      }
      await reloadBackups(g.id);
      break;
    case 'open-settings':
      $('#btn-settings').click();
      break;
    case 'meta-again':
      await loadMeta(g.id, { again: true });
      break;
    case 'meta-search': {
      const term = $('#meta-term').value.trim();
      if (!term) break;
      await loadMeta(g.id, { term });
      break;
    }
    case 'keys-save':
    case 'keys-clear': {
      const clear = action === 'keys-clear';
      if (clear && !confirm('Apagar as chaves da SteamGridDB e da IGDB deste PC? As capas e descrições já guardadas continuam.')) break;
      el.disabled = true;
      try {
        keyResults = await invoke('set_api_keys', {
          steamgriddb: clear ? '' : $('#key-sgdb').value,
          igdbClientId: clear ? '' : $('#key-igdb-id').value,
          igdbClientSecret: clear ? '' : $('#key-igdb-secret').value,
          clear,
        });
        if (clear) keyResults = [{ ok: true, message: 'Chaves apagadas.' }];
        settings = await call('get_settings');
        if (!clear) refreshAllCovers();
      } catch (e) {
        keyResults = [{ ok: false, message: String(e) }];
      }
      render();
      break;
    }
    case 'gh-token-save':
    case 'gh-token-clear': {
      const clear = action === 'gh-token-clear';
      if (clear && !confirm('Apagar o token do GitHub deste PC?')) break;
      const token = clear ? '' : $('#gh-token').value.trim();
      if (!clear && !token) {
        ghTokenResult = { ok: false, message: settings.has_github_token ? 'O token guardado continua. Para trocar, cole o novo.' : 'Cole o token primeiro.' };
        render();
        break;
      }
      el.disabled = true;
      try {
        ghTokenResult = { ok: true, message: await invoke('set_github_token', { token, clear }) };
        settings = await call('get_settings');
      } catch (e) {
        ghTokenResult = { ok: false, message: String(e) };
      }
      render();
      break;
    }
    case 'meta-all': {
      el.disabled = true;
      el.textContent = 'Buscando…';
      try {
        const r = await invoke('fetch_meta_all');
        games = r.library;
        metaReport = r;
        for (const id of Object.keys(metaCache)) delete metaCache[id];
      } catch (e) {
        toast(String(e), true);
      }
      render();
      break;
    }
    case 'backup-settings-save':
      backupSettings = await call('set_backup_settings', {
        autoBackup: $('#set-autobackup').checked,
        backupKeep: Math.max(1, Math.min(100, parseInt($('#set-keep').value, 10) || 10)),
        ludusaviAuto: $('#set-ludusavi-auto').checked,
      });
      for (const id of Object.keys(backupCache)) delete backupCache[id];
      toast('Configurações de backup salvas.');
      render();
      break;
    case 'choose-ludusavi': {
      const updated = await call('choose_ludusavi');
      if (updated) {
        backupSettings = updated;
        for (const id of Object.keys(backupCache)) delete backupCache[id];
        render();
      }
      break;
    }
    case 'profile-new':
      profileForm = { id: null, name: '', color: profiles.colors[profiles.list.length % profiles.colors.length] };
      render();
      break;
    case 'profile-edit': {
      const p = profiles.list.find((x) => x.id === el.dataset.id);
      profileForm = { id: p.id, name: p.name, color: p.color };
      render();
      break;
    }
    case 'profile-color':
      // No new drawing: what was changed below the colors stays as it is.
      profileForm.color = el.dataset.color;
      $('#profile-color').value = el.dataset.color;
      document.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('on', b === el));
      break;
    case 'profile-pic':
    case 'profile-pic-game': {
      const game = action === 'profile-pic-game' ? $(el.dataset.v === 'banner' ? '#profile-banner-game' : '#profile-pic-game').value : null;
      if (action === 'profile-pic-game' && !game) {
        toast('Escolha um jogo na lista.', true);
        break;
      }
      const updated = await call('choose_profile_picture', { id: profileForm.id, which: el.dataset.v, game });
      if (updated) {
        profiles = updated;
        renderProfileChip();
        render();
      }
      break;
    }
    case 'profile-pic-clear':
      profiles = await call('clear_profile_picture', { id: profileForm.id, which: el.dataset.v });
      renderProfileChip();
      render();
      break;
    case 'profile-export': {
      const name = await call('export_profile', { id: el.dataset.id });
      if (name) toast(`Perfil ${name} salvo. No outro PC, use "Importar perfil" com esse arquivo.`);
      break;
    }
    case 'profile-import': {
      const updated = await call('import_profile');
      if (updated) {
        profiles = updated;
        render();
        toast('Perfil importado. Use "Usar este perfil" para jogar com ele.');
      }
      break;
    }
    case 'gamer-profile-save': {
      const updated = await call('set_gamer_profile', { name: $('#gamer-profile').value });
      if (updated) {
        profiles = updated;
        render();
        toast(profiles.active.gamer_profile ? 'Atalho guardado.' : 'Atalho retirado.');
      }
      break;
    }
    case 'gamer-profile-open':
      await call('open_gamer_profile');
      break;
    case 'profile-cancel':
      profileForm = null;
      render();
      break;
    case 'profile-save': {
      const name = $('#profile-name').value;
      const color = $('#profile-color').value;
      let updated = profileForm.id
        ? await call('edit_profile', { id: profileForm.id, name, color })
        : await call('create_profile', { name, color });
      if (updated && profileForm.id) {
        updated = await call('set_profile_look', { id: profileForm.id, accent: $('#look-accent').checked, look: lookFromForm() });
      }
      if (updated) {
        profiles = updated;
        profileForm = null;
        renderProfileChip();
        applyLook();
        render();
      }
      break;
    }
    case 'profile-use':
      if (await switchProfile(el.dataset.id)) render();
      break;
    case 'profile-delete': {
      const p = profiles.list.find((x) => x.id === el.dataset.id);
      if (!confirm(`Apagar o perfil ${p.name}? O tempo de jogo, o histórico, as anotações e os saves separados dele serão apagados. Os jogos continuam instalados.`)) break;
      const updated = await call('delete_profile', { id: p.id });
      if (updated) { profiles = updated; render(); }
      break;
    }
    case 'profile-options': {
      const updated = await call('set_profile_options', { askOnStart: $('#profile-ask').checked });
      if (updated) { profiles = updated; toast('Salvo.'); }
      break;
    }
    case 'separate-saves': {
      const on = el.dataset.on !== 'true';
      if (on && !confirm(`Separar os saves de ${g.title} por perfil? Os saves que estão lá agora ficam com o perfil ${profiles.active.name}; os outros perfis começam sem saves neste jogo.`)) { render(); break; }
      const updated = await call('set_separate_saves', { id: g.id, on });
      if (updated) { profiles = updated; render(); }
      break;
    }
    case 'ach-settings-save':
      achSettings = await call('set_achievement_settings', {
        overlay: $('#set-ach-overlay').checked,
        sound: $('#set-ach-sound').checked,
      });
      toast('Configurações de conquistas salvas.');
      break;
    case 'ach-test':
      await call('test_achievement_notice');
      break;
    case 'ra-refresh':
      await loadRa(g.id, true);
      break;
    case 'ra-save':
    case 'ra-clear': {
      const clear = action === 'ra-clear';
      el.disabled = true;
      try {
        const message = await invoke('set_ra_account', {
          user: clear ? '' : $('#ra-user').value,
          key: clear ? '' : $('#ra-key').value,
          clear,
        });
        raResult = { ok: true, message };
      } catch (e) {
        raResult = { ok: false, message: String(e) };
      }
      await loadProfiles();
      for (const id of Object.keys(raCache)) delete raCache[id];
      render();
      break;
    }
    case 'run-admin': {
      const updated = await call('set_run_as_admin', { id: g.id, on: el.checked });
      if (updated) setGame(updated);
      break;
    }
    case 'mods-open':
      openModsPage(g.id);
      break;
    case 'mods-back':
      openId = g.id;
      render();
      break;
    case 'mods-refresh':
      await loadMods(g.id, true);
      break;
    case 'mods-more':
      modsOf(g.id).shown += 40;
      render();
      break;
    case 'mods-folder':
      await call('open_mods_folder', { id: g.id });
      break;
    case 'mod-install': {
      const m = modsOf(g.id);
      const found = m.view.rows.find((x) => x.full_name === el.dataset.pkg);
      const r = { ...found, name: found.name.replace(/_/g, ' ') };
      const deps = r.dependencies.filter((d) => !m.view.rows.some((x) => x.full_name === d && x.installed));
      const big = r.file_size > 500 * 1048576 ? '\n\nÉ um pacote grande: o download pode demorar.' : '';
      const msg = r.installed
        ? `Atualizar ${r.name} para a versão ${r.version}?`
        : `Instalar ${r.name}, de ${r.owner} (${sizeLabel(r.file_size)})?${deps.length ? `\n\nTambém serão instalados: ${deps.join(', ')}.` : ''}${big}\n\nMods são feitos pela comunidade. Antes, o Shelfport faz backup dos seus saves.`;
      if (!confirm(msg)) break;
      m.busy = r.full_name;
      m.progress = null;
      render();
      try {
        m.view = await invoke('install_mod', { id: g.id, package: r.full_name });
        toast(`${r.name} instalado e ligado. Abra o jogo para usar.`);
      } catch (e) {
        toast(String(e), true);
      }
      m.busy = null;
      m.progress = null;
      render();
      break;
    }
    case 'mod-toggle': {
      const m = modsOf(g.id);
      try {
        m.view = await invoke('set_mod_enabled', { id: g.id, package: el.dataset.pkg, on: el.checked });
      } catch (e) {
        toast(String(e), true);
      }
      render();
      break;
    }
    case 'mod-remove': {
      const m = modsOf(g.id);
      if (!confirm(`Desinstalar ${el.dataset.pkg}? Os arquivos do mod saem da pasta de mods (seus saves ficam).`)) break;
      try {
        m.view = await invoke('uninstall_mod', { id: g.id, package: el.dataset.pkg });
        toast('Mod desinstalado.');
      } catch (e) {
        toast(String(e), true);
      }
      render();
      break;
    }
    case 'collection-save': {
      const m = modsOf(g.id);
      const list = await call('save_mod_collection', { id: g.id, name: $('#collection-name').value });
      if (list) { m.view.collections = list; toast('Coleção salva.'); render(); }
      break;
    }
    case 'collection-apply': {
      const m = modsOf(g.id);
      try {
        const [view, missing] = await invoke('apply_mod_collection', { id: g.id, name: el.dataset.name });
        m.view = view;
        toast(missing.length ? `Coleção aplicada. Não instalados: ${missing.join(', ')}.` : 'Coleção aplicada.', missing.length > 0);
      } catch (e) {
        toast(String(e), true);
      }
      render();
      break;
    }
    case 'collection-delete': {
      const m = modsOf(g.id);
      if (!confirm(`Apagar a coleção ${el.dataset.name}? Os mods continuam instalados.`)) break;
      const list = await call('delete_mod_collection', { id: g.id, name: el.dataset.name });
      if (list) { m.view.collections = list; render(); }
      break;
    }
    case 'stores-unexclude': {
      const n = await call('clear_store_exclusions');
      await importStores(false);
      toast(n ? `${n} jogo${n > 1 ? 's' : ''} das lojas volta${n > 1 ? 'm' : ''} para a biblioteca, se ainda estiver${n > 1 ? 'em' : ''} instalado${n > 1 ? 's' : ''}.` : 'Nenhum jogo das lojas tinha sido removido.');
      break;
    }
    case 'settings-save':
      settings = await call('set_settings', {
        showHidden: $('#set-hidden').checked,
        storeImport: $('#set-stores').checked,
      });
      toast('Configurações salvas.');
      break;
    case 'versions':
      versions[g.id] = 'loading';
      render();
      try {
        versions[g.id] = await call('list_versions', { id: g.id });
      } catch {
        delete versions[g.id];
      }
      render();
      break;
    case 'versions-close':
      delete versions[g.id];
      render();
      break;
    case 'steam-add': {
      el.disabled = true;
      try {
        toast(await invoke('add_to_steam', { id: g.id }));
      } catch (e) {
        toast(String(e), true);
      }
      el.disabled = false;
      break;
    }
    case 'fps-download':
      el.disabled = true;
      el.textContent = 'Baixando…';
      try {
        fpsMessage = { ok: true, text: await invoke('fps_download') };
      } catch (e) {
        fpsMessage = { ok: false, text: String(e) };
      }
      fpsStatus = await invoke('fps_status').catch(() => fpsStatus);
      render();
      break;
    case 'fps-permission':
      el.disabled = true;
      try {
        await invoke('fps_request_permission');
        fpsMessage = { ok: true, text: 'Liberado. Saia da sua conta do Windows e entre de novo (ou reinicie o PC) para o contador funcionar.' };
      } catch (e) {
        fpsMessage = { ok: false, text: String(e) };
      }
      fpsStatus = await invoke('fps_status').catch(() => fpsStatus);
      render();
      break;
    case 'fps-toggle':
      await call('set_fps_overlay', { enabled: el.checked });
      fpsStatus = await invoke('fps_status').catch(() => fpsStatus);
      toast(el.checked ? 'O FPS aparece na próxima vez que um jogo abrir.' : 'Contador de FPS desligado.');
      render();
      break;
    case 'art-use':
      await artChanged(g, await call('set_game_art', { id: g.id, active: el.dataset.v === '' ? null : Number(el.dataset.v) }));
      break;
    case 'art-add':
      await artChanged(g, await call('add_game_art', { id: g.id, kind: el.dataset.v }));
      break;
    case 'art-remove':
      await artChanged(g, await call('remove_game_art', { id: g.id, index: el.dataset.v === '' ? null : Number(el.dataset.v) }));
      break;
    case 'resume-clear':
      setGame(await call('set_resume_note', { id: g.id, text: '', seconds: 0 }));
      break;
    case 'win-security':
      await call('open_windows_security');
      break;
    case 'fix-runtime': {
      document.querySelectorAll('[data-act="fix-runtime"]').forEach((b) => (b.disabled = true));
      toast('Baixando da Microsoft… o Windows vai pedir permissão de administrador para instalar.');
      try {
        toast(await call('install_runtime', { which: el.dataset.v }));
      } finally {
        recheckAll();
      }
      break;
    }
    case 'fix-hydrate': {
      el.disabled = true;
      toast('Baixando os arquivos do OneDrive…');
      try {
        const n = await call('hydrate_game', { id: g.id });
        toast(n ? `${n} arquivo${n > 1 ? 's' : ''} baixado${n > 1 ? 's' : ''} do OneDrive.` : 'Os arquivos já estavam no PC.');
      } finally {
        recheckAll();
      }
      break;
    }
    case 'page-tab':
      pageTab[el.dataset.k] = el.dataset.v;
      render();
      // From an activity card: down to the tab it opened, its button in focus.
      if (el.classList.contains('act-card')) {
        const tabBtn = document.querySelector(`#detail .page-tabs [data-v="${CSS.escape(el.dataset.v)}"]`);
        if (tabBtn) {
          const still = document.body.classList.contains('no-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
          tabBtn.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
          if (document.body.classList.contains('pad-on')) padFocus(tabBtn);
          else tabBtn.focus({ preventScroll: true });
        }
      }
      break;
    case 'lang-pt':
    case 'lang-en':
      i18n.set(action === 'lang-en' ? 'en' : 'pt');
      break;
    case 'tour':
      openTour();
      break;
    case 'crash-scan':
      diagnoses[g.id] = 'loading';
      render();
      try {
        diagnoses[g.id] = await call('diagnose_now', { id: g.id });
      } catch {
        diagnoses[g.id] = null;
      }
      render();
      break;
    case 'crash-copy':
      try {
        await navigator.clipboard.writeText(diagnoses[g.id].report);
        toast('Relatório copiado.');
      } catch {
        toast('Não consegui copiar.', true);
      }
      break;
    case 'crash-dismiss':
      await call('dismiss_diagnosis', { id: g.id });
      diagnoses[g.id] = null;
      render();
      break;
    case 'open-dumps':
    case 'open-logs':
      await call('open_crash_folder', { id: g.id, what: action === 'open-dumps' ? 'dumps' : 'logs' });
      break;
    case 'report-zip': {
      const where = await call('problem_report', { id: g ? g.id : null });
      if (where) toast(`Relatório salvo em ${where}. Confira o conteúdo antes de enviar.`);
      break;
    }
    case 'pc-copy':
      try {
        await navigator.clipboard.writeText(pcInfo.report);
        toast('Informações do PC copiadas.');
      } catch {
        toast('Não consegui copiar.', true);
      }
      break;
    case 'pc-refresh':
      el.disabled = true;
      pcInfo = await call('get_pc_info', { refresh: true });
      for (const k of Object.keys(pcChecks)) delete pcChecks[k];
      for (const k of Object.keys(gfx)) delete gfx[k];
      render();
      break;
    case 'shader-clear':
      if (!confirm(`Limpar o cache de shaders de ${g.title}? Na próxima vez o port compila tudo de novo, com travadinhas no começo. Uma cópia fica guardada para desfazer.`)) break;
      el.disabled = true;
      await call('clear_shader_cache', { id: g.id });
      delete shaderInfo[g.id];
      toast('Cache de shaders limpo.');
      render();
      break;
    case 'shader-undo':
      if (!confirm('Devolver o cache de antes da limpeza? O que o port compilou desde então é descartado.')) break;
      el.disabled = true;
      await call('undo_shader_clear', { id: g.id });
      delete shaderInfo[g.id];
      toast('Cache de shaders devolvido.');
      render();
      break;
    case 'gpu-pref':
      await call('set_gpu_preference', { id: g.id, preference: Number(el.dataset.v) });
      gfx[g.id].preference = Number(el.dataset.v);
      toast('Vale na próxima vez que o jogo abrir.');
      render();
      break;
    case 'gfx-api':
      await call('set_graphics_api', { id: g.id, api: el.dataset.v });
      if (gfx[g.id]) gfx[g.id].api = el.dataset.v;
      toast(`API gráfica: ${el.textContent}. Vale na próxima vez que o jogo abrir.`);
      render();
      break;
    case 'skip-update':
    case 'unskip-update':
      setGame(await call('skip_update', { id: g.id, skip: action === 'skip-update' }));
      break;
    case 'ignore-updates':
      setGame(await call('set_ignore_updates', { id: g.id, ignore: !g.ignore_updates }));
      break;
    case 'reset-time':
      if (!confirm(`Zerar o tempo de jogo de ${g.title}? Isso não pode ser desfeito.`)) break;
      setGame(await call('reset_playtime', { id: g.id }));
      toast('Tempo de jogo zerado.');
      break;
    case 'uninstall':
      await uninstallGame(g);
      break;
  }
}

async function backupSaves() {
  const btn = $('#btn-backup');
  btn.disabled = true;
  btn.textContent = 'Fazendo backup…';
  try {
    const r = await call('backup_saves');
    toast(`Backup feito: ${r.files} arquivo(s) de ${r.games} jogo(s) em ${r.path}`);
    await call('open_backups');
  } catch {
    // the toast already shows why
  } finally {
    btn.disabled = false;
    btn.textContent = 'Backup dos saves';
  }
}

async function addExisting() {
  const g = await call('add_existing');
  if (!g) return;
  await refresh();
  openGame(g.id);
  toast(`${g.title} adicionado à biblioteca.`);
}

// ---- Jogos das lojas (Steam, Epic, GOG) ----

function storeCredit(g) {
  return g.store === 'GOG'
    ? 'Jogo da GOG, achado pelo Shelfport no seu PC. O Shelfport abre o jogo direto e conta o tempo.'
    : `Jogo da ${esc(g.store)}, achado pelo Shelfport no seu PC. A ${esc(g.store)} abre o jogo (com as atualizações e os saves na nuvem dela) e o Shelfport conta o tempo.`;
}

function storeReport(r) {
  const parts = [];
  if (r.added.length) parts.push(`${r.added.length} jogo${r.added.length > 1 ? 's' : ''} novo${r.added.length > 1 ? 's' : ''} das lojas: ${r.added.slice(0, 3).join(', ')}${r.added.length > 3 ? '…' : ''}.`);
  if (r.gone.length) parts.push(`Desinstalado${r.gone.length > 1 ? 's' : ''} na loja: ${r.gone.slice(0, 3).join(', ')}.`);
  return parts.join(' ');
}

async function importStores(asked) {
  if (asked) toast('Procurando jogos da Steam, da Epic e da GOG…');
  const r = await call('import_store_games');
  await refresh();
  if (!asked) return;
  if (r.added.length || r.gone.length) toast(storeReport(r));
  else if (r.found) toast(`Nenhum jogo novo: os ${r.found} jogos das lojas (${r.stores.join(', ')}) já estão na biblioteca.`);
  else toast('Não achei jogos da Steam, da Epic nem da GOG neste PC.');
}

async function addPcGame() {
  const g = await call('add_pc_game');
  if (!g) return;
  await refresh();
  openGame(g.id);
  toast(g.kind === 'port'
    ? `Esse programa é do port ${g.port_name}: ${g.title} foi adicionado como port.`
    : `${g.title} adicionado em "Outros jogos de PC". Você pode renomear na página do jogo.`);
}

// "Jogos de PC numa pasta": the games already installed in a folder, on a list to choose from.
async function scanPcFolder() {
  toast('Escolha a pasta onde ficam os seus jogos.');
  const r = await call('pc_scan_folder');
  if (!r) return;
  if (!r.games.length) {
    toast(r.installers.length ? `Só achei instaladores (${r.installers.slice(0, 3).join(', ')}). Instale o jogo primeiro e procure de novo.`
      : r.known ? 'Nenhum jogo novo: os jogos dessa pasta já estão na biblioteca.'
      : 'Não achei jogos instalados nessa pasta.');
    return;
  }
  const picks = await pcPickList(r);
  if (!picks || !picks.length) return;
  const ids = await call('pc_add_found', { picks });
  await refresh();
  toast(ids.length === 1 ? '1 jogo adicionado à biblioteca.' : `${ids.length} jogos adicionados à biblioteca.`);
}

function pcPickList(r) {
  return new Promise((resolve) => {
    const el = $('#ask');
    const n = r.games.length;
    el.innerHTML = `
      <div class="ask-card pick" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <h2 id="ask-title">${n === 1 ? 'Achei 1 jogo' : `Achei ${n} jogos`}</h2>
        <p class="muted pick-from">${esc(r.folder)}</p>
        <div class="pick-list">${r.games.map((g, i) => `
          <div class="pick-row">
            <input type="checkbox" data-i="${i}" checked aria-label="Adicionar ${esc(g.title)}">
            <input type="text" value="${esc(g.title)}" maxlength="120" aria-label="Nome do jogo" spellcheck="false">
            ${g.exes.length > 1 ? `<select aria-label="Programa do jogo">${g.exes.map((x) => `<option>${esc(x)}</option>`).join('')}</select>` : `<code title="${esc(g.exes[0])}">${esc(g.exes[0])}</code>`}
          </div>`).join('')}
        </div>
        ${r.known ? `<p class="muted">Já na biblioteca: ${r.known}.</p>` : ''}
        ${r.installers.length ? `<p class="muted">Só com o instalador, ainda sem o jogo instalado: ${esc(r.installers.slice(0, 5).join(', '))}${r.installers.length > 5 ? '…' : ''}.</p>` : ''}
        ${r.cut ? '<p class="muted">A pasta é grande demais e a busca parou no meio. Escolha uma pasta mais perto dos jogos.</p>' : ''}
        <div class="row">
          <button class="ghost" data-ask="all">Desmarcar todos</button>
          <span class="grow"></span>
          <button class="ghost" data-ask="no">Cancelar</button>
          <button class="primary" data-ask="yes"></button>
        </div>
      </div>`;
    el.hidden = false;
    const yes = el.querySelector('[data-ask=yes]');
    const all = el.querySelector('[data-ask=all]');
    const boxes = [...el.querySelectorAll('.pick-row input[type=checkbox]')];
    const count = () => {
      const on = boxes.filter((b) => b.checked).length;
      yes.textContent = on === 1 ? 'Adicionar 1 jogo' : `Adicionar ${on} jogos`;
      yes.disabled = !on;
      all.textContent = on ? 'Desmarcar todos' : 'Marcar todos';
      boxes.forEach((b) => b.closest('.pick-row').classList.toggle('off', !b.checked));
    };
    const done = (answer) => {
      document.removeEventListener('keydown', onKey, true);
      el.hidden = true;
      el.innerHTML = '';
      resolve(answer);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      done(null);
    };
    document.addEventListener('keydown', onKey, true);
    boxes.forEach((b) => b.addEventListener('change', count));
    all.addEventListener('click', () => {
      const to = !boxes.some((b) => b.checked);
      boxes.forEach((b) => { b.checked = to; });
      count();
    });
    el.querySelector('[data-ask=no]').addEventListener('click', () => done(null));
    yes.addEventListener('click', () => done(boxes.filter((b) => b.checked).map((b) => {
      const g = r.games[Number(b.dataset.i)];
      const row = b.closest('.pick-row');
      const pick = row.querySelector('select');
      return { dir: g.dir, exe: pick ? pick.value : g.exes[0], title: row.querySelector('input[type=text]').value.trim() || g.title };
    })));
    count();
    yes.focus();
  });
}

$('#btn-add').addEventListener('click', addExisting);
$('#btn-scan-pc').addEventListener('click', scanPcFolder);
$('#btn-add-pc').addEventListener('click', addPcGame);
$('#btn-stores').addEventListener('click', () => importStores(true));
$('#btn-covers').addEventListener('click', openCovers);
$('#btn-album').addEventListener('click', openAlbum);
$('#btn-backup').addEventListener('click', backupSaves);
document.querySelectorAll('#tabs button[data-tab]').forEach((b) => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  tagFilter = null;
  render();
}));
$('#search').addEventListener('input', (e) => {
  search = e.target.value.trim();
  renderGrid();
});
$('#btn-updates').addEventListener('click', async () => {
  games = await call('check_updates');
  render();
  const n = games.filter((g) => g.update_available).length;
  toast(n ? `${n} jogo(s) com versão nova.` : 'Tudo atualizado.');
});

listen('install-progress', (e) => {
  progress[e.payload.id] = e.payload;
  if (e.payload.id.startsWith('emu-')) {
    if (openId === '__emu' || games.some((g) => g.id === openId && g.kind === 'emulated')) render();
    return;
  }
  const onItem = openId && openId.startsWith('c:') && communityId(openId.slice(2)) === e.payload.id;
  if (openId === e.payload.id || onItem) renderDetail();
});

listen('session', async (e) => {
  // A session may have changed a save, in the port or in an emulator.
  for (const id of Object.keys(carryCache)) if (carryCache[id] !== 'loading') delete carryCache[id];
  const { id, state, seconds } = e.payload;
  if (state === 'ended') delete historyCache[id];
  try {
    setGame(await invoke('get_game', { id }));
  } catch {
    return; // removed from the library meanwhile
  }
  // "Abrindo…" ends after a minute if the port never showed up.
  if (state === 'starting') setTimeout(async () => setGame(await invoke('get_game', { id })), 61000);
  if (state === 'ended' && seconds > 0) {
    const g = games.find((x) => x.id === id);
    toast(`Sessão de ${playTime(seconds).toLowerCase()} somada a ${g ? g.title : id}.`);
    if (g && seconds >= RESUME_MIN_SECONDS) sessionOpen(g, seconds);
  }
});

listen('open-game', (e) => openGame(e.payload));
listen('steam-ach', (e) => {
  delete steamAchCache[e.payload.id];
  if (openId === e.payload.id) render();
});
listen('ra-unlock', (e) => {
  delete raCache[e.payload.id];
  if (openId === e.payload.id) render();
});
// A game put in a watched games folder (Emuladores) showed up by itself.
listen('emu-games', async (e) => {
  const { added, unknown } = e.payload;
  games = await invoke('get_library');
  render();
  coversInBackground();
  if (added) toast(`${added} jogo${added > 1 ? 's' : ''} de console novo${added > 1 ? 's' : ''} na biblioteca.`);
  else if (unknown && openId !== '__emu') toast(`Um jogo novo precisa que você escolha o console: veja em Emuladores.`);
  if (openId === '__emu') loadEmu();
});
// The search at start found games installed or uninstalled in the stores.
listen('stores', async (e) => {
  await refresh();
  toast(storeReport(e.payload));
});
listen('achievement', (e) => {
  const { id, game, unlocked, complete } = e.payload;
  for (const a of unlocked) toast(`🏆 Conquista: ${a.title} (${game}, ${a.points} pts)`);
  // Unlocked while the session summary is open: it counts them too.
  const sum = resumeAsk;
  if (sum && sum.id === id && Array.isArray(sum.ach)) {
    for (const a of unlocked) if (!sum.ach.some((x) => x.key === a.key)) sum.ach.push(a);
    sessionPaint(sum);
  }
  if (complete) toast(`💯 Todas as conquistas de ${game}!`);
  delete achCache[id];
  if (openId === id) render();
});
listen('backup', (e) => {
  const { id, result, message } = e.payload;
  // "unchanged" and "empty" come without a message: only the session summary hears them.
  if (message) toast(message, /error$/.test(result));
  if (result === 'sync_error') {
    // lib.rs sync_news: the backup on this PC is fine (made, or the same as before); only the
    // copy for the other PCs failed, and the toast says so.
    if (resumeAsk && resumeAsk.id === id) {
      resumeAsk.syncFailed = true;
      sessionPaint(resumeAsk);
    }
  } else if (result !== 'synced') {
    // Ludusavi failing says nothing of Shelfport's own backup: it marks the tile only when no
    // other backup was told this session (Ludusavi alone, with automatic backup off).
    const heard = backupNews[id];
    const was = resumeAsk && resumeAsk.id === id ? resumeAsk.backup
      : heard && Date.now() / 1000 - heard.at < 120 ? heard.result : null;
    const kept = result === 'ludusavi_error' && ['created', 'unchanged', 'empty'].includes(was);
    const kind = result === 'ludusavi' ? 'created' : result === 'ludusavi_error' ? 'error' : result;
    if (!kept) {
      backupNews[id] = { result: kind, at: Math.floor(Date.now() / 1000) };
      if (resumeAsk && resumeAsk.id === id) {
        resumeAsk.backup = kind;
        sessionPaint(resumeAsk);
      }
    }
  }
  delete syncCache[id];
  reloadBackups(id);
});
listen('save-changed', (e) => {
  if (backupCache[e.payload.id] && backupCache[e.payload.id] !== 'loading') {
    backupCache[e.payload.id].last_change = e.payload.at;
    if (openId === e.payload.id) render();
  }
});

// Dropping the ROM (or the dump folder) on the window; the zone lights up while dragging.
const dropHighlight = (on) => {
  const zone = document.getElementById('dropzone');
  if (zone) zone.classList.toggle('over', on);
};
listen('tauri://drag-enter', () => dropHighlight(!!dropTarget()));
listen('tauri://drag-leave', () => dropHighlight(false));
listen('tauri://drag-drop', async (e) => {
  dropHighlight(false);
  const g = dropTarget();
  const paths = (e.payload && e.payload.paths) || [];
  if (!g) {
    if (paths.length) toast('Abra a página do jogo e solte o arquivo na caixa "Arquivos do jogo".', true);
    return;
  }
  if (!paths.length || checkingDrop) return;
  if (paths.length > 1) toast('Solte um arquivo de cada vez. Conferindo só o primeiro.');
  checkingDrop = g.id;
  render();
  try {
    await provideFiles(g, paths[0]);
  } finally {
    checkingDrop = null;
    render();
  }
});
listen('notify', (e) => toast(String(e.payload), true));
listen('community-news', (e) => toast(String(e.payload)));
// The list comes from the feed GitHub Actions makes every 2 hours; Rust reads it again after an hour,
// so asking every 20 minutes costs nothing when nothing is due.
setTimeout(() => invoke('get_community', { force: false }).then(takeCommunity).catch(() => {}), 20000);
setInterval(() => invoke('get_community', { force: false }).then(takeCommunity).catch(() => {}), 20 * 60 * 1000);

// ---- Aba Comunidade: ports from the awesome list and GitHub topics, not verified ----

let communityData = null;      // { items, hidden, fetched_at, errors, list_page, fresh, from_feed }
let communityAutoAt = 0;       // when opening the tab last asked for a newer list

// Every list from get_community comes through here: what looks like a lure goes aside (shown only
// when asked for), and ports that just came in are announced.
function takeCommunity(d) {
  if (!d || !Array.isArray(d.items)) return communityData;
  // A project GitHub said is gone (community.rs, only on its 404 or 451) leaves the list; its
  // page still opens from a link, saying so.
  const all = d.items.filter((i) => !i.gone);
  d.gone = d.items.filter((i) => i.gone);
  d.hidden = all.filter((i) => i.suspect);
  d.items = all.filter((i) => !i.suspect);
  communityData = d;
  if (d.fresh > 0) toast(d.fresh === 1 ? '1 port novo chegou na Comunidade.' : `${d.fresh} ports novos chegaram na Comunidade.`);
  if (!openId && (tab === 'community' || tab === 'discover') && !communityLoading) render();
  return d;
}
let communityAsked = false;    // asked once by itself; after a failure, only Atualizar asks again
let communityArt = null;       // id -> [data URL, source], filled as pictures are found
let artRender = null;

async function loadCommunityArt() {
  communityArt = {};
  try {
    communityArt = (await invoke('get_community_art')) || {};
  } catch { /* the cards show the name */ }
  render();
}

// Pictures arrive a few at a time; the page is drawn again at most every 600 ms.
listen('community-art', (e) => {
  if (!communityArt) communityArt = {};
  communityArt[e.payload.id] = [e.payload.url, e.payload.source];
  const showing = tab === 'community' || (openId && openId.startsWith('c:'));
  if (showing && !artRender) {
    artRender = setTimeout(() => { artRender = null; render(); }, 600);
  }
});

function communityCover(i) {
  const art = communityArt && communityArt[communityId(i.repo)];
  return art
    ? `<div class="cover"><img src="${art[0]}" alt="" loading="lazy"></div>`
    : `<div class="cover"><div class="placeholder">${esc(i.game || i.name)}</div></div>`;
}

const ART_SOURCE = { README: 'Imagem do README do projeto', SteamGridDB: 'Capa da SteamGridDB', IGDB: 'Capa da IGDB' };
let communityLoading = false;
const communityRelease = {};   // repo -> 'loading' | null | { tag, published, prerelease, assets }

// Same as community::id_for in Rust.
const communityId = (repo) => 'gh-' + repo.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 60);

async function loadCommunity(force) {
  communityLoading = true;
  render();
  try {
    takeCommunity(await call('get_community', { force }));
  } finally {
    communityLoading = false;
    render();
  }
}

let communitySort = 'recommended';
const COMMUNITY_SORTS = [
  ['recommended', 'Recomendados'],
  ['trending', 'Em alta'],
  ['stars', 'Mais estrelas'],
  ['new', 'Novos no GitHub'],
  ['updated', 'Atualizados há pouco'],
  ['name', 'Nome (A–Z)'],
];
// Created on GitHub in the last two weeks.
const isNewPort = (i) => !!i.created && Date.now() / 1000 - i.created < 14 * 86400;
// Came into the list this week: created this week, or a young project found this week.
function arrivedNow(i) {
  const now = Date.now() / 1000;
  if (i.created && now - i.created < 7 * 86400) return true;
  return !!i.found && now - i.found < 7 * 86400 && (!i.created || now - i.created < 120 * 86400);
}
const byName = (a, b) => (a.game || a.name).localeCompare(b.game || b.name, 'pt-BR');
// "Em alta": stars that keep counting while the project is alive. A project pushed today keeps
// all of them; one untouched for a month, half; for a year, about a twelfth.
function trending(i) {
  const days = i.pushed ? Math.max(0, (Date.now() / 1000 - i.pushed) / 86400) : 3650;
  return ((i.stars || 0) + 1) / (1 + days / 30);
}
const COMMUNITY_ORDER = {
  recommended: (a, b) => (b.recommended - a.recommended) || ((b.stars || 0) - (a.stars || 0)) || byName(a, b),
  trending: (a, b) => trending(b) - trending(a) || byName(a, b),
  stars: (a, b) => ((b.stars || 0) - (a.stars || 0)) || byName(a, b),
  new: (a, b) => ((b.created || 0) - (a.created || 0)) || byName(a, b),
  updated: (a, b) => ((b.pushed || 0) - (a.pushed || 0)) || byName(a, b),
  name: byName,
};

// Where a port stands: released, still only code (Em andamento), watched.
let communityState = '';
const isWatched = (i) => !!(communityData && (communityData.watching || []).some((w) => w.toLowerCase() === i.repo.toLowerCase()));
const inProgress = (i) => i.released === false;
// A project under three weeks old with few stars: where lures for big new games show up.
const tooNew = (i) => !!i.created && Date.now() / 1000 - i.created < 21 * 86400 && (i.stars || 0) < 50 && !i.recommended;

function communityMatches(i) {
  if (tagFilter && i.console !== tagFilter) return false;
  if (communityState === 'released' && i.released !== true) return false;
  if (communityState === 'wip' && !inProgress(i)) return false;
  if (communityState === 'watching' && !isWatched(i)) return false;
  if (!search) return true;
  const hay = [i.name, i.game, i.console, i.description, i.repo].join(' ').toLowerCase();
  return search.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function renderCommunityGrid() {
  markTabs();
  const head = $('#community-head');
  head.hidden = false;
  if (!communityData && !communityLoading && !communityAsked) {
    communityAsked = true;
    loadCommunity(false).catch(() => {});
  }
  // A list over an hour old is asked again when the tab opens; what is there shows meanwhile.
  if (communityData && !communityLoading && Date.now() / 1000 - communityData.fetched_at > 3600 && Date.now() - communityAutoAt > 5 * 60000) {
    communityAutoAt = Date.now();
    setTimeout(() => loadCommunity(false).catch(() => {}), 0);
  }
  if (!communityArt) loadCommunityArt();
  const data = communityData || { items: [], hidden: [], errors: [], fetched_at: 0 };
  const hidden = data.hidden || [];
  if (communityState === 'suspect' && !hidden.length) communityState = '';
  const plain = !search && !tagFilter && !communityState;
  const arrived = plain ? data.items.filter(arrivedNow).sort((a, b) => (b.stars || 0) - (a.stars || 0) || (b.created || 0) - (a.created || 0)).slice(0, 12) : [];
  head.innerHTML = `
    <div class="trust-warn" role="note">
      <span class="trust-icon" aria-hidden="true">!</span>
      <div>
        <b>Estes ports não foram verificados pelo Shelfport</b>
        <p>São projetos da comunidade achados no GitHub. Qualquer pessoa pode publicar um, e o Shelfport não confere o que
          vem dentro. Instale só de projetos em que você confia e leia o README de cada um antes.</p>
        <p class="muted">Os marcados <span class="chip ready">No catálogo</span> têm uma versão conferida na seção Instalar ports.</p>
      </div>
    </div>
    <div class="row community-meta">
      ${data.fetched_at ? `<span class="muted">Lista de ${lastPlayed(data.fetched_at)}</span>` : ''}
      <button class="ghost" data-cact="refresh" ${communityLoading ? 'disabled' : ''}>${communityLoading ? 'Buscando no GitHub…' : 'Atualizar'}</button>
      <details class="sources">
        <summary>De onde vem esta lista?</summary>
        <p class="muted">Da lista <button class="link" data-clink="${esc(data.list_page || '')}">awesome-unofficial-pc-ports</button>
          , de buscas no GitHub pelas palavras recomp, recompilation, "PC port" e "native port" no nome ou na descrição (com 5
          estrelas ou mais; rastreadores, arquivos e launchers ficam de fora) e dos projetos com os tópicos <code>pc-port</code>, <code>native-port</code>, <code>game-port</code>,
          <code>pc-ports</code>, <code>unofficial-port</code>, <code>n64recomp</code>, <code>xenonrecomp</code>, <code>rexglue</code>,
          <code>ps3recomp</code> e <code>ps2recomp</code>. Forks entram quando têm 20 estrelas ou mais. Um port sai da lista
          depois de 90 dias sem aparecer em nenhuma busca.</p>
        <p class="muted">A cada 2 horas o GitHub do Shelfport faz todas essas buscas e publica a lista. O Shelfport lê essa lista
          a cada hora, sem gastar o seu limite do GitHub, e só busca sozinho quando ela não pode ser lida.</p>
        <p class="muted">Projetos com cara de isca ficam escondidos: o mesmo texto copiado por quatro contas ou mais, ou nomes
          com download, crack ou updated. Eles aparecem em Situação, se você quiser conferir.</p>
      </details>
    </div>
    ${communityState === 'watching' ? goneWatchedBox(data) : ''}
    ${communityState === 'suspect' ? `<div class="trust-warn danger" role="note"><span class="trust-icon" aria-hidden="true">!</span>
      <div><b>Estes parecem isca</b><p>Cópias em massa do mesmo texto e nomes de download são o jeito de quem espalha vírus
        fingindo ser um port. Não baixe nada daqui.</p></div></div>` : ''}
    ${data.errors.length ? `<p class="muted">Não consegui ler: ${data.errors.map(esc).join('; ')}.</p>` : ''}
    ${arrived.length ? `<section class="arrived" aria-label="Chegaram esta semana">
      <h3>Chegaram esta semana <span class="count">${arrived.length}</span></h3>
      <div class="arrived-row">${arrived.map((i) => `
        <button class="arrived-card" data-repo="${esc(i.repo)}">
          ${communityCover(i)}
          <span class="arrived-title">${esc(i.game || i.name)}</span>
          <span class="arrived-meta">${[i.console ? esc(i.console) : '', i.stars != null ? `★ ${i.stars}` : ''].filter(Boolean).join(' · ')}</span>
        </button>`).join('')}</div>
    </section>` : ''}`;
  head.querySelectorAll('.arrived-card, [data-gone-repo]').forEach((el) => el.addEventListener('click', () => openGame('c:' + (el.dataset.repo || el.dataset.goneRepo))));
  head.querySelector('[data-cact=refresh]').addEventListener('click', () => loadCommunity(true));
  const lp = head.querySelector('[data-clink]');
  if (lp && lp.dataset.clink) lp.addEventListener('click', () => call('open_link', { url: lp.dataset.clink }));

  const consoles = [...new Set(data.items.map((i) => i.console).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (tagFilter && !consoles.includes(tagFilter)) tagFilter = null;
  const perConsole = (c) => data.items.filter((i) => i.console === c).length;
  $('#tagbar').innerHTML = selectHtml('console-select', 'Console', tagFilter || '',
    [['', `Todos (${data.items.length})`], ...consoles.map((c) => [c, `${c} (${perConsole(c)})`])])
    + selectHtml('state-select', 'Situação', communityState, [['', 'Todos'], ['released', 'Com versão para baixar'], ['wip', `Em andamento (${data.items.filter(inProgress).length})`], ['watching', `Acompanhando (${data.items.filter(isWatched).length})`],
      ...(hidden.length ? [['suspect', `Escondidos, parecem isca (${hidden.length})`]] : [])])
    + selectHtml('sort-select', 'Ordenar', communitySort, COMMUNITY_SORTS);
  $('#console-select').addEventListener('change', (e) => { tagFilter = e.target.value || null; render(); });
  $('#state-select').addEventListener('change', (e) => { communityState = e.target.value; render(); });
  $('#sort-select').addEventListener('change', (e) => { communitySort = e.target.value; render(); });

  const list = (communityState === 'suspect' ? hidden : data.items).filter(communityMatches).sort(COMMUNITY_ORDER[communitySort] || COMMUNITY_ORDER.recommended);
  const empty = $('#empty');
  empty.hidden = list.length > 0 || communityLoading;
  empty.textContent = data.items.length ? 'Nenhum port com esse filtro.' : 'Nenhum port carregado. Verifique a internet e clique em "Atualizar".';
  $('#grid')._shelf = null;
  $('#grid').innerHTML = list.map((i) => `
    <div class="card" data-repo="${esc(i.repo)}" tabindex="0">
      ${communityCover(i)}
      <div class="body">
        <div class="title">${esc(i.game || i.name)}</div>
        <div>
          ${i.console ? `<span class="chip family">${esc(i.console)}</span>` : ''}
          ${isNewPort(i) || arrivedNow(i) ? '<span class="chip new">Novo</span>' : ''}
          ${inProgress(i) ? '<span class="chip wip">Em andamento</span>' : ''}
          ${isWatched(i) ? '<span class="chip watching">Acompanhando</span>' : ''}
          ${i.recommended ? '<span class="chip fav">⭐ Recomendado</span>' : ''}
          ${i.catalog_id ? '<span class="chip ready">No catálogo</span>' : ''}
          ${i.installed_id ? '<span class="chip running">Na biblioteca</span>' : ''}
        </div>
        <div class="meta">${[i.game && i.game !== i.name ? esc(i.name) : '', i.stars != null ? `★ ${i.stars}` : '', i.pushed ? `atualizado em ${new Date(i.pushed * 1000).toLocaleDateString('pt-BR')}` : ''].filter(Boolean).join(' · ')}</div>
      </div>
    </div>`).join('');
  document.querySelectorAll('#grid .card').forEach((el) => el.addEventListener('click', () => openGame('c:' + el.dataset.repo)));
}

// Projects the player watched that GitHub says are gone left the list (takeCommunity): in
// Acompanhando they are named in a calm notice, each one opening its page that says what happened.
function goneWatchedBox(data) {
  const gone = (data.gone || []).filter(isWatched);
  if (!gone.length) return '';
  const one = gone.length === 1;
  return noticeBox({
    tone: 'calm',
    icon: 'closed',
    title: one ? 'Um projeto que você acompanhava saiu do GitHub' : `${gone.length} projetos que você acompanhava saíram do GitHub`,
    body: `<p>${one ? 'Ele não aparece mais na lista e volta sozinho se o projeto voltar.' : 'Eles não aparecem mais na lista e voltam sozinhos se os projetos voltarem.'}</p>`,
    actions: gone.map((i) => `<button class="ghost" data-gone-repo="${esc(i.repo)}">${esc(i.game || i.name)}</button>`).join(''),
  });
}

function communityWarning() {
  return `
    <div class="box warn">
      <h3>Instalação experimental: port não verificado</h3>
      <ul>
        <li>O Shelfport baixa o .zip para Windows da página de releases deste projeto, mas não conferiu o port nem os arquivos que ele pede.</li>
        <li>É um programa feito pela comunidade: só instale se confiar no projeto.</li>
        <li>Siga o README do projeto para colocar os arquivos da sua própria cópia do jogo. O Shelfport nunca baixa arquivos de jogos.</li>
      </ul>
    </div>`;
}

function renderCommunityItem(repo) {
  const i = communityData && (communityData.items.find((x) => x.repo === repo) || (communityData.hidden || []).find((x) => x.repo === repo)
    || (communityData.gone || []).find((x) => x.repo === repo));
  if (!i) { openId = null; render(); return; }
  const id = communityId(repo);
  const rel = communityRelease[repo];
  let install = '';
  if (i.catalog_id) {
    install = `
      <div class="box ok">
        <h3>Este port está no catálogo verificado</h3>
        <p>Use a versão do catálogo: o Shelfport confere os arquivos do jogo e explica o que falta.</p>
        <div class="row"><button class="primary" data-cact="catalog">Abrir no catálogo</button></div>
      </div>`;
  } else if (i.installed_id) {
    install = `<div class="row"><button class="primary" data-cact="library">Abrir na biblioteca</button></div>`;
  } else if (i.gone) {
    install = noticeBox({
      tone: 'calm',
      icon: 'closed',
      title: i.gone.blocked ? 'O GitHub bloqueou este projeto' : 'Este projeto saiu do GitHub',
      body: `<p>${i.gone.blocked ? 'O GitHub bloqueou o acesso à página do projeto.' : 'A página do projeto foi apagada ou ficou privada.'}
        O Shelfport notou em ${new Date(i.gone.since * 1000).toLocaleDateString('pt-BR')}. Não há mais nada para instalar daqui.
        Se o projeto voltar, ele volta sozinho para a Comunidade.</p>`,
      actions: isWatched(i) ? '<button class="ghost" data-cact="unwatch">Parar de acompanhar</button>' : '',
    });
  } else if (progress[id] && games.every((g) => g.id !== id)) {
    install = progressBox({ id });
  } else {
    let files = '';
    const watch = isWatched(i)
      ? '<button class="ghost" data-cact="unwatch">Parar de acompanhar</button>'
      : `<button data-cact="watch">${rel === null ? 'Avisar quando sair' : 'Avisar das versões novas'}</button>`;
    if (rel === 'loading') files = '<p class="muted">Procurando a versão para Windows no GitHub…</p>';
    else if (rel === null) {
      files = `<p><b>Em andamento.</b> Este projeto ainda não publicou nenhuma versão para baixar: por enquanto existe só o código.
        Com "Avisar quando sair", o Shelfport confere de 6 em 6 horas e avisa quando sair a primeira versão.</p>
        <div class="row">${watch}<button class="ghost" data-cact="page">Abrir a página do projeto</button></div>`;
    } else if (rel && !rel.assets.length && rel.installers && rel.installers.length) {
      files = `
        <p>A versão <b>${esc(rel.tag)}</b> vem com instalador próprio:</p>
        <ul class="versions">${rel.installers.map((a) => `<li><span>${esc(a.name)} · ${(a.size / 1048576).toFixed(0)} MB</span></li>`).join('')}</ul>
        <p class="muted">O Shelfport não roda instaladores de outros projetos. Baixe e instale pela página de versões; depois use
          "Adicionar jogo de PC" na biblioteca para ter tempo de jogo, atalhos e backup dos saves.</p>
        <div class="row"><button data-cact="releases">Abrir a página de versões</button>${watch}</div>`;
    } else if (rel && !rel.assets.length) {
      files = `<p>A versão <b>${esc(rel.tag)}</b> só tem arquivos para outros sistemas (Linux, Mac, Steam Deck…), nenhum para Windows.
        Veja na página do projeto se há outro jeito de rodar no Windows.</p>
        <div class="row"><button data-cact="page">Abrir a página do projeto</button>${watch}</div>`;
    } else if (rel) {
      files = `
        <p>Versão <b>${esc(rel.tag)}</b>${rel.prerelease ? ' (pré-lançamento)' : ''} · ${new Date(rel.published * 1000).toLocaleDateString('pt-BR')}
          <span class="watch-inline">${watch}</span></p>
        <ul class="versions">${rel.assets.map((a) => `
          <li><span>${esc(a.name)} · ${(a.size / 1048576).toFixed(0)} MB${/\.exe$/i.test(a.name) ? ' · programa portátil' : ''}</span>
            <button data-cact="install" data-asset="${esc(a.name)}">Instalar (experimental)</button></li>`).join('')}
        </ul>`;
    }
    install = `
      ${communityWarning()}
      ${tooNew(i) ? `<div class="box warn"><h3>Projeto muito novo</h3><p>Este projeto foi criado ${lastPlayed(i.created)} e tem poucas estrelas.
        Ports de jogos recém-lançados são o lugar preferido de golpes: .zip com vírus, "cracks" e "launchers" falsos.
        Confira quem publica, leia as issues e espere outras pessoas testarem antes de instalar.</p></div>` : ''}
      <div class="box">
        <h3>Versão para Windows</h3>
        ${files || '<div class="row"><button data-cact="release">Ver versão para Windows</button></div>'}
      </div>`;
  }
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">${tab === 'discover' ? '← Instalar ports' : '← Comunidade'}</button>
    <div class="detail">
      <div>${(() => {
        const art = communityArt && communityArt[id];
        return art ? `<figure class="community-shot"><img src="${art[0]}" alt=""><figcaption class="muted">${esc(ART_SOURCE[art[1]] || '')}</figcaption></figure>` : '';
      })()}${factsHtml(repo, '', i.gone)}</div>
      <div>
      <h2>${esc(i.game || i.name)}</h2>
      <div class="credit">${i.game && i.game !== i.name ? `${esc(i.name)} · ` : ''}${i.console ? `${esc(i.console)} · ` : ''}
        ${i.gone ? `<span translate="no">${esc(i.repo)}</span>` : `<button class="link" data-cact="page">${esc(i.repo)} no GitHub</button>`}</div>
      <div>
        ${i.recommended ? '<span class="chip fav">⭐ Recomendado pela lista</span>' : ''}
        <span class="chip family">Fonte: ${i.sources.map(esc).join(' e ')}</span>
        ${i.stars != null ? `<span class="chip family">★ ${i.stars}</span>` : ''}
      </div>
      ${i.description ? `<p>${esc(i.description)}</p>` : ''}
      ${install}
      ${notesBox(repo)}
      </div>
    </div>`;
  const on = (sel, fn) => document.querySelectorAll(`#detail [data-cact=${sel}]`).forEach((el) => el.addEventListener('click', () => fn(el)));
  document.querySelector('#detail [data-act=back]').addEventListener('click', () => { openId = null; render(); });
  on('page', () => call('open_link', { url: `https://github.com/${repo}` }));
  on('releases', () => call('open_link', { url: `https://github.com/${repo}/releases/latest` }));
  on('catalog', () => { tab = 'discover'; openGame(i.catalog_id); });
  on('library', () => openGame(i.installed_id));
  on('release', async () => {
    communityRelease[repo] = 'loading';
    render();
    try {
      communityRelease[repo] = await call('community_release', { repo });
    } catch {
      delete communityRelease[repo];
    }
    render();
  });
  on('watch', async () => {
    const w = await call('community_watch', { repo, on: true });
    if (communityData) communityData.watching = w;
    toast(communityRelease[repo] === null ? 'Pronto: o Shelfport avisa quando sair a primeira versão.' : 'Pronto: o Shelfport avisa das versões novas.');
    render();
  });
  on('unwatch', async () => {
    const w = await call('community_watch', { repo, on: false });
    if (communityData) communityData.watching = w;
    render();
  });
  on('install', async (el) => {
    const ok = confirm(`Instalar ${i.name} em modo experimental?\n\nEste port não foi verificado pelo Shelfport. Ele será baixado da página de releases de ${repo} no GitHub. Só continue se confiar no projeto.`);
    if (!ok) return;
    progress[id] = { id, stage: 'download', done: 0, total: 0 };
    render();
    try {
      const g = await invoke('install_community', { repo, asset: el.dataset.asset, title: i.game || i.name });
      justInstalled = g.id;
      setGame(g);
      delete progress[id];
      takeCommunity(await invoke('get_community', { force: false }));
      openGame(g.id);
      toast(g.status === 'needs_copy'
        ? `${g.title} instalado. Agora escolha a sua cópia do jogo, logo abaixo do Jogar.`
        : g.status === 'needs_exe'
        ? `${g.title} instalado. Escolha qual programa o botão Jogar deve abrir.`
        : `${g.title} instalado. Leia o README do projeto para colocar os arquivos do jogo.`);
    } catch (e) {
      delete progress[id];
      toast(String(e), true);
      render();
    }
  });
}

const exeChoices = {};   // id -> list of .exe paths while choosing

function renderCommunityDetail(g) {
  const choices = exeChoices[g.id];
  const exeBox = g.status === 'needs_exe' || choices ? `
    <div class="box ${g.status === 'needs_exe' ? 'warn' : ''}">
      <h3>Qual programa o botão Jogar abre?</h3>
      ${Array.isArray(choices) ? `<ul class="versions">${choices.map((x) => `
        <li><span>${esc(x)}</span><button data-act="exe-set" data-exe="${esc(x)}">Usar este</button></li>`).join('')}</ul>`
        : '<div class="row"><button data-act="exe-list">Mostrar programas da pasta</button></div>'}
    </div>` : '';
  const update = g.update_available ? `
    <div class="box warn">
      <h3>Versão nova no GitHub: ${esc(g.latest_version)}</h3>
      <p>Arquivos em saves, save, savedata, user e config são mantidos.</p>
      <div class="row"><button data-act="community-update">Atualizar</button>
        <button class="ghost" data-act="skip-update">Pular esta versão</button></div>
    </div>` : skippedNote(g);
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="detail">
      <div>${coverColumn(g)}</div>
      <div>
        <h2>${esc(g.title)}</h2>
        <div class="credit">Port da comunidade <b>${esc(g.port_name)}</b>, de ${esc(g.port_authors)}${g.gone ? '' : ` ·
          <button class="link" data-act="project">página do projeto</button>`}</div>
        <div>${chips(g)}<span class="chip needs_files">Não verificado</span></div>
        <div class="stats">
          <div><div class="k">Tempo de jogo</div><div class="v">${playTime(g.total_seconds)}</div></div>
          <div><div class="k">Última sessão</div><div class="v">${lastPlayed(g.last_played)}</div></div>
          <div><div class="k">Versão</div><div class="v">${esc(g.version || '—')}</div></div>
        </div>
        ${g.status === 'installing' ? progressBox(g) : ''}
        ${playRow(g, 'o port')}
        ${folderLine(g)}
        ${goneBox(g)}
        ${update}
        ${lostFilesBox(g)}
        ${crashBox(g)}
        ${pcCheckBox(g, 'bad')}
        ${exeBox}
        ${activityRow(g)}
        ${pageTabs(g.id, [
          ['geral', 'Visão geral', '<p class="muted">Port não verificado pelo Shelfport: os arquivos do jogo seguem o README do projeto.</p>'],
          ['saves', 'Saves', ''],
          ['conquistas', 'Conquistas', ''],
          ['capturas', 'Capturas', capturesBox(g)],
          ['ajustes', 'Ajustes', `
            ${pcCheckBox(g, 'warn')}
            ${artBox(g)}
            ${g.status !== 'needs_exe' && !choices ? '<div class="box"><h3>Programa do botão Jogar</h3><div class="row"><button data-act="exe-list">Trocar o programa</button></div></div>' : ''}
            ${gfxBox(g)}
            ${shortcutsRow(g)}
            ${launchBox(g)}
            ${tagsBox(g)}
            ${crashScan(g)}
            ${manageBox(g, 'Abrir pasta do port', 'Desinstalar apaga a pasta do port, mas guarda saves, save, savedata, user e config para a próxima instalação.')}`],
        ])}
      </div>
    </div>`;
}

// ---- Controle: which controller, its button names, and the whole program with it ----

// Standard mapping: 0 bottom, 1 right, 2 left, 3 top, 4/5 shoulders, 8 View/Share, 9 Menu/Options,
// 12-15 d-pad; left stick on axes 0/1. Nintendo confirms with the right button (A).
const PAD_NAMES = {
  playstation: { ok: '✕', back: '○', y: '△', x: '□', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', menu: 'Options', view: 'Create' },
  xbox: { ok: 'A', back: 'B', y: 'Y', x: 'X', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', menu: 'Menu', view: 'View' },
  nintendo: { ok: 'A', back: 'B', y: 'X', x: 'Y', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', menu: '+', view: '−' },
};
let padKind = null;   // family of the controller last used; null before any

function padFamily(pad) {
  const id = ((pad && pad.id) || '').toLowerCase();
  if (/054c|playstation|dualsense|dualshock|wireless controller/.test(id)) return 'playstation';
  if (/057e|nintendo|pro controller|joy-con/.test(id)) return 'nintendo';
  return 'xbox';
}

// The controller in use, as a port that reads RECOMPLAUNCHER_PAD knows them.
const padForPort = () => (padKind === 'playstation' ? 'playstation' : padKind ? 'xbox' : '');

function padName(which) {
  return PAD_NAMES[padKind || 'xbox'][which];
}

// A Parsec guest's controller looks the same as ours here; only the native side tells them apart
// (pad.rs). So while a guest is connected, each Xbox controller is asked about on its first press,
// and a guest's never moves Shelfport. Index -> true (someone here) | false (a guest) | 'asking'.
let padGuests = 0;
let padWho = {};

function setPadGuests(n) {
  if (n !== padGuests) padWho = {};
  padGuests = n;
}

const padPressed = (pad) => pad.buttons.some((b) => b && b.pressed) || pad.axes.some((a) => Math.abs(a) > 0.5);

function padAllowed(pad) {
  if (!padGuests || padFamily(pad) !== 'xbox') return true;
  const who = padWho[pad.index];
  if (who === undefined && padPressed(pad)) {
    padWho[pad.index] = 'asking';
    invoke('get_pad_status').then((s) => {
      const on = s.pads.filter((p) => p.active);
      // Both pressing at once says nothing: asked again on the next press.
      if (on.length && on.every((p) => p.guest === on[0].guest)) padWho[pad.index] = !on[0].guest;
      else delete padWho[pad.index];
    }).catch(() => { delete padWho[pad.index]; });
  }
  return who === true;
}

// The controller that moves Shelfport: the one being pressed, else the first one.
function myPad() {
  const mine = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && padAllowed(p));
  return mine.find(padPressed) || mine[0] || null;
}

window.addEventListener('gamepaddisconnected', (e) => { delete padWho[e.gamepad.index]; });
listen('pad-guests', (e) => setPadGuests(e.payload));
invoke('get_pad_status').then((s) => setPadGuests(s.pads.filter((p) => p.guest).length)).catch(() => {});

// The controller in use, its family remembered; `changed` when the family is new.
function readPad() {
  // Only while Shelfport is the window in front: with a game on top, the controller is the game's.
  if (!document.hasFocus()) return null;
  const pad = myPad();
  if (!pad) return null;
  const fam = padFamily(pad);
  const changed = fam !== padKind;
  padKind = fam;
  const b = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
  const swap = fam === 'nintendo';
  const ax = pad.axes[0] || 0;
  const ay = pad.axes[1] || 0;
  return {
    changed,
    ok: b(swap ? 1 : 0), back: b(swap ? 0 : 1), y: b(3), x: b(2), lb: b(4), rb: b(5), menu: b(9),
    lt: b(6) || (pad.buttons[6] && pad.buttons[6].value > 0.5), rt: b(7) || (pad.buttons[7] && pad.buttons[7].value > 0.5),
    view: b(8), l3: b(10),
    left: b(14) || ax < -0.5, right: b(15) || ax > 0.5, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5,
  };
}

// Press once, repeat while held (first repeat slower).
function padEdges(state, p, t, delays = [380, 120]) {
  const press = (name) => {
    const was = state.held[name];
    state.held[name] = p[name];
    return p[name] && !was;
  };
  const out = { ok: press('ok'), back: press('back'), y: press('y'), x: press('x'), lb: press('lb'), rb: press('rb'), lt: press('lt'), rt: press('rt'), menu: press('menu'), view: press('view'), l3: press('l3'), dx: 0, dy: 0 };
  const any = p.left || p.right || p.up || p.down;
  if (any && (!state.held.dir || t >= state.nextAt)) {
    out.dx = p.right - p.left;
    out.dy = p.down - p.up;
    state.nextAt = t + (state.held.dir ? delays[1] : delays[0]);
  }
  state.held.dir = any;
  return out;
}

const navPad = { held: {}, nextAt: 0 };
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';

function isShown(el) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

// What the controller can reach: the open dialog only, when there is one.
function padTargets() {
  const tour = $('#tour');
  const resume = $('#resume');
  const ask = $('#ask');
  const root = ask && !ask.hidden ? ask : resume && !resume.hidden ? resume : tour && !tour.hidden ? tour
    : document.querySelector('.emu-more[open]') || document;
  return [...root.querySelectorAll(FOCUSABLE)].filter(isShown);
}

function padFocus(el) {
  document.body.classList.add('pad-on');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  renderPadHints();
}

// Moves to the nearest element in that direction, preferring ones in line with this one.
function padMove(dx, dy) {
  const all = padTargets();
  if (!all.length) return;
  const cur = all.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) {
    padFocus(all.find((el) => el.matches('#detail .play')) || all.find((el) => el.closest('#grid, #detail')) || all[0]);
    return;
  }
  const c = cur.getBoundingClientRect();
  const cx = c.left + c.width / 2;
  const cy = c.top + c.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of all) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const along = dx ? (x - cx) * dx : (y - cy) * dy;
    if (along <= 2) continue;
    const across = dx ? Math.abs(y - cy) : Math.abs(x - cx);
    const score = along + across * 2.5;
    if (score < bestScore) {
      best = el;
      bestScore = score;
    }
  }
  if (best) padFocus(best);
}

// A click re-renders the page; the same button (or card) gets the focus back.
function padKey(el) {
  const d = el.dataset || {};
  return { act: d.act, id: d.id, v: d.v, k: d.k, elId: el.id, text: el.textContent.trim() };
}

function padRefocus(key) {
  const all = padTargets();
  const same = (el) => {
    const k = padKey(el);
    if (key.elId) return k.elId === key.elId;
    if (key.act || key.id) return k.act === key.act && k.id === key.id && k.v === key.v && k.k === key.k;
    return k.text === key.text;
  };
  const el = all.find(same);
  if (el) padFocus(el);
}

function padOk() {
  const el = document.activeElement;
  if (!el || el === document.body || !isShown(el)) {
    padMove(0, 1);
    return;
  }
  if (el.tagName === 'SELECT') {
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  // Typing needs a keyboard; the field just stays selected.
  if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type))) return;
  const key = padKey(el);
  el.click();
  setTimeout(() => {
    const lost = () => !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected || !isShown(document.activeElement);
    if (lost()) padRefocus(key);
    if (lost()) padMove(0, 1);
  }, 60);
}

function padBack() {
  if (!$('#ask').hidden) {
    $('#ask [data-ask=no]').click();
    return;
  }
  if (resumeAsk) {
    const back = resumeAsk.telling && $('#resume [data-tell="back"]');
    if (back) back.click();
    else resumeClose();
    return;
  }
  const menu = document.querySelector('.menu-list:not([hidden])');
  if (menu) {
    menu.hidden = true;
    padFocus(menu.previousElementSibling);
    return;
  }
  if (emuMoreClose(true)) return;
  if (!$('#tour').hidden) {
    closeTour();
    return;
  }
  if (!$('#setup').hidden) {
    closeSetup();
    return;
  }
  const back = [...document.querySelectorAll('[data-act="back"]')].find(isShown);
  if (back) {
    // Back on the library, the game just left keeps the focus.
    const was = openId;
    back.click();
    setTimeout(() => {
      padRefocus({ id: was });
      if (!isShown(document.activeElement)) padMove(0, 1);
    }, 60);
    return;
  }
  if (isShown($('#lib-back'))) {
    $('#lib-back').click();
    return;
  }
  if (!openId && (tab === 'discover' || tab === 'community')) {
    goNav('library');
    return;
  }
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
}

// LB/RB: the tabs of the page (Visão geral, Ajustes…) or of the library; where there are none,
// the sections on top (Biblioteca, Emuladores…), as on a console.
function padTab(step) {
  const bar = [...document.querySelectorAll('.page-tabs, #tabs')].find(isShown) || $('#nav');
  if (!bar) return;
  const tabs = [...bar.querySelectorAll('button')].filter(isShown);
  const on = tabs.findIndex((b) => b.classList.contains('on'));
  const next = tabs[(on + step + tabs.length) % tabs.length];
  if (!next) return;
  const key = padKey(next);
  next.click();
  setTimeout(() => padRefocus(key), 60);
}

function renderPadHints() {
  const el = $('#pad-hints');
  if (!el) return;
  document.querySelectorAll('#nav .nav-key').forEach((k) => (k.textContent = padName(k.dataset.pad)));
  el.innerHTML = `<span><b>${padName('ok')}</b> Escolher</span><span><b>${padName('back')}</b> Voltar</span>
    <span><b>${padName('lb')}</b> <b>${padName('rb')}</b> Abas</span><span><b>${padName('menu')}</b> Modo TV</span>`;
}

function padPoll(t) {
  const p = readPad();
  if (p && padtestOn) {
    // Testar controle reads the controller itself: every press there is a test.
    padEdges(navPad, p, t);
  } else if (p && shotView) {
    // A capture shown big: left / right go through them, back closes.
    const e = padEdges(navPad, p, t);
    if (e.dx) shotAct(e.dx > 0 ? 'next' : 'prev');
    if (e.back || e.ok) shotAct('close');
    if (e.y) shotAct('folder');
  } else if (p && (resumeAsk || (!tvOn && $('#who').hidden))) {
    const e = padEdges(navPad, p, t);
    if (p.changed) renderPadHints();
    if (e.dx || e.dy) padMove(e.dx, e.dy);
    if (e.ok) padOk();
    if (e.back) padBack();
    if (e.lb) padTab(-1);
    if (e.rb) padTab(1);
    if (e.y && openId && !$('#detail').hidden) flipBox();
    else if (e.y && document.activeElement && document.activeElement.classList.contains('boxed')) flipCard(document.activeElement);
    if (e.menu) tvOpen();
  } else if (p) {
    // TV and "Quem vai jogar?" read the controller themselves; these presses are theirs.
    padEdges(navPad, p, t);
  }
  if (!padPresent()) {
    padLive = false;
    return;
  }
  requestAnimationFrame(padPoll);
}

// No controller, no loop: it starts when one shows up (the browser tells on the first button
// pressed) and stops when the last one is unplugged.
let padLive = false;
const padPresent = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean);
function padWake() {
  if (padLive) return;
  padLive = true;
  requestAnimationFrame(padPoll);
}
window.addEventListener('gamepadconnected', padWake);
setInterval(() => { if (padPresent()) padWake(); }, 3000);

// The hints go away when the mouse is back.
document.addEventListener('mousemove', (e) => {
  if (e.movementX || e.movementY) document.body.classList.remove('pad-on');
});
if (padPresent()) padWake();

// A card chosen with Tab or the controller opens with Enter like a button.
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('card') && e.target.tabIndex === 0) {
    e.target.click();
    e.preventDefault();
  }
  if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.altKey && !e.metaKey && !tvOn
    && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') && !e.target.isContentEditable) {
    const done = openId && !$('#detail').hidden ? flipBox()
      : e.target.classList && e.target.classList.contains('boxed') ? flipCard(e.target) : false;
    if (done) e.preventDefault();
  }
});

// ---- Modo TV: full screen, for a controller (Gamepad API) or the keyboard ----

// A row of games (the chosen one grows, its art fills the screen), sections switched with LB/RB,
// a bar saying what each button does now, and a Guide panel on Menu/Options. Ideas from the PS4
// home screen and the Xbox 360 dashboard, drawn in Shelfport's own look.

let tvOn = false;
let tvPad = { held: {}, nextAt: 0 };
// Ports and Emulados get sections of their own when the library has both.
const TV_ALL_SECTIONS = [
  ['jogos', 'Jogos'],
  ['ports', 'Ports'],
  ['emulados', 'Emulados'],
  ['conquistas', 'Conquistas'],
  ['sistema', 'Sistema'],
];
let TV_SECTIONS = TV_ALL_SECTIONS.filter(([k]) => k !== 'ports' && k !== 'emulados');
const TV_PLAYABLE = ['jogos', 'ports', 'emulados'];
let tvSection = 0;
const tvSel = { jogos: 0, ports: 0, emulados: 0, conquistas: 0, sistema: 0 };
const tvIsPort = (g) => g.kind === 'port' || g.kind === 'community';

function tvSectionsNow() {
  const all = tvGames();
  const both = all.some(tvIsPort) && all.some((g) => g.kind === 'emulated');
  const key = TV_SECTIONS[tvSection] && TV_SECTIONS[tvSection][0];
  TV_SECTIONS = TV_ALL_SECTIONS.filter(([k]) => both || (k !== 'ports' && k !== 'emulados'));
  tvSection = Math.max(0, TV_SECTIONS.findIndex(([k]) => k === key));
}
let tvGuide = null;      // index of the Guide item in focus, null when closed
let tvClock = null;
let tvSlide = '';        // 'l' / 'r' right after changing section, for the slide-in


// Part of the profile's look (Perfil > Aparência).
function tvSoundOn() {
  const l = profiles && profiles.active && profiles.active.look;
  return !l || l.sounds !== false;
}

let tvAudio = null;
// Short tones made here (no sound file from anyone else): a tick to move, two notes to choose.
function tvSound(kind) {
  if (!tvSoundOn()) return;
  try {
    tvAudio = tvAudio || new AudioContext();
    const notes = { flip: [[520, 0.03], [780, 0.045]], move: [[1320, 0.025]], ok: [[880, 0.05], [1320, 0.07]], back: [[990, 0.05], [660, 0.07]], section: [[740, 0.04], [990, 0.05]] }[kind] || [];
    let t = tvAudio.currentTime;
    for (const [f, d] of notes) {
      const o = tvAudio.createOscillator();
      const g = tvAudio.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === 'move' ? 0.03 : 0.06, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(tvAudio.destination);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d * 0.8;
    }
  } catch { /* no audio device */ }
}

function tvRumble() {
  if (!tvSoundOn()) return;
  const pad = myPad();
  try {
    if (pad && pad.vibrationActuator) pad.vibrationActuator.playEffect('dual-rumble', { duration: 45, strongMagnitude: 0.25, weakMagnitude: 0.35 });
  } catch { /* no rumble */ }
}

function tvGames() {
  return games
    .filter((g) => g.in_library && !g.hidden && !['not_installed', 'missing'].includes(g.status))
    .sort((a, b) => (b.favorite - a.favorite) || ((b.last_played || 0) - (a.last_played || 0)) || a.title.localeCompare(b.title, 'pt-BR'));
}

function tvSystemItems() {
  return [
    { id: 'perfil', title: 'Trocar perfil', icon: '☺', text: `Quem está jogando: ${profiles && profiles.active ? profiles.active.name : '—'}.` },
    { id: 'som', title: `Som: ${tvSoundOn() ? 'ligado' : 'desligado'}`, icon: '♪', text: 'Sons curtos ao navegar e vibração do controle ao escolher.' },
    { id: 'surpresa', title: 'Surpreenda-me', icon: '✦', text: 'Sorteia um jogo da biblioteca para jogar agora.' },
    { id: 'buscar', title: 'Buscar um jogo', icon: '⌕', text: 'Um teclado na tela: os jogos aparecem enquanto você digita.' },
    { id: 'estatisticas', title: 'Estatísticas', icon: '▤', text: 'Tempo de jogo por semana e os jogos mais jogados.' },
    { id: 'config', title: 'Configurações', icon: '⚙', text: 'Sai do Modo TV e abre as Configurações.' },
    { id: 'sair', title: 'Sair do Modo TV', icon: '⏻', text: 'Volta para a biblioteca na janela normal.' },
  ];
}

// What the row shows in the section open now: [{ key, title, cover, game?, item? }].
function tvItems() {
  const s = TV_SECTIONS[tvSection][0];
  if (s === 'jogos') return tvFiltered(tvGames()).map((g) => ({ key: g.id, game: g }));
  if (s === 'ports') return tvFiltered(tvGames().filter(tvIsPort)).map((g) => ({ key: g.id, game: g }));
  if (s === 'emulados') return tvFiltered(tvGames().filter((g) => g.kind === 'emulated')).map((g) => ({ key: g.id, game: g }));
  if (s === 'conquistas') {
    if (!achSummary) return [];
    return achSummary.games.filter(([, , , total]) => total > 0).map(([id, , done, total]) => ({ key: id, game: games.find((g) => g.id === id), done, total }))
      .filter((x) => x.game);
  }
  return tvSystemItems().map((x) => ({ key: x.id, item: x }));
}

function tvTile(x, i, sel) {
  const cls = `tv-tile${i === sel ? ' sel' : ''}${i < sel ? ' past' : ''}${i > sel && i - sel <= 8 ? ' near' : ''}`;
  if (x.item) return `<div class="${cls} tv-fn" data-i="${i}"><span class="tv-icon">${x.item.icon}</span><span>${esc(x.item.title)}</span></div>`;
  const g = x.game;
  const boxed = boxesOn();
  const art = boxed ? boxHtml(g) : g.cover ? `<img src="${g.cover}" alt="">` : `<span class="tv-name">${esc(g.title)}</span>`;
  const bar = x.total ? `<span class="tv-progress"><span style="width:${Math.round((x.done / x.total) * 100)}%"></span></span>` : '';
  return `<div class="${cls}${boxed ? ' tv-boxed' : ''}" data-i="${i}">${art}${g.status === 'running' ? '<span class="tv-live">jogando</span>' : ''}${bar}</div>`;
}

function tvMeta(pairs) {
  return `<div class="tv-meta">${pairs.map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>`;
}

const tvLong = (t) => (t.length > 34 ? ' class="longer"' : t.length > 20 ? ' class="long"' : '');

// The text above the row: what is chosen and the facts that matter for it.
function tvInfo(x) {
  if (!x && tvFilter && TV_PLAYABLE.includes(TV_SECTIONS[tvSection][0])) {
    const why = { favoritos: 'Marque favoritos na página de cada jogo.', recentes: 'Nada jogado nos últimos 30 dias.',
      retomar: 'Aparecem aqui os jogos com 1 hora ou mais que ficaram parados há mais de 45 dias.', esperando: 'Você já abriu todos os jogos daqui.' };
    return `<h1>Nenhum jogo em ${esc(TV_FILTERS[tvFilter][1])}</h1><p class="tv-sub">${why[TV_FILTERS[tvFilter][0]] || ''}</p>`;
  }
  if (!x) {
    const empty = {
      jogos: ['Nenhum jogo instalado', 'Saia do Modo TV e use Adicionar para trazer os seus jogos.'],
      conquistas: [achSummary ? 'Nenhuma conquista ainda' : 'Carregando conquistas…', achSummary ? 'Os jogos com conquistas aparecem aqui.' : ''],
    }[TV_SECTIONS[tvSection][0]] || ['', ''];
    return `<h1>${esc(empty[0])}</h1><p class="tv-sub">${esc(empty[1])}</p>`;
  }
  if (x.item) return `<div class="tv-fam">Sistema</div><h1>${esc(x.item.title)}</h1><p class="tv-sub">${esc(x.item.text)}</p>`;
  const g = x.game;
  const fam = `<div class="tv-fam">${esc(g.family || '')}${g.port_name ? ` · ${esc(g.port_name)}` : ''}</div>`;
  const s = TV_SECTIONS[tvSection][0];
  if (s === 'conquistas') {
    return `${fam}<h1${tvLong(g.title)}>${esc(g.title)}</h1>${tvMeta([['Conquistas', `${x.done} de ${x.total}`], ['Completo', `${x.total ? Math.round((x.done / x.total) * 100) : 0}%`]])}`;
  }
  const ach = achSummary && achSummary.games.find(([id]) => id === g.id);
  const pairs = [
    [g.status === 'running' ? 'Jogando há' : 'Tempo de jogo', g.status === 'running' ? sessionLength(g) : playTime(g.total_seconds)],
    ['Última vez', lastPlayed(g.last_played)],
  ];
  if (ach && ach[3]) pairs.push(['Conquistas', `${ach[2]} de ${ach[3]}`]);
  const note = g.resume ? `<p class="tv-resume">“${esc(g.resume.text)}” · ${daysAgo(g.resume.at)}</p>` : '';
  return `${fam}<h1${tvLong(g.title)}>${esc(g.title)}</h1>${tvMeta(pairs)}${note}`;
}

// The art of the chosen game behind everything: its banner, else its cover.
function tvArt(x) {
  // Nothing chosen (Sistema, an empty section): the profile's own wide picture.
  if (!x || !x.game) return (profiles && profiles.active.banner) || '';
  const g = x.game;
  if (g.background) return g.background;
  if (g.in_library && metaCache[g.id] === undefined) {
    metaCache[g.id] = 'loading';
    setTimeout(() => loadMeta(g.id).then(() => { if (tvOn) renderTv(); }), 0);
  }
  const m = metaCache[g.id];
  if (m && m.banner) return m.banner;
  return g.cover || '';
}

// The bar at the bottom: each button and what it does on the item chosen now.
function tvTray(x) {
  const pad = padKind !== null;
  const key = (p, k) => `<b>${pad ? padName(p) : k}</b>`;
  const s = TV_SECTIONS[tvSection][0];
  let main = '';
  if (x && x.item) main = x.item.title.startsWith('Som') ? (tvSoundOn() ? 'Desligar o som' : 'Ligar o som') : x.item.title;
  else if (x && TV_PLAYABLE.includes(s)) main = x.game.status === 'running' ? `Mostrar ${x.game.title}` : `Jogar ${x.game.title}`;
  else if (x && s === 'conquistas') main = 'Ver conquistas';
  const parts = [];
  if (main) parts.push(`<span class="tv-main" data-tv="ok">${key('ok', 'Enter')} ${esc(main)}</span>`);
  if (x && x.game) parts.push(`<span data-tv="details">${key('y', 'I')} Detalhes</span>`);
  if (TV_PLAYABLE.includes(s)) {
    parts.push(`<span data-tv="surprise">${key('x', 'R')} Surpreenda-me</span>`);
    parts.push(`<span data-tv="search">${pad ? `Segure ${key('view', '/')}` : key('view', '/')} Buscar</span>`);
  }
  parts.push(`<span data-tv="back">${key('back', 'Esc')} Sair</span>`);
  parts.push(`<span data-tv="guide">${key('menu', 'G')} Guia</span>`);
  return parts.join('');
}

function tvGuideItems() {
  return [
    ['perfil', 'Trocar perfil'],
    ['config', 'Configurações'],
    ['som', tvSoundOn() ? 'Desligar o som' : 'Ligar o som'],
    ['sair', 'Sair do Modo TV'],
    ['fechar', 'Fechar o guia'],
  ];
}

function tvClockText() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function renderTv() {
  tvSectionsNow();
  const list = tvItems();
  const s = TV_SECTIONS[tvSection][0];
  tvSel[s] = Math.max(0, Math.min(tvSel[s], list.length - 1));
  const sel = tvSel[s];
  const x = list[sel];
  const art = tvArt(x);
  const p = profiles && profiles.active;
  const ach = achSummary ? `<span class="tv-trophy">${achSummary.unlocked} conquistas</span>` : '';
  const shoulder = (k, kb) => `<span class="tv-key">${padKind !== null ? padName(k) : kb}</span>`;
  const overlay = tvOverlayHtml();
  const key = [tvSection, tvFilter, tvGuide === null, overlay.trim() !== '', list.map((y) => (y.game ? y.game.id : y.item.title)).join(',')].join('|');
  tvPaint(`
    <div class="tv-art${art ? '' : ' no-art'}"${art ? ` style="background-image:url('${art.replace(/'/g, '%27')}')${p && art === p.banner ? `;background-position:${bannerPos(p)}` : ''}"` : ''}></div>
    <div class="tv-scrim"></div>
    <header class="tv-top">
      <div class="brand"><span class="brand-word">Shelf<span>port</span></span></div>
      <nav class="tv-sections">${shoulder('lb', 'Q')}${TV_SECTIONS.map(([k, label], i) =>
        `<span class="tv-sec${i === tvSection ? ' on' : ''}" data-sec="${i}">${label}</span>`).join('')}${shoulder('rb', 'E')}</nav>
      <div class="tv-me">${p ? `${avatar(p)}<span>${esc(p.name)}</span>` : ''}${ach}</div>
      <div class="tv-clock">${tvClockText()}</div>
    </header>
    <section class="tv-stage${tvSlide ? ` slide-${tvSlide}` : ''}">
      ${tvFiltersHtml()}
      <div class="tv-info">${tvInfo(x)}</div>
      <div class="tv-row" style="--sel:${sel}">${list.map((y, i) => tvTile(y, i, sel)).join('')}</div>
    </section>
    <footer class="tv-tray">${tvTray(x)}</footer>
    ${tvGuide === null ? '' : `
      <aside class="tv-guide">
        <div class="tv-guide-who">${p ? avatar(p, true) : ''}<div><h3>${p ? esc(p.name) : ''}</h3>
          <p class="muted">${achSummary ? `${achSummary.unlocked} conquistas · ${achSummary.points} pontos` : ''}</p></div></div>
        <ul>${tvGuideItems().map(([k, label], i) => `<li class="${i === tvGuide ? 'on' : ''}" data-g="${i}">${esc(label)}</li>`).join('')}</ul>
      </aside>`}
    ${overlay}`, key);
  tvSlide = '';
  tvSearchPaint();
  tvSurprisePaint();
}

// One click handler for the whole TV screen: its parts are kept between paints.
$('#tv').addEventListener('click', (e) => {
  const t = e.target.closest('[data-g], [data-tv], [data-sec], [data-filter], .tv-tile');
  if (!t || !tvOn) return;
  const s = TV_SECTIONS[tvSection][0];
  if (t.dataset.g !== undefined) { tvGuide = Number(t.dataset.g); tvGuideOk(); }
  else if (t.dataset.tv) tvAction(t.dataset.tv);
  else if (t.dataset.sec !== undefined) tvGoSection(Number(t.dataset.sec) - tvSection);
  else if (t.dataset.filter !== undefined) tvFilterStep(Number(t.dataset.filter) - tvFilter);
  else if (Number(t.dataset.i) === tvSel[s]) tvOk();
  else tvMove(Number(t.dataset.i) - tvSel[s]);
});

// The same screen with another game chosen: only what changed is touched. The row keeps its
// tiles (so it slides and the chosen one grows), the art fades into the next one and the text
// swaps with a short rise. Anything else (another section, filter, the guide, an overlay) is
// drawn anew.
let tvPaintKey = '';
function tvPaint(html, key) {
  const root = $('#tv');
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const fresh = [...tpl.content.children];
  const old = [...root.children].filter((el) => !el.classList.contains('tv-art'));
  const next = fresh.filter((el) => !el.classList.contains('tv-art'));
  const stage = root.querySelector('.tv-stage');
  const nstage = tpl.content.querySelector('.tv-stage');
  const same = key === tvPaintKey && stage && nstage && !tvSlide && old.length === next.length
    && old.every((el, i) => el.tagName === next[i].tagName && el.classList[0] === next[i].classList[0]);
  tvPaintKey = key;
  if (!same) {
    root.innerHTML = html;
    return;
  }
  // The art: the new picture fades in over the old one, which then goes.
  const nart = tpl.content.querySelector('.tv-art');
  const arts = root.querySelectorAll('.tv-art');
  const top = arts[arts.length - 1];
  if (nart && (!top || top.getAttribute('style') !== nart.getAttribute('style') || top.className.replace(' fade-in', '') !== nart.className)) {
    arts.forEach((a, i) => { if (i < arts.length - 1) a.remove(); });
    nart.classList.add('fade-in');
    if (top) top.after(nart); else root.prepend(nart);
    nart.addEventListener('animationend', (e) => {
      if (e.animationName !== 'tv-art-in') return;
      nart.classList.remove('fade-in');
      root.querySelectorAll('.tv-art').forEach((a) => { if (a !== nart) a.remove(); });
    });
  }
  old.forEach((el, i) => {
    const n = next[i];
    if (el === stage) return;
    if (el.outerHTML !== n.outerHTML) el.replaceWith(n);
  });
  // The stage: filters as they are, the text swapped, the row moved tile by tile.
  [...nstage.children].forEach((n) => {
    const el = stage.querySelector(':scope > .' + n.classList[0]);
    if (!el) return;
    if (n.classList.contains('tv-info')) {
      if (el.innerHTML !== n.innerHTML) {
        el.innerHTML = n.innerHTML;
        el.classList.remove('swap');
        void el.offsetWidth;
        el.classList.add('swap');
      }
    } else if (n.classList.contains('tv-row')) {
      el.setAttribute('style', n.getAttribute('style') || '');
      const tiles = el.children;
      [...n.children].forEach((t, i) => {
        const o = tiles[i];
        if (!o) return;
        if (o.className !== t.className) o.className = t.className;
        if (o.innerHTML !== t.innerHTML) o.innerHTML = t.innerHTML;
      });
    } else if (el.outerHTML !== n.outerHTML) {
      el.replaceWith(n);
    }
  });
}

function tvAction(what) {
  if (what === 'ok') tvOk();
  else if (what === 'details') tvDetails();
  else if (what === 'back') tvBack();
  else if (what === 'guide') tvToggleGuide();
  else if (what === 'surprise') tvSurpriseOpen();
  else if (what === 'search') tvSearchOpen();
}

function tvMove(step) {
  const n = tvItems().length;
  const s = TV_SECTIONS[tvSection][0];
  if (!n) return;
  const next = Math.max(0, Math.min(n - 1, tvSel[s] + step));
  if (next === tvSel[s]) return;
  tvSel[s] = next;
  tvSound('move');
  renderTv();
}

function tvGoSection(step) {
  if (!step) return;
  tvSection = (tvSection + step + TV_SECTIONS.length) % TV_SECTIONS.length;
  tvSlide = step > 0 ? 'r' : 'l';
  tvSound('section');
  if (TV_SECTIONS[tvSection][0] === 'conquistas' && !achSummary) {
    invoke('get_achievement_summary').then((a) => { achSummary = a; if (tvOn) renderTv(); }).catch(() => {});
  }
  renderTv();
}

// Leaves the TV for a page of the normal window (install, settings…).
async function tvLeaveTo(fn) {
  await tvClose();
  fn();
}

async function tvOk() {
  const x = tvItems()[tvSel[TV_SECTIONS[tvSection][0]]];
  if (!x) return;
  tvSound('ok');
  tvRumble();
  if (x.item) {
    tvSystem(x.item.id);
    return;
  }
  const s = TV_SECTIONS[tvSection][0];
  const g = x.game;
  if (s === 'conquistas') {
    return tvLeaveTo(() => {
      pageTab[g.id] = 'conquistas';
      openGame(g.id);
    });
  }
  if (g.status === 'running') {
    // Brings the open game to the front.
    await invoke('play', { id: g.id }).catch(() => toast(`${g.title} já está aberto.`, true));
    return;
  }
  if (g.status !== 'ready') {
    toast(`${g.title}: ${statusText(g)}. Aperte ${padKind !== null ? padName('y') : 'I'} para ver os detalhes.`, true);
    return;
  }
  try {
    await invoke('play', { id: g.id, tv: true, pad: padForPort() });
    setGame(await invoke('get_game', { id: g.id }));
  } catch (e) {
    toast(String(e), true);
  }
}

function tvDetails() {
  const x = tvItems()[tvSel[TV_SECTIONS[tvSection][0]]];
  if (!x || !x.game) return;
  tvSound('ok');
  tvLeaveTo(() => openGame(x.game.id));
}

function tvSystem(id) {
  if (id === 'perfil') whoOpen();
  else if (id === 'som') {
    const p = profiles.active;
    invoke('set_profile_look', { id: p.id, accent: p.accent, look: { ...p.look, sounds: !tvSoundOn() } })
      .then((v) => { profiles = v; tvSound('ok'); renderTv(); })
      .catch((e) => toast(String(e), true));
  } else if (id === 'surpresa') tvSurpriseOpen();
  else if (id === 'buscar') tvSearchOpen();
  else if (id === 'estatisticas') tvLeaveTo(openStats);
  else if (id === 'config') tvLeaveTo(() => $('#btn-settings').click());
  else if (id === 'sair') tvClose();
}

function tvToggleGuide() {
  tvGuide = tvGuide === null ? 0 : null;
  tvSound(tvGuide === null ? 'back' : 'section');
  renderTv();
}

function tvGuideOk() {
  const [id] = tvGuideItems()[tvGuide] || [];
  tvGuide = null;
  if (id && id !== 'fechar') tvSystem(id);
  else renderTv();
}

function tvBack() {
  if (tvGuide !== null) {
    tvToggleGuide();
    return;
  }
  tvSound('back');
  tvClose();
}

async function tvOpen() {
  tvOn = true;
  tvSection = 0;
  tvSel.jogos = 0;
  tvGuide = null;
  $('#tv').hidden = false;
  renderTv();
  if (!achSummary) invoke('get_achievement_summary').then((a) => { achSummary = a; if (tvOn) renderTv(); }).catch(() => {});
  clearInterval(tvClock);
  tvClock = setInterval(() => {
    const c = document.querySelector('#tv .tv-clock');
    if (c) c.textContent = tvClockText();
  }, 10000);
  ssWatch(true);
  try { await invoke('set_fullscreen', { on: true }); } catch { /* windowed is fine */ }
  requestAnimationFrame(tvPoll);
}

async function tvClose() {
  tvPaintKey = '';
  tvOn = false;
  tvGuide = null;
  clearInterval(tvClock);
  ssWatch(false);
  $('#tv').hidden = true;
  try { await invoke('set_fullscreen', { on: false }); } catch { /* ignore */ }
}

function tvPoll(t) {
  if (!tvOn) return;
  const p = readPad();
  if (p && ssPadPress(p)) {
    // The press that takes the screensaver away does nothing else.
    padEdges(tvPad, p, t);
    requestAnimationFrame(tvPoll);
    return;
  }
  if (p) {
    const e = padEdges(tvPad, p, t);
    // "Quem vai jogar?" and the "Onde você parou?" question on top read the controller themselves.
    if (!$('#who').hidden || resumeAsk) {
      requestAnimationFrame(tvPoll);
      return;
    }
    // The bar shows the buttons of the controller in use (✕ ○ on PlayStation).
    if (p.changed) renderTv();
    if (tvGuide === null && tvOverlayPad(e, p, t)) {
      requestAnimationFrame(tvPoll);
      return;
    }
    if (tvGuide !== null) {
      if (e.dy) {
        tvGuide = Math.max(0, Math.min(tvGuideItems().length - 1, tvGuide + e.dy));
        tvSound('move');
        renderTv();
      }
      if (e.ok) tvGuideOk();
      if (e.back || e.menu) tvToggleGuide();
    } else {
      if (e.dx) tvMove(e.dx);
      if (e.lb) tvGoSection(-1);
      if (e.rb) tvGoSection(1);
      if (e.lt) tvFilterStep(-1);
      if (e.rt) tvFilterStep(1);
      if (e.x && TV_PLAYABLE.includes(TV_SECTIONS[tvSection][0])) tvSurpriseOpen();
      if (e.ok) tvOk();
      if (e.y) tvDetails();
      if (e.menu) tvToggleGuide();
      if (e.back) tvBack();
    }
  }
  requestAnimationFrame(tvPoll);
}

document.addEventListener('keydown', (e) => {
  if (!tvOn || !$('#who').hidden || resumeAsk) return;
  if (tvGuide === null && tvOverlayKey(e)) {
    e.preventDefault();
    return;
  }
  const k = e.key.toLowerCase();
  let done = true;
  if (tvGuide !== null) {
    if (k === 'arrowup' || k === 'arrowdown') {
      tvGuide = Math.max(0, Math.min(tvGuideItems().length - 1, tvGuide + (k === 'arrowdown' ? 1 : -1)));
      renderTv();
    } else if (k === 'enter') tvGuideOk();
    else if (k === 'escape' || k === 'g') tvToggleGuide();
    else done = false;
  } else if (k === 'arrowleft' || k === 'arrowright') tvMove(k === 'arrowright' ? 1 : -1);
  else if (k === 'q' || k === 'pageup') tvGoSection(-1);
  else if (k === 'e' || k === 'pagedown') tvGoSection(1);
  else if (k === 'enter') tvOk();
  else if (k === 'i') tvDetails();
  else if (k === 'z') tvFilterStep(-1);
  else if (k === 'c') tvFilterStep(1);
  else if (k === 'r' && TV_PLAYABLE.includes(TV_SECTIONS[tvSection][0])) tvSurpriseOpen();
  else if (k === '/') tvSearchOpen();
  else if (k === 'g') tvToggleGuide();
  else if (k === 'escape') tvBack();
  else done = false;
  if (done) e.preventDefault();
});

$('#btn-tv').addEventListener('click', tvOpen);

// ---- Protetor de tela do Modo TV (ideia 11 da rodada de 16/12/2026, docs/ideias) ----
// After the minutes the profile chose with no press, with no game open and Shelfport in front,
// the art of the games played last (or only the favourites) passes slowly, one at a time, with
// the name, the time played and the "Onde eu parei" note. No logo. The first press, key or click
// only takes it away, and the TV comes back on the game that was showing. Inspired by the
// slideshow screensaver of ES-DE (MIT) and Kodi; nothing of theirs is used.
const SS_SLIDE = 14000;            // each picture, in ms
const SS_DIM_AFTER = 30 * 60000;   // then the picture goes down to 40%, for OLED screens
const SS_MAX = 12;                 // pictures in one round
let ssOn = false;
let ssIdleAt = 0;                  // the last press, key, click or mouse move (performance.now)
let ssList = [];
let ssIdx = 0;
let ssStarted = 0;
let ssSlideTimer = null;
let ssCheck = null;
let ssMoved = 0;                   // how far the mouse went while the screensaver is on

function ssMinutes() {
  const l = profiles && profiles.active && profiles.active.look;
  return (l && Number(l.screensaver)) || 0;
}

const ssUsable = (url) => url && !url.startsWith('data:image/svg');

// The wide art of a game, else its cover (shown as a poster over a blurred copy of itself).
function ssArt(g) {
  const m = metaCache[g.id];
  const wide = [g.background, m && typeof m === 'object' ? m.banner : null].find(ssUsable);
  if (wide) return { url: wide, poster: false };
  return ssUsable(g.cover) ? { url: g.cover, poster: true } : null;
}

function ssPool() {
  const l = (profiles && profiles.active && profiles.active.look) || {};
  const all = tvGames().filter((g) => ssArt(g));
  const favs = all.filter((g) => g.favorite);
  // "Só os favoritos" means only them: with none, there is no screensaver. Otherwise the games
  // played last, or, before anything was played, every game with art.
  const played = all.filter((g) => g.last_played);
  const pool = l.screensaver_favs ? favs : played.length ? played : all;
  return pool
    .sort((a, b) => (b.last_played || 0) - (a.last_played || 0))
    .slice(0, SS_MAX);
}

function ssInfoHtml(g) {
  const line = [
    g.total_seconds ? `${playTime(g.total_seconds)} jogadas` : 'Ainda não jogado',
    g.resume && g.resume.text ? g.resume.text : '',
  ].filter(Boolean);
  return `<h2 class="ss-title">${esc(g.title)}</h2>
    <p class="ss-line">${line.map((x) => `<span>${esc(x)}</span>`).join('')}</p>`;
}

function ssShow() {
  const el = $('#tv-saver');
  const g = ssList[ssIdx];
  if (!el || !g) return;
  const art = ssArt(g);
  const layers = [...el.querySelectorAll('.ss-layer')];
  const front = layers.find((x) => x.classList.contains('on'));
  const next = front === layers[0] ? layers[1] : layers[0];
  const put = () => {
    next.classList.toggle('poster', art.poster);
    next.querySelector('.ss-bg').style.backgroundImage = `url("${art.url.replace(/["\\\n\r]/g, encodeURIComponent)}")`;
    const img = next.querySelector('.ss-poster');
    if (art.poster) img.src = art.url; else img.removeAttribute('src');
    next.classList.remove('on');
    void next.offsetWidth;
    next.classList.add('on');
    if (front) front.classList.remove('on');
    const info = el.querySelector('.ss-info');
    info.innerHTML = ssInfoHtml(g);
    info.classList.remove('swap');
    void info.offsetWidth;
    info.classList.add('swap');
    el.querySelector('.ss-clock').textContent = tvClockText();
  };
  // The picture changes once it is decoded, so it never comes in half-drawn.
  const pic = new Image();
  pic.src = art.url;
  (pic.decode ? pic.decode() : Promise.resolve()).then(put, put);
}

function ssOpen() {
  if (ssOn || !tvOn) return false;
  ssList = ssPool();
  if (!ssList.length) return false;
  ssOn = true;
  ssIdx = 0;
  ssMoved = 0;
  ssStarted = performance.now();
  const layer = '<div class="ss-layer"><div class="ss-bg"></div><img class="ss-poster" alt=""></div>';
  const el = document.createElement('div');
  el.id = 'tv-saver';
  el.className = 'tv-saver';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `${layer}${layer}<div class="ss-shade"></div><div class="ss-info"></div><div class="ss-clock"></div>`;
  el.addEventListener('click', (e) => { e.stopPropagation(); ssClose(); });
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  ssShow();
  clearInterval(ssSlideTimer);
  ssSlideTimer = setInterval(() => {
    ssIdx = (ssIdx + 1) % ssList.length;
    if (ssList.length > 1) ssShow();
  }, SS_SLIDE);
  return true;
}

// `back`: the TV comes back chosen on the game that was showing.
function ssClose(back = true) {
  if (!ssOn) return;
  ssOn = false;
  clearInterval(ssSlideTimer);
  ssIdleAt = performance.now();
  const el = $('#tv-saver');
  if (el) {
    el.classList.remove('in');
    setTimeout(() => el.remove(), motionOn() ? 220 : 0);
  }
  const g = ssList[ssIdx];
  if (back && g && tvOn) ssFocusGame(g);
}

function ssFocusGame(g) {
  const jogos = TV_SECTIONS.findIndex(([k]) => k === 'jogos');
  const find = () => tvItems().findIndex((x) => x.game && x.game.id === g.id);
  if (!TV_PLAYABLE.includes(TV_SECTIONS[tvSection][0])) tvSection = jogos;
  let i = find();
  if (i < 0) {
    tvSection = jogos;
    tvFilter = 0;
    i = find();
  }
  if (i >= 0) tvSel[TV_SECTIONS[tvSection][0]] = i;
  tvGuide = null;
  renderTv();
}

// Any button or stick on the controller: true when the screensaver was on (that press is spent).
function ssPadPress(p) {
  const any = Object.entries(p).some(([k, v]) => k !== 'changed' && v);
  if (any) ssIdleAt = performance.now();
  if (!ssOn || !any) return false;
  ssClose();
  return true;
}

function ssTick() {
  if (!tvOn) return;
  const now = performance.now();
  const playing = games.some((g) => IN_GAME.includes(g.status));
  if (ssOn) {
    if (playing) return ssClose(false);
    const el = $('#tv-saver');
    if (el) {
      el.querySelector('.ss-clock').textContent = tvClockText();
      el.classList.toggle('dim', now - ssStarted >= SS_DIM_AFTER);
    }
    return;
  }
  const mins = ssMinutes();
  // A game open, Shelfport behind another window, a question on screen: the clock starts again.
  if (!mins || playing || document.hidden || !document.hasFocus() || !$('#who').hidden || resumeAsk) {
    ssIdleAt = now;
    return;
  }
  if (now - ssIdleAt >= mins * 60000) ssOpen();
}

function ssWatch(on) {
  clearInterval(ssCheck);
  ssIdleAt = performance.now();
  if (on) ssCheck = setInterval(ssTick, 5000);
  else ssClose(false);
}

// Keys and the mouse: they count as a press, and the one that takes the screensaver away stops there.
window.addEventListener('keydown', (e) => {
  ssIdleAt = performance.now();
  if (!ssOn) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  ssClose();
}, true);
window.addEventListener('pointerdown', () => { ssIdleAt = performance.now(); }, { capture: true, passive: true });
window.addEventListener('wheel', () => {
  ssIdleAt = performance.now();
  if (ssOn) ssClose();
}, { capture: true, passive: true });
window.addEventListener('mousemove', (e) => {
  ssIdleAt = performance.now();
  if (!ssOn) return;
  // A table knock moves the mouse a little: only a real move wakes the TV.
  ssMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
  if (ssMoved > 40) ssClose();
}, { passive: true });

// "Mais" and "Adicionar": one list open at a time; any click closes it.
document.querySelectorAll('.menu > [data-menu]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const list = b.nextElementSibling;
  const opening = list.hidden;
  closeMenus();
  list.hidden = !opening;
  b.setAttribute('aria-expanded', String(opening));
}));
function closeMenus() {
  document.querySelectorAll('.menu-list').forEach((l) => (l.hidden = true));
  document.querySelectorAll('.menu > [data-menu]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
document.addEventListener('click', closeMenus);
$('#btn-tour').addEventListener('click', () => openTour());
$('#btn-emu').addEventListener('click', openEmulators);
$('#btn-discover').addEventListener('click', () => {
  openId = null;
  tab = 'discover';
  render();
});
// The sections on top, as on a console: Biblioteca, Emuladores, Instalar ports, Comunidade and
// Estatísticas. The one you are in stays lit; a game page belongs to Biblioteca.
function navNow() {
  if (openId === '__emu') return 'emu';
  if (openId === '__stats') return 'stats';
  if (openId && openId.startsWith('c:')) return tab === 'discover' ? 'discover' : 'community';
  if (openId && openId.startsWith('__')) return null;
  if (tab === 'discover' && openId && !(games.find((g) => g.id === openId) || {}).in_library) return 'discover';
  if (!openId && (tab === 'discover' || tab === 'community')) return tab;
  return 'library';
}

function markNav() {
  const now = navNow();
  document.querySelectorAll('#nav [data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === now));
}

function goNav(where) {
  if (where === 'emu') return moveTo(openEmulators);
  if (where === 'stats') return moveTo(openStats);
  moveTo(() => {
    openId = null;
    tagFilter = null;
    if (where === 'library') {
      const home = profiles && profiles.active.look && profiles.active.look.home;
      tab = home && home !== 'community' ? tabOf(home) : 'all';
    } else {
      tab = where;
    }
    render();
    window.scrollTo(0, 0);
  });
}

document.querySelectorAll('#nav [data-nav]').forEach((b) => b.addEventListener('click', () => goNav(b.dataset.nav)));

function tickClock() {
  const el = $('#clock');
  if (el) el.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 15000);

$('#lib-back').addEventListener('click', () => {
  tab = tabOf((profiles && profiles.active.look && profiles.active.look.home) || 'all');
  render();
});

// ---- Emuladores: every console, its emulator (installed from the official page, or the
// player's own), what it needs (BIOS, firmware) and its games. Decided with Codex: install only
// official builds, prepare only what Shelfport installed, never download games or BIOS. ----

let emuData = null;        // emu_overview, or null while loading
let emuBusy = false;       // a search or an install answer pending
let emuScanResult = null;  // { added, total, unknown } of the last "Procurar jogos"
let emuLoading = false;

async function loadEmu() {
  if (emuLoading) return;
  emuLoading = true;
  try {
    emuData = await invoke('emu_overview');
  } catch (e) {
    toast(String(e), true);
    emuData = emuData || { root: '', emulators: [], systems: [], folders: [], unknown: [] };
  }
  emuLoading = false;
  loadEmuArt();
  if (openId === '__emu') render();
  else if (openId && games.some((g) => g.id === openId && g.kind === 'emulated')) render();
}

async function openEmulators() {
  openId = '__emu';
  emuShown = null;
  render();
  await loadEmu();
}

const emuById = (id) => emuData && emuData.emulators.find((e) => e.id === id);
const consoleName = (id) => (emuData && (emuData.systems.find((s) => s.id === id) || {}).name) || id;

function emuStatusLine(e) {
  if (!e) return '';
  if (e.installing) {
    const p = progress[`emu-${e.id}`] || { stage: 'download', done: 0, total: 0 };
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    const label = { download: 'Baixando da página oficial', verify: 'Conferindo o download', extract: 'Descompactando' }[p.stage] || 'Instalando';
    return `<p class="emu-line">${label}${p.total ? ` · ${pct}%` : '…'}</p><div class="progress"><div style="width:${pct}%"></div></div>`;
  }
  if (!e.found) return `<p class="emu-line off">${esc(e.name)} não está neste PC.</p>`;
  const how = e.found.managed ? `instalado pelo Shelfport${e.found.version ? ` · versão ${esc(e.found.version)}` : ''}`
    : e.found.how === 'pointed' ? 'o seu, escolhido por você' : 'o seu, encontrado neste PC';
  return `<p class="emu-line on">${esc(e.name)}: ${how}</p>`;
}

function emuButtons(e, s) {
  if (!e || e.installing) return '';
  const b = [];
  if (!e.found) {
    if (e.can_install) b.push(`<button class="primary small" data-emu="install" data-id="${e.id}">Instalar o ${esc(e.name)}</button>`);
    else b.push(`<button class="small" data-emu="page" data-url="${esc(e.id === 'ryujinx' ? 'https://ryujinx.app/download' : e.page)}">Página oficial</button>`);
    b.push(`<button class="ghost small" data-emu="locate" data-id="${e.id}">Já tenho</button>`);
  } else {
    if (e.update) b.push(`<button class="small" data-emu="install" data-id="${e.id}">Atualizar para ${esc(e.latest)}</button>`);
    b.push(`<button class="ghost small" data-emu="run" data-id="${e.id}" title="Abre o emulador sem jogo, para mudar as configurações dele">Abrir o emulador</button>`);
    if (!e.found.managed && e.found.how === 'pointed') b.push(`<button class="ghost small" data-emu="forget" data-id="${e.id}">Esquecer</button>`);
  }
  if (s && s.needs.action === 'install-firmware') b.push('<button class="primary small" data-emu="firmware">Instalar o firmware</button>');
  if (s && s.needs.folder) b.push(`<button class="ghost small" data-emu="open" data-what="bios" data-id="${s.id}">Pasta da BIOS</button>`);
  if (s) b.push(`<button class="ghost small" data-emu="open" data-what="games" data-id="${s.id}">Pasta de jogos</button>`);
  return `<div class="row">${b.join('')}</div>`;
}

// RetroAchievements in PCSX2: the login is made in PCSX2 (the password never passes through
// Shelfport); Shelfport reads its log while you play and shows each unlock over the game.
function pcsx2RaLine(e) {
  if (!e || e.id !== 'pcsx2' || !e.found || !e.ra) return '';
  const r = e.ra;
  const mine = profiles && profiles.active.ra_user;
  if (r.enabled && r.user) {
    const other = mine && mine.toLowerCase() !== r.user.toLowerCase();
    return `<p class="emu-need ok-text">✓ RetroAchievements ligado no PCSX2, conta ${esc(r.user)}. As conquistas aparecem
        por cima do jogo e na página dele.</p>
      ${other ? `<p class="emu-need muted">O perfil ${esc(profiles.active.name)} usa a conta ${esc(mine)} no Shelfport: a lista da página
        do jogo é dessa conta.</p>` : ''}
      ${mine ? '' : '<p class="emu-need muted">Para ver a lista de conquistas na página do jogo, ponha o seu usuário e a chave de API em Gerenciar perfis.</p>'}`;
  }
  return `<p class="emu-need muted">Conquistas do RetroAchievements: ${r.enabled ? 'ligadas, falta entrar com a sua conta'
      : 'desligadas'}. ${e.found.managed && !r.enabled ? 'Clique em Ligar as conquistas e depois' : 'No PCSX2,'} abra
      <b>Configurações > Conquistas</b> e clique em <b>Entrar</b> (login e senha ficam só no PCSX2).</p>
    <div class="row">
      ${e.found.managed && !r.enabled ? '<button class="small" data-emu="ra-enable">Ligar as conquistas</button>' : ''}
      <button class="ghost small" data-emu="run" data-id="pcsx2">Abrir o PCSX2 para entrar</button>
      <button class="ghost small" data-emu="refresh">Já entrei</button>
    </div>`;
}

// What a console asks for. A missing BIOS is something to do, not an error: the "pede ação" tone.
function needsLine(n) {
  if (!n || !n.asks) return '';
  const cls = n.ok ? 'ok-text' : n.blocks ? 'warn-text' : 'muted';
  return `<p class="emu-need ${cls}">${n.ok ? '✓ ' : n.blocks ? '! ' : ''}${esc(n.text)}</p>`;
}

// ---- Sala dos consoles (ideia D da rodada de 16/12/2026; esboço em docs/ideias/2026-12-16/esbocos) ----
// The Visão geral of Emuladores in the language of the Início: the console in focus on a stage
// lit with its emulator's colour and drawing (decisão 102), its name big, a readiness trail of
// three steps (emulador, BIOS, jogos) told in words, and one gold button that is the next step.
// Below, the row of consoles: ready first, then those that ask for something, then the ones to
// install (dashed); the last tile leads to the folders. Inspired by the system carousel of ES-DE
// (MIT) and the column of systems of RetroArch's XMB (GPL, only looked at); nothing of theirs.
let roomSel = null;        // the console in focus (system id)

// What the second step is called for each console, and its folder ("a pasta da BIOS").
const ROOM_NEED = { ps3: 'Firmware', wiiu: 'Chaves', switch: 'Chaves' };
const roomOf = (id) => ({ Firmware: 'do firmware', Chaves: 'das chaves' }[ROOM_NEED[id]] || 'da BIOS');

// 0 ready, 1 asks for something, 2 to install.
function roomRank(s) {
  const e = emuById(s.emulator);
  if (!e || !e.found) return 2;
  return s.needs.blocks ? 1 : 0;
}

function roomOrder(d) {
  return d.systems.map((s, i) => [s, i])
    .sort(([a, i], [b, j]) => (roomRank(a) - roomRank(b)) || (b.games - a.games) || (i - j))
    .map(([s]) => s);
}

// The three steps, each with a word: the colour only confirms it.
function roomSteps(s, e) {
  const emuStep = e && e.installing ? ['wait', 'instalando']
    : e && e.found ? ['done', 'pronto'] : ['todo', 'falta instalar'];
  const need = !s.needs.asks ? ['done', 'não precisa'] : s.needs.ok ? ['done', 'pronto'] : s.needs.blocks ? ['todo', 'falta'] : ['done', 'veja a nota'];
  const gamesStep = s.games ? ['done', `${s.games}`] : ['todo', 'nenhum ainda'];
  return [['Emulador', ...emuStep], [ROOM_NEED[s.id] || 'BIOS', ...need], ['Jogos', ...gamesStep]];
}

// The gold button is the next step; the other ways stay beside it, and the folders in the panel.
function roomActions(s, e) {
  const rest = [];
  let main = '';
  const plural = (n) => (n === 1 ? 'Ver o jogo' : `Ver os ${n} jogos`);
  if (!e) return { main, rest };
  if (!e.found && !e.installing) {
    main = e.can_install
      ? `<button class="primary room-go" data-emu="install" data-id="${e.id}">Instalar o ${esc(emuShort(e))}</button>`
      : `<button class="primary room-go" data-emu="page" data-url="${esc(e.id === 'ryujinx' ? 'https://ryujinx.app/download' : e.page)}">Abrir a página oficial do ${esc(emuShort(e))}</button>`;
    rest.push(`<button class="small" data-emu="locate" data-id="${e.id}">Já tenho o ${esc(emuShort(e))}</button>`);
  } else if (e.found && s.needs.blocks && s.needs.action === 'install-firmware') {
    main = '<button class="primary room-go" data-emu="firmware">Instalar o firmware</button>';
  } else if (e.found && s.needs.blocks && s.needs.folder) {
    main = `<button class="primary room-go" data-emu="open" data-what="bios" data-id="${s.id}">Abrir a pasta ${roomOf(s.id)}</button>`;
  } else if (e.found && !s.games) {
    main = `<button class="primary room-go" data-emu="open" data-what="games" data-id="${s.id}">Abrir a pasta de jogos</button>`;
  } else if (e.found) {
    main = `<button class="primary room-go" data-emu-tab="${e.id}">${plural(s.games)}</button>`;
  }
  if (e.found && !e.installing) {
    if (e.update) rest.push(`<button class="small" data-emu="install" data-id="${e.id}">Atualizar para ${esc(e.latest)}</button>`);
    rest.push(`<button class="small" data-emu="run" data-id="${e.id}" title="Abre o emulador sem jogo, para mudar as configurações dele">Abrir o emulador</button>`);
  }
  if (s.needs.action === 'install-firmware' && e.found && !main.includes('data-emu="firmware"')) rest.push('<button class="small" data-emu="firmware">Instalar o firmware</button>');
  return { main, rest };
}

// What a console asks for, in the open: what blocks it always; a plain note only until it has games
// (afterwards it stays in the panel).
function emuNeedHtml(s) {
  const n = s.needs;
  if (!n.asks || !(n.blocks && !n.ok) && s.games) return '';
  const tone = n.blocks && !n.ok ? 'action' : 'calm';
  return `<p class="room-need" data-tone="${tone}"><svg class="notice-ico" viewBox="0 0 24 24" aria-hidden="true">${NOTICE_ICONS[tone]}</svg><span>${esc(n.text)}</span></p>`;
}

// Folders, notes and the rarer actions, together in one panel that opens over the page.
function emuMoreHtml(e, systems) {
  const sys = systems.map((s) => `
    <section>
      <h4>${esc(s.name)}</h4>
      ${s.choices.length > 1 ? `<label class="inline-field">Emulador
        <select data-emu-choose="${s.id}">${s.choices.map(([id, name]) => `<option value="${id}" ${id === s.emulator ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>` : ''}
      ${emuNeedHtml(s) ? '' : needsLine(s.needs)}
      <div class="row">
        <button class="small" data-emu="open" data-what="games" data-id="${s.id}">Pasta de jogos</button>
        ${s.needs.folder ? `<button class="small" data-emu="open" data-what="bios" data-id="${s.id}">Pasta ${roomOf(s.id)}</button>` : ''}
      </div>
    </section>`).join('');
  const ra = pcsx2RaLine(e);
  const own = e && e.found && !e.installing ? `
    <section>
      <h4>Instalação</h4>
      ${emuStatusLine(e)}
      ${e.full ? '' : '<p class="muted small-text">As configurações ficam no próprio emulador (Abrir o emulador).</p>'}
      ${!e.found.managed && e.found.how === 'pointed' ? `<div class="row"><button class="small" data-emu="forget" data-id="${e.id}">Esquecer</button></div>` : ''}
    </section>` : '';
  return `<details class="emu-more"><summary>Pastas e detalhes<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></svg></summary>
    <div class="emu-more-panel">${sys}${ra ? `<section><h4>Conquistas</h4>${ra}</section>` : ''}${own}</div></details>`;
}

// Closes the panel when it is open; `back` returns the focus to its button.
function emuMoreClose(back = false) {
  const open = document.querySelector('.emu-more[open]');
  if (!open) return false;
  open.open = false;
  if (back) open.querySelector('summary').focus();
  return true;
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.emu-more')) emuMoreClose(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !emuMoreClose(true)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);

function roomStageHtml(s) {
  const e = emuById(s.emulator);
  const played = games.filter((g) => g.kind === 'emulated' && g.in_library && g.system === s.id).reduce((n, g) => n + (g.total_seconds || 0), 0);
  const ra = e && e.id === 'pcsx2' && e.found && e.ra && e.ra.enabled && e.ra.user;
  const by = !e ? '' : e.installing ? `Instalando o ${esc(emuShort(e))}`
    : e.found ? `Emulado pelo ${esc(emuShort(e))}`
    : `Emulado pelo ${esc(emuShort(e))} · ainda não instalado`;
  const meta = [played ? `${playTime(played)} jogadas` : '', ra ? 'conquistas ligadas' : ''].filter(Boolean);
  const { main, rest } = roomActions(s, e);
  return `
    ${emuArt(s.emulator, 'room-art', true)}
    <div class="room-text">
      <h2 class="room-title">${esc(s.name)}</h2>
      <p class="room-meta"><span class="emu-accent">${by}</span>${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</p>
      <ol class="room-trail" aria-label="O que falta para jogar">${roomSteps(s, e).map(([label, state, word]) =>
        `<li class="${state}"><span class="room-dot" aria-hidden="true"></span><b>${esc(label)}</b><span class="room-word">${esc(word)}</span></li>`).join('')}</ol>
      ${e && e.installing ? emuStatusLine(e) : ''}
      ${emuNeedHtml(s)}
      <div class="room-actions">${main}${rest.join('')}${emuMoreHtml(e, [s])}</div>
    </div>`;
}

function roomTileHtml(s) {
  const e = emuById(s.emulator);
  const rank = roomRank(s);
  const word = e && e.installing ? 'Instalando…' : rank === 2 ? 'Instalar'
    : rank === 1 ? (ROOM_NEED[s.id] === 'Firmware' ? 'Falta o firmware' : ROOM_NEED[s.id] === 'Chaves' ? 'Faltam as chaves' : 'Falta a BIOS')
    : `${s.games} jogo${s.games === 1 ? '' : 's'}`;
  const on = s.id === roomSel;
  return `
    <button class="room-tile r${rank}${on ? ' on' : ''}" role="option" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-room="${s.id}" style="${emuVars(s.emulator)}"
      aria-label="${esc(s.name)}, ${esc(word)}">
      ${emuArt(s.emulator, 'room-tile-art')}
      <span class="room-tile-name">${esc(s.name)}</span>
      <span class="room-tile-state"><span class="room-dot" aria-hidden="true"></span>${esc(word)}</span>
    </button>`;
}

function roomGlowHtml(s, on) {
  return `<div class="room-glow${on ? ' on' : ''}" data-scene="${s.emulator}" aria-hidden="true">${emuBackdrop(s.emulator)}</div>`;
}

// Another console in focus: only the stage, the glow and the marks change, so the row keeps the focus.
function roomSelect(id) {
  const d = emuData;
  const s = d && d.systems.find((x) => x.id === id);
  const page = document.querySelector('#detail .emu-page.room');
  if (!s || !page || id === roomSel) return;
  roomSel = id;
  page.querySelectorAll('.room-tile[data-room]').forEach((t) => {
    const on = t.dataset.room === id;
    t.classList.toggle('on', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;   // one stop for Tab in the row; the arrows walk it
  });
  const stage = page.querySelector('.room-stage');
  stage.setAttribute('style', emuVars(s.emulator));
  stage.innerHTML = roomStageHtml(s);
  stage.classList.remove('swap');
  void stage.offsetWidth;
  stage.classList.add('swap');
  bindRoomStage(stage);
  // The new scene fades in over the old one, which then goes.
  const glows = page.querySelectorAll('.room-glow');
  glows.forEach((g, i) => { if (i < glows.length - 1) g.remove(); });
  const old = glows[glows.length - 1];
  if (!old || old.dataset.scene === s.emulator) return;
  old.insertAdjacentHTML('afterend', roomGlowHtml(s, false));
  const fresh = old.nextElementSibling;
  void fresh.offsetWidth;
  fresh.classList.add('on');
  setTimeout(() => old.remove(), motionOn() ? 480 : 0);
}

function bindRoomStage(root) {
  root.querySelectorAll('[data-emu]').forEach((el) => el.addEventListener('click', () => emuAct(el.dataset.emu, el)));
  root.querySelectorAll('[data-emu-tab]').forEach((el) => el.addEventListener('click', () => emuGo(el.dataset.emuTab)));
  root.querySelectorAll('[data-emu-choose]').forEach((el) => el.addEventListener('change', async () => {
    await call('emu_choose', { system: el.dataset.emuChoose, emulator: el.value });
    await loadEmu();
  }));
}

function bindRoom(page) {
  const row = page.querySelector('.room-row');
  if (!row) return;
  const tiles = () => [...row.querySelectorAll('.room-tile')];
  const toFolders = () => {
    const box = $('#emu-folders');
    if (!box) return;
    box.scrollIntoView({ block: 'start', behavior: motionOn() ? 'smooth' : 'auto' });
    const first = box.querySelector('button');
    if (first) setTimeout(() => first.focus({ preventScroll: true }), motionOn() ? 350 : 0);
  };
  tiles().forEach((t) => {
    let was = false;
    t.addEventListener('pointerdown', () => { was = t.classList.contains('on'); });
    t.addEventListener('focus', () => { if (t.dataset.room) roomSelect(t.dataset.room); });
    t.addEventListener('click', (e) => {
      if (!t.dataset.room) return toFolders();
      // The focus already chose the console: Enter or A (no pointer), or a second click, goes on
      // to its gold button. Nothing is installed or opened without that button.
      const next = e.detail === 0 || was;
      was = false;
      roomSelect(t.dataset.room);
      const go = next && page.querySelector('.room-go');
      if (go) go.focus();
    });
  });
  row.addEventListener('keydown', (e) => {
    const list = tiles();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    let to = null;
    if (e.key === 'ArrowRight') to = list[Math.min(list.length - 1, i + 1)];
    else if (e.key === 'ArrowLeft') to = list[Math.max(0, i - 1)];
    else if (e.key === 'Home') to = list[0];
    else if (e.key === 'End') to = list[list.length - 1];
    else if (e.key === 'ArrowUp') to = page.querySelector('.room-go') || page.querySelector('.room-actions button');
    if (to && to.dataset.room) roomSelect(to.dataset.room);   // the row's one Tab stop moves along
    if (to) { to.focus(); to.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' }); e.preventDefault(); }
  });
  // A mouse wheel moves the row sideways.
  row.addEventListener('wheel', (ev) => {
    if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX) || row.scrollWidth <= row.clientWidth) return;
    row.scrollBy({ left: ev.deltaY, behavior: 'instant' });
    ev.preventDefault();
  }, { passive: false });
  page.querySelector('.room-stage').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || e.target.tagName === 'SELECT') return;
    const on = row.querySelector('.room-tile.on');
    if (on) { on.focus(); e.preventDefault(); }
  });
}

// How to find a stage control again after a redraw.
function roomStageKey(el) {
  if (el.classList.contains('room-go')) return '.room-go';
  const attrs = ['data-emu', 'data-what', 'data-id', 'data-emu-tab', 'data-emu-choose'].filter((k) => el.hasAttribute(k));
  if (el.tagName === 'SUMMARY') return 'summary';
  if (!attrs.length) return '.room-go';
  return el.tagName.toLowerCase() + attrs.map((k) => `[${k}="${CSS.escape(el.getAttribute(k))}"]`).join('');
}

// The console in focus: the one chosen, or the first of the row.
function roomCurrent(d) {
  const order = roomOrder(d);
  if (!order.some((x) => x.id === roomSel)) roomSel = (order[0] || {}).id || null;
  return d.systems.find((x) => x.id === roomSel);
}

function roomHtml(d) {
  const order = roomOrder(d);
  const s = roomCurrent(d);
  if (!s) return '';
  return `
    <section class="room-stage" style="${emuVars(s.emulator)}" aria-label="Console escolhido">${roomStageHtml(s)}</section>
    <div class="room-row" role="listbox" aria-label="Consoles" aria-orientation="horizontal">
      ${order.map(roomTileHtml).join('')}
      <button class="room-tile room-folders" role="option" aria-selected="false" tabindex="-1">
        <svg class="room-tile-art line" viewBox="0 0 120 120" aria-hidden="true"><path d="M18 34h30l8 10h46v48H18z"/><path d="M18 52h84"/></svg>
        <span class="room-tile-name">Pastas e ajustes</span>
      </button>
    </div>`;
}

function unknownBox(d) {
  if (!d.unknown.length) return '';
  const opts = (u) => u.options.map((o) => `<option value="${o}" ${o === u.guess ? 'selected' : ''}>${esc(consoleName(o))}</option>`).join('');
  return `
    <div class="box warn">
      <h3>${d.unknown.length} arquivo${d.unknown.length === 1 ? '' : 's'} sem console certo</h3>
      <p>O Shelfport não teve certeza de qual console ${d.unknown.length === 1 ? 'é este jogo' : 'são estes jogos'}. Escolha e confirme; nada é movido.</p>
      <ul class="emu-unknown">${d.unknown.slice(0, 60).map((u, i) => `
        <li><span class="path" title="${esc(u.path)}">${esc(u.path.split(/[\\/]/).pop())}</span>
          <select data-unknown="${i}">${opts(u)}</select>
          <button class="small" data-emu="assign" data-i="${i}">Confirmar</button></li>`).join('')}</ul>
      <div class="row"><button data-emu="assign-all">Confirmar todos como estão</button></div>
    </div>`;
}

// ---- Each emulator's look: the colours of its own icon and a scene of ours that recalls it ----
// The icon itself is read from the emulator's .exe on this PC (emu_art) and never ships with
// Shelfport. Where there is none (not installed, or no icon), a small drawing of ours stands in.

// color: the accent, light enough to read on the scene (AA); base and deep: the scene's ground;
// layout: how its games are shown (grade, fileira, vitrine, duas áreas, trilho); focus: how the
// box in focus moves; density: the grid's size.
const EMU_LOOK = {
  duckstation: { color: '#ffb52e', base: '#341503', deep: '#160901', layout: 'grid', density: 'compact', focus: 'lift' },
  pcsx2: { color: '#a3beff', base: '#0d1d47', deep: '#060c1f', layout: 'rail', density: 'compact', focus: 'rise' },
  rpcs3: { color: '#b9acff', base: '#241b5e', deep: '#0f0a2b', layout: 'feature', focus: 'edge' },
  shadps4: { color: '#4fbcff', base: '#0b1356', deep: '#05082b', layout: 'rail', density: 'compact', focus: 'lift' },
  ppsspp: { color: '#a5d5e0', base: '#12343f', deep: '#07191f', layout: 'grid', density: 'compact', focus: 'edge' },
  dolphin: { color: '#4cc6ff', base: '#042b5c', deep: '#021329', layout: 'grid', density: 'wide', focus: 'tilt' },
  cemu: { color: '#4fcaff', base: '#05405e', deep: '#031c2b', layout: 'feature', focus: 'lift' },
  ryujinx: { color: '#ff8076', base: '#2a0f1c', deep: '#12070f', layout: 'rail', density: 'compact', focus: 'lift' },
  xemu: { color: '#8fe392', base: '#0c2a12', deep: '#051207', layout: 'grid', density: 'wide', focus: 'edge' },
  xenia: { color: '#f2c94c', base: '#222224', deep: '#0f0f10', layout: 'rail', focus: 'edge' },
  rmg: { color: '#45d6ec', base: '#053440', deep: '#03171d', layout: 'grid', focus: 'rise' },
  ares: { color: '#f0e060', base: '#121838', deep: '#070a18', layout: 'grid', density: 'compact', focus: 'edge' },
  mgba: { color: '#c1a5ff', base: '#25124f', deep: '#100723', layout: 'grid', density: 'compact', focus: 'lift' },
  melonds: { color: '#ff9db6', base: '#123016', deep: '#081509', layout: 'dual', focus: 'lift' },
  azahar: { color: '#e3ec7c', base: '#16332a', deep: '#081611', layout: 'feature', focus: 'lift' },
  flycast: { color: '#c79cff', base: '#24093f', deep: '#0f031d', layout: 'rail', density: 'compact', focus: 'rise' },
};
const emuLook = (id) => EMU_LOOK[id] || { color: '#d9b45a', base: '#1d1a14', deep: '#0d0c0a', layout: 'grid', focus: 'lift' };

// The CSS colours of an emulator: its accent and the ground of its scene.
function emuVars(id) {
  const l = emuLook(id);
  return `--emu:${l.color};--emu-base:${l.base};--emu-deep:${l.deep}`;
}

// The icons read from the installed emulators: { id: { full, small } }. The small one (96 px) is
// for the column and the tiles, so a list does not carry sixteen 1024 px pictures.
let emuArts = {};
let emuArtKey = null;      // the installed set those icons belong to
async function loadEmuArt() {
  const key = emuData ? emuData.emulators.filter((e) => e.found).map((e) => `${e.id}@${e.found.version || ''}`).join(',') : '';
  if (key === emuArtKey) return;
  emuArtKey = key;
  const next = {};
  try {
    const raw = await invoke('emu_art') || {};
    await Promise.all(Object.entries(raw).map(async ([id, full]) => {
      const img = new Image();
      const read = await new Promise((r) => { img.onload = () => r(true); img.onerror = () => r(false); img.src = full; });
      if (!read) return;   // an unreadable icon: our drawing stays
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      const k = 96 / Math.max(img.naturalWidth, img.naturalHeight);
      const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
      x.drawImage(img, (96 - w) / 2, (96 - h) / 2, w, h);
      next[id] = { full, small: c.toDataURL('image/png') };
    }));
  } catch {
    if (emuArtKey === key) emuArtKey = null;   // our drawings stay; the next visit asks again
    return;
  }
  if (emuArtKey !== key) return;   // an install finished meanwhile; its own reading wins
  emuArts = next;
  document.querySelectorAll('.emu-art[data-art]').forEach((el) => {
    const t = document.createElement('template');
    t.innerHTML = emuArt(el.dataset.art, el.dataset.cls, el.dataset.size === 'full');
    el.replaceWith(t.content);
  });
}

// An emulator's art: its own icon when it is on this PC, else our drawing.
function emuArt(id, cls, full = false) {
  const a = emuArts[id];
  const tag = `class="emu-art ${cls}" data-art="${id}" data-cls="${cls}" data-size="${full ? 'full' : 'small'}"`;
  return a ? `<img ${tag} src="${full ? a.full : a.small}" alt="" draggable="false">`
    : `<svg ${tag} viewBox="0 0 120 120" aria-hidden="true">${EMU_MOTIFS[id] || EMU_MOTIFS.none}</svg>`;
}

// ---- Drawing helpers ----
const artPts = (list) => list.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L');
const artPoly = (fill, ...list) => `<path d="M${artPts(list)}Z" fill="${fill}"/>`;
// A repeatable "random" number from 0 to 1 for a cell of a drawing.
const artDice = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// Blocks seen from above at 30°. rows: one character per cell, its height ('.' is none);
// paint(x, y, h) gives the colours of the top, the left and the right faces.
function isoBlocks(rows, cell, ox, oy, lift, paint) {
  const P = (x, y, z) => [ox + (x - y) * cell * 0.866, oy + (x + y) * cell * 0.5 - z];
  const at = (x, y) => Number((rows[y] || '')[x]) || 0;
  const cells = [];
  rows.forEach((r, y) => [...r].forEach((_, x) => { if (at(x, y)) cells.push([x, y]); }));
  cells.sort(([a, b], [c, d]) => (a + b) - (c + d));
  const face = (c, ...l) => `<path d="M${artPts(l)}Z" fill="${c}" stroke="${c}"/>`;
  return `<g stroke-width=".8" stroke-linejoin="round">${cells.map(([x, y]) => {
    const h = at(x, y);
    const [top, left, right] = paint(x, y, h);
    const z = h * lift;
    const l = at(x, y + 1);
    const r = at(x + 1, y);
    return (l < h ? face(left, P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, l * lift), P(x, y + 1, l * lift)) : '')
      + (r < h ? face(right, P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, r * lift), P(x + 1, y, r * lift)) : '')
      + face(top, P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z));
  }).join('')}</g>`;
}

// A cube seen at 30°: its middle corner and its edge.
function isoCube(cx, cy, s, [top, left, right]) {
  const w = s * 0.866;
  return artPoly(top, [cx, cy - s], [cx + w, cy - s / 2], [cx, cy], [cx - w, cy - s / 2])
    + artPoly(left, [cx - w, cy - s / 2], [cx, cy], [cx, cy + s], [cx - w, cy + s / 2])
    + artPoly(right, [cx + w, cy - s / 2], [cx, cy], [cx, cy + s], [cx + w, cy + s / 2]);
}

// A spiral, from the middle out: gap between turns, number of turns.
function artSpiral(cx, cy, gap, turns) {
  const list = [];
  for (let a = 0.6; a <= turns * Math.PI * 2; a += 0.16) {
    const r = (gap * a) / (Math.PI * 2);
    list.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return `M${artPts(list)}`;
}

const artAround = (n, draw) => Array.from({ length: n }, (_, i) => draw((360 / n) * i)).join('');
const artGrad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const artGlow = (id, c, a, cx, cy, r) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const artFull = (fill) => `<rect width="1600" height="900" fill="${fill}"/>`;

// ---- The scenes: a full-window drawing per emulator, 1600 x 900, still ----
// Each is built from the shapes, the depth and the colours of that emulator's icon, with its
// centre near (1340, 290), behind the art on the right of the header. The left and the bottom
// are darkened in the style sheet, for the text and the games.
const EMU_SCENES = {
  // raised walls of a blue labyrinth
  pcsx2: () => artFull('#10286a') + isoBlocks([
    '111.1111.11111', '..1.1..1.1...1', '1.1.1.11.1.1.1', '1.111.1..1.1.1', '1.....1.11.111', '11111.1.......',
    '....1.111.1111', '111.1...1.1..1', '1.1.111.111..1', '1.1...1.....11', '1.111.11111.1.', '1...1.....1.1.', '111.1111.11.11', '..1....1....1.',
  ], 60, 1330, -150, 24, (x, y) => [['#3f6fd0', '#4a7be0', '#5688ec', '#3763c2'][Math.floor(artDice(x >> 1, y >> 1) * 4)], '#12255f', '#1b3787']),
  // low-poly facets, orange to yellow
  duckstation: () => {
    const [w, s] = [147, 170];
    const tones = ['#8a3500', '#a94300', '#c65300', '#dd6500', '#ee7a00', '#f79400'];
    let out = artFull('#5a2200');
    for (let c = 2; c < 12; c++) {
      for (let r = -1; r < 6; r++) {
        const L = (n) => [c * w, n * s + (c % 2 ? s / 2 : 0)];
        const R = (n) => [(c + 1) * w, n * s + (c % 2 ? 0 : s / 2)];
        const tone = (k) => tones[Math.min(5, Math.max(0, Math.floor(artDice(c, r, k) * 4.2 + (c - 5) * 0.3 - r * 0.25)))];
        const [a, b] = c % 2 ? [[L(r), L(r + 1), R(r + 1)], [R(r), R(r + 1), L(r)]] : [[L(r), L(r + 1), R(r)], [R(r), R(r + 1), L(r + 1)]];
        out += artPoly(tone(1), ...a) + artPoly(tone(2), ...b);
      }
    }
    return out;
  },
  // wide rounded bars, one above the other, off the right edge
  rpcs3: () => `<defs>${artGrad('sc-rpcs3', [[0, '#6b57cc'], [1, '#2f1b93']])}${artGrad('sc-rpcs3b', [[0, '#9d8cf2'], [0.5, '#7f6be0'], [1, '#6a55c8']])}</defs>${artFull('url(#sc-rpcs3)')}`
    + [[700, -70], [980, 112], [560, 294], [880, 476], [440, 658]].map(([x, y]) => `<rect x="${x + 10}" y="${y + 22}" width="1500" height="140" rx="70" fill="#170b55" opacity=".6"/><rect x="${x}" y="${y}" width="1500" height="140" rx="70" fill="url(#sc-rpcs3b)"/><path d="M${x + 70} ${y + 5}H1600" stroke="#d5ccff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`).join(''),
  // deep navy panes with a bright blue edge, and the light between them
  shadps4: () => `<defs>${artGrad('sc-shad', [[0, '#2340d8'], [0.6, '#121c86'], [1, '#0a0f52']])}${artGrad('sc-shadp', [[0, '#2f55f0'], [1, '#0c1266']], 'x1="0" y1="0" x2="1" y2="1"')}</defs>`
    + artFull('url(#sc-shad)') + artPoly('#18a0ff26', [900, 0], [1180, 0], [660, 900], [380, 900]) + artPoly('#18a0ff1c', [1260, 0], [1330, 0], [810, 900], [740, 900])
    + [[1180, -120, 620, 0.5], [1010, 40, 560, 0.75], [1280, 250, 470, 1]].map(([x, y, w, o]) =>
      `<g transform="rotate(-14 ${x + w / 2} ${y + w / 2})" opacity="${o}"><rect x="${x + 26}" y="${y + 34}" width="${w}" height="${w}" rx="96" fill="#040729" opacity=".55"/><rect x="${x}" y="${y}" width="${w}" height="${w}" rx="96" fill="url(#sc-shadp)" stroke="#18a0ff" stroke-width="12"/></g>`).join(''),
  // four huge bevelled keys pointing at the middle
  ppsspp: () => `<defs>${artGrad('sc-ppk', [[0, '#5b9db0'], [1, '#2d6475']])}${artGlow('sc-ppg', '#8fc3d0', 0.4, 1340, 290, 620)}</defs>${artFull('#173f4c')}${artFull('url(#sc-ppg)')}`
    + `<g transform="translate(1340 290) rotate(-13)">${artAround(4, (a) => `<g transform="rotate(${a})"><path d="M-176-640H176V-292L0-118-176-292Z" fill="#0c2a34" transform="translate(10 14)"/><path d="M-176-640H176V-292L0-118-176-292Z" fill="#397486"/><path d="M-140-640H140V-308L0-168-140-308Z" fill="url(#sc-ppk)"/></g>`)}</g>`,
  // the sea under a low sun, and the arc of a leap
  dolphin: () => {
    const wave = (y, a, len, fill, edge) => {
      let d = `M-100 ${y}`;
      for (let x = -100; x < 1700; x += len) d += `q${len / 4} ${-a} ${len / 2} 0t${len / 2} 0`;
      return `<path d="${d}V900H-100Z" fill="${fill}"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="5" opacity=".75"/>`;
    };
    return `<defs>${artGrad('sc-dol', [[0, '#0a4fb4'], [0.5, '#0f86dc'], [1, '#053a86']])}${artGlow('sc-dols', '#b6ecff', 0.75, 1340, 430, 560)}</defs>${artFull('url(#sc-dol)')}${artFull('url(#sc-dols)')}`
      + [-34, -14, 6, 26, 46].map((a) => `<path d="M1340 430L1290-400H1390Z" fill="#d5f4ff" opacity=".09" transform="rotate(${a} 1340 430)"/>`).join('')
      + wave(420, 30, 420, '#0f7fdc', '#7fd8ff')
      + '<path d="M838 520C930 90 1330-70 1650 270 1340 30 1010 130 912 520Z" fill="#dff7ff" opacity=".38"/><path d="M880 520C985 150 1330 10 1650 290" fill="none" stroke="#f2fcff" stroke-width="5" stroke-linecap="round" opacity=".7"/>'
      + wave(500, 40, 520, '#0a5fc4', '#4cc6ff')
      + [[800, 470, 16], [836, 428, 10], [950, 452, 13], [764, 440, 8], [970, 410, 7], [806, 392, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e2f8ff" opacity=".7"/>`).join('')
      + wave(600, 46, 610, '#07449a', '#2596e6') + wave(730, 40, 540, '#042c66', '#0f62b4');
  },
  // soft glossy squares and a wide open ring
  cemu: () => `<defs>${artGrad('sc-cem', [[0, '#0d9ad4'], [1, '#045f8a']])}${artGrad('sc-cemp', [[0, '#35c4fb'], [1, '#0580b4']])}</defs>${artFull('#06567c')}`
    + '<rect x="700" y="420" width="430" height="430" rx="96" fill="#03364e" opacity=".5"/><rect x="684" y="396" width="430" height="430" rx="96" fill="#0877a8"/>'
    + '<rect x="986" y="-34" width="760" height="760" rx="170" fill="#032f45" opacity=".55"/><rect x="960" y="-70" width="760" height="760" rx="170" fill="url(#sc-cem)"/><path d="M974 130V100A156 156 0 0 1 1130-56H1600" fill="none" stroke="#9be6ff" stroke-width="6" opacity=".5"/>'
    + '<path d="M1545 95A272 272 0 1 0 1545 500" fill="none" stroke="#e9f8ff" stroke-width="92" opacity=".2"/>'
    + '<rect x="1250" y="650" width="300" height="300" rx="70" fill="url(#sc-cemp)" opacity=".7"/>',
  // two folded ribbons, red and blue
  ryujinx: () => `<defs>${artGrad('sc-ryr', [[0, '#ff5a4e'], [1, '#a81f2c']])}${artGrad('sc-ryb', [[0, '#2f8bff'], [1, '#123f9e']])}</defs>${artFull('#2b1430')}`
    + artPoly('url(#sc-ryr)', [900, -20], [1230, -20], [870, 520], [870, 920], [560, 920], [560, 470])
    + artPoly('#7c1522', [560, 470], [870, 520], [870, 640], [560, 590])
    + artPoly('url(#sc-ryb)', [1300, -20], [1640, -20], [1640, 200], [1260, 640], [1260, 920], [930, 920], [930, 560])
    + artPoly('#0c2c73', [930, 560], [1260, 640], [1260, 760], [930, 680]) + artPoly('#2f8bff66', [1440, 920], [1640, 660], [1640, 920]),
  // green rings around one lit disc
  xemu: () => `<defs>${artGlow('sc-xem', '#3f9a48', 0.8, 1340, 290, 760)}</defs>${artFull('#0c2a12')}${artFull('url(#sc-xem)')}`
    + [[700, 3, 0.22], [590, 20, 0.16], [478, 6, 0.5], [372, 46, 0.2], [286, 8, 0.75]].map(([r, w, o]) => `<circle cx="1340" cy="290" r="${r}" fill="none" stroke="#86e08a" stroke-width="${w}" opacity="${o}"/>`).join('')
    + '<circle cx="1340" cy="290" r="270" fill="#0f3014"/><circle cx="760" cy="640" r="120" fill="none" stroke="#86e08a" stroke-width="10" opacity=".28"/><circle cx="760" cy="640" r="92" fill="#0f3014" opacity=".7"/>',
  // one grey chip on its board, the traces in gold
  xenia: () => {
    const [cx, cy] = [1340, 300];
    const P = (x, y, z = 0) => [cx + (x - y) * 0.866, cy + (x + y) * 0.5 - z];
    const line = (c, w, ...l) => `<path d="M${artPts(l.map((p) => P(...p)))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const pad = (x, y) => { const [a, b] = P(x, y); return `<ellipse cx="${a}" cy="${b}" rx="15" ry="9" fill="#222224" stroke="#f2c94c" stroke-width="5"/>`; };
    const slab = (r, z0, z1, [top, left, right]) => artPoly(left, P(-r, r, z1), P(r, r, z1), P(r, r, z0), P(-r, r, z0))
      + artPoly(right, P(r, -r, z1), P(r, r, z1), P(r, r, z0), P(r, -r, z0)) + artPoly(top, P(-r, -r, z1), P(r, -r, z1), P(r, r, z1), P(-r, r, z1));
    const runs = [-210, -126, -42, 42, 126, 210];
    let out = `<defs>${artGlow('sc-xen', '#6a6a70', 0.7, cx, cy, 820)}</defs>${artFull('#2a2a2d')}${artFull('url(#sc-xen)')}`;
    runs.forEach((v, i) => {
      const far = 420 + (i % 3) * 130;
      const turn = v * 2.1;
      out += line('#b8963a', 7, [v, 250], [v, 330], [turn, 330 + Math.abs(turn - v)], [turn, far + 330]) + pad(turn, far + 330)
        + line('#b8963a', 7, [-250, v], [-330, v], [-330 - Math.abs(turn - v), turn], [-far - 330, turn]) + pad(-far - 330, turn)
        + line('#8f762f', 7, [250, v], [330, v], [330 + Math.abs(turn - v), turn], [far + 330, turn]);
    });
    runs.forEach((v) => { out += line('#8d8d94', 26, [v, 250], [v, 300]) + line('#6c6c73', 26, [250, v], [300, v]); });
    return out + slab(262, 0, 58, ['#58585e', '#2f2f33', '#404045']) + slab(206, 58, 70, ['#67676e', '#3a3a3f', '#4b4b51']);
  },
  // cyan pillars with silver tops, and one green
  rmg: () => artFull('#0a5364') + isoBlocks([
    '2431524132514', '5213425314253', '1425131125432', '3152411413121', '4213111114213', '1521411112431', '3142111132152', '2413251341321', '5134132412513', '1251423153142', '3412151421321', '1231312412111',
  ], 74, 1310, -110, 44, (x, y, h) => (x === 4 && y === 8 ? ['#8fdc46', '#357a12', '#58a824'] : [['#7c8f97', '#93a6ad', '#a9bac0'][Math.floor(artDice(x, y) * 3)], '#005f74', h > 3 ? '#00a5c0' : '#008aa3'])),
  // a night with clouds lit by the moon
  ares: () => `<defs>${artGrad('sc-are', [[0, '#0b1030'], [0.55, '#1f2a63'], [1, '#3c3f74']])}${artGlow('sc-aren', '#f0e060', 0.42, 1340, 290, 330)}</defs>${artFull('url(#sc-are)')}`
    + Array.from({ length: 90 }, (_, i) => `<circle cx="${Math.round(artDice(i, 1) * 1600)}" cy="${Math.round(artDice(i, 2) * 620)}" r="${(0.8 + artDice(i, 3) ** 3 * 3.2).toFixed(1)}" fill="${i % 4 ? '#dfe6ff' : '#f7efa6'}" opacity="${(0.35 + artDice(i, 4) * 0.6).toFixed(2)}"/>`).join('')
    + [[560, 0.07], [420, 0.09], [290, 0.12]].map(([r, o]) => `<circle cx="1340" cy="290" r="${r}" fill="#8fa2ff" opacity="${o}"/>`).join('') + artFull('url(#sc-aren)')
    + [[1330, 400, '#3a4588', '#f0e08a'], [960, 450, '#2b346f', '#cfc27c'], [1180, 560, '#1f2858', '#9d9668']].map(([x, y, c, e]) => {
      const top = `M${x - 330} ${y + 90}c10-50 70-62 110-40 20-70 130-84 170-20 50-40 130-20 140 34 60-20 130 0 150 26`;
      return `<path d="${top}H1700V900H-100V${y + 90}Z" fill="${c}"/><path d="${top}" fill="none" stroke="${e}" stroke-width="5" stroke-linecap="round"/>`;
    }).join(''),
  // a landscape in big pixels, purple on purple
  mgba: () => {
    const u = 40;
    const band = (base, amp, f, seed, c, top) => {
      let d = '';
      let t = '';
      for (let x = 0; x < 40; x++) {
        const y = Math.round(base + Math.sin(x * f + seed) * amp + Math.sin(x * f * 2.3 + seed) * amp * 0.4);
        d += `M${x * u} ${y * u}h${u + 1}V900h${-u - 1}z`;
        t += `M${x * u} ${y * u}h${u + 1}v12h${-u - 1}z`;
      }
      return `<path d="${d}" fill="${c}"/><path d="${t}" fill="${top}"/>`;
    };
    const disc = [[-2, 5], [-4, 9], [-5, 11], [-5, 11], [-5, 11], [-5, 11], [-5, 11], [-4, 9], [-2, 5]];
    const cloud = (x, y, o) => `<path d="M${x + 80} ${y}h160v40h80v40h80v40h-400v-40h80z" fill="#b79cff" opacity="${o}"/>`;
    return ['#2d1566', '#3a1c82', '#4a269c', '#5b2fb5', '#6f41c9'].map((c, i) => `<rect y="${i * 120}" width="1600" height="900" fill="${c}"/>`).join('')
      + `<path d="${disc.map(([x, w], i) => `M${1340 + x * u - 20} ${120 + i * u}h${w * u}v${u + 1}h${-w * u}z`).join('')}" fill="#cbb4ff" opacity=".38"/>`
      + cloud(760, 120, 0.22) + cloud(1300, 440, 0.26) + cloud(560, 360, 0.16)
      + band(13, 2.4, 0.32, 1, '#45228f', '#7d52d8') + band(16, 1.8, 0.42, 3, '#331670', '#5b2fb5') + band(19, 1.3, 0.6, 5, '#220d4e', '#3d1d80');
  },
  // a slice of melon, pink inside and green outside
  melonds: () => {
    const half = (r, c) => `<path d="M${-r} 0A${r} ${r} 0 0 0 ${r} 0Z" fill="${c}"/>`;
    const seeds = [[-300, 90], [-170, 120], [-40, 100], [90, 130], [220, 100], [330, 80], [-230, 230], [-90, 240], [50, 250], [180, 230], [-140, 350], [0, 370], [120, 350]];
    const slice = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><g transform="translate(14 26)" opacity=".4">${half(560, '#04100a')}</g>${half(560, '#2c8a3c')}${half(528, '#57b95c')}${half(498, '#e4f2c4')}${half(474, '#e0507a')}<path d="M-474 0A474 474 0 0 0-180 438C-320 320-380 170-384 0Z" fill="#f27a9a" opacity=".55"/>${seeds.map(([p, q]) => `<ellipse cx="${p}" cy="${q}" rx="13" ry="24" fill="#4a1022" transform="rotate(${Math.round(-p / 12)} ${p} ${q})"/>`).join('')}</g>`;
    return `<defs>${artGlow('sc-mel', '#57b95c', 0.5, 1340, 290, 800)}</defs>${artFull('#17441f')}${artFull('url(#sc-mel)')}${slice(1300, 60, 1.08, -16)}${slice(640, 560, 0.42, 22)}`;
  },
  // petals as big as the window
  azahar: () => `<defs>${artGrad('sc-aza', [[0, '#fffbe8', 0.62], [1, '#cfd8a4', 0.3]])}${artGlow('sc-azag', '#dcea55', 0.75, 1340, 290, 330)}${artGlow('sc-azal', '#4f8f5e', 0.7, 1340, 290, 900)}</defs>${artFull('#16332a')}${artFull('url(#sc-azal)')}`
    + [[520, 660, 0.34, 20], [880, 90, 0.2, 50]].map(([x, y, s, a]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity=".55">${artAround(6, (r) => `<path transform="rotate(${r})" d="M0-50C-170-170-190-420-24-640 96-560 190-330 0-50Z" fill="url(#sc-aza)"/>`)}<circle r="70" fill="#dcea55"/></g>`).join('')
    + `<g transform="translate(1340 290) rotate(12)">${artAround(6, (a) => `<g transform="rotate(${a})"><path d="M0-70C-190-190-210-460-26-700 108-620 214-360 0-70Z" fill="#081611" opacity=".35" transform="translate(12 16)"/><path d="M0-70C-190-190-210-460-26-700 108-620 214-360 0-70Z" fill="url(#sc-aza)"/><path d="M0-120C-20-300-30-430-22-600M14-150C40-290 56-380 50-470M-22-160C-70-280-84-370-80-450" fill="none" stroke="#1d3d2d" stroke-width="5" stroke-linecap="round" opacity=".5"/></g>`)}</g>${artFull('url(#sc-azag)')}`,
  // one wide spiral
  flycast: () => {
    const d = artSpiral(1340, 290, 150, 6.2);
    return `<defs>${artGlow('sc-fly', '#9a55ff', 0.7, 1340, 290, 900)}${artGrad('sc-flys', [[0, '#a45dff'], [1, '#5f22c4']])}</defs>${artFull('#2b0b57')}${artFull('url(#sc-fly)')}`
      + `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#16042e" stroke-width="66" transform="translate(16 20)" opacity=".8"/><path d="${d}" stroke="#4c15a3" stroke-width="66"/><path d="${d}" stroke="url(#sc-flys)" stroke-width="48" transform="translate(-5 -6)"/></g>`;
  },
};

function emuBackdrop(id) {
  const draw = EMU_SCENES[id];
  return `<div class="emu-scene" style="${emuVars(id)}" aria-hidden="true">${draw ? `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMin slice">${draw()}</svg>` : ''}</div>`;
}

// Our own small drawings (120 x 120), for an emulator without an icon on this PC.
const DUCK_RED = ['#ff6a3a', '#f04a1c', '#c93208'];
const EMU_MOTIFS = {
  duckstation: isoCube(46, 66, 34, ['#ffc400', '#ff9a00', '#f07000']) + isoCube(76, 42, 25, ['#ffd54a', '#ffb000', '#ff8a00'])
    + isoCube(99, 55, 9, DUCK_RED) + '<path d="M82 43l5-3v7l-5 3z" fill="#2a1204"/>' + isoCube(40, 106, 7, DUCK_RED) + isoCube(60, 102, 7, DUCK_RED),
  pcsx2: isoBlocks(['1111', '1..1', '1.11', '1...'], 16, 60, 34, 9, (x, y) => [(x + y) % 2 ? '#7fa5ff' : '#a9c4ff', '#274a9c', '#3f6fd0']) + isoCube(60, 106, 8, ['#a9c4ff', '#274a9c', '#3f6fd0']),
  rpcs3: '<rect x="8" y="8" width="104" height="104" rx="24" fill="#5a43c0"/><rect x="26" y="30" width="72" height="14" rx="7" fill="#fff"/><rect x="38" y="53" width="60" height="14" rx="7" fill="#fff" opacity=".85"/><rect x="26" y="76" width="72" height="14" rx="7" fill="#fff" opacity=".7"/>',
  shadps4: '<rect x="10" y="34" width="64" height="64" rx="15" fill="#0c1266"/><rect x="26" y="24" width="64" height="64" rx="15" fill="#1a2fb0"/><rect x="44" y="14" width="64" height="64" rx="15" fill="#2340d8" stroke="#18a0ff" stroke-width="5"/>',
  ppsspp: `<g transform="translate(60 60) rotate(-13)">${artAround(4, (a) => `<path transform="rotate(${a})" d="M-17-52H17V-25L0-8-17-25Z" fill="#a9d6e2" stroke="#3f7f90" stroke-width="5" stroke-linejoin="round"/>`)}</g>`,
  dolphin: '<path d="M10 92C18 40 56 12 92 26c14 5 20 16 18 30-8-14-20-20-34-18C48 42 34 62 30 92Z" fill="#19b5ff"/><path d="M56 41C52 26 58 16 70 10c-2 10 0 18 8 24Z" fill="#0a6fe8"/><path d="M4 92q14-14 28 0t28 0 28 0 28 0v16H4Z" fill="#0a4fff"/>',
  cemu: '<rect x="8" y="8" width="104" height="104" rx="26" fill="#00aaee"/><rect x="22" y="36" width="76" height="48" rx="14" fill="#fff"/><rect x="40" y="44" width="40" height="32" rx="4" fill="#0580b4"/><circle cx="31" cy="54" r="4.5" fill="#0580b4"/><circle cx="89" cy="54" r="4.5" fill="#0580b4"/>',
  ryujinx: '<path d="M44 8h34L46 60v52H14V56Z" fill="#ff5a4e"/><path d="M14 56l32 4v18L14 74Z" fill="#a81f2c"/><path d="M84 8h24v16L80 66v46H52V62Z" fill="#2f8bff"/><path d="M52 62l28 4v18L52 80Z" fill="#123f9e"/>',
  xemu: '<circle cx="60" cy="60" r="52" fill="#0f3014" stroke="#86e08a" stroke-width="3"/><circle cx="60" cy="60" r="43" fill="none" stroke="#86e08a" stroke-width="4"/><circle cx="60" cy="60" r="24" fill="none" stroke="#86e08a" stroke-width="7"/><circle cx="60" cy="60" r="8" fill="#86e08a"/>',
  xenia: '<path d="M60 24l50 29-50 29L10 53Z" fill="#6a6a70"/><path d="M10 53l50 29v14L10 67Z" fill="#3c3c40"/><path d="M110 53L60 82v14l50-29Z" fill="#505055"/><path d="M60 36l29 17-29 17-29-17Z" fill="#f2c94c"/><path d="M60 45l14 8-14 8-14-8Z" fill="#505055"/>',
  rmg: isoBlocks(['32', '21'], 24, 60, 60, 16, () => ['#c5d1d6', '#007a92', '#00b8d8']) + '<path d="M88 78h12v10h10v12h-10v10H88v-10H78V88h10z" fill="#7fd03a"/>',
  ares: '<path d="M72 10a52 52 0 1 0 38 68A44 44 0 0 1 72 10Z" fill="#f0e060"/><circle cx="92" cy="34" r="4" fill="#f0e060"/>',
  mgba: '<path d="M16 30h88a12 12 0 0 1 12 12v24a26 26 0 0 1-26 26H30A26 26 0 0 1 4 66V42a12 12 0 0 1 12-12Z" fill="#5b2fb5"/><path d="M16 30h88a12 12 0 0 1 12 12H4a12 12 0 0 1 12-12Z" fill="#8a5fe0"/><rect x="32" y="42" width="56" height="38" rx="4" fill="#1c0d3a"/><path d="M40 70V60h8v-8h8v8h8v-8h8v8h8v10z" fill="#cbb4ff"/><path d="M14 56h5v-5h5v5h5v5h-5v5h-5v-5h-5zM96 62h7v7h-7zM103 52h7v7h-7z" fill="#e6dcff"/>',
  melonds: '<g transform="rotate(-14 60 60)"><path d="M4 38a56 56 0 0 0 112 0Z" fill="#2c8a3c"/><path d="M10 38a50 50 0 0 0 100 0Z" fill="#e4f2c4"/><path d="M15 38a45 45 0 0 0 90 0Z" fill="#ee5c84"/><g fill="#4a1022"><ellipse cx="38" cy="50" rx="3" ry="5"/><ellipse cx="60" cy="54" rx="3" ry="5"/><ellipse cx="82" cy="50" rx="3" ry="5"/><ellipse cx="49" cy="66" rx="3" ry="5"/><ellipse cx="71" cy="66" rx="3" ry="5"/></g></g>',
  azahar: `<g transform="translate(60 60) rotate(12)">${artAround(6, (a) => `<path transform="rotate(${a})" d="M0-8C-18-20-18-42-2-56 12-46 18-24 0-8Z" fill="#fffdf2" stroke="#2c3a2c" stroke-width="2.5"/>`)}<circle r="11" fill="#dcea55"/></g>`,
  flycast: `<path d="${artSpiral(58, 60, 17, 3)}" fill="none" stroke="#3a0f7a" stroke-width="11" stroke-linecap="round" transform="translate(3 4)"/><path d="${artSpiral(58, 60, 17, 3)}" fill="none" stroke="#9a55ff" stroke-width="10" stroke-linecap="round"/>`,
  none: '<rect x="14" y="30" width="92" height="60" rx="26" fill="#d9b45a"/><path d="M32 60h20M42 50v20" stroke="#15110a" stroke-width="7" stroke-linecap="round"/><circle cx="82" cy="60" r="7" fill="#15110a"/>',
};

// "Rosalie's Mupen GUI (RMG)" is RMG on a tab.
const emuShort = (e) => (/\(([^)]+)\)$/.exec(e.name) || [, e.name])[1];

// The column of the Emuladores page: Visão geral, then one tab per emulator on this PC.
let emuTab = 'all';
let emuShown = null;       // the tab on screen, so only a change of tab has an entrance
let emuReturn = null;      // the game opened from an emulator's tab, whose ← goes back there

// The emulator a game opens with: its own choice, or its console's.
function gameEmuId(g) {
  const s = emuData && emuData.systems.find((x) => x.id === g.system);
  if (!s) return null;
  return (s.choices.find(([, name]) => name === g.emulator) || [s.emulator])[0];
}

const emuGames = (id) => games.filter((g) => g.kind === 'emulated' && g.in_library && gameEmuId(g) === id)
  .sort(libraryOrder);

const emuCount = (n) => `${n} jogo${n === 1 ? '' : 's'}`;
const emuNarrow = matchMedia('(max-width: 640px)');   // there the column lies down as a strip

function emuTabsHtml(d) {
  const back = `<button class="ghost emu-back" data-act="back" title="Biblioteca" aria-label="Biblioteca"><span aria-hidden="true">←</span><span class="emu-tab-name">Biblioteca</span></button>`;
  const mine = d ? d.emulators.filter((e) => e.found) : [];
  if (!mine.length) return `<div class="emu-rail">${back}</div>`;
  const tabBtn = (id, label, ico, n, style = '') => {
    const on = emuTab === id;
    return `
    <button role="tab" class="emu-tab${on ? ' on' : ''}" data-emu-tab="${id}" aria-selected="${on}" tabindex="${on ? 0 : -1}" title="${esc(label)}"
      aria-label="${esc(label)}${n ? `, ${emuCount(n)}` : ''}" ${style}>${ico}<span class="emu-tab-name">${esc(label)}</span>${n ? `<span class="count">${n}</span>` : ''}</button>`;
  };
  return `<div class="emu-rail">${back}
    <div class="emu-tabs" role="tablist" aria-label="Emuladores" aria-orientation="${emuNarrow.matches ? 'horizontal' : 'vertical'}">
    ${tabBtn('all', 'Visão geral', '<svg class="ico emu-tab-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="10" rx="2.2"/><path d="M4.5 19h3M10.5 19h3M16.5 19h3"/></svg>', 0)}
    ${mine.map((e) => tabBtn(e.id, emuShort(e), emuArt(e.id, 'emu-tab-ico'), emuGames(e.id).length, `style="--emu:${emuLook(e.id).color}"`)).join('')}
  </div></div>`;
}

// Another tab of the column; the page starts again from its top.
function emuGo(id) {
  emuTab = id;
  renderEmulators();
  scrollTo({ top: 0, behavior: 'instant' });
}

// The arrows walk the column, Enter opens: one stop for Tab, as in the row of consoles.
function bindEmuTabs(bar) {
  if (!bar) return;
  bar.addEventListener('keydown', (e) => {
    const list = [...bar.querySelectorAll('[role="tab"]')];
    const i = list.indexOf(document.activeElement);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const to = i < 0 ? null : step ? list[i + step] : e.key === 'Home' ? list[0] : e.key === 'End' ? list[list.length - 1] : null;
    if (to) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if (to || (step && i >= 0)) e.preventDefault();
  });
}

function gameCardHtml(g) {
  const boxed = boxesOn();
  if (boxed) {
    const [tone, line] = shelfLine(g);
    const turned = !!shelfFlipped[g.id] && g.in_library;
    return `
    <div class="card boxed" data-id="${g.id}" tabindex="0" role="button" aria-label="${esc(cardLabel(g))}">
      <div class="shelf-slot">
        ${boxHtml(g, { back: turned ? boxBackHtml(g) : '', flipped: turned })}
        ${g.in_library ? `<span class="gbox-flip" aria-hidden="true" title="${turned ? 'Ver a frente' : 'Virar a caixa'} (F)">${FLIP_ICON}</span>` : ''}
      </div>
      <div class="body">
        <div class="title">${g.favorite ? '<span class="fav-star" aria-hidden="true">★</span>' : ''}${esc(g.title)}</div>
        <div class="meta${tone ? ` ${tone}` : ''}">${line}</div>
      </div>
    </div>`;
  }
  return `
    <div class="card" data-id="${g.id}" tabindex="0" role="button" aria-label="${esc(cardLabel(g))}">
      ${coverHtml(g)}
      <div class="body">
        <div class="title">${esc(g.title)}</div>
        <div>${chips(g)}</div>
        <div class="meta">${g.status === 'running' ? `Jogando há ${sessionLength(g)}`
          : g.in_library ? `${playTime(g.total_seconds)} · última vez ${lastPlayed(g.last_played)}` : `Port ${esc(g.port_name)}`}</div>
      </div>
    </div>`;
}

// One emulator's own page: its name on its scene, one line of facts, what it still asks for and,
// right below, its games. What is already fine is a word; the folders are in the panel.
function emuTabHtml(e, d) {
  const systems = d.systems.filter((s) => s.emulator === e.id || s.choices.some(([id]) => id === e.id));
  const list = emuGames(e.id);
  const played = list.reduce((n, g) => n + (g.total_seconds || 0), 0);
  const last = list.filter((g) => g.last_played).sort((a, b) => b.last_played - a.last_played)[0];
  const facts = list.length ? [emuCount(list.length), played ? `${playTime(played)} jogadas` : '', last ? `Último: ${last.title}` : ''].filter(Boolean) : [];
  const blocked = e.installing ? [] : systems.filter((s) => s.needs.asks && !s.needs.ok && s.needs.blocks);
  const main = blocked.map((s) => (s.needs.action === 'install-firmware'
    ? '<button class="primary" data-emu="firmware">Instalar o firmware</button>'
    : s.needs.folder ? `<button class="primary" data-emu="open" data-what="bios" data-id="${s.id}">Abrir a pasta ${roomOf(s.id)}</button>` : ''));
  if (!e.installing && !main.some((b) => b.includes('firmware"')) && systems.some((s) => s.needs.action === 'install-firmware')) {
    main.push('<button class="primary" data-emu="firmware">Instalar o firmware</button>');
  }
  const ok = systems.filter((s) => s.needs.asks && s.needs.ok && ROOM_NEED[s.id] !== 'Chaves')
    .map((s) => `<span class="emu-ok" title="${esc(s.needs.text)}">${ROOM_NEED[s.id] === 'Firmware' ? 'Firmware pronto' : 'BIOS pronta'}</span>`);
  if (e.id === 'pcsx2' && e.ra) {
    const r = e.ra;
    ok.push(r.enabled && r.user ? `<span class="emu-ok" title="RetroAchievements: ${esc(r.user)}">Conquistas ligadas</span>`
      : `<button class="link" data-emu-details>${r.enabled ? 'Entrar nas conquistas' : 'Ligar as conquistas'}</button>`);
  }
  return `
    <header class="emu-hero">
      ${emuArt(e.id, 'emu-hero-art', true)}
      <div class="emu-hero-text">
        <h2>${esc(emuShort(e))}</h2>
        <p class="emu-hero-for">${systems.map((s) => `<span>${esc(s.name)}</span>`).join('')}</p>
        ${facts.length || ok.length ? `<p class="emu-line-facts">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}${ok.join('')}</p>` : ''}
        ${e.installing ? emuStatusLine(e) : ''}
        ${systems.map(emuNeedHtml).join('')}
        <div class="room-actions">${main.join('')}
          ${e.update && !e.installing ? `<button data-emu="install" data-id="${e.id}">Atualizar para ${esc(e.latest)}</button>` : ''}
          ${e.installing ? '' : `<button data-emu="run" data-id="${e.id}" title="Abre o emulador sem jogo, para mudar as configurações dele">Abrir o emulador</button>`}
          ${emuMoreHtml(e, systems)}
        </div>
      </div>
    </header>
    ${list.length ? `<section aria-label="Jogos no ${esc(emuShort(e))}">${emuLibraryHtml(e, list)}</section>`
      : `<section class="emu-empty">
          <h3>Nenhum jogo aqui ainda</h3>
          <p>Coloque os seus jogos na pasta do console. Eles aparecem aqui em alguns segundos.</p>
          <div class="row">${systems.length > 3 ? '<button data-emu-details>Escolher a pasta do console</button>'
            : systems.map((s) => `<button data-emu="open" data-what="games" data-id="${s.id}">${systems.length > 1 ? `Pasta de jogos: ${esc(s.name)}` : 'Abrir a pasta de jogos'}</button>`).join('')}
            <button class="ghost" data-emu="scan" ${emuBusy ? 'disabled' : ''}>${emuBusy ? 'Procurando…' : 'Procurar jogos'}</button></div>
          ${emuScanLine()}
        </section>`}`;
}

// What the last "Procurar jogos" found.
function emuScanLine() {
  const r = emuScanResult;
  return r ? `<p class="${r.added ? 'ok-text' : 'muted'}">${r.total} jogo${r.total === 1 ? '' : 's'} nas pastas · ${r.added} novo${r.added === 1 ? '' : 's'} na biblioteca${r.unknown ? ` · ${r.unknown} para você escolher o console` : ''}.</p>` : '';
}

// The game shown big in the vitrine and duas áreas layouts: the last one played, then the one
// the mouse or the controller is on. It follows the grid's focus; it has no focus of its own.
let emuFeatured = null;
function emuFeatureHtml(g) {
  if (!g) return '';
  const ready = g.status === 'ready' || g.status === 'running';
  return `
    <div class="emu-feature-box">${boxHtml(g)}</div>
    <div class="emu-feature-text">
      <b class="emu-feature-title">${esc(g.title)}</b>
      <p class="muted">${esc(g.family || '')}</p>
      <dl class="emu-facts">
        <div><dt>Tempo de jogo</dt><dd>${playTime(g.total_seconds)}</dd></div>
        ${g.last_played ? `<div><dt>Última vez</dt><dd>${lastPlayed(g.last_played)}</dd></div>` : ''}
      </dl>
      <div class="row">
        <button class="primary" data-feature="play" data-id="${g.id}" ${ready ? '' : 'disabled'}>${g.status === 'running' ? 'Mostrar o jogo' : 'Jogar'}</button>
        <button class="ghost" data-feature="open" data-id="${g.id}">Ver o jogo</button>
      </div>
    </div>`;
}

const EMU_ROW_FROM = 24;
function emuLibraryHtml(e, list) {
  const look = emuLook(e.id);
  const cards = (l) => l.map(gameCardHtml).join('');
  const grid = (l, extra = '') => `<div class="grid emu-games${extra}" data-density="${look.density || 'normal'}">${cards(l)}</div>`;
  const recent = list.filter((g) => g.last_played).sort((a, b) => b.last_played - a.last_played);
  if (!emuFeatured || !list.some((g) => g.id === emuFeatured)) emuFeatured = (recent[0] || list[0]).id;
  const featured = list.find((g) => g.id === emuFeatured);
  let body;
  switch (look.layout) {
    case 'feature':
    case 'dual':
      body = `<div class="emu-feature-wrap ${look.layout}">
        <aside class="emu-feature" aria-live="polite">${emuFeatureHtml(featured)}</aside>
        ${grid(list)}</div>`;
      break;
    case 'rail':
      // The row is a shortcut: with few games the grid already shows them all.
      body = (recent.length && list.length >= EMU_ROW_FROM ? `<div class="emu-row-head"><h4 class="emu-sub">Jogados há pouco</h4>
          <span class="emu-row-nav" hidden><button data-row="-1" aria-label="Jogos anteriores" title="Jogos anteriores">${ROW_ARROW('M15 5l-7 7 7 7')}</button><button data-row="1" aria-label="Próximos jogos" title="Próximos jogos">${ROW_ARROW('M9 5l7 7-7 7')}</button></span></div>
        <div class="emu-row">${cards(recent.slice(0, 12))}</div>
        <h4 class="emu-sub">Todos os jogos</h4>` : '') + grid(list);
      break;
    default:
      body = grid(list);
  }
  return `<div class="emu-lib layout-${look.layout}" data-focus="${look.focus}">${body}</div>`;
}

// The events of an emulator library inside `root`; `open` opens a game's page.
function bindEmuLib(root, open) {
  const bindFeature = () => root.querySelectorAll('.emu-feature [data-feature]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.id;
    if (b.dataset.feature === 'open') return open(id);
    await call('play', { id, tv: false, pad: padForPort() });
    setGame(await call('get_game', { id }));
  }));
  root.querySelectorAll('.emu-lib .card').forEach((el) => {
    el.addEventListener('click', () => open(el.dataset.id));
    // The vitrine follows the game in focus. A row never moves under the mouse.
    const follow = () => {
      const aside = root.querySelector('.emu-feature');
      if (aside && emuFeatured !== el.dataset.id) {
        emuFeatured = el.dataset.id;
        aside.innerHTML = emuFeatureHtml(games.find((g) => g.id === emuFeatured));
        bindFeature();
      }
    };
    el.addEventListener('mouseenter', follow);
    el.addEventListener('focus', follow);
  });
  // The row moves by its arrows (or a sideways swipe); the wheel stays with the page.
  root.querySelectorAll('.emu-row').forEach((row) => {
    const nav = row.previousElementSibling.querySelector('.emu-row-nav');
    const [back, next] = nav.children;
    const mark = () => {
      nav.hidden = row.scrollWidth <= row.clientWidth + 4;
      back.disabled = row.scrollLeft < 4;
      next.disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 4;
    };
    nav.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-row]');
      if (b) row.scrollBy({ left: Number(b.dataset.row) * row.clientWidth * 0.8, behavior: motionOn() ? 'smooth' : 'instant' });
    });
    row.addEventListener('scroll', mark, { passive: true });
    new ResizeObserver(mark).observe(row);
  });
  bindFeature();
}

// In the Library, tab Emulados filtered by one console: the emulator of those games, so the
// page takes its look. Null for any other view, or while the emulators are still being read.
let emuQuietLoad = false;
function libEmuTheme(list) {
  if (tab !== 'emu' || !tagFilter || !list.length) return null;
  if (!emuData) {
    if (!emuQuietLoad) {
      emuQuietLoad = true;
      invoke('emu_overview').then((d) => { emuData = emuData || d; loadEmuArt(); if (!openId) render(); }).catch(() => {});
    }
    return null;
  }
  const ids = new Set(list.map(gameEmuId));
  const [id] = ids;
  if (ids.size !== 1 || !id) return null;
  return emuData.emulators.find((e) => e.id === id) || { id, name: id };
}

// Animations on, as the profile and Windows ask.
const motionOn = () => !document.body.classList.contains('no-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderEmulators() {
  const d = emuData;
  let body = '<p class="muted">Procurando os emuladores neste PC…</p>';
  const open = d && emuTab !== 'all' && d.emulators.find((e) => e.id === emuTab && e.found);
  if (d && !open) emuTab = 'all';
  if (open) {
    body = emuTabHtml(open, d);
  } else if (d) {
    body = `
      ${roomHtml(d)}
      <div class="box" id="emu-folders">
        <h3>Pastas e ajustes</h3>
        <p>Coloque cada jogo na pasta do console dele (por exemplo <code>Jogos\\ps2</code> para PlayStation 2) ou
          aponte uma pasta que você já tem. O Shelfport reconhece o console pelo arquivo e nunca move nada. As pastas ficam
          vigiadas: um jogo colocado nelas aparece sozinho na biblioteca, em alguns segundos.</p>
        <div class="folder-line"><span class="k">Pasta do Shelfport</span><code class="path" title="${esc(d.root)}">${esc(d.root)}</code>
          <button class="small" data-emu="open" data-what="root">Abrir</button>
          <button class="ghost small" data-emu="root">Mudar</button></div>
        <div class="row">
          <button class="primary" data-emu="scan" ${emuBusy ? 'disabled' : ''}>${emuBusy ? 'Procurando…' : 'Procurar jogos'}</button>
          <label class="inline-field">Adicionar uma pasta de
            <select id="emu-folder-system"><option value="">vários consoles</option>${d.systems.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
          <button data-emu="add-folder" ${emuBusy ? 'disabled' : ''}>Escolher a pasta</button>
        </div>
        ${d.folders.length ? `<ul class="emu-folders">${d.folders.map((f) => `
          <li><code class="path">${esc(f.path)}</code><span class="muted">${f.system ? esc(consoleName(f.system)) : 'vários consoles'}</span>
            <button class="ghost small" data-emu="remove-folder" data-path="${esc(f.path)}">Tirar</button></li>`).join('')}</ul>` : ''}
        ${emuScanLine()}
        <div class="row"><button class="ghost" data-emu="updates">Procurar atualizações dos emuladores</button></div>
      </div>
      ${unknownBox(d)}
      <p class="muted small-text">Os emuladores vêm só das páginas oficiais de cada projeto. O Shelfport nunca baixa jogos, BIOS, firmware
        ou chaves: esses arquivos precisam vir dos seus consoles e discos. Nos emuladores que ele instala, ele já deixa o controle
        no jogador 1 e a pasta da BIOS apontada; nos que você já tinha, ele não muda nada.</p>`;
  }
  // A redraw (an install's progress, a new list) keeps the focus where it was: the same console
  // tile, or the same button on the stage (the gold one when that one is gone).
  const active = document.activeElement && document.activeElement.closest ? document.activeElement : null;
  const was = active && active.closest('#detail .room-tile');
  const wasKey = was ? was.dataset.room || 'folders' : null;
  const onStage = !was && active && active.closest('#detail .room-stage, #detail .emu-hero') ? active : null;
  const stageKey = onStage ? roomStageKey(onStage) : null;
  const onTab = !!active && !!active.closest('#detail .emu-tab');
  const bar = document.querySelector('#detail .emu-tabs');
  const barAt = bar ? [bar.scrollLeft, bar.scrollTop] : null;
  const room = d && !open;
  const now = d ? emuTab : null;
  const same = !!now && emuShown === now;
  const moreOpen = same && !!document.querySelector('#detail .emu-more[open]');
  emuShown = now;
  const s = room ? roomCurrent(d) : null;
  $('#detail').innerHTML = `
    <div class="emu-page${open ? ' themed' : ''}${room ? ' room' : ''}${same ? '' : ' enter'}" ${open ? `style="${emuVars(open.id)}"` : ''}>
      ${open ? emuBackdrop(open.id) : s ? roomGlowHtml(s, true) : ''}
      ${emuTabsHtml(d)}
      <div class="emu-body" data-for="${emuTab}" ${d && d.emulators.some((e) => e.found) ? 'role="tabpanel"' : ''}>
      ${open ? '' : `<header class="room-head"><h1>Emuladores</h1>
      <p>Jogos de console no PC: o Shelfport instala o emulador certo, prepara o controle e abre o jogo em tela cheia.</p></header>`}
      ${body}</div>
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) => el.addEventListener('click', () => act(el.dataset.act, null, el)));
  document.querySelectorAll('#detail [data-emu-tab]').forEach((el) => el.addEventListener('click', () => emuGo(el.dataset.emuTab)));
  const tabs = document.querySelector('#detail .emu-tabs');
  bindEmuTabs(tabs);
  if (tabs) {
    if (barAt) tabs.scrollTo({ left: barAt[0], top: barAt[1], behavior: 'instant' });
    const on = tabs.querySelector('.emu-tab.on');
    const [t, b] = [on.getBoundingClientRect(), tabs.getBoundingClientRect()];
    if (t.left < b.left || t.right > b.right) tabs.scrollLeft += t.left - b.left - 60;
    if (t.top < b.top || t.bottom > b.bottom) tabs.scrollTop += t.top - b.top - 60;
    if (onTab) on.focus({ preventScroll: true });
  }
  const more = document.querySelector('#detail .emu-more');
  if (more && moreOpen) more.open = true;
  document.querySelectorAll('#detail [data-emu-details]').forEach((el) => el.addEventListener('click', () => {
    more.open = true;
    more.querySelector('summary').focus();
  }));
  bindEmuLib($('#detail'), (id) => {
    emuReturn = id;
    openGame(id);
  });
  document.querySelectorAll('#detail [data-emu]').forEach((el) => el.addEventListener('click', () => emuAct(el.dataset.emu, el)));
  document.querySelectorAll('#detail [data-emu-choose]').forEach((el) => el.addEventListener('change', async () => {
    await call('emu_choose', { system: el.dataset.emuChoose, emulator: el.value });
    await loadEmu();
  }));
  const hero = document.querySelector('#detail .emu-hero');
  if (hero && stageKey) {
    const t = hero.querySelector(stageKey === '.room-go' ? 'summary' : stageKey) || hero.querySelector('.room-actions button');
    if (t) t.focus({ preventScroll: true });
  }
  const page = document.querySelector('#detail .emu-page.room');
  if (page) {
    bindRoom(page);
    if (wasKey) {
      const t = page.querySelector(wasKey === 'folders' ? '.room-folders' : `.room-tile[data-room="${CSS.escape(wasKey)}"]`);
      if (t) t.focus({ preventScroll: true });
    } else if (stageKey) {
      const stage = page.querySelector('.room-stage');
      const t = (stageKey !== '.room-go' && stage.querySelector(stageKey)) || stage.querySelector('.room-go')
        || stage.querySelector('.room-actions button') || page.querySelector('.room-tile.on');
      if (t) t.focus({ preventScroll: true });
    }
  }
}

async function emuScan(kind, system) {
  emuBusy = true;
  render();
  try {
    const r = kind === 'folder' ? await invoke('emu_add_folder', { system: system || null }) : await invoke('emu_scan');
    if (r) emuScanResult = r;
    games = await invoke('get_library');
    coversInBackground();
  } catch (e) {
    toast(String(e), true);
  }
  emuBusy = false;
  await loadEmu();
}

async function emuAct(what, el) {
  const id = el.dataset.id;
  try {
    switch (what) {
      case 'install': {
        progress[`emu-${id}`] = { stage: 'download', done: 0, total: 0 };
        const e = emuById(id);
        if (e) e.installing = true;
        render();
        await invoke('emu_install', { id });
        toast(`${e ? e.name : id} instalado. Ele já está pronto para os jogos.`);
        delete progress[`emu-${id}`];
        await loadEmu();
        games = await invoke('get_library');
        break;
      }
      case 'locate':
        if (await invoke('emu_locate', { id })) await loadEmu();
        break;
      case 'forget':
        await invoke('emu_forget', { id });
        await loadEmu();
        break;
      case 'run':
        await invoke('emu_run', { id });
        break;
      case 'ra-enable':
        await invoke('emu_ra_enable');
        toast('Conquistas ligadas no PCSX2. Agora entre com a sua conta nele: Configurações > Conquistas > Entrar.');
        await loadEmu();
        break;
      case 'refresh':
        await loadEmu();
        break;
      case 'page':
        await call('open_link', { url: el.dataset.url });
        break;
      case 'firmware':
        await invoke('emu_install_firmware');
        toast('O RPCS3 abriu para instalar o firmware. Quando terminar, feche-o e volte aqui.');
        break;
      case 'open':
        await invoke('emu_open', { what: el.dataset.what, id: id || null });
        break;
      case 'root':
        if (await invoke('emu_set_root')) await loadEmu();
        break;
      case 'scan':
        await emuScan('all');
        break;
      case 'add-folder':
        await emuScan('folder', $('#emu-folder-system').value);
        break;
      case 'remove-folder':
        await invoke('emu_remove_folder', { path: el.dataset.path });
        await loadEmu();
        break;
      case 'assign': {
        const u = emuData.unknown[Number(el.dataset.i)];
        const sel = document.querySelector(`[data-unknown="${el.dataset.i}"]`);
        await invoke('emu_assign', { path: u.path, system: sel.value });
        games = await invoke('get_library');
        await loadEmu();
        break;
      }
      case 'assign-all': {
        const picks = emuData.unknown.slice(0, 60).map((u, i) => [u.path, document.querySelector(`[data-unknown="${i}"]`).value]);
        for (const [path, system] of picks) await invoke('emu_assign', { path, system });
        games = await invoke('get_library');
        await loadEmu();
        break;
      }
      case 'updates': {
        el.disabled = true;
        const n = await invoke('emu_check_updates');
        toast(n ? `${n} emulador${n > 1 ? 'es têm' : ' tem'} versão nova.` : 'Os emuladores instalados estão na versão mais nova.');
        await loadEmu();
        break;
      }
      default:
    }
  } catch (e) {
    if (what === 'install') {
      delete progress[`emu-${id}`];
      await loadEmu();
    }
    toast(String(e), true);
  }
}

// The console and emulator box on an emulated game's page.
function emuGameBox(g) {
  if (g.kind !== 'emulated') return '';
  if (!emuData) {
    loadEmu();
    return '<div class="box"><h3>Console e emulador</h3><p class="muted">Conferindo o emulador…</p></div>';
  }
  const s = emuData.systems.find((x) => x.id === g.system);
  if (!s) return '';
  const chosenId = (s.choices.find(([, name]) => name === g.emulator) || [s.emulator])[0];
  const e = emuById(chosenId);
  const choose = s.choices.length > 1 ? `
    <label class="inline-field">Emulador deste jogo
      <select id="emu-game-choice"><option value="">o do console (${esc((emuById(s.emulator) || {}).name || '')})</option>
        ${s.choices.map(([id, name]) => `<option value="${id}" ${name === g.emulator && id !== s.emulator ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>` : '';
  return `
    <div class="box ${!e || !e.found || s.needs.blocks ? 'warn' : ''}">
      <h3>${esc(s.name)}</h3>
      ${choose}
      ${emuStatusLine(e)}
      ${needsLine(s.needs)}
      ${emuButtons(e, s)}
      <p class="muted small-text"><button class="link" data-act="emulators">Ver todos os emuladores</button></p>
    </div>`;
}

function bindEmuGameBox(g) {
  if (g.kind !== 'emulated') return;
  document.querySelectorAll('#detail [data-emu]').forEach((el) => el.addEventListener('click', async () => {
    await emuAct(el.dataset.emu, el);
    games = await invoke('get_library');
    render();
  }));
  const sel = $('#emu-game-choice');
  if (sel) sel.addEventListener('change', async () => {
    setGame(await call('emu_set_game_emulator', { id: g.id, emulator: sel.value || null }));
  });
}

// ---- Tutorial: shown once, the first time; again from Mais > Tutorial ----

const TOUR_SEEN = 'recomphub-tutorial-1';
const TOUR_WAIT = 2;     // seconds before Próximo and Pular work on a step, so it gets read
let tourStep = 0;
let tourWait = 0;        // seconds left on the step shown now
let tourTimer = null;
const tourRead = new Set();   // steps already waited on, which open at once when shown again

// The covers step shows one of the player's games as it looks now, and with a real cover if it has one.
function tourCoverSample() {
  const g = games.find((x) => x.in_library && x.cover && !x.cover.startsWith('data:image/svg'))
    || games.find((x) => x.in_library);
  if (!g) return '';
  const before = `<div class="cover"><div class="placeholder">${esc(g.title)}</div></div>`;
  const after = g.cover && !g.cover.startsWith('data:image/svg') ? `<div class="cover"><img src="${g.cover}" alt=""></div>` : '';
  if (!after) return '';
  return `<div class="tour-compare">
      <figure>${before}<figcaption>Sem capa</figcaption></figure>
      <span class="tour-arrow" aria-hidden="true">→</span>
      <figure>${after}<figcaption>Com capa</figcaption></figure>
    </div>`;
}

function tourSteps() {
  const sgdb = settings.has_steamgriddb;
  return [
    {
      title: 'Bem-vindo ao Shelfport',
      html: `<p class="tour-lead">Os seus jogos num lugar só: os da Steam, da Epic e da GOG, os ports e qualquer outro jogo de PC.</p>
        <p>Antes de abrir um jogo, o Shelfport confere se falta alguma coisa no PC, como o Visual C++, e resolve com um
          clique. Ele também conta o tempo jogado e guarda backup dos saves.</p>
        <p class="muted">Ele nunca baixa jogos. Os arquivos vêm da sua própria cópia.</p>`,
    },
    {
      title: 'Tudo fica no alto da tela',
      html: `<p class="tour-lead">O programa é dividido em seções, como num console. Clique numa delas para ir até lá.</p>
        <div class="tour-sections" aria-hidden="true">
          <span class="on">Biblioteca</span><span>Emuladores</span><span>Instalar ports</span><span>Comunidade</span><span>Estatísticas</span>
        </div>
        <ul>
          <li><b>Biblioteca</b>: os seus jogos. As abas logo abaixo separam Ports, Emulados, Steam, Epic, GOG e Jogos de PC.</li>
          <li><b>Emuladores</b>: os jogos de console (PlayStation, Nintendo, Xbox) e os emuladores para rodá-los.</li>
          <li><b>Instalar ports</b>: a lista de ports conferidos pelo Shelfport.</li>
          <li><b>Comunidade</b>: outros ports achados no GitHub, que ninguém conferiu.</li>
          <li><b>Estatísticas</b>: quanto você jogou, por jogo e por dia.</li>
        </ul>
        <p class="muted">Com controle, LB e RB trocam de seção (ou de aba, onde houver abas).</p>`,
    },
    {
      title: 'Trazer os seus jogos',
      html: `<p>Tudo começa no botão dourado <b>+ Adicionar</b>, no alto à direita:</p>
        <ul>
          <li><b>Jogos da Steam, Epic e GOG</b>: o Shelfport acha os que já estão instalados, e procura de novo sempre que abre.</li>
          <li><b>Instalar um port</b>: a lista de ports conferidos. Escolha um, clique em Instalar e arraste o arquivo da sua
            cópia (a ROM ou a pasta do dump) para a página do jogo.</li>
          <li><b>Jogos de PC numa pasta</b>: aponte a pasta onde ficam os seus jogos instalados e marque os que quer na estante.</li>
          <li><b>Port que já está no PC</b> e <b>Jogo de PC</b>: para o que você já tem numa pasta.</li>
        </ul>
        <p class="muted">A seção Comunidade mostra outros ports achados no GitHub. Eles não foram conferidos: instale só de
          projetos em que você confia.</p>`,
    },
    {
      title: 'Jogos de console',
      html: `<p>Na seção <b>Emuladores</b> cada console tem um cartão com o emulador dele:</p>
        <ol>
          <li>Clique em <b>Instalar</b> no cartão do console: o Shelfport baixa o emulador da página oficial e já deixa ele configurado para o
            controle. Se você já tem um emulador, clique em <b>Já tenho</b>.</li>
          <li>Coloque os seus jogos na pasta <b>Jogos</b> do console (o botão <b>Pasta de jogos</b> leva até ela), ou aponte
            uma pasta que você já tem.</li>
          <li>Pronto: em alguns segundos o jogo aparece sozinho na Biblioteca, com capa, e abre com <b>Jogar</b> como
            qualquer outro.</li>
        </ol>
        <p class="muted">Alguns consoles pedem a BIOS ou o firmware do seu aparelho. O cartão diz o que falta e onde colocar.
          O Shelfport nunca baixa jogos, BIOS ou firmware.</p>`,
    },
    {
      title: 'A página do jogo',
      html: `<p><b>Jogar</b> fica sempre no alto. Logo abaixo aparecem só os avisos que importam agora, como versão nova ou
          algo faltando no PC. O resto fica em abas:</p>
        <ul>
          <li><b>Visão geral</b>: descrição, tempo de jogo e anotações.</li>
          <li><b>Saves</b>: backups automáticos, restaurar e travar.</li>
          <li><b>Conquistas</b>: as do Shelfport e as do RetroAchievements.</li>
          <li><b>Ajustes</b>: vídeo, versão, atalhos, as suas capas e desinstalar.</li>
        </ul>
        <p class="muted">Se o jogo fechar com erro, o Shelfport mostra o motivo provável e o que tentar.</p>`,
    },
    {
      title: 'Um perfil para cada um',
      html: `<p>Cada pessoa da casa pode ter o seu perfil, com tempo de jogo, saves e conquistas separados. Na tela
          <b>Quem vai jogar?</b> você escolhe quem está jogando. Para trocar depois, clique no seu nome, no canto direito do alto.</p>
        <p>Em <b>Gerenciar perfis</b> dá para pôr foto, capa, cor e mudar a aparência da biblioteca.</p>
        <p>Quando você fecha um jogo, o Shelfport pergunta <b>onde você parou</b>. O recado aparece na próxima vez que
          você abrir o jogo.</p>`,
    },
    {
      title: 'Controle e Modo TV',
      html: `<p>O programa inteiro funciona com controle de Xbox ou PlayStation: o direcional anda, A ou ✕ escolhe, B ou ○
          volta, LB e RB trocam de aba ou de seção. A barra no rodapé mostra os botões do seu controle.</p>
        <p>O botão <b>Modo TV</b>, no alto, mostra a biblioteca em tela cheia, para jogar do sofá.</p>
        <p class="muted">No meio de um jogo, segure o botão Guide (ou Back + Start) para trazer o Shelfport de volta.</p>`,
    },
    {
      title: 'Pronto',
      html: `<p class="tour-lead">Isso é o básico.</p>
        <p>Para rever este tutorial, use <b>Mais > Tutorial</b>, no alto.</p>
        ${setupMissing() ? '<p><b>Logo depois:</b> as chaves grátis para as capas e as conquistas, num passo à parte.</p>' : ''}
        <p class="muted">Se o GitHub disser que você passou do limite de consultas (comum com muitos jogos), crie um token
          grátis em Configurações > Capas e GitHub.</p>`,
    },
  ];
}

function renderTour() {
  const steps = tourSteps();
  const s = steps[tourStep];
  const last = tourStep === steps.length - 1;
  $('#tour').innerHTML = `
    <div class="tour-card${s.feature ? ' tour-feature' : ''}" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1">
      <div class="tour-dots" aria-hidden="true">${steps.map((x, i) =>
        `<span class="${i === tourStep ? 'on' : i < tourStep ? 'done' : ''}${x.feature ? ' star' : ''}"></span>`).join('')}</div>
      <p class="tour-count">${s.feature ? 'Passo especial · ' : ''}${tourStep + 1} de ${steps.length}</p>
      <h2 id="tour-title">${s.title}</h2>
      <div class="tour-body">${s.html}</div>
      <div class="tour-nav">
        <div class="tour-wait" ${tourWait > 0 ? '' : 'hidden'}><span style="animation-duration:${TOUR_WAIT}s;animation-delay:-${TOUR_WAIT - tourWait}s"></span></div>
        <div class="row">
          ${tourStep ? '<button class="ghost" data-tour="back">Voltar</button>' : ''}
          <span class="grow"></span>
          ${last ? '' : '<button class="ghost" data-tour="close" data-wait>Pular tutorial</button>'}
          <button class="primary" data-tour="${last ? 'close' : 'next'}" data-wait>${last ? 'Começar' : 'Próximo'}</button>
        </div>
      </div>
    </div>`;
  $('#tour').querySelectorAll('[data-tour]').forEach((el) => el.addEventListener('click', () => tourAct(el.dataset.tour)));
  tourButtons();
}

// Próximo and Pular stay off, with the seconds left, until the step had time to be read.
function tourButtons() {
  const card = $('#tour .tour-card');
  if (!card) return;
  const locked = tourWait > 0;
  card.querySelectorAll('[data-wait]').forEach((b) => {
    b.disabled = locked;
    if (!b.dataset.label) b.dataset.label = b.textContent;
    b.textContent = locked && b.classList.contains('primary') ? `${b.dataset.label} (${tourWait})` : b.dataset.label;
  });
  const bar = card.querySelector('.tour-wait');
  if (bar) bar.hidden = !locked;
  const main = card.querySelector('[data-tour=next], [data-tour=close].primary');
  if (!locked && main) main.focus();
  else if (locked) card.focus();
}

// Called when a step comes on screen.
function tourLock() {
  clearInterval(tourTimer);
  tourWait = tourRead.has(tourStep) ? 0 : TOUR_WAIT;
  if (!tourWait) return;
  const step = tourStep;
  tourTimer = setInterval(() => {
    if (step !== tourStep) return clearInterval(tourTimer);
    tourWait -= 1;
    if (tourWait <= 0) {
      clearInterval(tourTimer);
      tourRead.add(step);
    }
    tourButtons();
  }, 1000);
}

function tourAct(what) {
  if ((what === 'next' || what === 'close') && tourWait > 0) return;
  if (what === 'next') {
    tourStep += 1;
    tourLock();
  } else if (what === 'back') {
    tourStep = Math.max(0, tourStep - 1);
    tourLock();
  } else if (what === 'close') {
    return closeTour();
  }
  renderTour();
}

function openTour() {
  tourStep = 0;
  tourRead.clear();
  $('#tour').hidden = false;
  popIn($('#tour'));
  tourLock();
  renderTour();
}

// Esc and B close it too, but only once Pular could.
function tourCanClose() {
  return tourWait <= 0;
}

function closeTour() {
  if (!tourCanClose()) return;
  clearInterval(tourTimer);
  $('#tour').hidden = true;
  try { localStorage.setItem(TOUR_SEEN, '1'); } catch { /* shown again next time */ }
  // Finished or skipped, the keys come next while one is missing.
  if (setupMissing()) openSetup();
}

// ---- Capas e conquistas: the free keys, a step of its own after the tutorial ----
// It opens when the tutorial ends (even by Pular) while a key is missing, again from
// Mais > Capas e conquistas, and the library keeps a notice until both are in.

const SETUP_SNOOZE = 'blackflag-chaves-depois';   // when "Agora não" was clicked on the notice
const SETUP_WAIT = 2;
let setupResult = { sgdb: null, ra: null };
let setupWait = 0;
let setupTimer = null;

const raLinked = () => !!(profiles && profiles.active && profiles.active.ra_user && profiles.active.has_ra_key);
const setupMissing = () => !settings.has_steamgriddb || !raLinked();

function setupResultHtml(r) {
  return r ? `<ul>${r.map((x) => `<li class="${x.ok ? 'ok-text' : 'bad-text'}">${esc(x.message)}</li>`).join('')}</ul>` : '';
}

function renderSetup() {
  const sgdb = settings.has_steamgriddb;
  const ra = raLinked();
  const p = profiles && profiles.active;
  $('#setup').innerHTML = `
    <div class="tour-card tour-feature setup-card" role="dialog" aria-modal="true" aria-labelledby="setup-title" tabindex="-1">
      <h2 id="setup-title">Capas e conquistas</h2>
      <p class="tour-lead">Duas chaves grátis deixam o Shelfport completo. Leva uns minutos e é feito uma vez só.</p>
      <section class="setup-part${sgdb ? ' done' : ''}">
        <h3>Capas de todos os jogos <span class="chip family">SteamGridDB</span>${sgdb ? '<span class="ok-text">✓ Pronta</span>' : ''}</h3>
        <p>Sem capa, cada jogo aparece só com o nome. Com a chave, o Shelfport busca capas e banners para a biblioteca inteira,
          na hora.</p>
        ${tourCoverSample()}
        <ol class="tour-big">
          <li><button class="link" data-setup-link="${esc(settings.sgdb_key_page || 'https://www.steamgriddb.com/profile/preferences/api')}">Abra a página de API da SteamGridDB</button>.</li>
          <li>Entre com a sua conta Steam (botão Login no alto da página).</li>
          <li>Clique em <b>Generate API Key</b>, copie a chave e cole aqui:</li>
        </ol>
        <div class="tour-key">
          <input type="password" id="setup-sgdb" autocomplete="off" placeholder="${sgdb ? 'Chave já guardada (cole outra para trocar)' : 'Chave de API da SteamGridDB'}">
          <button class="primary" data-setup="sgdb">Salvar e testar</button>
        </div>
        ${setupResultHtml(setupResult.sgdb)}
      </section>
      <section class="setup-part${ra ? ' done' : ''}">
        <h3>Conquistas do RetroAchievements${ra ? '<span class="ok-text">✓ Conectado</span>' : ''}</h3>
        <p>Mostra as suas conquistas nos ports de N64 e nos jogos de PS2 do PCSX2, com a lista na página de cada jogo.</p>
        <ol class="tour-big">
          <li><button class="link" data-setup-link="https://retroachievements.org/settings">Abra as configurações do RetroAchievements</button>
            (crie uma conta grátis se ainda não tiver).</li>
          <li>Em <b>Keys</b>, copie a <b>Web API Key</b>.</li>
          <li>Ponha o seu usuário e a chave aqui:</li>
        </ol>
        <div class="tour-key">
          <input type="text" id="setup-ra-user" maxlength="40" autocomplete="off" placeholder="Usuário" value="${esc((p && p.ra_user) || '')}">
          <input type="password" id="setup-ra-key" maxlength="64" autocomplete="off" placeholder="${p && p.has_ra_key ? 'Chave guardada (vazio mantém)' : 'Web API Key'}">
          <button class="primary" data-setup="ra">Salvar e testar</button>
        </div>
        ${setupResultHtml(setupResult.ra)}
        <p class="muted">Fica no perfil ${esc((p && p.name) || '')}. As conquistas da Steam não precisam de chave.</p>
      </section>
      <p class="muted">As chaves ficam só neste PC. Dá para trocar depois em Configurações e em Gerenciar perfis.</p>
      <div class="tour-nav">
        <div class="tour-wait" ${setupWait > 0 ? '' : 'hidden'}><span style="animation-duration:${SETUP_WAIT}s"></span></div>
        <div class="row">
          <span class="grow"></span>
          ${sgdb && ra ? '' : '<button class="ghost" data-setup="later" data-wait>Fazer depois</button>'}
          <button class="${sgdb && ra ? 'primary' : ''}" data-setup="done" data-wait>${sgdb && ra ? 'Pronto' : 'Concluir'}</button>
        </div>
      </div>
    </div>`;
  $('#setup').querySelectorAll('[data-setup]').forEach((el) => el.addEventListener('click', () => setupAct(el.dataset.setup, el)));
  $('#setup').querySelectorAll('[data-setup-link]').forEach((el) =>
    el.addEventListener('click', () => call('open_link', { url: el.dataset.setupLink })));
  setupButtons();
}

function setupButtons() {
  $('#setup').querySelectorAll('[data-wait]').forEach((b) => (b.disabled = setupWait > 0));
  const bar = $('#setup .tour-wait');
  if (bar) bar.hidden = setupWait <= 0;
}

function openSetup() {
  setupResult = { sgdb: null, ra: null };
  $('#setup').hidden = false;
  popIn($('#setup'));
  clearInterval(setupTimer);
  setupWait = SETUP_WAIT;
  setupTimer = setInterval(() => {
    setupWait -= 1;
    if (setupWait <= 0) clearInterval(setupTimer);
    setupButtons();
  }, 1000);
  renderSetup();
  const card = $('#setup .tour-card');
  if (card) card.focus();
}

function closeSetup() {
  if (setupWait > 0) return;
  $('#setup').hidden = true;
  render();
}

// A new SteamGridDB key: every game without a cover is looked up again, at once.
// Games looked up before keys existed are asked again, on their page and in the background; so
// are the Comunidade pictures taken from a README (get_community starts that search).
function refreshAllCovers() {
  for (const id of Object.keys(metaCache)) if (!metaCache[id].cached) delete metaCache[id];
  coverTried.clear();
  coversInBackground();
  invoke('get_community', { force: false }).then(takeCommunity).catch(() => {});
}

async function setupAct(what, el) {
  if (what === 'later' || what === 'done') return closeSetup();
  el.disabled = true;
  if (what === 'sgdb') {
    const key = $('#setup-sgdb').value.trim();
    if (!key) {
      setupResult.sgdb = [{ ok: false, message: 'Cole a chave no campo primeiro.' }];
    } else {
      try {
        setupResult.sgdb = await invoke('set_api_keys', { steamgriddb: key, igdbClientId: '', igdbClientSecret: '', clear: false });
        settings = await invoke('get_settings');
        invoke('set_ui_language', { lang: i18n.lang }).catch(() => {});
        if (settings.has_steamgriddb) {
          refreshAllCovers();
          toast('Chave guardada. Buscando as capas de todos os jogos…');
        }
      } catch (e) {
        setupResult.sgdb = [{ ok: false, message: String(e) }];
      }
    }
  } else if (what === 'ra') {
    try {
      const message = await invoke('set_ra_account', { user: $('#setup-ra-user').value, key: $('#setup-ra-key').value, clear: false });
      setupResult.ra = [{ ok: true, message }];
    } catch (e) {
      setupResult.ra = [{ ok: false, message: String(e) }];
    }
    await loadProfiles();
    for (const id of Object.keys(raCache)) delete raCache[id];
  }
  renderSetup();
}

// The notice on top of the library while a key is missing.
function setupHintHtml() {
  if (!('has_steamgriddb' in settings) || !profiles || !setupMissing()) return '';
  try {
    const later = Number(localStorage.getItem(SETUP_SNOOZE) || 0);
    if (Date.now() - later < 3 * 86_400_000) return '';
  } catch { /* shown */ }
  const missing = [!settings.has_steamgriddb && 'as capas (SteamGridDB)', !raLinked() && 'as conquistas (RetroAchievements)'].filter(Boolean);
  return `
    <div><b>Deixe a sua biblioteca completa</b>
      <p class="muted">Falta pôr a chave grátis para ${missing.join(' e ')}. São uns minutos, uma vez só.</p></div>
    <div class="row"><button class="primary small" data-hint="open">Configurar agora</button>
      <button class="ghost small" data-hint="later">Agora não</button></div>`;
}

function renderSetupHint(show) {
  const el = $('#setup-hint');
  if (!el) return;
  const html = show ? setupHintHtml() : '';
  el.hidden = !html;
  el.innerHTML = html;
  el.querySelectorAll('[data-hint]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.hint === 'open') return openSetup();
    try { localStorage.setItem(SETUP_SNOOZE, String(Date.now())); } catch { /* shown again */ }
    renderSetupHint(false);
  }));
}

function tourSeen() {
  try { return localStorage.getItem(TOUR_SEEN) === '1'; } catch { return true; }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#tour').hidden) closeTour();
  else if (e.key === 'Escape' && !$('#setup').hidden) closeSetup();
});
$('#btn-setup').addEventListener('click', openSetup);

$('#btn-profile').addEventListener('click', () => (profiles ? whoOpen() : openProfiles()));
$('#btn-settings').addEventListener('click', async () => {
  settings = await call('get_settings');
  keyResults = null;
  backupSettings = await call('get_backup_settings');
  achSettings = await call('get_achievement_settings');
  openId = '__settings';
  render();
  fpsMessage = null;
  fpsStatus = await invoke('fps_status').catch(() => null);
  if (openId === '__settings') render();
  if (!pcInfo) {
    try { pcInfo = await invoke('get_pc_info', { refresh: false }); } catch { /* the box says it is loading */ }
    if (openId === '__settings') render();
  }
});

let appUpdating = false;

// The bar on top when GitHub has a newer Shelfport. "Atualizar agora" downloads it here,
// closes Shelfport, installs and opens it again; "Ver novidades" opens the release page.
async function checkAppUpdate() {
  if (appUpdating) return;
  try {
    const u = await invoke('check_app_update');
    if (!u) return;
    const bar = $('#app-update');
    bar.innerHTML = `<span id="app-update-text">O Shelfport <b>${esc(u.version.replace(/^v/, ''))}</b> chegou.</span>
      ${u.can_install ? '<button class="primary small" data-up="install">Atualizar agora</button>' : ''}
      <button class="${u.can_install ? 'ghost' : 'primary'} small" data-up="page">${u.can_install ? 'Ver novidades' : 'Baixar'}</button>`;
    bar.hidden = false;
    bar.querySelector('[data-up="page"]').addEventListener('click', () => call('open_app_update', { url: u.url }));
    const install = bar.querySelector('[data-up="install"]');
    if (install) install.addEventListener('click', () => installAppUpdate(install));
  } catch { /* offline */ }
}

async function installAppUpdate(btn) {
  appUpdating = true;
  btn.disabled = true;
  $('#app-update-text').textContent = 'Baixando a versão nova…';
  try {
    await invoke('install_app_update');
    $('#app-update-text').textContent = 'Instalando. O Shelfport fecha e abre de novo sozinho.';
  } catch (e) {
    appUpdating = false;
    btn.disabled = false;
    $('#app-update-text').textContent = 'A atualização não terminou.';
    toast(String(e), true);
  }
}

listen('app-update-progress', (e) => {
  const { got, total } = e.payload;
  const el = $('#app-update-text');
  if (el && total) el.textContent = `Baixando a versão nova… ${Math.min(100, Math.round((got / total) * 100))}%`;
});

// Shelfport stays open for days in Modo TV: GitHub is asked again every 6 hours.
setInterval(() => { if ($('#app-update').hidden) checkAppUpdate(); }, 6 * 3600 * 1000);

// Keeps "Jogando há …" current.
setInterval(() => {
  // Not on the covers page: it would erase addresses being typed.
  if (openId !== '__covers' && games.some((g) => g.status === 'running')) render();
}, 20000);

// Show the library at once, then ask GitHub for new versions in the background.
invoke('get_settings').then((s) => { settings = s; render(); coversInBackground(); }).catch(() => {});
checkAppUpdate();

refresh()
  .then(async () => {
    const pending = await invoke('take_pending_open');
    if (pending) openGame(pending);
    await loadProfiles();
    // A shortcut opening a game skips the question: it is already clear who is playing.
    if (!pending && profiles && profiles.ask_on_start && profiles.list.length > 1) whoOpen();
    else {
      if (!pending) profileReady();
      startingUp = false;
      if (!pending && !tourSeen()) openTour();
    }
  })
  .then(() => invoke('check_updates').then((list) => { games = list; render(); }).catch(() => {}));

// ---- Testar controle: buttons, sticks and triggers live (Gamepad API), battery (XInput) ----

// The controller is drawn here (no maker's art). Elements carry data-b = the button's index in
// the standard Gamepad mapping, so pressing lights them.
const PADTEST_LABELS = {
  xbox: ['A', 'B', 'X', 'Y'],
  playstation: ['✕', '○', '□', '△'],
  nintendo: ['B', 'A', 'Y', 'X'],
};
const PADTEST_EXIT = 1500;          // holding Back/B this long leaves the screen
let padtestOn = false;
let padtestStatus = null;           // get_pad_status
let padtestTimer = null;
let padtestBack = 0;                // when Back started being held
let padtestFam = null;
let padtestRumble = 0;

// LT/RT, which PAD_NAMES does not have.
function padNameFor(fam, which) {
  const more = { playstation: { lt: 'L2', rt: 'R2' }, nintendo: { lt: 'ZL', rt: 'ZR' }, xbox: { lt: 'LT', rt: 'RT' } };
  return (more[fam] && more[fam][which]) || PAD_NAMES[fam || 'xbox'][which];
}

function padtestSvg(fam) {
  const [a, b, x, y] = PADTEST_LABELS[fam] || PADTEST_LABELS.xbox;
  // PlayStation's symbols are drawn as shapes: as text, □ and ○ come out too small.
  const shapes = {
    '✕': (cx, cy) => `<path d="M${cx - 5} ${cy - 5}l10 10M${cx + 5} ${cy - 5}l-10 10"/>`,
    '○': (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="5.5"/>`,
    '□': (cx, cy) => `<rect x="${cx - 5}" y="${cy - 5}" width="10" height="10"/>`,
    '△': (cx, cy) => `<path d="M${cx} ${cy - 6}l6 10.5h-12z"/>`,
  };
  const face = (i, cx, cy, t) => `<g data-b="${i}"><circle cx="${cx}" cy="${cy}" r="13"/>${shapes[t]
    ? `<g class="pt-shape">${shapes[t](cx, cy)}</g>` : `<text class="pt-face" x="${cx}" y="${cy + 5}">${t}</text>`}</g>`;
  const stick = (side, cx, cy, i) => `
    <g class="pt-stick" data-b="${i}"><circle cx="${cx}" cy="${cy}" r="30"/><circle class="pt-dead" cx="${cx}" cy="${cy}" r="4.5"/>
      <circle class="pt-dot" id="pt-${side}" cx="${cx}" cy="${cy}" r="12"/></g>`;
  const trigger = (side, x0) => `
    <g class="pt-trigger"><rect x="${x0}" y="6" width="76" height="22" rx="7"/><rect class="pt-fill" id="pt-${side}" x="${x0}" y="6" width="0" height="22" rx="7"/>
      <text x="${x0 + 38}" y="21.5">${esc(padNameFor(fam, side))}</text></g>`;
  return `
  <svg class="pt-pad" viewBox="0 0 480 300" role="img" aria-label="Desenho do controle; o que você aperta acende">
    ${trigger('lt', 92)}${trigger('rt', 312)}
    <g data-b="4"><rect x="86" y="36" width="88" height="16" rx="8"/><text x="130" y="48">${esc(padNameFor(fam, 'lb'))}</text></g>
    <g data-b="5"><rect x="306" y="36" width="88" height="16" rx="8"/><text x="350" y="48">${esc(padNameFor(fam, 'rb'))}</text></g>
    <path class="pt-body" d="M122 62H358c46 0 76 28 88 76l20 88c8 38-34 60-62 34l-50-46H136l-50 46c-28 26-70 4-62-34l20-88c12-48 42-76 78-76z"/>
    ${stick('ls', 150, 122, 10)}
    ${stick('rs', 292, 190, 11)}
    <g data-b="12"><rect x="179" y="160" width="18" height="22" rx="3"/></g>
    <g data-b="13"><rect x="179" y="198" width="18" height="22" rx="3"/></g>
    <g data-b="14"><rect x="158" y="181" width="22" height="18" rx="3"/></g>
    <g data-b="15"><rect x="196" y="181" width="22" height="18" rx="3"/></g>
    ${face(0, 332, 148, a)}${face(1, 360, 122, b)}${face(2, 304, 122, x)}${face(3, 332, 96, y)}
    <g data-b="8"><rect x="200" y="112" width="22" height="12" rx="6"/></g>
    <g data-b="9"><rect x="258" y="112" width="22" height="12" rx="6"/></g>
    <g data-b="16"><circle cx="240" cy="86" r="11"/></g>
  </svg>`;
}

const PADTEST_FAMILY = { xbox: 'Controle de Xbox (ou compatível)', playstation: 'Controle de PlayStation', nintendo: 'Controle Nintendo' };
const BATTERY_TEXT = ['acabando', 'fraca', 'média', 'cheia'];

function padtestBattery(p) {
  if (!p.wireless) return 'com fio';
  if (p.battery == null) return 'sem fio (não informa a bateria)';
  const bars = [0, 1, 2].map((i) => `<i${i < p.battery ? ' class="on"' : ''}></i>`).join('');
  return `<span class="pt-batt${p.battery <= 1 ? ' low' : ''}" aria-hidden="true">${bars}</span>bateria ${BATTERY_TEXT[p.battery]}`;
}

function padtestPadsHtml() {
  const s = padtestStatus;
  if (!s) return '<p class="muted">Lendo os controles…</p>';
  if (!s.pads.length) {
    return `<p class="muted">O Windows não vê nenhum controle de Xbox agora. Controles de PlayStation ligados direto não informam
      bateria nem queda; pelo Steam ou pelo DS4Windows, informam.</p>`;
  }
  return `<ul class="pt-list">${s.pads.map((p) => `<li><b>Controle ${p.number}</b><span>${p.guest ? 'convidado do Parsec' : padtestBattery(p)}</span></li>`).join('')}</ul>`;
}

function renderPadtest() {
  const s = padtestStatus;
  $('#padtest').innerHTML = `
    <div class="tour-card padtest-card" role="dialog" aria-modal="true" aria-labelledby="padtest-title" tabindex="-1">
      <h2 id="padtest-title">Testar controle</h2>
      <p class="pt-name" id="pt-name">Aperte qualquer botão do controle.</p>
      <div class="pt-stage" id="pt-stage">${padtestSvg(padtestFam || 'xbox')}</div>
      <div class="pt-read">
        <div><span class="muted">Analógico esquerdo</span><b id="pt-ls-v">0%</b></div>
        <div><span class="muted">Analógico direito</span><b id="pt-rs-v">0%</b></div>
        <div><span class="muted">Gatilhos</span><b id="pt-tr-v">0% e 0%</b></div>
      </div>
      <p class="muted pt-tip">Solte os analógicos: parados, devem ficar perto de 0%. Mais de 10% sem você tocar é folga.
        Apertar os gatilhos faz o controle vibrar.</p>
      <section class="setup-part">
        <h3>Conexão e bateria</h3>
        <div id="pt-pads">${padtestPadsHtml()}</div>
        <label class="check"><input type="checkbox" id="pt-alerts" ${!s || s.alerts ? 'checked' : ''}>
          Avisar por cima do jogo quando o controle cair ou a bateria ficar fraca</label>
        <div class="row"><button class="ghost small" id="pt-sample">Ver aviso de exemplo</button></div>
      </section>
      <div class="tour-nav">
        <div class="pt-exit" aria-hidden="true"><span id="pt-exit"></span></div>
        <div class="row">
          <span class="muted" id="pt-exit-hint">Segure <b>${esc(padName('back'))}</b> para sair</span>
          <span class="grow"></span>
          <button class="primary" id="pt-close">Fechar</button>
        </div>
      </div>
    </div>`;
  $('#pt-close').addEventListener('click', closePadtest);
  $('#pt-sample').addEventListener('click', () => {
    call('test_pad_notice').catch(() => {});
    toast('O aviso aparece no canto da tela, por cima do jogo.');
  });
  $('#pt-alerts').addEventListener('change', (e) => call('set_pad_alerts', { on: e.target.checked }).catch(() => {}));
}

async function padtestRefresh() {
  try { padtestStatus = await invoke('get_pad_status'); } catch { return; }
  const el = $('#pt-pads');
  if (el) el.innerHTML = padtestPadsHtml();
  const box = $('#pt-alerts');
  if (box) box.checked = padtestStatus.alerts;
}

function openPadtest() {
  closeMenus();
  padtestOn = true;
  padtestBack = 0;
  padtestFam = null;
  $('#padtest').hidden = false;
  renderPadtest();
  popIn($('#padtest'));
  $('#padtest .tour-card').focus();
  padtestRefresh();
  clearInterval(padtestTimer);
  padtestTimer = setInterval(padtestRefresh, 2000);
  requestAnimationFrame(padtestFrame);
}

function closePadtest() {
  padtestOn = false;
  clearInterval(padtestTimer);
  $('#padtest').hidden = true;
  // The press that closed it must not count on the page below.
  navPad.held = { back: true, ok: true };
}

// The controller moved last (each one has its own timestamp).
function padtestPad() {
  const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);
  return pads.sort((p, q) => q.timestamp - p.timestamp)[0] || null;
}

function padtestFrame(t) {
  if (!padtestOn) return;
  requestAnimationFrame(padtestFrame);
  const pad = padtestPad();
  if (!pad) return;
  const fam = padFamily(pad);
  if (fam !== padtestFam) {
    padtestFam = fam;
    padKind = fam;
    $('#pt-stage').innerHTML = padtestSvg(fam);
    $('#pt-exit-hint').innerHTML = `Segure <b>${esc(padName('back'))}</b> para sair`;
    const many = navigator.getGamepads().filter(Boolean).length > 1;
    $('#pt-name').textContent = PADTEST_FAMILY[fam] + (many ? ', o último que você mexeu' : '');
  }
  const pressed = (i) => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.1));
  $('#pt-stage').querySelectorAll('[data-b]').forEach((g) => g.classList.toggle('on', pressed(Number(g.dataset.b))));
  const stick = (side, x, y) => {
    $(`#pt-${side}`).style.transform = `translate(${(x * 20).toFixed(1)}px, ${(y * 20).toFixed(1)}px)`;
    const off = Math.min(100, Math.round(Math.hypot(x, y) * 100));
    const v = $(`#pt-${side}-v`);
    v.textContent = `${off}%`;
  };
  stick('ls', pad.axes[0] || 0, pad.axes[1] || 0);
  stick('rs', pad.axes[2] || 0, pad.axes[3] || 0);
  const lt = pad.buttons[6] ? pad.buttons[6].value : 0;
  const rt = pad.buttons[7] ? pad.buttons[7].value : 0;
  $('#pt-lt').setAttribute('width', (76 * lt).toFixed(1));
  $('#pt-rt').setAttribute('width', (76 * rt).toFixed(1));
  $('#pt-tr-v').textContent = `${Math.round(lt * 100)}% e ${Math.round(rt * 100)}%`;
  if ((lt > 0.05 || rt > 0.05) && t >= padtestRumble) {
    padtestRumble = t + 110;
    try {
      if (pad.vibrationActuator) pad.vibrationActuator.playEffect('dual-rumble', { duration: 140, strongMagnitude: lt, weakMagnitude: rt });
    } catch { /* no rumble */ }
  }
  // Leaving with the controller: hold Back, as every press here is a test.
  const back = pressed(fam === 'nintendo' ? 0 : 1);
  if (!back) padtestBack = 0;
  else if (!padtestBack) padtestBack = t;
  const held = padtestBack ? Math.min(1, (t - padtestBack) / PADTEST_EXIT) : 0;
  $('#pt-exit').style.width = `${held * 100}%`;
  if (held >= 1) closePadtest();
}

$('#btn-padtest').addEventListener('click', openPadtest);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && padtestOn) closePadtest();
});

// A controller that dropped or is low, told while Shelfport is on screen too.
listen('pad-alert', (e) => {
  toast(`${e.payload.title}. ${e.payload.description}`, e.payload.kind === 'pad');
  if (padtestOn) padtestRefresh();
});

// ---- Instalar ports: the showcase (a featured port, consoles, shelves) and the facts sheet ----

// The catalog's verified ports lead; the Comunidade fills the shelves. Searching shows the plain
// grid of the catalog, as before.
const portFacts = {};          // repo -> facts sheet | 'loading' | 'error'
let savedFacts = null;         // repo -> sheet already on disk (saved_port_facts), for the shelves
let showcaseAt = 0;            // featured port shown
let showcaseTimer = null;
const SHOWCASE_EVERY = 7000;

const numberPt = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  : n >= 1e4 ? `${Math.round(n / 1e3).toLocaleString('pt-BR')} mil`
  : n.toLocaleString('pt-BR'));
const datePt = (unix) => (unix ? new Date(unix * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function agoPt(unix) {
  if (!unix) return '—';
  const days = Math.floor((Date.now() / 1000 - unix) / 86400);
  if (days < 1) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 31) return `há ${days} dias`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return months === 1 ? 'há 1 mês' : `há ${months} meses`;
  const years = Math.floor(days / 365);
  return years === 1 ? 'há 1 ano' : `há ${years} anos`;
}

function loadFacts(repo) {
  if (!repo || portFacts[repo]) return;
  portFacts[repo] = 'loading';
  invoke('port_facts', { repo })
    .then((f) => { portFacts[repo] = f; })
    .catch(() => { portFacts[repo] = 'error'; })
    .finally(() => {
      const here = openId && (openId === `c:${repo}` || (games.find((g) => g.id === openId) || {}).repo === repo);
      if (here) render();
    });
}

function showcasePorts() {
  return games.filter((g) => g.kind === 'port').sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

function showcaseStats(repo) {
  const f = (portFacts[repo] && typeof portFacts[repo] === 'object' && portFacts[repo]) || (savedFacts && savedFacts[repo]);
  if (!f) return '';
  return [f.stars ? `★ ${numberPt(f.stars)}` : '', f.downloads ? `${numberPt(f.downloads)} downloads` : '',
    f.latest_published ? `versão nova ${agoPt(f.latest_published)}` : ''].filter(Boolean).join(' · ');
}

function showcaseHero(list) {
  if (!list.length) return '';
  const g = list[showcaseAt % list.length];
  const art = realArt(g) || g.cover;
  const stats = g.repo ? showcaseStats(g.repo) : '';
  return `
    <section class="sc-hero" aria-roledescription="carrossel" aria-label="Ports verificados">
      <div class="sc-hero-art">${art ? `<img src="${art}" alt="">` : `<span class="sc-hero-blank" aria-hidden="true">${esc(g.title)}</span>`}</div>
      <div class="sc-hero-card">
        <span class="sc-kicker">Verificado pelo Shelfport</span>
        <h2>${esc(g.title)}</h2>
        <p>Port <b>${esc(g.port_name)}</b>, de ${esc(g.port_authors)}. Instala com um clique e confere os arquivos da sua cópia.</p>
        <div class="sc-hero-meta"><span class="chip family">${esc(g.family)}</span>${stats ? `<span class="muted">${stats}</span>` : ''}</div>
        <div class="row">
          <button class="primary" data-sc="open" data-id="${esc(g.id)}">${g.in_library ? 'Abrir na biblioteca' : 'Ver o port'}</button>
        </div>
      </div>
      <div class="sc-dots" role="tablist">${list.map((x, i) => `<button role="tab" aria-selected="${i === showcaseAt % list.length}"
        aria-label="${esc(x.title)}" data-sc="dot" data-i="${i}"></button>`).join('')}</div>
    </section>`;
}

function shelfCard(x, rank) {
  const num = rank ? `<span class="sc-rank" aria-hidden="true">${rank}</span>` : '';
  if (x.game) {
    const g = x.game;
    return `<button class="sc-card" data-sc="open" data-id="${esc(g.id)}">${num}${coverHtml(g)}
      <span class="sc-name">${esc(g.title)}</span>
      <span class="sc-sub">${g.in_library ? 'Na biblioteca' : `Port ${esc(g.port_name)}`}</span>
      <span class="chip family">${esc(g.family)}</span></button>`;
  }
  const i = x.item;
  return `<button class="sc-card" data-sc="repo" data-repo="${esc(i.repo)}">${num}${communityCover(i)}
    <span class="sc-name">${esc(i.game || i.name)}</span>
    <span class="sc-sub">${esc(i.game && i.game !== i.name ? i.name : i.repo.split('/')[0])}${i.stars != null ? ` · ★ ${numberPt(i.stars)}` : ''}</span>
    ${i.console ? `<span class="chip family">${esc(i.console)}</span>` : ''}</button>`;
}

function shelf(title, note, cards, more) {
  if (!cards.length) return '';
  return `
    <section class="sc-shelf">
      <div class="sc-shelf-head"><h2>${title}</h2>${more || ''}</div>
      ${note ? `<p class="muted">${note}</p>` : ''}
      <div class="sc-row">${cards.join('')}</div>
    </section>`;
}

function renderShowcase() {
  const box = $('#showcase');
  box.hidden = false;
  $('#grid')._shelf = null;
  $('#grid').innerHTML = '';
  $('#empty').hidden = true;
  $('#tagbar').innerHTML = '';
  if (!communityData && !communityLoading && !communityAsked) {
    communityAsked = true;
    loadCommunity(false).catch(() => {});
  }
  if (!communityArt) loadCommunityArt();
  if (!savedFacts) {
    savedFacts = {};
    invoke('saved_port_facts').then((f) => { savedFacts = f || {}; if (tab === 'discover' && !openId) render(); }).catch(() => {});
  }
  const ports = showcasePorts();
  ports.forEach((g) => g.repo && loadFacts(g.repo));
  const items = (communityData && communityData.items.filter((i) => !i.catalog_id)) || [];
  const consoles = {};
  items.forEach((i) => { if (i.console) consoles[i.console] = (consoles[i.console] || 0) + 1; });
  const consoleChips = Object.entries(consoles).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const popular = items.filter((i) => i.stars).sort((a, b) => b.stars - a.stars).slice(0, 10);
  const picked = items.filter((i) => i.recommended).slice(0, 12);
  const fresh = items.filter((i) => i.pushed).sort((a, b) => b.pushed - a.pushed).slice(0, 12);
  const born = items.filter(isNewPort).sort((a, b) => b.created - a.created).slice(0, 12);
  const all = items.length ? `<button class="link" data-sc="community">Ver os ${items.length} da Comunidade</button>` : '';
  box.innerHTML = `
    ${showcaseHero(ports)}
    ${consoleChips.length ? `<nav class="sc-consoles" aria-label="Consoles na Comunidade">${consoleChips.map(([c, n]) =>
      `<button data-sc="console" data-console="${esc(c)}"><span>${esc(c)}</span><span class="count">${n}</span></button>`).join('')}</nav>` : ''}
    ${shelf('Verificados pelo Shelfport', 'Instalação com um clique: o Shelfport baixa da página oficial e confere os arquivos da sua cópia.',
      ports.map((g) => shelfCard({ game: g })))}
    ${shelf('Mais populares na Comunidade', 'Pelas estrelas no GitHub. Ports da Comunidade não são verificados pelo Shelfport.',
      popular.map((i, n) => shelfCard({ item: i }, n + 1)), all)}
    ${shelf('Recomendados pela lista', 'Os mais fáceis de usar, segundo a lista awesome-unofficial-pc-ports.', picked.map((i) => shelfCard({ item: i })))}
    ${shelf('Novos na Comunidade', 'Criados no GitHub nas últimas duas semanas. Muitos ainda estão no começo.', born.map((i) => shelfCard({ item: i })))}
    ${shelf('Atualizados há pouco', '', fresh.map((i) => shelfCard({ item: i })))}
    ${!items.length && communityLoading ? '<p class="muted">Buscando os ports da Comunidade no GitHub…</p>' : ''}`;
  box.querySelectorAll('[data-sc]').forEach((el) => el.addEventListener('click', () => showcaseAct(el)));
  box.querySelectorAll('.sc-card').forEach((el) => {
    const img = el.querySelector('img');
    if (!img) return;
    el.addEventListener('mouseenter', () => setFocusArt(img.src));
    el.addEventListener('focus', () => setFocusArt(img.src));
  });
  box.onmouseleave = () => setFocusArt(null);
  showcaseSchedule(ports.length);
}

function showcaseAct(el) {
  const what = el.dataset.sc;
  if (what === 'open') return openGame(el.dataset.id);
  if (what === 'repo') return openGame('c:' + el.dataset.repo);
  if (what === 'dot') {
    showcaseAt = Number(el.dataset.i);
    return showcaseSwap();
  }
  if (what === 'community' || what === 'console') {
    tab = 'community';
    tagFilter = what === 'console' ? el.dataset.console : null;
    search = '';
    $('#search').value = '';
    render();
  }
}

// Only the featured part changes, crossfading; the shelves stay where they are.
function showcaseSwap() {
  const old = $('#showcase .sc-hero');
  if (!old) return;
  const ports = showcasePorts();
  const tmp = document.createElement('div');
  tmp.innerHTML = showcaseHero(ports);
  const hero = tmp.firstElementChild;
  hero.classList.add('sc-in');
  old.replaceWith(hero);
  hero.querySelectorAll('[data-sc]').forEach((el) => el.addEventListener('click', () => showcaseAct(el)));
  showcaseSchedule(ports.length);
}

function showcaseSchedule(n) {
  clearTimeout(showcaseTimer);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (n < 2 || still) return;
  showcaseTimer = setTimeout(() => {
    const hero = $('#showcase .sc-hero');
    if (!hero || $('#showcase').hidden || openId) return;
    // Not while it is being looked at or chosen with the controller.
    if (hero.matches(':hover') || hero.contains(document.activeElement)) return showcaseSchedule(n);
    showcaseAt = (showcaseAt + 1) % n;
    showcaseSwap();
  }, SHOWCASE_EVERY);
}

// The facts sheet beside a port's page. `needs`: what the player brings (catalog ports).
function factsHtml(repo, needs, gone = null) {
  if (!repo) return '';
  // The project left GitHub (decisão 108): no numbers to read and no page to open there.
  if (gone) {
    return `
    <aside class="facts" aria-label="Ficha do port">
      ${needs ? `<div class="facts-needs"><b>Você fornece</b><p>${esc(needs)}</p></div>` : ''}
      <p class="muted">${gone.blocked ? 'O GitHub bloqueou a página do projeto: não há mais números nem versões para ver por lá.' : 'A página do projeto saiu do GitHub: não há mais números nem versões para ver por lá.'}</p>
    </aside>`;
  }
  loadFacts(repo);
  const f = portFacts[repo];
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  let rows = '';
  if (f === 'loading') rows = '<p class="muted">Lendo os números no GitHub…</p>';
  else if (f === 'error' || !f) rows = '<p class="muted">Não deu para ler os números no GitHub agora.</p>';
  else {
    rows = `<dl>
      ${row('Versão', f.latest_tag ? esc(versionLabel(f.latest_tag)) : 'nenhuma publicada')}
      ${row('Última versão', f.latest_published ? `${agoPt(f.latest_published)}` : '')}
      ${row('Tamanho', f.latest_size ? `${Math.max(1, Math.round(f.latest_size / 1048576))} MB` : '')}
      ${row('Downloads', f.releases ? numberPt(f.downloads) : '')}
      ${row('Estrelas', numberPt(f.stars))}
      ${row('Versões', f.releases ? String(f.releases) : '')}
      ${row('Primeira versão', f.first_release ? datePt(f.first_release) : '')}
      ${row('Problemas abertos', numberPt(f.open_issues))}
      ${row('Licença', f.license ? esc(f.license) : 'não informada')}
    </dl>
    <p class="muted fact-note">Do GitHub do projeto, ${agoPt(f.fetched_at) === 'hoje' ? 'lido hoje' : `lido ${agoPt(f.fetched_at)}`}.</p>`;
  }
  return `
    <aside class="facts" aria-label="Ficha do port">
      ${needs ? `<div class="facts-needs"><b>Você fornece</b><p>${esc(needs)}</p></div>` : ''}
      ${rows}
      <div class="facts-links">
        <button class="ghost small" data-fact="page" data-repo="${esc(repo)}">Ver no GitHub</button>
        <button class="ghost small" data-fact="releases" data-repo="${esc(repo)}">Todas as versões</button>
        <button class="ghost small" data-fact="issue" data-repo="${esc(repo)}">Relatar um problema</button>
      </div>
    </aside>`;
}

// Release notes, written in Markdown by each project: shown as plain text with its headings,
// lists and links' words, never as HTML from the project.
function notesText(body) {
  return esc(body)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*(.+)$/gm, '<b>$1</b>')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^&gt;\s?/gm, '')
    .replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/g, '')
    .replace(/\n{3,}/g, '\n\n');
}

function notesBox(repo) {
  const f = portFacts[repo];
  if (!f || typeof f !== 'object' || !f.notes.length) return '';
  return `
    <div class="box notes">
      <h3>O que mudou</h3>
      ${f.notes.map((n, i) => `
        <details ${i === 0 ? 'open' : ''}>
          <summary><b>${esc(versionLabel(n.tag))}</b><span class="muted">${datePt(n.published)}</span></summary>
          <div class="note-body">${n.body ? notesText(n.body) : '<span class="muted">Sem notas nesta versão.</span>'}</div>
        </details>`).join('')}
    </div>`;
}

$('#detail').addEventListener('click', (e) => {
  const el = e.target.closest('[data-fact]');
  if (!el) return;
  const repo = el.dataset.repo;
  const url = { page: `https://github.com/${repo}`, releases: `https://github.com/${repo}/releases`, issue: `https://github.com/${repo}/issues` }[el.dataset.fact];
  if (url) call('open_link', { url });
});

// ---- Modo TV: quick filters, Surpreenda-me and finding a game with the controller ----

const DAY = 86400;
// Played an hour or more, then left for 45 days: worth picking up again.
const isResume = (g) => (g.total_seconds || 0) >= 3600 && g.last_played && Date.now() / 1000 - g.last_played > 45 * DAY;
// In the library and never opened.
const isWaiting = (g) => !g.last_played && !(g.total_seconds > 0);

// LT / RT go through these in Jogos, Ports and Emulados.
const TV_FILTERS = [
  ['todos', 'Todos', () => true],
  ['favoritos', 'Favoritos', (g) => g.favorite],
  ['recentes', 'Recentes', (g) => g.last_played && Date.now() / 1000 - g.last_played < 30 * DAY],
  ['retomar', 'Para retomar', isResume],
  ['esperando', 'Nunca jogados', isWaiting],
];
let tvFilter = 0;

function tvFiltered(list) {
  const [key, , keep] = TV_FILTERS[tvFilter];
  const out = list.filter(keep);
  if (key === 'recentes') out.sort((a, b) => (b.last_played || 0) - (a.last_played || 0));
  if (key === 'retomar') out.sort((a, b) => (b.total_seconds || 0) - (a.total_seconds || 0));
  return out;
}

function tvFiltersHtml() {
  if (!TV_PLAYABLE.includes(TV_SECTIONS[tvSection][0])) return '';
  const k = (p, kb) => `<span class="tv-key">${padKind !== null ? padName(p) : kb}</span>`;
  return `<nav class="tv-filters" aria-label="Filtros">${k('lt', 'Z')}${TV_FILTERS.map(([key, label], i) =>
    `<span class="tv-filter${i === tvFilter ? ' on' : ''}" data-filter="${i}">${label}</span>`).join('')}${k('rt', 'C')}</nav>`;
}

function tvFilterStep(step) {
  const s = TV_SECTIONS[tvSection][0];
  if (!TV_PLAYABLE.includes(s)) return;
  tvFilter = (tvFilter + step + TV_FILTERS.length) % TV_FILTERS.length;
  TV_PLAYABLE.forEach((k) => { tvSel[k] = 0; });
  tvSound('section');
  renderTv();
}

// ---- Surpreenda-me: covers flick past and stop on a game ----

let tvSurprise = null;   // { pool, at, rolling, timer }

function tvSurprisePool() {
  const s = TV_SECTIONS[tvSection][0];
  const games = TV_PLAYABLE.includes(s) ? tvItems().map((x) => x.game) : tvGames();
  return games.filter((g) => g && g.status === 'ready');
}

function tvSurpriseOpen() {
  const pool = tvSurprisePool();
  if (!pool.length) {
    toast('Nenhum jogo pronto para jogar neste filtro.', true);
    return;
  }
  clearTimeout(tvSurprise && tvSurprise.timer);
  tvSurprise = { pool, at: Math.floor(Math.random() * pool.length), rolling: true, timer: null };
  renderTv();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || pool.length === 1;
  const steps = still ? 0 : 18 + Math.floor(Math.random() * 6);
  let n = 0;
  const tick = () => {
    if (!tvSurprise) return;
    if (n >= steps) {
      tvSurprise.rolling = false;
      tvSound('ok');
      tvRumble();
      tvSurprisePaint();
      return;
    }
    n += 1;
    tvSurprise.at = (tvSurprise.at + 1 + Math.floor(Math.random() * Math.max(1, pool.length - 1))) % pool.length;
    tvSound('move');
    tvSurprisePaint();
    // Slows down to a stop, like a wheel.
    tvSurprise.timer = setTimeout(tick, 40 + n * n * 0.45);
  };
  tick();
}

function tvSurprisePaint() {
  const el = $('#tv-surprise');
  if (!el || !tvSurprise) return;
  const g = tvSurprise.pool[tvSurprise.at];
  const k = (p, kb) => `<b>${padKind !== null ? padName(p) : kb}</b>`;
  el.className = `tv-surprise${tvSurprise.rolling ? ' rolling' : ' landed'}`;
  el.innerHTML = `
    <div class="tv-surprise-card">
      <p class="tv-fam">${tvSurprise.rolling ? 'Sorteando…' : 'Que tal jogar'}</p>
      <div class="tv-surprise-cover">${g.cover ? `<img src="${g.cover}" alt="">` : `<span class="tv-name">${esc(g.title)}</span>`}</div>
      <h2>${esc(g.title)}</h2>
      <p class="tv-sub">${tvSurprise.rolling ? '' : g.last_played ? `${playTime(g.total_seconds)} jogados · última vez ${daysAgo(g.last_played)}` : 'Você ainda não jogou este.'}</p>
      ${tvSurprise.rolling ? '' : `<div class="tv-surprise-keys">
        <span data-sp="ok">${k('ok', 'Enter')} Jogar</span><span data-sp="details">${k('y', 'I')} Detalhes</span>
        <span data-sp="again">${k('x', 'R')} Sortear de novo</span><span data-sp="back">${k('back', 'Esc')} Voltar</span></div>`}
    </div>`;
  el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => tvSurpriseAct(b.dataset.sp)));
}

function tvSurpriseAct(what) {
  if (!tvSurprise || tvSurprise.rolling) return;
  const g = tvSurprise.pool[tvSurprise.at];
  if (what === 'again') return tvSurpriseOpen();
  tvSurprise = null;
  if (what === 'ok') {
    tvSound('ok');
    invoke('play', { id: g.id }).then(async () => setGame(await invoke('get_game', { id: g.id }))).catch((e) => toast(String(e), true));
    renderTv();
  } else if (what === 'details') {
    tvLeaveTo(() => openGame(g.id));
  } else {
    tvSound('back');
    renderTv();
  }
}

// ---- Buscar um jogo: a keyboard on the screen, results as you type ----

const TV_KEYS = [
  'abcdefghij'.split(''),
  'klmnopqrst'.split(''),
  'uvwxyz0123'.split(''),
  ['4', '5', '6', '7', '8', '9', ':', '-', "'", '&'],
  ['espaço', 'apagar', 'limpar', 'ir'],
];
let tvSearch = null;     // { text, row, col, pick }
let tvViewSince = 0;     // when View started being held

function tvSearchResults() {
  if (!tvSearch) return [];
  const words = plainText(tvSearch.text).split(/\s+/).filter(Boolean);
  const all = tvGames();
  if (!words.length) return all.slice(0, 6);
  return all.filter((g) => {
    const hay = plainText(`${g.title} ${g.port_name || ''} ${g.family || ''}`);
    return words.every((w) => hay.includes(w));
  }).slice(0, 6);
}

function plainText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function tvSearchOpen() {
  if (tvSearch) return;
  tvSearch = { text: '', row: 0, col: 0, pick: 0 };
  tvSound('section');
  renderTv();
}

function tvSearchPaint() {
  const el = $('#tv-search');
  if (!el || !tvSearch) return;
  const res = tvSearchResults();
  tvSearch.pick = Math.max(0, Math.min(tvSearch.pick, res.length - 1));
  const k = (p, kb) => `<b>${padKind !== null ? padName(p) : kb}</b>`;
  el.innerHTML = `
    <div class="tv-search-box">
      <div class="tv-search-field">${esc(tvSearch.text) || '<span class="muted">Digite o nome do jogo</span>'}<span class="tv-caret"></span></div>
      <div class="tv-search-body">
        <div class="tv-keys">${TV_KEYS.map((row, r) => `<div class="tv-keyrow${r === TV_KEYS.length - 1 ? ' wide' : ''}">${row.map((key, c) =>
          `<span class="tv-k${r === tvSearch.row && c === tvSearch.col ? ' on' : ''}" data-k="${r}:${c}">${esc(key)}</span>`).join('')}</div>`).join('')}</div>
        <ol class="tv-results">${res.length ? res.map((g, i) => `
          <li class="${i === tvSearch.pick ? 'on' : ''}" data-r="${i}">
            ${g.cover ? `<img src="${g.cover}" alt="">` : '<span class="tv-results-blank"></span>'}<span>${esc(g.title)}</span></li>`).join('')
          : '<li class="none">Nenhum jogo com esse nome.</li>'}</ol>
      </div>
      <div class="tv-search-keys">
        <span>${padKind !== null ? `${k('ok', '')} Tecla` : 'Digite no teclado'}</span><span>${k('back', 'Backspace')} Apagar</span>
        <span>${k('lb', '↑')} ${k('rb', '↓')} Escolher jogo</span><span>${k('menu', 'Enter')} Ir para o jogo</span><span>${k('view', 'Esc')} Fechar</span>
      </div>
    </div>`;
  el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const [r, c] = b.dataset.k.split(':').map(Number);
    tvSearch.row = r; tvSearch.col = c;
    tvSearchKey();
  }));
  el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { tvSearch.pick = Number(b.dataset.r); tvSearchGo(); }));
}

function tvSearchType(ch) {
  if (tvSearch.text.length >= 40) return;
  tvSearch.text += ch;
  tvSearch.pick = 0;
  tvSearchPaint();
}

function tvSearchBack() {
  if (!tvSearch.text) return tvSearchClose();
  tvSearch.text = tvSearch.text.slice(0, -1);
  tvSearch.pick = 0;
  tvSearchPaint();
}

function tvSearchKey() {
  const key = TV_KEYS[tvSearch.row][tvSearch.col];
  tvSound('move');
  if (key === 'espaço') tvSearchType(' ');
  else if (key === 'apagar') tvSearchBack();
  else if (key === 'limpar') { tvSearch.text = ''; tvSearchPaint(); }
  else if (key === 'ir') tvSearchGo();
  else tvSearchType(key);
}

function tvSearchMove(dx, dy) {
  const rows = TV_KEYS.length;
  if (dy) {
    const from = TV_KEYS[tvSearch.row].length;
    tvSearch.row = (tvSearch.row + dy + rows) % rows;
    const to = TV_KEYS[tvSearch.row].length;
    tvSearch.col = Math.min(to - 1, Math.round((tvSearch.col / Math.max(1, from - 1)) * (to - 1)));
  }
  if (dx) {
    const n = TV_KEYS[tvSearch.row].length;
    tvSearch.col = (tvSearch.col + dx + n) % n;
  }
  tvSound('move');
  tvSearchPaint();
}

function tvSearchPick(step) {
  const n = tvSearchResults().length;
  if (!n) return;
  tvSearch.pick = (tvSearch.pick + step + n) % n;
  tvSound('move');
  tvSearchPaint();
}

// The game chosen lands on the row of Jogos, chosen, with the filter set back to Todos.
function tvSearchGo() {
  const g = tvSearchResults()[tvSearch.pick];
  if (!g) return;
  tvSearch = null;
  tvFilter = 0;
  tvSection = 0;
  const i = tvItems().findIndex((x) => x.game && x.game.id === g.id);
  tvSel.jogos = Math.max(0, i);
  tvSound('ok');
  renderTv();
}

function tvSearchClose() {
  tvSearch = null;
  tvSound('back');
  renderTv();
}

function tvOverlayHtml() {
  if (tvSearch) return '<div class="tv-search" id="tv-search" role="dialog" aria-label="Buscar um jogo"></div>';
  if (tvSurprise) return '<div class="tv-surprise" id="tv-surprise" role="dialog" aria-label="Surpreenda-me"></div>';
  return '';
}

// The controller while a layer is open on the TV; true when the press was theirs.
function tvOverlayPad(e, p, t) {
  if (tvSearch) {
    if (e.dx || e.dy) tvSearchMove(e.dx, e.dy);
    if (e.ok) tvSearchKey();
    if (e.back) tvSearchBack();
    if (e.x) tvSearchType(' ');
    if (e.lb) tvSearchPick(-1);
    if (e.rb) tvSearchPick(1);
    if (e.menu) tvSearchGo();
    if (e.view || e.l3) tvSearchClose();
    return true;
  }
  if (tvSurprise) {
    if (e.ok) tvSurpriseAct('ok');
    if (e.y) tvSurpriseAct('details');
    if (e.x) tvSurpriseAct('again');
    if (e.back) tvSurpriseAct('back');
    return true;
  }
  // View held for a moment, or the left stick pressed, opens the search.
  if (p.view) {
    if (!tvViewSince) tvViewSince = t;
    else if (t - tvViewSince > 450) { tvViewSince = Infinity; tvSearchOpen(); return true; }
  } else tvViewSince = 0;
  if (e.l3) { tvSearchOpen(); return true; }
  return false;
}

function tvOverlayKey(e) {
  const k = e.key;
  if (tvSearch) {
    if (k === 'Escape') tvSearchClose();
    else if (k === 'Enter') tvSearchGo();
    else if (k === 'Backspace') tvSearchBack();
    else if (k === 'ArrowUp') tvSearchPick(-1);
    else if (k === 'ArrowDown') tvSearchPick(1);
    else if (k.length === 1) tvSearchType(k.toLowerCase());
    else return false;
    return true;
  }
  if (tvSurprise) {
    const map = { Enter: 'ok', i: 'details', r: 'again', Escape: 'back' };
    if (map[k]) tvSurpriseAct(map[k]);
    return true;
  }
  return false;
}

// ---- Capturas: the game's screenshots and clips already on the PC (captures.rs) ----

const capturesCache = {};    // id -> 'loading' | [capture]
let shotView = null;         // { id, i, url } while a picture is shown big

function capturesBox(g) {
  const list = capturesCache[g.id];
  if (list === undefined) {
    capturesCache[g.id] = 'loading';
    invoke('game_captures', { id: g.id })
      .then((l) => { capturesCache[g.id] = l; })
      .catch(() => { capturesCache[g.id] = []; })
      .finally(() => { if (openId === g.id) render(); });
  }
  const intro = `<p class="muted">Os prints e vídeos que já estão no PC: da Steam, do Xbox Game Bar (Win + Alt + PrtScn) e do app
    da NVIDIA. O Shelfport só lê, não grava nada.</p>`;
  if (!Array.isArray(list)) return `<div class="box"><h3>Capturas</h3>${intro}<p class="muted">Procurando…</p></div>`;
  if (!list.length) {
    return `<div class="box"><h3>Capturas</h3>${intro}
      <p>Nenhuma captura deste jogo ainda. Durante o jogo, aperte <b>F12</b> na Steam ou <b>Win + Alt + PrtScn</b> no Windows.</p></div>`;
  }
  const photos = list.filter((c) => !c.video).length;
  return `
    <div class="box">
      <h3>Capturas <span class="muted">${photos} foto(s) · ${list.length - photos} vídeo(s)</span></h3>
      ${intro}
      <div class="shots">${list.map((c, i) => `
        <button class="shot${c.video ? ' clip' : ''}" data-shot="${i}" title="${esc(c.source)} · ${esc(new Date(c.taken * 1000).toLocaleString('pt-BR'))}">
          ${c.thumb ? `<img src="${c.thumb}" alt="" loading="lazy">` : '<span class="shot-play" aria-hidden="true"></span>'}
          <span class="shot-meta">${c.video ? 'Vídeo · ' : ''}${esc(new Date(c.taken * 1000).toLocaleDateString('pt-BR'))}</span>
        </button>`).join('')}</div>
      <p class="muted">Os vídeos abrem no player do Windows.</p>
      <div class="row"><button class="ghost" data-act="album">Ver as capturas de todos os jogos</button></div>
    </div>`;
}

// ---- Álbum: the captures of every game together. The small pictures are asked for one by one,
// when they come near the screen. ----

let albumAll = null;         // null while searching | [capture with game and title]
let albumGame = '';          // only this game, or every one
const albumThumbs = {};      // path -> data URL
let albumWatch = null;

async function openAlbum() {
  openId = '__album';
  albumAll = null;
  render();
  window.scrollTo(0, 0);
  try {
    albumAll = (await invoke('capture_album')) || [];
  } catch (e) {
    albumAll = [];
    toast(String(e), true);
  }
  if (!albumAll.some((c) => c.game === albumGame)) albumGame = '';
  if (openId === '__album') render();
}

function renderAlbum() {
  // The viewer (shotOpen) walks this list, so it holds what the page shows.
  const list = (albumAll || []).filter((c) => !albumGame || c.game === albumGame);
  capturesCache.__album = list;
  const names = new Map((albumAll || []).map((c) => [c.game, c.title]));
  const month = (c) => { const d = new Date(c.taken * 1000); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  let last = '';
  const shots = list.map((c, i) => {
    const m = month(c);
    const head = m === last ? '' : `${last ? '</div>' : ''}<h3 class="album-month"><span>${MONTHS[new Date(c.taken * 1000).getMonth()]}</span> ${new Date(c.taken * 1000).getFullYear()}</h3><div class="shots">`;
    last = m;
    const when = new Date(c.taken * 1000);
    return `${head}<button class="shot${c.video ? ' clip' : ''}" data-shot="${i}" title="${esc(c.source)} · ${esc(when.toLocaleString('pt-BR'))}">
      ${c.video ? '<span class="shot-play" aria-hidden="true"></span>' : `<img alt="" ${albumThumbs[c.path] ? `src="${albumThumbs[c.path]}"` : `data-thumb="${esc(c.path)}"`}>`}
      <span class="shot-meta"><b translate="no">${esc(c.title)}</b><br>${c.video ? 'Vídeo · ' : ''}${esc(when.toLocaleDateString('pt-BR'))}</span>
    </button>`;
  }).join('');
  let body = '<p class="muted">Procurando…</p>';
  if (albumAll && !albumAll.length) {
    body = '<p>Nenhuma captura dos jogos da sua biblioteca ainda. Durante o jogo, aperte <b>F12</b> na Steam ou <b>Win + Alt + PrtScn</b> no Windows.</p>';
  } else if (albumAll) {
    body = `
      <div class="row album-filter">
        <label for="album-game">Jogo</label>
        <select id="album-game"><option value="">Todos os jogos</option>${[...names].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
          .map(([id, t]) => `<option value="${esc(id)}" ${id === albumGame ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <span class="muted">${list.filter((c) => !c.video).length} foto(s) · ${list.filter((c) => c.video).length} vídeo(s)</span>
      </div>
      ${shots}</div>`;
  }
  $('#detail').innerHTML = `
    <button class="ghost back" data-act="back">← Biblioteca</button>
    <div class="album-page">
      <h2>Álbum</h2>
      <p class="muted">As capturas dos jogos da sua biblioteca que já estão no PC: da Steam, do Xbox Game Bar (Win + Alt + PrtScn) e do app
        da NVIDIA. O Shelfport só lê, não grava nada nessas pastas.</p>
      ${body}
    </div>`;
  document.querySelectorAll('#detail [data-act]').forEach((el) =>
    el.addEventListener('click', () => act(el.dataset.act, null, el)));
  const pick = $('#album-game');
  if (pick) pick.addEventListener('change', () => { albumGame = pick.value; render(); $('#album-game').focus(); });
  if (albumWatch) albumWatch.disconnect();
  albumWatch = new IntersectionObserver((seen) => seen.filter((x) => x.isIntersecting).forEach((x) => {
    const img = x.target;
    albumWatch.unobserve(img);
    const path = img.dataset.thumb;
    invoke('capture_thumb', { path }).then((url) => {
      if (!url) return;
      albumThumbs[path] = url;
      img.src = url;
      const c = list.find((y) => y.path === path);
      if (c) c.thumb = url;
    }).catch(() => {});
  }), { rootMargin: '400px' });
  document.querySelectorAll('#detail [data-thumb]').forEach((img) => albumWatch.observe(img));
}

async function shotOpen(id, i) {
  const list = capturesCache[id];
  const c = Array.isArray(list) && list[i];
  if (!c) return;
  if (c.video) {
    call('open_capture', { path: c.path, folder: false }).catch(() => {});
    return;
  }
  shotView = { id, i, url: c.thumb };
  shotPaint();
  try {
    const url = await invoke('capture_picture', { path: c.path });
    if (shotView && shotView.id === id && shotView.i === i) { shotView.url = url; shotPaint(); }
  } catch (e) {
    toast(String(e), true);
  }
}

function shotPaint() {
  let el = $('#shot-view');
  if (!shotView) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'shot-view';
    el.className = 'shot-view';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Captura');
    document.body.appendChild(el);
  }
  const list = capturesCache[shotView.id];
  const c = list[shotView.i];
  el.innerHTML = `
    <img src="${shotView.url}" alt="">
    <div class="shot-bar">
      <span>${shotView.i + 1} de ${list.length} · ${c.title ? `${esc(c.title)} · ` : ''}${esc(c.source)} · ${esc(new Date(c.taken * 1000).toLocaleString('pt-BR'))}</span>
      <span class="grow"></span>
      <button class="ghost small" data-sv="prev">Anterior</button>
      <button class="ghost small" data-sv="next">Próxima</button>
      <button class="ghost small" data-sv="folder">Mostrar na pasta</button>
      <button class="primary small" data-sv="close">Fechar</button>
    </div>`;
  el.querySelectorAll('[data-sv]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); shotAct(b.dataset.sv); }));
  el.onclick = (ev) => { if (ev.target === el) shotAct('close'); };
}

function shotAct(what) {
  if (!shotView) return;
  const list = capturesCache[shotView.id];
  if (what === 'close') { shotView = null; shotPaint(); return; }
  if (what === 'folder') { call('open_capture', { path: list[shotView.i].path, folder: true }).catch(() => {}); return; }
  // Next / previous picture; clips are skipped (they open outside).
  const step = what === 'next' ? 1 : -1;
  let i = shotView.i;
  for (let n = 0; n < list.length; n++) {
    i = (i + step + list.length) % list.length;
    if (!list[i].video) return shotOpen(shotView.id, i);
  }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('#detail [data-shot]');
  if (b && openId) shotOpen(openId, Number(b.dataset.shot));
});
document.addEventListener('keydown', (e) => {
  if (!shotView) return;
  if (e.key === 'Escape') shotAct('close');
  else if (e.key === 'ArrowRight') shotAct('next');
  else if (e.key === 'ArrowLeft') shotAct('prev');
  else return;
  e.preventDefault();
});

// ---- Busca geral (Ctrl+K): any game, any page, the things people look for in menus ----
let palSel = 0;
let palItems = [];
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function palPlaces() {
  return [
    ['Biblioteca', 'Página', () => goNav('library')],
    ['Emuladores', 'Página', () => goNav('emu')],
    ['Instalar ports', 'Página', () => goNav('discover')],
    ['Comunidade', 'Página', () => goNav('community')],
    ['Estatísticas e retrospectiva', 'Página', () => goNav('stats')],
    ['Álbum de capturas', 'Página', () => moveTo(openAlbum)],
    ...(profiles && profiles.active && profiles.active.gamer_profile ? [['Your Gamer Profile', 'Abrir no navegador', () => call('open_gamer_profile')]] : []),
    ['Modo TV', 'Abrir', () => tvOpen()],
    ['Trocar de perfil', 'Abrir', () => openProfiles()],
    i18n.lang === 'en' ? ['Português (Brasil)', 'Idioma · Language', () => i18n.set('pt')] : ['English', 'Idioma · Language', () => i18n.set('en')],
    ['Salvar relatório de problema em .zip', 'Ajuda', async () => {
      const where = await call('problem_report', { id: null });
      if (where) toast(`Relatório salvo em ${where}. Confira o conteúdo antes de enviar.`);
    }],
  ];
}

function palFind(q) {
  const words = plain(q).split(/\s+/).filter(Boolean);
  const hit = (text) => words.every((w) => plain(text).includes(w));
  const mine = games.filter((g) => g.in_library && (!g.hidden || settings.show_hidden));
  const found = (words.length ? mine.filter((g) => hit(`${g.title} ${g.family} ${g.port_name || ''} ${(g.tags || []).join(' ')}`))
    : [...mine].sort((a, b) => (b.last_played || 0) - (a.last_played || 0)).slice(0, 6))
    .sort((a, b) => words.length ? plain(a.title).indexOf(words[0]) - plain(b.title).indexOf(words[0]) || (b.last_played || 0) - (a.last_played || 0) : 0)
    .slice(0, 8)
    .map((g) => ({ title: g.title, note: g.kind === 'port' ? `Port de ${g.family}` : g.family || 'PC', cover: g.cover && !g.cover.startsWith('data:image/svg') ? g.cover : null, run: () => openGame(g.id) }));
  const ports = words.length ? games.filter((g) => !g.in_library && g.kind === 'port' && hit(`${g.title} ${g.port_name}`)).slice(0, 3)
    .map((g) => ({ title: g.title, note: 'Port para instalar', cover: null, run: () => openGame(g.id) })) : [];
  const places = palPlaces().filter(([t]) => !words.length || hit(t) || hit(i18n.t(t))).map(([title, note, run]) => ({ title, note, cover: null, run }));
  return [...found, ...ports, ...places];
}

function palPaint() {
  const box = $('#palette');
  palItems = palFind(box.querySelector('input').value);
  palSel = Math.max(0, Math.min(palSel, palItems.length - 1));
  box.querySelector('.pal-list').innerHTML = palItems.length ? palItems.map((x, i) => `
    <li class="${i === palSel ? 'on' : ''}" data-i="${i}" role="option" aria-selected="${i === palSel}">
      ${x.cover ? `<img src="${esc(x.cover)}" alt="">` : '<span class="pal-dot"></span>'}
      <span class="pal-title">${esc(x.title)}</span><span class="pal-note">${esc(x.note)}</span>
    </li>`).join('') : '<li class="pal-none">Nada com esse nome.</li>';
  const on = box.querySelector('.pal-list .on');
  if (on) on.scrollIntoView({ block: 'nearest' });
}

function palClose() {
  const box = $('#palette');
  if (box) box.hidden = true;
}

function palOpen() {
  if (tvOn) return;
  let box = $('#palette');
  if (!box) {
    box = document.createElement('div');
    box.id = 'palette';
    box.className = 'palette';
    box.innerHTML = `
      <div class="pal-card" role="dialog" aria-label="Busca geral">
        <input type="text" placeholder="Buscar um jogo, uma página, uma ação" aria-label="Buscar" autocomplete="off" spellcheck="false">
        <ul class="pal-list" role="listbox"></ul>
        <p class="pal-foot"><b>↑ ↓</b> escolher <b>Enter</b> abrir <b>Esc</b> fechar</p>
      </div>`;
    document.body.appendChild(box);
    const input = box.querySelector('input');
    input.addEventListener('input', () => { palSel = 0; palPaint(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length);
        palPaint();
        e.preventDefault();
      } else if (e.key === 'Enter') {
        const x = palItems[palSel];
        palClose();
        if (x) x.run();
        e.preventDefault();
      }
      e.stopPropagation();
      if (e.key === 'Escape') palClose();
    });
    box.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li[data-i]');
      if (li) {
        const x = palItems[Number(li.dataset.i)];
        palClose();
        if (x) x.run();
      } else if (!e.target.closest('.pal-card')) {
        palClose();
      }
    });
  }
  box.hidden = false;
  const input = box.querySelector('input');
  input.value = '';
  palSel = 0;
  palPaint();
  input.focus();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    const box = $('#palette');
    if (box && !box.hidden) palClose();
    else palOpen();
  }
}, true);

