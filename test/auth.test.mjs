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
