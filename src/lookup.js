// Email + LinkedIn lookup after a scan (Olivier 2026-12-30). A CES badge holds only last name, first name and a company
// that may be cut off (https://l4e.us/AKL/<id>/LAST/FIRST/COMPANY). Same rules as EnricherPro v5.3 (_worker.js):
//   - an address is never invented: only what a service returns or a verifier confirms is shown
//   - a catch-all domain confirms nothing
//   - only a sure match fills in the contact (and so lets the introduction email go); anything less is a suggestion to confirm
//   - in doubt about the person, the scanner chooses from photos (Olivier 2026-12-30). A person recognises them, never software
// Each service is used only when its secret is set:
//   APOLLO_API_KEY                             person by name + company: email, LinkedIn, title
//   SERPER_API_KEY                             Google results: the LinkedIn profile, photos
//   SNOVIO_CLIENT_ID + SNOVIO_CLIENT_SECRET    company -> domain, name + domain -> email
//   MILLIONVERIFIER_API_KEY                    confirms that a mailbox exists
import { esc, now, isEmail, normLinkedIn, form, redirect, json } from './lib.js';

const BUDGET = 40;        // outside calls per run (Workers free plan allows 50, the introductions share the cron run)
const PER_CONTACT = 25;   // the most one contact can use
const MAX_TRIES = 3;
const minutesAgo = n => new Date(Date.now() - n * 60000).toISOString();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Apollo does not allow our use on its self-serve plans (its reply of 2026-12-31): LOOKUP_APOLLO = "off" keeps it out even while its key is saved.
const apolloOn = env => !!env.APOLLO_API_KEY && env.LOOKUP_APOLLO !== 'off';
export const lookupOn = env => env.LOOKUP !== 'off' && !!(apolloOn(env) || env.SERPER_API_KEY || (env.SNOVIO_CLIENT_ID && env.SNOVIO_CLIENT_SECRET));
export const lookupOnScan = (env, p) => (lookupOn(env) && p.name && p.company && (!p.email || !p.linkedin_url) ? 'pending' : null);
// Our own printed test badges (https://l4e.us/AKL/TEST01/..., the first pair of 2026-12-30, and B5G/555555 Girard). Never introduced automatically.
export const isTestBadge = raw => /^https?:\/\/l4e\.us\/([^/]+\/TEST\d+|AKL\/(19645\/ATTIA|19646\/GIRARD)|B5G\/555555\/GIRARD)\//i.test(raw || '');

// ---------------- names ----------------
export const fold = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').normalize('NFKD').replace(/[^a-z0-9]/g, '');
const foldGerman = s => fold(String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'));
const variants = s => [...new Set([fold(s), foldGerman(s)])].filter(Boolean);
const LEGAL = /[\s,.]+(inc|llc|ltd|limited|gmbh|ag|sa|sas|sarl|bv|nv|plc|corp|corporation|co|srl|spa|oy|ab|kk|pty)\.?$/i;
export const slug = c => fold(String(c || '').trim().replace(LEGAL, ''));
// CES cuts long companies ("GERSHON-CONSULT" is 15 characters). From that length on, the name may be incomplete.
export const maybeCut = c => String(c || '').trim().length >= 14;

export function firstLast(k) {
  const words = String(k.name || '').trim().split(/\s+/);
  const seg = String(k.raw || '').match(/^https?:\/\/[^/]+\/(?:[^/?#]+\/)+([^/?#]+)\/([^/?#]+)\/[^/?#]+\/?$/i);
  if (seg) {
    const w = s => { try { return decodeURIComponent(s).replace(/[-_+]+/g, ' ').trim(); } catch { return ''; } };
    const [last, first] = [w(seg[1]), w(seg[2])];
    if (first && last && fold(first + last) === fold(k.name)) { // keeps "Ana Maria / De Souza" apart as on the badge
      const n = first.split(/\s+/).length;
      return { first: words.slice(0, n).join(' '), last: words.slice(n).join(' ') };
    }
  }
  return { first: words[0] || '', last: words.slice(1).join(' ') };
}

// Same company? The badge name may be cut off.
export function sameCompany(badge, other) {
  const a = slug(badge), b = slug(other), full = fold(badge);
  return !!a && !!b && (a === b || (maybeCut(badge) && fold(other).startsWith(full)));
}

// true only when the address carries both the full first and last name of this person.
export function fullNameEmail(email, first, last) {
  const local = String(email).split('@')[0].toLowerCase(), joined = fold(local), tokens = local.split(/[._\-+0-9]+/).filter(Boolean);
  return variants(first).some(f => variants(last).some(l => joined === f + l || joined === l + f || (tokens.includes(f) && tokens.includes(l))));
}

// ---------------- services ----------------
// Counts outside calls; every service error is thrown and noted by the caller.
function client(fetchFn, budget) {
  return async (url, o = {}, ms = 10000) => {
    if (budget.left <= 0) throw new Error('budget');
    budget.left--;
    const r = await fetchFn(url, { ...o, signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw new Error(new URL(url).hostname + ' ' + r.status);
    return r;
  };
}

async function apollo(env, call, p) {
  // p.url = the profile the scanner chose: that exact person, whatever the company is called.
  const q = new URLSearchParams({ ...(p.url ? { linkedin_url: p.url } : { first_name: p.first, last_name: p.last, organization_name: p.company }), reveal_personal_emails: 'false' });
  const d = (await (await call('https://api.apollo.io/api/v1/people/match?' + q, { method: 'POST', headers: { 'x-api-key': env.APOLLO_API_KEY, accept: 'application/json', 'content-type': 'application/json' } })).json()).person;
  if (!d || ['none', 'low'].includes(d.match_confidence)) return null;
  if (p.url ? profileId(d.linkedin_url) !== profileId(p.url) : fold(d.first_name) !== fold(p.first) || fold(d.last_name) !== fold(p.last)) return null;
  const org = d.organization?.name || '', sure = !!p.url || (d.match_confidence === 'high' && sameCompany(p.company, org));
  return { email: isEmail(d.email) && d.email_status === 'verified' ? d.email.toLowerCase() : '', linkedin_url: normLinkedIn(d.linkedin_url).replace(/^http:/i, 'https:'), title: d.title || '', company: org, domain: d.organization?.primary_domain || '', photo: d.photo_url || '', sure };
}

// Google results through Serper. Only the title and text of the result are read, never the LinkedIn page itself.
export const profileId = u => { try { return decodeURIComponent(String(u || '').match(/linkedin\.com\/in\/([^/?#]+)/i)?.[1] || '').toLowerCase(); } catch { return ''; } };
const named = (text, p) => { const t = fold(text); return variants(p.first).some(x => t.includes(x)) && variants(p.last).some(x => t.includes(x)); };
const says = (text, p) => slug(p.company).length >= 4 && fold(text).includes(slug(p.company));
export function pickProfile(results, p) {
  const seen = new Map();
  for (const r of results || []) {
    const m = String(r.link || '').match(/^https?:\/\/(?:[\w-]+\.)?linkedin\.com\/in\/([^/?#]+)/i);
    if (!m) continue;
    const [who, ...rest] = String(r.title || '').replace(/\s*[-–|]\s*LinkedIn.*$/i, '').split(/\s[-–|]\s/);
    if (!named(who, p)) continue;
    const id = profileId(r.link), at = says(`${r.title} ${r.snippet || ''}`, p), was = seen.get(id);
    if (!was || (at && !was.at)) seen.set(id, { url: 'https://www.linkedin.com/in/' + m[1], name: who.trim().slice(0, 80), about: (rest.join(' · ') || String(r.snippet || '')).trim().slice(0, 120), at });
  }
  const all = [...seen.values()].sort((a, b) => b.at - a.at), here = all.filter(x => x.at);
  if (!all.length) return null;
  // Same name twice at the same company: a person must choose.
  return { url: all[0].url, sure: here.length === 1, several: here.length > 1, people: all.slice(0, 5) };
}

// Photos from Google Images. A photo is put next to a profile only when it comes from that profile (or a post of it);
// a photo from another site is its own choice, with its source, and only when the page names the person and the company.
export function addPhotos(people, images, p) {
  const out = people.map(x => ({ ...x }));
  let web = 0;
  for (const i of images || []) {
    const photo = /^https:\/\/[\w.-]+\.(gstatic|google)\.com\//.test(i.thumbnailUrl || '') ? i.thumbnailUrl : '';
    if (!photo) continue;
    let link;
    try { link = new URL(i.link); } catch { continue; }
    if (/(^|\.)linkedin\.com$/i.test(link.hostname)) {
      const id = profileId(i.link); // a photo in a post can show anyone, so posts are not used
      if (!id || !named(i.title, p)) continue;
      const x = out.find(o => profileId(o.url) === id);
      if (x) x.photo ||= photo;
      else if (out.length < 6) out.push({ url: 'https://www.linkedin.com/in/' + id, name: `${p.first} ${p.last}`, about: '', at: says(i.title, p), photo });
    } else if (web < 3 && out.length < 6 && /^https?:$/.test(link.protocol) && named(i.title, p) && says(`${i.title} ${i.source || ''} ${link.hostname}`, p)) {
      web++;
      out.push({ url: '', page: link.href.slice(0, 500), name: `${p.first} ${p.last}`, about: String(i.title).slice(0, 120), at: true, photo });
    }
  }
  return out;
}
async function google(env, call, q, kind = 'search') {
  return (await (await call('https://google.serper.dev/' + kind, { method: 'POST', headers: { 'x-api-key': env.SERPER_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ q, num: 10 }) })).json())[kind === 'images' ? 'images' : 'organic'] || [];
}

let snovToken = { v: '', until: 0, id: '' };
async function snov(env, call, path, body, wait) {
  if (snovToken.id !== env.SNOVIO_CLIENT_ID || snovToken.until < Date.now()) {
    const t = await (await call('https://api.snov.io/v1/oauth/access_token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant_type: 'client_credentials', client_id: env.SNOVIO_CLIENT_ID, client_secret: env.SNOVIO_CLIENT_SECRET }) })).json();
    if (!t.access_token) throw new Error('api.snov.io sign-in');
    snovToken = { v: t.access_token, until: Date.now() + 50 * 60000, id: env.SNOVIO_CLIENT_ID };
  }
  const auth = { authorization: 'Bearer ' + snovToken.v };
  const s = await (await call(`https://api.snov.io/v2/${path}/start`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const hash = s.data?.task_hash;
  if (!hash) throw new Error('api.snov.io start');
  for (let i = 0; i < 5; i++) {
    await wait(1500 + i * 700);
    const r = await (await call(`https://api.snov.io/v2/${path}/result?task_hash=${encodeURIComponent(hash)}`, { headers: auth })).json();
    if (r.status === 'completed') return Array.isArray(r.data) ? r.data : [];
  }
  throw new Error('api.snov.io slow');
}

async function siteSays(call, domain, co) {
  try {
    const h = (await (await call(`https://${domain}/`, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; QRNetworking/1.0)' } }, 6000)).text()).slice(0, 60000);
    const t = (h.match(/<title[^>]*>([\s\S]{0,300}?)<\/title>/i)?.[1] || '') + ' ' + (h.match(/og:site_name["'][^>]*content=["']([^"']{0,120})/i)?.[1] || '');
    return co.length >= 4 && fold(t).includes(co);
  } catch { return false; }
}

// Is this domain really the company on the badge? A cut-off name that merely equals the domain proves nothing
// ("Grace Signature" of "Grace Signature Interior" is also another company's full name).
export function domainFits(company, domain) {
  const base = fold(String(domain).split('.')[0]), full = fold(company), co = slug(company);
  if (maybeCut(company)) return full.length >= 8 && base.length > full.length && base.startsWith(full) ? 'yes' : 'no';
  return base === co || base === full ? (base.length >= 6 ? 'yes' : 'maybe') : 'maybe';
}

const DIRECTORY = /(^|\.)(linkedin|facebook|instagram|x|twitter|youtube|wikipedia|crunchbase|bloomberg|zoominfo|rocketreach|apollo|glassdoor|indeed|yelp|dnb|pitchbook|amazon|github)\.(com|org|io)$/;
async function companyDomain(env, call, p, wait, note) {
  const co = slug(p.company);
  let domain = '', byTitle = '';
  if (env.SNOVIO_CLIENT_ID && env.SNOVIO_CLIENT_SECRET) {
    try { domain = String((await snov(env, call, 'company-domain-by-name', { names: [p.company] }, wait))[0]?.result?.domain || '').toLowerCase(); } catch (e) { note(e); }
  }
  if (!domain && env.SERPER_API_KEY) {
    try {
      for (const r of await google(env, call, `${p.company} official website`)) {
        const u = new URL(r.link), host = u.hostname.replace(/^www\./, ''), base = fold(host.split('.')[0]);
        if (base === co || (maybeCut(p.company) && base.startsWith(fold(p.company)))) { domain = host; break; }
        // A home page that carries the company's name, whatever the address is (All3Media America = all3a.com). Never sure by itself.
        if (!byTitle && u.pathname === '/' && co.length >= 6 && fold(r.title).includes(maybeCut(p.company) ? fold(p.company) : co) && !DIRECTORY.test(host)) byTitle = host;
      }
      domain ||= byTitle;
    } catch (e) { note(e); }
  }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || /^(gmail|yahoo|hotmail|outlook|aol|icloud|linkedin|facebook)\./.test(domain)) return null;
  const fits = domainFits(p.company, domain);
  return { domain, named: domain === byTitle, sure: fits === 'yes' || (fits === 'maybe' && await siteSays(call, domain, co)) };
}

async function mailboxExists(env, call, email) { // 'ok' | 'catch_all' | 'invalid' | 'unknown' ...
  const d = await (await call('https://api.millionverifier.com/api/v3/?' + new URLSearchParams({ api: env.MILLIONVERIFIER_API_KEY, email, timeout: '15' }), {}, 20000)).json();
  if (d.error) throw new Error('api.millionverifier.com ' + String(d.error).slice(0, 60));
  return String(d.result || '').toLowerCase();
}

// true only when the verifier says so; without an answer the address stands.
async function gone(env, call, email) {
  if (!env.MILLIONVERIFIER_API_KEY) return false;
  try { return ['invalid', 'disposable'].includes(await mailboxExists(env, call, email)); } catch (e) { console.error('lookup', e.message); return false; }
}

// ---------------- one person ----------------
// Returns { email, email_ok, linkedin_url, li_ok, title, company, domain, errors }. *_ok = sure enough to fill in without asking.
export async function lookupPerson(env, p, { fetchFn = fetch, budget = { left: BUDGET }, wait = sleep } = {}) {
  const call = client(fetchFn, budget), out = { email: '', email_ok: false, linkedin_url: '', li_ok: false, title: '', company: '', domain: '', people: [], errors: [] };
  const note = e => { console.error('lookup', e.message); out.errors.push(e.message); };
  let several = false, weak = '', byName = null;

  if (apolloOn(env)) {
    try {
      const a = byName = await apollo(env, call, p);
      if (a) {
        Object.assign(out, { linkedin_url: a.linkedin_url, li_ok: a.sure && !!a.linkedin_url, domain: a.sure ? a.domain : '' });
        if (a.sure) Object.assign(out, { title: a.title, company: a.company });
        if (!a.sure && a.linkedin_url) out.people.push({ url: a.linkedin_url, name: `${p.first} ${p.last}`, about: [a.title, a.company].filter(Boolean).join(' · ').slice(0, 120), at: false, photo: /^https:\/\//.test(a.photo) ? a.photo : '' });
        if (a.email && a.sure) Object.assign(out, { email: a.email, email_ok: true }); else weak = a.email;
      }
    } catch (e) { note(e); }
  }
  if (!out.li_ok && env.SERPER_API_KEY) {
    try {
      const li = pickProfile(await google(env, call, `site:linkedin.com/in "${p.first} ${p.last}" ${p.company}`), p);
      if (li) { several = li.several; out.people = [...li.people, ...out.people.filter(a => !li.people.some(x => profileId(x.url) === profileId(a.url)))].map(x => (x.photo ? x : { ...x, photo: out.people.find(a => profileId(a.url) === profileId(x.url))?.photo || '' })); if (li.sure || !out.linkedin_url) Object.assign(out, { linkedin_url: li.url, li_ok: li.sure }); }
      if (!out.li_ok) out.people = addPhotos(out.people, await google(env, call, `${p.first} ${p.last} ${p.company} linkedin`, 'images'), p);
    } catch (e) { note(e); }
  }
  if (out.li_ok) out.people = [];
  // Google settled which profile it is: Apollo's address counts only when it belongs to exactly that profile.
  if (out.li_ok && !out.email && apolloOn(env) && !byName?.sure) {
    try {
      const a = byName && profileId(byName.linkedin_url) === profileId(out.linkedin_url) ? byName : await apollo(env, call, { ...p, url: out.linkedin_url });
      if (a) {
        out.title = a.title;
        if (sameCompany(p.company, a.company)) Object.assign(out, { company: a.company, domain: a.domain });
        if (a.email) Object.assign(out, { email: a.email, email_ok: true, email_valid: true });
      }
      weak = ''; // an address of another profile is not this person's
    } catch (e) { note(e); }
  }
  // Apollo's "verified" can be out of date. An address that no longer exists is dropped, and the other formats are tried.
  if (out.email && await gone(env, call, out.email)) { out.domain ||= out.email.split('@')[1]; Object.assign(out, { email: '', email_ok: false, email_valid: false }); }
  if (!out.email) {
    const c = out.domain ? { domain: out.domain, sure: true } : await companyDomain(env, call, p, wait, note);
    if (c) {
      out.domain = c.domain;
      let hit = '', valid = false;
      if (env.SNOVIO_CLIENT_ID && env.SNOVIO_CLIENT_SECRET) {
        try {
          const list = (await snov(env, call, 'emails-by-domain-by-name', { rows: [{ first_name: p.first, last_name: p.last, domain: c.domain }] }, wait)).flatMap(x => x.result || []).filter(x => isEmail(x.email) && !x.is_webmail);
          const best = list.find(x => x.smtp_status === 'valid') || list[0];
          if (best) { hit = best.email.toLowerCase(); valid = best.smtp_status === 'valid'; }
        } catch (e) { note(e); }
      }
      if (!valid && env.MILLIONVERIFIER_API_KEY) {
        try {
          const f = fold(p.first), l = fold(p.last), at = '@' + c.domain;
          // The usual formats, each kept only when the mailbox is confirmed. "first@" is never tried: it can be anyone.
          // "jsmith@" may belong to a namesake, so it stays a suggestion (fullNameEmail below).
          const tries = [...new Set([hit, ...((c.sure || c.named) && f && l ? [f + '.' + l + at, f[0] + l + at, f + l + at, f + '_' + l + at] : [])])].filter(Boolean);
          const first = tries.length ? await mailboxExists(env, call, tries[0]) : '';
          // A server that accepts every address confirms nothing: no more formats, no more credits.
          const says = first === 'ok' || first === 'catch_all' ? [first] : [first, ...await Promise.all(tries.slice(1).map(m => mailboxExists(env, call, m)))];
          const i = says.indexOf('ok');
          if (i >= 0) { hit = tries[i]; valid = true; } else if (['invalid', 'disposable'].includes(first)) hit = '';
        } catch (e) { note(e); }
      }
      if (hit) {
        const good = valid && (c.sure || c.named) && fullNameEmail(hit, p.first, p.last);
        Object.assign(out, { email: hit, email_ok: good && !several, email_good: good, email_valid: valid });
      }
    }
    if (!out.email && weak) Object.assign(out, { email: weak, email_valid: true });
  }
  return out;
}

// ---------------- after a scan (right away, then the cron for what is left) ----------------
const keyOf = p => [fold(p.first), fold(p.last), fold(p.company)].join('|');

export async function runLookups(env, { userId = '', fetchFn = fetch, wait = sleep } = {}) {
  if (!lookupOn(env)) return 0;
  const db = env.DB, budget = { left: BUDGET }, t = now();
  if (!userId) {
    await db.prepare("UPDATE contacts SET lookup = 'pending' WHERE lookup = 'working' AND lookup_at < ?").bind(minutesAgo(10)).run(); // a run that was cut off
    if (new Date().getUTCMinutes() === 0) {
      await db.prepare('DELETE FROM lookup_cache WHERE created_at < ?').bind(minutesAgo(30 * 1440)).run();
      await db.prepare("UPDATE contacts SET lookup = 'none', lookup_data = '' WHERE lookup = 'suggest' AND lookup_at < ?").bind(minutesAgo(30 * 1440)).run(); // no photos kept for longer
      await db.prepare('DELETE FROM lookup_log WHERE created_at < ?').bind(minutesAgo(2 * 1440)).run();
    }
  }
  const rows = (await db.prepare(`SELECT * FROM contacts WHERE lookup = 'pending' AND lookup_at <= ?1 ${userId ? 'AND user_id = ?2' : ''} ORDER BY created_at LIMIT 3`).bind(t, ...(userId ? [userId] : [])).all()).results;
  let done = 0;
  for (const k of rows) {
    if (budget.left < PER_CONTACT) break;
    if (!await db.prepare("UPDATE contacts SET lookup = 'working', lookup_at = ? WHERE id = ? AND lookup = 'pending' RETURNING id").bind(now(), k.id).first()) continue;
    const end = (state, at = now(), data = k.lookup_data) => db.prepare("UPDATE contacts SET lookup = ?, lookup_at = ?, lookup_data = ?, lookup_tries = lookup_tries + 1 WHERE id = ? AND lookup = 'working'").bind(state, at, data, k.id).run();
    try {
      const p = { ...firstLast(k), company: k.company };
      if (!fold(p.first) || !fold(p.last) || !fold(p.company)) { await end('none'); continue; }
      const key = keyOf(p);
      const picked = parse(k.lookup_data).picked ? parse(k.lookup_data) : null; // the scanner chose the person: only the email is missing
      let r = picked ? null : JSON.parse((await db.prepare('SELECT data FROM lookup_cache WHERE key = ? AND created_at > ?').bind(key, minutesAgo(30 * 1440)).first())?.data || 'null');
      if (!r) {
        const n = await db.prepare('SELECT COUNT(*) AS every, COALESCE(SUM(user_id = ?), 0) AS mine FROM lookup_log WHERE created_at > ?').bind(k.user_id, minutesAgo(1440)).first();
        // Daily limits: anyone can register, so nobody may use up the credits.
        if (n.mine >= (+env.LOOKUP_USER_DAY || 150) || n.every >= (+env.LOOKUP_DAY || 600)) { await end('pending', new Date(Date.now() + 3600000).toISOString()); continue; }
        await db.prepare('INSERT INTO lookup_log (user_id, created_at) VALUES (?, ?)').bind(k.user_id, now()).run();
        r = picked ? await emailOfPicked(env, p, picked, { fetchFn, budget }) : await lookupPerson(env, p, { fetchFn, budget, wait });
        const failed = r.errors.length; delete r.errors;
        if (failed && !(r.email_ok && r.li_ok) && k.lookup_tries + 1 < MAX_TRIES) { await end('pending', new Date(Date.now() + 5 * 60000).toISOString()); continue; }
        if (!failed && !picked) await db.prepare('INSERT OR REPLACE INTO lookup_cache (key, data, created_at) VALUES (?, ?, ?)').bind(key, JSON.stringify(r), now()).run();
      }
      // People who asked us to stop are not looked up for others.
      if (r.email && await db.prepare('SELECT 1 FROM intro_optouts WHERE email = ?').bind(r.email).first()) Object.assign(r, { email: '', email_ok: false });
      const ask = (r.email && !r.email_ok && !k.email) || (!r.li_ok && !k.linkedin_url && (r.linkedin_url || r.people?.length));
      const sure = { email: r.email_ok ? r.email : '', linkedin_url: r.li_ok ? r.linkedin_url : '', title: r.title, company: r.company };
      await fill(db, k, sure);
      await end(ask ? 'suggest' : (sure.email && !k.email) || (sure.linkedin_url && !k.linkedin_url) ? 'found' : 'none', now(), JSON.stringify(r));
      done++;
    } catch (e) {
      console.error('lookup', k.id, e.message);
      await end(k.lookup_tries + 1 >= MAX_TRIES ? 'none' : 'pending', new Date(Date.now() + 5 * 60000).toISOString());
    }
  }
  return done;
}

const parse = s => { try { return JSON.parse(s || '{}') || {}; } catch { return {}; } };

async function emailOfPicked(env, p, r, { fetchFn, budget }) {
  const out = { ...r, errors: [] };
  if (!apolloOn(env)) return out; // chosen before Apollo was switched off
  try {
    const call = client(fetchFn, budget), a = await apollo(env, call, { ...p, url: r.linkedin_url });
    if (a?.email && await gone(env, call, a.email)) a.email = '';
    if (a) Object.assign(out, { title: a.title, ...(a.email ? { email: a.email, email_ok: true, email_valid: true } : {}) });
  } catch (e) { console.error('lookup', e.message); out.errors.push(e.message); }
  return out;
}

// Never overwrites what the scanner typed; a cut-off company is completed. updated_at gives them 2 minutes before the introduction goes.
async function fill(db, k, r) {
  if (!r.email && !r.linkedin_url && !r.title && !r.company) return;
  await db.prepare(`UPDATE contacts SET email = CASE WHEN email = '' THEN ?1 ELSE email END, linkedin_url = CASE WHEN linkedin_url = '' THEN ?2 ELSE linkedin_url END,
    title = CASE WHEN title = '' THEN ?3 ELSE title END, company = CASE WHEN company = ?4 AND ?5 != '' THEN ?5 ELSE company END, updated_at = ?6 WHERE id = ?7`)
    .bind(r.email || '', r.linkedin_url || '', String(r.title || '').slice(0, 200), k.company, String(r.company || '').slice(0, 200), now(), k.id).run();
}

// ---------------- in the app ----------------
// While the search runs the page checks for the result. If the scanner is already typing, the empty fields are filled in place,
// so saving the form does not wipe what was found.
const WAIT_JS = id => `<script>(function(){var n=0,f=document.querySelector('form.card'),t=false;if(f)f.addEventListener('input',function(){t=true});function again(ms){if(++n<40)setTimeout(go,ms)}function go(){fetch('/app/contacts/${id}/lookup').then(function(r){return r.json()}).then(function(d){if(d.busy)return again(3000);if(!t)return location.replace('/app/contacts/${id}');['email','linkedin_url','title'].forEach(function(x){var i=f.elements[x];if(i&&!i.value)i.value=d[x]||''});document.getElementById('lkmsg').textContent='Search finished. Save your changes to see the result.'}).catch(function(){again(5000)})}setTimeout(go,3000)})()</script>`;

// Who did you just meet? One tap on a person; the source page opens separately.
function picker(k, people) {
  const src = x => { try { return new URL(x.url || x.page).hostname.replace(/^www\./, ''); } catch { return ''; } };
  return `<div class="card" style="max-width:760px;margin-bottom:18px"><b>Which ${esc(k.name)} did you meet?</b><div class="small muted" id="lkmsg" style="margin:4px 0 14px">We are not sure${k.company ? `. The badge says ${esc(k.company)}` : ''}. Tap the right person.</div>
<form method="post" action="/app/contacts/${esc(k.id)}/lookup"><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px">${people.map((x, i) => `<div style="border:1px solid var(--line);border-radius:12px;overflow:hidden;text-align:center;display:flex;flex-direction:column">
<button type="submit" name="do" value="pick${i}" style="flex:1;border:0;background:#fff;font:inherit;color:inherit;cursor:pointer;padding:14px 10px 8px"><span style="display:block;position:relative;width:96px;height:96px;margin:0 auto 10px;border-radius:50%;overflow:hidden;background:var(--line2)"><span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:600;color:var(--muted)">${esc(String(x.name).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase())}</span>${x.photo ? `<img src="${esc(x.photo)}" alt="Photo of ${esc(x.name)}" referrerpolicy="no-referrer" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : ''}</span>
<b style="display:block;font-size:14px;overflow-wrap:anywhere">${esc(x.name)}</b><span class="small muted" style="display:block;margin-top:3px;overflow-wrap:anywhere">${esc(x.about)}</span></button>
<a class="small" href="${esc(x.url || x.page)}" target="_blank" rel="noopener noreferrer" style="padding:0 8px 12px">${esc(src(x))}</a></div>`).join('')}</div>
<button class="btn ghost block" style="margin-top:14px" name="do" value="none" type="submit">None of these</button></form></div>`;
}

export function lookupBox(env, k) {
  if (!lookupOn(env) && !['found', 'suggest'].includes(k.lookup)) return '';
  const btn = (v, label, cls = 'btn sm') => `<button class="${cls}" name="do" value="${v}" type="submit">${label}</button>`;
  const box = (txt, act = '', extra = '') => `<div class="card spread" style="max-width:760px;margin-bottom:18px"><div style="min-width:0"><b>Email and LinkedIn search</b><div class="small muted" id="lkmsg" style="margin-top:4px;overflow-wrap:anywhere">${txt}</div></div>${act ? `<form method="post" action="/app/contacts/${esc(k.id)}/lookup" class="row">${act}</form>` : ''}</div>${extra}`;
  const r = parse(k.lookup_data);
  if (k.lookup === 'pending' || k.lookup === 'working') return box(r.picked ? 'Looking for the email address…' : 'Looking for the email address and LinkedIn profile…', '', WAIT_JS(esc(k.id)));
  if (k.lookup === 'suggest' && r.people?.length && !k.linkedin_url) return picker(k, r.people);
  if (k.lookup === 'suggest') {
    const s = [];
    if (r.linkedin_url && !k.linkedin_url) s.push(`<a href="${esc(r.linkedin_url)}" target="_blank" rel="noopener">${esc(r.linkedin_url.replace(/^https:\/\/(www\.)?/, ''))}</a>`);
    if (r.email && !k.email) s.push(`<b>${esc(r.email)}</b>${r.email_valid ? '' : ' (we could not confirm that this mailbox exists)'}`);
    if (s.length) return box(`Is this ${esc(k.name || 'the right person')}? We are not sure.<br>${s.join('<br>')}`, btn('use', 'Yes, use it') + btn('no', 'No', 'btn ghost sm'));
  }
  if (k.lookup === 'found') {
    const s = [r.email_ok && k.email === r.email && 'email address', r.li_ok && k.linkedin_url === r.linkedin_url && 'LinkedIn profile'].filter(Boolean);
    if (s.length) return box(`We found the ${s.join(' and ')}. Please check below.`, btn('no', 'Not the right person', 'btn ghost sm'));
  }
  if (k.email && k.linkedin_url) return '';
  if (!k.name || !k.company) return lookupOn(env) ? box('Fill in the name and company below, and we can search for the email and LinkedIn profile.') : '';
  return lookupOn(env) ? box(k.lookup === 'none' ? 'Nothing reliable was found. Correct the name or company below and search again, or add the details yourself.' : 'We can search for the email address and LinkedIn profile.', btn('find', k.lookup ? 'Search again' : 'Search')) : '';
}

export async function lookupAction(req, env, user, id) {
  const k = await env.DB.prepare('SELECT * FROM contacts WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!k) return null;
  if (req.method !== 'POST') return json({ busy: lookupOn(env) && ['pending', 'working'].includes(k.lookup), email: k.email, linkedin_url: k.linkedin_url, title: k.title });
  const v = (await form(req)).do, back = redirect('/app/contacts/' + id), set = s => env.DB.prepare("UPDATE contacts SET lookup = ?, lookup_tries = 0, lookup_at = '' WHERE id = ?").bind(s, id).run();
  const r = parse(k.lookup_data), save = (state, data) => env.DB.prepare("UPDATE contacts SET lookup = ?, lookup_tries = 0, lookup_at = ?, lookup_data = ? WHERE id = ? AND lookup = 'suggest'").bind(state, state === 'pending' ? '' : now(), JSON.stringify(data), id).run();
  const n = String(v || '').match(/^pick(\d)$/), who = n && k.lookup === 'suggest' && r.people?.[+n[1]];
  if (who) {
    // Only the chosen person's details are used; the other people and all photos are dropped.
    const x = { ...r, people: [], picked: !!who.url, linkedin_url: who.url, li_ok: !!who.url, title: '', company: '', email_ok: !!(r.email && r.email_good) };
    await fill(env.DB, k, { linkedin_url: who.url, email: x.email_ok ? r.email : '' });
    if (!who.url) await env.DB.prepare("UPDATE contacts SET notes = trim(notes || char(10) || ?) WHERE id = ?").bind('Seen on: ' + who.page, id).run();
    const mail = k.email || x.email_ok;
    await save(who.url && apolloOn(env) && !mail ? 'pending' : !mail && r.email ? 'suggest' : 'found', x);
  } else if (v === 'none' && k.lookup === 'suggest') {
    const x = { ...r, people: [], linkedin_url: '', li_ok: false };
    await save(r.email && !k.email ? 'suggest' : 'none', x);
  } else if (v === 'find' && lookupOn(env) && k.name && k.company && !['pending', 'working'].includes(k.lookup)) {
    // Contacts from before this search existed: an address found now must not send the introduction by itself.
    if (k.lookup === null) await env.DB.prepare("UPDATE contacts SET intro = NULL WHERE id = ? AND intro = 'pending'").bind(id).run();
    await env.DB.prepare("UPDATE contacts SET lookup_data = '' WHERE id = ?").bind(id).run();
    await set('pending');
  }
  else if (v === 'use' && k.lookup === 'suggest') {
    await fill(env.DB, k, { email: r.email, linkedin_url: r.linkedin_url });
    await env.DB.prepare("UPDATE contacts SET lookup = 'found', lookup_data = ? WHERE id = ?").bind(JSON.stringify({ ...r, email_ok: !!r.email, li_ok: !!r.linkedin_url }), id).run();
  } else if (v === 'no' && ['suggest', 'found'].includes(k.lookup)) {
    // Take back only what the lookup filled in.
    await env.DB.prepare("UPDATE contacts SET lookup = 'off', email = CASE WHEN email = ?1 THEN '' ELSE email END, linkedin_url = CASE WHEN linkedin_url = ?2 THEN '' ELSE linkedin_url END, title = CASE WHEN title = ?3 THEN '' ELSE title END, updated_at = ?4 WHERE id = ?5").bind(r.email || '', r.linkedin_url || '', r.title || '', now(), id).run();
  }
  return back;
}
