// The page is open inside another app (Google, Facebook, Instagram, LinkedIn...). LinkedIn is usually not signed in there, so
// registering asks for the password. Offer the phone's real browser instead (Olivier 2026-12-31: people are on their phones).
// Not offered once there are scans: they live in this browser and would not follow.
(function () {
  function way(ua, url) {
    if (!/GSA\/|FBAN|FBAV|Instagram|LinkedInApp|; wv\)/.test(ua)) return null;
    var bare = url.replace(/^https?:\/\//, '').replace(/#.*$/, '');
    if (/Android/.test(ua)) return { label: 'Open in Chrome', href: 'intent://' + bare + '#Intent;scheme=https;package=com.android.chrome;end' };
    return /iPhone|iPad|iPod/.test(ua) ? { label: 'Copy the link', copy: 'https://' + bare } : null; // iPhones have no dependable way to jump to Safari
  }
  window.QRNInApp = way;
  function show() {
    var w = way(navigator.userAgent, location.href), n = 0;
    if (!w || !document.querySelector('a[href^="/auth/linkedin"]')) return;
    try { n = JSON.parse(localStorage.getItem('qrn_scans') || '[]').length; } catch (e) {}
    if (n) return;
    var d = document.createElement('div'), a = document.createElement('a'), s = document.createElement('div');
    d.className = 'inapp noprint'; d.id = 'inapp';
    d.textContent = 'You opened this page inside another app. Registering is easier in your phone\u2019s browser, where you may already be signed in to LinkedIn.';
    a.className = 'btn sm'; a.textContent = w.label; a.href = w.href || w.copy;
    if (w.copy) a.onclick = function (e) { e.preventDefault(); navigator.clipboard.writeText(w.copy).then(function () { a.textContent = 'Copied. Paste it in Safari or Chrome.'; }, function () { a.textContent = w.copy; }); };
    s.className = 'small'; s.style.marginTop = '8px'; s.textContent = (w.copy ? 'Or open' : 'Nothing happens? Open') + ' the menu of this window and choose to open it in your browser.';
    d.appendChild(document.createElement('br')); d.appendChild(a); d.appendChild(s);
    document.body.insertBefore(d, document.body.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
