// Email through Resend (secret RESEND_API_KEY). Sender defaults to the verified gershon.ai domain.
// New-user alerts (Olivier 2026-12-11) go to NOTIFY_EMAIL if set, else to every active admin with an email.
import { esc } from './lib.js';

export async function sendEmail(env, to, subject, text, htmlBody) {
  if (!env.RESEND_API_KEY || !to || (Array.isArray(to) && !to.length)) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'QRNetworking <notifications@gershon.ai>', to: Array.isArray(to) ? to : [to], subject, text, ...(htmlBody ? { html: htmlBody } : {}) }),
  }).catch(() => null);
  return !!(r && r.ok);
}

export async function adminRecipients(env) {
  if (env.NOTIFY_EMAIL) return String(env.NOTIFY_EMAIL).split(/[,\s]+/).filter(Boolean);
  const r = (await env.DB.prepare("SELECT email FROM users WHERE role = 'admin' AND active = 1 AND email IS NOT NULL AND email != ''").all()).results;
  return [...new Set(r.map(x => x.email))];
}

// Subject standard: the CLIENT part is a company, never a person.
const FREE_MAIL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|ymail|icloud|me|mac|aol|gmx|proton|protonmail|orange|free|wanadoo|laposte|sfr)\./;
const companyOf = email => { const d = String(email || '').toLowerCase().split('@')[1] || ''; return !d || FREE_MAIL.test(d) ? 'Unknown company' : d; };

// Never throws: a failed alert must not break sign-up.
export async function notifyNewUser(env, u, origin, how = 'Sign in with LinkedIn') {
  try {
    const to = await adminRecipients(env);
    if (!to.length) return false;
    const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;
    const who = u.name || u.email || 'Someone';
    const lines = [['Name', u.name], ['Email', u.email], ['How', how], ['Account', u.id], ['Total users', String(total)]].filter(x => x[1]);
    const text = `New user on QRNetworking.com\n\n${lines.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nUsers: ${origin}/app/admin\n`;
    const htmlBody = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#141821"><p><b>New user on QRNetworking.com</b></p><table cellpadding="4">${lines.map(([k, v]) => `<tr><td style="color:#6B7180">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table><p><a href="${esc(origin)}/app/admin">Open Users</a></p></div>`;
    return await sendEmail(env, to, `QRNetworking by Gershon.AI - ${companyOf(u.email)} - New registration - ${who}`, text, htmlBody);
  } catch { return false; }
}
