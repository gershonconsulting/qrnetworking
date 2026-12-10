// Printable badges: 3 formats, event logo and colour, big first name, title and company.
import { esc } from './lib.js';
import { qrSvg } from './cards.js';

// One format for now (Olivier 2026-12-10): adhesive labels 4 × 3⅓ in, 6 per US letter sheet
// (Avery 5164 / 8164 layout: 0.5 in top margin, 0.156 in side margins, 0.1875 in between columns, no gap between rows).
export const FORMATS = {
  label6: { label: 'Adhesive labels 4 × 3⅓ in, 6 per letter sheet (Avery 5164 / 8164 layout)', w: 4, h: 3.333, cols: 2, perPage: 6 },
};
export const fmtOf = () => 'label6';

export function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
}

// Shrinks long names so they stay on one line in the 2.6 in text column.
const fit = (t, pt, chars, min) => (t.length > chars ? ` style="font-size:${Math.max(min, Math.floor(pt * chars / t.length))}pt"` : '');

export function badgeHtml(a, e, origin) {
  const color = /^#[0-9a-f]{6}$/i.test(e?.color || '') ? e.color : '#FE1B04';
  const { first, last } = splitName(a.name);
  const logo = e?.logo && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(e.logo) ? `<img class="lg" src="${e.logo}" alt="">` : '';
  return `<div class="bdg f${fmtOf(e)}" style="--c:${esc(color)}">
<div class="bt">${logo}<span class="ev">${esc(e?.name || 'QRNetworking')}</span></div>
<div class="bb"><div class="tx"><div class="fn"${fit(first, 36, 7.5, 18)}>${esc(first)}</div>${last ? `<div class="ln"${fit(last, 17, 16, 11)}>${esc(last)}</div>` : ''}${a.title ? `<div class="ti">${esc(a.title)}</div>` : ''}${a.company ? `<div class="co">${esc(a.company)}</div>` : ''}</div>
<div class="q">${qrSvg(origin + '/c/' + a.card_token, { margin: 1 })}<div class="hint">Scan to connect</div></div></div>
<div class="cat">${esc((a.category || 'Attendee').toUpperCase())}</div><div class="by">QRNetworking.com</div></div>`;
}

const CSS = `body{background:#F5F6F8}
.sheet{display:grid;gap:0;justify-content:center;padding:16px}
.bdg{background:#fff;border:1px dashed #CDD2DA;display:flex;flex-direction:column;overflow:hidden;break-inside:avoid;page-break-inside:avoid;position:relative}
.bt{background:var(--c);color:#fff;display:flex;align-items:center;gap:10px;overflow:hidden}
.bt .lg{object-fit:contain;background:#fff;border-radius:6px;padding:3px}
.bt .ev{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bb{flex:1;display:flex;min-height:0}
.tx{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center}
.fn{font-weight:800;line-height:1;letter-spacing:-.02em;overflow-wrap:anywhere}
.ln{font-weight:600;line-height:1.05;color:#24324A;overflow-wrap:anywhere}
.ti{color:#24324A;line-height:1.15;margin-top:.5em}
.co{font-weight:700;line-height:1.15;margin-top:.15em;color:var(--c)}
.q{display:flex;flex-direction:column;align-items:center;justify-content:center}.q svg{display:block;width:100%;height:auto}
.hint{color:#556070;text-align:center}
.cat{background:var(--c);color:#fff;text-align:center;font-weight:800;letter-spacing:.14em}
.by{position:absolute;right:6px;bottom:2px;font-size:5pt;color:rgba(255,255,255,.75)}
/* 4 x 3.333 adhesive label */
.flabel6{width:4in;height:3.333in;border:0}
.flabel6 .bt{height:.6in;padding:0 .16in;font-size:12.5pt}.flabel6 .lg{height:.46in;max-width:1.4in}
.flabel6 .bb{padding:.1in .18in;gap:.12in}.flabel6 .fn{font-size:36pt}.flabel6 .ln{font-size:17pt}.flabel6 .ti{font-size:13pt}.flabel6 .co{font-size:16pt}
.flabel6 .q{width:1.1in}.flabel6 .hint{font-size:6.5pt;margin-top:2px}.flabel6 .cat{font-size:15pt;padding:.06in}
/* one letter sheet: exact label positions */
.page{width:8.5in;height:11in;box-sizing:border-box;padding:.5in .156in;display:grid;grid-template-columns:repeat(2,4in);grid-template-rows:repeat(3,3.333in);column-gap:.1875in;row-gap:0;align-content:start;background:#fff;margin:0 auto 24px;box-shadow:0 4px 24px rgba(14,23,38,.12);page-break-after:always;break-after:page}
.page .bdg{outline:1px dashed #CDD2DA}
.bar{display:flex;gap:10px;justify-content:center;align-items:center;padding:16px;flex-wrap:wrap}
@page{size:letter;margin:0}
@media print{body{background:#fff}.bar{display:none}.page{margin:0;box-shadow:none}.page .bdg{outline:0}.page:last-child{page-break-after:auto;break-after:auto}}`;

function pages(badges, n) {
  const out = [];
  for (let i = 0; i < badges.length; i += n) out.push(`<div class="page">${badges.slice(i, i + n).join('')}</div>`);
  return out.join('') || '<div class="page"></div>';
}

export function badgesSheet(title, badges, e) {
  const f = FORMATS[fmtOf(e)];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"><style>body{margin:0;font-family:Inter,system-ui,sans-serif;color:#0E1726}${CSS}
.btn{height:40px;padding:0 16px;border:0;border-radius:8px;background:#FE1B04;color:#fff;font:inherit;font-weight:600;cursor:pointer}</style></head>
<body><div class="bar"><button class="btn" onclick="print()">Print badges</button><span style="color:#556070;font-size:13px">${esc(f.label)}. Print at 100% / actual size (no scaling, no margins).</span></div>${pages(badges, f.perPage)}</body></html>`;
}

// Reads an uploaded logo (File from a multipart form) into a data: URL. Returns { logo } or { error }.
export async function readLogo(file) {
  if (!file || typeof file === 'string' || !file.size) return {};
  const types = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!types.includes(file.type)) return { error: 'The logo must be a PNG, JPG, WebP or SVG image.' };
  if (file.size > 300 * 1024) return { error: 'The logo must be 300 KB or less.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { logo: `data:${file.type};base64,${btoa(bin)}` };
}
