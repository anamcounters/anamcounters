/* ================================================================
   ANAM — product detail page

   Reads the product from GET /api/content, keeps the chosen colour in
   the URL so the page can be shared, and shares the cart and the theme
   with the storefront through localStorage.

   Contents
   1. Motion
   2. Helpers
   3. Cart and theme (same keys as script.js)
   4. Drawer, toast, badge
   5. Product rendering: colour, specifications, quantity
   ================================================================ */

(function () {
  'use strict';

  /* ----------------------------------------------------------------
     1. Motion
     ---------------------------------------------------------------- */
  const MOTION = {
    ease: 'cubic-bezier(0.45, 0, 0.15, 1)',
    reveal: 1400,
    stagger: 150,
    image: 1600,
    swap: 900,
    fill: 700,
  };

  (function applyMotion() {
    const style = document.documentElement.style;
    style.setProperty('--m-ease', MOTION.ease);
    style.setProperty('--m-reveal', MOTION.reveal + 'ms');
    style.setProperty('--m-stagger', MOTION.stagger + 'ms');
    style.setProperty('--m-image', MOTION.image + 'ms');
    style.setProperty('--m-swap', MOTION.swap + 'ms');
    style.setProperty('--m-fill', MOTION.fill + 'ms');
  })();

  /* ----------------------------------------------------------------
     2. Helpers
     ---------------------------------------------------------------- */
  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  let reduceMotion = reduceQuery.matches;

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', (event) => { reduceMotion = event.matches; });
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character]));
  }

  function moneyValue(amount) {
    const rounded = Math.round(Number(amount) * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  }

  function colourOf(product, colourId) {
    const colours = (product && product.colors) || [];
    return colours.find((colour) => colour.id === colourId) || colours[0] || null;
  }

  const CURRENCY_LABEL = () => CURRENCY;

  /* ----------------------------------------------------------------
     3. Cart and theme
     ---------------------------------------------------------------- */
  const CART_KEY = 'anam.cart';
  const cart = new Map();

  let CURRENCY = 'AED';

  const formatKey = (productId, colourId) => productId + '::' + colourId;

  function parseKey(key) {
    const parts = String(key).split('::');
    return { productId: parts[0], colourId: parts[1] || '' };
  }

  function lineOf(key, products) {
    const parsed = parseKey(key);
    const product = products.find((item) => item.id === parsed.productId);
    if (!product) return null;
    const colour = colourOf(product, parsed.colourId);
    if (!colour) return null;
    return { key: formatKey(product.id, colour.id), product: product, colour: colour, qty: cart.get(key) || 0 };
  }

  function cartLines(products) {
    return Array.from(cart.keys()).map((key) => lineOf(key, products)).filter(Boolean);
  }

  function restoreCart(products) {
    cart.clear();
    let stored = null;
    try {
      stored = JSON.parse(window.localStorage.getItem(CART_KEY) || 'null');
    } catch (error) {
      stored = null;
    }
    if (!stored || typeof stored !== 'object') return;

    Object.keys(stored).forEach((storedKey) => {
      const parsed = parseKey(storedKey);
      const product = products.find((item) => item.id === parsed.productId);
      if (!product) return;
      const colour = colourOf(product, parsed.colourId);
      if (!colour) return;
      const qty = Math.round(Number(stored[storedKey]));
      if (!Number.isFinite(qty) || qty < 1) return;
      cart.set(formatKey(product.id, colour.id), Math.min(product.qtyLimit || 99, qty));
    });
  }

  function persistCart() {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart)));
    } catch (error) {
      /* storage may be unavailable; the cart still works for this visit */
    }
  }

  /* ----------------------------------------------------------------
     4. Drawer, toast, badge
     ---------------------------------------------------------------- */
  const cartEl = $('#cart');
  const scrimEl = $('#cartScrim');
  const cartOpenBtn = $('#cartOpen');
  const cartCloseBtn = $('#cartClose');
  const cartItemsEl = $('#cartItems');
  const cartEmptyEl = $('#cartEmpty');
  const cartCountEl = $('#cartCount');
  const cartStatusEl = $('#cartStatus');
  const cartSubtotalEl = $('#cartSubtotal');
  const cartTotalEl = $('#cartTotal');
  const toastEl = $('#toast');
  const toastTextEl = $('#toastText');

  let PRODUCTS = [];
  let previouslyFocused = null;
  let toastTimer = 0;

  function showToast(message) {
    clearTimeout(toastTimer);
    toastTextEl.textContent = message;
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
  }

  function popBadge() {
    cartCountEl.classList.remove('is-pop');
    void cartCountEl.offsetWidth;
    cartCountEl.classList.add('is-pop');
  }

  cartCountEl.addEventListener('animationend', () => cartCountEl.classList.remove('is-pop'));

  function cartItemMarkup(line) {
    const product = line.product;
    const colour = line.colour;
    const thumb = colour.image
      ? '<div class="swap">' +
          '<img class="swap__img swap__img--light" src="' + esc(colour.image) + '" alt="" loading="lazy" decoding="async">' +
          (colour.imageDark
            ? '<img class="swap__img swap__img--dark" src="' + esc(colour.imageDark) + '" alt="" loading="lazy" decoding="async">'
            : '') +
        '</div>'
      : '<div class="cart-item__placeholder" aria-hidden="true">' +
          '<svg class="logo" viewBox="0 0 1433 320"><use href="#anam-logo"></use></svg>' +
        '</div>';

    const name = product.name + ', ' + colour.name;

    return '<li class="cart-item" data-key="' + esc(line.key) + '">' +
        '<div class="cart-item__thumb">' + thumb + '</div>' +
        '<div>' +
          '<p class="cart-item__name">' + esc(product.name) + '</p>' +
          '<p class="cart-item__colour">' + esc(colour.name) + '</p>' +
          '<p class="cart-item__unit"><span class="money__cur">' + esc(CURRENCY) + '</span> ' + esc(moneyValue(product.price)) + '</p>' +
          '<div class="cart-item__controls">' +
            '<div class="qty qty--sm" role="group" aria-label="Quantity for ' + esc(name) + '">' +
              '<button class="qty__btn" type="button" data-cart-step="-1" data-key="' + esc(line.key) + '" aria-label="Decrease quantity for ' + esc(name) + '">−</button>' +
              '<span class="qty__val">' + line.qty + '</span>' +
              '<button class="qty__btn" type="button" data-cart-step="1" data-key="' + esc(line.key) + '" aria-label="Increase quantity for ' + esc(name) + '">+</button>' +
            '</div>' +
            '<button class="cart-item__remove" type="button" data-remove="' + esc(line.key) + '" aria-label="Remove ' + esc(name) + ' from cart">Remove</button>' +
          '</div>' +
        '</div>' +
        '<p class="cart-item__line"><span>' + esc(CURRENCY) + '</span>' + esc(moneyValue(product.price * line.qty)) + '</p>' +
      '</li>';
  }

  function renderCart(focusKey) {
    const lines = cartLines(PRODUCTS);

    cartEmptyEl.hidden = lines.length > 0;
    cartItemsEl.innerHTML = lines.map(cartItemMarkup).join('');

    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    cartCountEl.textContent = String(count);
    cartCountEl.classList.toggle('is-zero', count === 0);
    cartOpenBtn.setAttribute('aria-label', 'Open cart — ' + count + ' item' + (count === 1 ? '' : 's'));

    const total = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
    if (cartSubtotalEl) cartSubtotalEl.textContent = moneyValue(total);
    if (cartTotalEl) cartTotalEl.textContent = moneyValue(total);

    cartStatusEl.textContent = count
      ? 'Cart updated. ' + count + ' item' + (count === 1 ? '' : 's') + '. Total ' + CURRENCY + ' ' + moneyValue(total) + '.'
      : 'Cart is empty.';

    if (focusKey) {
      const row = Array.from(cartItemsEl.children).find((node) => node.dataset.key === focusKey);
      const target = row && (row.querySelector('[data-cart-step="1"]') || row.querySelector('[data-remove]'));
      if (target) target.focus({ preventScroll: true });
    }
  }

  function changeCartQty(key, delta) {
    const line = lineOf(key, PRODUCTS);
    if (!line) return;
    const next = line.qty + delta;
    if (next < 1 || next > (line.product.qtyLimit || 99)) return;
    cart.set(line.key, next);
    persistCart();
    renderCart(line.key);
  }

  function removeFromCart(key) {
    cart.delete(key);
    persistCart();
    renderCart();
    if (cartCloseBtn) cartCloseBtn.focus({ preventScroll: true });
  }

  function openCart() {
    if (cartEl.classList.contains('is-open')) return;
    previouslyFocused = document.activeElement;
    cartEl.inert = false;
    cartEl.setAttribute('aria-hidden', 'false');
    cartEl.classList.add('is-open');
    scrimEl.classList.add('is-open');
    scrimEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    cartCloseBtn.focus({ preventScroll: true });
  }

  function closeCart() {
    if (!cartEl.classList.contains('is-open')) return;
    cartEl.classList.remove('is-open');
    scrimEl.classList.remove('is-open');
    document.body.classList.remove('is-locked');

    const back = previouslyFocused && previouslyFocused !== document.body &&
      previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function'
      ? previouslyFocused
      : cartOpenBtn;
    back.focus({ preventScroll: true });

    cartEl.setAttribute('aria-hidden', 'true');
    scrimEl.setAttribute('aria-hidden', 'true');
    cartEl.inert = true;
  }

  function trapCartFocus(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeCart();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusables = $$('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])', cartEl)
      .filter((element) => element.offsetParent !== null);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function initCartUi() {
    cartOpenBtn.addEventListener('click', openCart);
    cartCloseBtn.addEventListener('click', closeCart);
    scrimEl.addEventListener('click', closeCart);
    cartEl.addEventListener('keydown', trapCartFocus);

    document.addEventListener('click', (event) => {
      const link = event.target.closest('[data-cart-open]');
      if (!link) return;
      event.preventDefault();
      openCart();
    });

    cartItemsEl.addEventListener('click', (event) => {
      const step = event.target.closest('[data-cart-step]');
      if (step) {
        changeCartQty(step.dataset.key, Number(step.dataset.cartStep));
        return;
      }
      const remove = event.target.closest('[data-remove]');
      if (remove) removeFromCart(remove.dataset.remove);
    });

    window.addEventListener('storage', (event) => {
      if (event.key !== CART_KEY) return;
      restoreCart(PRODUCTS);
      renderCart();
    });
  }

  /* ----------------------------------------------------------------
     5. Product rendering
     ---------------------------------------------------------------- */
  function imgNote() {
    return DISCLAIMER ? '<p class="img-note">' + esc(DISCLAIMER) + '</p>' : '';
  }

  let DISCLAIMER = '';

  function mediaMarkup(product, colour) {
    if (!colour || !colour.image) {
      return '<div class="product__media">' +
          '<div class="placeholder" role="img" aria-label="' + esc(product.name + ' — photography forthcoming') + '">' +
            '<svg class="placeholder__logo" viewBox="0 0 1433 320" aria-hidden="true"><use href="#anam-logo"></use></svg>' +
            '<span class="placeholder__name">' + esc(product.shortName || product.name) + '</span>' +
            '<span class="placeholder__note">Photography forthcoming</span>' +
          '</div>' +
          imgNote() +
        '</div>';
    }

    return '<div class="product__media" data-fade>' +
        '<div class="swap" data-swap>' +
          '<img class="swap__img swap__img--light" src="' + esc(colour.image) + '" alt="' +
            esc(product.name + ' in ' + colour.name) + '" decoding="async" draggable="false" id="productLight">' +
          (colour.imageDark
            ? '<img class="swap__img swap__img--dark" src="' + esc(colour.imageDark) + '" alt="" aria-hidden="true" decoding="async" draggable="false" id="productDark">'
            : '') +
        '</div>' +
        imgNote() +
      '</div>';
  }

  function specsMarkup(product) {
    const specs = product.specifications || [];
    if (!specs.length) return '';
    return specs.map((spec) =>
      '<div class="spec"><dt>' + esc(spec.label) + '</dt><dd>' + esc(spec.value) + '</dd></div>'
    ).join('');
  }

  function swatchMarkup(product, colour, activeId) {
    return '<button class="swatch' + (colour.id === activeId ? ' is-active' : '') + '" type="button"' +
      ' style="--swatch:' + esc(colour.swatch || '#000000') + '"' +
      ' data-swatch="' + esc(colour.id) + '"' +
      ' aria-pressed="' + (colour.id === activeId ? 'true' : 'false') + '"' +
      ' aria-label="' + esc(colour.name) + '"></button>';
  }

  const state = { product: null, colour: null, qty: 1 };

  function paintLineTotal() {
    const node = $('#lineTotal');
    if (!node || !state.colour) return;
    node.innerHTML = '<span>' + esc(CURRENCY_LABEL()) + '</span>' +
      esc(moneyValue(state.product.price * state.qty));
  }

  function paintQty(force) {
    const value = $('#qtyValue');
    /* while you are typing, the field keeps your digits; everywhere else
       it follows the stored quantity */
    if (value && (force || document.activeElement !== value)) value.value = String(state.qty);
    const down = $('[data-qty="-1"]');
    const up = $('[data-qty="1"]');
    if (down) down.disabled = state.qty <= 1;
    if (up) up.disabled = state.qty >= (state.product.qtyLimit || 99);
    paintLineTotal();
  }

  function applyImages(colour) {
    const swapEl = $('[data-swap]');
    if (!swapEl) return;
    const light = $('.swap__img--light', swapEl);
    const dark = $('.swap__img--dark', swapEl);
    if (light) {
      light.src = colour.image || '';
      light.alt = state.product.name + ' in ' + colour.name;
    }
    if (dark) {
      if (colour.imageDark) { dark.src = colour.imageDark; } else { dark.removeAttribute('src'); }
    }
  }

  /** Preload, slide the photo out, change it at the seam, slide it back in.
      direction > 0 moves forward (old leaves left, new enters right);
      direction < 0 moves backward (old leaves right, new enters left). */
  function slideSwap(url, apply, direction) {
    const swapEl = $('[data-swap]');
    if (!swapEl || reduceMotion) { apply(); return; }

    const dir = direction < 0 ? -1 : 1;
    const half = MOTION.swap / 2;
    const ease = MOTION.ease;
    const token = (swapEl.__token || 0) + 1;
    swapEl.__token = token;

    const run = () => {
      if (swapEl.__token !== token) return;
      swapEl.style.transition = 'transform ' + half + 'ms ' + ease;
      swapEl.style.transform = 'translate3d(' + (-100 * dir) + '%, 0, 0)';
      window.setTimeout(() => {
        if (swapEl.__token !== token) return;
        apply();
        swapEl.style.transition = 'none';
        swapEl.style.transform = 'translate3d(' + (100 * dir) + '%, 0, 0)';
        void swapEl.offsetWidth;            // commit the jump to the far edge
        swapEl.style.transition = 'transform ' + half + 'ms ' + ease;
        swapEl.style.transform = 'translate3d(0, 0, 0)';
      }, half);
    };

    if (!url) { run(); return; }
    const preload = new Image();
    preload.onload = run;
    preload.onerror = run;
    preload.src = url;
  }

  function selectColour(colour, animate) {
    if (!colour || !state.product) return;
    const oldColour = state.colour;
    const changed = !state.colour || state.colour.id !== colour.id;
    state.colour = colour;

    const name = $('[data-colour-name]');
    if (name) name.textContent = colour.name;

    $$('[data-swatch]').forEach((swatch) => {
      const active = swatch.dataset.swatch === colour.id;
      swatch.classList.toggle('is-active', active);
      swatch.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (changed) {
      if (animate) {
        const colours = state.product.colors || [];
        const oldIndex = oldColour ? colours.findIndex((c) => c.id === oldColour.id) : -1;
        const newIndex = colours.findIndex((c) => c.id === colour.id);
        const direction = oldIndex < 0 || newIndex >= oldIndex ? 1 : -1;
        slideSwap(colour.image, () => applyImages(colour), direction);
      }
      else applyImages(colour);

      try {
        const url = 'product.html?id=' + encodeURIComponent(state.product.id) +
          '&colour=' + encodeURIComponent(colour.id);
        window.history.replaceState(null, '', url);
      } catch (error) { /* file:// or blocked history */ }

      /* a new colour starts its own count of one, so each colour goes
         into the cart with the quantity you choose for it */
      state.qty = 1;
      paintQty(true);
    }

    paintLineTotal();
  }

  const mobileQuery = window.matchMedia('(max-width: 760px)');

  /** Phone only: a horizontal swipe across the photo steps to the next colour. */
  function initMobileSwipe(product) {
    const media = $('.product__media');
    const colours = (product && product.colors) || [];
    if (!media || colours.length < 2) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;

    media.addEventListener('touchstart', (event) => {
      if (!mobileQuery.matches || event.touches.length !== 1) return;
      tracking = true;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    }, { passive: true });

    media.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });

    media.addEventListener('touchend', (event) => {
      if (!tracking || !mobileQuery.matches) { tracking = false; return; }
      tracking = false;
      const touch = event.changedTouches && event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.3) return;

      const current = colours.findIndex((colour) => state.colour && colour.id === state.colour.id);
      const step = dx < 0 ? 1 : -1;
      const next = (current + step + colours.length) % colours.length;
      if (next === current) return;
      selectColour(colours[next], true);
    }, { passive: true });
  }

  function addCurrentToCart() {
    if (!state.product || !state.colour) return;
    if (state.product.comingSoon) return;
    const key = formatKey(state.product.id, state.colour.id);
    const limit = state.product.qtyLimit || 99;
    cart.set(key, Math.min(limit, (cart.get(key) || 0) + state.qty));
    persistCart();
    renderCart();
    popBadge();
    showToast('Added to cart — ' + state.product.name + ', ' + state.colour.name);
  }

  function initAccordion() {
    const head = $('#specHead');
    const panel = $('#specPanel');
    if (!head || !panel) return;
    const inner = $('.acc__inner', panel);

    const setOpen = (open) => {
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        panel.style.height = inner.offsetHeight + 'px';
        window.setTimeout(() => {
          if (head.getAttribute('aria-expanded') === 'true') panel.style.height = 'auto';
        }, MOTION.fill + 30);
      } else {
        panel.style.height = inner.offsetHeight + 'px';
        requestAnimationFrame(() => { panel.style.height = '0px'; });
      }
    };

    if (head.getAttribute('aria-expanded') === 'true') {
      panel.style.height = inner.offsetHeight + 'px';
      window.setTimeout(() => { panel.style.height = 'auto'; }, MOTION.fill + 30);
    }

    head.addEventListener('click', () => {
      setOpen(head.getAttribute('aria-expanded') !== 'true');
    });
  }

  function renderProduct(product) {
    const colours = product.colors || [];
    const initial = colourOf(product, new URLSearchParams(window.location.search).get('colour'));
    state.product = product;
    state.colour = initial;
    state.qty = 1;

    document.title = product.name + ' — Anam';
    const description = $('meta[name="description"]');
    if (description) description.setAttribute('content', product.description || product.name);

    $('#productRoot').innerHTML =
      '<a class="product__back" href="index.html">← The collection</a>' +
      '<div class="product__grid">' +
        mediaMarkup(product, initial) +
        '<div class="product__panel">' +
          '<div class="product__head">' +
            (product.material ? '<p class="product__material">' + esc(product.material) + '</p>' : '') +
            '<h1 class="product__name">' + esc(product.name) + '</h1>' +
            '<p class="product__price"><span>' + esc(CURRENCY_LABEL()) + '</span>' + esc(moneyValue(product.price)) + '</p>' +
          '</div>' +
          (colours.length > 1
            ? '<div class="colour">' +
                '<p class="colour__label">Colour <span data-colour-name>' + esc(initial ? initial.name : '') + '</span></p>' +
                '<div class="colour__swatches" role="group" aria-label="Colour">' +
                  colours.map((colour) => swatchMarkup(product, colour, initial ? initial.id : '')).join('') +
                '</div>' +
              '</div>'
            : '') +
          (product.description ? '<p class="product__desc">' + esc(product.description) + '</p>' : '') +
          (specsMarkup(product)
            ? '<div class="accordions">' +
                '<div class="acc">' +
                  '<h2><button class="acc__head" id="specHead" type="button" aria-expanded="true" aria-controls="specPanel">' +
                    'Specifications<span class="acc__icon" aria-hidden="true"></span>' +
                  '</button></h2>' +
                  '<div class="acc__panel" id="specPanel" role="region" aria-labelledby="specHead">' +
                    '<div class="acc__inner"><dl>' + specsMarkup(product) + '</dl></div>' +
                  '</div>' +
                '</div>' +
              '</div>'
            : '') +
          '<div class="product__buy">' +
            '<div class="product__row">' +
              '<div class="qty" role="group" aria-label="Quantity">' +
                '<button class="qty__btn" type="button" data-qty="-1" aria-label="Decrease quantity">−</button>' +
                '<input class="qty__val qty__input" id="qtyValue" type="text" inputmode="numeric" autocomplete="off" pattern="[0-9]*" maxlength="3" value="1" aria-label="Quantity">' +
                '<button class="qty__btn" type="button" data-qty="1" aria-label="Increase quantity">+</button>' +
              '</div>' +
              '<p class="product__line" id="lineTotal"></p>' +
            '</div>' +
            '<div class="product__actions">' +
              '<button class="btn btn--buy" id="addToCart" type="button"><span>Add to Cart</span></button>' +
              '<button class="btn btn--buy" type="button" disabled><span>Coming Soon</span></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    paintQty();
    paintLineTotal();
    initAccordion();

    if (colours.length > 1) {
      const swatches = $('.colour__swatches');
      swatches.addEventListener('click', (event) => {
        const swatch = event.target.closest('[data-swatch]');
        if (!swatch) return;
        event.preventDefault();
        selectColour(colourOf(product, swatch.dataset.swatch), true);
      });
    }

    $('[data-qty="-1"]').addEventListener('click', () => {
      state.qty = Math.max(1, state.qty - 1);
      paintQty();
    });
    $('[data-qty="1"]').addEventListener('click', () => {
      state.qty = Math.min(state.product.qtyLimit || 99, state.qty + 1);
      paintQty(true);
    });

    /* the number between the two buttons can also be typed */
    const qtyInput = $('#qtyValue');
    if (qtyInput) {
      const limit = () => state.product.qtyLimit || 99;

      qtyInput.addEventListener('focus', () => qtyInput.select());

      /* digits only, no leading zero */
      qtyInput.addEventListener('input', () => {
        const digits = qtyInput.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);
        if (digits !== qtyInput.value) qtyInput.value = digits;
      });

      const commit = () => {
        const typed = parseInt(qtyInput.value, 10);
        const next = Number.isFinite(typed) ? Math.min(limit(), Math.max(1, typed)) : 1;
        state.qty = next;
        qtyInput.value = String(next);
        paintQty(true);
      };

      qtyInput.addEventListener('blur', commit);
      qtyInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
          qtyInput.blur();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          const step = event.key === 'ArrowUp' ? 1 : -1;
          state.qty = Math.min(limit(), Math.max(1, state.qty + step));
          qtyInput.value = String(state.qty);
          paintQty(true);
        }
      });
    }
    $('#addToCart').addEventListener('click', addCurrentToCart);

    if (product.comingSoon) {
      const button = $('#addToCart');
      button.disabled = true;
      button.querySelector('span').textContent = 'Coming Soon';
    }

    $$('[data-fade]').forEach((target) => {
      const image = $('.swap__img--light', target);
      const ready = () => target.classList.add('is-ready');
      if (!image || image.complete) { ready(); return; }
      image.addEventListener('load', ready, { once: true });
      image.addEventListener('error', ready, { once: true });
    });

    initMobileSwipe(product);
  }

  let CHECKOUT_LABEL = 'Not Available';

  function renderNav(content) {
    const links = (content.navbar && content.navbar.links) || [];
    const holder = $('#navLinks');
    if (holder) {
      holder.innerHTML = links.map((link) => {
        const href = String(link.href || '').charAt(0) === '#' ? 'index.html' + link.href : link.href;
        return '<a class="nav__link" href="' + esc(href) + '">' + esc(link.label) + '</a>';
      }).join('');
    }

    const footer = (content.footer && content.footer.links) || [];
    const footerHolder = $('#footerLinks');
    if (footerHolder) {
      footerHolder.innerHTML = footer.map((link) => {
        if (link.action === 'cart') return '<a href="#" data-cart-open>' + esc(link.label) + '</a>';
        const href = String(link.href || '').charAt(0) === '#' ? 'index.html' + link.href : link.href;
        return '<a href="' + esc(href) + '">' + esc(link.label) + '</a>';
      }).join('');
    }

    const node = $('#footerLine');
    if (node) node.textContent = (content.footer && content.footer.line) || '';
    const copyright = $('#footerCopyright');
    if (copyright) copyright.textContent = (content.footer && content.footer.copyright) || '';
    const priceNote = $('#footerPriceNote');
    if (priceNote) priceNote.textContent = (content.footer && content.footer.priceNote) || '';
    const concept = $('#footerConcept');
    if (concept) concept.textContent = (content.settings && content.settings.conceptNotice) || '';

    paintContact(content);
  }

  /* ----------------------------------------------------------------
     Contact — the same footer pair and notify line as the storefront
     ---------------------------------------------------------------- */
  const ICON_INSTAGRAM = '<svg class="footer__contact-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4.8"></rect>' +
    '<circle cx="12" cy="12" r="4.1"></circle>' +
    '<circle cx="17.2" cy="6.8" r="0.9"></circle></svg>';
  const ICON_EMAIL = '<svg class="footer__contact-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="3.6" y="5.6" width="16.8" height="12.8" rx="1.6"></rect>' +
    '<path d="m4.2 6.6 7.8 5.9 7.8-5.9"></path></svg>';

  function contactOf(content) {
    const contact = (content.settings && content.settings.contact) || {};
    return {
      email: String(contact.email || '').trim(),
      handle: String(contact.instagram || '').trim().replace(/^@+/, ''),
    };
  }

  function paintContact(content) {
    const contact = contactOf(content);
    const holder = $('#footerContact');
    if (holder) {
      let markup = '';
      if (contact.email) {
        markup += '<a class="footer__contact-link" href="mailto:' + esc(contact.email) + '">' +
          ICON_EMAIL + '<span>' + esc(contact.email) + '</span></a>';
      }
      if (contact.handle) {
        markup += '<a class="footer__contact-link" href="https://www.instagram.com/' +
          esc(encodeURIComponent(contact.handle)) + '" target="_blank" rel="noopener noreferrer">' +
          ICON_INSTAGRAM + '<span>' + esc('@' + contact.handle) + '</span></a>';
      }
      holder.innerHTML = markup;
    }

    const line = $('#notifyContact');
    if (line) {
      if (contact.email) {
        line.innerHTML = 'Questions? <a href="mailto:' + esc(contact.email) + '">' + esc(contact.email) + '</a>';
        line.hidden = false;
      } else {
        line.textContent = '';
        line.hidden = true;
      }
    }
  }

  function renderSettings(content) {
    const settings = content.settings || {};
    CURRENCY = settings.currency || 'AED';
    DISCLAIMER = settings.imageDisclaimer || '';
    CHECKOUT_LABEL = settings.checkoutLabel || 'Not Available';

    $$('[data-currency]').forEach((node) => { node.textContent = CURRENCY; });
    const checkout = $('#checkoutLabel');
    if (checkout) checkout.textContent = CHECKOUT_LABEL;
    const note = $('#cartNote');
    if (note) note.textContent = (content.footer && content.footer.priceNote) || 'All prices in ' + CURRENCY + '.';
  }

  /* ----------------------------------------------------------------
     Notify form — the same block that sits under the collection
     ---------------------------------------------------------------- */
  let NOTIFY = {};

  function renderNotify(content) {
    NOTIFY = content.notify || {};
    if (!$('#notifyForm')) return;
    $('#notifyTitle').textContent = NOTIFY.title || '';
    $('#notifyText').textContent = NOTIFY.text || '';
    $('#notifyButtonLabel').textContent = NOTIFY.buttonLabel || 'Notify me';
    $('#notifyDone').textContent = NOTIFY.thanks || '';
    $('#notifyError').textContent = NOTIFY.error || '';
  }

  function initNotify() {
    const form = $('#notifyForm');
    if (!form) return;
    const field = $('#notifyField');
    const input = $('#notifyEmail');
    const error = $('#notifyError');
    const done = $('#notifyDone');
    const button = $('.btn--notify', form);

    input.addEventListener('input', () => {
      field.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      error.hidden = true;
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const value = input.value.trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

      if (!valid) {
        field.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        error.textContent = NOTIFY.error || 'Please enter a valid email address.';
        error.hidden = false;
        input.focus();
        return;
      }

      if (button) button.classList.add('is-busy');
      try {
        const response = await fetch('https://formspree.io/f/mqpbebjw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ email: value }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || NOTIFY.error || 'Something went wrong. Please try again.');
        }
        field.classList.remove('is-invalid');
        error.hidden = true;
        form.hidden = true;
        done.hidden = false;
        done.focus({ preventScroll: true });
      } catch (failure) {
        field.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        error.textContent = failure.message || NOTIFY.error || 'Something went wrong. Please try again.';
        error.hidden = false;
      } finally {
        if (button) button.classList.remove('is-busy');
      }
    });
  }

  function renderMissing() {
    $('#productRoot').innerHTML =
      '<a class="product__back" href="index.html">← The collection</a>' +
      '<div class="product__panel">' +
        '<h1 class="product__name">This counter could not be found</h1>' +
        '<p class="product__desc">It may have been renamed or removed from the collection.</p>' +
        '<div class="product__actions"><a class="btn" href="index.html"><span>The collection</span></a></div>' +
      '</div>';
  }

  async function loadContent() {
    const response = await fetch('content.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Content could not be loaded.');
    return response.json();
  }

  function initNav() {
    const nav = $('#nav');
    if (!nav) return;
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  async function init() {
    if (window.AnamTheme) window.AnamTheme.init();
    initNav();
    initCartUi();

    let content = null;
    try {
      content = await loadContent();
    } catch (error) {
      console.error('[anam]', error);
      renderMissing();
      return;
    }

    renderSettings(content);
    renderNotify(content);
    renderNav(content);

    PRODUCTS = (content.products || []).filter((product) => !product.hidden);
    restoreCart(PRODUCTS);
    renderCart();

    const wanted = new URLSearchParams(window.location.search).get('id');
    const product = PRODUCTS.find((item) => item.id === wanted) || PRODUCTS[0];

    if (!product) {
      renderMissing();
      return;
    }

    renderProduct(product);
    initNotify();
    initReveals();
  }

  /** The footer contact fades in when it comes into view, as on the storefront. */
  function initReveals() {
    const targets = $$('[data-reveal]');
    if (!targets.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach((element) => element.classList.add('is-in'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1 });
    targets.forEach((element) => observer.observe(element));
  }

  init();
})();
