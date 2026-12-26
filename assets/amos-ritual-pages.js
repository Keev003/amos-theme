/* AMOS ritual test: product page options and gallery, Boardroom / Block switch, collection sort */
(() => {
  const d = document;
  /* Product page: options pick the variant, price and button follow, quantity steps, gallery counter */
  d.querySelectorAll('[data-r-pdp]').forEach((pdp) => {
    const variants = JSON.parse(pdp.querySelector('[data-r-variants]').textContent);
    const idInput = pdp.querySelector('[data-r-variant-id]');
    const now = pdp.querySelector('[data-r-price-now]');
    const was = pdp.querySelector('[data-r-price-was]');
    const add = pdp.querySelector('.r-pdp__add');
    const addLabel = pdp.querySelector('[data-r-add-label]');
    const addPrice = pdp.querySelector('[data-r-add-price]');
    const stock = pdp.querySelector('[data-r-stock]');
    const pick = (user) => {
      const chosen = [...pdp.querySelectorAll('[data-r-option]:checked')].map((i) => i.value);
      const v = variants.find((x) => x.options.every((o, k) => o === chosen[k]));
      pdp.querySelectorAll('[data-r-option]').forEach((input) => {
        const k = Number(input.dataset.rOption);
        const test = chosen.slice(); test[k] = input.value;
        const match = variants.find((x) => x.options.every((o, j) => o === test[j]));
        input.closest('.r-pdp__value').classList.toggle('is-out', !match || !match.available);
      });
      if (!v) { add.disabled = true; addLabel.textContent = 'Unavailable'; return; }
      idInput.value = v.id;
      now.textContent = v.price; addPrice.textContent = v.price;
      if (v.compare) { was.textContent = v.compare; was.hidden = false; } else was.hidden = true;
      add.disabled = !v.available;
      add.removeAttribute('aria-disabled');
      addLabel.textContent = v.available ? 'Add to cart' : 'Sold out';
      stock.textContent = v.available ? 'In stock, ships from Oslo' : 'This size is sold out';
      if (user) { const url = new URL(location.href); url.searchParams.set('variant', v.id); history.replaceState(null, '', url); }
    };
    pdp.addEventListener('change', (e) => { if (e.target.matches('[data-r-option]')) pick(true); });
    pick();
    const qty = pdp.querySelector('input[name="quantity"]');
    pdp.querySelectorAll('[data-r-qty]').forEach((b) => b.addEventListener('click', () => {
      qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) + Number(b.dataset.rQty));
      qty.dispatchEvent(new Event('change', { bubbles: true }));
    }));
    const track = pdp.querySelector('.r-pdp__track');
    const index = pdp.querySelector('[data-r-media-index]');
    if (track && index && 'IntersectionObserver' in window) {
      const figs = [...track.children];
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) index.textContent = String(figs.indexOf(en.target) + 1).padStart(2, '0');
      }), { root: null, threshold: 0.55 });
      figs.forEach((f) => io.observe(f));
    }
    /* A tall info column scrolls until its end is in view, then holds */
    const stick = pdp.querySelector('.r-pdp__sticky');
    const head = d.querySelector('.r-head');
    const place = () => {
      if (!stick) return;
      const top = (head ? head.offsetHeight : 64) + 24;
      stick.style.top = Math.min(top, window.innerHeight - stick.offsetHeight - 24) + 'px';
    };
    place();
    window.addEventListener('resize', place);
    if ('ResizeObserver' in window && stick) new ResizeObserver(place).observe(stick);
  });

  /* Boardroom / Block: the switch recolours the whole site behind a full-screen wipe and remembers the choice.
     On shop pages the menu switch also opens that collection (data-r-world-href), so Block always lands on the Block page. */
  const html = d.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const worldButtons = [...d.querySelectorAll('[data-r-world-set]')];
  const current = () => html.dataset.rWorld || 'boardroom';
  const syncWorld = () => worldButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rWorldSet === current())));
  const applyWorld = (w) => {
    html.dataset.rWorld = w;
    try { localStorage.setItem('amos-world', w); } catch (e) {}
    syncWorld();
    d.dispatchEvent(new CustomEvent('amos:world', { detail: w }));
  };
  const replayLines = () => {
    if (reduce) return;
    d.querySelectorAll('.r-hero__copy [data-w="' + current() + '"] .r-line > span').forEach((span, k) => {
      span.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 1100, delay: 80 * k, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
    });
  };
  const samePath = (href) => location.pathname.replace(/\/$/, '') === new URL(href, location.href).pathname.replace(/\/$/, '');
  syncWorld();
  worldButtons.forEach((b) => b.addEventListener('click', async () => {
    const w = b.dataset.rWorldSet;
    const href = b.dataset.rWorldHref;
    const go = href && !samePath(href);
    if (w === current() && !go) return;
    const wipe = d.createElement('div');
    if (reduce || !wipe.animate) { if (go) { location.href = href; } else { applyWorld(w); } return; }
    wipe.className = 'r-wipe r-wipe--' + w;
    wipe.setAttribute('aria-hidden', 'true');
    const label = d.createElement('span');
    label.textContent = b.dataset.label || w;
    wipe.append(label);
    d.body.append(wipe);
    const ease = 'cubic-bezier(0.65, 0, 0.15, 1)';
    await wipe.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 650, easing: ease, fill: 'forwards' }).finished;
    label.animate([{ opacity: 0, transform: 'translateY(30%)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out', fill: 'forwards' });
    if (go) { location.href = href; return; }
    applyWorld(w);
    replayLines();
    await new Promise((r) => setTimeout(r, 420));
    await wipe.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 750, easing: ease, fill: 'forwards' }).finished;
    wipe.remove();
  }));
  /* Coming back with the browser's back button: drop a wipe left covering the page */
  window.addEventListener('pageshow', (e) => { if (e.persisted) d.querySelectorAll('.r-wipe').forEach((x) => x.remove()); });

  /* Our story: the big Block / Boardroom words in the title and the site switch are one and the same */
  d.querySelectorAll('.amos-worlds').forEach((story) => {
    const word = (w) => story.querySelector('[data-world-to="' + (w === 'block' ? 'one' : 'two') + '"]');
    const sync = (w) => { const b = word(w); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); };
    sync(current());
    d.addEventListener('amos:world', (e) => sync(e.detail));
    story.querySelectorAll('[data-world-to]').forEach((b) => b.addEventListener('click', () => {
      const w = b.dataset.worldTo === 'one' ? 'block' : 'boardroom';
      if (w !== current()) applyWorld(w);
    }));
  });

  /* Collection sort */
  d.querySelectorAll('[data-r-sort]').forEach((s) => s.addEventListener('change', () => {
    const url = new URL(location.href); url.searchParams.set('sort_by', s.value); url.searchParams.delete('page');
    location.href = url;
  }));
})();
