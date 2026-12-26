(() => {
  if (window.amosShopReady) return;
  window.amosShopReady = true;

  document.addEventListener('click', (event) => {
    const word = event.target.closest('[data-shop-world]');
    if (!word) return;
    const shop = word.closest('.amos-shop');
    const world = word.dataset.shopWorld;
    shop.dataset.world = world;
    shop.querySelectorAll('[data-shop-world]').forEach((other) => other.setAttribute('aria-pressed', String(other === word)));
    shop.querySelectorAll('[data-panel]').forEach((panel) => (panel.hidden = panel.dataset.panel !== world));
  });
})();
