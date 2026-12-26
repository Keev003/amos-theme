(() => {
  const setup = (gallery) => {
    const viewer = gallery.querySelector('[id^="GalleryViewer"]');
    const thumbnails = gallery.querySelector('[id^="GalleryThumbnails"]');
    if (!viewer || !thumbnails || viewer.querySelector('.amos-gallery-arrow')) return;

    const step = (direction) => {
      const items = [...thumbnails.querySelectorAll('[data-target]')].filter((item) => item.offsetParent !== null);
      const current = items.findIndex((item) => item.querySelector('[aria-current]'));
      const next = items[(Math.max(current, 0) + direction + items.length) % items.length];
      if (next) next.querySelector('button').click();
    };

    [
      ['prev', -1, 'Previous photo', 'M15 5l-7 7 7 7'],
      ['next', 1, 'Next photo', 'M9 5l7 7-7 7'],
    ].forEach(([name, direction, label, path]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `amos-gallery-arrow amos-gallery-arrow--${name}`;
      button.setAttribute('aria-label', label);
      button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${path}"/></svg>`;
      button.addEventListener('click', () => step(direction));
      viewer.append(button);
    });

    gallery.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    });
  };

  const setupAll = () => document.querySelectorAll('media-gallery[data-desktop-layout="thumbnail_slider"]').forEach(setup);
  setupAll();
  document.addEventListener('shopify:section:load', setupAll);
})();
