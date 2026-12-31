// LinkedIn registration, run against the real schema (node:sqlite) with LinkedIn's two endpoints faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { startLinkedIn, linkedInCallback, newUser } from '../src/auth.js';

function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync('migrations/' + f, 'utf8'));
  const DB = { prepare(sql) { let a = []; const s = db.prepare(sql); return { bind(...x) { a = x; return this; }, first: async () => s.get(...a) ?? null, all: async () => ({ results: s.all(...a) }), run: async () => s.run(...a) }; } };
  return { DB, APP_PASSWORD: 'x', OPEN_SIGNUP: '1', LINKEDIN_CLIENT_ID: 'id', LINKEDIN_CLIENT_SECRET: 'sec', PUBLIC_ORIGIN: 'https://www.qrnetworking.com', ...extra };
}
async function signIn(env, profile, next = '/app/claim') {
  const u = new URL('https://www.qrnetworking.com/auth/linkedin?next=' + encodeURIComponent(next));
  const go = await startLinkedIn(new Request(u), env, u);
  const li = new URL(go.headers.get('location'));
  assert.equal(li.searchParams.get('redirect_uri'), 'https://www.qrnetworking.com/callback');
  const cb = new URL('https://www.qrnetworking.com/callback?code=c&state=' + encodeURIComponent(li.searchParams.get('state')));
  const fake = async url => url.includes('accessToken') ? Response.json({ access_token: 't' }) : Response.json(profile);
  return linkedInCallback(new Request(cb, { headers: { cookie: go.headers.get('set-cookie').split(';')[0] } }), env, cb, fake);
}
const users = async env => (await env.DB.prepare('SELECT * FROM users').all()).results;

test('new visitor registers with LinkedIn and lands on their scans', async () => {
  const env = makeEnv(), ada = { sub: 's1', name: 'Ada L', email: 'Ada@x.test', email_verified: true };
  const r = await signIn(env, ada);
  assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/app/claim');
  assert.ok(r.headers.getSetCookie().some(c => c.startsWith('qn_s=')));
  await signIn(env, ada); // second visit: same account
  const all = await users(env);
  assert.equal(all.length, 1); assert.equal(all[0].email, 'ada@x.test'); assert.equal(all[0].role, 'member');
});
test('invited user keeps the role the admin gave', async () => {
  const env = makeEnv();
  await newUser(env, { email: 'sam@x.test', name: 'Sam', role: 'staff' });
  await signIn(env, { sub: 's2', name: 'Sam S', email: 'sam@x.test', email_verified: 'true' });
  const all = await users(env);
  assert.equal(all.length, 1); assert.equal(all[0].li_sub, 's2'); assert.equal(all[0].role, 'staff');
});
test('unverified LinkedIn email never opens an existing account', async () => {
  const env = makeEnv();
  await newUser(env, { email: 'boss@x.test', name: 'Boss', role: 'admin' });
  await signIn(env, { sub: 's3', name: 'Eve', email: 'boss@x.test', email_verified: 'false' });
  const all = await users(env);
  assert.equal(all.length, 2); assert.equal(all.find(u => u.role === 'admin').li_sub, null);
});
test('never redirects to another site after sign-in', async () => {
  for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test']) {
    const r = await signIn(makeEnv(), { sub: 's4', name: 'N' }, bad);
    assert.equal(r.headers.get('location'), '/app');
  }
});
const start = async (env, cookie = '', next = '/app/claim') => { const u = new URL('https://www.qrnetworking.com/auth/linkedin?next=' + encodeURIComponent(next)); const r = await startLinkedIn(new Request(u, { headers: { cookie } }), env, u); return { cookie: r.headers.get('set-cookie').split(';')[0], state: new URL(r.headers.get('location')).searchParams.get('state') }; };
const back = (env, q, cookie, f) => { const u = new URL('https://www.qrnetworking.com/callback?' + q); return linkedInCallback(new Request(u, { headers: { cookie } }), env, u, f); };
test('tapping Register twice: the first LinkedIn page still works', async () => {
  const env = makeEnv(), a = await start(env), b = await start(env, a.cookie);
  assert.equal(a.state, b.state);
  const r = await back(env, 'code=c&state=' + a.state, b.cookie, async u => u.includes('accessToken') ? Response.json({ access_token: 't' }) : Response.json({ sub: 's9', name: 'N' }));
  assert.equal(r.headers.get('location'), '/app/claim');
  assert.notEqual((await start(env, a.cookie, '/app')).state, a.state);
});
test('an unfinished sign-in keeps the way back and notes the reason', async () => {
  const env = makeEnv(), id = 'abcdefgh12345678', s = await start(env), ck = s.cookie + '; qn_v=' + id;
  await env.DB.prepare("INSERT INTO visitors (id,created_at,last_seen) VALUES (?,'t','t')").bind(id).run();
  const note = async () => (await env.DB.prepare('SELECT login_note FROM visitors').first()).login_note;
  let r = await back(env, 'error=user_cancelled_login&state=' + s.state, ck); assert.match(r.headers.get('location'), /cancelled.*&next=%2Fapp%2Fclaim$/); assert.equal(await note(), 'Cancelled on LinkedIn');
  await back(env, 'error=unauthorized_scope_error&state=' + s.state, ck); assert.equal(await note(), 'LinkedIn error: unauthorized_scope_error');
  await back(env, 'code=c&state=' + s.state, 'qn_v=' + id); assert.equal(await note(), 'Came back too late or in another browser');
  r = await back(env, 'code=c&state=' + s.state, ck, async () => { throw new Error('down'); }); assert.match(r.headers.get('location'), /^\/login\?e=/); assert.match(await note(), /refused the sign-in \(502/);
  r = await back(env, 'code=c&state=wrong.sig', ck); assert.match(r.headers.get('location'), /expired/);
  assert.equal((await users(env)).length, 0);
});
