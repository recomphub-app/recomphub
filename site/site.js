// Shelfport, the site: one page told in chapters as you scroll. The bar on top says which chapter
// you are in (and jumps to another), things come in as they reach the screen, the numbers count,
// captures play only while visible. Nothing here takes over the scroll.
// What changes with each version comes from the project itself:
// - GitHub's "latest release" gives the installer for every Baixar button;
// - catalog.json (copied here when the site is published) gives the verified ports;
// - img/games/index.json (made by tools/site-games.mjs in the CI) gives the covers;
// - the releases give the news; doacoes.json gives "Apoie".
const REPO = 'recomphub-app/recomphub';
const API = `https://api.github.com/repos/${REPO}`;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The page's language: the English copy lives in en/ and loads this same file from one level up. It
// sets the texts made here, the dates and numbers, and where the site's own files are.
const EN = document.documentElement.lang.startsWith('en');
const LOCALE = EN ? 'en-US' : 'pt-BR';
const ROOT = EN ? '../' : '';
const t = (pt, en) => (EN ? en : pt);
const mb = (n) => `${EN ? (n / 1048576).toFixed(1) : (n / 1048576).toFixed(1).replace('.', ',')} MB`;
const date = (iso) => new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: 'long', year: 'numeric' });
const two = (n) => String(n).padStart(2, '0');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => motion.matches;
const IO = 'IntersectionObserver' in window;

document.documentElement.classList.add('js');

// ---- Chapters: the bar on top follows the page ----
const chapters = $$('[data-chapter]');
const shown = () => chapters.filter((c) => !c.hidden);
const chapBtn = $('.chap-btn');
const chapMenu = $('#chap-menu');
let current = chapters[0];

function setChapter(sec) {
  if (!sec || sec === current) return;
  current = sec;
  $('.chap-name').textContent = sec.dataset.chapter;
  $('.chap-num').textContent = two(shown().indexOf(sec) + 1);
  chapBtn.classList.remove('tick');
  void chapBtn.offsetWidth; // restart the small slide of the label
  chapBtn.classList.add('tick');
  $$('a', chapMenu).forEach((a) => (a.hash === `#${sec.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}

// The chapter crossing a line a little above the middle of the screen is the current one.
if (IO) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) setChapter(e.target);
  }, { rootMargin: '-42% 0px -57% 0px' });
  chapters.forEach((c) => io.observe(c));
}

function buildMenu() {
  $('ol', chapMenu).innerHTML = shown().map((c, i) => `<li><a href="#${esc(c.id)}"${c === current ? ' aria-current="true"' : ''}><span>${two(i + 1)}</span>${esc(c.dataset.chapter)}</a></li>`).join('');
}
function menu(open, { focus = true } = {}) {
  if (open) buildMenu();
  chapMenu.hidden = !open;
  chapBtn.setAttribute('aria-expanded', String(open));
  if (open && focus) ($('a[aria-current]', chapMenu) || $('a', chapMenu)).focus();
}
chapBtn.addEventListener('click', () => menu(chapMenu.hidden));
chapMenu.addEventListener('click', (e) => { if (e.target.closest('a')) menu(false, { focus: false }); });
chapMenu.addEventListener('keydown', (e) => {
  const links = $$('a', chapMenu);
  const i = links.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    links[(i + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length].focus();
  } else if (e.key === 'Escape') {
    menu(false);
    chapBtn.focus();
  }
});
document.addEventListener('click', (e) => { if (!chapMenu.hidden && !e.target.closest('.chap')) menu(false, { focus: false }); });
document.addEventListener('focusin', (e) => { if (!chapMenu.hidden && !e.target.closest('.chap')) menu(false, { focus: false }); });

// Q and E go to the chapter before and after, as LB and RB move between sections in the program.
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const k = e.key.toLowerCase();
  if (k !== 'q' && k !== 'e') return;
  const list = shown();
  const to = list[Math.max(0, Math.min(list.length - 1, list.indexOf(current) + (k === 'e' ? 1 : -1)))];
  to.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
});

// ---- On scroll: the bar gets solid, the gold line on it fills; the last chapter at the bottom ----
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY;
  const room = document.documentElement.scrollHeight - innerHeight;
  $('.topbar').classList.toggle('solid', y > 24);
  $('.progress').style.setProperty('--read', room > 0 ? Math.min(1, y / room).toFixed(4) : '0');
  if (room > 0 && y >= room - 4) setChapter(shown().at(-1));
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

// ---- Things that come in as they reach the screen ----
const reveal = IO && !calm() ? new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('seen'); reveal.unobserve(e.target); }
}, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }) : null;
$$('.rv').forEach((el) => (reveal ? reveal.observe(el) : el.classList.add('seen')));

// ---- Numbers that count when they arrive ----
const fmt = (n) => Math.round(n).toLocaleString(LOCALE);
function count(el) {
  const to = Number(el.dataset.to);
  const from = Number(el.dataset.from || 0);
  if (calm()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const dur = 1500;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = fmt(from + (to - from) * (1 - (1 - p) ** 4));
    if (p < 1) requestAnimationFrame(step);
    else el.dataset.done = '1';
  };
  requestAnimationFrame(step);
}
const counter = IO && !calm() ? new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { count(e.target); counter.unobserve(e.target); }
}, { threshold: 0.6 }) : null;
if (counter) $$('.num').forEach((el) => { el.textContent = fmt(Number(el.dataset.from || 0)); counter.observe(el); });

// ---- Videos: only while on screen (and, in the features, only the one chosen) ----
const videos = $$('video');
function wants(v) {
  if (v.dataset.user === 'pause') return false;
  if (calm() && v.dataset.user !== 'play') return false;
  const fig = v.closest('.feat-media > figure');
  if (fig && !fig.classList.contains('on')) return false;
  return v.dataset.seen === '1';
}
function sync(v) {
  if (wants(v)) {
    if (v.preload === 'none') v.preload = 'auto';
    v.play().catch(() => {});
  } else if (!v.paused) v.pause();
}
const watch = IO ? new IntersectionObserver((entries) => {
  for (const e of entries) { e.target.dataset.seen = e.isIntersecting ? '1' : ''; sync(e.target); }
}, { threshold: 0.25 }) : null;
videos.forEach((v) => {
  v.removeAttribute('autoplay');
  if (watch) watch.observe(v);
  else { v.dataset.seen = '1'; sync(v); }
});
motion.addEventListener('change', () => videos.forEach(sync));

// The hero's video can be stopped (and started again, even with reduced motion).
const hero = $('#hero-video');
const toggle = $('.vid-toggle');
const heroStopped = () => hero.dataset.user === 'pause' || (calm() && hero.dataset.user !== 'play');
function heroButton() {
  const stopped = heroStopped();
  toggle.setAttribute('aria-pressed', String(stopped));
  toggle.setAttribute('aria-label', stopped ? t('Tocar o vídeo', 'Play the video') : t('Pausar o vídeo', 'Pause the video'));
}
toggle.addEventListener('click', () => {
  hero.dataset.user = heroStopped() ? 'play' : 'pause';
  sync(hero);
  heroButton();
});
heroButton();
motion.addEventListener('change', heroButton);

// ---- Recursos: the picture follows the item chosen in the list ----
const featItems = $$('.feat-list li');
function feature(i, focus = false) {
  const name = $('button', featItems[i]).dataset.item;
  featItems.forEach((li, k) => {
    li.classList.toggle('on', k === i);
    $('button', li).setAttribute('aria-expanded', String(k === i));
  });
  $$('.feat-media > figure').forEach((f) => f.classList.toggle('on', f.dataset.item === name));
  if (focus) $('button', featItems[i]).focus();
  $$('.feat-media video').forEach(sync);
}
featItems.forEach((li, i) => {
  const b = $('button', li);
  b.addEventListener('click', () => feature(i));
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    feature((i + (e.key === 'ArrowDown' ? 1 : -1) + featItems.length) % featItems.length, true);
  });
});

// ---- Destaques: the arrows and the gold line under the cards ----
const rail = $('#rail');
const [prev, next] = $$('.rail-arrows .nav-arrow');
function railState() {
  const max = rail.scrollWidth - rail.clientWidth;
  prev.disabled = rail.scrollLeft <= 4;
  next.disabled = rail.scrollLeft >= max - 4;
  $('.rail-bar').style.setProperty('--fill', (rail.scrollWidth ? Math.min(1, (rail.scrollLeft + rail.clientWidth) / rail.scrollWidth) : 1).toFixed(3));
}
[prev, next].forEach((b) => b.addEventListener('click', () => {
  const card = $('.card', rail);
  const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap || 0);
  rail.scrollBy({ left: Number(b.dataset.dir) * step, behavior: calm() ? 'auto' : 'smooth' });
}));
let railTick = false;
rail.addEventListener('scroll', () => { if (!railTick) { railTick = true; requestAnimationFrame(() => { railTick = false; railState(); }); } }, { passive: true });
addEventListener('resize', railState);
railState();

// ---- Pictures that open big: the cards of Destaques and the pictures of Emuladores, in a <dialog>
// (Esc or the button closes it; focus goes back to the picture that opened it). ----
const zoom = $('#zoom');
if (zoom && typeof zoom.showModal === 'function') {
  // The picture is made here, so the page never holds an image with no file.
  const zImg = document.createElement('img');
  zImg.alt = '';
  $('figure', zoom).prepend(zImg);
  const zCap = $('figcaption', zoom);
  let opener = null;
  $$('.card img, .emu-steps .frame img, .emu-shelf picture').forEach((el) => {
    const img = el.tagName === 'IMG' ? el : $('img', el);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zoom-btn';
    btn.setAttribute('aria-label', `${t('Ampliar a imagem', 'Enlarge the picture')}: ${img.alt}`);
    el.replaceWith(btn);
    btn.append(el);
    btn.addEventListener('click', () => {
      opener = btn;
      zImg.src = img.getAttribute('src'); // the big file, also where a <picture> shows a smaller one
      zImg.alt = img.alt;
      ['width', 'height'].forEach((k) => zImg.setAttribute(k, img.getAttribute(k) || ''));
      const card = btn.closest('.card');
      zCap.textContent = card ? `${$('h3', card).textContent}. ${$('.card-text p', card).textContent}` : img.alt;
      zoom.showModal();
    });
  });
  // A click on the dark around the picture closes it too.
  zoom.addEventListener('click', (e) => { if (!e.target.closest('img, form')) zoom.close(); });
  zoom.addEventListener('close', () => { if (opener) opener.focus(); opener = null; });
}

// ---- Old links (#visao, #galeria, #sobre) land on the chapter that has that now ----
const OLD = { visao: 'inicio', galeria: 'destaques', sobre: 'perguntas' };
function oldHash() {
  // "Apoie" only shows up when doacoes.json has something; until then its link lands on Baixar.
  const to = OLD[location.hash.slice(1)];
  if (to) { history.replaceState(null, '', `#${to}`); $(`#${to}`).scrollIntoView(); }
  else if (location.hash === '#apoie' && (!$('#apoie') || $('#apoie').hidden)) $('#baixar').scrollIntoView();
}
oldHash();

// ---- From the project ----
const catalog = fetch(`${ROOT}catalog.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const artIndex = fetch(`${ROOT}img/games/index.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const artSrc = (x) => {
  const s = [x && x.src, x && x.full].find((p) => /^img\/games\/[\w.-]+\.(png|jpe?g|webp)$/i.test(p || ''));
  return s ? ROOT + s : '';
};

// ---- Destaques: a small shelf to try. Arrows (or the pad's d-pad) walk it and the backdrop follows the
// cover chosen, as in the program; Enter (or A) opens the game's page. Focus moves with the choice
// (one cover in the tab order), so the keys only act while the shelf has focus; the pad, only while
// the shelf is on screen. Nothing moves by itself. ----
const tryBox = $('#try');
async function tryShelf() {
  const c = await catalog;
  const idx = await artIndex;
  const list = c && Array.isArray(c.ports) && c.ports.length ? c.ports : null;
  const row = $('.try-row', tryBox);
  if (list) {
    const hue = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    row.innerHTML = list.slice(0, 6).map((p, i) => {
      const cover = artSrc(idx[p.id] && idx[p.id].cover);
      // The same name as the cover on the game's page: it travels there (style.css, view transitions).
      const vt = /^[a-z0-9-]+$/.test(p.id) ? `view-transition-name: cover-${p.id}` : '';
      return `<li><a href="${ROOT}port-${esc(p.id)}.html" data-id="${esc(p.id)}" data-title="${esc(p.title)}" data-by="${esc(`${p.port_name} · ${p.family}`)}"${i ? ' tabindex="-1"' : ' aria-current="true"'}>${cover
        ? `<span class="try-cover" style="${vt}"><img src="${esc(cover)}" alt="" width="267" height="400" decoding="async"></span>`
        : `<span class="try-cover gen" style="--h: ${hue(p.title)}; ${vt}"><small>${esc(p.family)}</small><b>${esc(p.title)}</b></span>`}<span class="sr">${esc(p.title)}, ${esc(p.port_name)}</span></a></li>`;
    }).join('');
  }
  const links = $$('a', row);
  // The backdrops: the banner, or the cover blurred, or only a colour.
  let art = false;
  $('.try-bg', tryBox).innerHTML = links.map((a) => {
    const g = idx[a.dataset.id] || {};
    const banner = artSrc(g.banner);
    const src = banner || artSrc(g.cover);
    if (src) art = true;
    return `<figure data-id="${esc(a.dataset.id)}"${src && !banner ? ' class="blur"' : ''}>${src ? `<img src="${esc(src)}" alt="" decoding="async" loading="lazy">` : ''}</figure>`;
  }).join('');
  if (art) $('.try-credit').hidden = false;
  // A picture that fails to load leaves its cover drawn in CSS or the colour behind it.
  tryBox.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

  let at = 0;
  function pick(i, { focus = false } = {}) {
    at = (i + links.length) % links.length;
    links.forEach((a, k) => {
      a.tabIndex = k === at ? 0 : -1;
      if (k === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    $$('.try-bg figure', tryBox).forEach((f, k) => f.classList.toggle('on', k === at));
    const a = links[at];
    const [title, by] = a.dataset.title ? [a.dataset.title, a.dataset.by] : $('.sr', a).textContent.split(', ');
    $('.try-info', tryBox).innerHTML = `<b>${esc(title)}</b><span>${esc(by || '')}</span>`;
    if (focus) a.focus({ preventScroll: true });
  }
  links.forEach((a, i) => {
    a.addEventListener('mouseenter', () => pick(i));
    a.addEventListener('focus', () => pick(i));
    // On a touch screen the first tap chooses, the second opens.
    a.addEventListener('pointerdown', (e) => { a.dataset.tap = e.pointerType === 'touch' && i !== at ? '1' : ''; });
    a.addEventListener('click', (e) => { if (a.dataset.tap === '1') { e.preventDefault(); a.dataset.tap = ''; pick(i); } });
  });
  row.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pick(at + step, { focus: true }); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pick(e.key === 'Home' ? 0 : links.length - 1, { focus: true }); }
  });
  pick(0);

  // The pad: read only while a pad is connected and the shelf is on screen.
  let visible = false;
  let held = {};
  let loop = 0;
  const pressed = (b) => !!(b && (b.pressed || b.value > 0.5));
  function poll() {
    loop = 0;
    if (!visible || !document.hasFocus()) return;
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    if (!pad) return;
    const x = pad.axes[0] || 0;
    const now = { left: pressed(pad.buttons[14]) || x < -0.5, right: pressed(pad.buttons[15]) || x > 0.5, a: pressed(pad.buttons[0]) };
    if (now.left && !held.left) pick(at - 1, { focus: tryBox.contains(document.activeElement) });
    if (now.right && !held.right) pick(at + 1, { focus: tryBox.contains(document.activeElement) });
    if (now.a && !held.a) location.href = links[at].href;
    held = now;
    loop = requestAnimationFrame(poll);
  }
  const start = () => { if (!loop && visible) loop = requestAnimationFrame(poll); };
  addEventListener('gamepadconnected', start);
  if (IO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0.5 }).observe(tryBox);
}

// The last versions, read once for Baixar and Novidades (one request); null when GitHub does not answer.
const releases = fetch(`${API}/releases?per_page=6`)
  .then((r) => (r.ok ? r.json() : null))
  .then((list) => (Array.isArray(list) ? list.filter((x) => !x.draft && !x.prerelease) : null))
  .catch(() => null);
const shortDate = (iso) => (EN ? new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
  : new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '').replace(/ de /g, ' '));

// Baixar: every button goes to the installer; the version, its date, its size and its SHA-256 (the
// release's own "digest") come from the release. Whatever is missing stays hidden.
async function download() {
  const rel = ((await releases) || [])[0];
  const exe = rel && (rel.assets || []).find((a) => a.name.toLowerCase().endsWith('.exe'));
  if (!exe) return; // offline: the buttons still go to the releases page
  const ver = rel.tag_name.replace(/^v/, '');
  $$('[data-download]').forEach((a) => { a.href = exe.browser_download_url; });
  $('#download-info').textContent = t(`Instalador para Windows 10 e 11. Versão ${ver}, ${mb(exe.size)}.`, `Installer for Windows 10 and 11. Version ${ver}, ${mb(exe.size)}.`);
  const hv = $('#hero-version');
  hv.innerHTML = `<i></i>${t('Versão', 'Version')} ${esc(ver)}${rel.published_at ? `, ${esc(shortDate(rel.published_at))}` : ''}`;
  hv.hidden = false;

  const box = $('#dl-facts');
  const fact = (k, text) => { const el = $(`[data-f="${k}"]`, box); if (!text) return null; el.hidden = false; return el; };
  fact('version', ver).querySelector('dd').textContent = ver;
  if (rel.published_at) fact('date', 1).querySelector('dd').textContent = date(rel.published_at);
  if (exe.size) fact('size', 1).querySelector('dd').textContent = mb(exe.size);
  const sha = /^sha256:([0-9a-f]{64})$/i.exec(exe.digest || '');
  if (sha) {
    const row = fact('sha', 1);
    $('code', row).textContent = sha[1].toLowerCase();
    const copy = $('.copy', row);
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(sha[1].toLowerCase()); copy.textContent = t('Copiado', 'Copied'); } catch { copy.textContent = t('Selecione e copie', 'Select and copy'); }
      setTimeout(() => { copy.textContent = t('Copiar', 'Copy'); }, 2500);
    });
    $('code', fact('check', 1)).textContent = `Get-FileHash .\\${exe.name}`;
  }
  box.hidden = false;
}

// Em números, live: the installer's downloads over every version and the stars on GitHub, counted by
// GitHub's API when the chapter comes near. Each shows only past a floor, so a young project does not
// boast of small numbers; nothing is ever made up or rounded up.
const LIVE_MIN = { downloads: 1000, stars: 50 };
async function liveNumbers() {
  let rels = [];
  let repo = null;
  try {
    [rels, repo] = await Promise.all([
      fetch(`${API}/releases?per_page=100`).then((r) => (r.ok ? r.json() : [])),
      fetch(API).then((r) => (r.ok ? r.json() : null)),
    ]);
  } catch { return; }
  const downloads = (Array.isArray(rels) ? rels : []).flatMap((x) => x.assets || [])
    .filter((a) => /\.exe$/i.test(a.name || '')).reduce((n, a) => n + (Number(a.download_count) || 0), 0);
  const stars = repo ? Number(repo.stargazers_count) || 0 : 0;
  const parts = [];
  if (downloads >= LIVE_MIN.downloads) parts.push(`<span><b>${fmt(downloads)}</b> ${t('downloads do instalador', 'installer downloads')}</span>`);
  if (stars >= LIVE_MIN.stars) parts.push(`<span><b>${fmt(stars)}</b> ${t('estrelas no GitHub', 'stars on GitHub')}</span>`);
  if (!parts.length) return;
  const box = $('#live-n');
  box.innerHTML = `${parts.join('<i aria-hidden="true"></i>')}<a href="https://github.com/${REPO}/releases">${t('contados agora pela API do GitHub', 'counted just now by the GitHub API')}</a>`;
  box.hidden = false;
}
if (IO) {
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); liveNumbers(); } }, { rootMargin: '600px 0px' });
  near.observe($('#numeros'));
} else liveNumbers();

// The verified ports: the list under the covers and the first number.
async function ports() {
  const c = await catalog;
  const list = c && Array.isArray(c.ports) ? c.ports : null;
  if (!list || !list.length) return;
  $('#vports').innerHTML = list.map((p) => `
    <li><a href="${ROOT}port-${esc(p.id)}.html"><b>${esc(p.title)}</b><span>${esc(p.port_name)} · ${esc(p.family)}</span></a></li>`).join('');
  // "Quem fez cada port": who made each verified port (the catalog's authors) and their GitHub, with the picture
  // GitHub shows for them; the letter stays when the picture does not come.
  const owner = (p) => String(p.repo || '').split('/')[0];
  $('#makers').innerHTML = list.filter((p) => /^[\w.-]+$/.test(owner(p))).map((p) => {
    const by = String(p.port_authors || owner(p));
    const base = by.replace(/\s*\(([^)]*)\)\s*$/, '');
    return `<li><a href="https://github.com/${esc(owner(p))}"><span class="mk-av" aria-hidden="true">${esc(owner(p)[0].toUpperCase())}<img src="https://github.com/${esc(owner(p))}.png?size=80" alt="" width="40" height="40" loading="lazy" decoding="async"></span><span><b>${esc(base)}</b><small>${esc(p.port_name)}</small></span></a></li>`;
  }).join('');
  // The project several of them are built on ("(N64: Recompiled)" at the end of the authors), credited once.
  const engines = list.map((p) => (String(p.port_authors || '').match(/\(([^)]*)\)\s*$/) || [])[1]).filter(Boolean);
  const [engine, many] = [...new Set(engines)].map((e) => [e, engines.filter((x) => x === e).length]).sort((x, y) => y[1] - x[1])[0] || [];
  $('#makers-engine').textContent = !engine ? '' : EN
    ? `${many === 1 ? 'One of them is' : many === list.length ? 'All of them are' : `${many} of them are`} built on ${engine}.`
    : many === 1 ? `Um deles é feito com o ${engine}.` : `${many === list.length ? 'Todos' : `${many} deles`} são feitos com o ${engine}.`;
  $('#makers').addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

  const n = $('#stat-ports');
  n.dataset.to = String(list.length);
  $('#stat-ports-sr').textContent = String(list.length);
  if (!counter || n.dataset.done) n.textContent = fmt(list.length);
}

// The covers going by: the art the CI fetched, the verified ports first; with little or none of it,
// covers drawn in CSS with the names from the catalog. Nothing at all: the row goes away.
async function shelf() {
  const box = $('#marquee');
  const c = await catalog;
  const verified = c && Array.isArray(c.ports) ? c.ports : [];
  let items = [];
  try {
    const idx = await artIndex;
    items = Object.entries(idx)
      .filter(([, a]) => a && a.cover && /^img\/games\/[\w.-]+\.(png|jpe?g|webp)$/i.test(a.cover.src || ''))
      .map(([slug, a]) => ({ slug, src: ROOT + a.cover.src }))
      .sort((a, b) => Number(verified.some((p) => p.id === b.slug)) - Number(verified.some((p) => p.id === a.slug)))
      .slice(0, 32);
  } catch { /* no art yet */ }
  if (items.length) $('#art-credit').hidden = false;
  // Few covers yet: the verified ports drawn in CSS fill the row.
  if (items.length < 8) items = items.concat(verified.filter((p) => !items.some((it) => it.slug === p.id)).map((p) => ({ title: p.title, family: p.family })));
  box.classList.remove('pending');
  if (!items.length) { box.hidden = true; return; }

  const hue = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
  const cover = (it) => (it.src
    ? `<div class="mq-cover"><img src="${esc(it.src)}" alt="" width="168" height="252" loading="lazy" decoding="async"></div>`
    : `<div class="mq-cover gen" style="--h: ${hue(it.title)}"><span>${esc(it.family)}</span><b>${esc(it.title)}</b></div>`);
  // Two rows going opposite ways; each holds its set twice so the loop has no seam.
  // With few games both rows show all of them, the second one shifted.
  const half = Math.ceil(items.length / 2);
  const rows = items.length >= 12
    ? [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)]
    : [items, items.slice(half).concat(items.slice(0, half)).reverse()];
  box.innerHTML = rows.map((r, k) => {
    let set = r;
    while (set.length < 10) set = set.concat(r);
    const html = set.map(cover).join('');
    return `<div class="mq-row${k ? ' rev' : ''}" style="--dur: ${set.length * 5}s">${html}${html}</div>`;
  }).join('');
  // A cover that fails to load leaves the row instead of showing a broken picture.
  box.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.parentElement.remove(); }, true);
}

// Release notes: the "- item" lines become a short list.
function notes(body) {
  const items = String(body || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  return items.length ? `<ul>${items.slice(0, 3).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
}

async function news() {
  const box = $('#releases');
  try {
    const list = ((await releases) || []).slice(0, 3);
    if (!list.length) throw new Error();
    box.innerHTML = list.map((x) => `
      <div class="release">
        <h3>${esc(x.name || x.tag_name)}</h3>
        <span class="date">${date(x.published_at)}</span>
        ${notes(x.body)}
      </div>`).join('') + `<p class="fine"><a href="https://github.com/${REPO}/releases">${t('Todas as versões', 'All versions')}</a></p>`;
  } catch {
    box.innerHTML = t(`<p class="fine">As novidades de cada versão ficam na <a href="https://github.com/${REPO}/releases">página de versões</a>.</p>`,
      `<p class="fine">What each version brought is on the <a href="https://github.com/${REPO}/releases">releases page</a>.</p>`);
  }
}

// "Apoie o projeto": filled from doacoes.json; hidden while it has nothing.
async function donations() {
  if (!$('#apoie')) return; // the English page has no "Apoie" (its ways to give are Brazilian)
  let d;
  try {
    d = await (await fetch(`${ROOT}doacoes.json`)).json();
  } catch {
    return;
  }
  const links = (d.links || []).filter((l) => /^https:\/\//.test(l.url || ''));
  const pix = d.pix && d.pix.chave ? d.pix : null;
  if (!links.length && !pix) return;
  $('#apoie-msg').textContent = d.mensagem || '';
  const cards = [];
  if (pix) {
    cards.push(`
      <div class="donate-card pix">
        <b>Pix</b>
        <span class="muted">${esc(pix.nome || 'Chave Pix')}</span>
        <code id="pix-key">${esc(pix.chave)}</code>
        <button class="btn" type="button" id="pix-copy">Copiar chave</button>
      </div>`);
  }
  for (const l of links) {
    cards.push(`
      <a class="donate-card" href="${esc(l.url)}" target="_blank" rel="noopener">
        <b>${esc(l.nome)}</b>
        <span class="muted">${esc(l.descricao || '')}</span>
      </a>`);
  }
  $('#apoie-opcoes').innerHTML = cards.join('');
  $('#apoie').hidden = false;
  if (location.hash === '#apoie') $('#apoie').scrollIntoView();
  const copy = $('#pix-copy');
  if (copy) {
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pix.chave);
        copy.textContent = 'Copiada';
      } catch {
        copy.textContent = 'Selecione e copie';
      }
      setTimeout(() => { copy.textContent = 'Copiar chave'; }, 2500);
    });
  }
}

download();
ports();
tryShelf();
shelf();
news();
donations();
