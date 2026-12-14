/* ================================================================
   ANAM — smooth scroll

   The wheel sets a destination; one rAF loop eases the page toward
   it, so a scroll has weight instead of stopping dead. Only a plain
   vertical wheel is taken over. Scrollbars, the keyboard, touch,
   trackpad momentum and anything with its own scrollbar (the cart,
   a future long panel) keep their native behaviour, and reduced
   motion leaves scrolling exactly as the browser does it.
   ================================================================ */

(function () {
  'use strict';

  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  const LERP = 0.1;      // share of the remaining distance covered each frame
  const MIN_STEP = 0.6;  // px — below this the glide has arrived
  const LINE = 16;       // px per wheel line, for deltaMode 1

  let active = false;
  let target = 0;
  let current = 0;
  let frame = 0;
  let lastWritten = -1;

  function maxScroll() {
    return Math.max(0, (root.scrollHeight || document.body.scrollHeight) - window.innerHeight);
  }

  function clamp(value) {
    return Math.max(0, Math.min(maxScroll(), value));
  }

  function write(y) {
    lastWritten = y;
    try {
      window.scrollTo({ top: y, behavior: 'instant' });
    } catch (error) {
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      root.style.removeProperty('scroll-behavior');
    }
  }

  function glide() {
    frame = 0;
    const distance = target - current;

    if (Math.abs(distance) < MIN_STEP) {
      current = target;
      write(current);
      root.classList.remove('is-gliding');
      return;
    }

    current += distance * LERP;
    write(current);
    frame = requestAnimationFrame(glide);
  }

  function start() {
    root.classList.add('is-gliding');
    if (!frame) frame = requestAnimationFrame(glide);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    root.classList.remove('is-gliding');
  }

  /* the page was moved by something other than the glide */
  function onScroll() {
    if (frame) {
      if (Math.abs(window.scrollY - lastWritten) > 2) {
        stop();
        target = current = window.scrollY;
      }
      return;
    }
    target = current = window.scrollY;
  }

  /* leave wheel events alone while a nested element can still consume them */
  function scrollableAncestor(node, delta) {
    let element = node instanceof Element ? node : null;

    while (element && element !== document.body && element !== root) {
      const overflow = window.getComputedStyle(element).overflowY;
      if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') {
        const room = element.scrollHeight - element.clientHeight;
        if (room > 1) {
          if (delta > 0 && element.scrollTop < room - 1) return element;
          if (delta < 0 && element.scrollTop > 0) return element;
        }
      }
      element = element.parentElement;
    }

    return null;
  }

  function wheelDelta(event) {
    let delta = event.deltaY;
    if (event.deltaMode === 1) delta *= LINE;
    else if (event.deltaMode === 2) delta *= window.innerHeight;
    return delta;
  }

  function onWheel(event) {
    if (!active) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    const delta = wheelDelta(event);
    if (!delta) return;

    if (scrollableAncestor(event.target, delta)) return;

    /* the cart is open: the page stays exactly where it is */
    if (document.body.classList.contains('is-locked')) {
      event.preventDefault();
      return;
    }

    event.preventDefault();

    if (!frame) target = current = window.scrollY;
    target = clamp(target + delta);
    if (target === current) return;
    start();
  }

  function update() {
    const next = !reduceQuery.matches && pointerQuery.matches;
    if (next === active) return;

    active = next;
    if (!active) {
      stop();
      return;
    }
    target = current = window.scrollY;
  }

  function onResize() {
    if (frame) target = clamp(target);
    else target = current = window.scrollY;
  }

  update();

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', update);
  } else if (reduceQuery.addListener) {
    reduceQuery.addListener(update);
  }

  if (pointerQuery.addEventListener) {
    pointerQuery.addEventListener('change', update);
  } else if (pointerQuery.addListener) {
    pointerQuery.addListener(update);
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('load', onScroll, { once: true });
})();
