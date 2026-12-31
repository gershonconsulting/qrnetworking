import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScan, parseCsv, attendeeFromRow, vcard, csv, qrSvg } from '../src/cards.js';
import { scannerBox } from '../src/app.js';
import { liveEvent } from '../src/intro.js';
import { normLinkedIn, slugify, hashPassword, checkPassword } from '../src/lib.js';

test('own badge link -> token', () => {
  assert.equal(parseScan('https://www.qrnetworking.com/c/abc23xyz9k').token, 'abc23xyz9k');
  assert.equal(parseScan('https://qrnetworking.com/c/abc23xyz9k?x=1').token, 'abc23xyz9k');
  assert.equal(parseScan('http://127.0.0.1:8787/c/abcdef', 'http://127.0.0.1:8787').token, 'abcdef');
  assert.equal(parseScan('https://evil.example/c/abcdef').token, '');
});
test('vCard', () => {
  const p = parseScan('BEGIN:VCARD\nVERSION:3.0\nN:Doe;Jane;;;\nFN:Jane Doe\nORG:Acme\\, Inc.;Sales\nTITLE:CEO\nEMAIL;TYPE=WORK:jane@acme.com\nTEL:+1 555 0100\nURL:https://linkedin.com/in/janedoe\nEND:VCARD');
  assert.equal(p.name, 'Jane Doe'); assert.equal(p.company, 'Acme, Inc.'); assert.equal(p.title, 'CEO');
  assert.equal(p.email, 'jane@acme.com'); assert.equal(p.phone, '+1 555 0100');
  assert.equal(p.linkedin_url, 'https://linkedin.com/in/janedoe');
});
test('MECARD', () => {
  const p = parseScan('MECARD:N:Doe,John;TEL:123456789;EMAIL:john@x.com;ORG:X Corp;;');
  assert.equal(p.name, 'John Doe'); assert.equal(p.email, 'john@x.com'); assert.equal(p.company, 'X Corp');
});
test('linkedin url, email, plain text', () => {
  assert.equal(parseScan('https://www.linkedin.com/in/someone/').linkedin_url, 'https://www.linkedin.com/in/someone/');
  assert.equal(parseScan('a@b.co').email, 'a@b.co');
  const p = parseScan('Sam Lee\nGlobex\nCTO\nsam@globex.com');
  assert.equal(p.name, 'Sam Lee'); assert.equal(p.company, 'Globex'); assert.equal(p.email, 'sam@globex.com');
  assert.ok(parseScan('ID:99812734').notes || parseScan('ID:99812734').name);
});
test('trade-show badge link (l4e.us, CES)', () => {
  const p = parseScan('https://l4e.us/AKL/19645/ATTIA/OLIVIER/GERSHON-CONSULT');
  assert.equal(p.name, 'Olivier Attia'); assert.equal(p.company, 'Gershon Consult'); assert.equal(p.token, '');
});
test('CES 2027 code: same format, all upper case, company cut short', () => {
  const p = parseScan('HTTPS://L4E.US/B5G/100001/LOVELACE/ADA/ANALYTICAL-ENG');
  assert.equal(p.name, 'Ada Lovelace'); assert.equal(p.company, 'Analytical Eng'); assert.equal(p.website, '');
});
test('csv import', () => {
  const rows = parseCsv('First name,Last name,Company,Email,LinkedIn\n"Ana","Silva","Foo, Ltd",ana@foo.com,linkedin.com/in/ana\n\n').map(attendeeFromRow);
  assert.equal(rows.length, 1); assert.equal(rows[0].name, 'Ana Silva'); assert.equal(rows[0].company, 'Foo, Ltd');
  assert.equal(rows[0].linkedin_url, 'https://linkedin.com/in/ana');
  const tab = parseCsv('Name\tCompany\nBo\tBar').map(attendeeFromRow);
  assert.equal(tab[0].company, 'Bar');
});
test('exports', () => {
  const v = vcard({ name: 'Jane Q Doe', company: 'A;B', email: 'j@x.com', linkedin_url: 'https://linkedin.com/in/j' });
  assert.match(v, /N:Doe;Jane Q;;;/); assert.ok(v.includes('ORG:A\\;B'));
  const c = csv([{ name: '=cmd', notes: 'a,"b"' }], [['name', 'Name'], ['notes', 'Notes']]);
  assert.match(c, /'=cmd/); assert.match(c, /"a,""b"""/);
  assert.match(qrSvg('hello'), /^<svg/);
});
test('helpers', async () => {
  assert.equal(normLinkedIn('janedoe'), 'https://www.linkedin.com/in/janedoe');
  assert.equal(normLinkedIn('https://example.com/x'), '');
  assert.equal(slugify('CES 2027 — Las Vegas!'), 'ces-2027-las-vegas');
  const h = await hashPassword('secret-pass');
  assert.ok(await checkPassword('secret-pass', h.salt, h.hash));
  assert.ok(!(await checkPassword('nope', h.salt, h.hash)));
});

import { extractColors } from '../src/colors.js';
test('brand colours from a website', () => {
  const html = '<meta name="theme-color" content="#0A66C2"><style>:root{--brand-primary:#E4002B} body{color:#333;background:#fff} a{color:#e4002b} .x{color:rgb(0, 128, 96)} .y{color:#f7f7f7}</style>';
  const c = extractColors(html);
  assert.equal(c[0], '#0a66c2');
  assert.ok(c.includes('#e4002b') && c.includes('#008060'));
  assert.ok(!c.includes('#ffffff') && !c.includes('#f7f7f7') && !c.includes('#333333'));
});

test('trade-show badge links on other hosts (NRF format) and no false positives', () => {
  const p = parseScan('https://badges.example-reg.com/NRF26/88231/SMITH/JANE/ACME-RETAIL-GROUP');
  assert.equal(p.name, 'Jane Smith');
  assert.equal(p.company, 'Acme Retail Group');
  const q = parseScan('https://www.example.com/blog/2026/01/my-post/comments');
  assert.notEqual(q.name, 'My-post Blog');
  assert.equal(q.website, 'https://www.example.com/blog/2026/01/my-post/comments');
});

import { isOwnBadge } from '../src/app.js';
test('own show badge', () => {
  const me = { name: 'Zoé Martin', company: 'Gershon Consulting' };
  assert.ok(isOwnBadge(me, { name: 'Zoe Martin', company: 'Gershon Consult' }));
  assert.ok(isOwnBadge({ ...me, company: '' }, { name: 'Zoe Martin', company: 'Any' }));
  assert.ok(!isOwnBadge(me, { name: 'Zoe Martin', company: 'Other Corp' }));
  assert.ok(!isOwnBadge(me, { name: 'Christelle Girard', company: 'Gershon Consulting' }));
  assert.ok(!isOwnBadge({ name: '', company: '' }, { name: '', company: '' }));
});
test('one live event: no event field; it comes back after the date', () => {
  const env = { INTRO_DEFAULT_EVENT: 'CES 2027', INTRO_DEFAULT_UNTIL: '2027-01-12' };
  assert.equal(liveEvent(env, '2027-01-07T10:00:00Z'), 'CES 2027');
  assert.equal(liveEvent(env, '2027-01-12T10:00:00Z'), ''); assert.equal(liveEvent({}), '');
  const on = scannerBox({ event: 'Old Gala', live: 'CES 2027' }), off = scannerBox({ event: 'Old Gala', choices: ['Mia Meetup'] });
  assert.ok(on.includes('type="hidden" name="event" id="ev" value="CES 2027"') && !on.includes('Event you are at') && !on.includes('Old Gala'));
  assert.ok(off.includes('Event you are at') && off.includes('value="Old Gala"') && off.includes('<option value="Mia Meetup">'));
});
test('LinkedIn profile links: app on phones, website as backup', () => {
  const w = {}; new Function('window', 'document', readFileSync(new URL('../public/li-app.js', import.meta.url), 'utf8'))(w, { addEventListener() {} });
  const f = w.QRNLinkedIn, android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36', ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1';
  assert.equal(f('https://fr.linkedin.com/in/jane-doe-1/?trk=x', android).go, 'intent://www.linkedin.com/in/jane-doe-1#Intent;scheme=https;package=com.linkedin.android;S.browser_fallback_url=https%3A%2F%2Fwww.linkedin.com%2Fin%2Fjane-doe-1;end');
  assert.deepEqual(f('http://linkedin.com/in/jane-doe-1', ios), { href: 'https://www.linkedin.com/in/jane-doe-1' });
  assert.equal(f('https://www.linkedin.com/in/jane', android.replace('Pixel 9)', 'Pixel 9; wv)')), null);
  assert.equal(f('https://www.linkedin.com/in/jane', 'Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0'), null);
  for (const u of ['https://www.linkedin.com/search/results/people/?keywords=x', 'https://evil.example/linkedin.com/in/jane', 'https://evil-linkedin.com/in/jane']) assert.equal(f(u, android), null);
});
test('page open inside another app: offer the real browser', () => {
  const w = {}, d = { readyState: 'loading', addEventListener() {} }; new Function('window', 'document', readFileSync(new URL('../public/inapp.js', import.meta.url), 'utf8'))(w, d);
  const f = w.QRNInApp, u = 'https://www.qrnetworking.com/scan?a=1#x';
  assert.equal(f('Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) Chrome/143.0 Mobile Safari/537.36 GSA/16.1', u).href, 'intent://www.qrnetworking.com/scan?a=1#Intent;scheme=https;package=com.android.chrome;end');
  assert.equal(f('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Mobile/15E148 Instagram 300', u).copy, 'https://www.qrnetworking.com/scan?a=1');
  assert.equal(f('Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0 Mobile Safari/537.36', u), null);
});
