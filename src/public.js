// Public pages: homepage, privacy, terms, and the card page a badge QR opens.
import { esc, html } from './lib.js';
import { okPop, publicPage, page, avatar, LOGO, noticeHtml } from './ui.js';
import { qrSvg, linkedInSearchUrl } from './cards.js';
import { LI_ICON, LI_HELP, LI_FORGOT } from './auth.js';
import { scannerBox, guestScans, SCANNER_JS, VISIT_JS } from './app.js';
import { PACKS as INDIV } from './billing.js'; // individual plan, 2026-12-10

const SCAN_ICON = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>';

// Homepage in the gershon.ai style: night-navy hero with a network of nodes, serif headline, warm horizon, cream body.
export function homePage(user, origin) {
  const big = LOGO.replace('width="28" height="28"', 'width="46" height="46"');
  const step = (n, t, d, tag) => `<div class="gc"><span class="gn">${n}</span><h3>${t}</h3><p>${d}</p><span class="gt">${tag}</span></div>`;
  const cta = user
    ? '<a class="gb2" href="/app/contacts">My contacts →</a>'
    : `<a class="gb2" href="/auth/linkedin?next=%2Fapp%2Fclaim">${LI_ICON} Register with LinkedIn</a><p class="ghelp">${LI_HELP}</p>${LI_FORGOT}`;
  const body = `<div class="gh first">
<svg class="net" viewBox="0 0 1400 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#ffffff" stroke-opacity=".14" fill="none"><path d="M120 170L560 300 780 190 1090 320 1330 210"/><path d="M560 300L700 470 1090 320"/><path d="M780 190L930 90 1330 210"/><path d="M120 170L330 60 780 190"/></g><g fill="#FE4A2E"><circle cx="120" cy="170" r="4"/><circle cx="560" cy="300" r="5"/><circle cx="780" cy="190" r="4"/><circle cx="1090" cy="320" r="6"/><circle cx="1330" cy="210" r="4"/><circle cx="700" cy="470" r="4"/><circle cx="930" cy="90" r="5"/><circle cx="330" cy="60" r="3"/></g></svg>
<nav class="gnav"><a class="gbrand" href="/">${big}<span><b>QRNetworking</b><i>.com</i><small>by Gershon.AI</small></span></a>
<div class="glinks"><a href="#how">How it works</a><a href="#features">Features</a><a href="/pricing">Pricing</a><a href="https://gershon.ai">Gershon.AI</a></div>
${user ? '<a class="gb2 sm" href="/app">Open the app</a>' : '<a class="gb2 sm" href="/login">Sign in</a>'}</nav>
<div class="gcenter"><h1>Every badge becomes a <em>connection.</em></h1>
<a class="gscan" href="${user ? '/app/scan' : '/scan'}">${SCAN_ICON}<span>Scan<br>Badge</span></a>
${user ? '' : '<p>No account needed to scan</p>'}${cta}</div>
<div class="sky"></div></div>
<main class="gbody">
<section id="how"><div class="geye r">How it works</div><h2>Your event, ready in three steps.</h2>
<p class="gsub">No app to install. Organizers and attendees use it from any phone or laptop browser.</p>
<div class="ggrid">${step('01', 'Sign in with LinkedIn', 'Your account and your personal QR card are ready in one click. No password to remember.', 'LinkedIn')}
${step('02', 'Create your event', 'Name, dates, venue and badge colour. Any kind of event, as many as you run.', 'Events')}
${step('03', 'Upload your participants', 'A CSV from Excel or your registration tool. Categories: Attendee, Exhibitor, Sponsor, Staff.', 'CSV · Excel')}</div></section>
<section id="features"><div class="geye r">Then the networking starts</div><h2>Print, scan, connect, follow up.</h2>
<div class="ggrid">${step('04', 'Print the badges', 'Name, company, category and a personal QR code, 4×3 inch, six per letter page.', 'Badges')}
${step('05', 'Scan and connect', 'Scan any badge with the phone camera. Our badges, vCards and most trade-show QR codes are read.', 'Scanner')}
${step('06', 'Follow up and export', 'Notes, a ready follow-up email, and every contact as CSV or vCards for your CRM. Your contacts stay private.', 'CSV · vCard')}</div></section>
<section class="gband"><div><div class="geye r">Running an event soon?</div><h2>Put QRNetworking on every badge.</h2><p>Start on your own in minutes, or let the Gershon.AI team in New York set it up for your trade show or conference.</p></div>
<div class="gbc">${user ? '<a class="gb" href="/app/events">Create your event</a>' : `<a class="gb" href="/auth/linkedin?next=%2Fapp%2Fevents">${LI_ICON} Start with LinkedIn</a>`}<a class="gb2" href="mailto:hello@gershon.ai?subject=QRNetworking%20for%20my%20event">Talk to Gershon.AI →</a></div></section>
</main>
<footer class="gfoot">QRNetworking.com · by <a href="https://gershon.ai">Gershon.AI</a> · Gershon Consulting · New York · <a href="/pricing">Pricing</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="mailto:privacy@qrnetworking.com">Contact</a>${noticeHtml}</footer>`;
  return page({
    title: 'QRNetworking.com by Gershon.AI · Event networking with QR badges',
    bodyClass: 'home',
    head: `<meta name="description" content="Event networking for any event: sign in with LinkedIn, create your event, upload participants, print QR badges, scan and connect.">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400;1,9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${HOME_CSS}</style>${user ? '' : VISIT_JS}`,
    body,
  });
}

// Olivier 2026-12-31: Nevada rules, and people agree to them by using the app.
export const agreeLine = '<p class="small muted" style="text-align:center;margin:14px 0 0">By using QRNetworking you agree to the <a href="/terms">terms</a>, under Nevada law, and the <a href="/privacy">privacy policy</a>.</p>';

// Public scanner: no account needed. The contacts themselves are shown only after registering with LinkedIn.
export function scanPublicPage(event = '', prize = '', live = '') {
  return publicPage({
    title: 'Scan a badge · QRNetworking', head: SCANNER_JS + VISIT_JS,
    body: `<div class="wrap" style="max-width:600px;margin-top:16px"><div class="head"><h1>Scan a badge</h1><p class="sub">Scan as many badges as you like. Then register with LinkedIn to see who you scanned and your rank.</p></div>${prize}${scannerBox({ guest: true, event, live })}${agreeLine}</div>`,
  });
}

// Pricing (Olivier 2026-12-10): per event, by number of participants. One-time payment per event.
export const PLANS = [
  { key: 'free', name: 'Free', price: 0, max: 25, blurb: 'Try it on a meetup or a dinner.' },
  { key: 'p100', name: 'Event 100', price: 99, max: 100, blurb: 'Workshops, seminars, small conferences.', popular: true },
  { key: 'p300', name: 'Event 300', price: 249, max: 300, blurb: 'Conferences and trade-show pavilions.' },
  { key: 'p1000', name: 'Event 1,000', price: 599, max: 1000, blurb: 'Large conferences and trade shows.' },
];

export function pricingPage(user) {
  const big = LOGO.replace('width="28" height="28"', 'width="46" height="46"');
  const start = user ? '/app/events' : '/auth/linkedin?next=%2Fapp%2Fevents';
  const inc = ['Sign in with LinkedIn', 'Participant upload (CSV / Excel)', 'QR badges with your logo and colours', 'Badge scanning from any phone', 'Contacts, follow-up email, CSV and vCard export', 'Event manager dashboard and staff accounts'];
  const card = p => `<div class="pc${p.popular ? ' pop' : ''}">${p.popular ? '<span class="tag">Most popular</span>' : ''}<div class="geye r">${p.name}</div>
<div class="pr">$${p.price}<small>${p.price ? ' per event' : ''}</small></div><div class="pm">Up to <b>${p.max.toLocaleString('en-US')}</b> participants</div><p>${p.blurb}</p>
<a class="${p.popular ? 'gb' : 'gb2 dk'}" href="${start}">${p.price ? 'Create your event' : 'Start free'}</a></div>`;
  const solo = user ? '/app/plan' : '/auth/linkedin?next=%2Fapp%2Fplan';
  const icard = p => `<div class="pc${p.popular ? ' pop' : ''}">${p.popular ? '<span class="tag">Best value</span>' : ''}<div class="geye r">${p.name}</div>
<div class="pr">$${p.price}<small>${p.days ? ` for ${p.days} days` : ' one time'}</small></div><div class="pm">${p.days ? '<b>Unlimited</b> contacts' : `<b>${p.contacts}</b> contacts`}</div><p>${p.blurb}</p>
<a class="${p.popular ? 'gb' : 'gb2 dk'}" href="${solo}">${user ? 'Get it' : 'Start free'}</a></div>`;
  const body = `<div class="gh sm">
<nav class="gnav"><a class="gbrand" href="/">${big}<span><b>QRNetworking</b><i>.com</i><small>by Gershon.AI</small></span></a>
<div class="glinks"><a href="/#how">How it works</a><a href="/#features">Features</a><a href="/pricing">Pricing</a><a href="/pricing#individuals">Individuals</a><a href="https://gershon.ai">Gershon.AI</a></div>
${user ? '<a class="gb sm" href="/app">Open the app</a>' : '<a class="gb sm" href="/login">Sign in</a>'}</nav>
<div class="ghero one"><div><div class="geye">Pricing · per event</div><h1>Simple pricing, <em>per event.</em></h1>
<p class="glead">Pay once per event, based on how many participants you upload. Every plan includes every feature. Attendees never pay. Going to a show on your own? See <a href="#individuals" style="color:#fff;text-decoration:underline">plans for individuals</a>.</p></div></div></div>
<main class="gbody"><section style="padding-top:56px"><div class="pgrid">${PLANS.map(card).join('')}</div>
<div class="pinc"><div><div class="geye r">Included in every plan</div><h2>Everything, for every event.</h2></div><ul>${inc.map(i => `<li>${i}</li>`).join('')}</ul></div>
<p class="gsub" style="max-width:none">More than 1,000 participants, a series of events or a trade-show organizer? <a href="mailto:hello@gershon.ai?subject=QRNetworking%20quote" style="color:#FE1B04">Ask us for a quote</a>. Prices in US dollars. Have a promotional code? Enter it when you create your event.</p></section>
<section id="individuals" style="padding-top:8px"><div class="geye r">For individuals · no event needed</div><h2 class="gh2">Networking at a show that doesn't run QRNetworking?</h2>
<p class="gsub">Scan any badge, vCard or LinkedIn QR with your phone. Your first <b>20 contacts are free</b>. Then pick a pack. Badges from a QRNetworking event are always free and never count.</p>
<div class="pgrid three">${INDIV.map(icard).join('')}</div>
<p class="gsub" style="max-width:none;font-size:14px">One-time payments, no subscription. Packs never expire. Badge formats from NRF and CES (first name, last name, company) are read automatically.</p></section>
<section class="gband"><div><div class="geye r">Start now</div><h2>Events up to 25 participants are free.</h2><p>Sign in with LinkedIn, create your event and print your badges today.</p></div>
<div class="gbc"><a class="gb" href="${start}">${user ? 'Create your event' : `${LI_ICON} Start with LinkedIn`}</a><a class="gb2" href="mailto:hello@gershon.ai?subject=QRNetworking%20for%20my%20event">Talk to Gershon.AI →</a></div></section></main>
<footer class="gfoot">QRNetworking.com · by <a href="https://gershon.ai">Gershon.AI</a> · Gershon Consulting · New York · <a href="/pricing">Pricing</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="mailto:privacy@qrnetworking.com">Contact</a>${noticeHtml}</footer>`;
  return page({
    title: 'Pricing · QRNetworking.com by Gershon.AI',
    bodyClass: 'home',
    head: `<meta name="description" content="QRNetworking pricing per event: free up to 25 participants, $99 up to 100, $249 up to 300, $599 up to 1,000. Individuals: 20 contacts free, then packs from $25.">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400;1,9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${HOME_CSS}${PRICING_CSS}</style>`,
    body,
  });
}

const PRICING_CSS = `
.gh.sm{padding-bottom:56px}.ghero.one{grid-template-columns:minmax(0,1fr);padding-top:40px}
.pgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.pgrid.three{grid-template-columns:repeat(3,minmax(0,1fr));margin:28px 0 18px}.gh2{font-family:Fraunces,Georgia,serif;font-size:36px;font-weight:500;margin:6px 0 10px}
.pc{background:#fff;border:1px solid #E7E4DA;border-radius:18px;padding:28px 24px;display:flex;flex-direction:column;position:relative}
.pc.pop{border:2px solid #FE1B04;box-shadow:0 18px 50px rgba(254,27,4,.12)}
.pc .tag{position:absolute;top:-12px;left:24px;background:#FE1B04;color:#fff;font-size:12px;font-weight:600;padding:4px 12px;border-radius:999px}
.pr{font-family:Fraunces,Georgia,serif;font-size:52px;font-weight:500;line-height:1;margin:6px 0 10px}.pr small{font-family:Inter,sans-serif;font-size:15px;color:#6B7180;font-weight:400}
.pm{font-size:16px;color:#141821}.pc p{color:#3B4252;font-size:15px;line-height:1.5;margin:10px 0 22px;flex:1}
.pc .gb,.pc .gb2{justify-content:center}.gb2.dk{color:#141821!important;border-color:#CFCABC}.gb2.dk:hover{background:#F1EFE7}
.pinc{margin-top:40px;background:#fff;border:1px solid #E7E4DA;border-radius:18px;padding:32px;display:grid;grid-template-columns:.9fr 1.1fr;gap:28px;align-items:center}
.pinc h2{font-size:32px!important}.pinc ul{margin:0;padding:0;list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:12px 24px}
.pinc li{font-size:15px;color:#3B4252;padding-left:26px;position:relative}.pinc li:before{content:'✓';position:absolute;left:0;color:#FE1B04;font-weight:700}
@media (max-width:900px){.pgrid{grid-template-columns:minmax(0,1fr)}.pinc{grid-template-columns:minmax(0,1fr)}.pinc ul{grid-template-columns:minmax(0,1fr)}}
`;

const HOME_CSS = `
body.home{background:#F7F6F1;font-family:Inter,system-ui,sans-serif;color:#141821}
.home a{text-decoration:none}
.gh{position:relative;overflow:hidden;color:#fff;background:linear-gradient(180deg,#0B1020 0%,#151B3A 52%,#3A2236 78%,#B24A2A 100%);padding:0 0 70px}
.net{position:absolute;inset:0;width:100%;height:100%}
.sky{position:absolute;left:0;right:0;bottom:0;height:120px;background:linear-gradient(180deg,rgba(11,16,32,0),rgba(11,16,32,.55));pointer-events:none}
.gnav,.ghero,.gcenter{position:relative;z-index:1}
.gnav{max-width:1160px;margin:0 auto;padding:22px 28px;display:flex;align-items:center;justify-content:space-between;gap:20px}
.gbrand{display:flex;align-items:center;gap:12px;color:#fff}
.gbrand span{display:grid;grid-template-columns:auto auto;align-items:baseline;line-height:1}
.gbrand b{font-size:26px;font-weight:600;letter-spacing:-.02em}.gbrand i{font-style:normal;color:#FE4A2E;font-size:18px;font-weight:600}
.gbrand small{grid-column:1/3;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#E9C46A;margin-top:6px}
.glinks{display:flex;gap:28px;font-size:14px}.glinks a{color:#E6E8EF}.glinks a:hover{color:#fff}
.gb{display:inline-flex;align-items:center;gap:8px;height:46px;padding:0 22px;border-radius:999px;background:#FE1B04;color:#fff!important;font-weight:600;font-size:15px;box-shadow:0 8px 28px rgba(254,27,4,.38);white-space:nowrap}
.gb:hover{background:#E01500}.gb.sm{height:40px;padding:0 18px;font-size:14px}
.gb2{display:inline-flex;align-items:center;height:46px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.45);color:#fff!important;font-weight:500;font-size:15px;white-space:nowrap}
.gb2:hover{background:rgba(255,255,255,.08)}
.ghero{max-width:1160px;margin:0 auto;padding:56px 28px 24px;display:grid;grid-template-columns:1.35fr .65fr;gap:48px;align-items:center}
.gpills{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:22px}
.gpills span{padding:7px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.45);font-size:14px}.gpills .on{background:#FE1B04;border-color:#FE1B04}
.geye{font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#E9C46A;margin-bottom:14px}
.geye.r{color:#FE1B04}
.gh h1{font-family:Fraunces,Georgia,serif;font-weight:500;font-size:74px;line-height:1.02;letter-spacing:-.02em;margin:0}
.gh h1 em{color:#FF5A3C;font-style:italic}
.glead{font-size:18px;line-height:1.6;color:#D9DCE6;max-width:600px;margin:24px 0 30px}
.gctas{display:flex;gap:14px;flex-wrap:wrap}
.gbody{max-width:1160px;margin:0 auto;padding:0 28px}
.gbody section{padding-top:84px}
.gbody h2{font-family:Fraunces,Georgia,serif;font-weight:500;font-size:44px;line-height:1.1;letter-spacing:-.01em;margin:0;max-width:760px}
.gsub{font-size:17px;color:#3B4252;line-height:1.6;margin:14px 0 0;max-width:640px}
.ggrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:34px}
.gc{background:#fff;border:1px solid #E7E4DA;border-radius:16px;padding:26px}
.gn{font-family:'JetBrains Mono',monospace;color:#FE1B04;font-size:13px}
.gc h3{font-family:Fraunces,Georgia,serif;font-weight:500;font-size:23px;margin:14px 0 8px}
.gc p{margin:0 0 16px;color:#3B4252;font-size:15px;line-height:1.55}
.gt{font-family:'JetBrains Mono',monospace;font-size:11px;border:1px solid #DDD9CC;border-radius:999px;padding:4px 10px;color:#3B4252}
.gband{margin-top:96px;background:#0B1020;color:#fff;border-radius:22px;padding:52px 48px!important;display:grid;grid-template-columns:1.3fr .7fr;gap:36px;align-items:center}
.gband h2{color:#fff}.gband p{color:#C9CEDB;font-size:16px;line-height:1.6;margin:16px 0 0}
.gbc{display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.gfoot{text-align:center;color:#6B7180;font-size:13px;padding:72px 20px 40px}.gfoot a{color:#6B7180}
.gb svg,.gb .li{width:18px;height:18px}
.gh.first{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;padding-bottom:0}.gh.first .gnav{width:100%;box-sizing:border-box}
.gcenter{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center;padding:8px 24px 36px}
.gcenter h1{font-size:54px}.gcenter p{margin:0;font-size:17px;color:#D9DCE6}.gcenter .ghelp{font-size:14px;max-width:340px;margin-top:-10px;color:#B9BFCD}.gcenter .forgot{max-width:340px;margin-top:-8px;color:#D9DCE6}.gcenter .gb2{gap:10px}.gcenter .gb2 svg{width:18px;height:18px}.gb2.sm{height:40px;padding:0 18px;font-size:14px}
.gscan{box-sizing:border-box;width:min(76vw,44svh,340px);aspect-ratio:1;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#FE1B04;color:#fff!important;font-size:clamp(24px,8.4vw,38px);font-weight:700;line-height:1.08;letter-spacing:.04em;text-transform:uppercase;box-shadow:0 0 0 12px rgba(254,27,4,.2),0 22px 70px rgba(254,27,4,.5);margin:12px 0}
.gscan svg{width:30%;height:auto}.gscan:hover{background:#E31803}.gscan:active{transform:scale(.98)}.gscan:focus-visible{outline:4px solid #fff;outline-offset:6px}
@media (max-width:374px){.gnav{gap:8px;padding-left:14px;padding-right:14px}.gbrand i{display:none}}
@media (max-width:900px){.gcenter h1{font-size:clamp(28px,9.4vw,42px)}.glinks{display:none}.ghero{grid-template-columns:minmax(0,1fr);padding-top:30px}.gh h1{font-size:46px}.ggrid{grid-template-columns:minmax(0,1fr)}.gbody h2{font-size:32px}.gband{grid-template-columns:minmax(0,1fr);padding:34px 24px!important}.gbrand b{font-size:21px}}
`;

// A badge opened without an account: no name, company or picture is sent to the browser.
export function lockedCardPage(token, origin) {
  return publicPage({
    title: 'Badge scanned · QRNetworking',
    head: '<meta name="robots" content="noindex">' + SCANNER_JS + VISIT_JS,
    body: `<div class="wrap" style="max-width:460px;margin-top:24px"><div class="card stack" id="locked" data-raw="${esc(origin + '/c/' + token)}"><h1 style="text-align:center">Badge scanned</h1>${okPop()}
${guestScans('/c/' + token)}
<noscript><a class="btn li block" href="/auth/linkedin?next=${encodeURIComponent('/c/' + token)}">Register with LinkedIn to see who it is</a></noscript>
<a class="btn ghost block" href="/scan">Scan another badge</a></div>${agreeLine}</div>`,
  });
}

export function cardPage({ c, user, origin, saved = false, eventName = '' }) {
  const token = c.card_token;
  const li = c.linkedin_url
    ? `<a class="btn li block" href="${esc(c.linkedin_url)}" target="_blank" rel="noopener">${LI_ICON} Connect on LinkedIn</a>`
    : `<a class="btn li block" href="${esc(linkedInSearchUrl(c))}" target="_blank" rel="noopener">${LI_ICON} Find on LinkedIn</a>`;
  const save = user
    ? (saved ? `<div class="ok">Saved to your contacts. <a href="/app/contacts">Open my contacts</a></div>`
      : `<form method="post" action="/c/${esc(token)}/save"><button class="btn dark block" type="submit">Save to my QRNetworking contacts</button></form>`)
    : `<a class="btn dark block" href="/auth/linkedin?next=${encodeURIComponent('/c/' + token)}">Register with LinkedIn to save this contact</a>`;
  return publicPage({
    title: `${c.name || 'Contact'} · QRNetworking`,
    user,
    head: '<meta name="robots" content="noindex">',
    body: `<div class="wrap" style="max-width:460px;margin-top:24px"><div class="card stack" style="text-align:center">
<div style="display:flex;justify-content:center">${avatar(c.name, c.picture).replace('class="av"', 'class="av" style="width:84px;height:84px;font-size:28px"')}</div>
<div><h1>${esc(c.name || 'Contact')}</h1><p class="sub">${esc([c.title, c.company].filter(Boolean).join(' · '))}</p>${eventName ? `<p class="small muted" style="margin:6px 0 0">${esc(eventName)}</p>` : ''}</div>
${li}
<a class="btn ghost block" href="/c/${esc(token)}.vcf">Save to phone contacts</a>
${save}
<div class="qr" style="width:140px;margin:6px auto 0">${qrSvg(origin + '/c/' + token, { margin: 1 })}</div>
</div></div>`,
  });
}

export function privacyPage(user) {
  const s = (h, b) => `<h2 style="margin-top:28px">${h}</h2><div class="muted" style="line-height:1.65">${b}</div>`;
  return publicPage({
    title: 'Privacy Policy · QRNetworking',
    user,
    body: `<div class="wrap" style="max-width:820px;margin-top:24px"><div class="card">
<h1>Privacy Policy</h1><p class="sub">Effective December 31, 2026 · QRNetworking.com by Gershon.AI</p>
${s('1. Who we are', 'QRNetworking.com is an event networking service operated by Gershon Consulting ("Gershon.AI", "we"). Questions: <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>.')}
${s('2. Information we collect', `<ul>
<li><b>Account data</b>: your name, email, job title, company, phone and LinkedIn profile URL, entered by you, taken from LinkedIn when you sign in with it, or entered by your event organizer.</li>
<li><b>LinkedIn sign-in</b>: if you choose "Sign in with LinkedIn", LinkedIn shares your name, email address, profile picture and a member ID (OpenID Connect scopes <span class="mono">openid profile email</span>). We do not post on LinkedIn or read your connections.</li>
<li><b>Events and participant lists</b>: the events an organizer creates (name, dates, venue) and the participants they add or upload from a file (name, title, company, email, phone, LinkedIn URL, category such as Attendee, Exhibitor, Sponsor or Staff) to print badges. The organizer is responsible for having the right to upload that list.</li>
<li><b>Scanned contacts</b>: when you scan a badge or QR code, the decoded text and the contact details you save, the event where you met, plus your notes. We count the different badges you scan to give you points and a rank. If you scan before registering, the scans stay in your own browser and are sent to us only when you register. Before that we receive only how many scans there are.</li>
<li><b>Use without an account</b>: when you open the app without signing in, we save a random ID in a cookie on your device (for up to one year), your type of device and browser, language, time zone, approximate city and country (worked out from your internet connection), how you reached us (for example LinkedIn, an email campaign or an invitation), the times of your visits, the number of scans you made and whether you pressed Register. We do not store your internet address with it, and we do not link it to your name when you register. If you delete the cookie, a later visit gets a new ID.</li>
<li><b>Details we look up</b>: an event badge often holds only a name and a company. When it is scanned, we may search business contact services and public search results for that person's work email address, LinkedIn profile link and job title, and add them to the scanner's contact. When we are not sure who the person is, the scanner is shown a few public profiles with the photo that Google shows for them, and chooses. We do not use face recognition, and we do not copy the photos: only their links are kept, until the choice is made or for up to 30 days. We keep search results for up to 30 days. If your details were found this way, you can ask us at <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a> where they came from and have them removed.</li>
<li><b>Technical data</b>: a sign-in cookie and standard server logs (IP address, browser, time) kept by our hosting provider for security.</li></ul>`)}
${s('3. How we use it', '<ul><li>To run your account and sign you in.</li><li>To know when someone new uses the app, and to count how many visitors scan and register.</li><li>To print badges and show a contact card when a badge is scanned.</li><li>To keep your list of scanned contacts and let you export it (CSV, vCard).</li><li>To send account emails such as an invitation.</li><li>To introduce people who met: when someone scans your badge, we may send one email to both of you with your names, titles, companies, LinkedIn links and a short note on what you have in common, written by AI from your job titles and companies. The email also invites the person scanned to use QRNetworking, and we record whether that invitation was opened and led to an account. You can <a href="/introductions/stop">stop introductions</a> at any time.</li></ul>We do not sell personal data and we do not use it for advertising. We do not let advertising networks or other third parties follow what you do on this site over time and across other sites. Google Fonts receives your internet address when it sends the typeface to your browser.')}
${s('4. Who can see what', 'Your scanned contacts and notes are visible only to you. Your rank is shown to you without the names of other users, and other users do not see yours. A badge card page shows the name, title, company, picture and LinkedIn link of that badge holder to people who scan it and are registered; email and phone are only shared through the "Save to phone contacts" file, and an introduction email may show both email addresses to the two people introduced. Each organizer sees and edits only the events they created and their participants. Gershon.AI administrators can access all accounts and events to run and support the service.')}
${s('5. Service providers', '<ul><li>Cloudflare (hosting, database, security)</li><li>LinkedIn (sign-in)</li><li>Resend (account and introduction emails)</li><li>OpenAI (writes the "in common" note; receives job titles, companies and the event name, not names or contact details)</li><li>Apollo, Snov.io, Serper and MillionVerifier (find and check the work email and LinkedIn link of a scanned person; they receive the name, company and email address being checked)</li><li>Google Fonts (typeface)</li></ul>Camera images used to scan badges are processed in your browser and never uploaded.')}
${s('6. Retention', 'We keep your data while your account is active. Deleting a contact removes it immediately. When an organizer deletes a user or an event, the related data is deleted. Server logs are kept for up to 30 days. Data on use without an account is deleted one year after the last visit.')}
${s('7. Your rights', 'You can view, correct, export and delete your data in the app, or ask us at <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>. Depending on where you live (for example under GDPR or CCPA) you may also object to processing or complain to your data protection authority. We respond within 30 days.')}
${s('8. Nevada law', 'This policy and your use of QRNetworking are governed by the laws of the State of Nevada, USA, wherever you come from. By using QRNetworking you agree to this. It does not take away rights that the law of your country gives you and that cannot be waived. We do not sell covered information as Nevada law defines it (NRS 603A). You can still tell us not to sell yours, now or in the future: write to our designated address, <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>. We answer within 60 days.')}
${s('9. Security', 'All traffic uses HTTPS. We never see or store your LinkedIn password. Sign-in cookies are HTTP-only and signed.')}
${s('10. Children', 'QRNetworking is for professionals and is not directed to children under 16.')}
${s('11. Changes', 'We will post any change on this page and update the effective date.')}
</div></div>`,
  });
}

export function termsPage(user) {
  return publicPage({
    title: 'Terms · QRNetworking',
    user,
    body: `<div class="wrap" style="max-width:820px;margin-top:24px"><div class="card stack">
<h1>Terms of use</h1><p class="sub">Effective December 31, 2026</p>
<p class="muted" style="line-height:1.65">QRNetworking.com is provided by Gershon Consulting (Gershon.AI) to event organizers and their attendees. Use it to exchange professional contact details with people you meet. Do not upload data you are not allowed to share, and do not use contacts you scan for spam. Organizers are responsible for having a lawful basis to add attendees. The service is provided as is; we may suspend accounts that misuse it. Contact: <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>.</p>
<p class="muted" style="line-height:1.65"><b>Nevada law.</b> By using QRNetworking, with or without an account and wherever you come from, you agree to these terms. They are governed by the laws of the State of Nevada, USA, and the courts of Nevada decide any dispute. This does not take away rights that the law of your country gives you and that cannot be waived. The prize has its own <a href="/prize">rules</a>.</p>
</div></div>`,
  });
}

export const FAVICON = LOGO.replace('width="28" height="28" ', '');

export function notFound(user) {
  return html(publicPage({ title: 'Not found · QRNetworking', user, body: '<div class="wrap" style="max-width:520px;margin-top:40px"><div class="card"><h1>Not found</h1><p class="sub">This page or badge does not exist. <a href="/">Go to the homepage</a>.</p></div></div>' }), 404);
}
