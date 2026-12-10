// Public pages: homepage, privacy, terms, and the card page a badge QR opens.
import { esc, html } from './lib.js';
import { publicPage, avatar, LOGO } from './ui.js';
import { qrSvg, linkedInSearchUrl } from './cards.js';
import { LI_ICON } from './auth.js';

export function homePage(user, origin) {
  const demo = qrSvg(origin + '/c/demo', { margin: 1 });
  const feat = (t, d) => `<div class="card"><h2>${t}</h2><p class="muted small" style="margin:8px 0 0;line-height:1.55">${d}</p></div>`;
  return publicPage({
    title: 'QRNetworking.com by Gershon.AI · Event networking with QR badges',
    user,
    head: `<meta name="description" content="Event networking with QR badges: print badges, scan attendees, connect on LinkedIn and export every contact.">
<style>
.hero{display:grid;grid-template-columns:1.2fr .8fr;gap:48px;align-items:center;padding:56px 0 40px}
.hero h1{font-size:52px;line-height:1.05;letter-spacing:-.02em}
.hero h1 em{font-style:normal;color:var(--accent)}
.lead{font-size:18px;line-height:1.55;color:var(--text2);margin:18px 0 26px;max-width:560px}
.badge{background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 20px 60px rgba(14,23,38,.12);overflow:hidden;max-width:320px;margin-left:auto}
.badge .bt{background:var(--ink);color:#fff;padding:14px 18px;font-size:13px;display:flex;justify-content:space-between;align-items:center}
.badge .bt b{color:#FE1B04}
.badge .bb{padding:20px 22px;text-align:center}
.badge .nm{font-size:22px;font-weight:600;margin-top:6px}
.badge .qr{width:170px;margin:16px auto 6px}
.badge .cat{background:var(--accent);color:#fff;text-align:center;padding:10px;font-weight:600;letter-spacing:.08em;font-size:13px}
.features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:8px}
.steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.step b{font-family:'Geist Mono',monospace;color:var(--accent);font-size:13px}
.band{background:var(--ink);color:#fff;border-radius:20px;padding:36px;margin-top:48px;display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}
.band p{color:#C9D1DD;margin:8px 0 0}
.sec{margin-top:56px}.sec>h2{font-size:24px;margin-bottom:18px}
@media (max-width:860px){.hero{grid-template-columns:minmax(0,1fr);padding:28px 0}.hero h1{font-size:36px}.badge{margin:0 auto}.features,.steps{grid-template-columns:minmax(0,1fr)}}
</style>`,
    body: `<div class="wrap">
<section class="hero">
  <div>
    <span class="pill red">Event networking · by Gershon.AI</span>
    <h1 style="margin-top:16px">Every badge becomes a <em>connection</em>.</h1>
    <p class="lead">For any event: trade show, conference, meetup or gala. Sign in with LinkedIn, create your event, upload your participants and print a QR badge for each. One scan saves the contact, opens their LinkedIn and keeps your follow-ups in one list you can export.</p>
    <div class="row">${user ? '<a class="btn" href="/app">Open the app</a><a class="btn ghost" href="/app/events">Create your event</a>' : '<a class="btn li" href="/auth/linkedin?next=%2Fapp%2Fevents">Sign in with LinkedIn</a><a class="btn ghost" href="/login">Sign in with email</a>'}</div>
  </div>
  <div class="badge" aria-label="Sample badge">
    <div class="bt"><span>QRNetworking <b>by Gershon.AI</b></span><span>2026</span></div>
    <div class="bb"><div class="muted small">Your Event</div><div class="nm">Alex Morgan</div><div class="muted">VP Partnerships · Northwind</div><div class="qr">${demo}</div><div class="muted small">Scan to connect</div></div>
    <div class="cat">ATTENDEE</div>
  </div>
</section>

<section class="features">
  ${feat('QR badges in minutes', 'Create your event, upload your participant list and print badges: Attendee, Exhibitor, Sponsor or Staff, each with a personal QR code.')}
  ${feat('Scan and connect', 'Scan any badge from your phone browser. No app to install. Our badges, vCards and most trade-show QR codes are read.')}
  ${feat('LinkedIn connect', 'Sign in with LinkedIn, put your profile on your card and open anyone’s LinkedIn profile straight from their badge.')}
  ${feat('Your contacts, exported', 'Add notes, send a follow-up email, and download everything as CSV or vCards for your CRM.')}
  ${feat('Any event, self-serve', 'Any organizer signs in with LinkedIn and runs their own events. Admins can also create users and reset access.')}
  ${feat('Private by design', 'Your scanned contacts are yours only. We never sell data. <a href="/privacy">Read the privacy policy</a>.')}
</section>

<section class="sec"><h2>How it works</h2><div class="steps">
  <div class="card step"><b>01</b><h2 style="margin-top:6px">Sign in with LinkedIn</h2><p class="muted small">Your account and card are ready in one click. No password to remember.</p></div>
  <div class="card step"><b>02</b><h2 style="margin-top:6px">Create your event</h2><p class="muted small">Name, dates, venue and badge colour. Any kind of event.</p></div>
  <div class="card step"><b>03</b><h2 style="margin-top:6px">Upload your participants</h2><p class="muted small">A CSV from Excel or your registration tool, then print the badges for standard 4×3 inch holders. Attendees scan each other and connect on LinkedIn.</p></div>
</div></section>

<section class="band"><div><h2 style="font-size:24px">Running an event soon?</h2><p>Gershon.AI sets up QRNetworking for your trade show, conference or meetup.</p></div><a class="btn" href="mailto:hello@gershon.ai?subject=QRNetworking%20for%20my%20event">Talk to Gershon.AI</a></section>
</div>`,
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
    : `<a class="btn dark block" href="/login?next=${encodeURIComponent('/c/' + token)}">Sign in to save this contact</a>`;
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
<h1>Privacy Policy</h1><p class="sub">Effective December 9, 2026 · QRNetworking.com by Gershon.AI</p>
${s('1. Who we are', 'QRNetworking.com is an event networking service operated by Gershon Consulting ("Gershon.AI", "we"). Questions: <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>.')}
${s('2. Information we collect', `<ul>
<li><b>Account data</b>: your name, email, job title, company, phone and LinkedIn profile URL, entered by you or by your event organizer.</li>
<li><b>LinkedIn sign-in</b>: if you choose "Sign in with LinkedIn", LinkedIn shares your name, email address, profile picture and a member ID (OpenID Connect scopes <span class="mono">openid profile email</span>). We do not post on LinkedIn or read your connections.</li>
<li><b>Attendee data</b>: name, title, company, email, phone and LinkedIn URL that an organizer adds to print event badges.</li>
<li><b>Scanned contacts</b>: when you scan a badge or QR code, the decoded text and the contact details you save, plus your notes.</li>
<li><b>Technical data</b>: a sign-in cookie and standard server logs (IP address, browser, time) kept by our hosting provider for security.</li></ul>`)}
${s('3. How we use it', '<ul><li>To run your account and sign you in.</li><li>To print badges and show a contact card when a badge is scanned.</li><li>To keep your list of scanned contacts and let you export it (CSV, vCard).</li><li>To send account emails such as a temporary password.</li></ul>We do not sell personal data and we do not use it for advertising.')}
${s('4. Who can see what', 'Your scanned contacts and notes are visible only to you. A badge card page shows the name, title, company, picture and LinkedIn link of that badge holder to anyone who scans it; email and phone are only shared through the "Save to phone contacts" file. Event admins can see and edit the attendees and users of the events they run.')}
${s('5. Service providers', '<ul><li>Cloudflare (hosting, database, security)</li><li>LinkedIn (optional sign-in)</li><li>Resend (account emails)</li><li>Google Fonts (typeface)</li></ul>Camera images used to scan badges are processed in your browser and never uploaded.')}
${s('6. Retention', 'We keep your data while your account is active. Deleting a contact removes it immediately. When an organizer deletes a user or an event, the related data is deleted. Server logs are kept for up to 30 days.')}
${s('7. Your rights', 'You can view, correct, export and delete your data in the app, or ask us at <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>. Depending on where you live (for example under GDPR or CCPA) you may also object to processing or complain to your data protection authority. We respond within 30 days.')}
${s('8. Security', 'All traffic uses HTTPS. Passwords are stored as salted PBKDF2 hashes. Sign-in cookies are HTTP-only and signed.')}
${s('9. Children', 'QRNetworking is for professionals and is not directed to children under 16.')}
${s('10. Changes', 'We will post any change on this page and update the effective date.')}
</div></div>`,
  });
}

export function termsPage(user) {
  return publicPage({
    title: 'Terms · QRNetworking',
    user,
    body: `<div class="wrap" style="max-width:820px;margin-top:24px"><div class="card stack">
<h1>Terms of use</h1><p class="sub">Effective December 9, 2026</p>
<p class="muted" style="line-height:1.65">QRNetworking.com is provided by Gershon Consulting (Gershon.AI) to event organizers and their attendees. Use it to exchange professional contact details with people you meet. Do not upload data you are not allowed to share, and do not use contacts you scan for spam. Organizers are responsible for having a lawful basis to add attendees. The service is provided as is; we may suspend accounts that misuse it. Contact: <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>.</p>
</div></div>`,
  });
}

export const FAVICON = LOGO.replace('width="28" height="28" ', '');

export function notFound(user) {
  return html(publicPage({ title: 'Not found · QRNetworking', user, body: '<div class="wrap" style="max-width:520px;margin-top:40px"><div class="card"><h1>Not found</h1><p class="sub">This page or badge does not exist. <a href="/">Go to the homepage</a>.</p></div></div>' }), 404);
}
