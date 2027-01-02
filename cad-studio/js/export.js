/* חרט — שרטוטים וייצוא.
 * מבטים: קווי מתאר (קצוות חדים + קווי צללית) מוטלים על מישור המבט; קווים מוסתרים מזוהים בקרן מכל נקודה לכיוון הצופה.
 * פלט: DXF (R12, ש-SolidWorks פותח כשרטוט או כסקיצה, במבט בודד ביחס 1:1), SVG/PDF לגיליון A3,
 * STL, OBJ, STEP (גוף B-rep מפאות מישוריות, AP214), ו-ZIP שמאגד הכול.
 */
import * as THREE from 'three';
import { worldTriangles } from './lab.js';

/* ---------- כיווני מבט ---------- */
export const VIEWS = {
  front: { label: 'חזית', en: 'FRONT', dir: [0, 0, 1], uv: (p) => [p.x, p.y] },
  top: { label: 'על', en: 'TOP', dir: [0, 1, 0], uv: (p) => [p.x, -p.z] },
  right: { label: 'צד ימין', en: 'RIGHT', dir: [1, 0, 0], uv: (p) => [-p.z, p.y] },
  left: { label: 'צד שמאל', en: 'LEFT', dir: [-1, 0, 0], uv: (p) => [p.z, p.y] },
  bottom: { label: 'תחתית', en: 'BOTTOM', dir: [0, -1, 0], uv: (p) => [p.x, p.z] },
  back: { label: 'גב', en: 'BACK', dir: [0, 0, -1], uv: (p) => [-p.x, p.y] },
  iso: { label: 'איזומטרי', en: 'ISOMETRIC', dir: [1, 1, 1], uv: (p) => [(p.x - p.z) * 0.8660254, p.y - (p.x + p.z) * 0.5] }
};

/* קצוות של כל גוף בעולם: לכל קצה — שני הקודקודים ונורמלי הפאות הסמוכות */
function edgeTable(mesh) {
  const box = new THREE.Box3().setFromObject(mesh);
  const q = Math.max(box.getSize(new THREE.Vector3()).length() * 1e-5, 1e-6);
  const verts = new Map(), pts = [];
  const key = (v) => {
    const k = Math.round(v.x / q) + ',' + Math.round(v.y / q) + ',' + Math.round(v.z / q);
    let i = verts.get(k);
    if (i === undefined) { i = pts.length; verts.set(k, i); pts.push(v.clone()); }
    return i;
  };
  const edges = new Map();
  const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  worldTriangles(mesh, (a, b, c) => {
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    const ia = key(a), ib = key(b), ic = key(c);
    if (ia === ib || ib === ic || ia === ic) return;
    [[ia, ib], [ib, ic], [ic, ia]].forEach(([i, j]) => {
      const k = i < j ? i + '|' + j : j + '|' + i;
      const e = edges.get(k);
      if (e) e.n.push(n.clone()); else edges.set(k, { i, j, n: [n.clone()] });
    });
  });
  // קצוות עם פאה אחת בלבד: בגופים שאחרי פעולה בוליאנית יש "צמתי T" — קו שמחולק אחרת בכל צד.
  // מקבצים לפי מישור הפאה והקו, ומשאירים רק קטעים שמכוסים מצד אחד (קצה אמיתי).
  const all = [...edges.values()];
  const keep = all.filter((e) => e.n.length !== 1);
  const groups = new Map();
  const r = (x, k) => Math.round(x / k);
  all.filter((e) => e.n.length === 1).forEach((e) => {
    const a = pts[e.i], b = pts[e.j], n = e.n[0];
    const d = b.clone().sub(a);
    const len = d.length(); if (len < q) return;
    d.divideScalar(len);
    if (d.x < -1e-9 || (Math.abs(d.x) < 1e-9 && (d.y < -1e-9 || (Math.abs(d.y) < 1e-9 && d.z < 0)))) d.negate();
    const o = a.clone().sub(d.clone().multiplyScalar(a.dot(d)));
    const k = [r(n.x, 1e-3), r(n.y, 1e-3), r(n.z, 1e-3), r(d.x, 1e-4), r(d.y, 1e-4), r(d.z, 1e-4), r(o.x, q * 20), r(o.y, q * 20), r(o.z, q * 20)].join(',');
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { d, o, n, iv: [] }));
    const ta = a.dot(d), tb = b.dot(d);
    g.iv.push([Math.min(ta, tb), Math.max(ta, tb)]);
  });
  const loose = [];
  groups.forEach((g) => {
    const ev = [];
    g.iv.forEach(([s0, s1]) => { ev.push([s0, 1], [s1, -1]); });
    ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let c = 0, from = null;
    ev.forEach(([t, dlt]) => {
      const before = c; c += dlt;
      if (before !== 1 && c === 1) from = t;
      else if (before === 1 && c !== 1 && from !== null) { if (t - from > q * 2) loose.push({ a: g.o.clone().addScaledVector(g.d, from), b: g.o.clone().addScaledVector(g.d, t), n: [g.n] }); from = null; }
    });
  });
  return { pts, edges: keep, loose };
}

const cosFeature = Math.cos((22 * Math.PI) / 180);

/* קטעי קווים של מבט אחד (בקואורדינטות המבט, מ״מ אמיתיים) */
export function projectView(meshes, viewKey, { hidden = true, tables } = {}) {
  const V = VIEWS[viewKey];
  const dir = new THREE.Vector3(...V.dir).normalize();
  const all = new THREE.Box3();
  meshes.forEach((m) => all.expandByObject(m));
  const size = all.getSize(new THREE.Vector3()).length() || 1;
  const eps = size * 2e-4;
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const visible = [], hid = [];
  const tabs = tables || meshes.map(edgeTable);
  let budget = 90000;
  const isVisible = (p) => {
    if (!hidden) return true;
    budget--;
    if (budget < 0) return true;
    ray.set(p.clone().addScaledVector(dir, eps * 3), dir);
    ray.near = 0; ray.far = size * 4;
    return ray.intersectObjects(meshes, false).length === 0;
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  // הקרן יוצאת מתוך הגוף לכיוון הצופה ופוגעת בפאות מצדן האחורי — לכן בודקים את שני הצדדים
  const sides = meshes.map((m) => { const s = m.material.side; m.material.side = THREE.DoubleSide; return s; });
  tabs.forEach((t) => {
    for (const e of t.edges) {
      // קצה חד, קצה של משטח פתוח, או קו צללית (פאה אחת פונה לצופה והשנייה לא)
      const [n1, n2] = e.n;
      const take = !n2 || n1.dot(n2) < cosFeature || (n1.dot(dir) > 1e-4) !== (n2.dot(dir) > 1e-4);
      if (!take) continue;
      if (e.n.length >= 2 && e.n.every((n) => Math.abs(n.dot(dir)) < 1e-3) && e.n[0].dot(e.n[1]) > 0.999) continue;
      segment(t.pts[e.i], t.pts[e.j]);
    }
    for (const e of t.loose || []) segment(e.a, e.b);
  });
  function segment(pa, pb) {
    a.copy(pa); b.copy(pb);
    {
      const len = a.distanceTo(b);
      const k = Math.max(1, Math.min(24, Math.ceil((len / size) * 60)));
      let start = 0, state = null;
      const ua = V.uv(a), ub = V.uv(b);
      const lerp = (s) => [ua[0] + (ub[0] - ua[0]) * s, ua[1] + (ub[1] - ua[1]) * s];
      for (let s = 0; s < k; s++) {
        p.lerpVectors(a, b, (s + 0.5) / k);
        // הזזה קטנה לצד הצופה כדי שהקרן לא תפגע בפאה של הקצה עצמו
        const vis = isVisible(p);
        if (state === null) state = vis;
        else if (vis !== state) { (state ? visible : hid).push([...lerp(start / k), ...lerp(s / k)]); start = s; state = vis; }
      }
      (state ? visible : hid).push([...lerp(start / k), ...lerp(1)]);
    }
  }
  meshes.forEach((m, i) => (m.material.side = sides[i]));
  // גבולות המבט
  const bx = [Infinity, Infinity, -Infinity, -Infinity];
  const corners = [];
  for (const x of [all.min.x, all.max.x]) for (const y of [all.min.y, all.max.y]) for (const z of [all.min.z, all.max.z]) corners.push(V.uv(new THREE.Vector3(x, y, z)));
  corners.forEach(([u, v]) => { bx[0] = Math.min(bx[0], u); bx[1] = Math.min(bx[1], v); bx[2] = Math.max(bx[2], u); bx[3] = Math.max(bx[3], v); });
  const vis = dedupe(visible);
  return { key: viewKey, label: V.label, en: V.en, visible: vis, hidden: viewKey === 'iso' ? [] : dropCovered(dedupe(hid), vis, size), bounds: bx };
}
export const edgeTables = (meshes) => meshes.map(edgeTable);

/* קצוות חדים של גאומטריה במערכת הצירים שלה — לקווי המתאר בתלת-ממד (בלי הקווים הפנימיים שפעולה בוליאנית יוצרת) */
export function featureEdges(geometry, angleDeg = 28) {
  const m = new THREE.Mesh(geometry);
  m.updateMatrixWorld(true);
  const t = edgeTable(m), cos = Math.cos((angleDeg * Math.PI) / 180);
  const out = [];
  t.edges.forEach((e) => { if (e.n.length !== 2 || e.n[0].dot(e.n[1]) < cos) { const a = t.pts[e.i], b = t.pts[e.j]; out.push(a.x, a.y, a.z, b.x, b.y, b.z); } });
  t.loose.forEach(({ a, b }) => out.push(a.x, a.y, a.z, b.x, b.y, b.z));
  return new Float32Array(out);
}

/* קו מוסתר שמונח בדיוק על קו גלוי לא מצוירים פעמיים (כמו בשרטוט רגיל) */
function dropCovered(hidden, visible, size) {
  const tol = size * 1e-3 + 1e-4, cell = Math.max(tol * 40, size / 200);
  const grid = new Map();
  const key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  visible.forEach((s, i) => {
    const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / cell));
    for (let k = 0; k <= n; k++) {
      const x = s[0] + ((s[2] - s[0]) * k) / n, y = s[1] + ((s[3] - s[1]) * k) / n;
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const kk = key(x + dx * cell, y + dy * cell); let a = grid.get(kk); if (!a) grid.set(kk, (a = new Set())); a.add(i); }
    }
  });
  const near = (x, y) => {
    const ids = grid.get(key(x, y));
    if (!ids) return false;
    for (const i of ids) {
      const s = visible[i], dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / L)) : 0;
      if (Math.hypot(x - s[0] - t * dx, y - s[1] - t * dy) < tol) return true;
    }
    return false;
  };
  return hidden.filter((s) => ![0.1, 0.5, 0.9].every((t) => near(s[0] + (s[2] - s[0]) * t, s[1] + (s[3] - s[1]) * t)));
}

function dedupe(segs) {
  const seen = new Set(), out = [];
  const r = (x) => Math.round(x * 100);
  for (const s of segs) {
    if (Math.hypot(s[2] - s[0], s[3] - s[1]) < 1e-4) continue;
    const k1 = r(s[0]) + ',' + r(s[1]) + ',' + r(s[2]) + ',' + r(s[3]), k2 = r(s[2]) + ',' + r(s[3]) + ',' + r(s[0]) + ',' + r(s[1]);
    if (seen.has(k1) || seen.has(k2)) continue;
    seen.add(k1);
    out.push(s);
  }
  return out;
}

/* ---------- פרימיטיבים לשרטוט (y למעלה, מ״מ על הגיליון) ---------- */
function dimension(prims, x1, y1, x2, y2, off, text, th = 3.5) {
  // מידה בין שתי נקודות, מוזזת בניצב ב-off
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const ax = x1 + nx * off, ay = y1 + ny * off, bx = x2 + nx * off, by = y2 + ny * off;
  const ext = Math.sign(off) * 2;
  prims.push({ t: 'line', l: 'DIM', x1: x1 + nx * 1, y1: y1 + ny * 1, x2: ax + nx * ext, y2: ay + ny * ext });
  prims.push({ t: 'line', l: 'DIM', x1: x2 + nx * 1, y1: y2 + ny * 1, x2: bx + nx * ext, y2: by + ny * ext });
  prims.push({ t: 'line', l: 'DIM', x1: ax, y1: ay, x2: bx, y2: by });
  const ux = dx / L, uy = dy / L, ah = 2.5, aw = 0.8;
  [[ax, ay, 1], [bx, by, -1]].forEach(([px, py, s]) => {
    prims.push({ t: 'line', l: 'DIM', x1: px, y1: py, x2: px + s * ux * ah + nx * aw, y2: py + s * uy * ah + ny * aw });
    prims.push({ t: 'line', l: 'DIM', x1: px, y1: py, x2: px + s * ux * ah - nx * aw, y2: py + s * uy * ah - ny * aw });
  });
  const ang = (Math.atan2(uy, ux) * 180) / Math.PI;
  prims.push({ t: 'text', l: 'DIM', x: (ax + bx) / 2 + nx * 1.2, y: (ay + by) / 2 + ny * 1.2, h: th, s: text, a: 'c', rot: ang });
}

const fmtDim = (x) => (Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : x.toFixed(1));

/* מבט בודד ביחס 1:1 (לקובץ DXF למבט) */
export function viewPrims(view, { dims = true } = {}) {
  const prims = [];
  view.visible.forEach((s) => prims.push({ t: 'line', l: 'VISIBLE', x1: s[0], y1: s[1], x2: s[2], y2: s[3] }));
  view.hidden.forEach((s) => prims.push({ t: 'line', l: 'HIDDEN', x1: s[0], y1: s[1], x2: s[2], y2: s[3] }));
  const [u0, v0, u1, v1] = view.bounds;
  if (dims && view.key !== 'iso') {
    const g = Math.max(u1 - u0, v1 - v0) * 0.08 + 4;
    dimension(prims, u0, v0, u1, v0, -g, fmtDim(u1 - u0), Math.max(2.5, g * 0.3));
    dimension(prims, u1, v0, u1, v1, -g, fmtDim(v1 - v0), Math.max(2.5, g * 0.3));
  }
  return prims;
}

const SCALES = [20, 10, 5, 4, 2, 1.5, 1, 0.5, 0.4, 0.25, 0.2, 0.1, 0.05, 0.04, 0.025, 0.02, 0.01, 0.005, 0.002, 0.001];
const scaleLabel = (s) => (s >= 1 ? s + ':1' : '1:' + +(1 / s).toFixed(2));

/* גיליון A3 לרוחב: שלושה מבטים + איזומטרי, מסגרת וטבלת כותרת */
export function sheet(views, info = {}) {
  const W = 420, H = 297, M = 10;
  const prims = [];
  const L = (x1, y1, x2, y2, l = 'FRAME') => prims.push({ t: 'line', l, x1, y1, x2, y2 });
  const T = (x, y, s, h = 3.5, a = 'l', l = 'TEXT') => prims.push({ t: 'text', l, x, y, h, s: String(s), a });
  // מסגרת
  L(M, M, W - M, M); L(W - M, M, W - M, H - M); L(W - M, H - M, M, H - M); L(M, H - M, M, M);
  // טבלת כותרת
  const tw = 170, th = 42, tx = W - M - tw, ty = M;
  L(tx, ty + th, W - M, ty + th); L(tx, ty, tx, ty + th);
  [14, 28].forEach((y) => L(tx, ty + y, W - M, ty + y));
  L(tx + 85, ty, tx + 85, ty + 28);
  T(tx + 3, ty + th - 9, info.title || 'PART', 6);
  T(tx + 3, ty + 18, 'MATERIAL: ' + (info.material || '-'), 3);
  T(tx + 88, ty + 18, 'MASS: ' + (info.mass || '-'), 3);
  T(tx + 3, ty + 4, 'SCALE: ' + (info.scaleText || ''), 3);
  T(tx + 88, ty + 4, 'DATE: ' + (info.date || new Date().toISOString().slice(0, 10)), 3);
  T(tx + 88, ty + 9, 'UNITS: mm · ' + (info.angle === 'third' ? 'THIRD ANGLE' : 'FIRST ANGLE (ISO)'), 2.5);

  const byKey = Object.fromEntries(views.map((v) => [v.key, v]));
  const dimsOf = (v) => [v.bounds[2] - v.bounds[0], v.bounds[3] - v.bounds[1]];
  const first = info.angle !== 'third';
  const side = first ? byKey.left || byKey.right : byKey.right || byKey.left;
  const [fw, fh] = dimsOf(byKey.front), [tw2, th2] = dimsOf(byKey.top), [sw] = dimsOf(side);
  const iso = byKey.iso, [iw, ih] = iso ? dimsOf(iso) : [0, 0];
  const gap = 28; // מקום למידות
  const areaW = W - 2 * M - 2 * gap - 10, areaH = H - 2 * M - th - 2 * gap - 10;
  const needW = fw + sw + gap, needH = fh + th2 + gap;
  let scale = SCALES[SCALES.length - 1];
  for (const s of SCALES) { if (needW * s <= areaW * 0.98 && needH * s <= areaH * 0.98 && iw * s * 0.9 < areaW * 0.5) { scale = s; break; } }
  info.scaleText = scaleLabel(scale);
  prims.forEach((p) => { if (p.t === 'text' && p.s.startsWith('SCALE: ')) p.s = 'SCALE: ' + info.scaleText; });

  const ox = M + gap + 8, top = H - M - gap;
  // מיקום מבטים
  const place = {};
  if (first) {
    // ISO: מבט על מתחת לחזית, מבט משמאל מימין לחזית
    place.front = [ox, top - fh * scale];
    place.top = [ox, top - fh * scale - gap - th2 * scale];
    place.side = [ox + fw * scale + gap, top - fh * scale];
  } else {
    place.top = [ox, top - th2 * scale];
    place.front = [ox, top - th2 * scale - gap - fh * scale];
    place.side = [ox + fw * scale + gap, top - th2 * scale - gap - fh * scale];
  }
  const put = (v, x0, y0, sc, label, dims) => {
    const [u0, v0, u1, v1] = v.bounds;
    const tx2 = (u) => x0 + (u - u0) * sc, ty2 = (w) => y0 + (w - v0) * sc;
    v.visible.forEach((s) => L(tx2(s[0]), ty2(s[1]), tx2(s[2]), ty2(s[3]), 'VISIBLE'));
    v.hidden.forEach((s) => L(tx2(s[0]), ty2(s[1]), tx2(s[2]), ty2(s[3]), 'HIDDEN'));
    T((tx2(u0) + tx2(u1)) / 2, ty2(v0) - (dims ? 18 : 7), label, 3.5, 'c');
    if (dims) {
      dimension(prims, tx2(u0), ty2(v0), tx2(u1), ty2(v0), -8, fmtDim(u1 - u0), 3);
      dimension(prims, tx2(u1), ty2(v0), tx2(u1), ty2(v1), -8, fmtDim(v1 - v0), 3);
    }
  };
  put(byKey.front, ...place.front, scale, 'FRONT', true);
  put(byKey.top, ...place.top, scale, 'TOP', true);
  put(side, ...place.side, scale, side.key === 'left' ? 'LEFT' : 'RIGHT', true);
  if (iso) {
    const room = [W - M - 10 - (place.side[0] + sw * scale + gap), H - M - 2 * gap - th - 10];
    let isc = scale;
    if (iw * isc > room[0] || ih * isc > room[1]) isc = Math.min(room[0] / Math.max(iw, 1e-6), room[1] / Math.max(ih, 1e-6)) * 0.95;
    if (iw * isc < 25 && room[0] > 40) isc = Math.min(room[0] / iw, room[1] / ih) * 0.7;
    const ix = W - M - 10 - iw * isc, iy = M + th + 18;
    if (isc > 0 && ix > M) put(iso, ix, iy, isc, 'ISOMETRIC', false);
  }
  if (info.notes) info.notes.forEach((n, i) => T(M + 4, M + 4 + i * 4.5, n, 2.5));
  return { prims, W, H, scale, scaleText: info.scaleText };
}

/* ---------- SVG ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function toSVG(prims, W, H, { stroke = '#111', bg = '#fff' } = {}) {
  let minX = 0, minY = 0, maxX = W, maxY = H;
  if (!W) {
    minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
    prims.forEach((p) => {
      const xs = p.t === 'line' ? [p.x1, p.x2] : [p.x], ys = p.t === 'line' ? [p.y1, p.y2] : [p.y];
      xs.forEach((x) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); });
      ys.forEach((y) => { minY = Math.min(minY, y); maxY = Math.max(maxY, y); });
    });
    const pad = Math.max(maxX - minX, maxY - minY) * 0.06 + 5;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  }
  const w = maxX - minX, h = maxY - minY;
  const Y = (y) => (maxY - y).toFixed(3), X = (x) => (x - minX).toFixed(3);
  const sw = W ? 0.35 : Math.max(w, h) / 600;
  const layers = { VISIBLE: [], HIDDEN: [], DIM: [], FRAME: [], TEXT: [] };
  const texts = [];
  prims.forEach((p) => {
    if (p.t === 'line') (layers[p.l] || layers.VISIBLE).push(`M${X(p.x1)} ${Y(p.y1)}L${X(p.x2)} ${Y(p.y2)}`);
    else {
      const anchor = p.a === 'c' ? 'middle' : p.a === 'r' ? 'end' : 'start';
      const rot = p.rot ? ` transform="rotate(${(-p.rot).toFixed(2)} ${X(p.x)} ${Y(p.y)})"` : '';
      texts.push(`<text x="${X(p.x)}" y="${Y(p.y)}" font-size="${p.h}" text-anchor="${anchor}"${rot}${p.l === 'DIM' ? ' fill="#1d4ed8"' : ''}>${esc(p.s)}</text>`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}" width="${W ? W + 'mm' : '100%'}" height="${W ? H + 'mm' : '100%'}" font-family="Arial, Heebo, sans-serif">` +
    `<rect width="100%" height="100%" fill="${bg}"/>` +
    `<path d="${layers.FRAME.join('')}" stroke="${stroke}" stroke-width="${sw * 1.6}" fill="none"/>` +
    `<path d="${layers.VISIBLE.join('')}" stroke="${stroke}" stroke-width="${sw * 1.4}" fill="none" stroke-linecap="round"/>` +
    `<path d="${layers.HIDDEN.join('')}" stroke="#666" stroke-width="${sw * 0.8}" fill="none" stroke-dasharray="${sw * 6} ${sw * 4}"/>` +
    `<path d="${layers.DIM.join('')}" stroke="#1d4ed8" stroke-width="${sw * 0.7}" fill="none"/>` +
    `<g fill="${stroke}">${texts.join('')}</g></svg>`;
}

/* ---------- DXF R12 ---------- */
const dxfText = (s) => String(s).replace(/[^\x20-\x7e]/g, (c) => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
export function toDXF(prims) {
  const L = [];
  const add = (...kv) => { for (let i = 0; i < kv.length; i += 2) L.push(String(kv[i]), String(kv[i + 1])); };
  const layers = [['VISIBLE', 7, 'CONTINUOUS'], ['HIDDEN', 8, 'HIDDEN'], ['DIM', 5, 'CONTINUOUS'], ['TEXT', 7, 'CONTINUOUS'], ['FRAME', 7, 'CONTINUOUS']];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  prims.forEach((p) => { [p.x1, p.x2, p.x].forEach((x) => { if (x !== undefined) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); } }); [p.y1, p.y2, p.y].forEach((y) => { if (y !== undefined) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }); });
  if (!Number.isFinite(minX)) { minX = minY = 0; maxX = maxY = 1; }
  add(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1,
    9, '$EXTMIN', 10, minX.toFixed(4), 20, minY.toFixed(4), 9, '$EXTMAX', 10, maxX.toFixed(4), 20, maxY.toFixed(4), 0, 'ENDSEC');
  add(0, 'SECTION', 2, 'TABLES');
  add(0, 'TABLE', 2, 'LTYPE', 70, 2);
  add(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0.0);
  add(0, 'LTYPE', 2, 'HIDDEN', 70, 0, 3, 'Hidden __ __ __', 72, 65, 73, 2, 40, 4.5, 49, 3.0, 49, -1.5);
  add(0, 'ENDTAB');
  add(0, 'TABLE', 2, 'LAYER', 70, layers.length);
  layers.forEach(([n, c, lt]) => add(0, 'LAYER', 2, n, 70, 0, 62, c, 6, lt));
  add(0, 'ENDTAB', 0, 'ENDSEC');
  add(0, 'SECTION', 2, 'ENTITIES');
  const f = (x) => (+x).toFixed(4);
  prims.forEach((p) => {
    if (p.t === 'line') add(0, 'LINE', 8, p.l, 10, f(p.x1), 20, f(p.y1), 30, 0, 11, f(p.x2), 21, f(p.y2), 31, 0);
    else {
      const h = p.a === 'c' ? 1 : p.a === 'r' ? 2 : 0;
      add(0, 'TEXT', 8, p.l === 'DIM' ? 'DIM' : 'TEXT', 10, f(p.x), 20, f(p.y), 30, 0, 40, f(p.h), 1, dxfText(p.s));
      if (p.rot) add(50, f(p.rot));
      if (h) add(72, h, 11, f(p.x), 21, f(p.y), 31, 0);
    }
  });
  add(0, 'ENDSEC', 0, 'EOF');
  return L.join('\r\n') + '\r\n';
}

/* ---------- STL בינארי ---------- */
export function toSTL(meshes, name = 'part') {
  let n = 0;
  meshes.forEach((m) => worldTriangles(m, () => n++));
  const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
  const head = ('HARAT CAD ' + name).replace(/[^\x20-\x7e]/g, '_').slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, n, true);
  let o = 84;
  const nn = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  meshes.forEach((m) => worldTriangles(m, (a, b, c) => {
    nn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
    [nn, a, b, c].forEach((v) => { dv.setFloat32(o, v.x, true); dv.setFloat32(o + 4, v.y, true); dv.setFloat32(o + 8, v.z, true); o += 12; });
    dv.setUint16(o, 0, true); o += 2;
  }));
  return new Uint8Array(buf);
}

/* ---------- OBJ ---------- */
export function toOBJ(meshes) {
  const out = ['# Harat CAD export (mm)'];
  let base = 1;
  meshes.forEach((m) => {
    out.push('o ' + (m.userData.name || 'part').replace(/\s+/g, '_'));
    const f = [];
    let k = 0;
    worldTriangles(m, (a, b, c) => {
      [a, b, c].forEach((v) => out.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`));
      f.push(`f ${base + k} ${base + k + 1} ${base + k + 2}`);
      k += 3;
    });
    out.push(...f);
    base += k;
  });
  return out.join('\n') + '\n';
}

/* ---------- STEP AP214: גוף B-rep לכל חלק ----------
 * כל קבוצת משולשים סמוכים באותו מישור הופכת לפאה מישורית אחת (PLANE) עם לולאות קצוות.
 * קודקודים וקצוות משותפים בין הפאות, כך שזו מעטפת סגורה (MANIFOLD_SOLID_BREP) כמו ש-SolidWorks כותב.
 * משטחים עגולים נשארים מחולקים לפאות מישוריות קטנות (הגוף מדויק לרזולוציה של הרשת).
 */
const stepStr = (s) => "'" + String(s).replace(/'/g, "''").replace(/\\/g, '\\\\').replace(/[^\x20-\x7e]/g, (c) => '\\X2\\' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '\\X0\\') + "'";
const num = (x) => { const v = Math.abs(x) < 5e-7 ? 0 : x; const s = v.toFixed(6).replace(/0+$/, ''); return s.endsWith('.') ? s : s.includes('.') ? s : s + '.'; };

function planarFaces(mesh) {
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3()).length() || 1;
  // קודקודים במרחק של עד ~מיקרון מתמזגים (הפעולה הבוליאנית משאירה כפילויות זעירות בשפת קדח). הסבולת של SolidWorks היא 10 מיקרון.
  const q = Math.max(size * 1e-5, 1e-4);
  const verts = [], vmap = new Map(), tris = [];
  // מיזוג לפי שכנים ברשת (לא רק עיגול), כדי ששתי נקודות קרובות משני צדי גבול תא יתמזגו
  const V = (v) => {
    const cx = Math.floor(v.x / q), cy = Math.floor(v.y / q), cz = Math.floor(v.z / q);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const l = vmap.get((cx + i) + ',' + (cy + j) + ',' + (cz + k));
      if (l) for (const id of l) if (verts[id].distanceTo(v) <= q) return id;
    }
    const key = cx + ',' + cy + ',' + cz;
    let l = vmap.get(key); if (!l) vmap.set(key, (l = []));
    l.push(verts.length); verts.push(v.clone());
    return verts.length - 1;
  };
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  worldTriangles(mesh, (a, b, c) => {
    const n = new THREE.Vector3().crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    const area = n.length();
    const ia = V(a), ib = V(b), ic = V(c);
    if (ia === ib || ib === ic || ia === ic || area < 1e-12) return;
    n.divideScalar(area);
    tris.push({ v: [ia, ib, ic], n, d: n.dot(a) });
  });
  const ek = (i, j) => (i < j ? i + '|' + j : j + '|' + i);
  dropFins(tris);
  fixTJunctions(verts, tris, size, ek);
  dropFins(tris);
  const byEdge = new Map();
  tris.forEach((t, ti) => [[0, 1], [1, 2], [2, 0]].forEach(([x, y]) => { const k = ek(t.v[x], t.v[y]); let l = byEdge.get(k); if (!l) byEdge.set(k, (l = [])); l.push(ti); }));
  const region = new Int32Array(tris.length).fill(-1);
  const regions = [];
  const tolD = size * 1e-6 + 1e-6;
  for (let s = 0; s < tris.length; s++) {
    if (region[s] >= 0) continue;
    const id = regions.length, seed = tris[s], list = [s];
    region[s] = id;
    for (let k = 0; k < list.length; k++) {
      const t = tris[list[k]];
      for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) {
        for (const o of byEdge.get(ek(t.v[x], t.v[y]))) {
          if (region[o] >= 0) continue;
          const u = tris[o];
          if (u.n.dot(seed.n) > 1 - 1e-9 && Math.abs(u.d - seed.d) < tolD) { region[o] = id; list.push(o); }
        }
      }
    }
    regions.push({ tris: list, n: seed.n, d: seed.d });
  }
  // גופים נפרדים (רכיבים קשירים) — כל אחד הופך ל-MANIFOLD_SOLID_BREP משלו
  const parent = regions.map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  byEdge.forEach((l) => { for (let i = 1; i < l.length; i++) { const a = find(region[l[0]]), b = find(region[l[i]]); if (a !== b) parent[a] = b; } });
  // לולאות לכל פאה: קצוות שמופיעים פעם אחת באזור, בכיוון של המשולש
  const faces = [];
  regions.forEach((r, ri) => {
    const cnt = new Map();
    r.tris.forEach((ti) => { const t = tris[ti]; [[0, 1], [1, 2], [2, 0]].forEach(([x, y]) => { const k = ek(t.v[x], t.v[y]); cnt.set(k, (cnt.get(k) || 0) + 1); }); });
    const out = new Map();
    let total = 0;
    r.tris.forEach((ti) => { const t = tris[ti]; [[0, 1], [1, 2], [2, 0]].forEach(([x, y]) => { const a = t.v[x], b = t.v[y]; if (cnt.get(ek(a, b)) === 1) { let l = out.get(a); if (!l) out.set(a, (l = [])); l.push(b); total++; } }); });
    const loops = [];
    let ok = true, used = 0;
    while (used < total && ok) {
      let start = null;
      for (const [a, l] of out) if (l.length) { start = a; break; }
      if (start === null) break;
      const loop = [start];
      let cur = start, guard = 0;
      for (;;) {
        const l = out.get(cur);
        if (!l || !l.length) { ok = false; break; }
        const nx = l.pop(); used++;
        if (nx === start) break;
        loop.push(nx); cur = nx;
        if (++guard > total + 2) { ok = false; break; }
      }
      if (loop.length >= 3) loops.push(loop); else ok = false;
    }
    const body = find(ri);
    if (!ok || !loops.length) { r.tris.forEach((ti) => faces.push({ n: tris[ti].n, loops: [tris[ti].v.slice()], body })); return; }
    // הלולאה החיצונית = השטח הגדול ביותר במישור הפאה
    const ref = Math.abs(r.n.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const ux = new THREE.Vector3().crossVectors(r.n, ref).normalize(), uy = new THREE.Vector3().crossVectors(r.n, ux);
    const area = (lp) => { let A = 0; for (let i = 0; i < lp.length; i++) { const p = verts[lp[i]], q2 = verts[lp[(i + 1) % lp.length]]; A += p.dot(ux) * q2.dot(uy) - q2.dot(ux) * p.dot(uy); } return A / 2; };
    loops.sort((x, y) => Math.abs(area(y)) - Math.abs(area(x)));
    faces.push({ n: r.n, loops, body });
  });
  return { verts, faces, triangles: tris.length };
}

/* זוג משולשים על אותם שלושה קודקודים (סנפיר בעובי אפס) — מוסרים את שניהם; כפילות באותו כיוון — משאירים אחד */
function dropFins(tris) {
  const seen = new Map();
  tris.forEach((t, i) => { const k = t.v.slice().sort((a, b) => a - b).join(','); let l = seen.get(k); if (!l) seen.set(k, (l = [])); l.push(i); });
  const drop = new Set();
  seen.forEach((l) => { if (l.length < 2) return; if (l.length % 2 === 0) l.forEach((i) => drop.add(i)); else l.slice(1).forEach((i) => drop.add(i)); });
  if (!drop.size) return;
  const keep = tris.filter((_, i) => !drop.has(i));
  tris.length = 0; tris.push(...keep);
}

/* צומת T: קודקוד שיושב באמצע קצה של משולש שכן. מפצלים את המשולש כדי שהקצוות יתאימו משני הצדדים */
function fixTJunctions(verts, tris, size, ek) {
  const cell = size / 64 || 1, tol = size * 2e-6 + 1e-7;
  const grid = new Map();
  const key = (x, y, z) => x + ',' + y + ',' + z;
  verts.forEach((v, i) => { const k = key(Math.floor(v.x / cell), Math.floor(v.y / cell), Math.floor(v.z / cell)); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(i); });
  for (let pass = 0; pass < 3; pass++) {
    const cnt = new Map();
    tris.forEach((t) => [[0, 1], [1, 2], [2, 0]].forEach(([x, y]) => { const k = ek(t.v[x], t.v[y]); cnt.set(k, (cnt.get(k) || 0) + 1); }));
    let changed = false;
    const out = [];
    const d = new THREE.Vector3(), w = new THREE.Vector3();
    for (const t of tris) {
      let split = null;
      for (let e = 0; e < 3 && !split; e++) {
        const ia = t.v[e], ib = t.v[(e + 1) % 3];
        if (cnt.get(ek(ia, ib)) !== 1) continue;
        const a = verts[ia], b = verts[ib];
        d.subVectors(b, a); const L = d.length(); if (L < tol) continue; d.divideScalar(L);
        const on = new Map();
        const steps = Math.ceil(L / (cell / 2)) + 1;
        for (let s = 0; s <= steps; s++) {
          const px = a.x + d.x * (L * s / steps), py = a.y + d.y * (L * s / steps), pz = a.z + d.z * (L * s / steps);
          const cx = Math.floor(px / cell), cy = Math.floor(py / cell), cz = Math.floor(pz / cell);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
            const l = grid.get(key(cx + i, cy + j, cz + k)); if (!l) continue;
            for (const vi of l) {
              if (vi === ia || vi === ib || on.has(vi)) continue;
              w.subVectors(verts[vi], a); const tt = w.dot(d);
              if (tt <= tol || tt >= L - tol) continue;
              if (w.addScaledVector(d, -tt).length() < tol) on.set(vi, tt);
            }
          }
        }
        if (on.size) split = { e, list: [...on.entries()].sort((x, y) => x[1] - y[1]).map((x) => x[0]) };
      }
      if (!split) { out.push(t); continue; }
      changed = true;
      const { e, list } = split;
      const ia = t.v[e], ib = t.v[(e + 1) % 3], ic = t.v[(e + 2) % 3];
      const chain = [ia, ...list, ib];
      for (let i = 0; i + 1 < chain.length; i++) out.push({ v: [chain[i], chain[i + 1], ic], n: t.n, d: t.d });
    }
    tris.length = 0; tris.push(...out);
    if (!changed) break;
  }
}

export function toSTEP(parts, fileName = 'part') {
  const L = [];
  let id = 0;
  const E = (s) => { id++; L.push('#' + id + '=' + s + ';'); return '#' + id; };
  const ctx = E("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  E(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ctx})`);
  const pctx = E(`PRODUCT_CONTEXT('',${ctx},'mechanical')`);
  const dctx = E(`PRODUCT_DEFINITION_CONTEXT('part definition',${ctx},'design')`);
  const lu = E('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))');
  const au = E('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))');
  const su = E('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const unc = E(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),${lu},'distance_accuracy_value','confusion accuracy')`);
  const gctx = E(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unc}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${lu},${au},${su}))REPRESENTATION_CONTEXT('Context3D','3D'))`);
  const origin = E("CARTESIAN_POINT('',(0.,0.,0.))");
  const ax = E(`AXIS2_PLACEMENT_3D('',${origin},$,$)`);
  const dirs = new Map();
  const D = (v) => { const k = num(v.x) + ',' + num(v.y) + ',' + num(v.z); let r = dirs.get(k); if (!r) { r = E(`DIRECTION('',(${k}))`); dirs.set(k, r); } return r; };
  parts.forEach(({ name, mesh }) => {
    const prod = E(`PRODUCT(${stepStr(name)},${stepStr(name)},'',(${pctx}))`);
    E(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${prod}))`);
    const pdf = E(`PRODUCT_DEFINITION_FORMATION('','',${prod})`);
    const pd = E(`PRODUCT_DEFINITION('design','',${pdf},${dctx})`);
    const pds = E(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
    const { verts, faces } = planarFaces(mesh);
    const pts = new Array(verts.length), vps = new Array(verts.length);
    const VP = (i) => { if (!vps[i]) { const v = verts[i]; pts[i] = E(`CARTESIAN_POINT('',(${num(v.x)},${num(v.y)},${num(v.z)}))`); vps[i] = E(`VERTEX_POINT('',${pts[i]})`); } return vps[i]; };
    const edges = new Map();
    const EC = (a, b) => {
      const lo = Math.min(a, b), hi = Math.max(a, b), k = lo + '|' + hi;
      let e = edges.get(k);
      if (!e) {
        const pa = verts[lo], pb = verts[hi], d = pb.clone().sub(pa), len = d.length();
        VP(lo); VP(hi);
        const line = E(`LINE('',${pts[lo]},${E(`VECTOR('',${D(d.normalize())},${num(len)})`)})`);
        e = E(`EDGE_CURVE('',${vps[lo]},${vps[hi]},${line},.T.)`);
        edges.set(k, e);
      }
      return [e, a === lo];
    };
    const fs = faces.map((f) => {
      const bounds = f.loops.map((lp, li) => {
        const oes = lp.map((a, i) => { const [e, fw] = EC(a, lp[(i + 1) % lp.length]); return E(`ORIENTED_EDGE('',*,*,${e},${fw ? '.T.' : '.F.'})`); });
        const loop = E(`EDGE_LOOP('',(${oes.join(',')}))`);
        return E(`${li ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',${loop},.T.)`);
      });
      const p0 = verts[f.loops[0][0]], p1 = verts[f.loops[0][1]];
      const ref = p1.clone().sub(p0); ref.addScaledVector(f.n, -ref.dot(f.n)).normalize();
      VP(f.loops[0][0]);
      const plane = E(`PLANE('',${E(`AXIS2_PLACEMENT_3D('',${pts[f.loops[0][0]]},${D(f.n)},${D(ref)})`)})`);
      return E(`ADVANCED_FACE('',(${bounds.join(',')}),${plane},.T.)`);
    });
    const bodies = new Map();
    faces.forEach((f, i) => { let l = bodies.get(f.body); if (!l) bodies.set(f.body, (l = [])); l.push(fs[i]); });
    const breps = [...bodies.values()].map((list, i, arr) => E(`MANIFOLD_SOLID_BREP(${stepStr(arr.length > 1 ? name + ' ' + (i + 1) : name)},${E(`CLOSED_SHELL('',(${list.join(',')}))`)})`));
    const rep = E(`ADVANCED_BREP_SHAPE_REPRESENTATION(${stepStr(name)},(${ax},${breps.join(',')}),${gctx})`);
    E(`SHAPE_DEFINITION_REPRESENTATION(${pds},${rep})`);
  });
  const now = new Date().toISOString().slice(0, 19);
  const text = ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('Harat CAD export'),'2;1');",
    `FILE_NAME(${stepStr(fileName + '.step')},'${now}',(''),(''),'Harat CAD','Harat CAD','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));", 'ENDSEC;', 'DATA;', ...L, 'ENDSEC;', 'END-ISO-10303-21;'].join('\n') + '\n';
  return text;
}

/* ---------- ZIP (בלי דחיסה) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files) {
  // files: [{name, data: Uint8Array|string}]
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  files.forEach((f) => {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    chunks.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  });
  const csize = central.reduce((s, x) => s + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}

export const safeName = (s) => String(s || 'part').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'part';
