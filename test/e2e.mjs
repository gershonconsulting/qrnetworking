// End-to-end check against a running worker: `npm run dev` (APP_PASSWORD=test-owner-pass in .dev.vars), then `npm run e2e`.
// Users sign in with LinkedIn only, so the test signs their session cookie itself (the callback is covered in auth.test.mjs).
// Uses a fresh random email each run, so it can be repeated on the same local database.
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const OWNER_PW = process.env.OWNER_PW || 'test-owner-pass';
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name, extra); } };

function agent() {
  const jar = {};
  const req = async function (path, { method = 'GET', form, json, multipart, headers = {} } = {}) {
    const h = { ...headers, cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
    let body;
    if (form) { body = new URLSearchParams(form); h['content-type'] = 'application/x-www-form-urlencoded'; }
    if (json) { body = JSON.stringify(json); h['content-type'] = 'application/json'; }
    if (multipart) body = multipart;
    const r = await fetch(BASE + path, { method, headers: h, body, redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const text = await r.text();
    return { status: r.status, loc: r.headers.get('location') || '', text, type: r.headers.get('content-type') || '' };
  };
  req.signInAs = async id => {
    const body = `${id}-1-${Math.floor(Date.now() / 1000) + 3600}`;
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(OWNER_PW), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    jar.qn_s = body + '.' + Buffer.from(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(body))).toString('hex');
  };
  return req;
}
const idOf = (page, mail) => (page.split(mail)[1]?.match(/\/app\/admin\/users\/(u[a-z0-9]+)/) || [])[1];

const owner = agent(), member = agent(), anon = agent();
let r;

console.log('public pages');
r = await anon('/'); ok(r.status === 200 && r.text.includes('<b>QRNetworking</b>') && r.text.includes('by Gershon.AI') && r.text.includes('Upload your participants'), 'homepage with brand and QR');
r = await anon('/privacy'); ok(r.status === 200 && r.text.includes('Privacy Policy'), 'privacy page');
r = await anon('/PrivacyPolicy'); ok(r.status === 200 && r.text.includes('Privacy Policy') && r.text.includes('participant lists'), '/PrivacyPolicy serves the policy');
r = await anon('/pricing'); ok(r.status === 200 && r.text.includes('$99') && r.text.includes('$249') && r.text.includes('$599') && r.text.includes('Up to <b>25</b>'), 'pricing page');
r = await anon('/terms'); ok(r.status === 200, 'terms page');
r = await anon('/c/demo'); ok(r.status === 200 && r.text.includes('Alex Morgan'), 'demo card');
r = await anon('/app'); ok(r.status === 303 && r.loc.startsWith('/login'), '/app needs sign-in');
r = await anon('/c/nonexistent1'); ok(r.status === 404, 'unknown card 404');
r = await anon('/'); ok(/class="gscan" href="\/scan"/.test(r.text) && r.text.includes('Scan<br>Badge'), 'homepage has the big Scan Badge button');
r = await anon('/login'); ok(r.status === 200 && r.text.includes('Continue with LinkedIn') && !r.text.includes('type="password"') && !r.text.includes('name="email"'), 'LinkedIn is the only way to register or sign in');
for (const p of ['/', '/scan', '/login', '/pricing', '/privacy', '/terms', '/c/demo', '/introductions/stop']) { r = await anon(p); ok(/<b>QRNetworking\.com is not associated with CES®\.<\/b>[^<]*not affiliated with[^<]*Consumer Technology Association[^<]*<\/p>\s*<\/footer>\s*<\/body>/.test(r.text), 'independence notice ends ' + p); }
r = await anon('/scan?event=CES%202027'); ok(r.status === 200 && r.text.includes('data-mode="guest"') && r.text.includes('type="hidden" name="event" id="ev" value="CES 2027"') && !r.text.includes('Event you are at') && r.text.includes('next=%2Fapp%2Fclaim'), 'scanner is open without an account');
for (const p of ['/', '/scan', '/login']) { r = await anon(p); ok(r.text.includes('Forgot your LinkedIn password?'), 'password help on ' + p); }
r = await anon('/scanner.js'); ok(r.status === 200 && r.type.includes('javascript'), 'scanner script served'); r = await anon('/jsqr-1.4.0.js'); ok(r.status === 200, 'QR reader served from our own domain');
r = await anon('/app/claim', { method: 'POST', headers: { 'content-type': 'application/json' } }); ok(r.status === 303 && r.loc.startsWith('/login'), 'saving scans needs registration');
r = await anon('/login/owner', { method: 'POST', form: { password: 'wrong' } }); ok(r.status === 401, 'wrong owner password refused');
r = await anon('/login/owner', { method: 'POST', form: { password: OWNER_PW }, headers: { origin: 'https://evil.example' } }); ok(r.status === 403, 'cross-site POST refused');

console.log('visitors without an account');
const visitor = agent(), hitJson = n => visitor('/hit', { method: 'POST', json: { n, path: '/scan', utm: 'e2e' }, headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Version/18.1 Mobile Safari/604.1' } });
r = await visitor('/scan'); ok(r.text.includes('/visit.js') && r.text.includes('under Nevada law'), 'scan page counts the visit and names Nevada law');
r = await hitJson(0); ok(r.status === 200, 'visit recorded'); r = await hitJson(1); ok(r.status === 200, 'first scan recorded');
r = await anon('/terms'); ok(r.text.includes('State of Nevada'), 'terms: Nevada law'); r = await anon('/privacy'); ok(r.text.includes('NRS 603A'), 'privacy: Nevada section');

console.log('owner + admin');
r = await owner('/login/owner', { method: 'POST', form: { password: OWNER_PW } }); ok(r.status === 303 && r.loc === '/app', 'owner signs in');
r = await owner('/app'); ok(r.status === 200 && r.text.includes('My QR card'), 'owner home');
const email = `m${Date.now()}@example.com`;
r = await owner('/app/admin/users', { method: 'POST', form: { name: 'Mia Member', email, title: 'Buyer', company: 'Acme', role: 'member' } });
ok(r.status === 303 && r.loc.includes('LinkedIn'), 'admin creates user, who signs in with LinkedIn');
r = await owner('/app/admin'); ok(r.text.includes('Campaign: e2e') && r.text.includes('iPhone, Safari') && !r.text.includes('undefined'), 'Users page shows the visitor'); const memberId = idOf(r.text, email); ok(memberId && !r.text.includes('Reset password'), 'new user listed, no password actions');
r = await owner('/app/admin/users', { method: 'POST', form: { name: 'Dup', email, role: 'member' } }); ok(r.status === 303 && r.loc.includes('already'), 'duplicate email refused');

r = await owner('/app/events', { method: 'POST', form: { name: 'Test Expo 2027', starts_on: '2027-01-06', venue: 'Las Vegas', host_company: 'Northwind Inc.', host_first_name: 'Nora', host_last_name: 'North', host_website: 'www.northwind.test', host_linkedin: 'linkedin.com/company/northwind' } });
const eventId = (r.loc.match(/\/app\/events\/(e[a-z0-9]+)/) || [])[1];
ok(eventId, 'event created');
r = await owner(`/app/events/${eventId}/attendees`, { method: 'POST', form: { first_name: 'Sam', last_name: 'Speaker', title: 'CTO', company: 'Globex', email: 'sam@globex.test', linkedin_url: 'linkedin.com/in/samspeaker', category: 'Exhibitor' } });
ok(r.status === 303 && r.loc.includes('Added'), 'attendee added');
r = await owner(`/app/events/${eventId}/import`, { method: 'POST', form: { csv: 'Name,Title,Company,Email,LinkedIn,Category\nAna Silva,CEO,"Foo, Ltd",ana@foo.test,https://www.linkedin.com/in/anasilva,Exhibitor\nBo Chen,Engineer,Initech,,,\n' } });
ok(r.loc.includes('Imported%202%20attendees'), 'CSV import of 2 attendees', r.loc);
r = await owner(`/app/events/${eventId}`);
ok(r.text.includes('Ana Silva') && r.text.includes('Foo, Ltd') && r.text.includes('Sam Speaker'), 'event page lists attendees');
const tokens = [...r.text.matchAll(/\/app\/badge\/([a-z0-9]+)/g)].map(m => m[1]);
ok(tokens.length === 3, '3 badge links');
r = await owner(`/app/events/${eventId}/badges`); ok(r.status === 200 && (r.text.match(/class="bdg /g) || []).length === 3 && r.text.includes('EXHIBITOR'), 'badge sheet with 3 badges');
r = await owner(`/app/events/${eventId}`); ok(r.text.includes('Hosted by <b>Northwind Inc.</b>') && r.text.includes('contact Nora North') && r.text.includes('>northwind.test</a>') && r.text.includes('https://linkedin.com/company/northwind'), 'host company, contact, domain, LinkedIn page shown');
r = await owner(`/app/events/${eventId}`, { method: 'POST', form: { name: 'Test Expo 2027', host_company: 'Northwind Inc.', host_linkedin: 'https://example.com/x' } }); ok(r.loc.includes('LinkedIn'), 'non-LinkedIn company page refused');
r = await owner(`/app/events/${eventId}`, { method: 'POST', form: { name: 'Test Expo 2027', venue: 'Las Vegas', host_company: 'Northwind Inc.', host_website: 'northwind.test' } }); ok(r.loc.includes('saved'), 'event details edited');
r = await owner('/app/manage'); ok(r.status === 200 && r.text.includes('Event manager dashboard') && r.text.includes('Test Expo 2027') && r.text.includes('Badge scans'), 'event manager dashboard');
r = await owner('/app'); ok(r.text.includes('As a user') && r.text.includes('As event manager'), 'user dashboard with mode switch');
r = await owner(`/app/events/${eventId}/badges`); ok(r.text.includes('class="bdg flabel6"') && r.text.includes('class="fn">Sam<') && r.text.includes('class="ln">Speaker<'), 'label badge, first name on its own line');
{ const fd = new FormData(); for (const [k, v] of Object.entries({ name: 'Test Expo 2027', venue: 'Las Vegas', host_company: 'Northwind Inc.', host_website: 'northwind.test', color: '#0A66C2', badge_format: '4x6' })) fd.append(k, v);
  fd.append('logo', new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>'], { type: 'image/svg+xml' }), 'logo.svg');
  r = await owner(`/app/events/${eventId}`, { method: 'POST', multipart: fd }); ok(r.loc.includes('saved'), 'badge design saved with logo upload', r.loc); }
r = await owner(`/app/events/${eventId}/badges`); ok(r.text.includes('class="bdg flabel6"') && r.text.includes('--c:#0A66C2') && r.text.includes('src="data:image/svg+xml;base64,'), 'badges use the label format, colour and logo');
r = await owner(`/app/events/${eventId}/preview`); ok((r.text.match(/class="page"/g) || []).length === 1 && (r.text.match(/class="bdg flabel6"/g) || []).length === 4 && r.text.includes('SPONSOR'), 'badge preview with 4 categories');
{ const fd = new FormData(); fd.append('name', 'Test Expo 2027'); fd.append('badge_format', 'cr80'); fd.append('logo', new Blob(['x'], { type: 'text/html' }), 'x.html');
  r = await owner(`/app/events/${eventId}`, { method: 'POST', multipart: fd }); ok(r.loc.includes('PNG'), 'non-image logo refused'); }
r = await owner('/app/events', { method: 'POST', form: { name: 'Promo Fest', promo_code: 'nope' } }); ok(r.loc.includes('not%20valid'), 'invalid promotional code refused');
r = await owner('/app/events', { method: 'POST', form: { name: 'Promo Fest', promo_code: ' gershonfriend ' } }); ok(r.loc.includes('GERSHONFRIEND') && r.loc.includes('free'), 'GERSHONFRIEND makes the event free');
r = await owner('/app/admin/promo', { method: 'POST', form: { action: 'add', code: 'vip50', percent_off: '50', label: 'test' } }); ok(r.loc.includes('VIP50'), 'admin adds a code');
r = await owner('/app/admin/promo', { method: 'POST', form: { action: 'off', code: 'VIP50' } });
r = await owner('/app/events', { method: 'POST', form: { name: 'Promo Fest 2', promo_code: 'VIP50' } }); ok(r.loc.includes('not%20valid'), 'turned-off code refused');
r = await owner('/app/admin'); ok(r.text.includes('GERSHONFRIEND') && r.text.includes('Promotional codes'), 'codes listed in admin');
r = await owner(`/app/events/${eventId}/attendees.csv`); ok(r.type.includes('text/csv') && r.text.includes('Badge link'), 'attendees CSV');

console.log('staff');
const staff = agent(), semail = `s${Date.now()}@example.com`;
r = await owner('/app/admin/users', { method: 'POST', form: { name: 'Stu Staff', email: semail, role: 'staff' } });
ok(r.status === 303 && r.loc.includes('LinkedIn'), 'admin adds a staff member');
r = await owner('/app/admin'); ok(r.text.includes(semail) && r.text.includes('>Staff</span>'), 'staff shown in users');
await staff.signInAs(idOf(r.text, semail));
r = await staff('/app/events'); ok(r.status === 200 && r.text.includes('Test Expo 2027'), 'staff sees every event');
r = await staff(`/app/events/${eventId}/attendees`, { method: 'POST', form: { name: 'Stella Staffadded', category: 'Staff' } }); ok(r.loc.includes('Added'), 'staff adds a participant');
r = await staff(`/app/events/${eventId}/badges`); ok((r.text.match(/class="bdg /g) || []).length === 4, 'staff prints badges');
r = await staff(`/app/events/${eventId}`); ok(!r.text.includes('Delete event'), 'staff has no delete-event button');
r = await staff(`/app/events/${eventId}/delete`, { method: 'POST' }); ok(r.status === 403, 'staff cannot delete the event');
r = await staff('/app/admin'); ok(r.status === 403, 'staff cannot open users');

console.log('member');
await member.signInAs(memberId);
r = await member('/app'); ok(r.status === 200, 'member home');
r = await member('/login'); ok(r.status === 303 && r.loc === '/app', 'signed-in user skips the login page');
r = await member('/app/profile', { method: 'POST', form: { what: 'card', name: 'Mia Member', title: 'Head of Buying', company: 'Acme', linkedin_url: 'miamember' } }); ok(r.loc.includes('Card%20saved'), 'card saved');
r = await member('/app/profile', { method: 'POST', form: { what: 'card', name: 'Mia', linkedin_url: 'https://example.com/x' } }); ok(r.loc.includes('LinkedIn%20URL'), 'bad LinkedIn URL refused');
r = await member('/app/events'); ok(r.status === 200 && !r.text.includes('Test Expo 2027'), 'member opens own events, not others');
r = await member('/app/manage'); ok(r.status === 200 && !r.text.includes('Test Expo 2027') && r.text.includes('No events yet'), 'member manager dashboard shows only own events');
r = await member(`/app/events/${eventId}`); ok(r.status === 403, 'member cannot open another organizer event');
r = await member(`/app/badge/${tokens[0]}`); ok(r.status === 403, 'member cannot print another organizer badge');
r = await member('/app/events', { method: 'POST', form: { name: 'Mia Meetup' } });
const myEv = (r.loc.match(/\/app\/events\/(e[a-z0-9]+)/) || [])[1]; ok(myEv, 'member creates own event');
r = await member(`/app/events/${myEv}/import`, { method: 'POST', form: { csv: 'First name,Last name,Company,Category\nZed,Zero,Zeta,sponsor\nYan,Yu,Ypsi,Speaker\n' } });
r = await member(`/app/events/${myEv}/badges`); ok((r.text.match(/class="bdg /g) || []).length === 2 && r.text.includes('SPONSOR') && !r.text.includes('SPEAKER'), 'own badges; unknown category becomes Attendee');
r = await owner(`/app/events/${myEv}`); ok(r.status === 200, 'admin sees every event');
r = await member('/app/admin'); ok(r.status === 403, 'member cannot open admin');

console.log('scan + contacts');
r = await member('/app/scan', { method: 'POST', form: { raw: `${BASE}/c/${tokens[0]}` } });
const c1 = (r.loc.match(/\/app\/contacts\/(k[a-z0-9]+)/) || [])[1];
ok(c1, 'scan own-format badge saves contact');
r = await member('/app/scan', { method: 'POST', form: { raw: `https://www.qrnetworking.com/c/${tokens[0]}` } });
ok(r.loc.includes(c1), 'scanning the same badge again does not duplicate');
r = await member('/app/scan', { method: 'POST', form: { event: 'Harbor Gala 2027', raw: 'BEGIN:VCARD\nVERSION:3.0\nFN:Val Card\nORG:Vandelay\nEMAIL:val@vandelay.test\nEND:VCARD' } });
const c2 = (r.loc.match(/\/app\/contacts\/(k[a-z0-9]+)/) || [])[1]; ok(c2, 'scan vCard saves contact');
r = await member(r.loc); ok(r.text.includes('class="okpop go"'), 'green check after a scan');
r = await member('/app/scan', { method: 'POST', form: { raw: `${BASE}/c/gonebadge99` } }); ok(!r.loc.includes('ok=1'), 'no green check when nothing was saved');
r = await member(`/app/contacts/${c2}`); ok(r.text.includes('type="hidden" name="event_name" value="CES 2027"') && !r.text.includes('Event where you met'), 'scan is saved under the live event, no event field');
r = await member('/app/scan', { method: 'POST', form: { manual: 'XYZ-BADGE-000123' } }); ok(/\/app\/contacts\/k/.test(r.loc), 'unknown QR text saved for editing');
r = await member(`/app/contacts/${c2}`, { method: 'POST', form: { name: 'Val Card', company: 'Vandelay', notes: 'Met at booth 12', event_name: 'Harbor Gala 2027', email: 'val@vandelay.test' } }); ok(r.loc.includes('Saved'), 'contact edited');
r = await member(`/app/contacts/${c2}`); ok(r.text.includes('Met%20at%20Harbor%20Gala%202027') && r.text.includes('value="Harbor Gala 2027"'), 'free-text event on contact and in follow-up');
r = await member('/app/scan'); ok(r.text.includes('type="hidden" name="event" id="ev" value="CES 2027"') && !r.text.includes('Event you are at'), 'scanner does not ask for the event');
r = await member('/app/contacts?q=booth'); ok(r.text.includes('Val Card') && !r.text.includes('Ana Silva') && !r.text.includes('Sam Speaker'), 'search by notes');
r = await member('/app/contacts.csv'); ok(r.text.includes('Met at booth 12') && r.text.split('\r\n').length >= 4, 'contacts CSV');
r = await member('/app/contacts.vcf'); ok((r.text.match(/BEGIN:VCARD/g) || []).length === 3, 'contacts vCards');
r = await owner(`/app/contacts/${c2}`); ok(r.status === 404, 'other users cannot see my contacts');
r = await member(`/app/contacts/${c2}`, { method: 'POST', form: { delete: '1' } }); ok(r.loc.includes('deleted'), 'contact deleted');

console.log('scans made before registering');
const guest = agent(), gemail = `g${Date.now()}@example.com`;
await owner('/app/admin/users', { method: 'POST', form: { name: 'Gil Guest', email: gemail, role: 'member' } });
await guest.signInAs(idOf((await owner('/app/admin')).text, gemail));
const claim = async scans => JSON.parse((await guest('/app/claim', { method: 'POST', json: { scans } })).text);
const ces = { raw: 'https://l4e.us/AKL/19645/LOVELACE/ADA/ANALYTICAL-ENGINES', event: 'CES 2027' };
let cl = await claim([ces, { raw: `${BASE}/c/${tokens[0]}`, event: 'CES 2027' }, { raw: 'https://www.qrnetworking.com/c/gonebadge99' }, { raw: '' }]);
ok(cl.done === 4 && !cl.limit, 'earlier scans are taken in, bad ones skipped', JSON.stringify(cl));
cl = await claim([ces]); ok(cl.done === 1, 'retry accepted');
r = await guest('/app/contacts'); ok((r.text.match(/Ada Lovelace/g) || []).length === 1 && r.text.includes('Analytical Engines') && r.text.includes('CES 2027') && r.text.includes('2 contacts'), 'visitor sees earlier scans once registered, without duplicates');
r = await guest('/scan'); ok(r.status === 303 && r.loc === '/app/scan', 'registered visitor goes to the full scanner');

console.log('introduction emails (needs INTRO_EMAILS=auto + dummy RESEND_API_KEY and OPENAI_API_KEY in .dev.vars)');
r = await guest('/app/contacts'); ok(r.text.includes('waiting for your company and LinkedIn profile'), 'asked to complete the card first');
await guest('/app/profile', { method: 'POST', form: { what: 'card', name: 'Gil Guest', title: 'Buyer', company: 'Guestco', linkedin_url: 'gilguest' } });
r = await guest('/app/contacts'); ok(r.text.includes('no email address on the badge'), 'told that a badge has no email address');
const cAda = (r.text.match(/\/app\/contacts\/(k[a-z0-9]+)"><b>Ada Lovelace/) || [])[1];
r = await guest(`/app/contacts/${cAda}`); ok(r.text.includes('Introduction email') && r.text.includes('The badge has no email address'), 'contact page asks for the email');
await guest(`/app/contacts/${cAda}`, { method: 'POST', form: { name: 'Ada Lovelace', company: 'Analytical Engines', email: 'ada@engines.test', event_name: 'CES 2027' } });
r = await guest(`/app/contacts/${cAda}`); ok(r.text.includes('in a few minutes'), 'introduction goes out once the email is there');
await guest(`/app/contacts/${cAda}/intro`, { method: 'POST', form: { do: 'skip' } });
r = await guest(`/app/contacts/${cAda}`); ok(r.text.includes('No introduction email for this contact'), 'scanner can stop it');
r = await member(`/app/contacts/${cAda}/intro`, { method: 'POST', form: { do: 'send' } }); r = await guest(`/app/contacts/${cAda}`); ok(r.text.includes('No introduction email for this contact'), 'other users cannot start it');
r = await owner('/app/admin'); ok(r.text.includes('New users from introduction emails'), 'admin sees the introduction counts');
r = await anon('/hi/' + '0'.repeat(20)); ok(r.status === 303 && r.loc === '/scan', 'invitation link opens the scanner');
r = await anon('/introductions/stop'); ok(r.status === 200 && r.text.includes('Stop introductions'), 'opt-out page');
r = await anon('/introductions/stop', { method: 'POST', form: { email: 'nomore@x.test' } }); ok(r.status === 200 && r.text.includes('Done'), 'opt-out saved');

const l4e = who => guest('/app/scan', { method: 'POST', form: { raw: 'https://l4e.us/AKL/19645/' + who } });
r = await l4e('GUEST/GIL/GUESTCO'); ok(r.loc.startsWith('/app/scan?e=') && r.loc.includes('your%20own%20badge'), 'own show badge refused', r.loc);
r = await l4e('HOPPER/GRACE/NAVY'); const g1 = r.loc.split('?')[0]; r = await l4e('HOPPER/GRACE/NAVY'); ok(r.loc.startsWith(g1 + '?') && r.loc.includes('already'), 'same badge again opens the same contact', r.loc);

console.log('points + rank');
const mine = async who => ((await who('/app')).text.match(/(?:You are|You would be) #(\d+) using this app, with (\d+) scans?/) || []).slice(1).map(Number);
let [rk, n0] = await mine(guest); ok(rk >= 1 && n0 === 3, 'guest has a rank; scans from before registering count, pasted ones apart', `#${rk} ${n0}`);
r = await l4e('HOPPER/GRACE/NAVY'); ok(!r.loc.includes('points'), 'same badge gives no more points', r.loc);
r = await guest('/app/scan', { method: 'POST', form: { manual: 'https://l4e.us/AKL/19645/TURING/ALAN/BLETCHLEY' } }); ok(/contacts\/k/.test(r.loc) && !r.loc.includes('points'), 'pasted badge is saved but gives no points');
await claim([{ raw: 'https://l4e.us/AKL/19645/CURIE/MARIE/RADIUM', typed: true }]); ok((await mine(guest))[1] === 3, 'badge pasted before registering gives no points');
r = await l4e('NOETHER/EMMY/ALGEBRA'); ok(r.loc.includes('10%20points') && r.loc.includes('with%204%20scans'), 'points and rank shown after a scan', r.loc);
await guest(r.loc.split('?')[0], { method: 'POST', form: { delete: '1' } }); r = await l4e('NOETHER/EMMY/ALGEBRA'); ok(!r.loc.includes('points') && (await mine(guest))[1] === 4, 'deleting and scanning again gives nothing');
await guest('/app/scan', { method: 'POST', form: { raw: 'BEGIN:VCARD\nVERSION:3.0\nFN:Not A Badge\nEND:VCARD' } }); ok((await mine(guest))[1] === 4, 'other QR codes give no points');
r = await guest('/app/events', { method: 'POST', form: { name: 'Gil Own' } }); const gev = r.loc.match(/events\/(e[a-z0-9]+)/)[1];
await guest(`/app/events/${gev}/import`, { method: 'POST', form: { csv: 'Name,Company\nMade Up,Fake\n' } });
const fake = (await guest(`/app/events/${gev}`)).text.match(/\/app\/badge\/([a-z0-9]+)/)[1];
r = await guest('/app/scan', { method: 'POST', form: { raw: `${BASE}/c/${fake}` } }); ok(/contacts\/k/.test(r.loc) && (await mine(guest))[1] === 4, 'badges of your own event give no points');
await guest(`/c/${fake}/save`, { method: 'POST' }); ok((await mine(guest))[1] === 4, 'not from the card page either');
r = await owner('/app/admin'); ok(r.text.includes('Top scanners') && r.text.includes('Found by search') && r.text.includes(gemail), 'admin sees the top scanners');
r = await guest('/app'); ok(!r.text.includes(gemail.replace('g', 'm')), 'no other names beside my rank');
{ const on = process.env.CONTEST === 'on'; r = await anon('/prize'); ok(on ? r.status === 200 && r.text.includes('No purchase necessary') : r.status === 404, on ? 'prize rules page' : 'prize rules hidden');
  r = await anon('/scan'); ok(r.text.includes('id="prize"') === on, on ? 'prize shown on the scanner' : 'prize not announced'); }

console.log('email + LinkedIn search (needs dummy SERPER_API_KEY in .dev.vars; no real service is reached)');
r = await guest(g1); ok(r.text.includes('Looking for the email address') || r.text.includes('Nothing reliable was found'), 'search starts with the scan');
r = await guest(g1 + '/lookup'); ok(r.status === 200 && 'busy' in JSON.parse(r.text), 'page can ask if the search is done');
r = await member(g1 + '/lookup'); ok(r.status === 404, 'other users cannot see it', r.status);
r = await guest('/app/scan', { method: 'POST', form: { raw: 'https://l4e.us/AKL/TEST09/GUEST/GIL/GUESTCO' } }); ok(r.loc.startsWith('/app/contacts/'), 'test badge accepted, even with the own name', r.loc);
r = await guest(r.loc); ok(!r.text.includes('goes to both of you'), 'test badge is never introduced automatically');

console.log('card pages + LinkedIn');
r = await anon(`/c/${tokens[0]}`); ok(r.status === 200 && r.text.includes('Badge scanned') && r.text.includes('Register with LinkedIn') && !/ana|silva|foo, ltd/i.test(r.text.replace(tokens[0], '')), 'without an account a badge shows no name, company or link');
r = await anon(`/c/${tokens[0]}.vcf`); ok(r.status === 303 && r.loc === `/c/${tokens[0]}`, 'no contact file without an account');
r = await owner(`/c/${tokens[0]}`); ok(r.status === 200 && r.text.includes('linkedin.com/in/anasilva') && r.text.includes('Connect on LinkedIn'), 'registered people see the card with LinkedIn connect');
r = await owner(`/c/${tokens[1]}`); ok(r.text.includes('Find on LinkedIn') && r.text.includes('search/results/people'), 'card without LinkedIn offers LinkedIn search');
r = await owner(`/c/${tokens[1]}.vcf`); ok(r.type.includes('vcard') && r.text.includes('BEGIN:VCARD'), 'card vCard download');
r = await member(`/c/${tokens[1]}/save`, { method: 'POST' }); ok(r.status === 303 && r.loc.includes('/app/contacts/'), 'save from card page');
r = await member(`/c/${tokens[1]}`); ok(r.text.includes('Saved to your contacts'), 'card shows saved state');
r = await anon('/auth/linkedin'); ok(r.status === 302 && r.loc.startsWith('https://www.linkedin.com/oauth/v2/authorization') && r.loc.includes('client_id=786zlf9s8q5jt6') && r.loc.includes('scope=openid+profile+email'), 'LinkedIn redirect');
r = await anon('/callback?code=x&state=forged.sig'); ok(r.status === 303 && r.loc.includes('expired'), 'forged LinkedIn state refused');

console.log('admin actions');
r = await owner('/app/admin');
ok(r.text.includes(email), 'admin sees new user');

console.log('individual plan (needs PAYMENTS_TEST=1 + STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET=whsec_localtest in .dev.vars)');
const WH = process.env.WH_SECRET || 'whsec_localtest';
r = await anon('/pricing'); ok(r.text.includes('id="individuals"') && r.text.includes('Show Pass') && r.text.includes('$25') && r.text.includes('$69') && r.text.includes('$79'), 'pricing shows individual plans');
r = await member('/app/plan'); ok(r.status === 200 && r.text.includes('18 of 20 contacts left'), 'event badges do not count (2 of 20 used)', (r.text.match(/\d+ of \d+ contacts left/) || [])[0]);
for (let i = 0; i < 18; i++) await member('/app/scan', { method: 'POST', form: { raw: `BEGIN:VCARD\nVERSION:3.0\nFN:Bulk Person ${i}\nEND:VCARD` } });
r = await member('/app/scan', { method: 'POST', form: { raw: 'BEGIN:VCARD\nVERSION:3.0\nFN:One Too Many\nEND:VCARD' } }); ok(r.loc.startsWith('/app/plan?e='), 'contact 21 blocked, sent to My plan');
r = await member(`/c/${tokens[2]}/save`, { method: 'POST' }); ok(r.loc.includes('/app/contacts/'), 'event badge still saves after the free contacts');
const whook = async (body, sigSecret = WH) => {
  const t = Math.floor(Date.now() / 1000), k = await crypto.subtle.importKey('raw', new TextEncoder().encode(sigSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(t + '.' + body)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return fetch(BASE + '/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${sig}`, 'content-type': 'application/json' }, body });
};
const paid = (id, product) => JSON.stringify({ type: 'checkout.session.completed', data: { object: { id, payment_status: 'paid', client_reference_id: memberId, metadata: { user_id: memberId, product }, amount_total: 2500, currency: 'usd' } } });
const sess = 'cs_test_' + Date.now();
ok((await whook(paid(sess, 'pack50'), 'wrong')).status === 400, 'webhook with bad signature refused');
ok((await whook(paid(sess, 'pack50'))).status === 200, 'webhook accepted');
ok((await whook(paid(sess, 'pack50'))).status === 200, 'webhook retry accepted');
r = await member('/app/plan'); ok(r.text.includes('50 of 70 contacts left'), 'pack of 50 added once (retry ignored)', (r.text.match(/\d+ of \d+ contacts left/) || [])[0]);
r = await member('/app/scan', { method: 'POST', form: { raw: 'BEGIN:VCARD\nVERSION:3.0\nFN:Now Allowed\nEND:VCARD' } }); ok(r.loc.includes('/app/contacts/'), 'scanning works again after the pack');
await whook(paid(sess + 'p', 'pass7'));
r = await member('/app/plan'); ok(r.text.includes('Show Pass: unlimited until'), 'Show Pass active');

console.log('event plans');
const many = n => 'Name,Company\n' + Array.from({ length: n }, (_, i) => `Guest ${i},Co ${i}`).join('\n');
r = await member(`/app/events/${myEv}`); ok(r.text.includes('Free plan · 2 of 25 participants'), 'event shows Free plan and count');
r = await member(`/app/events/${myEv}/import`, { method: 'POST', form: { csv: many(24) } }); ok(r.loc.startsWith(`/app/events/${myEv}/plan?e=`), 'import past 25 sent to event plan');
r = await member(`/app/events/${myEv}/plan`); ok(r.status === 200 && r.text.includes('Event 100') && r.text.includes('$99') && r.text.includes('$599'), 'event plan page with upgrades');
r = await member(`/app/events/${myEv}/plan`, { method: 'POST', form: { plan: 'free' } }); ok(r.loc.includes('bigger'), 'cannot downgrade');
const evPaid = (id, plan) => JSON.stringify({ type: 'checkout.session.completed', data: { object: { id, payment_status: 'paid', client_reference_id: memberId, metadata: { user_id: memberId, event_id: myEv, plan }, amount_total: 9900, currency: 'usd' } } });
ok((await whook(evPaid('cs_ev_' + Date.now(), 'p100'))).status === 200, 'event plan webhook accepted');
r = await member(`/app/events/${myEv}`); ok(r.text.includes('Event 100 plan · 2 of 100'), 'event upgraded to Event 100');
r = await member(`/app/events/${myEv}/import`, { method: 'POST', form: { csv: many(24) } }); ok(r.loc.includes('Imported%2024'), 'import works after upgrade');
r = await member(`/app/events/${myEv}/plan`); ok(r.text.includes('$150') && r.text.includes('$500'), 'upgrade pays the difference');
r = await owner('/app/events'); const promoEv = (r.text.match(/href="\/app\/events\/(e[a-z0-9]+)"><b>Promo Fest/) || [])[1];
r = await owner(`/app/events/${promoEv}`); ok(r.text.includes('Event 1,000 plan'), 'GERSHONFRIEND event is on the largest plan');
r = await owner(`/app/admin/users/${memberId}`, { method: 'POST', form: { action: 'deactivate' } }); ok(r.loc.includes('deactivated'), 'deactivate user');
r = await member('/app'); ok(r.status === 303 && r.loc.startsWith('/login'), 'deactivated user signed out');
r = await owner(`/app/admin/users/${memberId}`, { method: 'POST', form: { action: 'activate' } }); ok(r.loc.includes('active'), 'reactivate');
r = await owner(`/app/events/${eventId}/delete`, { method: 'POST' }); ok(r.loc.includes('deleted'), 'event deleted');
r = await anon(`/c/${tokens[0]}`); ok(r.status === 404, 'badge of deleted event is gone');
r = await owner(`/app/admin/users/${memberId}`, { method: 'POST', form: { action: 'delete' } }); ok(r.loc.includes('deleted'), 'user deleted');
r = await owner('/app'); ok(r.text.includes('class="mout" href="/logout"'), 'sign out link for phones');
r = await owner('/logout'); ok(r.status === 303, 'sign out');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
