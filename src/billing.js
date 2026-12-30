// Individual plan (Olivier 2026-12-10): for people networking at events that don't run QRNetworking.
// The first FREE_SCANS contacts are free, then prepaid packs (never expire) or a 7-day Show Pass.
// Badges from a QRNetworking event (attendee cards) never count. Payment: Stripe Checkout, one-time.
// Stripe settings are Cloudflare secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. Until live-mode keys exist, nothing is blocked.
import { esc, html, json, redirect, form, now, hmac, safeEqual } from './lib.js';
import { appPage, flash } from './ui.js';

export const FREE_SCANS = 20;
export const PACKS = [
  { key: 'pack50', lookup: 'qrn_pack_50', name: '50 contacts', price: 25, contacts: 50, blurb: 'One show or a few meetups. Never expires.' },
  { key: 'pack200', lookup: 'qrn_pack_200', name: '200 contacts', price: 69, contacts: 200, blurb: 'A busy trade-show season. Never expires.', popular: true },
  { key: 'pass7', lookup: 'qrn_show_pass', name: 'Show Pass', price: 79, days: 7, blurb: 'Unlimited contacts for 7 days. Made for CES, NRF and big shows.' },
];

// Stripe test keys do not count as open: real cards fail there, so people past the free contacts would be stuck.
// PAYMENTS_TEST=1 turns limits and Checkout on with test keys (for trying it with Stripe test cards).
export const paymentsLive = env => !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET) && (/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY) || env.PAYMENTS_TEST === '1');
export const passActive = u => !!u.pass_until && u.pass_until > now();
// Contacts that count are every saved contact except badges from a QRNetworking event.
export const counts = card => !(card && card.kind === 'attendee');

export function usage(u) {
  const used = u.scan_count || 0, allowance = FREE_SCANS + (u.contact_credits || 0);
  return { used, allowance, left: Math.max(0, allowance - used), pass: passActive(u) };
}
// May this user save one more counted contact?
export function canSave(env, u) {
  const s = usage(u);
  return s.pass || s.left > 0 || !paymentsLive(env);
}
export async function countSave(env, u) {
  if (passActive(u)) return; // unlimited during a Show Pass
  await env.DB.prepare('UPDATE users SET scan_count = scan_count + 1 WHERE id = ?').bind(u.id).run();
  u.scan_count = (u.scan_count || 0) + 1;
}

export function usageLine(u, live) {
  if (!live) return 'No limit for now'; // payments are not open: nobody is blocked
  const s = usage(u);
  if (s.pass) return `Show Pass: unlimited until ${esc(u.pass_until.slice(0, 10))}`;
  return s.left ? `${s.left} of ${s.allowance} contacts left${u.contact_credits ? '' : ' (free)'}` : 'No contacts left: <a href="/app/plan">get a pack</a>';
}

// ---------------- page: /app/plan ----------------
export function planPage(env, user, url) {
  const s = usage(user), live = paymentsLive(env);
  const card = p => `<div class="card stack${p.popular ? ' pop' : ''}"><h2>${esc(p.name)}</h2><div style="font-size:34px;font-weight:700">$${p.price}</div>
<p class="muted small" style="margin:0">${esc(p.blurb)}</p>
${live ? `<form method="post" action="/app/plan/buy"><input type="hidden" name="product" value="${p.key}"><button class="btn block">Buy</button></form>` : '<button class="btn block" disabled>Payments open soon</button>'}</div>`;
  return appPage({
    title: 'My plan', user, active: 'plan',
    body: `${flash(url)}<div class="head"><h1>My plan</h1><p class="sub">Scanning badges at a QRNetworking event is always free. At other events, your first ${FREE_SCANS} contacts are free.</p></div>
<div class="card spread"><div class="stat"><span class="muted small">Contacts counted</span><b>${s.used}</b><span class="small muted">${usageLine(user, live)}</span></div>
<div class="small muted">${s.pass ? '' : `${FREE_SCANS} free + ${user.contact_credits || 0} purchased`}</div></div>
<h2 style="margin:24px 0 12px">Add contacts</h2><div class="grid3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">${PACKS.map(card).join('')}</div>
<p class="small muted" style="margin-top:16px">One-time payments in US dollars by card through Stripe. Packs never expire. Contacts you already saved are always yours.</p>`,
  });
}

// ---------------- Stripe Checkout ----------------
async function stripe(env, path, params, method = 'POST') {
  const r = await fetch('https://api.stripe.com/v1/' + path + (method === 'GET' && params ? '?' + params : ''), {
    method, headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'POST' ? params : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Stripe error ' + r.status);
  return j;
}

// Use the Stripe price with this lookup key when it exists and has the same amount; otherwise an inline price
// (so a missing product, an upgrade difference or a partial promo code still works).
async function setPrice(env, q, lookup, cents, name) {
  let price = null;
  try { price = (await stripe(env, 'prices', new URLSearchParams({ 'lookup_keys[]': lookup, active: 'true' }), 'GET')).data?.[0]; } catch {}
  if (price && price.unit_amount === cents && price.currency === 'usd') { q.set('line_items[0][price]', price.id); return; }
  q.set('line_items[0][price_data][currency]', 'usd');
  q.set('line_items[0][price_data][unit_amount]', String(cents));
  q.set('line_items[0][price_data][product_data][name]', name);
}

export async function buy(req, env, user, origin) {
  if (!paymentsLive(env)) return redirect('/app/plan?e=' + encodeURIComponent('Payments are not open yet.'));
  const f = await form(req);
  const p = PACKS.find(x => x.key === f.product);
  if (!p) return redirect('/app/plan?e=' + encodeURIComponent('Unknown product.'));
  try {
    const q = new URLSearchParams({
      mode: 'payment', 'line_items[0][quantity]': '1',
      client_reference_id: user.id, 'metadata[user_id]': user.id, 'metadata[product]': p.key,
      success_url: origin + '/app/plan?m=' + encodeURIComponent('Thank you. Your purchase is being added.'),
      cancel_url: origin + '/app/plan',
    });
    await setPrice(env, q, p.lookup, p.price * 100, 'QRNetworking ' + p.name);
    if (user.email) q.set('customer_email', user.email);
    const s = await stripe(env, 'checkout/sessions', q);
    return redirect(s.url);
  } catch (e) {
    return redirect('/app/plan?e=' + encodeURIComponent(String(e.message || e).slice(0, 160)));
  }
}

// Stripe-Signature: t=<unix>,v1=<hex hmac of "t.body">. 5-minute tolerance.
export async function verifyStripe(secret, header, body, nowSec = Math.floor(Date.now() / 1000)) {
  let t = '', sigs = [];
  for (const kv of String(header || '').split(',')) { const [k, v] = kv.split('='); if (k === 't') t = v; if (k === 'v1') sigs.push(v); }
  if (!t || !sigs.length || Math.abs(nowSec - Number(t)) > 300) return false;
  const want = await hmac(secret, t + '.' + body);
  return sigs.some(s => safeEqual(s, want));
}

export async function grant(env, userId, product) {
  const p = PACKS.find(x => x.key === product);
  if (!p) return;
  if (p.contacts) await env.DB.prepare('UPDATE users SET contact_credits = contact_credits + ? WHERE id = ?').bind(p.contacts, userId).run();
  if (p.days) {
    const u = await env.DB.prepare('SELECT pass_until FROM users WHERE id = ?').bind(userId).first();
    const from = u && u.pass_until > now() ? new Date(u.pass_until) : new Date();
    await env.DB.prepare('UPDATE users SET pass_until = ? WHERE id = ?').bind(new Date(from.getTime() + p.days * 864e5).toISOString(), userId).run();
  }
}

export async function stripeWebhook(req, env) {
  if (!env.STRIPE_WEBHOOK_SECRET) return json({ error: 'not configured' }, 503);
  const body = await req.text();
  if (!(await verifyStripe(env.STRIPE_WEBHOOK_SECRET, req.headers.get('stripe-signature'), body))) return json({ error: 'bad signature' }, 400);
  let ev; try { ev = JSON.parse(body); } catch { return json({ error: 'bad json' }, 400); }
  if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
    const s = ev.data && ev.data.object || {};
    const userId = (s.metadata && s.metadata.user_id) || s.client_reference_id, product = s.metadata && s.metadata.product;
    const eventId = s.metadata && s.metadata.event_id, plan = s.metadata && s.metadata.plan;
    if (s.payment_status === 'paid' && userId && eventId && TIERS[plan]) {
      const r = await env.DB.prepare('INSERT OR IGNORE INTO purchases (id,user_id,product,amount_cents,currency,created_at) VALUES (?,?,?,?,?,?)')
        .bind(String(s.id), userId, 'event:' + eventId + ':' + plan, s.amount_total || 0, s.currency || 'usd', now()).run();
      if (r.meta && r.meta.changes) {
        const ev = await env.DB.prepare('SELECT plan FROM events WHERE id = ?').bind(eventId).first();
        if (ev && tierOf(ev).max < TIERS[plan].max) await env.DB.prepare('UPDATE events SET plan = ? WHERE id = ?').bind(plan, eventId).run();
      }
    } else if (s.payment_status === 'paid' && userId && PACKS.some(p => p.key === product)) {
      const r = await env.DB.prepare('INSERT OR IGNORE INTO purchases (id,user_id,product,amount_cents,currency,created_at) VALUES (?,?,?,?,?,?)')
        .bind(String(s.id), userId, product, s.amount_total || 0, s.currency || 'usd', now()).run();
      if (r.meta && r.meta.changes) await grant(env, userId, product); // first delivery only
    }
  }
  return json({ received: true });
}

// ---------------- event plans (one-time payment per event, by participants) ----------------
export const TIERS = {
  free: { key: 'free', name: 'Free', max: 25, price: 0 },
  p100: { key: 'p100', name: 'Event 100', max: 100, price: 99, lookup: 'qrn_event_100' },
  p300: { key: 'p300', name: 'Event 300', max: 300, price: 249, lookup: 'qrn_event_300' },
  p1000: { key: 'p1000', name: 'Event 1,000', max: 1000, price: 599, lookup: 'qrn_event_1000' },
};
export const tierOf = e => TIERS[e.plan] || TIERS.free;
const unlimited = (env, user) => !paymentsLive(env) || user.role === 'admin' || user.role === 'staff';

// May `n` more participants be added to this event? Returns null when yes, or a redirect to the plan page.
export async function participantGate(env, user, e, n) {
  if (unlimited(env, user)) return null;
  const c = (await env.DB.prepare('SELECT COUNT(*) AS n FROM attendees WHERE event_id = ?').bind(e.id).first()).n;
  const t = tierOf(e);
  if (c + n <= t.max) return null;
  return redirect(`/app/events/${e.id}/plan?e=` + encodeURIComponent(`The ${t.name} plan allows up to ${t.max.toLocaleString('en-US')} participants (you have ${c}, adding ${n}). Choose a bigger plan to continue.`));
}

async function promoPct(env, e) {
  if (!e.promo_code) return 0;
  const p = await env.DB.prepare('SELECT percent_off FROM promo_codes WHERE code = ?').bind(e.promo_code).first();
  return p ? Math.min(100, p.percent_off) : 0;
}
// Upgrades pay the difference with the current plan (default in the Stripe guide), minus the event's promo code.
const upgradeCents = (e, t, pct) => Math.round((t.price - tierOf(e).price) * 100 * (100 - pct) / 100);

export async function eventPlanPage(env, user, url, e) {
  const c = (await env.DB.prepare('SELECT COUNT(*) AS n FROM attendees WHERE event_id = ?').bind(e.id).first()).n;
  const cur = tierOf(e), pct = await promoPct(env, e), live = paymentsLive(env);
  const ups = Object.values(TIERS).filter(t => t.max > cur.max);
  const card = t => { const cents = upgradeCents(e, t, pct); return `<div class="card stack"><h2>${t.name}</h2><div style="font-size:34px;font-weight:700">$${(cents / 100).toLocaleString('en-US')}</div>
<p class="muted small" style="margin:0">Up to ${t.max.toLocaleString('en-US')} participants${cur.price ? ` · you pay the difference with ${cur.name}` : ''}${pct ? ` · ${pct}% off with ${esc(e.promo_code)}` : ''}</p>
${!live ? '<button class="btn block" disabled>Payments open soon</button>' : `<form method="post" action="/app/events/${esc(e.id)}/plan"><input type="hidden" name="plan" value="${t.key}"><button class="btn block">${cents ? 'Pay and upgrade' : 'Upgrade'}</button></form>`}</div>`; };
  return appPage({
    title: 'Event plan · ' + e.name, user, active: 'event',
    body: `${flash(url)}<div class="head"><div class="small"><a href="/app/events/${esc(e.id)}">${esc(e.name)}</a></div><h1>Event plan</h1><p class="sub">One-time payment per event, based on the number of participants. Attendees never pay.</p></div>
<div class="card spread"><div class="stat"><span class="muted small">Current plan</span><b>${cur.name}</b><span class="small muted">${c} of ${cur.max.toLocaleString('en-US')} participants</span></div><a class="small" href="/pricing">See pricing</a></div>
${ups.length ? `<h2 style="margin:24px 0 12px">Upgrade</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">${ups.map(card).join('')}</div>` : '<p class="muted" style="margin-top:16px">This event is on the largest plan. For more than 1,000 participants, <a href="mailto:hello@gershon.ai?subject=QRNetworking%20quote">ask us for a quote</a>.</p>'}
<p class="small muted" style="margin-top:16px">Payments in US dollars by card through Stripe.</p>`,
  });
}

export async function buyEventPlan(req, env, user, e, origin) {
  const back = `/app/events/${e.id}/plan`;
  const f = await form(req);
  const t = TIERS[f.plan];
  if (!t || t.max <= tierOf(e).max) return redirect(back + '?e=' + encodeURIComponent('Choose a bigger plan.'));
  const cents = upgradeCents(e, t, await promoPct(env, e));
  if (cents <= 0) { // fully covered by a promo code
    await env.DB.prepare('UPDATE events SET plan = ? WHERE id = ?').bind(t.key, e.id).run();
    return redirect(`/app/events/${e.id}?m=` + encodeURIComponent(`Upgraded to ${t.name}.`));
  }
  if (!paymentsLive(env)) return redirect(back + '?e=' + encodeURIComponent('Payments are not open yet.'));
  try {
    const q = new URLSearchParams({
      mode: 'payment', 'line_items[0][quantity]': '1',
      client_reference_id: user.id, 'metadata[user_id]': user.id, 'metadata[event_id]': e.id, 'metadata[plan]': t.key,
      success_url: origin + `/app/events/${e.id}?m=` + encodeURIComponent(`Thank you. ${t.name} is being activated.`),
      cancel_url: origin + back,
    });
    await setPrice(env, q, t.lookup, cents, `QRNetworking ${t.name}${tierOf(e).price ? ` (upgrade from ${tierOf(e).name})` : ''}: ${e.name}`.slice(0, 250));
    if (user.email) q.set('customer_email', user.email);
    const s = await stripe(env, 'checkout/sessions', q);
    return redirect(s.url);
  } catch (err) {
    return redirect(back + '?e=' + encodeURIComponent(String(err.message || err).slice(0, 160)));
  }
}
