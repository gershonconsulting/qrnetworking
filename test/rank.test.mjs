import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScan } from '../src/cards.js';
import { scoreOf, rankOf, rankLine, isTeam, prizeBanner } from '../src/rank.js';

const me = { id: 'u1', name: 'Mia Member' };
const person = raw => scoreOf(me, parseScan(raw))?.person;

test('only real badges score, each person once', () => {
  const a = person('HTTPS://L4E.US/B5G/100001/LOVELACE/ADA/ANALYTICAL-ENG');
  assert.ok(a);
  assert.equal(person('https://l4e.us/AKL/222/LOVELACE/ADA/ANALYTICAL-ENGINES'), a); // other number, company not cut
  assert.notEqual(person('https://l4e.us/B5G/100002/HOPPER/GRACE/NAVY'), a);
  assert.ok(person('https://l4e.us/B5G/100003/李/小龙/ACME'));
  for (const raw of ['https://l4e.us/AKL/TEST01/GIRARD/CHRISTELLE/GRACE', 'https://example.com', 'Ada Lovelace', 'BEGIN:VCARD\nFN:Ada\nEND:VCARD', '']) assert.equal(person(raw), undefined, raw);
});
test('badges of your own event do not score', () => {
  assert.equal(scoreOf(me, null, { card_token: 'abc', event_owner: 'u1' }), null);
  assert.deepEqual(scoreOf(me, null, { card_token: 'abc', event_owner: 'u2' }), { person: 't:abc' });
});
test('rank: most scans, then who got there first; team left out', () => {
  const env = { NOTIFY_EMAIL: 'boss@x.test' };
  const rows = [
    { id: 'u1', role: 'member', scans: 5, last_scan_at: '2027-01-07T10' }, { id: 'u2', role: 'member', scans: 5, last_scan_at: '2027-01-07T09' },
    { id: 'u3', role: 'member', scans: 9, last_scan_at: '2027-01-07T11' }, { id: 'u4', role: 'admin', scans: 50, last_scan_at: '2027-01-01' },
    { id: 'u5', role: 'member', email: 'Boss@x.test', scans: 40, last_scan_at: '2027-01-01' },
  ];
  const r = id => rankOf(env, rows, rows.find(x => x.id === id));
  assert.deepEqual([r('u3').rank, r('u2').rank, r('u1').rank], [1, 2, 3]);
  assert.equal(r('u1').toNext, 1); assert.equal(r('u2').toNext, 5); assert.equal(r('u3').toNext, 0);
  assert.equal(rankLine(r('u1')), 'You are #3 using this app, with 5 scans.');
  assert.match(rankLine(r('u5')), /would be #1/);
  assert.match(rankLine(rankOf(env, rows, { id: 'new' })), /first badge/);
  assert.equal(isTeam(env, { id: 'u9', role: 'member', email: null }), false);
});
test('prize stays hidden unless switched on, and after the end', () => {
  assert.equal(prizeBanner({}), ''); assert.equal(prizeBanner({ CONTEST: 'off' }), '');
  assert.equal(prizeBanner({ CONTEST: 'on', CONTEST_END: '2020-01-01' }), '');
  assert.match(prizeBanner({ CONTEST: 'on', CONTEST_END: '2099-01-01' }), /Ray-Ban Meta/);
});
