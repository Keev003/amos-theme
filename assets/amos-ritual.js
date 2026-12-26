/* AMOS ritual test: start-up screen, header tone, menu, hero slides, word reveal, stacked panels */
(() => {
  const d = document;
  const html = d.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const head = d.querySelector('.r-head');

  /* Header: cream type over photos and green sections, green type on cream */
  const tone = () => {
    if (!head) return;
    let dark = html.classList.contains('r-menu-open') || html.classList.contains('r-loading');
    if (!dark) {
      const y = head.offsetHeight / 2;
      for (const el of d.querySelectorAll('[data-r-dark]')) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= y && r.bottom >= y) { dark = true; break; }
      }
    }
    head.classList.toggle('is-dark', dark);
  };

  /* Menu */
  const menuBtn = d.querySelector('[data-r-menu]');
  const menu = d.getElementById('RMenu');
  const menuLabel = menuBtn && menuBtn.querySelector('[data-t]');
  const setMenu = (open) => {
    html.classList.toggle('r-menu-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
    if (menu) { menu.inert = !open; menu.setAttribute('aria-hidden', String(!open)); }
    if (menuLabel) { const t = open ? 'Close' : 'Menu'; menuLabel.textContent = t; menuLabel.dataset.t = t; }
    tone();
  };
  if (menu) menu.inert = true;
  if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!html.classList.contains('r-menu-open')));
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && html.classList.contains('r-menu-open')) { setMenu(false); menuBtn && menuBtn.focus(); }
  });

  /* Cart opens the theme's cart drawer; the count follows the theme's own cart updates */
  d.querySelectorAll('[data-r-cart]').forEach((btn) => btn.addEventListener('click', (e) => {
    const drawer = d.querySelector('cart-drawer');
    if (drawer && typeof drawer.open === 'function') { e.preventDefault(); setMenu(false); drawer.open(btn); }
  }));
  const bubble = d.getElementById('cart-icon-bubble');
  const counts = d.querySelectorAll('[data-r-count]');
  if (bubble && counts.length) {
    new MutationObserver(() => {
      const n = bubble.querySelector('.cart-count-bubble [aria-hidden]');
      const v = n ? n.textContent.trim() : '0';
      counts.forEach((c) => { c.textContent = v; const roll = c.closest('[data-t]'); if (roll) roll.dataset.t = 'Cart (' + v + ')'; });
    }).observe(bubble, { childList: true, subtree: true });
  }

  /* Hero slides */
  const heroes = [...d.querySelectorAll('.r-hero')].map((h) => {
    const all = [...h.querySelectorAll('.r-hero__slide')];
    const count = h.querySelector('[data-r-index]');
    const bar = h.querySelector('.r-hero__bar i');
    /* Photos for the current world (Boardroom or Block); Block borrows Boardroom's until it has its own */
    const pool = () => {
      const w = html.dataset.rWorld || 'boardroom';
      const mine = all.filter((s) => !s.dataset.world || s.dataset.world === w || s.dataset.world === 'both');
      if (mine.length) return mine;
      const fallback = all.filter((s) => s.dataset.world !== 'block');
      return fallback.length ? fallback : all;
    };
    let slides = pool();
    let i = 0;
    let timer;
    const run = () => {
      if (!bar || reduce) return;
      bar.classList.remove('run');
      void bar.offsetWidth;
      bar.classList.add('run');
    };
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      all.forEach((s) => s.classList.toggle('is-on', s === slides[i]));
      if (count) count.textContent = String(i + 1).padStart(2, '0');
    };
    const go = (n) => {
      if (slides.length < 2) return;
      show(n);
      start();
    };
    const start = () => { clearTimeout(timer); if (slides.length < 2 || reduce) return; run(); timer = setTimeout(() => go(i + 1), 6000); };
    const next = h.querySelector('[data-r-next]');
    if (next) next.addEventListener('click', () => go(i + 1));
    const reset = () => { slides = pool(); if (slides.length) show(0); start(); };
    d.addEventListener('amos:world', reset);
    if (slides.length && !slides.includes(all.find((s) => s.classList.contains('is-on')))) show(0);
    return { start };
  });

  /* Words light up as the paragraph scrolls through the screen */
  const texts = [...d.querySelectorAll('[data-r-words]')].map((el) => {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const ws = text.split(' ').map((word, k) => {
      const s = d.createElement('span');
      s.className = 'w';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = word;
      if (k) el.append(' ');
      el.append(s);
      return s;
    });
    return { el, ws };
  });
  const words = () => texts.forEach(({ el, ws }) => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.9 - r.top) / (r.height + vh * 0.4)));
    const n = reduce ? ws.length : Math.round(p * ws.length * 1.1);
    ws.forEach((w, k) => w.classList.toggle('on', k < n));
  });

  /* Each panel dims and settles back as the next one slides over it */
  const panels = [...d.querySelectorAll('.r-panel')];
  const stack = () => panels.forEach((p, k) => {
    const next = panels[k + 1];
    let c = 0;
    if (next && !reduce) c = Math.min(1, Math.max(0, 1 - next.getBoundingClientRect().top / window.innerHeight));
    p.style.setProperty('--cover', c.toFixed(3));
  });

  /* Product rows can be dragged with the mouse */
  d.querySelectorAll('.r-feat__row').forEach((row) => {
    let x0 = 0, s0 = 0, down = false, moved = false;
    row.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; x0 = e.clientX; s0 = row.scrollLeft; });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) { moved = true; row.classList.add('is-drag'); }
      row.scrollLeft = s0 - dx;
    });
    window.addEventListener('pointerup', () => { down = false; row.classList.remove('is-drag'); });
    row.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    row.addEventListener('dragstart', (e) => e.preventDefault());
  });

  let ticking = false;
  const frame = () => { tone(); words(); stack(); };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; frame(); });
  }, { passive: true });
  window.addEventListener('resize', frame);

  const ready = () => {
    html.classList.remove('r-loading');
    html.classList.add('r-ready');
    frame();
    heroes.forEach((h) => h.start());
  };

  /* Start-up screen: the mark fades up, the orange line loads, photos flicker in a window that opens to the full hero */
  const intro = async (loader) => {
    try { sessionStorage.setItem('amos-r-intro', '1'); } catch (e) {}
    const logo = loader.querySelector('.r-loader__logo');
    const bar = loader.querySelector('.r-loader__bar i');
    const win = loader.querySelector('.r-loader__frame');
    const imgs = [...win.querySelectorAll('img')];
    const count = loader.querySelector('.r-loader__count');
    const anim = (el, k, o) => el.animate(k, Object.assign({ fill: 'forwards' }, o)).finished;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const small = window.innerWidth < 750 ? 'inset(31% 22% 31% 22%)' : 'inset(28% 37% 28% 37%)';
    loader.style.animation = 'none';

    await anim(logo, [{ opacity: 0 }, { opacity: 0.3 }], { duration: 500, easing: 'ease-out' });
    const fill = anim(logo, [{ opacity: 0.3 }, { opacity: 1 }], { duration: 1100, easing: 'ease-in-out' });
    const t0 = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - t0) / 1100);
      if (count) count.textContent = String(Math.round(p * 100)).padStart(3, '0');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    await anim(bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1100, easing: 'cubic-bezier(.65,0,.35,1)' });
    await fill;

    win.style.visibility = 'visible';
    anim(loader.querySelector('.r-loader__bar'), [{ opacity: 1 }, { opacity: 0 }], { duration: 250 });
    await anim(win, [{ clipPath: 'inset(50% 50% 50% 50%)' }, { clipPath: small }], { duration: 600, easing: 'cubic-bezier(.65,0,.15,1)' });
    for (let k = 0; k < imgs.length; k++) {
      imgs.forEach((im, j) => im.classList.toggle('on', j === k));
      await wait(k === imgs.length - 1 ? 250 : 130);
    }
    anim(logo, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-out' });
    anim(loader.querySelector('.r-loader__center'), [{ transform: 'none' }, { transform: 'translateY(-2rem)' }], { duration: 600, easing: 'ease-out' });
    [count, loader.querySelector('.r-loader__tag')].forEach((el) => { if (el) anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); });
    await anim(win, [{ clipPath: small }, { clipPath: 'inset(0% 0% 0% 0%)' }], { duration: 1000, easing: 'cubic-bezier(.76,0,.24,1)' });
    ready();
    await anim(loader, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' });
    loader.remove();
  };

  const loader = d.querySelector('.r-loader');
  if (loader && html.classList.contains('r-loading')) {
    const go = () => intro(loader).catch(() => { loader.remove(); ready(); });
    const first = loader.querySelector('.r-loader__frame img:last-child');
    if (first && !first.complete) {
      let started = false;
      const once = () => { if (!started) { started = true; go(); } };
      first.addEventListener('load', once, { once: true });
      first.addEventListener('error', once, { once: true });
      setTimeout(once, 1200);
    } else go();
  } else {
    if (loader) loader.remove();
    ready();
  }
})();
