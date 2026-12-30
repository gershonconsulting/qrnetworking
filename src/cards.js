// QR codes, vCards, CSV and parsing of scanned QR content.
import qrcode from 'qrcode-generator';
import { normLinkedIn, normUrl, isEmail } from './lib.js';

export function qrSvg(text, { margin = 2 } = {}) {
  const q = qrcode(0, 'M');
  q.addData(String(text));
  q.make();
  return q.createSvgTag({ cellSize: 4, margin, scalable: true });
}

const vEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

export function vcard(c) {
  const parts = String(c.name || '').trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : '';
  const first = parts.join(' ');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(first)};;;`, `FN:${vEsc(c.name || '')}`];
  if (c.company) lines.push(`ORG:${vEsc(c.company)}`);
  if (c.title) lines.push(`TITLE:${vEsc(c.title)}`);
  if (c.email) lines.push(`EMAIL;TYPE=INTERNET:${vEsc(c.email)}`);
  if (c.phone) lines.push(`TEL;TYPE=CELL:${vEsc(c.phone)}`);
  if (c.linkedin_url) lines.push(`URL;TYPE=LinkedIn:${c.linkedin_url}`, `X-SOCIALPROFILE;TYPE=linkedin:${c.linkedin_url}`);
  if (c.website) lines.push(`URL:${c.website}`);
  if (c.notes) lines.push(`NOTE:${vEsc(c.notes)}`);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // no formula injection in Excel
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function csv(rows, cols) {
  return '\uFEFF' + [cols.map(c => csvCell(c[1])).join(','), ...rows.map(r => cols.map(c => csvCell(r[c[0]])).join(','))].join('\r\n') + '\r\n';
}

// Parse a pasted CSV (attendee import). Returns array of objects keyed by lower-case header.
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  text = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === '\t' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(x => x.trim())) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  const known = ['name', 'full name', 'first name', 'email', 'company'];
  const hasHeader = head.some(h => known.includes(h));
  const keys = hasHeader ? head : ['name', 'title', 'company', 'email', 'linkedin', 'phone', 'category'];
  return (hasHeader ? rows.slice(1) : rows).map(r => {
    const o = {};
    keys.forEach((k, i) => { o[k] = (r[i] || '').trim(); });
    return o;
  });
}

export function attendeeFromRow(o) {
  const pick = (...ks) => { for (const k of ks) if (o[k]) return o[k]; return ''; };
  let name = pick('name', 'full name', 'fullname');
  if (!name) name = [pick('first name', 'firstname', 'first'), pick('last name', 'lastname', 'last')].filter(Boolean).join(' ');
  return {
    name,
    title: pick('title', 'job title', 'position', 'role'),
    company: pick('company', 'organization', 'organisation', 'org'),
    email: pick('email', 'e-mail', 'email address'),
    phone: pick('phone', 'mobile', 'tel'),
    linkedin_url: normLinkedIn(pick('linkedin', 'linkedin url', 'linkedin_url', 'linkedin profile')),
    category: pick('category', 'type', 'badge type') || 'Attendee',
  };
}

function unfold(s) { return s.replace(/\r?\n[ \t]/g, ''); }
const vUn = s => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();

// Turn raw QR text into contact fields. `origin` lets us recognise our own badge links.
export function parseScan(raw, origin = '') {
  const text = String(raw || '').trim();
  const out = { name: '', title: '', company: '', email: '', phone: '', linkedin_url: '', website: '', notes: '', raw: text.slice(0, 4000), token: '', badge: false };
  if (!text) return out;

  // Our own badge / card link: https://www.qrnetworking.com/c/<token>
  const own = text.match(/^https?:\/\/(?:www\.)?(?:qrnetworking\.com|[^/]+)\/c\/([a-z0-9]{6,40})(?:[/?#.]|$)/i);
  if (own && (/qrnetworking\.com/i.test(text) || (origin && text.startsWith(origin)))) { out.token = own[1].toLowerCase(); return out; }

  if (/^BEGIN:VCARD/i.test(text)) {
    for (const line of unfold(text).split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const key = line.slice(0, i).toUpperCase().split(';')[0].replace(/^ITEM\d+\./, '');
      const val = line.slice(i + 1);
      if (key === 'FN') out.name = vUn(val);
      else if (key === 'N' && !out.name) { const [l, f] = val.split(';'); out.name = [vUn(f), vUn(l)].filter(Boolean).join(' '); }
      else if (key === 'ORG') out.company = vUn(val.split(';')[0]);
      else if (key === 'TITLE') out.title = vUn(val);
      else if (key === 'EMAIL' && !out.email) out.email = vUn(val);
      else if (key === 'TEL' && !out.phone) out.phone = vUn(val);
      else if (key === 'URL' || key === 'X-SOCIALPROFILE') {
        const u = vUn(val);
        if (/linkedin\.com/i.test(u)) out.linkedin_url = normLinkedIn(u);
        else if (!out.website) out.website = normUrl(u);
      } else if (key === 'NOTE') out.notes = vUn(val);
    }
    return out;
  }

  if (/^MECARD:/i.test(text)) {
    for (const part of text.slice(7).split(/(?<!\\);/)) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      const k = part.slice(0, i).toUpperCase(), v = vUn(part.slice(i + 1));
      if (k === 'N') { const [l, f] = v.split(','); out.name = f ? `${f.trim()} ${l.trim()}` : l.trim(); }
      else if (k === 'EMAIL') out.email = v;
      else if (k === 'TEL' && !out.phone) out.phone = v;
      else if (k === 'ORG') out.company = v;
      else if (k === 'TITLE') out.title = v;
      else if (k === 'URL') { if (/linkedin\.com/i.test(v)) out.linkedin_url = normLinkedIn(v); else out.website = normUrl(v); }
      else if (k === 'NOTE') out.notes = v;
    }
    return out;
  }

  // Trade-show badge links (original QRNetworking app, CES 2026 and NRF 2026 used the same parser):
  // https://l4e.us/AKL/19645/LASTNAME/FIRSTNAME/COMPANY-NAME  -> the last 3 path segments are LAST / FIRST / COMPANY.
  // Accepted on l4e.us, and on any other host when the URL has 5+ path segments and the last 3 are upper-case name words.
  const badge = text.match(/^https?:\/\/([^/?#]+)\/([^?#]+)/i);
  if (badge) {
    let seg = [];
    try { seg = badge[2].split('/').filter(Boolean).map(s => decodeURIComponent(s.replace(/\+/g, ' '))); } catch {}
    const nameLike = s => /^[\p{Lu}0-9][\p{Lu}0-9 .'&_-]*$/u.test(s) && /\p{L}/u.test(s);
    const l4e = /(^|\.)l4e\.us$/i.test(badge[1]);
    if (seg.length >= 5 && (l4e || seg.slice(-3).every(nameLike))) {
      const cap = w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '';
      const words = s => s.split(/[-_ ]+/).filter(Boolean).map(cap).join(' ');
      const [last, first, company] = seg.slice(-3);
      out.name = [words(first), words(last)].filter(Boolean).join(' ');
      out.company = words(company);
      out.website = '';
      out.badge = true; // a trade-show badge: counts for the ranking
      return out;
    }
  }

  if (/linkedin\.com\/in\//i.test(text)) { out.linkedin_url = normLinkedIn(text.match(/\S*linkedin\.com\/in\/[^\s?#]+/i)[0]); return out; }
  if (/^mailto:/i.test(text)) { out.email = decodeURIComponent(text.slice(7).split('?')[0]); return out; }
  if (isEmail(text)) { out.email = text; return out; }
  if (/^https?:\/\//i.test(text)) { out.website = normUrl(text); return out; }

  // Plain text badges (often "Name\nCompany\nTitle" or "Name|Company|Email")
  const parts = text.split(/\r?\n|\|/).map(s => s.trim()).filter(Boolean);
  for (const p of parts) {
    if (!out.email && isEmail(p)) out.email = p;
    else if (!out.phone && /^\+?[\d ().-]{7,}$/.test(p)) out.phone = p;
  }
  const words = parts.filter(p => !isEmail(p) && !/^\+?[\d ().-]{7,}$/.test(p));
  if (words.length && words.length <= 4 && words[0].length <= 60) {
    out.name = words[0] || '';
    out.company = words[1] || '';
    out.title = words[2] || '';
  } else out.notes = text.slice(0, 1000);
  return out;
}

export function linkedInSearchUrl(c) {
  const q = [c.name, c.company].filter(Boolean).join(' ');
  return 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(q);
}
