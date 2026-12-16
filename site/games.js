// The game pages' few moving parts: Descobrir's stage tabs, the Novidades filter, the bar over a
// hero, the rows' arrows, and Todos os jogos' search and filters. Everything here is optional:
// without it the pages show every game and every link works (a stage tab opens its game).
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Descobrir's stage: the tabs pick the verified port shown (no timer) ----
  const stage = document.querySelector('.stage');
  if (stage) {
    const arts = [...stage.querySelectorAll('.stage-art')];
    const copies = [...stage.querySelectorAll('.stage-copy')];
    const tabs = [...stage.querySelectorAll('.stage-tabs a')];
    tabs.forEach((t) => t.addEventListener('click', (e) => {
      const i = t.dataset.i;
      // A second click on the tab already shown opens the game's page.
      if (t.getAttribute('aria-current') === 'true') return;
      e.preventDefault();
      arts.forEach((a) => {
        a.classList.toggle('on', a.dataset.i === i);
        if (a.dataset.i === i) a.querySelector('img').loading = 'eager';
      });
      copies.forEach((c) => { c.hidden = c.dataset.i !== i; });
      tabs.forEach((x) => {
        x.parentElement.classList.toggle('on', x === t);
        x.toggleAttribute('aria-current', x === t);
        if (x === t) x.setAttribute('aria-current', 'true');
      });
    }));
  }

  // ---- Novidades: Tudo, Versões novas or Ports novos ----
  const kinds = [...document.querySelectorAll('.nfilter [data-kind]')];
  kinds.forEach((k) => k.addEventListener('click', () => {
    const want = k.dataset.kind;
    kinds.forEach((x) => x.setAttribute('aria-pressed', String(x === k)));
    document.querySelectorAll('.weeks li[data-kind]').forEach((li) => { li.hidden = !!want && li.dataset.kind !== want; });
    document.querySelectorAll('.weeks .week').forEach((w) => { w.hidden = !w.querySelector('li[data-kind]:not([hidden])'); });
  }));

  // ---- The bar over a hero: solid once the page moves ----
  const bar = document.querySelector('.vbar.over');
  if (bar) {
    const sync = () => bar.classList.toggle('solid', scrollY > 40);
    addEventListener('scroll', sync, { passive: true });
    sync();
  }

  // ---- Rows of covers: arrows when the row is wider than the page ----
  document.querySelectorAll('.vsec').forEach((sec) => {
    const track = sec.querySelector('.vrow');
    const arrows = sec.querySelector('.rail-arrows');
    if (!track || !arrows) return;
    const [back, fwd] = arrows.querySelectorAll('button');
    const sync = () => {
      arrows.hidden = track.scrollWidth <= track.clientWidth + 4;
      back.disabled = track.scrollLeft < 4;
      fwd.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
    };
    [back, fwd].forEach((b) => b.addEventListener('click', () => {
      track.scrollBy({ left: Number(b.dataset.dir) * track.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
    }));
    track.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
  });

  // ---- Todos os jogos: search, order, verified, console ----
  const grid = document.getElementById('grid');
  if (grid) {
    const cards = [...grid.querySelectorAll('.vcard')];
    const q = document.getElementById('q');
    const orders = [...document.querySelectorAll('[data-ordem]')];
    const onlyVerified = document.getElementById('only-verified');
    const consoleButtons = [...document.querySelectorAll('.cons-line [data-console]')];
    const more = document.getElementById('more-console');
    const result = document.getElementById('result');
    const empty = document.getElementById('empty');
    const tools = document.querySelector('.tools');
    const filtersButton = document.querySelector('.mfilter');
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '');
    // Order: the card's number to sort by (biggest first), or the title for A–Z. "atualizados" has
    // no button but still works from the address (the old Novidades link used it).
    const KEYS = { alta: 'trend', estrelas: 'stars', novos: 'created', atualizados: 'pushed' };
    const SAYS = { alta: 'os mais seguidos agora primeiro', estrelas: 'os mais estrelados primeiro', novos: 'os mais novos no GitHub primeiro',
      atualizados: 'os atualizados há pouco primeiro', nome: 'em ordem alfabética' };
    const params = new URLSearchParams(location.search);
    const state = {
      q: params.get('q') || '',
      ordem: SAYS[params.get('ordem')] ? params.get('ordem') : 'alta',
      console: params.get('console') || '',
      verified: params.get('verificados') === '1',
    };
    q.value = state.q;

    const reorder = () => {
      const key = KEYS[state.ordem];
      const sorted = [...cards].sort((a, b) => (key
        ? Number(b.dataset[key]) - Number(a.dataset[key])
        : a.dataset.title.localeCompare(b.dataset.title, 'pt-BR')));
      grid.append(...sorted);
    };
    const apply = () => {
      const words = plain(state.q).split(/\s+/).filter(Boolean);
      let n = 0;
      for (const c of cards) {
        const ok = (!state.console || c.dataset.console === state.console) && (!state.verified || c.dataset.verified === '1')
          && words.every((w) => c.dataset.name.includes(w));
        c.hidden = !ok;
        if (ok) n++;
      }
      result.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = `${n} ${n === 1 ? 'jogo' : 'jogos'}${state.console ? ` de ${state.console}` : ''}${state.verified ? ' verificados' : ''}`;
      result.append(b, `, ${SAYS[state.ordem]}`);
      empty.hidden = n > 0;
      orders.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.ordem === state.ordem)));
      onlyVerified.setAttribute('aria-pressed', String(state.verified));
      consoleButtons.forEach((c) => c.classList.toggle('on', c.dataset.console === state.console));
      if (more) {
        const listed = consoleButtons.some((c) => c.dataset.console === state.console);
        more.value = listed ? '' : state.console;
        more.classList.toggle('on', !listed);
      }
      // The phone's Filtros button says how many choices differ from the start.
      const changed = (state.ordem !== 'alta') + state.verified;
      filtersButton.innerHTML = `Filtros${changed ? ` <b>${changed}</b>` : ''}`;
      const url = new URL(location.href);
      const set = (k, v) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
      set('q', state.q.trim());
      set('console', state.console);
      set('ordem', state.ordem !== 'alta' ? state.ordem : '');
      set('verificados', state.verified ? '1' : '');
      history.replaceState(null, '', url);
    };

    q.addEventListener('input', () => { state.q = q.value; apply(); });
    orders.forEach((o) => o.addEventListener('click', () => { state.ordem = o.dataset.ordem; reorder(); apply(); }));
    onlyVerified.addEventListener('click', () => { state.verified = !state.verified; apply(); });
    consoleButtons.forEach((c) => c.addEventListener('click', () => { state.console = c.dataset.console; apply(); }));
    if (more) more.addEventListener('change', () => { state.console = more.value; apply(); });
    filtersButton.addEventListener('click', () => {
      const open = !tools.classList.contains('open');
      tools.classList.toggle('open', open);
      filtersButton.setAttribute('aria-expanded', String(open));
    });
    if (state.ordem !== 'alta') reorder();
    apply();
    if (location.hash === '#busca') q.focus({ preventScroll: true });
    // A console chosen from another page: its button in view on the line that scrolls sideways.
    const chosen = consoleButtons.find((c) => c.dataset.console && c.dataset.console === state.console);
    if (chosen) chosen.parentElement.scrollLeft = chosen.offsetLeft - chosen.parentElement.offsetLeft - 16;
  }
})();
