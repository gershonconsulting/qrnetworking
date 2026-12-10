// Brand colour suggestions from a company website: theme-color meta, CSS variables and the most used saturated colours.
const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const RGB = /rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/gi;

function norm(h) {
  h = h.toLowerCase().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return '#' + h;
}
const toHex = (r, g, b) => '#' + [r, g, b].map(n => Math.max(0, Math.min(255, +n)).toString(16).padStart(2, '0')).join('');

function hsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
// A badge colour must carry white text: saturated enough and not too light; dark navy/black also works.
const usable = c => { const { s, l } = hsl(c); return (s >= 0.25 && l >= 0.18 && l <= 0.62) || (l <= 0.22 && l >= 0.04 && s >= 0.2); };
const near = (a, b) => { const x = hsl(a), y = hsl(b); return Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h)) < 14 && Math.abs(x.l - y.l) < 0.12 && Math.abs(x.s - y.s) < 0.25; };

export function extractColors(text) {
  const score = new Map();
  const add = (c, w) => score.set(c, (score.get(c) || 0) + w);
  const t = String(text || '');
  for (const m of t.matchAll(/<meta[^>]+name=["'](?:theme-color|msapplication-TileColor)["'][^>]*>/gi)) {
    const v = m[0].match(/content=["']([^"']+)["']/i)?.[1] || '';
    const h = v.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i); if (h) add(norm(h[0]), 50);
  }
  for (const m of t.matchAll(/--[\w-]*(?:primary|brand|accent|main|theme)[\w-]*\s*:\s*([^;}\n]+)/gi)) {
    const h = m[1].match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i); if (h) add(norm(h[0]), 20);
    const r = m[1].match(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/i); if (r) add(toHex(r[1], r[2], r[3]), 20);
  }
  for (const m of t.matchAll(HEX)) add(norm(m[0]), 1);
  for (const m of t.matchAll(RGB)) add(toHex(m[1], m[2], m[3]), 1);
  const out = [];
  for (const [c] of [...score].filter(([c]) => usable(c)).sort((a, b) => b[1] - a[1])) {
    if (!out.some(o => near(o, c))) out.push(c);
    if (out.length === 6) break;
  }
  return out;
}

async function getText(url, max = 600000) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; QRNetworking badge colours)', accept: 'text/html,text/css,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.text()).slice(0, max);
}

export async function colorsFromWebsite(site) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(site) ? site : 'https://' + site); } catch { return { error: 'Enter the company website first.' }; }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(u.hostname) || !u.hostname.includes('.')) return { error: 'Enter a public website address.' };
  let html;
  try { html = await getText(u.toString()); } catch { return { error: 'Could not read that website.' }; }
  let text = html;
  const css = [...html.matchAll(/<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]*>/gi)].map(m => m[0].match(/href=["']([^"']+)["']/i)?.[1]).filter(Boolean).slice(0, 3);
  for (const href of css) { try { text += '\n' + await getText(new URL(href, u).toString(), 400000); } catch {} }
  const colors = extractColors(text);
  return colors.length ? { colors } : { error: 'No brand colours found on that website.' };
}
