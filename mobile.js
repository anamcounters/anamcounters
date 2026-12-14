/* ============================================================
   ANAM — mobile-only behaviour
   Loaded after script.js / product.js. All behaviour is gated
   behind a mobile media query so desktop is never affected.
   ============================================================ */
(function () {
  'use strict';

  const mobileQuery = window.matchMedia('(max-width: 760px)');
  if (!mobileQuery.matches) return;

  // mark the document for mobile-only CSS hooks
  document.documentElement.classList.add('is-mobile');

  // prevent drag ghosts on hero buttons (mobile)
  document.addEventListener('dragstart', function (event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('.hero__actions .btn')) event.preventDefault();
  });

  // ensure hero never reacts to the pointer: remove any leftover listeners
  // are already absent in script.js; nothing more to do here.
})();
