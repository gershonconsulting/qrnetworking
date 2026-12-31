// Tells the server that someone opened the app or scanned: how many scans are on this phone, never what was scanned (src/visitors.js).
(function () {
  window.QRNHit = function () {
    var n = window.QRNScans ? window.QRNScans.load().length : 0, q = new URLSearchParams(location.search);
    try {
      fetch('/hit', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ n: n, path: location.pathname, ref: document.referrer, utm: q.get('utm_source') || '' }) }).catch(function () {});
    } catch (e) {}
  };
  window.QRNHit();
})();
