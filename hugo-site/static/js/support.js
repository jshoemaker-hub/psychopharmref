/* Support page: show the thank-you banner only when ?thanks=1 is present.
   External file so the site CSP (no unsafe-inline scripts) allows it. */
(function () {
  try {
    if (new URLSearchParams(location.search).get('thanks') === '1') {
      document.documentElement.classList.add('thanks');
    }
  } catch (e) {}
})();
