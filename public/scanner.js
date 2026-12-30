// Badge scanner, shared by the public scanner (/scan, data-mode="guest") and the signed-in one (/app/scan).
// Guest scans stay on the phone (localStorage) until the visitor registers with LinkedIn; /app/claim then saves them.
(function () {
  var KEY = 'qrn_scans', EV = 'qrn_event', MAX = 500;
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function store(a) { try { a.length ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); return true; } catch (e) { return false; } }
  // Exact text match: the same badge scanned twice is one scan.
  function add(raw, event) {
    var a = load(); raw = String(raw || '').trim().slice(0, 4000);
    if (!raw) return 'empty';
    if (a.some(function (s) { return s.raw === raw; })) return 'again';
    if (a.length >= MAX) return 'full';
    a.push({ raw: raw, event: event || '' });
    return store(a) ? 'added' : 'blocked';
  }
  window.QRNScans = { load: load, store: store, add: add };
  var $ = function (id) { return document.getElementById(id); };

  // Signed-in pages: remind about scans made before registering.
  var w = $('waiting');
  if (w && load().length) { w.style.display = 'block'; $('waitn').textContent = load().length; }

  var root = $('scanner');
  if (!root) return;
  var guest = root.getAttribute('data-mode') === 'guest';
  var v = $('cam'), cv = $('cv'), st = $('status'), b = $('start'), f = $('f'), ev = $('ev');
  var done = false, detector = null, last = '', lastAt = 0;
  if ('BarcodeDetector' in window) { try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {} }

  function count() {
    var n = load().length;
    $('n').textContent = n; $('nword').textContent = n === 1 ? 'badge scanned' : 'badges scanned';
    $('reg').style.display = n ? 'block' : 'none';
  }
  function guestScan(text) {
    var r = add(text, ev.value.trim());
    st.textContent = { added: 'Got it! Scan the next badge, or register to see your contacts.', again: 'You already scanned this one.', full: 'You have ' + MAX + ' scans waiting. Register to save them.', blocked: 'This browser is blocking storage (private mode?). Register with LinkedIn first, then scan.', empty: 'Nothing was read. Try again.' }[r];
    if (r === 'added' && navigator.vibrate) navigator.vibrate(80);
    count();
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
  function withJsQR() {
    if (!window.jsQR) return '';
    var vw = v.videoWidth, vh = v.videoHeight, s = Math.min(1, 800 / Math.max(vw, vh));
    cv.width = vw * s | 0; cv.height = vh * s | 0;
    var c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(v, 0, 0, cv.width, cv.height);
    var d = c.getImageData(0, 0, cv.width, cv.height), q = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
    return q && q.data || '';
  }
  async function tick() {
    if (done) return;
    if (v.readyState >= 2) {
      var text = '';
      if (detector) { try { var r = await detector.detect(v); text = r && r[0] ? r[0].rawValue : ''; } catch (e) { detector = null; } } // broken detector: use jsQR from now on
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
    f.onsubmit = function (e) { e.preventDefault(); if (guestScan($('manual').value) === 'added') $('manual').value = ''; };
    count();
  }
})();
