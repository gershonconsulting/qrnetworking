// After LinkedIn registration: send the scans kept on this phone to the account, a few at a time.
// A scan leaves the phone only after the server says it was saved, so a lost connection loses nothing.
(async function () {
  var st = document.getElementById('st'), retry = document.getElementById('retry'), S = window.QRNScans;
  async function run() {
    retry.style.display = 'none';
    var total = S.load().length, saved = 0;
    if (!total) return location.replace('/app/contacts');
    try {
      for (;;) {
        var part = S.load().slice(0, 5);
        if (!part.length) break;
        st.textContent = 'Saving your scans… ' + saved + ' of ' + total;
        var r = await fetch('/app/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scans: part }) });
        if (r.redirected || !r.ok) throw new Error('status ' + r.status);
        var j = await r.json();
        S.store(S.load().slice(j.done)); saved += j.done;
        if (j.limit) return location.replace('/app/plan?e=' + encodeURIComponent('You used your included contacts. ' + S.load().length + ' scans are still waiting on this phone.'));
        if (!j.done) throw new Error('no progress');
      }
      location.replace('/app/contacts?m=' + encodeURIComponent('Your scans are here.'));
    } catch (e) {
      st.textContent = 'Could not save all your scans. ' + S.load().length + ' are still safe on this phone. Check your connection and try again.';
      retry.style.display = 'block';
    }
  }
  retry.onclick = run;
  run();
})();
