// Points and rank by scans (Olivier 2026-12-30), and the prize for the top scanner.
// Counts: each different badge once per user, read by the camera: QRNetworking badges/cards and trade-show badge links.
// Does not count: pasted text, other QR codes, our test badges, your own badge, badges of an event you created yourself.
// A made-up QR code cannot be told from a real one here, so an admin checks the top scanners before a prize is given.
// The prize is shown only with var CONTEST = "on".
import { esc, now } from './lib.js';
import { fold, isTestBadge } from './lookup.js';
import { publicPage } from './ui.js';

export const POINTS = 10; // per badge
const PRIZE = 'Ray-Ban Meta smart glasses';
const endOf = env => env.CONTEST_END || '2027-01-10T08:00:00.000Z'; // January 9, 2027, end of day in Las Vegas
export const contestOn = env => env.CONTEST === 'on';
const contestOpen = env => contestOn(env) && now() < endOf(env);

// What a scan is worth: { person } or null. `p` comes from parseScan, `card` from findCard for our own badges.
export function scoreOf(user, p, card = null) {
  if (card) return card.event_owner && card.event_owner === user.id ? null : { person: 't:' + card.card_token };
  if (!p?.badge || isTestBadge(p.raw)) return null;
  const name = fold(p.name) || String(p.name).toLowerCase();
  return name ? { person: `b:${name}|${fold(p.company).slice(0, 10)}` } : null; // shows cut long company names
}

// Record scans; returns how many were new. Two queries whatever the number of scans.
export async function award(env, user, scores) {
  const list = scores.filter(Boolean);
  if (!list.length) return 0;
  const t = now();
  const [ins] = await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO badge_scans (user_id, person, contact_id, created_at) VALUES ${list.map(() => '(?,?,?,?)').join(',')}`)
      .bind(...list.flatMap(s => [user.id, s.person, s.contact_id || '', t])),
    env.DB.prepare(`UPDATE users SET scans = (SELECT COUNT(*) FROM badge_scans WHERE user_id = ?1),
      last_scan_at = COALESCE((SELECT MAX(created_at) FROM badge_scans WHERE user_id = ?1), '') WHERE id = ?1`).bind(user.id),
  ]);
  return ins.meta?.changes || 0;
}

// The Gershon team is not ranked: admin and staff roles, company addresses, and the addresses that get the alerts.
export function isTeam(env, u) {
  const e = String(u.email || '').toLowerCase();
  return u.id === 'owner' || u.role === 'admin' || u.role === 'staff' || /@(gershonconsulting\.com|gershon\.ai)$/.test(e)
    || (!!e && String(env.NOTIFY_EMAIL || '').toLowerCase().split(/[,;\s]+/).includes(e));
}

// More scans first; on a tie, whoever got there first.
const ahead = (a, b) => b.scans - a.scans || (a.last_scan_at < b.last_scan_at ? -1 : a.last_scan_at > b.last_scan_at ? 1 : 0);
export function rankOf(env, rows, user) {
  const me = rows.find(r => r.id === user.id);
  if (!me?.scans) return { scans: 0, team: isTeam(env, user) };
  const better = rows.filter(r => r.id !== me.id && !isTeam(env, r) && ahead(r, me) < 0).sort(ahead);
  const next = better[better.length - 1];
  return { rank: better.length + 1, scans: me.scans, points: me.scans * POINTS, team: isTeam(env, me), toNext: next ? next.scans - me.scans + 1 : 0 };
}
export async function myRank(env, user) {
  return rankOf(env, (await env.DB.prepare('SELECT id, email, role, scans, last_scan_at FROM users WHERE active = 1 AND scans > 0').all()).results, user);
}

const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
export function rankLine(r) {
  if (!r.scans) return 'Scan your first badge to get your rank.';
  return r.team ? `You would be #${r.rank} using this app, with ${plural(r.scans, 'scan')}. The Gershon team is not ranked.`
    : `You are #${r.rank} using this app, with ${plural(r.scans, 'scan')}.`;
}

export async function rankBox(env, user) {
  const r = await myRank(env, user);
  return `<div class="card spread" id="rank" style="margin-bottom:16px;background:var(--ink);color:#fff;border:0"><div class="row" style="flex-wrap:nowrap;gap:16px">
${r.rank ? `<b class="mono" style="font-size:38px;line-height:1;color:#FF6A57">#${r.rank}</b>` : ''}<div><b style="font-size:17px">${rankLine(r)}</b>
<div class="small" style="margin-top:4px;color:#C9D1DD">${r.scans ? plural(r.points, 'point') + '. ' : ''}${r.toNext ? `${plural(r.toNext, 'more scan')} to move up. ` : ''}Each new badge you scan gives ${POINTS} points.</div></div></div></div>`;
}

// ---------------- the prize (hidden until CONTEST = "on") ----------------
export function prizeBanner(env) {
  return contestOpen(env) ? `<div class="notice" id="prize" style="margin-bottom:16px"><b>Scan the most badges, win ${PRIZE}.</b> The eligible person with the most scans when January 9 ends (Las Vegas time) wins. The winner is told on January 10. Free to take part, any country, 18+. Void where prohibited. <a href="/prize">Rules</a></div>` : '';
}

export function prizePage(user) {
  const s = (h, b) => `<h2 style="margin-top:26px">${h}</h2><div class="muted" style="line-height:1.65;margin-top:6px">${b}</div>`;
  return publicPage({
    title: 'Prize rules · QRNetworking', user,
    body: `<div class="wrap" style="max-width:820px;margin-top:24px"><div class="card">
<h1>Top scanner prize: official rules</h1><p class="sub">No purchase necessary. A purchase does not improve your chances of winning. Void where prohibited.</p>
${s('1. Who runs it', 'Gershon Consulting, 322 W 52nd Street, Suite 158, New York, NY 10019. Nobody else sponsors, runs or endorses this contest. That includes Ray-Ban, EssilorLuxottica, Meta, LinkedIn, CES and the Consumer Technology Association. Their names belong to them.')}
${s('2. Who can win', 'Anyone aged 18 or over with a QRNetworking account, in any country, except residents of Arizona (USA) and of any place where the law forbids this contest or requires us to register it first. The Gershon Consulting team, their families and their households cannot win. Everyone else still gets a rank, but no prize.')}
${s('3. Dates', 'Scans count from December 30, 2026 until January 9, 2027 at 11:59 pm Pacific Time. Our server clock decides. Scans made before you register count when you register, so register before the end.')}
${s('4. How to take part', `Scan badges with the camera in QRNetworking and register with LinkedIn. It is free. Each different badge gives ${POINTS} points, once. These do not count: pasted text, QR codes that are not event badges, test badges, your own badge, and badges from an event you created in the app. Ask people before you scan their badge, and follow the rules of the event you are at.`)}
${s('5. How the winner is chosen', 'The eligible person with the most points wins. Nothing is drawn at random. If two people have the same points, the one who reached them first wins.')}
${s('6. Fair play', 'We check the top scans before we give the prize. We remove scans of made-up or copied codes, scans made by software, and scans shared between accounts, and we may disqualify the person. We may ask the winner to confirm who they are and that they qualify.')}
${s('7. The prize', `One pair of ${PRIZE} (Ray-Ban Meta Gen 2 Wayfarer or similar). Approximate retail value: $379. One prize in total. It cannot be exchanged for cash. If it is not available, or cannot be delivered or used in the country of the winner, we give a prize of the same value or more. We pay delivery and send it within 30 days after the winner is confirmed. The winner pays any tax and customs duty due.`)}
${s('8. How the winner is told', 'By email on January 10, 2027, at the address of their QRNetworking account. The winner has 7 days to answer. After that the prize goes to the next eligible person.')}
${s('9. Your data', 'We use your account and scan count to rank you and to contact the winner. Other users see no names. We publish the name of the winner only with their consent. To ask who won, write to us before February 28, 2027.')}
${s('10. Other terms', 'If fraud or a technical problem makes the contest unfair, we may change, pause or end it, and we then choose the winner from the valid scans made until that moment. Nevada law applies, without taking away rights that the law of your country gives you (until December 31, 2026 these rules named New York law; nothing else changed). Questions: <a href="mailto:privacy@qrnetworking.com">privacy@qrnetworking.com</a>.')}
</div></div>`,
  });
}

// ---------------- admin: who is ahead, and is it real? ----------------
export async function standings(env) {
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.email, u.role, COUNT(*) AS scans, MAX(b.created_at) AS last_scan_at,
      COUNT(DISTINCT substr(b.created_at, 1, 16)) AS minutes, SUM(CASE WHEN k.lookup = 'found' THEN 1 ELSE 0 END) AS found
    FROM badge_scans b JOIN users u ON u.id = b.user_id LEFT JOIN contacts k ON k.id = b.contact_id
    WHERE u.active = 1 AND b.created_at < ? GROUP BY u.id`).bind(endOf(env)).all()).results;
  const top = rows.sort(ahead).slice(0, 20);
  let n = 0;
  return `<h2 style="margin:0 0 6px">Top scanners</h2><p class="muted small" style="margin:0 0 12px">Scans until ${esc(endOf(env).slice(0, 16).replace('T', ' '))} UTC. Before giving a prize, check that the scans are real people: many scans in very few minutes, or few people found by the search, is a warning sign.</p>
${top.length ? `<div class="tablewrap" style="margin-bottom:20px"><table><thead><tr><th>Rank</th><th>User</th><th>Scans</th><th>Found by search</th><th>Different minutes</th><th>Last scan (UTC)</th></tr></thead><tbody>${top.map(u => `<tr>
<td class="mono">${isTeam(env, u) ? '<span class="pill">Team</span>' : '#' + ++n}</td><td><b>${esc(u.name || '—')}</b><div class="small muted">${esc(u.email)}</div></td><td class="mono">${u.scans}</td><td class="mono">${u.found}</td><td class="mono">${u.minutes}</td><td class="small muted">${esc(u.last_scan_at.slice(0, 16).replace('T', ' '))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="card muted" style="margin-bottom:20px">No badge scans yet.</div>'}`;
}
