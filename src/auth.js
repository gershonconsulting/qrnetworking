// Sign-in: email + password (admin-created users), built-in owner (APP_PASSWORD), and Sign in with LinkedIn (OpenID Connect).
import { esc, html, redirect, form, cookies, setCookie, hmac, safeEqual, checkPassword, hashPassword, randomId, now, isEmail } from './lib.js';
import { publicPage } from './ui.js';
import { notifyNewUser } from './mail.js';

const SESSION = 'qn_s';
const DAYS = 30;

export const secretOf = env => env.SESSION_SECRET || env.APP_PASSWORD || '';
export const origin = (env, url) => env.PUBLIC_ORIGIN || url.origin;
// LinkedIn returns to the host the sign-in started on (www.qrnetworking.com, or the workers.dev fallback address).
const liBase = (env, url) => url.hostname.endsWith('.workers.dev') ? url.origin : origin(env, url);
const secureFor = url => url.protocol === 'https:';

export async function sessionUser(req, env) {
  const raw = cookies(req)[SESSION];
  const secret = secretOf(env);
  if (!raw || !secret) return null;
  const [body, sig] = raw.split('.');
  if (!body || !sig || !safeEqual(sig, await hmac(secret, body))) return null;
  const [id, sv, exp] = body.split('-');
  if (!id || Number(exp) < Date.now() / 1000) return null;
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!u || !u.active || String(u.sv) !== sv) return null;
  return u;
}

export async function sessionCookie(env, u, url) {
  const exp = Math.floor(Date.now() / 1000) + DAYS * 86400;
  const body = `${u.id}-${u.sv}-${exp}`;
  return setCookie(SESSION, `${body}.${await hmac(secretOf(env), body)}`, { maxAge: DAYS * 86400, secure: secureFor(url) });
}

export function signOut(url) {
  return redirect('/', { 'set-cookie': setCookie(SESSION, '', { maxAge: 0, secure: secureFor(url) }) });
}

export async function newUser(env, { email = null, name = '', role = 'member', password = null, mustChange = 0, li = null, id = null }) {
  const u = {
    id: id || 'u' + randomId(10), email: email ? email.toLowerCase() : null, name, role,
    pw_salt: null, pw_hash: null, sv: 1, must_change: mustChange, active: 1,
    li_sub: li?.sub || null, li_picture: li?.picture || null,
    card_token: randomId(10), created_at: now(),
  };
  if (password) { const h = await hashPassword(password); u.pw_salt = h.salt; u.pw_hash = h.hash; }
  await env.DB.prepare(`INSERT INTO users (id,email,name,role,pw_salt,pw_hash,sv,must_change,active,li_sub,li_picture,card_token,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(u.id, u.email, u.name, u.role, u.pw_salt, u.pw_hash, u.sv, u.must_change, u.active, u.li_sub, u.li_picture, u.card_token, u.created_at).run();
  return u;
}

function loginPage(env, url, msg = '') {
  const next = url.searchParams.get('next') || '';
  const li = env.LINKEDIN_CLIENT_ID && env.LINKEDIN_CLIENT_SECRET;
  const err = msg || url.searchParams.get('e') || '';
  return html(publicPage({
    title: 'Sign in · QRNetworking',
    body: `<div class="wrap" style="max-width:440px;margin-top:40px"><div class="card stack">
<div><h1>Sign in</h1><p class="sub">Scan badges, share your card and keep every contact from the event.</p></div>
${err ? `<div class="err">${esc(err)}</div>` : ''}
${li ? `<a class="btn li block" href="/auth/linkedin${next ? '?next=' + encodeURIComponent(next) : ''}">${LI_ICON} Sign in with LinkedIn</a><div class="muted small" style="text-align:center">or with your email</div>` : ''}
<form method="post" action="/login">
<input type="hidden" name="next" value="${esc(next)}">
<div class="field"><label class="l" for="email">Email</label><input class="inp" id="email" name="email" type="email" autocomplete="username"></div>
<div class="field"><label class="l" for="pw">Password</label><input class="inp" id="pw" name="password" type="password" autocomplete="current-password" required></div>
<button class="btn block" type="submit">Sign in</button></form>
<p class="muted small" style="margin:0">${env.OPEN_SIGNUP === '1' && li ? 'New here? Sign in with LinkedIn to create your account.' : 'No account yet? Your event organizer creates it for you.'}</p></div></div>`,
  }), err ? 401 : 200);
}

export const LI_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>';

const safeNext = n => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : '/app');

export async function handleLogin(req, env, url) {
  if (req.method === 'GET') return loginPage(env, url);
  const f = await form(req);
  const email = String(f.email || '').toLowerCase().trim();
  const pw = String(f.password || '');
  let u = null;
  if (!email) {
    // Built-in owner: empty email + APP_PASSWORD (like the other Gershon.AI apps).
    if (env.APP_PASSWORD && safeEqual(pw, env.APP_PASSWORD)) {
      u = await env.DB.prepare("SELECT * FROM users WHERE id = 'owner'").first();
      if (!u) u = await newUser(env, { id: 'owner', name: 'Owner', role: 'admin' });
    }
  } else if (isEmail(email)) {
    const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (row && row.active && await checkPassword(pw, row.pw_salt, row.pw_hash)) u = row;
  }
  if (!u) return loginPage(env, url, 'Wrong email or password.');
  await env.DB.prepare('UPDATE users SET last_login = ? WHERE id = ?').bind(now(), u.id).run();
  const to = u.must_change ? '/app/profile?m=' + encodeURIComponent('Please choose your own password.') : safeNext(f.next);
  return redirect(to, { 'set-cookie': await sessionCookie(env, u, url) });
}

// ---------- LinkedIn (OpenID Connect: openid profile email) ----------
const LI_AUTH = 'https://www.linkedin.com/oauth/v2/authorization';
const LI_TOKEN = 'https://www.linkedin.com/oauth/v2/accessToken';
const LI_USERINFO = 'https://api.linkedin.com/v2/userinfo';
const STATE = 'qn_li';

export async function startLinkedIn(req, env, url) {
  if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) return redirect('/login?e=' + encodeURIComponent('LinkedIn sign-in is not configured yet.'));
  const nonce = randomId(16);
  const next = safeNext(url.searchParams.get('next'));
  const body = `${nonce}|${next}`;
  const state = `${nonce}.${(await hmac(secretOf(env), body)).slice(0, 32)}`;
  const q = new URLSearchParams({
    response_type: 'code', client_id: env.LINKEDIN_CLIENT_ID,
    redirect_uri: liBase(env, url) + '/callback', state, scope: 'openid profile email',
  });
  return redirect(`${LI_AUTH}?${q}`, { 'set-cookie': setCookie(STATE, body, { maxAge: 600, secure: secureFor(url) }) }, 302);
}

export async function linkedInCallback(req, env, url, fetchFn = fetch) {
  const fail = m => redirect('/login?e=' + encodeURIComponent(m), { 'set-cookie': setCookie(STATE, '', { maxAge: 0, secure: secureFor(url) }) });
  if (url.searchParams.get('error')) return fail('LinkedIn sign-in was cancelled.');
  const code = url.searchParams.get('code'), state = url.searchParams.get('state') || '';
  const saved = cookies(req)[STATE] || '';
  const [nonce, sig] = state.split('.');
  const [sNonce, next] = saved.split('|');
  if (!code || !nonce || nonce !== sNonce || !sig || !safeEqual(sig, (await hmac(secretOf(env), saved)).slice(0, 32))) return fail('LinkedIn sign-in expired. Please try again.');

  const tr = await fetchFn(LI_TOKEN, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: liBase(env, url) + '/callback', client_id: env.LINKEDIN_CLIENT_ID, client_secret: env.LINKEDIN_CLIENT_SECRET }),
  });
  const tok = await tr.json().catch(() => ({}));
  if (!tr.ok || !tok.access_token) return fail('LinkedIn did not accept the sign-in. Please try again.');
  const ir = await fetchFn(LI_USERINFO, { headers: { authorization: `Bearer ${tok.access_token}` } });
  const li = await ir.json().catch(() => ({}));
  if (!ir.ok || !li.sub) return fail('Could not read your LinkedIn profile.');

  const email = li.email && li.email_verified !== false ? String(li.email).toLowerCase() : null;
  const name = li.name || [li.given_name, li.family_name].filter(Boolean).join(' ');
  const current = await sessionUser(req, env);
  let u = await env.DB.prepare('SELECT * FROM users WHERE li_sub = ?').bind(li.sub).first();

  if (current) {
    // Linking LinkedIn to the signed-in account.
    if (u && u.id !== current.id) return redirect('/app/profile?e=' + encodeURIComponent('That LinkedIn account is already linked to another user.'));
    await env.DB.prepare("UPDATE users SET li_sub = ?, li_picture = ?, name = CASE WHEN name = '' OR name = 'Owner' THEN ? ELSE name END WHERE id = ?").bind(li.sub, li.picture || null, name, current.id).run();
    return redirect('/app/profile?m=' + encodeURIComponent('LinkedIn connected.'), { 'set-cookie': setCookie(STATE, '', { maxAge: 0, secure: secureFor(url) }) });
  }
  if (!u && email) {
    u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (u) await env.DB.prepare('UPDATE users SET li_sub = ?, li_picture = ? WHERE id = ?').bind(li.sub, li.picture || null, u.id).run();
  }
  if (!u && env.OPEN_SIGNUP === '1') { u = await newUser(env, { email, name, li }); await notifyNewUser(env, u, origin(env, url)); }
  if (!u) return fail(`No QRNetworking account for ${email || 'this LinkedIn profile'} yet. Ask your event organizer to add you.`);
  if (!u.active) return fail('This account is deactivated.');
  if (li.picture && li.picture !== u.li_picture) await env.DB.prepare('UPDATE users SET li_picture = ? WHERE id = ?').bind(li.picture, u.id).run();
  await env.DB.prepare('UPDATE users SET last_login = ? WHERE id = ?').bind(now(), u.id).run();
  const h = new Headers({ location: safeNext(next) });
  h.append('set-cookie', await sessionCookie(env, u, url));
  h.append('set-cookie', setCookie(STATE, '', { maxAge: 0, secure: secureFor(url) }));
  return new Response(null, { status: 303, headers: h });
}
