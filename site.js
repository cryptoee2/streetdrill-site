/*
 * streetdrill.app, every page (loaded with defer). The pages' Content-Security-Policy allows scripts from this
 * site only, so page code lives in files like this one, never inline.
 */

// Footer year: the pages say 2026; show the current year without editing every page each January.
document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

// Phone menu (<details class="menu"> in the top bar, shown under 860px): close it after a link is chosen,
// on a tap outside it, or on Escape.
document.querySelectorAll('details.menu').forEach(menu => {
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
  document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
});

// /cities/ (scripts/site/city-pages/build.mjs): every city is already in the page, A to Z. This adds the
// search, the A to Z / by state switch and the "not on the list yet" box; without it the page is a plain list.
(() => {
  const list = document.getElementById('city-list');
  const box = document.querySelector('.hub-search');
  if (!list || !box) return;
  const input = document.getElementById('city-search');
  const count = document.getElementById('city-count');
  const miss = document.getElementById('city-miss');
  const bar = document.querySelector('.hub-az');
  const total = Number(list.dataset.total);
  // The same normalizing as build.mjs's searchWords(): "St. Paul" and "saint paul" match alike.
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\bst\b/g, 'saint').replace(/\bft\b/g, 'fort').replace(/\bmt\b/g, 'mount').replace(/\s+/g, ' ').trim();

  // By state: the same entries, copied once into a list grouped by state.
  const byState = document.createElement('div');
  byState.hidden = true;
  const items = [...list.querySelectorAll('li')];
  const states = [...new Set(items.map(li => li.dataset.n))].sort((a, b) => a.localeCompare(b));
  for (const name of states) {
    const section = document.createElement('section');
    section.className = 'hub-group';
    const h = document.createElement('h2');
    h.textContent = name;
    const ul = document.createElement('ul');
    items.filter(li => li.dataset.n === name).forEach(li => ul.appendChild(li.cloneNode(true)));
    section.append(h, ul);
    byState.appendChild(section);
  }
  list.after(byState);

  let shown = list;
  const sent = new Set();
  let timer = 0;
  function update() {
    const q = norm(input.value);
    const words = q ? q.split(' ') : [];
    let matches = 0;
    for (const li of shown.querySelectorAll('li')) {
      const isState = q && (q === li.dataset.s.toLowerCase() || q === norm(li.dataset.n));
      // Each word typed must start a word of the entry: "san ant" finds San Antonio, not Florissant.
      li.kw ??= li.dataset.k.split(' ');
      const hit = !q || isState || words.every(w => li.kw.some(k => k.startsWith(w)));
      li.hidden = !hit;
      if (hit) matches++;
    }
    for (const section of shown.querySelectorAll('.hub-group')) section.hidden = !section.querySelector('li:not([hidden])');
    count.textContent = !q ? `Showing all ${total} cities` : matches ? `${matches} ${matches === 1 ? 'city matches' : 'cities match'} "${input.value.trim()}"` : `No city matches "${input.value.trim()}"`;
    miss.hidden = !q || matches > 0;
    // A search that finds nothing tells us which cities people look for: the text only, once they've
    // stopped typing, cut short (privacy policy, "This website"). analytics.js defines gtag on the live site only.
    clearTimeout(timer);
    if (q && !matches && q.length >= 3) {
      timer = setTimeout(() => {
        const term = input.value.trim().slice(0, 40);
        if (typeof window.gtag === 'function' && !sent.has(term)) {
          sent.add(term);
          window.gtag('event', 'city_not_found', { search_term: term });
        }
      }, 1500);
    }
  }

  box.querySelectorAll('[data-order]').forEach(button => {
    button.addEventListener('click', () => {
      const state = button.dataset.order === 'state';
      box.querySelectorAll('[data-order]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      list.hidden = state;
      byState.hidden = !state;
      bar.hidden = state;
      shown = state ? byState : list;
      update();
    });
  });
  input.addEventListener('input', update);
  input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { input.value = ''; update(); } });
  box.hidden = false;
  count.hidden = false;
})();

// The games' videos (a.gvid, written by scripts/game-videos/site.mjs): play on the page, in a dialog, instead
// of leaving for YouTube. The player is YouTube's no-cookie one and loads only when a video is opened. A phone
// held upright gets the vertical cut when there is one (data-yt-tall). Without <dialog> the link works as it is.
const playable = document.querySelectorAll('a.gvid[data-yt]');
if (playable.length && 'HTMLDialogElement' in window) {
  const box = document.createElement('dialog');
  box.className = 'vbox';
  const bar = document.createElement('div');
  bar.className = 'vbox-bar';
  const name = document.createElement('strong');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'vbox-close';
  close.textContent = 'Close';
  bar.append(name, close);
  const frame = document.createElement('div');
  frame.className = 'vbox-frame';
  box.append(bar, frame);
  document.body.append(box);

  close.addEventListener('click', () => box.close());
  // A click on the backdrop (the dialog itself, outside its children) closes it too.
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  // Closing takes the player away, which is what stops the sound.
  box.addEventListener('close', () => frame.replaceChildren());

  playable.forEach(link => {
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const tall = link.dataset.ytTall && window.matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
      const player = document.createElement('iframe');
      player.src = `https://www.youtube-nocookie.com/embed/${tall ? link.dataset.ytTall : link.dataset.yt}?autoplay=1&rel=0&playsinline=1`;
      player.title = link.getAttribute('aria-label') || 'Video';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      box.classList.toggle('tall', Boolean(tall));
      name.textContent = link.closest('.game')?.querySelector('h3')?.textContent || '';
      frame.replaceChildren(player);
      box.showModal();
    });
  });
}
