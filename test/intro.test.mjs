// Introduction emails, run against the real schema (node:sqlite) with OpenAI and Resend faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runIntros, introSubject, introOnScan, introMode, stopPage, introBox, openInvite, joinedFromIntro, introStats } from '../src/intro.js';
import { newUser } from '../src/auth.js';

function makeEnv(extra = {}) {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync('migrations/' + f, 'utf8'));
  const DB = { prepare(sql) { let a = []; const s = db.prepare(sql); return { bind(...x) { a = x; return this; }, first: async () => s.get(...a) ?? null, all: async () => ({ results: s.all(...a) }), run: async () => s.run(...a) }; } };
  return { db, DB, APP_PASSWORD: 'x', INTRO_EMAILS: 'auto', RESEND_API_KEY: 'r', OPENAI_API_KEY: 'o', PUBLIC_ORIGIN: 'https://www.qrnetworking.com', INTRO_DEFAULT_EVENT: 'CES 2027', INTRO_DEFAULT_UNTIL: '2099-01-01', ...extra };
}
const old = new Date(Date.now() - 10 * 60000).toISOString();
const user = (env, id, o = {}) => { const u = { name: 'Ada Lovelace', email: id + '@a.test', title: 'CTO', company: 'Engines', linkedin_url: 'https://www.linkedin.com/in/ada', ...o };
  env.db.prepare('INSERT INTO users (id,email,name,title,company,linkedin_url,card_token,created_at) VALUES (?,?,?,?,?,?,?,?)').run(id, u.email, u.name, u.title, u.company, u.linkedin_url, 't' + id, old); };
const contact = (env, id, uid, o = {}) => { const k = { name: 'Bo Chen', email: 'Bo@b.test', title: 'Buyer', company: 'Initech', linkedin_url: '', event_name: '', intro: 'pending', updated_at: old, ...o };
  env.db.prepare('INSERT INTO contacts (id,user_id,name,email,title,company,linkedin_url,event_name,intro,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(id, uid, k.name, k.email, k.title, k.company, k.linkedin_url, k.event_name, k.intro, 'private note', old, k.updated_at); };
const state = (env, id) => env.db.prepare('SELECT intro FROM contacts WHERE id = ?').get(id).intro;
function net({ ai = ['You both work in technology.'], aiStatus = 200, mailStatus = 200, mailBody = {} } = {}) {
  const ais = [], mails = [];
  const f = async (url, o) => {
    if (url.includes('openai')) { ais.push(o.body); return Response.json({ choices: [{ message: { content: JSON.stringify({ in_common: ai }) } }] }, { status: aiStatus }); }
    mails.push({ ...JSON.parse(o.body), key: o.headers['idempotency-key'] }); return Response.json(mailBody, { status: mailStatus });
  };
  return { f, ais, mails };
}

test('subject follows the requested format', () => {
  assert.equal(introSubject({ name: 'Ada Lovelace', company: 'Engines' }, { name: 'Bo Chen', company: 'Initech' }, 'CES 2027'), 'Connection - Ada Lovelace (Engines) - Bo Chen (Initech)');
  assert.equal(introSubject({ name: 'Ada' }, { name: 'Bo' }, 'Success Summit'), 'Connection At Success Summit - Ada - Bo');
  assert.ok(!introSubject({ name: 'A\r\nBcc: x@y.z' }, { name: 'B' }, '').includes('\n'));
});

test('one shared email to both, with AI text, once per pair', async () => {
  const env = makeEnv(), n = net();
  user(env, 'u1'); user(env, 'u2', { name: 'Bo Chen', email: 'bo@b.test', company: 'Initech' });
  contact(env, 'k1', 'u1'); contact(env, 'k2', 'u2', { name: 'Ada Lovelace', email: 'u1@a.test' });
  assert.equal(await runIntros(env, n.f), 1);
  assert.equal(await runIntros(env, n.f), 0);
  assert.equal(n.mails.length, 1);
  const m = n.mails[0];
  assert.deepEqual(m.to, ['u1@a.test', 'bo@b.test']); assert.deepEqual(m.reply_to, m.to);
  assert.equal(m.from, 'QRNetworking <introductions@qrnetworking.com>');
  assert.match(m.subject, /^Connection - Ada Lovelace \(Engines\) - Bo Chen \(Initech\)$/);
  assert.match(m.text, /You just met at CES 2027\. Let me introduce you to each other\./);
  assert.match(m.text, /linkedin\.com\/in\/ada/); assert.match(m.text, /Find on LinkedIn/); assert.match(m.text, /You both work in technology/);
  assert.ok(!m.html.includes('private note') && !n.ais[0].includes('private note') && !n.ais[0].includes('@') && !n.ais[0].includes('Lovelace'));
  assert.equal(state(env, 'k1'), 'sent'); assert.equal(state(env, 'k2'), 'sent');
});

test('waits for missing details, and never touches older contacts', async () => {
  const env = makeEnv(), n = net();
  user(env, 'u1'); user(env, 'u2', { company: '' });
  contact(env, 'k1', 'u1', { email: '' }); contact(env, 'k2', 'u2'); contact(env, 'k3', 'u1', { intro: null });
  contact(env, 'k4', 'u1', { updated_at: new Date().toISOString() }); contact(env, 'k5', 'u1', { email: 'u1@a.test' });
  assert.equal(await runIntros(env, n.f), 0); assert.equal(n.mails.length, 0);
  assert.equal(state(env, 'k1'), 'pending');
  assert.match(introBox(env, { email: 'u1@a.test', company: 'E', linkedin_url: 'x' }, { id: 'k1', name: 'Bo', email: '', intro: 'pending' }), /no email address/);
  env.db.exec("UPDATE contacts SET email = 'bo@b.test' WHERE id = 'k1'"); env.db.exec("UPDATE users SET company = 'X' WHERE id = 'u2'");
  assert.equal(await runIntros(env, n.f), 2);
});

test('off by default, and without keys', async () => {
  const n = net();
  for (const x of [{ INTRO_EMAILS: 'off' }, { INTRO_EMAILS: undefined }, { OPENAI_API_KEY: '' }, { RESEND_API_KEY: '' }]) {
    const env = makeEnv(x); user(env, 'u1'); contact(env, 'k1', 'u1');
    assert.equal(introMode(env), 'off'); assert.equal(introOnScan(env), null); assert.equal(await runIntros(env, n.f), 0);
  }
  assert.equal(introOnScan(makeEnv({ INTRO_EMAILS: 'confirm' })), null);
  assert.equal(n.mails.length + n.ais.length, 0);
});

test('hidden addresses: two copies, nobody sees the other address', async () => {
  const env = makeEnv({ INTRO_SHARED: '0' }), n = net();
  user(env, 'u1'); contact(env, 'k1', 'u1'); await runIntros(env, n.f);
  assert.deepEqual(n.mails.map(m => m.to), [['u1@a.test'], ['bo@b.test']]);
  assert.ok(!JSON.stringify(n.mails[1]).includes('u1@a.test') && !JSON.stringify(n.mails[0]).includes('bo@b.test'));
  assert.notEqual(n.mails[0].key, n.mails[1].key);
});

test('opted-out person gets nothing', async () => {
  const env = makeEnv(), n = net(), u = new URL('https://www.qrnetworking.com/introductions/stop');
  const post = await stopPage(new Request(u, { method: 'POST', body: new URLSearchParams({ email: ' BO@b.test ' }) }), env, u);
  assert.equal(post.status, 200);
  user(env, 'u1'); contact(env, 'k1', 'u1'); await runIntros(env, n.f);
  assert.equal(n.mails.length, 0); assert.equal(state(env, 'k1'), 'skip');
});

test('AI down: retried, then sent without the section; mail down: retried, then failed', async () => {
  const env = makeEnv(); let n = net({ aiStatus: 500 });
  user(env, 'u1'); contact(env, 'k1', 'u1');
  const again = () => env.db.exec("UPDATE contacts SET intro_at = ''");
  await runIntros(env, n.f); assert.equal(n.mails.length, 0); assert.equal(state(env, 'k1'), 'pending');
  await runIntros(env, n.f); assert.equal(n.ais.length, 1); // waits before trying again
  again(); await runIntros(env, n.f); again(); await runIntros(env, n.f);
  assert.equal(n.mails.length, 1); assert.ok(!n.mails[0].text.includes('in common')); assert.equal(state(env, 'k1'), 'sent');
  const e2 = makeEnv(); n = net({ mailStatus: 422 }); user(e2, 'u1'); contact(e2, 'k1', 'u1');
  for (let i = 0; i < 5; i++) { await runIntros(e2, n.f); e2.db.exec("UPDATE contacts SET intro_at = ''"); }
  assert.equal(state(e2, 'k1'), 'failed');
  const e3 = makeEnv(); n = net({ mailStatus: 409, mailBody: { name: 'invalid_idempotent_request' } }); user(e3, 'u1'); contact(e3, 'k1', 'u1');
  await runIntros(e3, n.f); assert.equal(state(e3, 'k1'), 'sent'); // already went out earlier
});

test('AI text with links is dropped and names are escaped', async () => {
  const env = makeEnv(), n = net({ ai: ['Visit https://evil.test', 'Fine.'] });
  user(env, 'u1'); contact(env, 'k1', 'u1', { name: '<b>Bo</b>' }); await runIntros(env, n.f);
  assert.ok(!n.mails[0].html.includes('evil.test') && !n.mails[0].html.includes('<b>Bo</b>') && n.mails[0].html.includes('Fine.'));
});

test('invitation for the scanned person is counted, and the scanner becomes their first contact', async () => {
  const env = makeEnv(), n = net(); user(env, 'u1'); contact(env, 'k1', 'u1', { event_name: 'CES 2027' }); await runIntros(env, n.f);
  const m = n.mails[0], ref = m.text.match(/\/hi\/([0-9a-f]{20})/)[1];
  assert.match(m.html, /Bo, who will you meet next\?/); assert.match(m.html, /Suite 158, New York/); assert.match(m.text, /invitation to use our app/);
  const r = await openInvite(env, ref, new URL('https://www.qrnetworking.com/hi/' + ref));
  assert.equal(r.headers.get('location'), '/scan'); const ck = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await openInvite(env, 'f'.repeat(20), new URL('https://x/hi/f'))).headers.get('set-cookie'), null);
  const u = await newUser(env, { email: 'personal@home.test', name: 'Bo Chen' });
  assert.equal(await joinedFromIntro(new Request('https://x/', { headers: { cookie: ck } }), env, u), true);
  const k = env.db.prepare('SELECT * FROM contacts WHERE user_id = ?').get(u.id);
  assert.equal(k.name, 'Ada Lovelace'); assert.equal(k.event_name, 'CES 2027'); assert.equal(k.intro, 'sent');
  assert.equal((await runIntros(env, n.f)), 0); assert.equal(n.mails.length, 1);
  const u2 = await newUser(env, { email: 'other@home.test', name: 'Zed' });
  assert.equal(await joinedFromIntro(new Request('https://x/', { headers: { cookie: ck } }), env, u2), false); // counted once
  assert.equal((await introStats(env)).match(/<b>1<\/b>/g).length, 4);
});

test('joining by email address without the link counts; near-matches and existing users do not', async () => {
  const env = makeEnv(), n = net(), req = new Request('https://x/'); user(env, 'u1'); contact(env, 'k1', 'u1'); await runIntros(env, n.f);
  assert.equal(await joinedFromIntro(req, env, await newUser(env, { email: 'o@b.test' })), false);
  assert.equal(await joinedFromIntro(req, env, await newUser(env, { email: 'bo@b.test' })), true);
  const e2 = makeEnv(), n2 = net(); user(e2, 'u1'); user(e2, 'u2', { email: 'bo@b.test' }); contact(e2, 'k1', 'u1'); await runIntros(e2, n2.f);
  assert.ok(!n2.mails[0].text.includes('/hi/') && !n2.mails[0].text.includes('invitation'));
});

test('CES introductions carry the independence notice, other events do not', async () => {
  for (const [ev, want] of [['CES 2027', true], ['Success Summit', false]]) {
    const env = makeEnv(), n = net(); user(env, 'u1'); contact(env, 'k1', 'u1', { event_name: ev }); await runIntros(env, n.f);
    for (const body of [n.mails[0].text, n.mails[0].html]) assert.equal(body.includes('not associated with, endorsed by or sponsored by CES®'), want);
  }
});
