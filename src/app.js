// Signed-in app: home, scanner, contacts, my card, events & badges (any signed-in organizer, own events), users (admin).
import { esc, html, json, redirect, form, cookies, setCookie, randomId, now, normLinkedIn, normUrl, isEmail, slugify } from './lib.js';
import { appPage, avatar, flash, okPop, modeSwitch, VERSION } from './ui.js';
import { qrSvg, vcard, csv, parseScan, parseCsv, attendeeFromRow, linkedInSearchUrl } from './cards.js';
import { newUser, LI_ICON, LI_HELP, LI_FORGOT } from './auth.js';
import { colorsFromWebsite } from './colors.js';
import { sendEmail } from './mail.js';
import { lookupOnScan, isTestBadge, lookupBox, lookupAction } from './lookup.js';
import { liveEvent, introOnScan, introBox, introAction, introNotice, introStats } from './intro.js';
import { paymentsLive, canSave, countSave, counts, usageLine, planPage, buy, participantGate, eventPlanPage, buyEventPlan, tierOf } from './billing.js';
import { visitorStats } from './visitors.js';
import { award, scoreOf, myRank, rankLine, rankBox, prizeBanner, standings, POINTS } from './rank.js';
import { badgeHtml, badgesSheet, FORMATS, fmtOf, readLogo } from './badges.js';

const go = (path, m, e) => redirect(path + (m ? (path.includes('?') ? '&' : '?') + 'm=' + encodeURIComponent(m) : '') + (e ? (path.includes('?') || m ? '&' : '?') + 'e=' + encodeURIComponent(e) : ''));
const forbidden = () => html('Forbidden', 403);
const clip = (s, n = 200) => String(s ?? '').trim().slice(0, n);

// ---------------- card lookup (users + attendees share the /c/<token> namespace) ----------------
export async function findCard(env, token) {
  const u = await env.DB.prepare('SELECT card_token, name, title, company, email, phone, linkedin_url, li_picture AS picture, active FROM users WHERE card_token = ?').bind(token).first();
  if (u) return u.active ? { ...u, kind: 'user' } : null;
  const a = await env.DB.prepare('SELECT a.card_token, a.name, a.title, a.company, a.email, a.phone, a.linkedin_url, a.event_id, e.name AS event_name, e.created_by AS event_owner, u.li_picture AS picture FROM attendees a JOIN events e ON e.id = a.event_id LEFT JOIN users u ON u.id = a.user_id WHERE a.card_token = ?').bind(token).first();
  return a ? { ...a, kind: 'attendee' } : null;
}

export async function saveCardAsContact(env, user, card, evName = '') {
  if (card.card_token === user.card_token) return null;
  const existing = await env.DB.prepare('SELECT id FROM contacts WHERE user_id = ? AND source_token = ?').bind(user.id, card.card_token).first();
  if (existing) return existing.id;
  if (counts(card) && !canSave(env, user)) return 'LIMIT'; // individual plan used up
  const id = 'k' + randomId(10), t = now();
  await env.DB.prepare(`INSERT INTO contacts (id,user_id,event_id,source_token,name,title,company,email,phone,linkedin_url,website,notes,raw,created_at,updated_at,intro)
    VALUES (?,?,?,?,?,?,?,?,?,?,'','','',?,?,?)`).bind(id, user.id, card.event_id || null, card.card_token, card.name || '', card.title || '', card.company || '', card.email || '', card.phone || '', card.linkedin_url || '', t, t, introOnScan(env)).run();
  if (counts(card)) await countSave(env, user);
  const en = card.event_name || evName;
  if (en) await env.DB.prepare('UPDATE contacts SET event_name = ? WHERE id = ?').bind(clip(en, 120), id).run();
  return id;
}

// Event names a user is likely at: events they run, events they are a participant of, events of their past contacts.
async function eventChoices(env, user) {
  const r = (await env.DB.prepare(`SELECT name FROM (SELECT name, created_at AS t FROM events WHERE created_by = ?1
    UNION ALL SELECT e.name, e.created_at FROM attendees a JOIN events e ON e.id = a.event_id WHERE a.user_id = ?1
    UNION ALL SELECT event_name, MAX(created_at) FROM contacts WHERE user_id = ?1 AND event_name != '' GROUP BY event_name) ORDER BY t DESC LIMIT 40`).bind(user.id).all()).results;
  return [...new Set(r.map(x => x.name).filter(Boolean))].slice(0, 20);
}

// ---------------- home ----------------
async function home(env, user, url, origin) {
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM contacts WHERE user_id = ?').bind(user.id).first();
  const recent = (await env.DB.prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at DESC LIMIT 5').bind(user.id).all()).results;
  const cardUrl = origin + '/c/' + user.card_token;
  const evCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM events WHERE created_by = ?').bind(user.id).first();
  return appPage({
    title: 'Home', user, active: 'home',
    head: WAITING_JS, body: `${flash(url)}${WAITING}${modeSwitch('user')}${await rankBox(env, user)}${prizeBanner(env)}<div class="head"><h1>Hi ${esc((user.name || '').split(' ')[0] || 'there')}</h1><p class="sub">Your networking dashboard: scan badges, show your QR card, follow up.</p></div>
<div class="grid2" style="gap:16px">
  <div class="card stack"><h2>Scan a badge</h2><p class="muted small" style="margin:6px 0 0">Opens your phone camera. Works with QRNetworking badges, vCards and most event badges.</p><a class="btn block" href="/app/scan">Open scanner</a>
  <div class="spread"><div class="stat"><span class="muted small">Contacts saved</span><b>${c.n}</b><span class="small muted">${usageLine(user, paymentsLive(env))} · <a href="/app/plan">My plan</a></span></div><a class="btn ghost sm" href="/app/contacts">My contacts</a></div></div>
  <div class="card stack" style="text-align:center"><h2>My QR card</h2><div class="qr" style="width:200px;margin:8px auto">${qrSvg(cardUrl)}</div>
  <div class="small muted">Let people scan this to get your card${user.linkedin_url ? ' and LinkedIn' : ''}.</div>
  ${user.linkedin_url ? '' : '<div class="notice small">Add your LinkedIn profile in <a href="/app/profile">My card</a> so people can connect with you.</div>'}</div>
</div>
${evCount.n ? '' : `<div class="card spread" style="margin-top:16px"><div><h2>Running an event?</h2><p class="muted small" style="margin:6px 0 0">Create your event, upload your participants and print their QR badges.</p></div><a class="btn" href="/app/manage">Event manager dashboard</a></div>`}
${recent.length ? `<h2 style="margin:28px 0 12px">Recent contacts</h2>${contactTable(recent)}` : ''}`,
  });
}

function contactTable(rows) {
  return `<div class="tablewrap"><table><thead><tr><th>Name</th><th>Company</th><th>Event</th><th>LinkedIn</th><th>Saved</th></tr></thead><tbody>${rows.map(k => `<tr>
<td><a href="/app/contacts/${esc(k.id)}"><b>${esc(k.name || k.email || 'Unnamed contact')}</b></a><div class="small muted">${esc(k.title)}</div></td>
<td>${esc(k.company)}</td>
<td class="small">${esc(k.event_name)}</td>
<td>${k.linkedin_url ? `<a href="${esc(k.linkedin_url)}" target="_blank" rel="noopener">Profile</a>` : `<a class="muted" href="${esc(linkedInSearchUrl(k))}" target="_blank" rel="noopener">Search</a>`}</td>
<td class="small muted">${esc((k.created_at || '').slice(0, 10))}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------------- scanner ----------------
const WAITING_JS = `<script src="/scanner.js?v=${VERSION}" defer></script>`; // shows the "scans waiting" reminder
export const SCANNER_JS = '<script src="/jsqr-1.4.0.js" defer></script>' + WAITING_JS;
export const VISIT_JS = `<script src="/inapp.js?v=${VERSION}" defer></script><script src="/visit.js?v=${VERSION}" defer></script>`; // after scanner.js; public pages only
// What a visitor without an account sees of their scans: how many, when and the badge ID number, never who. Filled in by scanner.js.
export const guestScans = (next = '/app/claim') => `<div id="reg" style="display:none"><div style="text-align:center;margin-bottom:12px"><b id="n" style="font-size:34px">0</b> <span id="nword">badges scanned</span><div id="who" style="font-size:20px;font-weight:600;margin-top:2px">Who are they?</div></div>
<a class="btn li block" id="reglink" href="/auth/linkedin?next=${encodeURIComponent(next)}">${LI_ICON} Register with LinkedIn to find out</a>
<div class="small muted" style="text-align:center;margin-top:8px">Names and companies appear as soon as you register. Until then, your scans stay on this phone.<br>${LI_HELP}</div>
${LI_FORGOT}
<ul id="times" class="times"></ul></div>`;
// Shared by /app/scan and the public /scan (guest: scans are kept on the phone until the visitor registers).
export function scannerBox({ guest = false, event = '', choices = [], live = '' } = {}) {
  return `<div class="card stack" id="scanner" data-mode="${guest ? 'guest' : 'user'}" style="max-width:560px">
<div id="camwrap" style="position:relative;background:#000;border-radius:12px;overflow:hidden;aspect-ratio:1/1;display:none"><video id="cam" playsinline muted style="width:100%;height:100%;object-fit:cover"></video>
<div style="position:absolute;inset:18%;border:3px solid #FE1B04;border-radius:16px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></div></div>
<canvas id="cv" hidden></canvas>${guest ? okPop() : ''}
<div id="status" class="muted small" role="status">Camera is off.</div>
<button class="btn block" id="start" type="button">Start camera</button>
${guest ? guestScans() : ''}
<form method="post" action="/app/scan" id="f"><input type="hidden" name="raw" id="raw">
${live ? `<input type="hidden" name="event" id="ev" value="${esc(live)}">` : `<div class="field"><label class="l" for="ev">Event you are at</label><input class="inp" id="ev" name="event" list="evlist" value="${esc(event)}" placeholder="Type the event name, e.g. CES 2027" maxlength="120"><datalist id="evlist">${choices.map(c => `<option value="${esc(c)}">`).join('')}</datalist><div class="small muted" style="margin-top:4px">Saved with each contact and used in your follow-up email.</div></div>`}
<details><summary class="small muted" style="cursor:pointer">No camera? Paste the QR text or a LinkedIn URL</summary>
<div style="margin-top:10px"><textarea class="inp" name="manual" id="manual" placeholder="https://www.qrnetworking.com/c/… or BEGIN:VCARD…"></textarea><button class="btn ghost sm" style="margin-top:8px" type="submit">Save</button></div></details></form>
</div>`;
}
const WAITING = '<div id="waiting" class="notice" style="display:none;margin-bottom:16px"><b id="waitn"></b> scanned before you signed in, still on this phone. <a href="/app/claim">Add to my contacts</a></div>';

async function scanPage(env, user, url, current = '') {
  const live = liveEvent(env), choices = live ? [] : await eventChoices(env, user);
  return appPage({
    title: 'Scan', user, active: 'scan', head: SCANNER_JS,
    body: `${flash(url)}${WAITING}<div class="head"><h1>Scan a badge</h1><p class="sub">Point your camera at the QR code. The contact is saved as soon as it is read.</p></div>
<div style="max-width:560px">${await rankBox(env, user)}${prizeBanner(env)}</div>
${scannerBox({ event: current, choices, live })}`,
  });
}

function claimPage(user) {
  return appPage({
    title: 'Your scans', user, active: 'people',
    head: WAITING_JS + `<script src="/claim.js?v=${VERSION}" defer></script>`,
    body: `<div class="head"><h1>Your scans</h1></div><div class="card stack" style="max-width:560px"><div id="st" role="status">Saving your scans…</div><button class="btn" id="retry" type="button" style="display:none">Try again</button></div>`,
  });
}

// Scans made before registering. Answers how many of the sent scans are dealt with, in order; stops at the plan limit.
async function claimScans(req, env, user, origin) {
  const f = await req.json().catch(() => ({}));
  const scans = (Array.isArray(f?.scans) ? f.scans : []).slice(0, 5); // keeps each request under D1's query limit
  let done = 0, limit = false;
  const scores = [];
  for (const s of scans) {
    const raw = clip(s?.raw, 4000);
    if (raw) {
      const r = await saveScan(env, user, raw, liveEvent(env) || clip(s.event, 120), origin);
      if (r.score && !s.typed) scores.push(r.score);
      if (r.limit) { limit = true; break; }
    }
    done++;
  }
  await award(env, user, scores);
  return json(limit ? { done, limit } : { done });
}

// A trade-show badge with the user's own full name, and a company that does not contradict it (shows cut long names short).
export function isOwnBadge(user, p) {
  const n = s => String(s || '').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\p{M}/gu, '').trim().toLowerCase();
  const a = n(user.name), c = n(user.company), d = n(p.company);
  return a.includes(' ') && a === n(p.name) && (!c || !d || c.startsWith(d) || d.startsWith(c));
}

// Save one scanned QR text. Returns { id, m, score } or { limit, score } or { error }. A scan past the plan limit still scores:
// the ranking must never depend on paying.
async function saveScan(env, user, raw, evName, origin) {
  const p = parseScan(raw, origin);
  if (p.token) {
    const card = await findCard(env, p.token);
    if (!card) return { error: 'This QRNetworking badge does not exist anymore.' };
    if (card.card_token === user.card_token) return { error: 'That is your own card.' };
    const id = await saveCardAsContact(env, user, card, evName);
    const score = scoreOf(user, p, card);
    return id === 'LIMIT' ? { limit: true, score } : { id, m: `Saved ${card.name || 'contact'}.`, score: score && { ...score, contact_id: id } };
  }
  if (!isTestBadge(p.raw) && isOwnBadge(user, p)) return { error: 'That is your own badge. Scan the badge of the person you are meeting.' };
  const score = scoreOf(user, p);
  const dup = p.raw && await env.DB.prepare('SELECT id, name FROM contacts WHERE user_id = ? AND raw = ?').bind(user.id, p.raw).first();
  if (dup) return { id: dup.id, m: `${dup.name || 'This badge'} is already in your contacts.`, score: score && { ...score, contact_id: dup.id } };
  if (!canSave(env, user)) return { limit: true, score };
  const id = 'k' + randomId(10), t = now();
  await env.DB.prepare(`INSERT INTO contacts (id,user_id,event_id,source_token,event_name,name,title,company,email,phone,linkedin_url,website,notes,raw,created_at,updated_at,intro,lookup)
    VALUES (?,?,NULL,NULL,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, user.id, evName, clip(p.name), clip(p.title), clip(p.company), clip(p.email), clip(p.phone), p.linkedin_url, p.website, clip(p.notes, 2000), p.raw, t, t, isTestBadge(p.raw) ? null : introOnScan(env), lookupOnScan(env, p)).run();
  await countSave(env, user);
  return { id, m: p.name || p.email || p.linkedin_url ? 'Contact saved. Check the details below.' : 'Saved what the QR code contained. Please fill in the name.', score: score && { ...score, contact_id: id } };
}

async function handleScan(req, env, user, origin) {
  const f = await form(req);
  const raw = clip(f.raw || f.manual, 4000);
  if (!raw) return go('/app/scan', '', 'Nothing was read. Try again.');
  const live = liveEvent(env), evName = live || clip(f.event, 120);
  const ck = live ? {} : { 'set-cookie': setCookie('qn_ev', encodeURIComponent(evName), { maxAge: evName ? 60 * 60 * 24 * 30 : 0, secure: new URL(req.url).protocol === 'https:' }) };
  const r = await saveScan(env, user, raw, evName, origin);
  const scored = f.raw ? await award(env, user, [r.score]) : 0; // pasted text gives no points
  if (r.limit) return redirect('/app/plan?e=' + encodeURIComponent('You used your included contacts. Get a pack or a Show Pass to keep scanning. Badges from QRNetworking events stay free.'), ck);
  if (r.error) return go('/app/scan', '', r.error);
  return redirect('/app/contacts/' + r.id + '?ok=1&m=' + encodeURIComponent(r.m + (scored ? ` +${POINTS} points. ${rankLine(await myRank(env, user))}` : '')), ck);
}

// ---------------- contacts ----------------
async function contactsPage(env, user, url) {
  const q = clip(url.searchParams.get('q'), 80);
  let rows;
  if (q) {
    const like = '%' + q.replace(/[%_]/g, '') + '%';
    rows = (await env.DB.prepare('SELECT * FROM contacts WHERE user_id = ?1 AND (name LIKE ?2 OR company LIKE ?2 OR email LIKE ?2 OR title LIKE ?2 OR notes LIKE ?2) ORDER BY created_at DESC LIMIT 500').bind(user.id, like).all()).results;
  } else rows = (await env.DB.prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at DESC LIMIT 500').bind(user.id).all()).results;
  return appPage({
    title: 'My contacts', user, active: 'people', head: WAITING_JS,
    body: `${flash(url)}${WAITING}${await introNotice(env, user)}<div class="head spread"><div><h1>My contacts</h1><p class="sub">${rows.length}${rows.length === 500 ? '+' : ''} contact${rows.length === 1 ? '' : 's'}${q ? ` matching “${esc(q)}”` : ''}</p></div>
<div class="row"><a class="btn ghost sm" href="/app/contacts.csv">Download CSV</a><a class="btn ghost sm" href="/app/contacts.vcf">Download vCards</a><a class="btn sm" href="/app/scan">Scan</a></div></div>
<form class="row" style="margin-bottom:16px" method="get"><input class="inp" name="q" value="${esc(q)}" placeholder="Search name, company, email, notes" style="max-width:380px"><button class="btn ghost sm" type="submit">Search</button>${q ? '<a class="small" href="/app/contacts">Clear</a>' : ''}</form>
${rows.length ? contactTable(rows) : '<div class="card muted">No contacts yet. <a href="/app/scan">Scan your first badge</a>.</div>'}`,
  });
}

async function contactPage(env, user, url, id) {
  const k = await env.DB.prepare('SELECT * FROM contacts WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!k) return null;
  const ev = k.event_id ? await env.DB.prepare('SELECT name FROM events WHERE id = ?').bind(k.event_id).first() : null;
  const evn = ev?.name || k.event_name || '';
  const where = evn || 'the event';
  const subject = evn ? `Met at ${evn}` : 'Great meeting you';
  const bodyTxt = `Hi ${(k.name || '').split(' ')[0] || 'there'},\n\nWe met at ${where}. Let's keep in touch.\n\nI used QRNetworking.com to scan and manage my connections at ${where}. You can do it too: https://www.qrnetworking.com\n\nBest,\n${user.name || ''}${user.linkedin_url ? '\n' + user.linkedin_url : ''}`;
  const f = (name, label, val, type = 'text') => `<div class="field"><label class="l" for="${name}">${label}</label><input class="inp" id="${name}" name="${name}" type="${type}" value="${esc(val)}"></div>`;
  return appPage({
    title: k.name || 'Contact', user, active: 'people',
    body: `${url.searchParams.get('ok') === '1' ? okPop(true) : ''}${flash(url)}<div class="head row">${avatar(k.name)}<div><h1>${esc(k.name || 'Unnamed contact')}</h1><p class="sub">${esc([k.title, k.company].filter(Boolean).join(' · '))}</p></div></div>
<div class="row" style="margin-bottom:18px">
${k.linkedin_url ? `<a class="btn li" href="${esc(k.linkedin_url)}" target="_blank" rel="noopener">${LI_ICON} Connect on LinkedIn</a>` : `<a class="btn li" href="${esc(linkedInSearchUrl(k))}" target="_blank" rel="noopener">${LI_ICON} Find on LinkedIn</a>`}
${k.email ? `<a class="btn ghost" href="mailto:${esc(k.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyTxt)}">Send follow-up email</a>` : ''}
<a class="btn ghost" href="/app/contacts/${esc(k.id)}.vcf">Save to phone</a></div>
${lookupBox(env, k)}${introBox(env, user, k)}
<form class="card" method="post" action="/app/contacts/${esc(k.id)}" style="max-width:760px">
<div class="grid2">${f('name', 'Name', k.name)}${f('company', 'Company', k.company)}${f('title', 'Title', k.title)}${f('email', 'Email', k.email, 'email')}${f('phone', 'Phone', k.phone, 'tel')}${f('linkedin_url', 'LinkedIn profile URL', k.linkedin_url, 'url')}${f('website', 'Website', k.website, 'url')}${liveEvent(env) && [liveEvent(env), ''].includes(k.event_name || '') ? `<input type="hidden" name="event_name" value="${esc(k.event_name)}">` : f('event_name', 'Event where you met', k.event_name)}</div>
<div class="field"><label class="l" for="notes">Notes</label><textarea class="inp" id="notes" name="notes" placeholder="What did you talk about? Next step?">${esc(k.notes)}</textarea></div>
${k.raw && !k.source_token ? `<details class="small muted" style="margin-bottom:14px"><summary>Scanned QR text</summary><pre style="white-space:pre-wrap;word-break:break-all">${esc(k.raw)}</pre></details>` : ''}
<div class="spread"><button class="btn" type="submit">Save changes</button><button class="btn danger sm" type="submit" name="delete" value="1" onclick="return confirm('Delete this contact?')">Delete</button></div>
</form>`,
  });
}

async function updateContact(req, env, user, id) {
  const k = await env.DB.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!k) return null;
  const f = await form(req);
  if (f.delete === '1') {
    await env.DB.prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').bind(id, user.id).run();
    return go('/app/contacts', 'Contact deleted.');
  }
  const li = f.linkedin_url ? normLinkedIn(f.linkedin_url) : '';
  if (f.linkedin_url && !li) return go('/app/contacts/' + id, '', 'That LinkedIn URL does not look right (it should contain linkedin.com).');
  await env.DB.prepare('UPDATE contacts SET name=?, company=?, title=?, email=?, phone=?, linkedin_url=?, website=?, event_name=?, notes=?, updated_at=? WHERE id = ? AND user_id = ?')
    .bind(clip(f.name), clip(f.company), clip(f.title), clip(f.email), clip(f.phone, 60), li, f.website ? normUrl(f.website) : '', clip(f.event_name, 120), clip(f.notes, 5000), now(), id, user.id).run();
  return go('/app/contacts/' + id, 'Saved.');
}

const CONTACT_COLS = [['name', 'Name'], ['title', 'Title'], ['company', 'Company'], ['email', 'Email'], ['phone', 'Phone'], ['linkedin_url', 'LinkedIn'], ['website', 'Website'], ['event_name', 'Event'], ['notes', 'Notes'], ['created_at', 'Scanned at']];

async function exportContacts(env, user, kind) {
  const rows = (await env.DB.prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at').bind(user.id).all()).results;
  const day = new Date().toISOString().slice(0, 10);
  if (kind === 'csv') return new Response(csv(rows, CONTACT_COLS), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="qrnetworking-contacts-${day}.csv"` } });
  return new Response(rows.map(vcard).join(''), { headers: { 'content-type': 'text/vcard; charset=utf-8', 'content-disposition': `attachment; filename="qrnetworking-contacts-${day}.vcf"` } });
}

// ---------------- my card / profile ----------------
function profilePage(env, user, url, origin) {
  const f = (name, label, val, type = 'text', ph = '') => `<div class="field"><label class="l" for="${name}">${label}</label><input class="inp" id="${name}" name="${name}" type="${type}" value="${esc(val)}" placeholder="${esc(ph)}"></div>`;
  const liReady = env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET;
  return appPage({
    title: 'My card', user, active: 'card',
    body: `${flash(url)}<div class="head"><h1>My card</h1><p class="sub">This is what people see when they scan your QR code and are registered with LinkedIn.</p></div>
<div class="grid2" style="gap:16px;align-items:start">
<div class="stack">
<form class="card" method="post" action="/app/profile"><input type="hidden" name="what" value="card">
${f('name', 'Name', user.name)}${f('title', 'Title', user.title)}${f('company', 'Company', user.company)}${f('phone', 'Phone (only in the downloaded contact file)', user.phone, 'tel')}
${f('linkedin_url', 'LinkedIn profile URL', user.linkedin_url, 'url', 'https://www.linkedin.com/in/your-name')}
<button class="btn" type="submit">Save my card</button></form>
<div class="card stack"><h2>LinkedIn</h2>${user.li_sub
  ? `<div class="row">${avatar(user.name, user.li_picture)}<div class="small">Connected. You can sign in with LinkedIn.</div></div>`
  : liReady ? `<p class="muted small" style="margin:0">Connect LinkedIn to show your LinkedIn photo on your card.</p><a class="btn li" href="/auth/linkedin?next=/app/profile">${LI_ICON} Connect LinkedIn</a>`
  : '<p class="muted small" style="margin:0">LinkedIn sign-in is not configured yet.</p>'}</div>
</div>
<div class="card stack" style="text-align:center"><div class="qr" style="width:240px;margin:0 auto">${qrSvg(origin + '/c/' + user.card_token)}</div>
<div class="small muted">${esc(origin.replace(/^https?:\/\//, ''))}/c/${esc(user.card_token)}</div>
<div class="row" style="justify-content:center"><a class="btn ghost sm" href="/c/${esc(user.card_token)}" target="_blank">Preview</a><a class="btn ghost sm" href="/app/badge/${esc(user.card_token)}" target="_blank">Print my badge</a></div></div>
</div>`,
  });
}

async function updateProfile(req, env, user, url) {
  const f = await form(req);
  const li = f.linkedin_url ? normLinkedIn(f.linkedin_url) : '';
  if (f.linkedin_url && !li) return go('/app/profile', '', 'That LinkedIn URL does not look right (it should contain linkedin.com/in/…).');
  await env.DB.prepare('UPDATE users SET name = ?, title = ?, company = ?, phone = ?, linkedin_url = ? WHERE id = ?')
    .bind(clip(f.name), clip(f.title), clip(f.company), clip(f.phone, 60), li, user.id).run();
  return go('/app/profile', 'Card saved.');
}

// ---------------- event manager dashboard ----------------
async function managerDashboard(env, user, url) {
  const all = seesAll(user);
  const where = all ? '' : 'WHERE e.created_by = ?1';
  const bind = all ? [] : [user.id];
  const evs = (await env.DB.prepare(`SELECT e.*,
      (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id) AS n,
      (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.category = 'Attendee') AS n_att,
      (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.category = 'Exhibitor') AS n_exh,
      (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.category = 'Sponsor') AS n_spo,
      (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id AND a.category = 'Staff') AS n_sta,
      (SELECT COUNT(*) FROM contacts k JOIN attendees a ON a.card_token = k.source_token WHERE a.event_id = e.id) AS scans,
      (SELECT COUNT(DISTINCT k.user_id) FROM contacts k JOIN attendees a ON a.card_token = k.source_token WHERE a.event_id = e.id) AS scanners
    FROM events e ${where} ORDER BY e.starts_on DESC, e.created_at DESC`).bind(...bind).all()).results;
  const sum = k => evs.reduce((t, e) => t + (e[k] || 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = evs.filter(e => (e.ends_on || e.starts_on || '') >= today).length;
  const tile = (label, v) => `<div class="card stat"><span class="muted small">${label}</span><b>${v}</b></div>`;
  return appPage({
    title: 'Event manager', user, active: 'dash',
    body: `${flash(url)}${modeSwitch('manager')}<div class="head spread"><div><h1>Event manager dashboard</h1><p class="sub">${all ? 'All events on QRNetworking' : 'The events you run'}: participants, badges and how much they network.</p></div><a class="btn" href="/app/events">Create an event</a></div>
<div class="tiles">${tile('Events', evs.length)}${tile('Upcoming', upcoming)}${tile('Participants', sum('n'))}${tile('Badge scans', sum('scans'))}</div>
${evs.length ? `<div class="tablewrap"><table><thead><tr><th>Event</th><th>Dates</th><th>Participants</th><th>Attendee · Exhibitor · Sponsor · Staff</th><th>Scans</th><th></th></tr></thead><tbody>${evs.map(e => `<tr>
<td><a href="/app/events/${esc(e.id)}"><b>${esc(e.name)}</b></a><div class="small muted">${esc(e.host_company || e.host_domain || e.venue || '')}</div></td>
<td class="small">${esc([e.starts_on, e.ends_on].filter(Boolean).join(' → '))}</td>
<td class="mono">${e.n}</td><td class="mono small">${e.n_att} · ${e.n_exh} · ${e.n_spo} · ${e.n_sta}</td>
<td class="mono">${e.scans}<div class="small muted" style="font-family:inherit">${e.scanners} people</div></td>
<td style="white-space:nowrap"><a class="small" href="/app/events/${esc(e.id)}">Manage</a>${e.n ? ` · <a class="small" href="/app/events/${esc(e.id)}/badges" target="_blank">Badges</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`
  : '<div class="card"><h2>No events yet</h2><p class="muted small" style="margin:6px 0 14px">Create your event, upload your participants and print their QR badges.</p><a class="btn" href="/app/events">Create your event</a></div>'}`,
  });
}

// ---------------- events & badges (any signed-in user runs their own events; admins see all) ----------------
async function eventsPage(env, user, url) {
  const all = seesAll(user);
  const evs = (await env.DB.prepare(`SELECT e.*, (SELECT COUNT(*) FROM attendees a WHERE a.event_id = e.id) AS n FROM events e ${all ? '' : 'WHERE e.created_by = ?1 '}ORDER BY starts_on DESC, created_at DESC`).bind(...(all ? [] : [user.id])).all()).results;
  return appPage({
    title: 'Events', user, active: 'event',
    body: `${flash(url)}<div class="head"><h1>My events</h1><p class="sub">Create your event, upload your participants, print their QR badges. Any event: trade show, conference, meetup, gala.</p></div>
${evs.length ? `<div class="tablewrap" style="margin-bottom:20px"><table><thead><tr><th>Event</th><th>Host</th><th>Dates</th><th>Venue</th><th>Attendees</th></tr></thead><tbody>${evs.map(e => `<tr><td><a href="/app/events/${esc(e.id)}"><b>${esc(e.name)}</b></a></td><td class="small">${esc(e.host_company || e.host_domain)}</td><td class="small">${esc([e.starts_on, e.ends_on].filter(Boolean).join(' → '))}</td><td class="small">${esc(e.venue)}</td><td class="mono">${e.n}</td></tr>`).join('')}</tbody></table></div>` : ''}
<form class="card" method="post" action="/app/events" enctype="multipart/form-data" style="max-width:760px"><h2 style="margin-bottom:14px">New event</h2>
${eventFields({})}
<div class="navhead" style="color:var(--muted);padding:6px 0 10px">Promotional code</div>
<div class="field" style="max-width:320px"><label class="l" for="pc">Promotional code (optional)</label><input class="inp" id="pc" name="promo_code" autocomplete="off" style="text-transform:uppercase" placeholder="e.g. GERSHONFRIEND"></div>
<button class="btn" type="submit">Create event</button></form>`,
  });
}

function eventFields(e) {
  const v = k => esc(e[k] || '');
  return `<div class="field"><label class="l" for="name">Event name</label><input class="inp" id="name" name="name" required placeholder="Spring Summit 2027" value="${v('name')}"></div>
<div class="grid2"><div class="field"><label class="l" for="s">Starts</label><input class="inp" id="s" name="starts_on" type="date" value="${v('starts_on')}"></div><div class="field"><label class="l" for="en">Ends</label><input class="inp" id="en" name="ends_on" type="date" value="${v('ends_on')}"></div></div>
<div class="field"><label class="l" for="v">Venue / city</label><input class="inp" id="v" name="venue" placeholder="City or venue" value="${v('venue')}"></div>
<div class="navhead" style="color:var(--muted);padding:6px 0 10px">Badge design</div>
<div class="grid2"><div class="field"><label class="l">Badge format</label><div class="small" style="padding-top:4px">${esc(FORMATS[fmtOf(e)].label)}</div><input type="hidden" name="badge_format" value="${fmtOf(e)}"></div>
<div class="field"><label class="l" for="c">Badge colour</label><div class="row" style="flex-wrap:nowrap"><input class="inp" id="c" name="color" type="color" value="${v('color') || '#FE1B04'}" style="padding:4px;width:64px;flex:none">${['#FE1B04', '#0E1726', '#0A66C2', '#0B5D43', '#6D28D9', '#D97706'].map(c => `<button type="button" title="${c}" onclick="document.getElementById('c').value='${c}'" style="width:28px;height:28px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #CDD2DA;background:${c};cursor:pointer;flex:none"></button>`).join('')}</div>
<div style="margin-top:8px"><button type="button" class="btn ghost sm" onclick="qnSuggest(this)">Suggest colours from the company website</button><div class="row qnsw" style="margin-top:8px;gap:6px"></div></div></div></div>
<script>function qnSuggest(b){var f=b.form,w=f.querySelector('[name=host_website]').value.trim(),box=b.nextElementSibling;if(!w){box.innerHTML='<span class="small muted">Enter the company website above first.</span>';return;}box.innerHTML='<span class="small muted">Reading '+w.replace(/</g,'')+'…</span>';
fetch('/app/colors?url='+encodeURIComponent(w)).then(function(r){return r.json()}).then(function(d){if(!d.colors){box.innerHTML='<span class="small" style="color:#B42318">'+(d.error||'No colours found.')+'</span>';return;}
box.innerHTML='<span class="small muted">From the website, click to use:</span>'+d.colors.map(function(c){return '<button type="button" title="'+c+'" data-c="'+c+'" style="width:32px;height:32px;border-radius:8px;border:2px solid #fff;box-shadow:0 0 0 1px #CDD2DA;background:'+c+';cursor:pointer"></button>'}).join('');
box.querySelectorAll('button').forEach(function(x){x.onclick=function(){f.querySelector('[name=color]').value=x.dataset.c;}});f.querySelector('[name=color]').value=d.colors[0];}).catch(function(){box.innerHTML='<span class="small" style="color:#B42318">Could not read that website.</span>';});}</script>
<div class="field"><label class="l" for="lo">Logo (PNG, JPG, WebP or SVG, up to 300 KB)</label>${e.logo ? `<div class="row" style="margin-bottom:8px"><img src="${e.logo}" alt="Current logo" style="height:44px;max-width:180px;object-fit:contain;border:1px solid var(--line);border-radius:6px;padding:4px;background:#fff"><label class="small"><input type="checkbox" name="remove_logo" value="1"> Remove logo</label></div>` : ''}<input class="inp" id="lo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="padding:8px"></div>
<div class="navhead" style="color:var(--muted);padding:6px 0 10px">Company hosting the event</div>
<div class="grid2"><div class="field"><label class="l" for="hc">Company name</label><input class="inp" id="hc" name="host_company" placeholder="Northwind Inc." value="${v('host_company')}"></div><div class="field"><label class="l" for="hw">Website / domain name</label><input class="inp" id="hw" name="host_website" placeholder="northwind.com" value="${v('host_website')}"></div></div>
<div class="grid2"><div class="field"><label class="l" for="hf">Contact first name</label><input class="inp" id="hf" name="host_first_name" value="${v('host_first_name')}"></div><div class="field"><label class="l" for="hn">Contact last name</label><input class="inp" id="hn" name="host_last_name" value="${v('host_last_name')}"></div></div>
<div class="field"><label class="l" for="hl">Company LinkedIn page</label><input class="inp" id="hl" name="host_linkedin" placeholder="https://www.linkedin.com/company/northwind" value="${v('host_linkedin')}"></div>`;
}

// Validates and normalises the event form. Returns { error } or { values }.
function eventValues(f) {
  const name = clip(f.name, 120);
  if (!name) return { error: 'Give the event a name.' };
  const site = f.host_website ? normUrl(f.host_website) : '';
  if (f.host_website && !site) return { error: 'That website does not look right.' };
  const li = f.host_linkedin ? normUrl(f.host_linkedin) : '';
  if (f.host_linkedin && !/^https:\/\/([\w-]+\.)?linkedin\.com\//i.test(li)) return { error: 'The company LinkedIn page should be a linkedin.com link.' };
  const domain = site ? new URL(site).hostname.replace(/^www\./, '') : '';
  return { values: { name, starts_on: clip(f.starts_on, 10), ends_on: clip(f.ends_on, 10), venue: clip(f.venue, 120), color: /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '#FE1B04',
    badge_format: fmtOf(),
    host_company: clip(f.host_company, 120), host_first_name: clip(f.host_first_name, 60), host_last_name: clip(f.host_last_name, 60), host_website: site, host_domain: domain, host_linkedin: li } };
}

async function updateEvent(req, env, id) {
  const f = await form(req);
  const r = eventValues(f);
  if (r.error) return go('/app/events/' + id, '', r.error);
  const x = r.values;
  const lg = await readLogo(f.logo);
  if (lg.error) return go('/app/events/' + id, '', lg.error);
  if (lg.logo || f.remove_logo === '1') await env.DB.prepare('UPDATE events SET logo = ? WHERE id = ?').bind(lg.logo || '', id).run();
  await env.DB.prepare('UPDATE events SET badge_format = ? WHERE id = ?').bind(x.badge_format, id).run();
  await env.DB.prepare('UPDATE events SET name=?, starts_on=?, ends_on=?, venue=?, color=?, host_company=?, host_first_name=?, host_last_name=?, host_website=?, host_domain=?, host_linkedin=? WHERE id = ?')
    .bind(x.name, x.starts_on, x.ends_on, x.venue, x.color, x.host_company, x.host_first_name, x.host_last_name, x.host_website, x.host_domain, x.host_linkedin, id).run();
  return go('/app/events/' + id, 'Event details saved.');
}

async function createEvent(req, env, user) {
  const f = await form(req);
  const r = eventValues(f);
  if (r.error) return go('/app/events', '', r.error);
  const lg = await readLogo(f.logo);
  if (lg.error) return go('/app/events', '', lg.error);
  const code = clip(f.promo_code, 40).toUpperCase().replace(/\s+/g, '');
  const promo = code ? await env.DB.prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1').bind(code).first() : null;
  if (code && !promo) return go('/app/events', '', `The promotional code ${code} is not valid.`);
  const x = r.values, name = x.name;
  let slug = slugify(name);
  if (await env.DB.prepare('SELECT 1 FROM events WHERE slug = ?').bind(slug).first()) slug += '-' + randomId(4);
  const id = 'e' + randomId(10);
  await env.DB.prepare('INSERT INTO events (id, slug, name, starts_on, ends_on, venue, color, host_company, host_first_name, host_last_name, host_website, host_domain, host_linkedin, created_by, created_at, badge_format, logo, promo_code) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, slug, name, x.starts_on, x.ends_on, x.venue, x.color, x.host_company, x.host_first_name, x.host_last_name, x.host_website, x.host_domain, x.host_linkedin, user.id, now(), x.badge_format, lg.logo || '', promo ? promo.code : '').run();
  if (promo && promo.percent_off >= 100) await env.DB.prepare("UPDATE events SET plan = 'p1000' WHERE id = ?").bind(id).run();
  return go('/app/events/' + id, `Event created${promo ? ` with code ${promo.code} (${promo.percent_off >= 100 ? 'free' : promo.percent_off + '% off'})` : ''}. Upload your participants below.`);
}

const CATS = ['Attendee', 'Exhibitor', 'Sponsor', 'Staff'];
// Roles: member (own events), staff (participants + badges of every event), admin (everything, incl. users).
const ROLES = ['member', 'staff', 'admin'];
const ROLE_LABEL = { member: 'Member', staff: 'Staff', admin: 'Admin' };
const seesAll = u => u.role === 'admin' || u.role === 'staff';

async function eventPage(env, user, url, e) {
  const id = e.id;
  const rows = (await env.DB.prepare('SELECT * FROM attendees WHERE event_id = ? ORDER BY name COLLATE NOCASE').bind(id).all()).results;
  const f = (name, label, type = 'text', req = false) => `<div class="field"><label class="l" for="a_${name}">${label}</label><input class="inp" id="a_${name}" name="${name}" type="${type}"${req ? ' required' : ''}></div>`;
  return appPage({
    title: e.name, user, active: 'event',
    body: `${flash(url)}<div class="head spread"><div><div class="small"><a href="/app/events">Events</a></div><h1>${esc(e.name)}</h1><div class="row" style="gap:6px;margin-top:6px"><a class="pill" href="/app/events/${esc(id)}/plan">${tierOf(e).name} plan · ${rows.length} of ${tierOf(e).max.toLocaleString('en-US')} participants</a>${e.promo_code ? `<span class="pill green">Code ${esc(e.promo_code)}</span>` : ''}</div><p class="sub">${esc([[e.starts_on, e.ends_on].filter(Boolean).join(' → '), e.venue].filter(Boolean).join(' · '))}</p>
${e.host_company || e.host_domain || e.host_linkedin || e.host_first_name || e.host_last_name ? `<p class="sub">Hosted by <b>${esc(e.host_company || e.host_domain)}</b>${e.host_first_name || e.host_last_name ? ` · contact ${esc([e.host_first_name, e.host_last_name].filter(Boolean).join(' '))}` : ''}${e.host_website ? ` · <a href="${esc(e.host_website)}" target="_blank" rel="noopener">${esc(e.host_domain)}</a>` : ''}${e.host_linkedin ? ` · <a href="${esc(e.host_linkedin)}" target="_blank" rel="noopener">LinkedIn page</a>` : ''}</p>` : ''}</div>
<div class="row"><a class="btn ghost sm" href="/app/events/${esc(id)}/preview" target="_blank">Preview badge design</a>${rows.length ? `<a class="btn" href="/app/events/${esc(id)}/badges" target="_blank">Print all ${rows.length} badges</a><a class="btn ghost sm" href="/app/events/${esc(id)}/attendees.csv">Attendees CSV</a>` : ''}</div></div>
${rows.length ? `<div class="tablewrap" style="margin-bottom:20px"><table><thead><tr><th>Name</th><th>Company</th><th>Category</th><th>LinkedIn</th><th></th></tr></thead><tbody>${rows.map(a => `<tr>
<td><b>${esc(a.name)}</b><div class="small muted">${esc(a.title)}${a.email ? ' · ' + esc(a.email) : ''}</div></td><td>${esc(a.company)}</td><td><span class="pill">${esc(a.category)}</span></td>
<td>${a.linkedin_url ? `<a href="${esc(a.linkedin_url)}" target="_blank" rel="noopener">Profile</a>` : '<span class="muted small">—</span>'}</td>
<td style="white-space:nowrap"><a class="small" href="/app/badge/${esc(a.card_token)}" target="_blank">Badge</a> · <a class="small" href="/c/${esc(a.card_token)}" target="_blank">Card</a>
<form method="post" action="/app/events/${esc(id)}/attendees/${esc(a.id)}/delete" style="display:inline" onsubmit="return confirm('Remove ${esc(a.name).replace(/'/g, '')}?')"> · <button class="small" style="border:0;background:none;color:var(--red);cursor:pointer;padding:0">Remove</button></form></td></tr>`).join('')}</tbody></table></div>` : '<div class="notice" style="margin-bottom:20px">No participants yet. Upload your list or add them one by one.</div>'}
<div class="grid2" style="gap:16px;align-items:start">
<form class="card" method="post" action="/app/events/${esc(id)}/attendees"><h2 style="margin-bottom:14px">Add an attendee</h2>
<div class="grid2">${f('first_name', 'First name', 'text', true)}${f('last_name', 'Last name')}</div><div class="grid2">${f('title', 'Title')}${f('company', 'Company')}</div><div class="grid2">${f('email', 'Email', 'email')}${f('phone', 'Phone', 'tel')}</div>${f('linkedin_url', 'LinkedIn URL', 'url')}
<div class="field"><label class="l" for="a_cat">Category</label><select class="inp" id="a_cat" name="category">${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
<button class="btn" type="submit">Add attendee</button></form>
<form class="card" method="post" action="/app/events/${esc(id)}/import"><h2 style="margin-bottom:6px">Upload your participants</h2>
<p class="muted small" style="margin:0 0 12px">A CSV file (from Excel: File → Save as → CSV) or a copy-paste with a header row. Columns: Name (or First name + Last name), Title, Company, Email, Phone, LinkedIn, Category. Category is ${CATS.join(', ')} (anything else becomes Attendee). <a href="data:text/csv;charset=utf-8,${encodeURIComponent('Name,Title,Company,Email,Phone,LinkedIn,Category\nAlex Morgan,VP Partnerships,Northwind,alex@northwind.com,,linkedin.com/in/alexmorgan,Exhibitor\n')}" download="participants-template.csv">Download a template</a>.</p>
<input class="inp" type="file" id="csvfile" accept=".csv,.txt,.tsv,text/csv" style="padding:8px;margin-bottom:10px">
<script>document.getElementById('csvfile').onchange=function(){var f=this.files[0];if(!f)return;var r=new FileReader();r.onload=function(){document.getElementById('csvtext').value=r.result;};r.readAsText(f);};</script>
<textarea class="inp" id="csvtext" name="csv" style="min-height:200px" placeholder="Name,Title,Company,Email,LinkedIn,Category&#10;Alex Morgan,VP Partnerships,Northwind,alex@northwind.com,linkedin.com/in/alexmorgan,Exhibitor"></textarea>
<button class="btn" type="submit" style="margin-top:12px">Import participants</button></form>
</div>
<details class="card" style="margin-top:20px;max-width:760px"${url.searchParams.get('edit') ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">Edit event details, host company and badge design</summary><form method="post" action="/app/events/${esc(id)}" enctype="multipart/form-data" style="margin-top:16px">${eventFields(e)}<button class="btn" type="submit">Save event details</button></form></details>
${user.role === 'staff' && e.created_by !== user.id ? '' : `<form method="post" action="/app/events/${esc(id)}/delete" style="margin-top:28px" onsubmit="return confirm('Delete this event and all its attendees and badges? This cannot be undone.')"><button class="btn danger sm">Delete event</button></form>`}`,
  });
}

async function insertAttendee(env, eventId, a) {
  const id = 'a' + randomId(10);
  const cat = CATS.find(c => c.toLowerCase() === String(a.category || '').trim().toLowerCase()) || 'Attendee';
  const email = isEmail(a.email) ? a.email.toLowerCase() : '';
  const u = email ? await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first() : null;
  await env.DB.prepare('INSERT INTO attendees (id, event_id, card_token, name, title, company, email, phone, linkedin_url, category, user_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, eventId, randomId(10), clip(a.name, 120), clip(a.title), clip(a.company), email, clip(a.phone, 60), a.linkedin_url || '', cat, u?.id || null, now()).run();
  return id;
}

async function addAttendee(req, env, id) {
  const f = await form(req);
  if (!f.name) f.name = [f.first_name, f.last_name].map(x => clip(x, 60)).filter(Boolean).join(' ');
  if (!clip(f.name)) return go('/app/events/' + id, '', 'First name is required.');
  const li = f.linkedin_url ? normLinkedIn(f.linkedin_url) : '';
  if (f.linkedin_url && !li) return go('/app/events/' + id, '', 'That LinkedIn URL does not look right.');
  await insertAttendee(env, id, { ...f, linkedin_url: li });
  return go('/app/events/' + id, `Added ${clip(f.name)}.`);
}

async function importAttendees(req, env, id, user, ev) {
  const f = await form(req);
  const rows = parseCsv(String(f.csv || '').slice(0, 500000)).map(attendeeFromRow).filter(a => a.name);
  if (!rows.length) return go('/app/events/' + id, '', 'No rows with a name were found. Include a header row with a Name column.');
  if (rows.length > 2000) return go('/app/events/' + id, '', 'Please import at most 2,000 attendees at a time.');
  const gate = await participantGate(env, user, ev, rows.length);
  if (gate) return gate;
  for (const a of rows) await insertAttendee(env, id, a);
  return go('/app/events/' + id, `Imported ${rows.length} attendee${rows.length === 1 ? '' : 's'}.`);
}

async function eventBadges(env, e, origin) {
  const id = e.id;
  const rows = (await env.DB.prepare('SELECT * FROM attendees WHERE event_id = ? ORDER BY name COLLATE NOCASE').bind(id).all()).results;
  return html(badgesSheet(`Badges · ${e.name}`, rows.map(a => badgeHtml(a, e, origin)), e));
}

async function singleBadge(env, user, token, origin) {
  if (token === user.card_token) return html(badgesSheet('My badge', [badgeHtml({ ...user, category: user.role === 'admin' ? 'Organizer' : user.role === 'staff' ? 'Staff' : 'Attendee' }, null, origin)]));
  const a = await env.DB.prepare('SELECT * FROM attendees WHERE card_token = ?').bind(token).first();
  if (!a) return null;
  const e = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(a.event_id).first();
  if (!seesAll(user) && e?.created_by !== user.id) return forbidden();
  return html(badgesSheet(`Badge · ${a.name}`, [badgeHtml(a, e, origin)], e));
}

// ---------------- users (admin) ----------------
async function adminPage(env, user, url) {
  const users = (await env.DB.prepare('SELECT u.*, (SELECT COUNT(*) FROM contacts k WHERE k.user_id = u.id) AS n FROM users u ORDER BY u.created_at DESC').all()).results;
  return appPage({
    title: 'Users', user, active: 'admin',
    body: `${flash(url)}<div class="head"><h1>Users</h1><p class="sub">Create accounts for attendees, staff and other organizers.</p></div>
${await visitorStats(env)}
${await standings(env)}
${await introStats(env)}
<div class="tablewrap" style="margin-bottom:20px"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Contacts</th><th>Last sign-in</th><th></th></tr></thead><tbody>${users.map(u => `<tr>
<td><div class="row" style="flex-wrap:nowrap">${avatar(u.name, u.li_picture)}<div><b>${esc(u.name || '—')}</b><div class="small muted">${esc(u.email || (u.id === 'owner' ? 'built-in owner' : ''))}${u.li_sub ? ' · LinkedIn' : ''}</div></div></div></td>
<td><span class="pill${u.role === 'admin' ? ' red' : u.role === 'staff' ? ' green' : ''}">${ROLE_LABEL[u.role] || 'Member'}</span></td>
<td>${u.active ? '<span class="pill green">Active</span>' : '<span class="pill">Deactivated</span>'}${u.li_sub || u.id === 'owner' ? '' : ' <span class="pill">Invited</span>'}</td>
<td class="mono">${u.n}</td><td class="small muted">${esc((u.last_login || '').slice(0, 16).replace('T', ' '))}</td>
<td>${u.id === 'owner' || u.id === user.id ? '' : `<form method="post" action="/app/admin/users/${esc(u.id)}" class="row" style="gap:6px;flex-wrap:nowrap">
<select class="inp" name="action" style="height:34px;font-size:13px;width:auto"><option value="">Choose…</option>${['member', 'staff', 'admin'].filter(r => r !== (u.role || 'member')).map(r => `<option value="${r}">Make ${ROLE_LABEL[r].toLowerCase()}</option>`).join('')}<option value="${u.active ? 'deactivate' : 'activate'}">${u.active ? 'Deactivate' : 'Reactivate'}</option><option value="delete">Delete</option></select>
<button class="btn ghost sm" type="submit">Apply</button></form>`}</td></tr>`).join('')}</tbody></table></div>
<form class="card" method="post" action="/app/admin/users" style="max-width:640px"><h2 style="margin-bottom:14px">New user</h2>
<div class="grid2"><div class="field"><label class="l" for="n">Name</label><input class="inp" id="n" name="name" required></div><div class="field"><label class="l" for="em">Email</label><input class="inp" id="em" name="email" type="email" required></div></div>
<div class="grid2"><div class="field"><label class="l" for="ti">Title</label><input class="inp" id="ti" name="title"></div><div class="field"><label class="l" for="co">Company</label><input class="inp" id="co" name="company"></div></div>
<div class="field"><label class="l" for="ro">Role</label><select class="inp" id="ro" name="role"><option value="member">Member (scan, contacts, own card, own events)</option><option value="staff">Staff (also participants and badges of every event)</option><option value="admin">Admin (also delete events and manage users)</option></select></div>
<p class="muted small">They sign in with LinkedIn. Use the email of their LinkedIn account, so they get this role at first sign-in.${env.RESEND_API_KEY ? ' We email them the link.' : ''}</p>
<button class="btn" type="submit">Create user</button></form>
${await promoSection(env)}`,
  });
}

async function promoSection(env) {
  const codes = (await env.DB.prepare('SELECT p.*, (SELECT COUNT(*) FROM events e WHERE e.promo_code = p.code) AS uses FROM promo_codes p ORDER BY p.created_at').all()).results;
  return `<h2 style="margin:32px 0 12px">Promotional codes</h2>
<div class="tablewrap" style="margin-bottom:16px"><table><thead><tr><th>Code</th><th>What it gives</th><th>Events</th><th>Status</th><th></th></tr></thead><tbody>${codes.map(c => `<tr><td class="mono"><b>${esc(c.code)}</b></td><td>${c.percent_off >= 100 ? 'Free' : c.percent_off + '% off'}<div class="small muted">${esc(c.label)}</div></td><td class="mono">${c.uses}</td>
<td>${c.active ? '<span class="pill green">Active</span>' : '<span class="pill">Off</span>'}</td>
<td><form method="post" action="/app/admin/promo"><input type="hidden" name="code" value="${esc(c.code)}"><input type="hidden" name="action" value="${c.active ? 'off' : 'on'}"><button class="btn ghost sm">${c.active ? 'Turn off' : 'Turn on'}</button></form></td></tr>`).join('')}</tbody></table></div>
<form class="card row" method="post" action="/app/admin/promo" style="max-width:760px;align-items:flex-end"><input type="hidden" name="action" value="add">
<div class="field" style="margin:0;flex:1;min-width:160px"><label class="l" for="pcc">New code</label><input class="inp" id="pcc" name="code" required style="text-transform:uppercase"></div>
<div class="field" style="margin:0;width:120px"><label class="l" for="pcp">% off</label><input class="inp" id="pcp" name="percent_off" type="number" min="1" max="100" value="100"></div>
<div class="field" style="margin:0;flex:1;min-width:160px"><label class="l" for="pcl">Note</label><input class="inp" id="pcl" name="label" placeholder="Who it is for"></div>
<button class="btn" type="submit">Add code</button></form>`;
}

async function promoAction(req, env) {
  const f = await form(req);
  const code = clip(f.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) return go('/app/admin', '', 'Enter a code (letters and numbers).');
  if (f.action === 'add') {
    const pct = Math.max(1, Math.min(100, parseInt(f.percent_off, 10) || 100));
    await env.DB.prepare('INSERT INTO promo_codes (code, label, percent_off, active, created_at) VALUES (?,?,?,1,?) ON CONFLICT(code) DO UPDATE SET label = excluded.label, percent_off = excluded.percent_off, active = 1').bind(code, clip(f.label, 120), pct, now()).run();
    return go('/app/admin', `Code ${code} is active.`);
  }
  await env.DB.prepare('UPDATE promo_codes SET active = ? WHERE code = ?').bind(f.action === 'on' ? 1 : 0, code).run();
  return go('/app/admin', `Code ${code} turned ${f.action === 'on' ? 'on' : 'off'}.`);
}

async function createUser(req, env, origin) {
  const f = await form(req);
  const email = String(f.email || '').toLowerCase().trim();
  if (!isEmail(email)) return go('/app/admin', '', 'Enter a valid email.');
  if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) return go('/app/admin', '', 'A user with that email already exists.');
  const name = clip(f.name, 120);
  const u = await newUser(env, { email, name, role: ROLES.includes(f.role) ? f.role : 'member' });
  await env.DB.prepare('UPDATE users SET title = ?, company = ? WHERE id = ?').bind(clip(f.title), clip(f.company), u.id).run();
  await env.DB.prepare('UPDATE attendees SET user_id = ? WHERE email = ? AND user_id IS NULL').bind(u.id, email).run();
  const mailed = await sendEmail(env, email, 'Your QRNetworking account',
    `Hi ${name.split(' ')[0] || ''},\n\nAn account was created for you on QRNetworking.com.\n\nSign in: ${origin}/login\n\nUse "Sign in with LinkedIn" with the LinkedIn account that has this email: ${email}\n\nQRNetworking by Gershon.AI`);
  return go('/app/admin', `${name || email} can now sign in with LinkedIn (${email})${mailed ? '. Email sent.' : '. No email was sent, so tell them to go to ' + origin + '/login.'}`);
}

async function userAction(req, env, user, id) {
  if (id === 'owner' || id === user.id) return go('/app/admin', '', 'You cannot change this account here.');
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!u) return null;
  const f = await form(req);
  switch (f.action) {
    case 'admin': case 'member': case 'staff':
      await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(f.action, id).run();
      return go('/app/admin', `${u.name || u.email} is now ${f.action === 'admin' ? 'an admin' : f.action === 'staff' ? 'staff' : 'a member'}.`);
    case 'deactivate':
      await env.DB.prepare('UPDATE users SET active = 0, sv = sv + 1 WHERE id = ?').bind(id).run();
      return go('/app/admin', `${u.name || u.email} is deactivated and signed out.`);
    case 'activate':
      await env.DB.prepare('UPDATE users SET active = 1 WHERE id = ?').bind(id).run();
      return go('/app/admin', `${u.name || u.email} is active again.`);
    case 'delete':
      await env.DB.batch([
        env.DB.prepare('DELETE FROM contacts WHERE user_id = ?').bind(id),
        env.DB.prepare('UPDATE attendees SET user_id = NULL WHERE user_id = ?').bind(id),
        env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
      ]);
      return go('/app/admin', `${u.name || u.email} was deleted.`);
    default:
      return go('/app/admin', '', 'Choose an action first.');
  }
}

// ---------------- router ----------------
export async function appRoutes(req, env, url, user, origin) {
  const p = url.pathname, m = req.method;
  const admin = user.role === 'admin';
  let r;
  if (p === '/app' || p === '/app/') return html(await home(env, user, url, origin));
  if (p === '/app/colors') return json(await colorsFromWebsite(url.searchParams.get('url') || ''));
  if (p === '/app/plan') return html(planPage(env, user, url));
  if (p === '/app/plan/buy' && m === 'POST') return buy(req, env, user, origin);
  if (p === '/app/manage') return html(await managerDashboard(env, user, url));
  if (p === '/app/scan') return m === 'POST' ? handleScan(req, env, user, origin) : html(await scanPage(env, user, url, decodeURIComponent(cookies(req).qn_ev || '')));
  if (p === '/app/claim') return m === 'POST' ? claimScans(req, env, user, origin) : html(claimPage(user));
  if (p === '/app/contacts') return html(await contactsPage(env, user, url));
  if (p === '/app/contacts.csv') return exportContacts(env, user, 'csv');
  if (p === '/app/contacts.vcf') return exportContacts(env, user, 'vcf');
  let mm;
  if ((mm = p.match(/^\/app\/contacts\/(k[a-z0-9]+)\.vcf$/))) {
    const k = await env.DB.prepare('SELECT * FROM contacts WHERE id = ? AND user_id = ?').bind(mm[1], user.id).first();
    return k ? new Response(vcard(k), { headers: { 'content-type': 'text/vcard; charset=utf-8', 'content-disposition': `attachment; filename="${(k.name || 'contact').replace(/[^\w -]/g, '')}.vcf"` } }) : null;
  }
  if ((mm = p.match(/^\/app\/contacts\/(k[a-z0-9]+)$/))) return m === 'POST' ? updateContact(req, env, user, mm[1]) : ((r = await contactPage(env, user, url, mm[1])) ? html(r) : null);
  if ((mm = p.match(/^\/app\/contacts\/(k[a-z0-9]+)\/lookup$/))) return lookupAction(req, env, user, mm[1]);
  if ((mm = p.match(/^\/app\/contacts\/(k[a-z0-9]+)\/intro$/)) && m === 'POST') return introAction(req, env, user, mm[1]);
  if (p === '/app/profile') return m === 'POST' ? updateProfile(req, env, user, url) : html(profilePage(env, user, url, origin));
  if ((mm = p.match(/^\/app\/badge\/([a-z0-9]+)$/))) return singleBadge(env, user, mm[1], origin);

  if (p === '/app/events') return m === 'POST' ? createEvent(req, env, user) : html(await eventsPage(env, user, url));
  if ((mm = p.match(/^\/app\/events\/(e[a-z0-9]+)(\/.*)?$/))) {
    const id = mm[1], sub = mm[2] || '';
    const ev = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first();
    if (!ev) return null;
    if (!seesAll(user) && ev.created_by !== user.id) return forbidden();
    const owns = admin || ev.created_by === user.id;
    if (!sub) return m === 'POST' ? updateEvent(req, env, id) : html(await eventPage(env, user, url, ev));
    if (sub === '/badges') return eventBadges(env, ev, origin);
    if (sub === '/preview') return html(badgesSheet(`Badge preview · ${ev.name}`, ['Attendee', 'Exhibitor', 'Sponsor', 'Staff'].map((c, i) => badgeHtml({ name: ['Alexandra Morgan', 'Sam Lee', 'Jordan Rivera-Smith', 'Kim Park'][i], title: ['VP Partnerships', 'Founder & CEO', 'Head of Marketing', 'Event Staff'][i], company: ['Northwind Traders', 'Globex', 'Initech Solutions', ev.host_company || 'QRNetworking'][i], category: c, card_token: 'demo' }, ev, origin)), ev));
    if (sub === '/attendees' && m === 'POST') return (await participantGate(env, user, ev, 1)) || addAttendee(req, env, id);
    if (sub === '/import' && m === 'POST') return importAttendees(req, env, id, user, ev);
    if (sub === '/plan') return m === 'POST' ? buyEventPlan(req, env, user, ev, origin) : html(await eventPlanPage(env, user, url, ev));
    if (sub === '/attendees.csv') {
      const rows = (await env.DB.prepare('SELECT * FROM attendees WHERE event_id = ? ORDER BY name COLLATE NOCASE').bind(id).all()).results.map(a => ({ ...a, card: origin + '/c/' + a.card_token }));
      return new Response(csv(rows, [['name', 'Name'], ['title', 'Title'], ['company', 'Company'], ['email', 'Email'], ['phone', 'Phone'], ['linkedin_url', 'LinkedIn'], ['category', 'Category'], ['card', 'Badge link']]), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="attendees.csv"' } });
    }
    if ((r = sub.match(/^\/attendees\/(a[a-z0-9]+)\/delete$/)) && m === 'POST') {
      await env.DB.prepare('DELETE FROM attendees WHERE id = ? AND event_id = ?').bind(r[1], id).run();
      return go('/app/events/' + id, 'Attendee removed.');
    }
    if (sub === '/delete' && m === 'POST') {
      if (!owns) return forbidden();
      await env.DB.batch([env.DB.prepare('DELETE FROM attendees WHERE event_id = ?').bind(id), env.DB.prepare('DELETE FROM events WHERE id = ?').bind(id)]);
      return go('/app/events', 'Event deleted.');
    }
    return null;
  }
  if (!admin) return p.startsWith('/app/admin') ? forbidden() : null;
  if (p === '/app/admin') return html(await adminPage(env, user, url));
  if (p === '/app/admin/promo' && m === 'POST') return promoAction(req, env);
  if (p === '/app/admin/users' && m === 'POST') return createUser(req, env, origin);
  if ((mm = p.match(/^\/app\/admin\/users\/(u[a-z0-9]+)$/)) && m === 'POST') return userAction(req, env, user, mm[1]);
  return null;
}

export { json };
