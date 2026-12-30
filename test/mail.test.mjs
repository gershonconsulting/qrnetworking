import test from 'node:test';
import assert from 'node:assert/strict';
import { notifyNewUser, adminRecipients } from '../src/mail.js';

const db = admins => ({ prepare: sql => ({ all: async () => ({ results: admins }), first: async () => ({ n: 7 }) }) });

test('new-user alert goes to active admins through Resend', async () => {
  const sent = [];
  globalThis.fetch = async (url, o) => { sent.push({ url, body: JSON.parse(o.body), auth: o.headers.authorization }); return { ok: true }; };
  const env = { RESEND_API_KEY: 'test-key', DB: db([{ email: 'a@x.test' }, { email: 'a@x.test' }, { email: 'b@x.test' }]) };
  const ok = await notifyNewUser(env, { id: 'u1', name: 'Nia <New>', email: 'nia@y.test' }, 'https://www.qrnetworking.com');
  assert.equal(ok, true);
  assert.equal(sent[0].url, 'https://api.resend.com/emails');
  assert.deepEqual(sent[0].body.to, ['a@x.test', 'b@x.test']);
  assert.match(sent[0].body.subject, /^QRNetworking by Gershon\.AI - y\.test - New registration - Nia <New>$/);
  assert.match(sent[0].body.text, /Total users: 7/);
  assert.ok(sent[0].body.html.includes('Nia &lt;New&gt;'));
  assert.match(sent[0].body.from, /@gershon\.ai>$/);
});

test('NOTIFY_EMAIL overrides admins; no key = no send, no throw', async () => {
  assert.deepEqual(await adminRecipients({ NOTIFY_EMAIL: 'x@y.test, z@y.test', DB: db([]) }), ['x@y.test', 'z@y.test']);
  globalThis.fetch = async () => { throw new Error('should not call'); };
  assert.equal(await notifyNewUser({ DB: db([{ email: 'a@x.test' }]) }, { id: 'u2' }, 'https://x'), false);
  globalThis.fetch = async () => { throw new Error('network'); };
  assert.equal(await notifyNewUser({ RESEND_API_KEY: 'k', DB: db([{ email: 'a@x.test' }]) }, { id: 'u3' }, 'https://x'), false);
});
