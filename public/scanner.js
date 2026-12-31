// Badge scanner, shared by the public scanner (/scan, data-mode="guest") and the signed-in one (/app/scan).
// Guest scans stay on the phone (localStorage) until the visitor registers with LinkedIn; /app/claim then saves them.
(function () {
  var KEY = 'qrn_scans', EV = 'qrn_event', MAX = 500;
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function store(a) { try { a.length ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); return true; } catch (e) { return false; } }
  // Exact text match: the same badge scanned twice is one scan.
  // typed = pasted instead of read by the camera: saved, but gives no points.
  function add(raw, event, typed) {
    var a = load(); raw = String(raw || '').trim().slice(0, 4000);
    if (!raw) return 'empty';
    var old = a.filter(function (s) { return s.raw === raw; })[0];
    if (old) { if (old.typed && !typed) { delete old.typed; store(a); } return 'again'; }
    if (a.length >= MAX) return 'full';
    var s = { raw: raw, event: event || '', at: new Date().toISOString() }; if (typed) s.typed = true;
    a.push(s);
    return store(a) ? 'added' : 'blocked';
  }
  window.QRNScans = { load: load, store: store, add: add, badgeId: badgeId };
  var $ = function (id) { return document.getElementById(id); };

  // Green check: shown only when the scan is really kept.
  function check() { var o = $('okpop'); if (!o) return; o.classList.remove('go'); void o.offsetWidth; o.classList.add('go'); }

  // Signed-in pages: remind about scans made before registering.
  var w = $('waiting');
  if (w && load().length) { w.style.display = 'block'; $('waitn').textContent = load().length; }

  // Before registering, a visitor sees how many badges they scanned, when, and the ID number printed on each badge,
  // never who (Olivier 2026-12-30). The ID is the part before LAST/FIRST/COMPANY; it must hold a digit, so a name is never shown.
  function badgeId(raw) {
    var m = /^https?:\/\/(?:[^\/?#]+\.)?l4e\.us\/[^\/?#]+\/([a-z0-9-]{1,16})\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\/?(?:[?#]|$)/i.exec(String(raw || ''));
    return m && /\d/.test(m[1]) ? m[1].toUpperCase() : '';
  }
  function when(at) {
    var d = new Date(at || NaN); if (isNaN(d)) return 'Earlier';
    var t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + t;
  }
  function count() {
    var a = load(), n = a.length, ul = $('times');
    $('n').textContent = n; $('nword').textContent = n === 1 ? 'badge scanned' : 'badges scanned';
    $('who').textContent = n === 1 ? 'Who is it?' : 'Who are they?';
    ul.textContent = '';
    for (var i = n - 1; i >= 0; i--) {
      var li = document.createElement('li'), l = document.createElement('span'), r = document.createElement('span');
      var id = badgeId(a[i].raw); l.textContent = id ? 'Badge ID ' + id : 'Scan ' + (i + 1); r.textContent = when(a[i].at); li.appendChild(l); li.appendChild(r); ul.appendChild(li);
    }
    $('reg').style.display = n ? 'block' : 'none';
  }
  // A QRNetworking badge opened with the phone's own camera, without an account: it counts as a scan too.
  var lock = $('locked');
  if (lock) {
    var ev0 = ''; try { ev0 = localStorage.getItem(EV) || ''; } catch (e) {}
    var res = add(lock.getAttribute('data-raw'), ev0);
    if (res === 'added' || res === 'again') { $('reglink').href = '/auth/linkedin?next=%2Fapp%2Fclaim'; count(); if (res === 'added') check(); }
  }

  var root = $('scanner');
  if (!root) return;
  var guest = root.getAttribute('data-mode') === 'guest';
  var v = $('cam'), cv = $('cv'), st = $('status'), b = $('start'), f = $('f'), ev = $('ev');
  var done = false, detector = null, last = '', lastAt = 0;
  if ('BarcodeDetector' in window) { try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {} }

  function guestScan(text, typed) {
    var r = add(text, ev.value.trim(), typed);
    st.textContent = { added: 'Got it! Scan the next badge, or register to see who you scanned and your rank.', again: 'You already scanned this one.', full: 'You have ' + MAX + ' scans waiting. Register to save them.', blocked: 'This browser is blocking storage (private mode?). Register with LinkedIn first, then scan.', empty: 'Nothing was read. Try again.' }[r];
    st.className = r === 'added' ? 'gotit' : 'muted small';
    if (r === 'added') { if (window.QRNHit) window.QRNHit(); check(); if (navigator.vibrate) navigator.vibrate(80); }
    count();
    if (r === 'added') $('reglink').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // keep the register button on screen
    return r;
  }
  function found(text) {
    if (done || !text) return;
    if (guest) {
      if (text === last && Date.now() - lastAt < 3000) { lastAt = Date.now(); return; }
      last = text; lastAt = Date.now(); guestScan(text); return;
    }
    done = true; st.textContent = 'Read! Saving…'; if (navigator.vibrate) navigator.vibrate(80);
    $('raw').value = text; f.submit();
  }
  // Only the badge inside the red frame counts. The camera sees more than the square on screen, so without this
  // a second badge next to the one you aim at (often your own) could be read instead.
  function offCentre(x, y) { // 0 = middle of the picture, 1 = edge of the red frame (64% of the square)
    var half = Math.min(v.videoWidth, v.videoHeight) * 0.32;
    return Math.max(Math.abs(x - v.videoWidth / 2), Math.abs(y - v.videoHeight / 2)) / half;
  }
  function pick(codes) {
    var best = '', d = 1;
    codes.forEach(function (c) {
      var o = offCentre(c.boundingBox.x + c.boundingBox.width / 2, c.boundingBox.y + c.boundingBox.height / 2);
      if (c.rawValue && o <= d) { best = c.rawValue; d = o; }
    });
    return best;
  }
  var wide = false;
  function withJsQR() {
    if (!window.jsQR) return '';
    // Take turns: just the frame (skips neighbours), then the whole square (a code held close, larger than the frame).
    var side = Math.min(v.videoWidth, v.videoHeight) * (wide ? 1 : 0.68), px = Math.min(720, side) | 0; wide = !wide;
    var x0 = (v.videoWidth - side) / 2, y0 = (v.videoHeight - side) / 2;
    cv.width = cv.height = px;
    var c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(v, x0, y0, side, side, 0, 0, px, px);
    var d = c.getImageData(0, 0, px, px), q = jsQR(d.data, px, px, { inversionAttempts: 'dontInvert' });
    if (!q || !q.data) return '';
    var a = q.location.topLeftCorner, z = q.location.bottomRightCorner, k = side / px;
    return offCentre(x0 + (a.x + z.x) / 2 * k, y0 + (a.y + z.y) / 2 * k) <= 1 ? q.data : '';
  }
  async function tick() {
    if (done) return;
    if (v.readyState >= 2) {
      var text = '';
      if (detector) { try { text = pick(await detector.detect(v)); } catch (e) { detector = null; } } // broken detector: use jsQR from now on
      else { try { text = withJsQR(); } catch (e) {} }
      if (text) found(text);
    }
    requestAnimationFrame(tick);
  }
  b.onclick = async function () {
    try {
      var s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      v.srcObject = s; await v.play(); $('camwrap').style.display = 'block'; b.style.display = 'none'; st.textContent = 'Looking for a QR code…'; tick();
    } catch (e) { st.textContent = 'Could not open the camera (' + (e && e.name || 'error') + '). Allow camera access, or open this page in Safari or Chrome. You can also paste the QR text below.'; }
  };
  if (guest) {
    if (!ev.value) { try { ev.value = localStorage.getItem(EV) || ''; } catch (e) {} }
    ev.onchange = function () { try { localStorage.setItem(EV, ev.value.trim()); } catch (e) {} };
    ev.onchange();
    f.onsubmit = function (e) { e.preventDefault(); if (guestScan($('manual').value, true) === 'added') $('manual').value = ''; };
    count();
  }
})();
