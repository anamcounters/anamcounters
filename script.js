/* ================================================================
   ANAM — single-page storefront

   Every text, image, price and colour comes from content.json through
   GET /api/content. This file only knows how to render it and how to
   behave.

   Contents
   1. Motion — the one place durations are configured
   2. Helpers
   3. Content: load and apply
   4. Collection cards and colour swatches
   5. Cart — one line per product and colour
   6. Cart drawer, focus handling, toast, badge
   7. Theme — saved choice, system default, one calm dissolve
   8. Motion runtime: loader, fades, hero glide
   9. Notify form
   ================================================================ */

(function () {
  'use strict';

  /* ----------------------------------------------------------------
     1. Motion
     ---------------------------------------------------------------- */
  const MOTION = {
    ease: 'cubic-bezier(0.45, 0, 0.15, 1)',
    reveal: 1400,   // opacity fade for text and blocks
    stagger: 150,   // delay between siblings
    image: 1600,    // photographs fading in
    swap: 900,      // colour crossfades
    fill: 700,      // button fill and card outline
  };

  function applyMotion() {
    const style = document.documentElement.style;
    style.setProperty('--m-ease', MOTION.ease);
    style.setProperty('--m-reveal', MOTION.reveal + 'ms');
    style.setProperty('--m-stagger', MOTION.stagger + 'ms');
    style.setProperty('--m-image', MOTION.image + 'ms');
    style.setProperty('--m-swap', MOTION.swap + 'ms');
    style.setProperty('--m-fill', MOTION.fill + 'ms');
  }

  applyMotion();

  /* ----------------------------------------------------------------
     2. Helpers
     ---------------------------------------------------------------- */
  const ICONS = {
    click: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12.5"/><circle cx="16" cy="16" r="6.5"/><circle cx="16" cy="16" r="1.2"/></svg>',
    shield: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="9" width="22" height="15" rx="3.5"/><path d="M11 9V6.8M21 9V6.8M9.5 16.5h13"/></svg>',
    light: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="8" width="20" height="14" rx="3"/><path d="M12 27h8M8 25.5c3.2-1.8 12.8-1.8 16 0M16 12v3.5M14.3 13.8h3.4"/></svg>',
    pocket: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="8" y="5" width="16" height="22" rx="5"/><path d="M12 12h8M13 16h6"/></svg>',
  };

  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  const finePointer = window.matchMedia('(pointer: fine)');
  /* a real cursor over the desktop layout — never a finger, and never
     a phone or a tablet in touch mode */
  const mouseQuery = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
  let reduceMotion = reduceQuery.matches;

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', (event) => { reduceMotion = event.matches; });
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character]));
  }

  function hexToRgb(hex) {
    const match = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!match) return { r: 184, g: 155, b: 94 };
    const value = parseInt(match[1], 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
  }

  function rgbToHex(r, g, b) {
    const part = (value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
    return '#' + part(r) + part(g) + part(b);
  }

  function mix(hex, targetHex, amount) {
    const a = hexToRgb(hex);
    const b = hexToRgb(targetHex);
    return rgbToHex(a.r + (b.r - a.r) * amount, a.g + (b.g - a.g) * amount, a.b + (b.b - a.b) * amount);
  }

  function moneyValue(amount) {
    const rounded = Math.round(Number(amount) * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  }

  /* ----------------------------------------------------------------
     3. Content
     ---------------------------------------------------------------- */
  const FONTS = {
    cormorant: { display: '"Cormorant Garamond", "Times New Roman", serif' },
    playfair: { display: '"Playfair Display", "Times New Roman", serif' },
    jost: { sans: '"Jost", "Inter", system-ui, sans-serif' },
    inter: { sans: '"Inter", "Jost", system-ui, sans-serif' },
  };

  let CONTENT = null;
  let PRODUCTS = [];
  let CURRENCY = 'AED';

  const productById = (id) => PRODUCTS.find((product) => product.id === id);

  function applyDesign(content) {
    const branding = content.branding || {};
    const accent = branding.accent || '#B89B5E';
    const heading = FONTS[branding.fontHeading] || FONTS.cormorant;
    const body = FONTS[branding.fontBody] || FONTS.jost;

    const sheet = [
      ':root {',
      '  --quote-accent: ' + accent + ';',
      '  --font-display: ' + heading.display + ';',
      '  --font-sans: ' + body.sans + ';',
      '}',
      '[data-theme="dark"] {',
      '  --quote-accent: ' + mix(accent, '#FFFFFF', 0.14) + ';',
      '}',
    ].join('\n');

    let tag = $('#runtime-design');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'runtime-design';
      document.head.appendChild(tag);
    }
    tag.textContent = sheet;
  }

  function renderNav(content) {
    const links = (content.navbar && content.navbar.links) || [];
    $('#navLinks').innerHTML = links
      .map((link) => '<a class="nav__link" href="' + esc(link.href) + '">' + esc(link.label) + '</a>')
      .join('');

    const footer = (content.footer && content.footer.links) || [];
    $('#footerLinks').innerHTML = footer
      .map((link) => link.action === 'cart'
        ? '<a href="#" data-cart-open>' + esc(link.label) + '</a>'
        : '<a href="' + esc(link.href) + '">' + esc(link.label) + '</a>')
      .join('');
  }

  function renderHero(hero) {
    $('#heroExploreLabel').textContent = hero.exploreLabel || 'Explore';
    $('#heroBuyLabel').textContent = hero.buyLabel || 'Buy';

    const light = $('#heroLight');
    const dark = $('#heroDark');
    light.alt = 'Anam tally counter — ' + (hero.quote || 'Every count has a value');
    if (hero.imageLight) light.src = hero.imageLight;
    if (hero.imageDark) {
      dark.src = hero.imageDark;
    } else {
      dark.removeAttribute('src');
    }

    const holder = $('#heroQuote');
    const quote = String(hero.quote || '').trim() || 'Every count has a value';
    const words = quote.split(/\s+/).slice(0, 14);
    holder.setAttribute('aria-label', quote);
    holder.innerHTML = '<span class="hero__line">' + words.map((word, index) => {
      const last = index === words.length - 1;
      return '<span class="word"><span class="word__in' + (last ? ' word__in--accent' : '') +
        '" style="--i:' + index + '">' + (last ? '<em>' + esc(word) + '</em>' : esc(word)) +
        '</span></span>';
    }).join(' ') + '</span>';
  }

  function renderSections(content) {
    const collection = content.collection || {};
    $('#collectionLabel').textContent = collection.label || '';
    $('#collectionTitle').textContent = collection.title || '';
    $('#collectionSub').textContent = collection.sub || '';

    const notify = content.notify || {};
    $('#notifyTitle').textContent = notify.title || '';
    $('#notifyText').textContent = notify.text || '';
    $('#notifyButtonLabel').textContent = notify.buttonLabel || 'Notify me';
    $('#notifyDone').textContent = notify.thanks || '';
    $('#notifyError').textContent = notify.error || '';

    const craft = content.craft || {};
    $('#craftLabel').textContent = craft.label || '';
    $('#craftTitle').textContent = craft.title || '';
    $('#craftLede').textContent = craft.lede || '';
    $('#craftFeatures').innerHTML = (craft.features || []).map((feature, index) =>
      '<li class="feature" data-reveal style="--d:' + index * MOTION.stagger + 'ms">' +
        '<span class="feature__icon" aria-hidden="true">' + (ICONS[feature.icon] || ICONS.click) + '</span>' +
        '<h3>' + esc(feature.title) + '</h3>' +
        '<p>' + esc(feature.text) + '</p>' +
      '</li>'
    ).join('');

    const footer = content.footer || {};
    $('#footerLine').textContent = footer.line || '';
    $('#footerCopyright').textContent = footer.copyright || '';
    $('#footerPriceNote').textContent = footer.priceNote || '';
    const concept = $('#footerConcept');
    if (concept) concept.textContent = (content.settings && content.settings.conceptNotice) || '';

    paintContact(content);
  }

  /* ----------------------------------------------------------------
     Contact — the address and the Instagram handle, both edited in
     the admin panel and read from content.json here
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

    $$('[data-currency]').forEach((node) => { node.textContent = CURRENCY; });
    $('#checkoutLabel').textContent = settings.checkoutLabel || 'Not Available';
    $('#cartNote').textContent = (content.footer && content.footer.priceNote) || 'All prices in ' + CURRENCY + '.';

    const branding = content.branding || {};
    if (branding.siteTitle) {
      const quote = (content.hero && content.hero.quote) || 'Every count has a value';
      document.title = (branding.siteTitle + ' — ' + quote).slice(0, 120);
    }
    const description = $('meta[name="description"]');
    if (description && branding.metaDescription) description.setAttribute('content', branding.metaDescription);
  }

  /* ----------------------------------------------------------------
     4. Cards and colour swatches
     ---------------------------------------------------------------- */
  function placeholderMarkup(product) {
    return '<div class="placeholder" role="img" aria-label="' + esc(product.name + ' — photography forthcoming') + '">' +
      '<svg class="placeholder__logo" viewBox="0 0 1433 320" aria-hidden="true"><use href="#anam-logo"></use></svg>' +
      '<span class="placeholder__name">' + esc(product.shortName || product.name) + '</span>' +
      '<span class="placeholder__note">Photography forthcoming</span>' +
    '</div>';
  }

  function colourOf(product, colourId) {
    const colours = (product && product.colors) || [];
    return colours.find((colour) => colour.id === colourId) || colours[0] || null;
  }

  function swatchMarkup(product, colour, activeId) {
    return '<button class="swatch' + (colour.id === activeId ? ' is-active' : '') + '" type="button"' +
      ' style="--swatch:' + esc(colour.swatch || '#000000') + '"' +
      ' data-swatch="' + esc(colour.id) + '"' +
      ' aria-pressed="' + (colour.id === activeId ? 'true' : 'false') + '"' +
      ' aria-label="' + esc(colour.name) + '"></button>';
  }

  function cardMarkup(product, index) {
    const colours = product.colors || [];
    const first = colours[0];
    const label = product.name + (first ? ', ' + first.name : '') + ', ' +
      CURRENCY + ' ' + moneyValue(product.price);

    const media = first && first.image
      ? '<figure class="card__media" data-fade>' +
          '<div class="swap" data-swap>' +
            '<img class="swap__img swap__img--light" src="' + esc(first.image) + '" alt="' +
              esc(product.name + (first ? ' in ' + first.name : '')) + '" loading="lazy" decoding="async" draggable="false">' +
            (first.imageDark
              ? '<img class="swap__img swap__img--dark" src="' + esc(first.imageDark) + '" alt="" aria-hidden="true" loading="lazy" decoding="async" draggable="false">'
              : '') +
          '</div>' +
        '</figure>'
      : '<figure class="card__media card__media--placeholder">' + placeholderMarkup(product) + '</figure>';

    return '<article class="card" data-card data-product="' + esc(product.id) + '" data-colour="' +
        esc(first ? first.id : '') + '" data-reveal style="--d:' + Math.min(index, 8) * MOTION.stagger + 'ms">' +
        '<a class="card__link" href="product.html?id=' + encodeURIComponent(product.id) +
          (first ? '&amp;colour=' + encodeURIComponent(first.id) : '') +
          '" aria-label="' + esc(label) + '"></a>' +
        media +
        '<div class="card__body">' +
          '<h3 class="card__name">' + esc(product.name) + '</h3>' +
          '<p class="card__price"><span>' + esc(CURRENCY) + '</span>' + esc(moneyValue(product.price)) + '</p>' +
          (colours.length > 1
            ? '<div class="swatches" role="group" aria-label="Colours for ' + esc(product.name) + '">' +
                colours.map((colour) => swatchMarkup(product, colour, first.id)).join('') +
              '</div>'
            : '') +
        '</div>' +
      '</article>';
  }

  function applyColourImages(swapEl, colour) {
    const light = $('.swap__img--light', swapEl);
    const dark = $('.swap__img--dark', swapEl);
    if (!light) return;
    if (colour.image) { light.src = colour.image; } else { light.removeAttribute('src'); }
    if (!dark) return;
    if (colour.imageDark) { dark.src = colour.imageDark; } else { dark.removeAttribute('src'); }
  }

  /** Preload, slide the photo out, change it at the seam, slide it back in.
      direction > 0 moves forward (old leaves left, new enters right);
      direction < 0 moves backward (old leaves right, new enters left). */
  function slideSwap(swapEl, url, apply, direction) {
    if (!swapEl) { apply(); return; }
    if (reduceMotion) { apply(); return; }

    const dir = direction < 0 ? -1 : 1;
    const half = MOTION.swap / 2;
    const ease = MOTION.ease;
    const token = (swapEl.__token || 0) + 1;
    swapEl.__token = token;

    const run = () => {
      if (swapEl.__token !== token) return;
      // phase 1: slide the current photo off to the far side
      swapEl.style.transition = 'transform ' + half + 'ms ' + ease;
      swapEl.style.transform = 'translate3d(' + (-100 * dir) + '%, 0, 0)';
      window.setTimeout(() => {
        if (swapEl.__token !== token) return;
        apply();
        // phase 2: jump (no transition) to the near side, then glide in
        swapEl.style.transition = 'none';
        swapEl.style.transform = 'translate3d(' + (100 * dir) + '%, 0, 0)';
        void swapEl.offsetWidth;            // commit the jump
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

  function paintCard(card, product, colour, animate) {
    if (!card || !product || !colour) return;
    const oldColourId = card.dataset.colour;
    const changed = oldColourId !== colour.id;
    card.dataset.colour = colour.id;

    const link = $('.card__link', card);
    if (link) {
      link.href = 'product.html?id=' + encodeURIComponent(product.id) + '&colour=' + encodeURIComponent(colour.id);
      link.setAttribute('aria-label', product.name + ', ' + colour.name + ', ' +
        CURRENCY + ' ' + moneyValue(product.price));
    }

    $$('[data-swatch]', card).forEach((swatch) => {
      const active = swatch.dataset.swatch === colour.id;
      swatch.classList.toggle('is-active', active);
      swatch.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const swapEl = $('[data-swap]', card);
    if (!swapEl || !changed) return;
    swapEl.__fade = (swapEl.__fade || 0) + 1;
    const ghost = $('.swap__img--ghost', swapEl);
    if (ghost) ghost.remove();
    if (animate) {
      const colours = product.colors || [];
      const oldIndex = colours.findIndex((c) => c.id === oldColourId);
      const newIndex = colours.findIndex((c) => c.id === colour.id);
      const direction = oldIndex < 0 || newIndex >= oldIndex ? 1 : -1;
      slideSwap(swapEl, colour.image, () => applyColourImages(swapEl, colour), direction);
    } else {
      applyColourImages(swapEl, colour);
    }
  }

  function initCards() {
    const grid = $('#collectionGrid');
    if (!grid) return;

    /* colour changes on click only — hovering or tabbing does not repaint the card */
    grid.addEventListener('click', (event) => {
      const swatch = event.target.closest('[data-swatch]');
      if (!swatch) return;
      event.preventDefault();
      const card = swatch.closest('[data-card]');
      const product = productById(card.dataset.product);
      paintCard(card, product, colourOf(product, swatch.dataset.swatch), true);
    });
  }

  function renderProducts() {
    const grid = $('#collectionGrid');
    if (!grid) return;
    if (!PRODUCTS.length) {
      grid.innerHTML = '<p class="section-sub">The collection is being finished by hand. Please check back soon.</p>';
      return;
    }
    grid.innerHTML = PRODUCTS.map(cardMarkup).join('');
  }

  /* ----------------------------------------------------------------
     5. Cart — one line per product and colour
     ---------------------------------------------------------------- */
  const CART_KEY = 'anam.cart';
  const cart = new Map();

  const formatKey = (productId, colourId) => productId + '::' + colourId;

  function parseKey(key) {
    const parts = String(key).split('::');
    return { productId: parts[0], colourId: parts[1] || '' };
  }

  function lineOf(key) {
    const parsed = parseKey(key);
    const product = productById(parsed.productId);
    if (!product) return null;
    const colour = colourOf(product, parsed.colourId);
    if (!colour) return null;
    return { key: formatKey(product.id, colour.id), product: product, colour: colour, qty: cart.get(key) || 0 };
  }

  function cartLines() {
    return Array.from(cart.keys()).map(lineOf).filter(Boolean);
  }

  function restoreCart() {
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
      const product = productById(parsed.productId);
      if (!product) return;
      const colour = colourOf(product, parsed.colourId);
      if (!colour) return;
      const qty = Math.round(Number(stored[storedKey]));
      if (!Number.isFinite(qty) || qty < 1) return;
      const key = formatKey(product.id, colour.id);
      cart.set(key, Math.min(product.qtyLimit || 99, qty));
    });
  }

  function persistCart() {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart)));
    } catch (error) {
      /* storage may be unavailable; the cart still works for this visit */
    }
  }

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

  const amountTimers = new WeakMap();

  function setAmount(element, amount) {
    if (!element) return;
    const next = String(amount);
    if (element.dataset.value === next) return;
    const previous = element.dataset.value || '';
    element.dataset.value = next;
    element.textContent = '';

    Array.from(next).forEach((character, index) => {
      const column = document.createElement('span');
      column.className = 'od';
      const inner = document.createElement('span');
      inner.className = 'od__in';
      inner.textContent = character;
      if (previous[index] !== character) {
        inner.dataset.changed = 'true';
        inner.style.setProperty('--i', String(index));
      }
      column.appendChild(inner);
      element.appendChild(column);
    });

    element.classList.remove('is-rolling');
    void element.offsetWidth;
    element.classList.add('is-rolling');

    clearTimeout(amountTimers.get(element));
    amountTimers.set(element, setTimeout(() => element.classList.remove('is-rolling'), 1000));
  }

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
    const lines = cartLines();

    cartEmptyEl.hidden = lines.length > 0;
    cartItemsEl.innerHTML = lines.map(cartItemMarkup).join('');

    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    cartCountEl.textContent = String(count);
    cartCountEl.classList.toggle('is-zero', count === 0);
    cartOpenBtn.setAttribute('aria-label', 'Open cart — ' + count + ' item' + (count === 1 ? '' : 's'));

    const total = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
    setAmount(cartSubtotalEl, moneyValue(total));
    setAmount(cartTotalEl, moneyValue(total));

    cartStatusEl.textContent = count
      ? 'Cart updated. ' + count + ' item' + (count === 1 ? '' : 's') + '. Total ' + CURRENCY + ' ' + moneyValue(total) + '.'
      : 'Cart is empty.';

    if (focusKey) {
      const row = Array.from(cartItemsEl.children).find((node) => node.dataset.key === focusKey);
      const target = row && (row.querySelector('[data-cart-step="1"]') || row.querySelector('[data-remove]'));
      if (target) target.focus({ preventScroll: true });
    }
  }

  function popBadge() {
    cartCountEl.classList.remove('is-pop');
    void cartCountEl.offsetWidth;
    cartCountEl.classList.add('is-pop');
  }

  cartCountEl.addEventListener('animationend', () => cartCountEl.classList.remove('is-pop'));

  let toastTimer = 0;
  function showToast(message) {
    clearTimeout(toastTimer);
    toastTextEl.textContent = message;
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
  }

  function addToCart(productId, colourId, amount) {
    const product = productById(productId);
    if (!product || (CONTENT.settings && CONTENT.settings.cartEnabled === false) || product.comingSoon) return false;
    const colour = colourOf(product, colourId);
    if (!colour) return false;
    const key = formatKey(product.id, colour.id);
    const limit = product.qtyLimit || 99;
    const step = Math.max(1, Math.round(Number(amount) || 1));
    cart.set(key, Math.min(limit, (cart.get(key) || 0) + step));
    persistCart();
    renderCart();
    popBadge();
    return true;
  }

  function changeCartQty(key, delta) {
    const line = lineOf(key);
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

  cartItemsEl.addEventListener('click', (event) => {
    const step = event.target.closest('[data-cart-step]');
    if (step) {
      changeCartQty(step.dataset.key, Number(step.dataset.cartStep));
      return;
    }
    const remove = event.target.closest('[data-remove]');
    if (remove) removeFromCart(remove.dataset.remove);
  });

  /* ----------------------------------------------------------------
     6. Drawer, toast wiring
     ---------------------------------------------------------------- */
  let previouslyFocused = null;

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

    window.addEventListener('storage', (event) => {
      if (event.key !== CART_KEY) return;
      restoreCart();
      renderCart();
    });

    renderCart();
  }

  /* ----------------------------------------------------------------
     7. Theme
     The dissolve itself lives in theme.js (window.AnamTheme), so
     this page and the product page obey one duration and one ease.
     ---------------------------------------------------------------- */

  /* ----------------------------------------------------------------
     8. Motion runtime
     ---------------------------------------------------------------- */
  function initReveals() {
    const targets = $$('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach((element) => element.classList.add('is-in'));
      return;
    }
    const mobile = window.matchMedia('(max-width: 760px)').matches;
    // items already in the viewport on load should not fade in
    const inViewport = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    };
    targets.forEach((element) => { if (inViewport(element)) element.classList.add('is-in'); });
    const remaining = targets.filter((element) => !element.classList.contains('is-in'));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: mobile ? '0px 0px 20% 0px' : '0px 0px -8% 0px', threshold: mobile ? 0.01 : 0.1 });
    remaining.forEach((element) => observer.observe(element));
  }

  /** Photographs fade in once; the tiny scale settles at the same time. */
  function initFades() {
    $$('[data-fade]').forEach((target) => {
      const image = $('.swap__img--light', target);
      const ready = () => target.classList.add('is-ready');
      if (!image || image.complete) { ready(); return; }
      image.addEventListener('load', ready, { once: true });
      image.addEventListener('error', ready, { once: true });
    });
  }


  /* ----------------------------------------------------------------
     Desktop pointer: the hero photograph glides against the cursor,
     the quote follows shallower for depth, a card lifts its photo by
     2% under a hairline outline, and a hovered swatch dissolves the
     photograph to that colour. GSAP quickTo gives the glide a long
     settle instead of a snap. Nothing here runs without a real mouse.
     ---------------------------------------------------------------- */
  const HERO = {
    travel: 9,      // px the photograph slides, at most
    tilt: 0.12,     // degrees of rotation, at most
    quote: 0.35,    // the second layer's share of the movement
    duration: 1.4,  // seconds, gliding rather than tracking
    ease: 'power2.out',
  };

  let heroGlide = null;

  function initHeroGlide() {
    const hero = $('#hero');
    const media = $('#heroMedia');
    const quote = $('.hero__quote-wrap');
    if (!hero || !media || !window.gsap) return null;

    const glide = { duration: HERO.duration, ease: HERO.ease };
    const toX = gsap.quickTo(media, 'x', glide);
    const toY = gsap.quickTo(media, 'y', glide);
    const toR = gsap.quickTo(media, 'rotation', glide);
    const quoteX = quote ? gsap.quickTo(quote, 'x', glide) : null;
    const quoteY = quote ? gsap.quickTo(quote, 'y', glide) : null;

    let box = null;
    let active = false;

    const measure = () => { box = hero.getBoundingClientRect(); };

    function move(event) {
      if (!box) measure();
      if (!box || !box.width || !box.height) return;
      /* -0.5 … 0.5 from the middle of the hero */
      const nx = (event.clientX - box.left) / box.width - 0.5;
      const ny = (event.clientY - box.top) / box.height - 0.5;
      /* opposite the cursor, so the photo feels heavier than the hand */
      const x = -nx * 2 * HERO.travel;
      const y = -ny * 2 * HERO.travel;
      toX(x);
      toY(y);
      toR(-nx * 2 * HERO.tilt);
      if (quoteX) { quoteX(x * HERO.quote); quoteY(y * HERO.quote); }
    }

    function rest() {
      toX(0); toY(0); toR(0);
      if (quoteX) { quoteX(0); quoteY(0); }
    }

    function start() {
      if (active) return;
      active = true;
      gsap.set(media, { scale: 1.06 });
      if (quote) gsap.set(quote, { x: 0, y: 0 });
      hero.addEventListener('pointerenter', measure);
      hero.addEventListener('pointermove', move);
      hero.addEventListener('pointerleave', rest);
      window.addEventListener('scroll', measure, { passive: true });
      window.addEventListener('resize', measure, { passive: true });
    }

    function stop() {
      if (!active) return;
      active = false;
      hero.removeEventListener('pointerenter', measure);
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', rest);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      gsap.killTweensOf(media);
      if (quote) gsap.killTweensOf(quote);
      gsap.set(media, { clearProps: 'transform' });
      if (quote) gsap.set(quote, { clearProps: 'transform' });
      box = null;
    }

    return { start: start, stop: stop };
  }

  function syncHeroGlide() {
    const on = mouseQuery.matches && !reduceMotion;
    if (!heroGlide) {
      heroGlide = initHeroGlide();
      if (!heroGlide) return;
      if (on) heroGlide.start(); else heroGlide.stop();
      return;
    }
    if (on) heroGlide.start(); else heroGlide.stop();
  }

  function initPointer() {
    syncHeroGlide();

    if (mouseQuery.addEventListener) mouseQuery.addEventListener('change', syncHeroGlide);
    else if (mouseQuery.addListener) mouseQuery.addListener(syncHeroGlide);

    /* kept for good, so widening the window brings the glide back */
    window.addEventListener('resize', syncHeroGlide, { passive: true });

    if (reduceQuery.addEventListener) {
      reduceQuery.addEventListener('change', () => { syncHeroGlide(); });
    }
  }

  /** No native drag ghosts: the hero, links, buttons and photos stay put. */
  function initDragGuard() {
    document.addEventListener('dragstart', (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      if (target.closest('.hero, a, button, img')) event.preventDefault();
    });
  }

  function initNav() {
    const nav = $('#nav');
    if (!nav) return;
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    document.body.classList.add('is-loaded');

    const loader = $('#loader');
    if (loader) {
      loader.classList.add('is-leaving');
      setTimeout(() => loader.remove(), 1300);
    }
  }

  function initBoot() {
    if (document.readyState === 'complete') {
      setTimeout(boot, 400);
    } else {
      window.addEventListener('load', () => setTimeout(boot, 500), { once: true });
    }
    setTimeout(boot, 3400);
  }

  function preloadAlternates() {
    const urls = new Set();
    const hero = (CONTENT && CONTENT.hero) || {};
    if (hero.imageLight) urls.add(hero.imageLight);
    if (hero.imageDark) urls.add(hero.imageDark);
    PRODUCTS.forEach((product) => {
      (product.colors || []).forEach((colour) => {
        if (colour.image) urls.add(colour.image);
        if (colour.imageDark) urls.add(colour.imageDark);
      });
    });
    urls.forEach((source) => {
      const image = new Image();
      image.decoding = 'async';
      image.src = source;
      if (typeof image.decode === 'function') image.decode().catch(() => {});
    });
  }

  /* ----------------------------------------------------------------
     9. Notify form
     ---------------------------------------------------------------- */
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
      const messages = (CONTENT && CONTENT.notify) || {};

      if (!valid) {
        field.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        error.textContent = messages.error || 'Please enter a valid email address.';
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
          throw new Error(payload.error || messages.error || 'Something went wrong. Please try again.');
        }
        field.classList.remove('is-invalid');
        error.hidden = true;
        form.hidden = true;
        done.hidden = false;
        done.focus({ preventScroll: true });
      } catch (failure) {
        field.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        error.textContent = failure.message || messages.error || 'Something went wrong. Please try again.';
        error.hidden = false;
      } finally {
        if (button) button.classList.remove('is-busy');
      }
    });
  }

  /* ----------------------------------------------------------------
     Init
     ---------------------------------------------------------------- */
  async function loadContent() {
    const response = await fetch('content.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Content could not be loaded.');
    return response.json();
  }

  async function init() {
    applyDesign({ branding: { fontHeading: 'cormorant', fontBody: 'jost' } });
    if (window.AnamTheme) window.AnamTheme.init();
    initNav();
    initCartUi();
    initCards();
    initDragGuard();
    initBoot();

    try {
      CONTENT = await loadContent();
    } catch (error) {
      console.error('[anam]', error);
      return;
    }

    PRODUCTS = (CONTENT.products || []).filter((product) => !product.hidden);

    applyDesign(CONTENT);
    renderSettings(CONTENT);
    renderNav(CONTENT);
    renderHero(CONTENT.hero || {});
    renderSections(CONTENT);
    renderProducts();
    restoreCart();

    initNotify();
    initReveals();
    initFades();
    initPointer();
    renderCart();
    preloadAlternates();
  }

  init();
})();
