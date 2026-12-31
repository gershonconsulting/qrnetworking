// Email + LinkedIn lookup, run against the real schema (node:sqlite) with every outside service faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runLookups, lookupPerson, firstLast, sameCompany, domainFits, fullNameEmail, pickProfile, lookupOnScan, isTestBadge, lookupBox, lookupAction, addPhotos } from '../src/lookup.js';
import { parseScan } from '../src/cards.js';

const KEYS = { SERPER_API_KEY: 's', SNOVIO_CLIENT_ID: 'i', SNOVIO_CLIENT_SECRET: 'x', MILLIONVERIFIER_API_KEY: 'm' };
const old = new Date(Date.now() - 60000).toISOString();
const wait = async () => {};
function makeEnv(extra = KEYS) {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync('migrations/' + f, 'utf8'));
  const DB = { prepare(sql) { let a = []; const s = db.prepare(sql); return { bind(...x) { a = x; return this; }, first: async () => s.get(...a) ?? null, all: async () => ({ results: s.all(...a) }), run: async () => s.run(...a) }; } };
  db.prepare("INSERT INTO users (id,email,name,card_token,created_at) VALUES ('u1','u1@a.test','U','t1',?)").run(old);
  return { db, DB, ...extra };
}
const scan = (env, id, raw) => { const p = parseScan(raw); env.db.prepare("INSERT INTO contacts (id,user_id,name,company,raw,created_at,updated_at,intro,lookup) VALUES (?,'u1',?,?,?,?,?,'pending',?)").run(id, p.name, p.company, raw, old, old, lookupOnScan(env, p)); };
const get = (env, id) => env.db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
// domain: what Snov says for the company; emails: Snov's finder; boxes: MillionVerifier answers
function net({ domain = '', emails = [], boxes = {}, google = [], images = [], title = '', apollo, status = {} } = {}) {
  const urls = [];
  const f = async (url, o = {}) => {
    urls.push(url); const h = new URL(url).hostname;
    if (status[h]) return new Response('', { status: status[h] });
    if (h === 'api.apollo.io') return Response.json({ person: apollo || null });
    if (h === 'google.serper.dev') return Response.json(url.endsWith('/images') ? { images } : { organic: JSON.parse(o.body).q.startsWith('site:') ? google : [] });
    if (h === 'api.snov.io') {
      if (url.includes('access_token')) return Response.json({ access_token: 'tok' });
      if (url.includes('/start')) return Response.json({ data: { task_hash: 'h' } });
      return Response.json({ status: 'completed', data: url.includes('company-domain') ? [{ name: 'c', result: { domain } }] : [{ people: 'x', result: emails }] });
    }
    if (h === 'api.millionverifier.com') return Response.json({ result: boxes[new URL(url).searchParams.get('email')] || 'invalid', error: '' });
    return new Response(`<title>${title}</title>`);
  };
  return { f, urls };
}
const OL = 'https://l4e.us/AKL/19645/ATTIA/OLIVIER/GERSHON-CONSULT';
const liOL = { link: 'https://fr.linkedin.com/in/olivierattia?trk=x', title: 'Olivier Attia - Founder - Gershon Consulting | LinkedIn' };

test('names and companies from the badge link', () => {
  const k = raw => firstLast({ ...parseScan(raw) });
  assert.deepEqual(k(OL), { first: 'Olivier', last: 'Attia' });
  assert.deepEqual(k('https://l4e.us/AKL/1/DE-SOUZA/ANA-MARIA/ACME'), { first: 'Ana Maria', last: 'De Souza' });
  assert.deepEqual(k('HTTPS://L4E.US/B5G/X1/DE-SOUZA/ANA-MARIA/ACME'), { first: 'Ana Maria', last: 'De Souza' }); // CES 2027
  assert.deepEqual(firstLast({ name: 'Jo van Dam', raw: '' }), { first: 'Jo', last: 'van Dam' });
  assert.ok(sameCompany('Gershon Consult', 'Gershon Consulting LLC')); assert.ok(sameCompany('Acme', 'Acme, Inc.'));
  assert.ok(!sameCompany('Acme', 'Acme Robotics')); assert.ok(!sameCompany('Delta Faucet', 'Delta'));
  assert.equal(domainFits('Gershon Consult', 'gershonconsulting.com'), 'yes');
  assert.equal(domainFits('Grace Signature', 'gracesignature.com'), 'no'); // may be another company
  assert.equal(domainFits('Delta Faucet', 'delta.com'), 'maybe');
  assert.ok(fullNameEmail('olivier.attia@x.com', 'Olivier', 'Attia')); assert.ok(fullNameEmail('jurgen.mueller@x.de', 'Jürgen', 'Müller'));
  assert.ok(!fullNameEmail('oattia@x.com', 'Olivier', 'Attia')); assert.ok(!fullNameEmail('cross@x.com', 'C', 'Ross-Hill'));
});

test('LinkedIn result: right name and company only', () => {
  const p = { first: 'Olivier', last: 'Attia', company: 'Gershon Consult' };
  assert.deepEqual(pickProfile([{ link: 'https://www.linkedin.com/in/marcattia', title: 'Marc Attia - Gershon Consulting' }, liOL], p), { url: 'https://www.linkedin.com/in/olivierattia', sure: true, several: false, people: [{ url: 'https://www.linkedin.com/in/olivierattia', name: 'Olivier Attia', about: 'Founder · Gershon Consulting', at: true }] });
  assert.equal(pickProfile([{ link: 'https://www.linkedin.com/in/olivier-attia', title: 'Olivier Attia - NiCE | LinkedIn' }], p).sure, false);
  assert.equal(pickProfile([liOL, { ...liOL, link: 'https://www.linkedin.com/in/other' }], p).several, true);
  assert.equal(pickProfile([{ link: 'https://www.linkedin.com/company/gershon', title: 'Olivier Attia' }], p), null);
});

test('sure match fills the contact and lets the introduction go', async () => {
  const env = makeEnv(), n = net({ domain: 'gershonconsulting.com', emails: [{ email: 'Olivier.Attia@gershonconsulting.com', smtp_status: 'valid' }], google: [liOL] });
  scan(env, 'k1', OL);
  assert.equal(await runLookups(env, { fetchFn: n.f, wait }), 1);
  const k = get(env, 'k1');
  assert.equal(k.email, 'olivier.attia@gershonconsulting.com'); assert.equal(k.linkedin_url, 'https://www.linkedin.com/in/olivierattia');
  assert.equal(k.lookup, 'found'); assert.equal(k.intro, 'pending'); assert.ok(k.updated_at > old);
  // the same badge scanned by someone else costs nothing
  const before = n.urls.length; scan(env, 'k2', OL); await runLookups(env, { fetchFn: n.f, wait });
  assert.equal(n.urls.length, before); assert.equal(get(env, 'k2').email, k.email);
});

test('doubtful matches stay out of the email field', async () => {
  const valid = e => [{ email: e, smtp_status: 'valid' }];
  for (const [name, raw, o] of [
    ['company name cut off, domain may be another company', 'https://l4e.us/AKL/2/GIRARD/CHRISTELLE/GRACE-SIGNATURE', { domain: 'gracesignature.com', emails: valid('christelle.girard@gracesignature.com'), title: 'Grace Signature' }],
    ['domain of another company', 'https://l4e.us/AKL/3/SMITH/JOE/DELTA-FAUCET', { domain: 'delta.com', emails: valid('joe.smith@delta.com'), title: 'Delta Air Lines' }],
    ['initial only', OL, { domain: 'gershonconsulting.com', emails: valid('oattia@gershonconsulting.com') }],
    ['catch-all', OL, { domain: 'gershonconsulting.com', emails: [{ email: 'olivier.attia@gershonconsulting.com', smtp_status: 'unknown' }], boxes: { 'olivier.attia@gershonconsulting.com': 'catch_all' } }],
    ['two people with this name there', OL, { domain: 'gershonconsulting.com', emails: valid('olivier.attia@gershonconsulting.com'), google: [liOL, { ...liOL, link: 'https://www.linkedin.com/in/other' }] }],
  ]) {
    const env = makeEnv(); scan(env, 'k1', raw); await runLookups(env, { fetchFn: net(o).f, wait });
    const k = get(env, 'k1'); assert.equal(k.email, '', name); assert.equal(k.lookup, 'suggest', name); assert.match(lookupBox(env, k), name.startsWith('two') ? /Which Olivier Attia did you meet/ : /Yes, use it/);
  }
});

test('addresses are never invented', async () => {
  const p = { first: 'Olivier', last: 'Attia', company: 'Gershon Consult' }, go = o => lookupPerson(KEYS, p, { fetchFn: net(o).f, wait });
  assert.equal((await go({ domain: 'gershonconsulting.com' })).email, '');
  assert.equal((await go({ domain: 'gershonconsulting.com', boxes: { 'olivier.attia@gershonconsulting.com': 'catch_all' } })).email, '');
  const r = await go({ domain: 'gershonconsulting.com', boxes: { 'olivierattia@gershonconsulting.com': 'ok' } });
  assert.equal(r.email, 'olivierattia@gershonconsulting.com'); assert.equal(r.email_ok, true);
  assert.equal((await go({ domain: '' })).email, '');
});

test('Apollo: sure only for a high match at the same company', async () => {
  const p = { first: 'Olivier', last: 'Attia', company: 'Gershon Consult' }, person = { match_confidence: 'high', first_name: 'Olivier', last_name: 'Attia', email: 'olivier@gershonconsulting.com', email_status: 'verified', linkedin_url: 'http://www.linkedin.com/in/olivierattia', title: 'Founder', organization: { name: 'Gershon Consulting', primary_domain: 'gershonconsulting.com' } };
  const go = a => lookupPerson({ APOLLO_API_KEY: 'a' }, p, { fetchFn: net({ apollo: a }).f, wait });
  let r = await go(person); assert.ok(r.email_ok && r.li_ok); assert.equal(r.company, 'Gershon Consulting');
  r = await go({ ...person, organization: { name: 'NiCE' } }); assert.ok(!r.email_ok && !r.li_ok); assert.equal(r.title, '');
  r = await go({ ...person, first_name: 'Olive' }); assert.equal(r.email + r.linkedin_url, '');
});

test('service down: tried again later, then given up; opt-outs and daily limit respected', async () => {
  const env = makeEnv(), n = net({ status: { 'api.snov.io': 402, 'google.serper.dev': 500 } });
  scan(env, 'k1', OL);
  for (let i = 1; i <= 3; i++) { await runLookups(env, { fetchFn: n.f, wait }); assert.equal(get(env, 'k1').lookup, i < 3 ? 'pending' : 'none'); env.db.exec("UPDATE contacts SET lookup_at = ''"); }
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM lookup_cache').get().n, 0);
  const e2 = makeEnv(), ok = net({ domain: 'gershonconsulting.com', emails: [{ email: 'olivier.attia@gershonconsulting.com', smtp_status: 'valid' }] });
  e2.db.exec("INSERT INTO intro_optouts VALUES ('olivier.attia@gershonconsulting.com','x')"); scan(e2, 'k1', OL); await runLookups(e2, { fetchFn: ok.f, wait });
  assert.equal(get(e2, 'k1').email, ''); assert.equal(get(e2, 'k1').lookup, 'none');
  const e3 = makeEnv({ ...KEYS, LOOKUP_USER_DAY: '1' }), n3 = net(); scan(e3, 'k1', OL); scan(e3, 'k2', 'https://l4e.us/AKL/9/ROE/JANE/INITECH');
  await runLookups(e3, { fetchFn: n3.f, wait }); assert.equal(get(e3, 'k2').lookup, 'pending'); assert.ok(get(e3, 'k2').lookup_at > new Date().toISOString());
});

test('off without keys; test badges recognised; outside calls stay under the limit', async () => {
  const env = makeEnv({}); scan(env, 'k1', OL);
  assert.equal(get(env, 'k1').lookup, null); assert.equal(await runLookups(env, { fetchFn: () => assert.fail(), wait }), 0);
  assert.ok(isTestBadge('https://l4e.us/AKL/TEST01/GIRARD/CHRISTELLE/GRACE-SIGNATURE')); assert.ok(isTestBadge(OL)); assert.ok(!isTestBadge('HTTPS://L4E.US/B5G/19645/ATTIA/OLIVIER/GERSHON-CONSULT')); assert.ok(isTestBadge('HTTPS://L4E.US/B5G/555555/GIRARD/CHRISTELLE/GRACE-SIGNATURE')); assert.ok(!isTestBadge('HTTPS://L4E.US/B5G/506172/ATTIA/OLIVIER/GERSHON-CONSULT')); // the second is a real badge number
  const e2 = makeEnv({ ...KEYS, APOLLO_API_KEY: 'a' }), n = net({ domain: 'gershonconsulting.com' });
  for (const i of [1, 2, 3]) scan(e2, 'k' + i, `https://l4e.us/AKL/${i}/ROE${i}X/JANE/GERSHON-CONSULT`);
  await runLookups(e2, { fetchFn: n.f, wait }); assert.ok(n.urls.length <= 40, String(n.urls.length));
});

test('contacts saved before the search: never searched by themselves, and a search never sends the introduction', async () => {
  const env = makeEnv(), n = net({ domain: 'gershonconsulting.com', emails: [{ email: 'olivier.attia@gershonconsulting.com', smtp_status: 'valid' }] });
  scan(env, 'k1', OL); env.db.exec("UPDATE contacts SET lookup = NULL");
  assert.equal(await runLookups(env, { fetchFn: n.f, wait }), 0); assert.equal(get(env, 'k1').intro, 'pending');
  await lookupAction(new Request('https://x/app', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"do":"find"}' }), env, { id: 'u1' }, 'k1');
  await runLookups(env, { fetchFn: n.f, wait });
  assert.equal(get(env, 'k1').email, 'olivier.attia@gershonconsulting.com'); assert.equal(get(env, 'k1').intro, null);
});

const tb = n => 'https://encrypted-tbn0.gstatic.com/images?q=' + n;
const act = (env, v) => lookupAction(new Request('https://x/app', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: v }) }), env, { id: 'u1' }, 'k1');
const two = [liOL, { link: 'https://www.linkedin.com/in/olivier-attia-2', title: 'Olivier Attia - Analyst - Gershon Consulting | LinkedIn' }];

test('photos: next to a profile only when they come from it; others need the name, the company and a source', () => {
  const p = { first: 'Olivier', last: 'Attia', company: 'Gershon Consult' }, people = pickProfile(two, p).people;
  const r = addPhotos(people, [
    { thumbnailUrl: tb('a'), link: 'https://fr.linkedin.com/in/olivierattia', title: 'Olivier Attia - Gershon Consulting' },
    { thumbnailUrl: tb('b'), link: 'https://www.linkedin.com/posts/olivier-attia-2_ces', title: 'Olivier Attia on LinkedIn' },      // a post can show anyone
    { thumbnailUrl: tb('c'), link: 'https://news.test/a', title: 'Olivier Attia, actor' },                                          // no company
    { thumbnailUrl: tb('d'), link: 'https://gershonconsulting.com/team', title: 'Olivier Attia, founder' },
    { thumbnailUrl: 'https://evil.test/x.png', link: 'https://gershonconsulting.com/x', title: 'Olivier Attia' },
    { thumbnailUrl: tb('e'), link: 'javascript:alert(1)', title: 'Olivier Attia Gershon Consulting' },
  ], p);
  assert.deepEqual(r.map(x => [x.url || x.page, x.photo]), [['https://www.linkedin.com/in/olivierattia', tb('a')], ['https://www.linkedin.com/in/olivier-attia-2', undefined], ['https://gershonconsulting.com/team', tb('d')]]);
});

test('in doubt the scanner picks the person; only that person is kept', async () => {
  const setup = async (keys = KEYS, o = {}) => { const env = makeEnv(keys), n = net({ domain: 'gershonconsulting.com', emails: [{ email: 'olivier.attia@gershonconsulting.com', smtp_status: 'valid' }], google: two, images: [{ thumbnailUrl: tb('a'), link: two[0].link, title: 'Olivier Attia' }], ...o }); scan(env, 'k1', OL); await runLookups(env, { fetchFn: n.f, wait }); return { env, n }; };
  let { env } = await setup(), h = lookupBox(env, get(env, 'k1'));
  assert.equal(get(env, 'k1').email + get(env, 'k1').linkedin_url, ''); assert.match(h, /None of these/); assert.match(h, /encrypted-tbn0/); assert.match(h, /Analyst/); assert.ok(!h.includes('olivier.attia@'));
  await act(env, 'pick1'); let k = get(env, 'k1');
  assert.equal(k.linkedin_url, 'https://www.linkedin.com/in/olivier-attia-2'); assert.equal(k.email, 'olivier.attia@gershonconsulting.com'); assert.equal(k.lookup, 'found'); assert.ok(!k.lookup_data.includes('gstatic'));
  await act(env, 'pick0'); assert.equal(get(env, 'k1').linkedin_url, k.linkedin_url); // once chosen, it stays

  ({ env } = await setup()); await act(env, 'none'); k = get(env, 'k1');
  assert.equal(k.linkedin_url + k.email, ''); assert.equal(k.lookup, 'suggest'); assert.match(lookupBox(env, k), /Yes, use it/);
  ({ env } = await setup(KEYS, { domain: '' })); await act(env, 'none'); assert.equal(get(env, 'k1').lookup, 'none');
  ({ env } = await setup()); await act(env, 'pick9'); assert.equal(get(env, 'k1').lookup, 'suggest');
});

test('Apollo is then asked for the email of exactly that profile', async () => {
  const keys = { SERPER_API_KEY: 's', APOLLO_API_KEY: 'a' }, env = makeEnv(keys); scan(env, 'k1', OL);
  await runLookups(env, { fetchFn: net({ google: two }).f, wait }); await act(env, 'pick0'); assert.equal(get(env, 'k1').lookup, 'pending');
  const person = { match_confidence: 'high', first_name: 'Olivier', last_name: 'Attia', email: 'oa@other.test', email_status: 'verified', linkedin_url: 'http://www.linkedin.com/in/olivierattia', title: 'Founder', organization: { name: 'Other' } };
  const n = net({ apollo: person }); await runLookups(env, { fetchFn: n.f, wait });
  assert.ok(n.urls.length === 1 && n.urls[0].includes('linkedin_url=')); assert.equal(get(env, 'k1').email, 'oa@other.test'); assert.equal(get(env, 'k1').lookup, 'found');
  const e2 = makeEnv(keys); scan(e2, 'k1', OL); await runLookups(e2, { fetchFn: net({ google: two }).f, wait }); await act(e2, 'pick1');
  await runLookups(e2, { fetchFn: n.f, wait }); assert.equal(get(e2, 'k1').email, ''); // another profile's email is not used
});

test('Google settles the profile: Apollo gives the email of that profile only', async () => {
  const p = { first: 'Olivier', last: 'Attia', company: 'Gershon Consult' }, env = { APOLLO_API_KEY: 'a', SERPER_API_KEY: 's' };
  const person = (id, x = {}) => ({ first_name: 'Olivier', last_name: 'Attia', match_confidence: 'medium', linkedin_url: 'http://www.linkedin.com/in/' + id, email: id + '@x.com', email_status: 'verified', title: 'Founder', organization: { name: 'Other Co' }, ...x });
  const run = async (byName, byUrl) => {
    const asked = [], n = net({ google: [liOL] });
    const f = (u, o) => { if (!u.includes('api.apollo.io')) return n.f(u, o); const url = new URL(u).searchParams.get('linkedin_url'); asked.push(url); return Promise.resolve(Response.json({ person: url ? byUrl : byName })); };
    return { r: await lookupPerson(env, p, { fetchFn: f, wait }), asked };
  };
  let x = await run(person('olivierattia'), null); // same profile from both: no second question
  assert.equal(x.r.email, 'olivierattia@x.com'); assert.equal(x.r.email_ok, true); assert.equal(x.asked.length, 1);
  x = await run(person('someone-else'), person('olivierattia')); // another person of that name: asked again by profile
  assert.equal(x.r.email, 'olivierattia@x.com'); assert.equal(x.r.linkedin_url, 'https://www.linkedin.com/in/olivierattia'); assert.equal(x.asked[1], 'https://www.linkedin.com/in/olivierattia');
  x = await run(person('someone-else'), null); // never the other person's address
  assert.equal(x.r.email, ''); assert.equal(x.r.li_ok, true);
  x = await run(null, person('olivierattia', { email_status: 'guessed' }));
  assert.equal(x.r.email, ''); assert.equal(x.r.title, 'Founder');
});

test('usual address formats, each confirmed; first initial + last name stays a suggestion', async () => {
  const p = { first: 'David', last: 'Ghesquiere', company: 'Omeros' }, env = { SERPER_API_KEY: 's', MILLIONVERIFIER_API_KEY: 'm' };
  const go = async (site, boxes, x = {}) => { const n = net({ boxes, ...x }), asked = []; return { asked, r: await lookupPerson({ ...env, ...(x.apollo ? { APOLLO_API_KEY: 'a' } : {}) }, x.p || p, { wait, fetchFn: async (u, o) => {
    if (u.includes('millionverifier')) asked.push(new URL(u).searchParams.get('email'));
    if (u.includes('google.serper.dev/search') && !JSON.parse(o.body).q.startsWith('site:')) return Response.json({ organic: site });
    return n.f(u, o); } }) }; };
  const omeros = [{ link: 'https://www.omeros.com/', title: 'Omeros Corporation' }];
  let x = await go(omeros, { 'dghesquiere@omeros.com': 'ok' });
  assert.equal(x.r.email, 'dghesquiere@omeros.com'); assert.equal(x.r.email_ok, false); assert.equal(x.r.email_valid, true);
  assert.ok(!x.asked.includes('david@omeros.com'));
  x = await go(omeros, { 'david.ghesquiere@omeros.com': 'catch_all' });
  assert.equal(x.r.email, ''); assert.equal(x.asked.length, 1);
  // the address of the site differs from the name: only its home page title counts, and never a directory
  const m = { first: 'Michelle', last: 'Surprise', company: 'All3media Ameri' }, box = { 'michelle.surprise@all3a.com': 'ok' };
  x = await go([{ link: 'https://www.linkedin.com/', title: 'All3Media America' }, { link: 'https://all3a.com/', title: 'All3Media America | Home' }], box, { p: m });
  assert.equal(x.r.email, 'michelle.surprise@all3a.com'); assert.equal(x.r.email_ok, true);
  x = await go([{ link: 'https://all3a.com/news/x', title: 'All3Media America' }], box, { p: m });
  assert.equal(x.r.email, '');
  // Apollo's address no longer exists: dropped, another format is found
  const a = { first_name: 'David', last_name: 'Ghesquiere', match_confidence: 'high', linkedin_url: 'http://www.linkedin.com/in/dg', email: 'dg@omeros.com', email_status: 'verified', title: '', organization: { name: 'Omeros', primary_domain: 'omeros.com' } };
  x = await go(omeros, { 'david.ghesquiere@omeros.com': 'ok' }, { apollo: a });
  assert.equal(x.r.email, 'david.ghesquiere@omeros.com'); assert.equal(x.r.email_ok, true);
  x = await go(omeros, { 'dg@omeros.com': 'unknown' }, { apollo: a });
  assert.equal(x.r.email, 'dg@omeros.com'); assert.equal(x.r.email_ok, true);
});

test('Apollo switched off: never called, even with its key; Google still finds the profile', async () => {
  const env = makeEnv({ SERPER_API_KEY: 's', APOLLO_API_KEY: 'a', LOOKUP_APOLLO: 'off' }), n = net({ google: [liOL], apollo: { first_name: 'Olivier' } });
  scan(env, 'k1', OL); await runLookups(env, { fetchFn: n.f, wait });
  assert.equal(get(env, 'k1').linkedin_url, 'https://www.linkedin.com/in/olivierattia');
  env.db.prepare("UPDATE contacts SET lookup = 'pending', lookup_at = '', lookup_data = ? WHERE id = 'k1'").run(JSON.stringify({ picked: true, linkedin_url: 'https://www.linkedin.com/in/olivierattia', people: [] }));
  await runLookups(env, { fetchFn: n.f, wait });
  assert.ok(!['pending', 'working'].includes(get(env, 'k1').lookup)); assert.ok(!n.urls.some(u => u.includes('apollo')));
  assert.equal(lookupOnScan({ APOLLO_API_KEY: 'a', LOOKUP_APOLLO: 'off' }, { name: 'A B', company: 'C' }), null);
});
