// New-user alerts for people who scan without an account, and the visitor counts on the Users page (Olivier 2026-12-31).
// Kept: random ID, device, language, approximate place, source, number of scans. Never the internet address or the badges.
import { esc, json, cookies, setCookie, randomId, now } from './lib.js';
import { adminRecipients, sendEmail } from './mail.js';

const COOKIE = 'qn_v';
const KEEP_DAYS = 365;     // also written in the privacy policy
const MAX_SINGLE = 30;     // emails one by one per 24 h, then one grouped email an hour (protects the inbox and the Resend quota)
const BOT = /bot|crawl|spider|slurp|preview|headless|monitor|curl|python|facebookexternalhit/i;
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const ago = ms => new Date(Date.now() - ms).toISOString();
const HOUR = 3600000;
const idOf = req => { const v = cookies(req)[COOKIE] || ''; return /^[a-z0-9]{16}$/.test(v) ? v : ''; };

export function deviceOf(ua) {
  ua = String(ua || '');
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet')
    : /Windows/.test(ua) ? 'Windows computer' : /CrOS/.test(ua) ? 'Chromebook' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux computer' : 'Unknown device';
  // Pages opened inside another app: LinkedIn is usually not signed in there.
  const br = /LinkedInApp/.test(ua) ? 'LinkedIn app' : /\bGSA\//.test(ua) ? 'Google app' : /FBAN|FBAV/.test(ua) ? 'Facebook app' : /Instagram/.test(ua) ? 'Instagram app' : /; wv\)/.test(ua) ? 'inside another app' : /Edg/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR|OPiOS/.test(ua) ? 'Opera'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return br ? `${os}, ${br}` : os;
}

export function placeOf(cf = {}) {
  let country = cf.country || '';
  try { if (/^[A-Z]{2}$/.test(country)) country = new Intl.DisplayNames(['en'], { type: 'region' }).of(country) || country; } catch {}
  return clip([cf.city, cf.region === cf.city ? '' : cf.region, country].filter(Boolean).join(', '), 120);
}

export function sourceOf({ invited, utm, ref, path, host }) {
  if (invited) return 'Introduction email';
  utm = clip(utm, 40).replace(/[^\w .-]/g, '');
  if (utm) return 'Campaign: ' + utm;
  let h = ''; try { h = new URL(String(ref)).hostname.replace(/^www\./, ''); } catch {}
  if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(h)) return 'LinkedIn';
  if (h && h !== String(host).replace(/^www\./, '')) return 'Link on ' + clip(h, 60);
  return /^\/c\//.test(String(path)) ? 'Badge opened with the phone camera' : 'Typed the address or opened a link';
}

// POST /hit from public/visit.js. Signed-in users are not visitors.
export async function hit(req, env, url, user) {
  const ua = req.headers.get('user-agent') || '';
  if (user || !ua || BOT.test(ua)) return json({ ok: true });
  const f = await req.json().catch(() => null) || {}, t = now();
  const n = Math.min(500, Math.max(0, Math.floor(Number(f.n)) || 0)), first = n ? t : '';
  const old = idOf(req);
  // Scans leave the phone at registration, so the count only goes up.
  if (old && await env.DB.prepare("UPDATE visitors SET last_seen = ?1, scans = MAX(scans, ?2), first_scan_at = CASE WHEN first_scan_at = '' THEN ?3 ELSE first_scan_at END WHERE id = ?4 RETURNING id").bind(t, n, first, old).first()) return json({ ok: true });
  const id = randomId(16);
  await env.DB.prepare('INSERT INTO visitors (id,created_at,last_seen,source,device,lang,place,tz,scans,first_scan_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id, t, t,
    sourceOf({ invited: !!cookies(req).qn_hi, utm: f.utm, ref: f.ref, path: f.path, host: url.hostname }),
    deviceOf(ua), clip((req.headers.get('accept-language') || '').split(/[,;]/)[0], 20), placeOf(req.cf), clip(req.cf?.timezone, 60), n, first).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie(COOKIE, id, { maxAge: KEEP_DAYS * 86400, secure: url.protocol === 'https:' }) });
}

// Never throws: sign-in must go through.
export async function markVisitor(req, env, what, note = '') {
  const id = idOf(req), col = what === 'joined' ? 'joined_at' : 'pressed_at';
  if (id && what === 'failed') { await env.DB.prepare('UPDATE visitors SET login_note = ? WHERE id = ?').bind(clip(note, 120), id).run().catch(e => console.error('visitor', e.message)); return; }
  if (id) await env.DB.prepare(`UPDATE visitors SET ${col} = ? WHERE id = ? AND ${col} = ''`).bind(now(), id).run().catch(e => console.error('visitor', e.message));
}

const localTime = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const factsOf = v => [['Device', v.device], ['Place', v.place ? v.place + ' (approximate)' : ''], ['Came from', v.source], ['Language', v.lang], ['Scans so far', String(v.scans)], ['First scan', localTime(v.first_scan_at) + ' Las Vegas time']].filter(x => x[1]);

// Every minute. Someone who registered meanwhile is skipped: that alert is sent by notifyNewUser.
export async function runVisitorAlerts(env) {
  if (new Date().getUTCMinutes() === 0) await env.DB.prepare('DELETE FROM visitors WHERE last_seen < ?').bind(ago(KEEP_DAYS * 24 * HOUR)).run();
  if (!env.RESEND_API_KEY) return 0;
  const due = (await env.DB.prepare("SELECT * FROM visitors WHERE first_scan_at != '' AND alerted_at = '' AND joined_at = '' ORDER BY first_scan_at LIMIT 200").all()).results;
  if (!due.length) return 0;
  const to = await adminRecipients(env);
  if (!to.length) return 0;
  const used = (await env.DB.prepare("SELECT COUNT(*) AS n FROM visitors WHERE first_scan_at != '' AND alerted_at > ?").bind(ago(24 * HOUR)).first()).n;
  const link = `${env.PUBLIC_ORIGIN || 'https://www.qrnetworking.com'}/app/admin`;
  // Claimed before sending, so two runs never send the same alert; given back when the email fails.
  const send = async (rows, subject, title, text, body) => {
    const t = now(), ids = rows.map(v => v.id), marks = ids.map(() => '?').join(',');
    const got = (await env.DB.prepare(`UPDATE visitors SET alerted_at = ? WHERE alerted_at = '' AND id IN (${marks}) RETURNING id`).bind(t, ...ids).all()).results;
    if (!got.length) return false;
    const ok = await sendEmail(env, to, subject, `${title}\n\n${text}\n\nUsers: ${link}\n`, `<div style="font-family:Arial,sans-serif;font-size:15px;color:#141821"><p><b>${esc(title)}</b></p>${body}<p><a href="${esc(link)}">Open Users</a></p></div>`);
    if (!ok) await env.DB.prepare(`UPDATE visitors SET alerted_at = '' WHERE alerted_at = ? AND id IN (${marks})`).bind(t, ...ids).run();
    return ok;
  };
  let sent = 0;
  if (used < MAX_SINGLE) {
    for (const v of due.slice(0, Math.min(5, MAX_SINGLE - used))) {
      const facts = factsOf(v);
      if (!await send([v], `QRNetworking by Gershon.AI - Not registered yet - New user - ${[v.device.split(',')[0], v.place.split(',')[0]].filter(Boolean).join(', ')}`,
        'Someone new scanned a badge on QRNetworking.com', facts.map(([k, x]) => `${k}: ${x}`).join('\n') + '\n\nNo name yet: they have not registered with LinkedIn.',
        `<table cellpadding="4">${facts.map(([k, x]) => `<tr><td style="color:#6B7180">${esc(k)}</td><td>${esc(x)}</td></tr>`).join('')}</table><p>No name yet: they have not registered with LinkedIn.</p>`)) break;
      sent++;
    }
  } else if (due[0].first_scan_at < ago(HOUR)) {
    const rows = due.slice(0, 90); // D1 takes 100 values per query
    const line = v => [localTime(v.first_scan_at), v.device, v.place, v.source].filter(Boolean).join(' · ');
    if (await send(rows, `QRNetworking by Gershon.AI - Not registered yet - ${rows.length} new user${rows.length === 1 ? '' : 's'}`, `${rows.length} new ${rows.length === 1 ? 'person' : 'people'} scanned a badge on QRNetworking.com`,
      rows.map(line).join('\n'), `<ul>${rows.map(v => `<li>${esc(line(v))}</li>`).join('')}</ul>`)) sent++;
  }
  return sent;
}

export async function visitorStats(env) {
  const count = since => env.DB.prepare('SELECT SUM(created_at > ?1) AS v, SUM(first_scan_at > ?1) AS s, SUM(pressed_at > ?1) AS p, SUM(joined_at > ?1) AS j FROM visitors').bind(since).first();
  const all = await count(''), day = await count(ago(24 * HOUR));
  const rows = (await env.DB.prepare("SELECT * FROM visitors WHERE first_scan_at != '' OR pressed_at != '' ORDER BY MAX(first_scan_at, pressed_at) DESC LIMIT 20").all()).results;
  const tile = (label, k) => `<div class="card stat"><span class="muted small">${label}</span><b>${all[k] || 0}</b><span class="small muted">${day[k] || 0} in the last 24 hours</span></div>`;
  return `<h2 style="margin:0 0 12px">Visitors</h2><div class="tiles">${tile('Opened the app', 'v')}${tile('Scanned a badge', 's')}${tile('Pressed Register', 'p')}${tile('Registered', 'j')}</div>
<p class="small muted" style="margin:-8px 0 16px">People without an account, counted since December 31, 2026. The same person on two devices counts twice.</p>
${rows.length ? `<div class="tablewrap" style="margin-bottom:24px"><table><thead><tr><th>First scan (Las Vegas time)</th><th>Device</th><th>Place</th><th>Came from</th><th>Scans</th><th>Registered</th></tr></thead><tbody>${rows.map(v => `<tr><td class="small">${v.first_scan_at ? esc(localTime(v.first_scan_at)) : 'No scan'}</td><td>${esc(v.device)}</td><td>${esc(v.place)}</td><td>${esc(v.source)}</td><td class="mono">${v.scans}</td><td>${v.joined_at ? '<span class="pill green">Yes</span>' : v.pressed_at ? `<span class="pill">Pressed Register</span><div class="small muted">${esc(v.login_note || 'Did not come back from LinkedIn')}</div>` : '<span class="muted small">Not yet</span>'}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
