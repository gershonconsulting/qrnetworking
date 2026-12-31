// QRNetworking.com by Gershon.AI — Cloudflare Worker entry.
import { html, redirect, json } from './lib.js';
import { lockedCardPage, homePage, scanPublicPage, pricingPage, privacyPage, termsPage, cardPage, notFound, FAVICON } from './public.js';
import { sessionUser, loginPage, ownerLogin, signOut, startLinkedIn, linkedInCallback, origin as originOf } from './auth.js';
import { appRoutes, findCard, saveCardAsContact } from './app.js';
import { vcard } from './cards.js';
import { stripeWebhook } from './billing.js';
import { liveEvent, runIntros, stopPage, openInvite } from './intro.js';
import { award, scoreOf, contestOn, prizeBanner, prizePage } from './rank.js';
import { runLookups } from './lookup.js';
import { hit, markVisitor, runVisitorAlerts } from './visitors.js';
import { VERSION } from './ui.js';

const DEMO = { card_token: 'demo', name: 'Alex Morgan', title: 'VP Partnerships', company: 'Northwind', linkedin_url: '', event_name: 'Sample badge' };

export async function handle(req, env, ctx) {
  const url = new URL(req.url);
  const p = url.pathname;

  // One canonical host: qrnetworking.com -> www.qrnetworking.com (the LinkedIn redirect URL uses www).
  if (url.hostname === 'qrnetworking.com') { url.hostname = 'www.qrnetworking.com'; return redirect(url.toString(), {}, 301); }

  // Basic CSRF guard: cross-site POSTs are refused.
  if (req.method === 'POST') {
    const o = req.headers.get('origin');
    if (o && o !== url.origin) return new Response('Cross-site request refused', { status: 403 });
  }

  const origin = originOf(env, url);
  const user = await sessionUser(req, env);

  if (p === '/' ) return html(homePage(user, origin));
  if (p === '/privacy' || p.toLowerCase() === '/privacypolicy') return html(privacyPage(user)); // /PrivacyPolicy is the URL given to LinkedIn
  if (p === '/prize' && contestOn(env)) return html(prizePage(user));
  if (p === '/terms') return html(termsPage(user));
  if (p === '/pricing') return html(pricingPage(user));
  if (p === '/favicon.svg' || p === '/favicon.ico') return new Response(FAVICON, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
  if (p === '/robots.txt') return new Response('User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /c/\n', { headers: { 'content-type': 'text/plain' } });
  if (p === '/health') return json({ ok: true, version: VERSION });

  if (p === '/introductions/stop') return stopPage(req, env, url);
  if (p === '/stripe/webhook' && req.method === 'POST') return stripeWebhook(req, env);

  // The scanner is open to everyone; visitors register with LinkedIn to see what they scanned (Olivier 2026-12-30).
  if (p === '/scan') return user ? redirect('/app/scan') : html(scanPublicPage((url.searchParams.get('event') || '').slice(0, 120), prizeBanner(env), liveEvent(env)));

  if (p === '/hit' && req.method === 'POST') return hit(req, env, url, user);

  if (p === '/login') return user ? redirect('/app') : loginPage(env, url);
  if (p === '/login/owner') return ownerLogin(req, env, url);
  if (p === '/logout') return signOut(url);
  if (p === '/auth/linkedin') { if (!user) await markVisitor(req, env, 'pressed'); return startLinkedIn(req, env, url); }
  if (p === '/callback' || p === '/auth/linkedin/callback') return linkedInCallback(req, env, url);

  // Card pages opened by scanning a badge
  let m;
  if ((m = p.match(/^\/hi\/([0-9a-f]{20})$/))) return openInvite(env, m[1], url);
  if ((m = p.match(/^\/c\/([a-z0-9]{4,40})(\.vcf|\/save)?$/))) {
    const token = m[1];
    const c = token === 'demo' ? DEMO : await findCard(env, token);
    if (!c) return notFound(user);
    // Without an account nobody sees who was scanned, only that a scan was made (Olivier 2026-12-30).
    if (!user && token !== 'demo' && m[2] !== '/save') return m[2] ? redirect('/c/' + token) : html(lockedCardPage(token, origin));
    if (m[2] === '.vcf') {
      const file = (c.name || 'contact').replace(/[^\w -]/g, '') || 'contact';
      return new Response(vcard(c), { headers: { 'content-type': 'text/vcard; charset=utf-8', 'content-disposition': `attachment; filename="${file}.vcf"` } });
    }
    if (m[2] === '/save') {
      if (req.method !== 'POST') return redirect('/c/' + token);
      if (!user) return redirect('/login?next=' + encodeURIComponent('/c/' + token));
      if (token === 'demo') return redirect('/c/demo');
      const id = await saveCardAsContact(env, user, c, liveEvent(env));
      if (id) await award(env, user, [{ ...scoreOf(user, null, c), contact_id: id === 'LIMIT' ? '' : id }].filter(s => s.person));
      if (id === 'LIMIT') return redirect('/app/plan?e=' + encodeURIComponent('You used your included contacts. Get a pack or a Show Pass to keep saving. Badges from QRNetworking events stay free.'));
      return redirect(id ? `/app/contacts/${id}?ok=1&m=${encodeURIComponent('Saved ' + (c.name || 'contact') + '.')}` : '/app/profile');
    }
    let saved = false;
    if (user && token !== 'demo') saved = !!(await env.DB.prepare('SELECT 1 FROM contacts WHERE user_id = ? AND source_token = ?').bind(user.id, token).first());
    return html(cardPage({ c, user, origin, saved, eventName: c.event_name }));
  }

  if (p === '/app' || p.startsWith('/app/')) {
    if (!user) return redirect('/login?next=' + encodeURIComponent(p + url.search));
    const r = await appRoutes(req, env, url, user, origin);
    // Start the email + LinkedIn search right after the scan; the cron does what is left.
    if (req.method === 'POST' && (p === '/app/scan' || p === '/app/claim' || p.endsWith('/lookup'))) ctx?.waitUntil?.(runLookups(env, { userId: user.id }).catch(e => console.error('lookup', e.message)));
    return r || notFound(user);
  }
  return notFound(user);
}

export default {
  async scheduled(event, env, ctx) {
    await runVisitorAlerts(env).catch(e => console.error('visitors', e.message)); // first scan by someone without an account
    await runLookups(env).catch(e => console.error('lookup', e.message)); // finds email + LinkedIn, only with its keys set
    await runIntros(env); // introduction emails, every minute (does nothing while INTRO_EMAILS is off)
  },
  async fetch(req, env, ctx) {
    try {
      return await handle(req, env, ctx);
    } catch (e) {
      console.error('error', e && e.stack || e);
      return html('<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:system-ui;padding:40px"><h1>Something went wrong</h1><p>Please try again. If it keeps happening, contact privacy@qrnetworking.com.</p><p><a href="/">Home</a></p>', 500);
    }
  },
};
