/* Discount code field for the cart page and cart drawer.
   Uses Shopify's own Cart AJAX API (/cart/update.js with "discount"). No third-party code. */
(function () {
  var root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';
  var MSG_KEY = 'amos-disc-msg';
  var css = '.amos-disc{display:grid;gap:.8rem;margin:0 0 1.6rem;text-align:left}' +
    '.amos-disc__label{font-size:1.2rem;letter-spacing:.08em;text-transform:uppercase}' +
    '.amos-disc__row{display:flex;gap:.8rem}' +
    '.amos-disc__input{flex:1;min-width:0;min-height:4.4rem;padding:0 1.2rem;border:1px solid rgba(16,75,59,.45);border-radius:0;background:transparent;color:inherit;font:inherit;font-size:max(16px,1.5rem);text-transform:uppercase;letter-spacing:.04em}' +
    '.amos-disc__input:focus-visible{outline:2px solid rgb(180,82,30);outline-offset:1px}' +
    '.amos-disc__btn{min-height:4.4rem;padding:0 1.8rem;border:0;border-radius:0;background:rgb(16,75,59);color:rgb(255,252,246);font:600 1.3rem/1 inherit;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}' +
    '.amos-disc__btn:hover{background:rgb(180,82,30)}.amos-disc__btn:focus-visible{outline:2px solid rgb(180,82,30);outline-offset:2px}.amos-disc__btn[disabled]{opacity:.6;cursor:wait}' +
    '.amos-disc__codes{display:flex;flex-wrap:wrap;gap:.6rem;margin:0;padding:0;list-style:none}' +
    '.amos-disc__codes li{display:inline-flex;align-items:center;gap:.6rem;padding:.4rem .4rem .4rem 1rem;background:rgba(16,75,59,.08);font-size:1.3rem;letter-spacing:.04em}' +
    '.amos-disc__codes button{min-width:3.2rem;min-height:3.2rem;border:0;background:none;color:inherit;font-size:1.8rem;line-height:1;cursor:pointer}' +
    '.amos-disc__codes button:focus-visible{outline:2px solid rgb(180,82,30)}' +
    '.amos-disc__msg{margin:0;font-size:1.3rem;min-height:1.3em}.amos-disc__msg.is-bad{color:rgb(180,82,30)}';
  var n = 0;

  function markup() {
    n += 1;
    var id = 'AmosDiscount-' + n;
    return '<div class="amos-disc" data-amos-disc>' +
      '<form class="amos-disc__form" novalidate>' +
      '<label class="amos-disc__label" for="' + id + '">Discount code</label>' +
      '<div class="amos-disc__row"><input id="' + id + '" class="amos-disc__input" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done">' +
      '<button type="submit" class="amos-disc__btn">Apply</button></div>' +
      '</form>' +
      '<ul class="amos-disc__codes" role="list" aria-label="Applied discount codes"></ul>' +
      '<p class="amos-disc__msg" role="status" aria-live="polite"></p></div>';
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function codesOf(cart) { return (cart && cart.discount_codes) || []; }
  function getCart() { return fetch(root + 'cart.js', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }); }

  function paint(box, cart, msg, bad) {
    var list = box.querySelector('.amos-disc__codes');
    list.innerHTML = codesOf(cart).filter(function (c) { return c.applicable; }).map(function (c) {
      return '<li><span>' + esc(c.code) + '</span><button type="button" data-amos-disc-remove="' + esc(c.code) + '" aria-label="Remove discount code ' + esc(c.code) + '">×</button></li>';
    }).join('');
    var m = box.querySelector('.amos-disc__msg');
    if (msg !== undefined) { m.textContent = msg; m.classList.toggle('is-bad', !!bad); }
  }

  function update(codes, box) {
    var body = { discount: codes.join(',') };
    var inDrawer = !!box.closest('cart-drawer');
    if (inDrawer) { body.sections = 'cart-drawer,cart-icon-bubble'; body.sections_url = location.pathname; }
    return fetch(root + 'cart/update.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  /* Show the new totals: the drawer re-renders in place, the cart page reloads */
  function refresh(box, cart, msg, bad) {
    var drawer = box.closest('cart-drawer');
    if (drawer && cart.sections && typeof drawer.renderContents === 'function') {
      drawer.renderContents(cart);
      setTimeout(function () {
        var nb = document.querySelector('cart-drawer [data-amos-disc]');
        if (nb) { paint(nb, cart, msg, bad); var i = nb.querySelector('input'); if (i) i.focus(); }
      }, 60);
    } else {
      try { sessionStorage.setItem(MSG_KEY, JSON.stringify({ msg: msg, bad: !!bad })); } catch (e) {}
      location.reload();
    }
  }

  function apply(box, code) {
    var btn = box.querySelector('.amos-disc__btn');
    btn.disabled = true;
    getCart().then(function (cart) {
      var current = codesOf(cart).filter(function (c) { return c.applicable; }).map(function (c) { return c.code; });
      if (current.some(function (c) { return c.toLowerCase() === code.toLowerCase(); })) {
        btn.disabled = false; paint(box, cart, 'That code is already applied.'); return null;
      }
      return update(current.concat(code), box).then(function (next) {
        var hit = codesOf(next).filter(function (c) { return c.code.toLowerCase() === code.toLowerCase(); })[0];
        if (hit && hit.applicable) return refresh(box, next, 'Code ' + hit.code + ' applied.');
        /* Not valid for this cart: take it off again so checkout stays clean */
        return update(current, box).then(function (clean) {
          refresh(box, clean, 'That code can’t be used with this cart.', true);
        });
      });
    }).catch(function () {
      btn.disabled = false;
      paint(box, {}, 'Something went wrong. Try again, or add the code at checkout.', true);
    });
  }

  function remove(box, code) {
    getCart().then(function (cart) {
      var rest = codesOf(cart).filter(function (c) { return c.applicable && c.code.toLowerCase() !== code.toLowerCase(); }).map(function (c) { return c.code; });
      return update(rest, box).then(function (next) { refresh(box, next, 'Code ' + code + ' removed.'); });
    });
  }

  function place(target, before) {
    if (!target || target.querySelector('[data-amos-disc]')) return null;
    var wrap = document.createElement('div');
    wrap.innerHTML = markup();
    var box = wrap.firstChild;
    target.insertBefore(box, before && before.parentNode === target ? before : target.firstChild);
    return box;
  }

  function inject() {
    var boxes = [];
    var drawer = document.querySelector('cart-drawer:not(.is-empty) .drawer__footer');
    if (drawer) boxes.push(place(drawer, drawer.querySelector('.cart-drawer__footer')));
    var page = document.querySelector('#main-cart-footer:not(.is-empty) .cart__blocks');
    if (page) boxes.push(place(page, page.firstElementChild));
    boxes = boxes.filter(Boolean);
    if (!boxes.length) return;
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(MSG_KEY) || 'null'); sessionStorage.removeItem(MSG_KEY); } catch (e) {}
    getCart().then(function (cart) {
      boxes.forEach(function (b) { paint(b, cart, saved ? saved.msg : undefined, saved && saved.bad); });
    }).catch(function () {});
  }

  document.addEventListener('submit', function (e) {
    var form = e.target.closest && e.target.closest('.amos-disc__form');
    if (!form) return;
    e.preventDefault();
    var box = form.closest('[data-amos-disc]');
    var code = form.querySelector('input').value.trim();
    if (!code) { paint(box, {}, 'Enter a discount code.', true); form.querySelector('input').focus(); return; }
    apply(box, code);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-amos-disc-remove]');
    if (!b) return;
    remove(b.closest('[data-amos-disc]'), b.getAttribute('data-amos-disc-remove'));
  });

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var t;
  function soon() { clearTimeout(t); t = setTimeout(inject, 40); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject); else inject();
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
})();
