// Small shared helpers: HTML escaping, responses, ids, crypto, cookies, forms.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const now = () => new Date().toISOString();

const ALPHA = 'abcdefghijkmnpqrstuvwxyz23456789';
export function randomId(len = 12) {
  const b = crypto.getRandomValues(new Uint8Array(len));
  let s = '';
  for (const x of b) s += ALPHA[x % ALPHA.length];
  return s;
}

export function html(body, status = 200, headers = {}) {
  return new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', ...headers } });
}
export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', ...headers } });
}
export function redirect(to, headers = {}, status = 303) {
  return new Response(null, { status, headers: { location: to, ...headers } });
}

export async function form(req) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) return await req.json().catch(() => ({}));
  const fd = await req.formData();
  const o = {};
  for (const [k, v] of fd.entries()) o[k] = typeof v === 'string' ? v.trim() : v;
  return o;
}

export function cookies(req) {
  const out = {};
  for (const p of (req.headers.get('cookie') || '').split(/;\s*/)) {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
  }
  return out;
}
export function setCookie(name, value, { maxAge, path = '/', secure = true } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=Lax`;
  if (secure) c += '; Secure';
  if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
  return c;
}

export const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}

export function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const PBKDF2_IT = 100000; // Workers' maximum
export async function hashPassword(pw, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_IT }, k, 256);
  return { salt, hash: hex(bits) };
}
export async function checkPassword(pw, salt, hash) {
  if (!salt || !hash) return false;
  const h = await hashPassword(pw, salt);
  return safeEqual(h.hash, hash);
}

export function tempPassword() {
  return randomId(4) + '-' + randomId(4) + '-' + randomId(4);
}

export function normUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.toString() : ''; } catch { return ''; }
}
export function normLinkedIn(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (/^[\w-]{3,100}$/.test(u)) u = 'https://www.linkedin.com/in/' + u; // bare handle
  const x = normUrl(u);
  return /(^https?:\/\/)([\w-]+\.)?linkedin\.com\//i.test(x) ? x : '';
}
export const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''));

export function slugify(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'event';
}
