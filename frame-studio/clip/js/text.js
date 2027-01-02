// Titles, drawn with canvas 2D so Hebrew shaping and direction come from the browser.
import { FONTS } from './model.js';
const eo = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3, back = (t) => { t = Math.min(1, Math.max(0, t)); return 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; }, cl = (x) => Math.min(1, Math.max(0, x));
const SMALL = { karantina: 1.3, hand: 1.08, bellefair: 1.1, fredoka: .92, suez: .95 };

function wrap(x, text, max) {
  const out = [];
  for (const para of text.split('\n')) { let line = ''; for (const w of para.split(/\s+/).filter(Boolean)) { const n = line ? line + ' ' + w : w; if (line && x.measureText(n).width > max) { out.push(line); line = w; } else line = n; } if (line) out.push(line); }
  return out;
}
/** Text layout of one shot; cached by its inputs. */
export function layout(x, W, H, s, P) {
  const f = FONTS[s.font || P.font] ? (s.font || P.font) : 'suez', fam = `"${FONTS[f][0]}", "Assistant", sans-serif`, U = Math.min(W, H * .8), max = W * .84;
  let size = U * .118 * (SMALL[f] || 1) * (s.tsize || 1), lines;
  for (let i = 0; i < 14; i++) { x.font = `700 ${size}px ${fam}`; lines = wrap(x, s.text || '', max); if (lines.length <= 3 && lines.every((l) => x.measureText(l).width <= max)) break; size *= .9; }
  const ss = Math.max(U * .036, Math.min(size * .42, U * .05)); x.font = `700 ${ss}px "Assistant", sans-serif`; const sub = s.sub ? wrap(x, s.sub, max) : [];
  const lh = size * (f === 'karantina' ? .92 : 1.12), h = lines.length * lh + (sub.length ? ss * .7 + sub.length * ss * 1.3 : 0);
  const pos = s.pos || 'bottom', top = pos === 'top' ? H * .1 : pos === 'center' ? (H - h) / 2 : H * (H > W ? .86 : .92) - h;
  return { fam, size, ss, lines, sub, lh, h, top, mid: (top + h / 2) / H };
}
/** Draws the titles at local time t. Returns a key that changes only when the picture does. */
export function textKey(s, t, dur) { if (!s?.text && !s?.sub) return ''; const inn = Math.min(1.5, dur * .45), out = Math.min(.4, dur * .2); const p = t < inn ? 'i' + Math.round(t * 60) : t > dur - out ? 'o' + Math.round(t * 60) : 'h'; return [s.id, s.text, s.sub, s.pos, s.tsize, s.tstyle, s.font, dur, p].join('|'); }
export function drawText(x, W, H, s, t, dur, P) {
  x.clearRect(0, 0, W, H); const L = layout(x, W, H, s, P), st = s.tstyle || P.tstyle, inn = Math.min(1.5, dur * .45), out = Math.min(.4, dur * .2), g = t > dur - out ? 1 - (t - dur + out) / out : 1, p = t / inn;
  x.save(); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const words = L.lines.reduce((n, l) => n + l.split(' ').length, 0); let k = 0;
  const paint = (str, cx, y, size) => { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = size * .22; x.shadowOffsetY = size * .035; x.fillStyle = '#fff'; x.fillText(str, cx, y); x.shadowColor = 'transparent'; const q = x.createLinearGradient(0, y - size * .8, 0, y + size * .15); q.addColorStop(0, '#fff'); q.addColorStop(.62, '#fff'); q.addColorStop(1, P.pal[0]); x.fillStyle = q; x.fillText(str, cx, y); };
  L.lines.forEach((line, i) => {
    const y = L.top + L.size * .86 + i * L.lh; x.font = `700 ${L.size}px ${L.fam}`; const lw = x.measureText(line).width;
    if (st === 'reveal') {     // written from the right, as Hebrew is
      const q = cl((p * (L.lines.length + .4) - i) / 1.1), edge = W / 2 + lw / 2 + L.size * .3 - q * (lw + L.size * .9);
      if (q <= 0) return; x.save(); x.globalAlpha = g; paint(line, W / 2, y, L.size); if (q < 1) { x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; const m = x.createLinearGradient(edge - L.size * .35, 0, edge + L.size * .35, 0); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, y - L.size * 1.1, W, L.size * 1.5); } x.restore(); return;
    }
    if (st === 'soft') { const q = eo(p * 1.1 - i * .2); x.save(); x.globalAlpha = q * g; x.translate(0, (1 - q) * L.size * .12); paint(line, W / 2, y, L.size); x.restore(); return; }
    const sp = x.measureText(' ').width; let cur = W / 2 + lw / 2;
    for (const w of line.split(' ')) { const ww = x.measureText(w).width, cx = cur - ww / 2; cur -= ww + sp; const d = words > 1 ? k / words * .55 : 0; k++;
      const q = cl((p - d) / .45); if (q <= 0) continue; x.save(); x.globalAlpha = cl(q * 2.2) * g;
      if (st === 'pop') { const z = .4 + .6 * back(q); x.translate(cx, y - L.size * .35); x.scale(z, z); x.translate(-cx, -(y - L.size * .35)); } else x.translate(0, (1 - eo(q)) * L.size * .55);
      paint(w, cx, y, L.size); x.restore(); }
  });
  if (P.style === 'ad' && L.lines.length) {      // a fine line opens above the title, from the middle out
    const q = eo(p * 1.2), w = W * .3 * q, y = L.top - L.size * .16, h = Math.max(1, L.size * .014), lg = x.createLinearGradient(W / 2 - w, 0, W / 2 + w, 0); for (const [a, c] of [[0, '00'], [.5, 'ff'], [1, '00']]) lg.addColorStop(a, P.pal[0] + c);
    x.globalAlpha = g * q; x.shadowColor = P.pal[0]; x.shadowBlur = L.size * .05; x.fillStyle = lg; x.fillRect(W / 2 - w, y, w * 2, h); x.shadowColor = 'transparent'; }
  if (L.sub.length) { const q = eo((p - .45) / .55); x.globalAlpha = q * g; x.font = `700 ${L.ss}px "Assistant", sans-serif`; x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = L.ss * .5; x.fillStyle = '#fff';
    L.sub.forEach((l, i) => x.fillText(l, W / 2, L.top + L.lines.length * L.lh + L.ss * (1.35 + i * 1.3) + (1 - q) * L.ss * .5)); }
  x.restore(); return L;
}
