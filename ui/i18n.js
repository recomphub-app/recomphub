// The interface language: Portuguese (the text the code writes) or English. The code keeps
// writing Portuguese; in English this file swaps each piece of text as it reaches the page, by
// the dictionary in i18n-en.js. Loaded before the page's own script, so nothing is drawn in the
// wrong language first.
(() => {
  const KEY = 'shelfport-lang';
  let lang = null;
  try { lang = localStorage.getItem(KEY); } catch { /* the default below */ }
  if (lang !== 'pt' && lang !== 'en') lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';
  // ?lang=en on the address (only in a browser preview) shows one language without saving it.
  const asked = /[?&]lang=(pt|en)\b/.exec(location.search);
  if (asked) lang = asked[1];

  const api = {
    lang,
    /** Saves the choice and draws the program again in that language. */
    set(next) {
      if (next !== 'pt' && next !== 'en') return;
      try { localStorage.setItem(KEY, next); } catch { /* still switches for this session */ }
      location.reload();
    },
    t: (s) => s,
    misses: null,
  };
  window.i18n = api;
  try { if (localStorage.getItem('shelfport-i18n-debug')) api.misses = new Set(); } catch { /* off */ }
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  if (lang !== 'en') return;

  const DICT = window.SHELFPORT_EN || {};
  const exact = new Map();
  const patterns = [];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [pt, en] of Object.entries(DICT)) {
    if (!pt.includes('{}')) { exact.set(pt, en); continue; }
    const parts = pt.split('{}');
    const literal = parts.join('');
    // A space next to a changing part may be missing when that part is empty
    // ("{} O Shelfport nunca…" with nothing before it).
    const lead = parts[0] === '' && /^ /.test(parts[1] || '');
    const trail = parts[parts.length - 1] === '' && / $/.test(parts[parts.length - 2] || '');
    // Parts that only count ("{1} game{1:s}") must be numbers.
    const counts = [...en.matchAll(/\{(\d+):s\}/g)].map((m) => Number(m[1]) - 1);
    // "{} de {}": only a short joint between two changing parts.
    const joint = parts[0] === '' && parts[parts.length - 1] === '' && literal.trim().length < 6;
    // The longest fixed text first: "Instalar {}" must not swallow "Instalar o {}".
    patterns.push({ re: new RegExp('^' + parts.map(esc).join('([\\s\\S]*?)') + '$'), en, counts, joint, lead, trail, weight: literal.trim().length, hint: parts.reduce((a, b) => (b.trim().length > a.length ? b.trim() : a), '') });
  }
  patterns.sort((a, b) => b.weight - a.weight);
  const english = new Set(Object.values(DICT));

  const fill = (en, caps) => {
    let k = 0;
    return en.replace(/\{(\d+)?(:s)?\}/g, (_, n, plural) => {
      const v = n ? caps[Number(n) - 1] : caps[k++];
      if (plural) return String(v).trim() === '1' ? '' : 's';
      return v == null ? '' : v;
    });
  };

  const cache = new Map();
  function tr(core, depth = 0) {
    if (!core) return core;
    const hit = exact.get(core);
    if (hit !== undefined) return hit;
    if (depth > 3 || core.length > 2000) return core;
    if (depth === 0 && cache.has(core)) return cache.get(core);
    let out = core;
    for (const p of patterns) {
      if (p.hint && !core.includes(p.hint)) continue;
      // An empty part at the edge leaves no space: "{} O Shelfport…" may come as "O Shelfport…".
      const m = p.re.exec(core) || (p.lead && p.re.exec(' ' + core)) || (p.trail && p.re.exec(core + ' '));
      if (!m) continue;
      const caps = m.slice(1);
      if (p.counts.some((i) => !/^\s*\d[\d.,]*\s*$/.test(caps[i] || ''))) continue;
      // "{} de {}" is for "3 de 10", not for any sentence that happens to have "de".
      if (p.joint && caps.some((c) => c.length > 4 && !/\d/.test(c))) continue;
      out = fill(p.en, caps.map((c) => translateSpaced(c, depth + 1))).trim();
      break;
    }
    // Labels joined in code ("Hades, Steam, Instalado", "Jogo · 2 h"): each piece on its own.
    // Sentences one after another in one piece of text, too.
    if (out === core && depth < 2) {
      // The longest run of sentences the dictionary knows, then the next.
      const sent = core.split(/(?<=[.!?:])\s+/);
      if (sent.length > 1 && sent.length < 12) {
        const done = [];
        let changed = false;
        for (let i = 0; i < sent.length;) {
          let j = sent.length;
          for (; j > i; j--) {
            const run = sent.slice(i, j).join(' ');
            const r = j - i === sent.length ? run : tr(run, depth + 1);
            if (r !== run) { done.push(r); changed = true; break; }
          }
          if (j === i) { done.push(sent[i]); j = i + 1; }
          i = j;
        }
        if (changed) out = done.join(' ');
      }
    }
    if (out === core && depth < 2) {
      for (const [sep, joined] of [[' · ', ' · '], [', ', ', '], [' e ', ' and ']]) {
        const pieces = core.split(sep);
        if (pieces.length < 2) continue;
        const done = pieces.map((x) => tr(x, depth + 1));
        if (done.some((x, i) => x !== pieces[i])) { out = done.join(joined); break; }
      }
    }
    if (depth === 0) {
      if (cache.size > 5000) cache.clear();
      cache.set(core, out);
      if (out === core && api.misses && /[a-zà-ú]{3}/i.test(core) && !english.has(core)) api.misses.add(core);
    }
    return out;
  }

  // Keeps the spaces around the text, collapses the ones inside (as the dictionary keys are).
  function translateSpaced(s, depth = 0) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const core = m[2].replace(/\s+/g, ' ');
    if (!core) return s;
    const out = tr(core, depth);
    return out === core ? s : m[1] + out + m[3];
  }
  api.t = (s) => (typeof s === 'string' ? translateSpaced(s) : s);

  // Text the player wrote (and code shown as text) stays as it is. translate="no" marks it.
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
  const skipped = (el, attrs = false) => {
    for (let e = el; e && e !== document; e = e.parentElement) {
      if ((!attrs && SKIP.has(e.tagName)) || e.isContentEditable || e.getAttribute('translate') === 'no') return true;
    }
    return false;
  };
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function doText(node) {
    const v = node.nodeValue;
    if (!v || !/[A-Za-zÀ-ú]/.test(v) || skipped(node.parentElement)) return;
    const out = translateSpaced(v);
    if (out !== v) node.nodeValue = out;
  }
  function doAttrs(el) {
    if (skipped(el, true)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const out = translateSpaced(v);
      if (out !== v) el.setAttribute(a, out);
    }
  }
  function doTree(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skipped(root, true)) return;
    doAttrs(root);
    for (const el of root.querySelectorAll('[placeholder],[title],[aria-label],[alt]')) doAttrs(el);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) doText(n);
  }

  const observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(doTree);
      else if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const start = () => doTree(document.documentElement);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // Native boxes and the browser's own formats.
  for (const name of ['alert', 'confirm', 'prompt']) {
    const orig = window[name];
    if (typeof orig === 'function') window[name] = function (msg, ...rest) { return orig.call(this, api.t(String(msg ?? '')), ...rest); };
  }
  const local = (loc) => (loc === undefined || /^pt/i.test(String(loc)) ? 'en-US' : loc);
  for (const [proto, names] of [[Date.prototype, ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString']], [Number.prototype, ['toLocaleString']]]) {
    for (const n of names) {
      const orig = proto[n];
      proto[n] = function (loc, opts) { return orig.call(this, local(loc), opts); };
    }
  }
  for (const n of ['DateTimeFormat', 'NumberFormat', 'RelativeTimeFormat', 'PluralRules']) {
    const Orig = Intl[n];
    if (!Orig) continue;
    const Wrapped = function (loc, opts) { return new Orig(local(loc), opts); };
    Wrapped.prototype = Orig.prototype;
    Wrapped.supportedLocalesOf = Orig.supportedLocalesOf;
    Intl[n] = Wrapped;
  }
})();
