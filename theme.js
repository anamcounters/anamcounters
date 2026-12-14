/* ================================================================
   ANAM — the theme dissolve, shared by the storefront and the
   product page.

   One press of the toggle changes data-theme inside a View
   Transition, so the browser cross-fades a photograph of the old
   page into a photograph of the new one: background, type, logo,
   icons, hairlines, buttons and both versions of every photograph
   change at exactly the same moment, for exactly the same time.

   The timing is not configured here. It lives once, in styles.css:
     --theme-duration: 1.8s
     --theme-ease: cubic-bezier(0.45, 0, 0.15, 1)
   The numbers below mirror those only for the guard timeout and for
   browsers that cannot report the computed value.

   Browsers without View Transitions fall back to the registered
   colour tokens in styles.css, which interpolate on :root with the
   same two values, together with the image pairs' opacity.
   ================================================================ */

(function () {
  'use strict';

  /* 1. Config — kept in step with the CSS block in styles.css */
  const THEME = {
    duration: 1800,                                     // ms
    ease: 'cubic-bezier(0.45, 0, 0.15, 1)',
  };

  const KEY = 'anam.theme';
  const root = document.documentElement;

  let chosen = false;
  let running = false;
  let safety = 0;

  const toggleOf = () => document.getElementById('themeToggle');
  const metaOf = () => document.querySelector('meta[name="theme-color"]');

  /* 2. Painting one theme — instant, the dissolve does the fading */
  function paint(theme) {
    root.dataset.theme = theme;

    const button = toggleOf();
    if (button) {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }

    const meta = metaOf();
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#FFFFFF');
  }

  function storedTheme() {
    try {
      const value = window.localStorage.getItem(KEY);
      return value === 'dark' || value === 'light' ? value : '';
    } catch (error) {
      return '';
    }
  }

  /* 3. The one duration everything obeys */
  function durationMs() {
    let raw = '';
    try {
      raw = window.getComputedStyle(root).getPropertyValue('--theme-duration').trim();
    } catch (error) {
      raw = '';
    }
    const value = parseFloat(raw);
    if (!Number.isFinite(value) || value <= 0) return THEME.duration;
    if (raw.slice(-2) === 'ms') return value;
    if (raw.slice(-1) === 's') return value * 1000;
    return THEME.duration;
  }

  function release() {
    if (!running) return;
    running = false;
    window.clearTimeout(safety);
    safety = 0;
    root.classList.remove('is-dissolving');
  }

  /* 4. Dissolve the whole page. A press during one is ignored,
        so rapid clicks can never cut a fade in half. */
  function dissolve(theme) {
    if (running) return;
    if (theme === root.dataset.theme) return;

    running = true;
    root.classList.add('is-dissolving');

    /* a fallback release in case a transition is interrupted and its
       promise never settles */
    safety = window.setTimeout(release, durationMs() + 600);

    const start = () => paint(theme);

    if (typeof document.startViewTransition !== 'function') {
      start();
      release();
      return;
    }

    let transition = null;
    try {
      transition = document.startViewTransition(start);
    } catch (error) {
      start();
      release();
      return;
    }

    if (transition && transition.finished && typeof transition.finished.then === 'function') {
      transition.finished.then(release, release);
    } else {
      release();
    }
  }

  /* 5. A real choice is saved; system and other tabs are not */
  function choose(theme) {
    chosen = true;
    try { window.localStorage.setItem(KEY, theme); } catch (error) { /* private mode */ }
    dissolve(theme);
  }

  function init() {
    const saved = storedTheme();
    if (saved) {
      chosen = true;
      paint(saved);
    } else {
      paint(root.dataset.theme === 'dark' ? 'dark' : 'light');
    }

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    if (prefersDark.addEventListener) {
      prefersDark.addEventListener('change', (event) => {
        if (!chosen) dissolve(event.matches ? 'dark' : 'light');
      });
    }

    const button = toggleOf();
    if (button) {
      button.addEventListener('click', () => {
        choose(root.dataset.theme === 'dark' ? 'light' : 'dark');
      });
    }

    window.addEventListener('storage', (event) => {
      if (event.key !== KEY) return;
      chosen = true;
      dissolve(event.newValue === 'dark' ? 'dark' : 'light');
    });
  }

  window.AnamTheme = {
    init: init,
    theme: () => root.dataset.theme,
    dissolve: dissolve,
    config: THEME,
  };
})();
