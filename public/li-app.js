// LinkedIn profile links open the LinkedIn app on phones when it is there, the website when it is not (Olivier 2026-12-30).
// Android: an intent link that names the LinkedIn app; the browser itself falls back to the website if the app is missing
//   (developer.chrome.com/docs/android/intents). iPhone: a plain tap on the https link, which iOS hands to the app; no new
//   tab, so none is left empty behind. Computers and in-app browsers: the link is left alone.
// Only /in/ profiles: the app is not known to handle people-search links. Signing in to QRNetworking stays in the browser.
(function () {
  function plan(href, ua) {
    var m = /^https?:\/\/(?:[\w-]+\.)?linkedin\.com\/in\/([^\/?#]+)/i.exec(href || '');
    if (!m) return null;
    var path = 'www.linkedin.com/in/' + m[1], web = 'https://' + path;
    if (/Android/.test(ua)) return /Chrome\//.test(ua) && !/; wv\)|FBAN|FBAV|Instagram|LinkedInApp/.test(ua)
      ? { go: 'intent://' + path + '#Intent;scheme=https;package=com.linkedin.android;S.browser_fallback_url=' + encodeURIComponent(web) + ';end' } : null;
    return /iPhone|iPad|iPod/.test(ua) ? { href: web } : null;
  }
  window.QRNLinkedIn = plan;
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href*="linkedin.com/in/"]'), p = a && plan(a.href, navigator.userAgent);
    if (!p) return;
    if (p.go) { e.preventDefault(); location.href = p.go; } else { a.href = p.href; a.removeAttribute('target'); }
  });
})();
