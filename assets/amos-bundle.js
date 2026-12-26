(() => {
  if (window.amosBundleReady) return;
  window.amosBundleReady = true;

  const mainForm = (bundle) => bundle.closest('.product__info-container').querySelector('form[action*="/cart/add"] [name="id"]');

  // The size of the colour being viewed comes from the normal size picker above the box.
  const refresh = (bundle) => {
    const variants = JSON.parse(bundle.querySelector('[data-variants]').textContent);
    const input = mainForm(bundle);
    const current = variants.find((variant) => input && String(variant.id) === input.value);
    const other = bundle.querySelector('input[name="amos-bundle-size"]:checked');
    const add = bundle.querySelector('.amos-bundle__add');
    bundle.querySelector('[data-current-size]').textContent = current ? current.title : '';
    const ready = current && current.available && other && !('demo' in bundle.dataset);
    add.disabled = !ready;
    if (current && !current.available) add.textContent = 'This size is sold out';
    else add.textContent = other ? add.dataset.add : add.dataset.select;
  };

  const bundles = () => document.querySelectorAll('.amos-bundle');
  const refreshAll = () => bundles().forEach(refresh);

  document.addEventListener('change', (event) => {
    if (!event.target.closest('.product__info-container')) return;
    refreshAll();
    setTimeout(refreshAll, 600);
    setTimeout(refreshAll, 1800);
  });
  document.addEventListener('shopify:section:load', refreshAll);

  document.addEventListener('click', async (event) => {
    const add = event.target.closest('.amos-bundle__add');
    if (!add || add.disabled) return;
    const bundle = add.closest('.amos-bundle');
    const error = bundle.querySelector('.amos-bundle__error');
    const other = bundle.querySelector('input[name="amos-bundle-size"]:checked');
    const cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');
    const quantityInput = bundle.closest('.product__info-container').querySelector('[name="quantity"]');
    const quantity = Math.max(1, parseInt(quantityInput && quantityInput.value, 10) || 1);
    const body = {
      items: [mainForm(bundle).value, other.value].map((id) => ({ id: Number(id), quantity })),
    };
    if (cart && cart.getSectionsToRender) {
      body.sections = cart.getSectionsToRender().map((section) => section.id);
      body.sections_url = window.location.pathname;
      if (cart.setActiveElement) cart.setActiveElement(add);
    }
    error.textContent = '';
    add.disabled = true;
    add.textContent = 'Adding…';
    try {
      const response = await fetch(bundle.dataset.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const state = await response.json();
      if (state.status) {
        error.textContent = state.description || state.message;
      } else if (cart && cart.renderContents) {
        cart.renderContents(state);
        cart.classList.remove('is-empty');
      } else {
        window.location.href = bundle.dataset.cart;
      }
    } catch (e) {
      error.textContent = 'Could not add to cart. Check your connection and try again.';
    }
    refresh(bundle);
  });

  refreshAll();
})();
