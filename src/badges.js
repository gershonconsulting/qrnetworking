// Printable badges: 3 formats, event logo and colour, big first name, title and company.
import { esc } from './lib.js';
import { qrSvg } from './cards.js';

export const FORMATS = {
  '4x3': { label: '4 × 3 in landscape (6 per letter page)', w: 4, h: 3, cols: 2 },
  '4x6': { label: '4 × 6 in portrait (2 per letter page)', w: 4, h: 6, cols: 2 },
  cr80: { label: 'Card 2.125 × 3.375 in, CR80 (9 per letter page)', w: 2.125, h: 3.375, cols: 3 },
};
export const fmtOf = e => (FORMATS[e?.badge_format] ? e.badge_format : '4x3');

export function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
}

export function badgeHtml(a, e, origin) {
  const color = /^#[0-9a-f]{6}$/i.test(e?.color || '') ? e.color : '#FE1B04';
  const { first, last } = splitName(a.name);
  const logo = e?.logo && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(e.logo) ? `<img class="lg" src="${e.logo}" alt="">` : '';
  return `<div class="bdg f${fmtOf(e)}" style="--c:${esc(color)}">
<div class="bt">${logo}<span class="ev">${esc(e?.name || 'QRNetworking')}</span></div>
<div class="bb"><div class="tx"><div class="fn">${esc(first)}</div>${last ? `<div class="ln">${esc(last)}</div>` : ''}${a.title ? `<div class="ti">${esc(a.title)}</div>` : ''}${a.company ? `<div class="co">${esc(a.company)}</div>` : ''}</div>
<div class="q">${qrSvg(origin + '/c/' + a.card_token, { margin: 1 })}<div class="hint">Scan to connect</div></div></div>
<div class="cat">${esc((a.category || 'Attendee').toUpperCase())}</div><div class="by">QRNetworking.com</div></div>`;
}

const CSS = `@page{size:letter;margin:0.4in}
body{background:#F5F6F8}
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
/* 4 x 3 landscape */
.f4x3{width:4in;height:3in}
.f4x3 .bt{height:.55in;padding:0 .14in;font-size:12pt}.f4x3 .lg{height:.42in;max-width:1.3in}
.f4x3 .bb{padding:.08in .16in;gap:.12in}.f4x3 .fn{font-size:34pt}.f4x3 .ln{font-size:16pt}.f4x3 .ti{font-size:12.5pt}.f4x3 .co{font-size:15pt}
.f4x3 .q{width:1.05in}.f4x3 .hint{font-size:6.5pt;margin-top:2px}.f4x3 .cat{font-size:14pt;padding:.05in}
/* 4 x 6 portrait */
.f4x6{width:4in;height:6in}
.f4x6 .bt{height:1.05in;padding:0 .2in;font-size:15pt;flex-direction:column;justify-content:center;gap:4px}.f4x6 .lg{height:.6in;max-width:2.6in}
.f4x6 .bb{flex-direction:column;padding:.2in .25in .1in;text-align:center}.f4x6 .fn{font-size:50pt}.f4x6 .ln{font-size:24pt}.f4x6 .ti{font-size:16pt}.f4x6 .co{font-size:20pt}
.f4x6 .q{width:1.7in;margin:.12in auto 0}.f4x6 .hint{font-size:8pt;margin-top:3px}.f4x6 .cat{font-size:22pt;padding:.1in}
/* CR80 card portrait */
.fcr80{width:2.125in;height:3.375in}
.fcr80 .bt{height:.5in;padding:0 .08in;font-size:7.5pt;flex-direction:column;justify-content:center;gap:2px}.fcr80 .lg{height:.28in;max-width:1.6in;border-radius:4px;padding:2px}
.fcr80 .bb{flex-direction:column;padding:.08in .1in .04in;text-align:center}.fcr80 .fn{font-size:22pt}.fcr80 .ln{font-size:11pt}.fcr80 .ti{font-size:8.5pt;margin-top:.3em}.fcr80 .co{font-size:10pt}
.fcr80 .q{width:.95in;margin:.05in auto 0}.fcr80 .hint{font-size:5pt}.fcr80 .cat{font-size:9pt;padding:.03in}.fcr80 .by{font-size:4pt}
.bar{display:flex;gap:10px;justify-content:center;align-items:center;padding:16px;flex-wrap:wrap}
@media print{body{background:#fff}.sheet{padding:0}.bar{display:none}.bdg{border-color:#E3E6EB}}`;

export function badgesSheet(title, badges, e) {
  const f = FORMATS[fmtOf(e)];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"><style>body{margin:0;font-family:Inter,system-ui,sans-serif;color:#0E1726}${CSS}
.sheet{grid-template-columns:repeat(${f.cols},${f.w}in)}
.btn{height:40px;padding:0 16px;border:0;border-radius:8px;background:#FE1B04;color:#fff;font:inherit;font-weight:600;cursor:pointer}</style></head>
<body><div class="bar"><button class="btn" onclick="print()">Print badges</button><span style="color:#556070;font-size:13px">${esc(f.label)}. Cut along the dashed lines.</span></div><div class="sheet">${badges.join('')}</div></body></html>`;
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
