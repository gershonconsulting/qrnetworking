// Look and feel shared with the other Gershon.AI apps (events.gershon.ai): Geist, ink navy, Gershon red.
import { esc } from './lib.js';

export const VERSION = '1.21.0';

export const LOGO = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#FE1B04"/><g fill="#fff"><rect x="6" y="6" width="8" height="8" rx="1.5"/><rect x="18" y="6" width="8" height="8" rx="1.5"/><rect x="6" y="18" width="8" height="8" rx="1.5"/><rect x="18" y="18" width="3.5" height="3.5"/><rect x="22.5" y="22.5" width="3.5" height="3.5"/><rect x="18" y="22.5" width="3.5" height="3.5" opacity=".6"/></g><g fill="#FE1B04"><rect x="8.5" y="8.5" width="3" height="3"/><rect x="20.5" y="8.5" width="3" height="3"/><rect x="8.5" y="20.5" width="3" height="3"/></g></svg>`;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">`;

export const CSS = `
:root{--ink:#0E1726;--ground:#F5F6F8;--line:#E3E6EB;--line2:#EEF0F3;--muted:#556070;--text2:#24324A;--accent:#FE1B04;--accent2:#d11200;--red:#B42318;--green:#0B5D43}
*{box-sizing:border-box}
html,body{max-width:100%;overflow-x:hidden}
body{margin:0;background:var(--ground);font-family:Geist,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
a{color:var(--accent)}
h1{margin:0;font-size:28px;font-weight:600;letter-spacing:-.01em}
h2{margin:0;font-size:17px;font-weight:600}
.sub{margin:6px 0 0;color:var(--muted);font-size:14px}
.btn{height:44px;padding:0 18px;border:0;border-radius:8px;background:var(--accent);color:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;white-space:nowrap}
.btn:hover{background:var(--accent2)}
.btn.ghost{background:#fff;color:var(--ink);border:1px solid #CDD2DA;font-weight:500}.btn.ghost:hover{background:#F1F3F6}
.btn.dark{background:var(--ink)}.btn.dark:hover{background:#22314A}
.btn.li{background:#0A66C2}.btn.li:hover{background:#004182}
.btn.sm{height:36px;padding:0 12px;font-size:13px}
.btn.danger{background:#fff;color:var(--red);border:1px solid #F2C7C2}
.btn.block{width:100%}
.inp{height:44px;padding:0 12px;border:1px solid #CDD2DA;border-radius:8px;font:inherit;font-size:15px;background:#fff;width:100%;color:var(--ink)}
textarea.inp{height:auto;min-height:96px;padding:10px 12px;line-height:1.45}
.inp:focus{outline:2px solid #FFD2CC;border-color:var(--accent)}
label.l{font-size:13px;color:var(--text2);font-weight:500;display:block;margin:0 0 6px}
.field{margin-bottom:14px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:20px}
.stack>*+*{margin-top:16px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.spread{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.muted{color:var(--muted)}.small{font-size:13px}
.pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:500;background:#EEF1F6;color:var(--text2);white-space:nowrap}
.pill.red{background:#FFE4E0;color:#A11300}.pill.green{background:#DDF3EA;color:var(--green)}
.notice{padding:12px 16px;border-radius:10px;background:#FCEBD2;color:#8A4B00;font-size:14px}
.ok{padding:12px 16px;border-radius:10px;background:#DDF3EA;color:var(--green);font-size:14px}
.err{padding:12px 16px;border-radius:10px;background:#FFE4E0;color:#A11300;font-size:14px}
.secret{font-family:'Geist Mono',monospace;font-size:16px;background:#F1F3F6;border:1px dashed #CDD2DA;border-radius:8px;padding:10px 14px;user-select:all;display:inline-block}
table{width:100%;border-collapse:collapse}
th{font-size:12px;font-weight:500;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;padding:10px 12px;text-align:left;border-bottom:1px solid var(--line);background:#FAFBFC}
td{font-size:14px;padding:11px 12px;border-bottom:1px solid var(--line2);vertical-align:top}
.tablewrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:#fff}
.mono{font-family:'Geist Mono',monospace}
.av{width:40px;height:40px;border-radius:50%;background:#FFE4E0;color:#A11300;display:inline-flex;align-items:center;justify-content:center;font-weight:600;flex:none;overflow:hidden}
.av img{width:100%;height:100%;object-fit:cover}
.qr svg{display:block;width:100%;height:auto}
.stat b{display:block;font-size:30px;font-weight:600;margin-top:4px;font-family:'Geist Mono',monospace}
/* app shell */
.shell{display:grid;grid-template-columns:240px minmax(0,1fr);min-height:100vh}
.side{background:var(--ink);color:#fff;padding:20px 12px;display:flex;flex-direction:column;gap:2px;position:sticky;top:0;height:100vh}
.brand{display:flex;align-items:center;gap:12px;padding:4px 10px 22px;color:#fff;font-weight:600;font-size:17px;text-decoration:none}
.brand b{color:#FE1B04;font-weight:600}
.nav{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:#C9D1DD;text-decoration:none;font-size:14px}
.nav:hover{background:#1A2638;color:#fff}.nav.on{background:#22314A;color:#fff}
.navhead{color:#8B96A8;font-size:11px;text-transform:uppercase;letter-spacing:.06em;padding:14px 12px 4px}
.modes{display:inline-flex;background:#fff;border:1px solid var(--line);border-radius:999px;padding:4px;gap:4px;margin-bottom:18px}
.modes a{padding:7px 16px;border-radius:999px;font-size:14px;color:var(--text2);text-decoration:none;font-weight:500}.modes a.on{background:var(--ink);color:#fff}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
@media (max-width:860px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
.foot{margin-top:auto;padding:12px;border-top:1px solid #22314A;color:#8B96A8;font-size:12px}
.foot a{color:#C9D1DD}
.mout{display:none}
.main{padding:32px 36px;max-width:1100px;width:100%}
.head{margin-bottom:22px}
@media (max-width:860px){
  .shell{grid-template-columns:minmax(0,1fr)}
  .side{position:static;height:auto;flex-direction:row;flex-wrap:wrap;padding:10px 12px;gap:4px;align-items:center}
  .brand{padding:4px 8px;width:100%}
  .side .brand{flex:1 1 0;width:auto;min-width:calc(100% - 100px)}
  .mout{display:flex;align-items:center;justify-content:center;min-height:44px;width:92px;margin-left:auto;border:1px solid #3A4A63;border-radius:8px;color:#fff;font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
  .nav{padding:8px 10px;font-size:13px}
  .navhead,.foot{display:none}
  .main{padding:20px 16px}
  .grid2{grid-template-columns:minmax(0,1fr)}
  h1{font-size:24px}
}
/* public pages */
.top{display:flex;justify-content:space-between;align-items:center;padding:18px 28px;max-width:1160px;margin:0 auto;gap:12px}
.top .brand{color:var(--ink);padding:0}
.wrap{max-width:1160px;margin:0 auto;padding:0 28px}
.pfoot{border-top:1px solid var(--line);margin-top:64px;padding:28px;color:var(--muted);font-size:13px}
.pfoot .wrap{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:0}
.pfoot a{color:var(--muted)}
.times{list-style:none;margin:16px 0 0;padding:0;max-height:240px;overflow:auto}.times li{display:flex;justify-content:space-between;padding:10px 4px;border-top:1px solid var(--line);font-size:14px}.times li span:last-child{color:#5B6472}
#reglink{scroll-margin-bottom:20px}
.forgot{font-size:14px;margin:8px 0;text-align:center}.forgot summary{cursor:pointer;text-decoration:underline;padding:8px 0}.forgot ol{text-align:left;margin:6px 0 0;padding-left:20px;line-height:1.5}.forgot li{margin-bottom:6px}
.inapp{position:relative;z-index:5;background:#FCEBD2;color:#5C3200;padding:14px 16px;font-size:15px;text-align:center}.inapp .btn{margin-top:10px}
.okpop{display:none;position:fixed;inset:0;z-index:50;align-items:center;justify-content:center;pointer-events:none}
.okpop.go{display:flex;animation:okfade 1.5s ease-out forwards}
.okpop span{width:150px;height:150px;border-radius:50%;background:#12A150;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.okpop.go span{animation:okin .25s ease-out}
.gotit{color:#0B7A3B;font-weight:600}
@keyframes okfade{0%,75%{opacity:1}100%{opacity:0;visibility:hidden}}
@keyframes okin{from{transform:scale(.6)}to{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.okpop.go span{animation:none}}
.indep{max-width:860px;margin:28px auto 0;font-size:13px;line-height:1.6;color:#5B6472;text-align:center}.indep b{display:block;font-size:15px;color:#141821;margin-bottom:4px}
.main .indep{margin-top:56px;padding-top:18px;border-top:1px solid var(--line)}
@media (max-width:640px){.top{padding:14px 16px}.wrap{padding:0 16px}}
@media print{.noprint{display:none!important}body{background:#fff}}
`;

export function page({ title, body, head = '', bodyClass = '' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="theme-color" content="#0E1726">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">${FONTS}<style>${CSS}</style><script src="/li-app.js?v=${VERSION}" defer></script><script src="/ga-dash.js?v=${VERSION}" data-tile=".tiles>.stat" data-value="b"></script>${head}</head><body class="${bodyClass}">${body}</body></html>`;
}

export function brand(href = '/') {
  return `<a class="brand" href="${href}">${LOGO.replace('width="28" height="28"', 'width="38" height="38"')}<span>QRNetworking <b>by Gershon.AI</b></span></a>`;
}

// Independence notice, last thing on every page (Olivier 2026-12-30). Wording follows CTA's trademark guidelines
// (ces.tech/about-ces/trademark-usage-guidelines); not reviewed by a lawyer.
export const NOTICE = '<b>QRNetworking.com is not associated with CES®.</b> It is an independent app by Gershon Consulting, and it is not affiliated with, authorized by, endorsed by or sponsored by CES or its producer, the Consumer Technology Association (CTA)®. CES® is a registered trademark of the Consumer Technology Association. Other event names and trademarks belong to their owners and are used only to identify those events. QR Code is a registered trademark of DENSO WAVE INCORPORATED.';
export const noticeHtml = `<p class="indep noprint">${NOTICE}</p>`;

export function publicPage({ title, body, head = '', user }) {
  const right = user
    ? `<a class="btn sm" href="/app">Open the app</a>`
    : `<div class="row"><a class="btn ghost sm" href="/login">Sign in</a></div>`;
  return page({
    title, head,
    body: `<header class="top noprint">${brand('/')}${right}</header>${body}
<footer class="pfoot noprint"><div class="wrap"><span>© ${new Date().getUTCFullYear()} QRNetworking.com by <a href="https://gershon.ai">Gershon.AI</a></span><span class="row"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:privacy@qrnetworking.com">Contact</a></span></div>${noticeHtml}</footer>`,
  });
}

const ICONS = {
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
  scan: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>',
  people: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M17 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/></svg>',
  card: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2 3-2s2.5.5 3 2M15 10h3M15 13h3"/></svg>',
  event: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
  dash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  plan: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>',
  admin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/></svg>',
};

export function modeSwitch(mode) {
  return `<div class="modes"><a href="/app"${mode === 'user' ? ' class="on"' : ''}>As a user</a><a href="/app/manage"${mode === 'manager' ? ' class="on"' : ''}>As event manager</a></div>`;
}

export function appPage({ title, user, active = '', body, head = '' }) {
  const n = (href, key, label) => `<a class="nav${active === key ? ' on' : ''}" href="${href}">${ICONS[key]}<span>${label}</span></a>`;
  const mgr = `<div class="navhead">As event manager</div>${n('/app/manage', 'dash', 'Dashboard')}${n('/app/events', 'event', 'My events')}${user.role === 'admin' ? n('/app/admin', 'admin', 'Users') : ''}`;
  return page({
    title: title + ' · QRNetworking', head,
    body: `<div class="shell"><aside class="side noprint">${brand('/app')}<a class="mout" href="/logout">Sign out</a>
<div class="navhead">As a user</div>${n('/app', 'home', 'Dashboard')}${n('/app/scan', 'scan', 'Scan a badge')}${n('/app/contacts', 'people', 'My contacts')}${n('/app/profile', 'card', 'My card')}${n('/app/plan', 'plan', 'My plan')}${mgr}
<div class="foot"><div>${esc(user.name || user.email || 'Signed in')}</div><div style="margin-top:6px"><a href="/logout">Sign out</a> · v${VERSION}</div></div></aside>
<main class="main">${body}${noticeHtml}</main></div>`,
  });
}

export function initials(name) {
  return esc(String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?');
}

export function avatar(name, picture) {
  return `<span class="av">${picture ? `<img src="${esc(picture)}" alt="">` : initials(name)}</span>`;
}

// Big green check in the middle of the screen when a scan is done (Olivier 2026-12-30). go = show it as the page opens;
// (once: ok=1 leaves the address, so a reload does not repeat it); scanner.js shows it by adding the class. It never blocks taps and fades by itself.
export const okPop = (go = false) => `<div class="okpop${go ? ' go' : ''}" id="okpop" aria-hidden="true"><span><svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></div>${go ? "<script>history.replaceState(null,'',location.href.replace(/([?&])ok=1&?/,'$1'))</script>" : ''}`;

export function flash(url) {
  const m = url.searchParams.get('m'), e = url.searchParams.get('e');
  return (m ? `<div class="ok" style="margin-bottom:16px">${esc(m)}</div>` : '') + (e ? `<div class="err" style="margin-bottom:16px">${esc(e)}</div>` : '');
}
