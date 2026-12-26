(() => {
  if (window.amosCellReady) return;
  window.amosCellReady = true;

  // Touch: swipe left for the second photo, right for the first. A tap still opens the product.
  let swipe = null;
  let swiped = false;
  document.addEventListener('pointerdown', (event) => {
    swiped = false;
    swipe = null;
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const cell = event.target.closest('.amos-cell');
    const media = cell && cell.querySelector('.amos-cell__media');
    if (!media || media.querySelectorAll('img').length < 2) return;
    if (event.clientY > media.getBoundingClientRect().bottom) return;
    swipe = { cell, x: event.clientX, y: event.clientY };
  });
  document.addEventListener('pointermove', (event) => {
    if (!swipe || !event.isPrimary) return;
    const dx = event.clientX - swipe.x;
    if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(event.clientY - swipe.y)) return;
    swipe.cell.classList.toggle('is-swapped', dx < 0);
    swiped = true;
    swipe = null;
  });
  ['pointerup', 'pointercancel'].forEach((type) => document.addEventListener(type, () => (swipe = null)));
  document.addEventListener(
    'click',
    (event) => {
      if (!swiped || !event.target.closest('.amos-cell__title, .amos-cell__media')) return;
      swiped = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  document.addEventListener('change', (event) => {
    const form = event.target.closest('.amos-cell__form');
    if (!form) return;
    const add = form.querySelector('.amos-cell__add');
    add.disabled = false;
    add.textContent = add.dataset.add;
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('.amos-cell__form');
    if (!form) return;
    event.preventDefault();
    const add = form.querySelector('.amos-cell__add');
    const error = form.querySelector('.amos-cell__error');
    const cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');
    const data = new FormData(form);
    if (cart && cart.getSectionsToRender) {
      data.append('sections', cart.getSectionsToRender().map((section) => section.id));
      data.append('sections_url', window.location.pathname);
      if (cart.setActiveElement) cart.setActiveElement(add);
    }
    error.textContent = '';
    add.disabled = true;
    add.textContent = add.dataset.adding;
    try {
      const response = await fetch(form.dataset.url, {
        method: 'POST',
        headers: { Accept: 'application/javascript', 'X-Requested-With': 'XMLHttpRequest' },
        body: data,
      });
      const state = await response.json();
      if (state.status) {
        error.textContent = state.description || state.message;
      } else if (cart && cart.renderContents) {
        cart.renderContents(state);
        cart.classList.remove('is-empty');
      } else {
        window.location.href = form.dataset.cart;
      }
    } catch (e) {
      error.textContent = 'Could not add to cart. Check your connection and try again.';
    }
    add.disabled = false;
    add.textContent = add.dataset.add;
  });
})();
