import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { deviceOf, placeOf, sourceOf, hit, markVisitor, runVisitorAlerts, visitorStats } from '../src/visitors.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const URL_ = new URL('https://www.qrnetworking.com/hit');
function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0013_visitors.sql', import.meta.url), 'utf8'));
  const prepare = sql => { const st = (a = []) => ({ bind: (...x) => st(x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) }); return st(); };
  const mails = [], env = { DB: { prepare }, RESEND_API_KEY: 'k', NOTIFY_EMAIL: 'o@x.test' };
  globalThis.fetch = async (u, o) => { mails.push(JSON.parse(o.body)); return { ok: env.mailOk !== false }; };
  const post = async (body, cookie = '', user = null, ua = IPHONE) => {
    const req = new Request(URL_, { method: 'POST', headers: { 'user-agent': ua, 'accept-language': 'fr-FR,fr;q=0.9', cookie, 'cf-connecting-ip': '203.0.113.9' }, body: JSON.stringify(body) });
    Object.defineProperty(req, 'cf', { value: { city: 'Las Vegas', region: 'Nevada', country: 'US', timezone: 'America/Los_Angeles' } });
    const r = await hit(req, env, URL_, user); return (r.headers.get('set-cookie') || '').split(';')[0];
  };
  return { db, env, mails, post, rows: () => db.prepare('SELECT * FROM visitors').all() };
}

test('device, place and source are readable', () => {
  assert.equal(deviceOf(IPHONE), 'iPhone, Safari');
  assert.equal(deviceOf('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130.0 Mobile Safari/537.36'), 'Android phone, Chrome');
  assert.equal(deviceOf('Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) Chrome/143.0 Mobile Safari/537.36 GSA/16.1'), 'Android phone, Google app');
  assert.equal(placeOf({ city: 'Singapore', region: 'Singapore', country: 'SG' }), 'Singapore, Singapore');
  assert.equal(placeOf(undefined), '');
  const h = 'www.qrnetworking.com';
  assert.equal(sourceOf({ invited: true, host: h }), 'Introduction email');
  assert.equal(sourceOf({ utm: 'ces<b>', host: h }), 'Campaign: cesb');
  assert.equal(sourceOf({ ref: 'https://www.linkedin.com/feed', host: h }), 'LinkedIn');
  assert.equal(sourceOf({ ref: 'https://www.qrnetworking.com/', path: '/scan', host: h }), 'Typed the address or opened a link');
});

test('one alert at the first scan, none for opening the page, nothing private stored', async () => {
  const { env, mails, post, rows } = setup();
  const c = await post({ n: 0, path: '/scan' });
  assert.match(c, /^qn_v=[a-z0-9]{16}$/);
  await runVisitorAlerts(env); assert.equal(mails.length, 0);
  await post({ n: 1 }, c); await runVisitorAlerts(env); await post({ n: 2 }, c); await runVisitorAlerts(env);
  assert.equal(mails.length, 1);
  assert.match(mails[0].subject, /New user - iPhone, Las Vegas$/);
  assert.match(mails[0].text, /Las Vegas, Nevada, United States \(approximate\)/);
  assert.equal(rows().length, 1); assert.equal(rows()[0].scans, 2);
  assert.ok(!JSON.stringify(rows()).includes('203.0.113.9'));
  await post({ n: 0 }, c); assert.equal(rows()[0].scans, 2);
});

test('signed-in users and bots are not counted; a registered visitor gets no second alert', async () => {
  const { env, mails, post, rows } = setup();
  await post({ n: 3 }, '', { id: 'u1' }); await post({ n: 1 }, '', null, 'Googlebot/2.1'); assert.equal(rows().length, 0);
  const c = await post({ n: 1 }), req = new Request('https://x/', { headers: { cookie: c } });
  await markVisitor(req, env, 'pressed'); await markVisitor(req, env, 'joined');
  assert.ok(rows()[0].pressed_at && rows()[0].joined_at);
  await runVisitorAlerts(env); assert.equal(mails.length, 0);
  const s = await visitorStats(env); assert.match(s, /Registered<\/span><b>1<\/b>/);
});

test('a failed email is tried again; after 30 alerts in a day they are grouped once an hour', async () => {
  const { db, env, mails, post } = setup();
  await post({ n: 1 }); env.mailOk = false; await runVisitorAlerts(env); env.mailOk = true; await runVisitorAlerts(env);
  assert.equal(mails.length, 2);
  for (let i = 0; i < 40; i++) await post({ n: 1 });
  for (let i = 0; i < 12; i++) { await runVisitorAlerts(env); await new Promise(r => setTimeout(r, 3)); }
  assert.equal(mails.length, 31); // the failed one + 30
  const before = mails.length;
  db.exec("UPDATE visitors SET first_scan_at = '2026-01-01T00:00:00.000Z' WHERE alerted_at = ''");
  await runVisitorAlerts(env); await runVisitorAlerts(env);
  assert.equal(mails.length, before + 1); assert.match(mails.at(-1).subject, /new users$/);
});
