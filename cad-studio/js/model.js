/* חרט — מודל החלקים: סוגי חלקים, פרמטרים, בניית גאומטריה ופיצ'רים (קדח, בליטה, כיס, קליפה).
 * יחידות: מ״מ. ציר Y למעלה (כמו ב-SolidWorks): חזית = מבט מ-+Z, על = מבט מ-+Y, צד ימין = מבט מ-+X.
 * כל גאומטריה של חלק ממורכזת סביב מרכז התיבה החוסמת שלה, כדי שהזזה וסיבוב יהיו סביב מרכז החלק.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Brush, Evaluator, SUBTRACTION, ADDITION, INTERSECTION } from 'three-bvh-csg';

/* [מפתח, תווית, ברירת מחדל, מינימום, שלם?] */
export const KINDS = {
  box: { label: 'תיבה', group: 'בסיס', params: [['w', 'רוחב (X)', 100, 0.1], ['h', 'גובה (Y)', 60, 0.1], ['d', 'עומק (Z)', 80, 0.1], ['r', 'רדיוס פינות', 0, 0]] },
  cylinder: { label: 'גליל', group: 'בסיס', params: [['r', 'רדיוס', 30, 0.1], ['h', 'גובה', 80, 0.1]] },
  tube: { label: 'צינור', group: 'בסיס', params: [['ro', 'רדיוס חוץ', 30, 0.2], ['ri', 'רדיוס פנים', 24, 0.1], ['h', 'אורך', 120, 0.1]] },
  sphere: { label: 'כדור', group: 'בסיס', params: [['r', 'רדיוס', 40, 0.1]] },
  cone: { label: 'חרוט', group: 'בסיס', params: [['r1', 'רדיוס תחתון', 40, 0], ['r2', 'רדיוס עליון', 0, 0], ['h', 'גובה', 80, 0.1]] },
  torus: { label: 'טבעת', group: 'בסיס', params: [['R', 'רדיוס הטבעת', 40, 0.2], ['r', 'רדיוס החתך', 10, 0.1]] },
  plate: { label: 'פלטה עם קדחים', group: 'מכני', params: [['w', 'רוחב', 200, 1], ['d', 'עומק', 120, 1], ['t', 'עובי', 10, 0.2], ['hd', 'קוטר קדח', 10, 0], ['m', 'מרחק קדח מהשפה', 15, 0.5], ['nx', 'קדחים לאורך', 2, 1, 1], ['nz', 'קדחים לרוחב', 2, 1, 1]] },
  angle: { label: 'זווית L', group: 'פרופילים', params: [['l', 'אורך', 150, 1], ['a', 'צלע', 50, 1], ['t', 'עובי', 5, 0.2]] },
  rhs: { label: 'פרופיל מלבני חלול', group: 'פרופילים', params: [['l', 'אורך', 300, 1], ['w', 'רוחב', 40, 1], ['h', 'גובה', 60, 1], ['t', 'עובי דופן', 3, 0.2]] },
  channel: { label: 'פרופיל U', group: 'פרופילים', params: [['l', 'אורך', 300, 1], ['w', 'רוחב', 60, 1], ['h', 'גובה', 40, 1], ['t', 'עובי', 5, 0.2]] },
  ibeam: { label: 'קורת I', group: 'פרופילים', params: [['l', 'אורך', 400, 1], ['w', 'רוחב אוגן', 80, 1], ['h', 'גובה', 120, 1], ['tf', 'עובי אוגן', 8, 0.2], ['tw', 'עובי גוף', 5, 0.2]] },
  shaft: { label: 'ציר מדורג', group: 'מכני', params: [['d1', 'קוטר 1', 20, 0.2], ['l1', 'אורך 1', 40, 0.1], ['d2', 'קוטר 2', 30, 0.2], ['l2', 'אורך 2', 60, 0.1], ['d3', 'קוטר 3', 20, 0], ['l3', 'אורך 3', 40, 0]] },
  gear: { label: 'גלגל שיניים', group: 'מכני', params: [['z', 'מספר שיניים', 20, 6, 1], ['m', 'מודול', 3, 0.2], ['b', 'עובי', 15, 0.2], ['bore', 'קוטר ציר', 12, 0]] },
  pulley: { label: 'גלגלת', group: 'מכני', params: [['D', 'קוטר', 80, 2], ['b', 'רוחב', 25, 1], ['g', 'עומק חריץ', 6, 0], ['bore', 'קוטר ציר', 14, 0]] },
  bearing: { label: 'מיסב כדורי', group: 'מכני', params: [['d', 'קוטר פנים', 20, 1], ['D', 'קוטר חוץ', 42, 2], ['b', 'רוחב', 12, 1]] },
  bolt: { label: 'בורג משושה', group: 'מחברים', params: [['d', 'קוטר (M)', 10, 1], ['l', 'אורך', 40, 1]] },
  nut: { label: 'אום משושה', group: 'מחברים', params: [['d', 'קוטר (M)', 10, 1]] },
  washer: { label: 'דסקית', group: 'מחברים', params: [['d', 'קוטר (M)', 10, 1]] },
  spring: { label: 'קפיץ', group: 'מכני', params: [['D', 'קוטר', 30, 1], ['wire', 'עובי תיל', 3, 0.2], ['n', 'כריכות', 8, 1], ['l', 'אורך', 80, 1]] },
  extrude: { label: 'שרטוט + שיחול', group: 'שרטוט', params: [['depth', 'עומק שיחול', 20, 0.1]] },
  revolve: { label: 'שרטוט + סיבוב', group: 'שרטוט', params: [['angle', 'זווית סיבוב', 360, 1]] },
  mesh: { label: 'גוף מיובא', group: 'קובץ', params: [] }
};

export const FEATURE_LABELS = { hole: 'קדח', boss: 'בליטה', pocket: 'כיס', shell: 'קליפה (חלול)', fillet: 'עיגול פינות' };

export const defaults = (kind) => Object.fromEntries(KINDS[kind].params.map((p) => [p[0], p[2]]));

let seq = Date.now() % 100000;
export const uid = (p = 'p') => p + (++seq).toString(36) + Math.random().toString(36).slice(2, 5);

export function newPart(kind, extra = {}) {
  const params = { ...defaults(kind), ...(extra.params || {}) };
  const p = {
    id: uid(), name: extra.name || KINDS[kind].label, kind, params,
    pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1],
    color: extra.color || '#9aa7b8', material: extra.material || 'steel', visible: true, features: [],
    ...extra
  };
  p.params = params;
  return p;
}

/* ---------- עזרים ---------- */
/* גאומטריה אחידה: לא ממופתחת, רק position ו-normal, כדי שאפשר יהיה למזג ולבצע פעולות בוליאניות */
export function norm(g, smooth = true) {
  const x = g.index ? g.toNonIndexed() : g;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', x.getAttribute('position').clone());
  if (smooth && x.getAttribute('normal')) out.setAttribute('normal', x.getAttribute('normal').clone());
  else out.computeVertexNormals();
  return out;
}
const merge = (list) => mergeGeometries(list.map((g) => norm(g)), false);
const ring = (ro, ri, seg = 64) => {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI * 2, false);
  if (ri > 0) { const h = new THREE.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
};
const hexShape = (s, hole) => {
  const R = s / Math.sqrt(3);
  const sh = new THREE.Shape();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? sh.lineTo(R * Math.cos(a), R * Math.sin(a)) : sh.moveTo(R * Math.cos(a), R * Math.sin(a)); }
  sh.closePath();
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); sh.holes.push(h); }
  return sh;
};
/* צורה דו-ממדית → גוף לאורך Y (מהמישור XZ) */
const extrudeY = (shapes, depth, seg = 48) => {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2);
  return g;
};
/* צורה דו-ממדית → גוף לאורך X (חתך במישור YZ) — לפרופילים */
const extrudeX = (shape, len) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  return g;
};
const polyShape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const lathe = (pts, seg = 64, phi = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), seg, 0, phi);

/* ---------- שרטוט ← צורות ---------- */
const circlePts = (cx, cy, r, n = 64) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);
export function entityPolygon(e) {
  if (e.t === 'rect') return [[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]];
  if (e.t === 'circle') return circlePts(e.x, e.y, e.r);
  if (e.t === 'slot') {
    const out = [], r = e.r, len = e.l;
    for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (i / 24) * Math.PI; out.push([e.x + len / 2 + r * Math.cos(a), e.y + r * Math.sin(a)]); }
    for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + (i / 24) * Math.PI; out.push([e.x - len / 2 + r * Math.cos(a), e.y + r * Math.sin(a)]); }
    return out;
  }
  if (e.t === 'poly') return e.pts.slice();
  return [];
}
export const polyArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
export function pointInPoly([x, y], p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/* רשימת ישויות → צורות three עם חורים: ישות שנמצאת בתוך ישות אחרת היא חור */
export function sketchShapes(entities) {
  const polys = (entities || []).map(entityPolygon).filter((p) => p.length >= 3 && Math.abs(polyArea(p)) > 1e-6);
  polys.sort((a, b) => Math.abs(polyArea(b)) - Math.abs(polyArea(a)));
  const depth = polys.map((p, i) => polys.slice(0, i).filter((q) => pointInPoly(p[0], q)).length);
  const shapes = [];
  polys.forEach((p, i) => {
    if (depth[i] % 2) return;
    const pts = polyArea(p) < 0 ? p.slice().reverse() : p;
    const s = polyShape(pts);
    polys.forEach((h, j) => {
      if (depth[j] !== depth[i] + 1 || !pointInPoly(h[0], p)) return;
      const hp = polyArea(h) > 0 ? h.slice().reverse() : h;
      const path = new THREE.Path();
      hp.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      s.holes.push(path);
    });
    shapes.push(s);
  });
  return shapes;
}

/* ---------- גלגל שיניים ---------- */
function gearShape(z, m, bore) {
  const rp = (m * z) / 2, ra = rp + m, rf = Math.max(rp - 1.25 * m, m * 0.5);
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / z;
  const pts = [];
  for (let i = 0; i < z; i++) {
    const a = i * step;
    const halfRoot = step * 0.29, halfTip = step * 0.13, halfPitch = step * 0.22;
    pts.push([rf, a - step * 0.5 + 0.001], [rf, a - halfRoot], [rp, a - halfPitch], [ra, a - halfTip], [ra, a + halfTip], [rp, a + halfPitch], [rf, a + halfRoot]);
  }
  pts.forEach(([r, a], i) => { const x = r * Math.cos(a), y = r * Math.sin(a); i ? s.lineTo(x, y) : s.moveTo(x, y); });
  s.closePath();
  if (bore > 0) { const h = new THREE.Path(); h.absarc(0, 0, bore / 2, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}

class Helix extends THREE.Curve {
  constructor(r, n, len) { super(); this.r = r; this.n = n; this.len = len; }
  getPoint(t, out = new THREE.Vector3()) { const a = t * this.n * Math.PI * 2; return out.set(this.r * Math.cos(a), t * this.len, this.r * Math.sin(a)); }
}

/* ---------- בניית הגוף הבסיסי ---------- */
export function baseGeometry(part, meshes) {
  const P = part.params || {};
  const n = (k, d = 0) => (Number.isFinite(+P[k]) ? +P[k] : d);
  switch (part.kind) {
    case 'box': {
      const w = n('w', 100), h = n('h', 60), d = n('d', 80);
      const r = Math.min(n('r'), Math.min(w, h, d) / 2 - 0.01);
      return r > 0.01 ? new RoundedBoxGeometry(w, h, d, 4, r) : new THREE.BoxGeometry(w, h, d);
    }
    case 'cylinder': return new THREE.CylinderGeometry(n('r', 30), n('r', 30), n('h', 80), 64);
    case 'tube': { const ro = n('ro', 30), ri = Math.min(n('ri', 24), ro - 0.05); return extrudeY(ring(ro, ri), n('h', 120), 64); }
    case 'sphere': return new THREE.SphereGeometry(n('r', 40), 48, 32);
    case 'cone': return new THREE.CylinderGeometry(n('r2'), n('r1', 40), n('h', 80), 64);
    case 'torus': { const g = new THREE.TorusGeometry(n('R', 40), Math.min(n('r', 10), n('R', 40) - 0.05), 32, 96); g.rotateX(Math.PI / 2); return g; }
    case 'plate': {
      const w = n('w', 200), d = n('d', 120), t = n('t', 10), hd = n('hd', 10), m = n('m', 15);
      const nx = Math.max(1, Math.round(n('nx', 2))), nz = Math.max(1, Math.round(n('nz', 2)));
      const s = polyShape([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]);
      if (hd > 0 && hd < Math.min(w, d)) {
        const xs = nx === 1 ? [0] : Array.from({ length: nx }, (_, i) => -w / 2 + m + (i * (w - 2 * m)) / (nx - 1));
        const zs = nz === 1 ? [0] : Array.from({ length: nz }, (_, i) => -d / 2 + m + (i * (d - 2 * m)) / (nz - 1));
        xs.forEach((x) => zs.forEach((z) => {
          if (nx > 2 && nz > 2 && x > xs[0] && x < xs[xs.length - 1] && z > zs[0] && z < zs[zs.length - 1]) return; // רק בהיקף
          const h = new THREE.Path(); h.absarc(x, z, hd / 2, 0, Math.PI * 2, true); s.holes.push(h);
        }));
      }
      return extrudeY(s, t, 40);
    }
    case 'angle': { const a = n('a', 50), t = Math.min(n('t', 5), a - 0.1); return extrudeX(polyShape([[0, 0], [a, 0], [a, t], [t, t], [t, a], [0, a]]), n('l', 150)); }
    case 'rhs': {
      const w = n('w', 40), h = n('h', 60), t = Math.min(n('t', 3), Math.min(w, h) / 2 - 0.1);
      const s = polyShape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);
      const hole = new THREE.Path(); [[-w / 2 + t, -h / 2 + t], [-w / 2 + t, h / 2 - t], [w / 2 - t, h / 2 - t], [w / 2 - t, -h / 2 + t]].forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y))); hole.closePath();
      s.holes.push(hole);
      return extrudeX(s, n('l', 300));
    }
    case 'channel': { const w = n('w', 60), h = n('h', 40), t = Math.min(n('t', 5), w / 2 - 0.1, h - 0.1); return extrudeX(polyShape([[0, 0], [w, 0], [w, h], [w - t, h], [w - t, t], [t, t], [t, h], [0, h]]), n('l', 300)); }
    case 'ibeam': {
      const w = n('w', 80), h = n('h', 120), tf = Math.min(n('tf', 8), h / 2 - 0.1), tw = Math.min(n('tw', 5), w - 0.1);
      return extrudeX(polyShape([[-w / 2, 0], [w / 2, 0], [w / 2, tf], [tw / 2, tf], [tw / 2, h - tf], [w / 2, h - tf], [w / 2, h], [-w / 2, h], [-w / 2, h - tf], [-tw / 2, h - tf], [-tw / 2, tf], [-w / 2, tf]]), n('l', 400));
    }
    case 'shaft': {
      const segs = [[n('d1'), n('l1')], [n('d2'), n('l2')], [n('d3'), n('l3')]].filter(([d, l]) => d > 0 && l > 0);
      const pts = []; let y = 0;
      pts.push([0, 0]);
      segs.forEach(([d, l]) => { pts.push([d / 2, y], [d / 2, y + l]); y += l; });
      pts.push([0, y]);
      return lathe(pts, 64);
    }
    case 'gear': return extrudeY(gearShape(Math.max(6, Math.round(n('z', 20))), n('m', 3), n('bore', 12)), n('b', 15), 24);
    case 'pulley': {
      const R = n('D', 80) / 2, b = n('b', 25), g = Math.min(n('g', 6), R - n('bore') / 2 - 1), ri = n('bore', 14) / 2;
      return lathe([[ri, 0], [R, 0], [R, b * 0.2], [R - g, b * 0.5], [R, b * 0.8], [R, b], [ri, b], [ri, 0]], 72);
    }
    case 'bearing': {
      const ri = n('d', 20) / 2, ro = n('D', 42) / 2, b = n('b', 12), th = (ro - ri) * 0.28, rm = (ro + ri) / 2, rb = Math.min((ro - ri) * 0.22, b * 0.4);
      const inner = lathe([[ri, 0], [ri + th, 0], [ri + th, b], [ri, b], [ri, 0]], 64);
      const outer = lathe([[ro - th, 0], [ro, 0], [ro, b], [ro - th, b], [ro - th, 0]], 64);
      const balls = Math.max(6, Math.floor((Math.PI * 2 * rm) / (rb * 2.6)));
      const list = [inner, outer];
      for (let i = 0; i < balls; i++) { const s = new THREE.SphereGeometry(rb, 12, 8); const a = (i / balls) * Math.PI * 2; s.translate(rm * Math.cos(a), b / 2, rm * Math.sin(a)); list.push(s); }
      return merge(list);
    }
    case 'bolt': {
      const d = n('d', 10), l = n('l', 40), s = d * 1.6, k = d * 0.65;
      const head = new THREE.CylinderGeometry(s / Math.sqrt(3), s / Math.sqrt(3), k, 6); head.translate(0, l + k / 2, 0);
      const shank = new THREE.CylinderGeometry(d / 2, d / 2, l, 32); shank.translate(0, l / 2, 0);
      const tip = new THREE.CylinderGeometry(d / 2, d / 2 * 0.8, d * 0.1, 32); tip.translate(0, -d * 0.05, 0);
      try { return boolean(boolean(norm(head), norm(shank), 'union'), norm(tip), 'union'); } catch { return merge([head, shank, tip]); }
    }
    case 'nut': { const d = n('d', 10); return extrudeY(hexShape(d * 1.6, d / 2), d * 0.8, 32); }
    case 'washer': { const d = n('d', 10); return extrudeY(ring(d * 1.05, d * 0.54), Math.max(d * 0.2, 0.5), 48); }
    case 'spring': {
      const R = n('D', 30) / 2, wire = n('wire', 3), turns = Math.max(1, n('n', 8));
      return new THREE.TubeGeometry(new Helix(R, turns, n('l', 80)), Math.round(turns * 32), wire / 2, 10, false);
    }
    case 'extrude': {
      const shapes = sketchShapes(part.sketch || []);
      if (!shapes.length) return new THREE.BoxGeometry(1, 1, 1);
      const g = new THREE.ExtrudeGeometry(shapes, { depth: n('depth', 20), bevelEnabled: false, curveSegments: 32 });
      if (part.plane === 'top') g.rotateX(-Math.PI / 2);
      else if (part.plane === 'right') g.rotateY(Math.PI / 2);
      return g;
    }
    case 'revolve': {
      const ent = (part.sketch || []).map(entityPolygon).filter((p) => p.length >= 3).sort((a, b) => Math.abs(polyArea(b)) - Math.abs(polyArea(a)))[0];
      if (!ent) return new THREE.BoxGeometry(1, 1, 1);
      const pts = ent.map(([x, y]) => [Math.abs(x), y]);
      pts.push(pts[0]);
      const a = Math.min(360, Math.max(1, n('angle', 360)));
      return lathe(polyArea(pts) > 0 ? pts : pts.reverse(), 72, (a * Math.PI) / 180);
    }
    case 'mesh': {
      const m = meshes && meshes.get(part.meshId);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m ? m : new Float32Array(9), 3));
      g.computeVertexNormals();
      return g;
    }
  }
  return new THREE.BoxGeometry(10, 10, 10);
}

/* ---------- פיצ'רים ---------- */
const UP = new THREE.Vector3(0, 1, 0);
function toolFor(f, size) {
  const n = new THREE.Vector3(...f.n).normalize(), p = new THREE.Vector3(...f.p);
  const big = size * 2 + 10;
  let g;
  if (f.type === 'hole') {
    const len = f.depth > 0 ? f.depth : big;
    g = new THREE.CylinderGeometry(f.d / 2, f.d / 2, len + 0.2, 48);
    g.translate(0, -len / 2 + 0.1, 0); // מהפנים פנימה
  } else if (f.type === 'boss') {
    const h = f.h || 10;
    g = new THREE.CylinderGeometry(f.d / 2, f.d / 2, h + 0.4, 48);
    g.translate(0, h / 2 - 0.2, 0); // מהפנים החוצה
  } else if (f.type === 'pocket') {
    const dep = f.depth > 0 ? f.depth : big;
    g = new THREE.BoxGeometry(f.w || 20, dep + 0.2, f.l || 20);
    g.translate(0, -dep / 2 + 0.1, 0);
  } else return null;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
  if (f.spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, (f.spin * Math.PI) / 180));
  g.applyQuaternion(q);
  g.translate(p.x, p.y, p.z);
  return norm(g);
}

function shellTool(part, t, open) {
  const P = part.params;
  if (part.kind === 'box') {
    const w = P.w - 2 * t, d = P.d - 2 * t, h = open ? P.h - t + 2 : P.h - 2 * t;
    if (w <= 0 || d <= 0 || h <= 0) return null;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, open ? t / 2 + 1 : 0, 0);
    return g;
  }
  if (part.kind === 'cylinder') {
    const r = P.r - t, h = open ? P.h - t + 2 : P.h - 2 * t;
    if (r <= 0 || h <= 0) return null;
    const g = new THREE.CylinderGeometry(r, r, h, 64);
    g.translate(0, open ? t / 2 + 1 : 0, 0);
    return g;
  }
  return null;
}

let evaluator = null;
function csg() {
  if (!evaluator) { evaluator = new Evaluator(); evaluator.attributes = ['position', 'normal']; evaluator.useGroups = false; }
  return evaluator;
}
export function boolean(geoA, geoB, op) {
  const a = new Brush(norm(geoA)), b = new Brush(norm(geoB));
  a.updateMatrixWorld(); b.updateMatrixWorld();
  const res = csg().evaluate(a, b, op === 'union' ? ADDITION : op === 'intersect' ? INTERSECTION : SUBTRACTION);
  return res.geometry;
}

/* הגוף הסופי של החלק במערכת הצירים המקומית שלו: גוף בסיסי + פיצ'רים */
export function buildGeometry(part, meshes) {
  let g = norm(baseGeometry(part, meshes));
  g.computeBoundingBox();
  const bb = g.boundingBox;
  // מרכוז: מרכז התיבה החוסמת בראשית (ההיסט נשמר כדי שהפיצ'רים יישארו במקום)
  const c = bb.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  const size = bb.getSize(new THREE.Vector3()).length();
  const feats = (part.features || []).filter((f) => !f.off);
  for (const f of feats) {
    try {
      if (f.type === 'shell') {
        const tool = shellTool(part, f.t || 2, f.open !== false);
        if (tool) g = boolean(g, tool, 'subtract');
      } else {
        const tool = toolFor(f, size);
        if (tool) g = boolean(g, tool, f.type === 'boss' ? 'union' : 'subtract');
      }
    } catch (e) { console.warn('feature failed', f, e); }
  }
  // נורמלים לפי זווית: פאות עגולות נשארות חלקות, פינות חדות נשארות חדות
  if (g.attributes.position.count < 1500000) { try { g = norm(toCreasedNormals(g, (32 * Math.PI) / 180)); } catch { /* נשאר כמו שהוא */ } }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/* תיאור קצר לחלק — לעץ החלקים */
export function describe(part) {
  const P = part.params || {};
  const f = (x) => +(+x).toFixed(1);
  switch (part.kind) {
    case 'box': return `${f(P.w)}×${f(P.h)}×${f(P.d)}`;
    case 'cylinder': return `Ø${f(P.r * 2)}×${f(P.h)}`;
    case 'tube': return `Ø${f(P.ro * 2)}/${f(P.ri * 2)}×${f(P.h)}`;
    case 'sphere': return `Ø${f(P.r * 2)}`;
    case 'bolt': return `M${f(P.d)}×${f(P.l)}`;
    case 'nut': case 'washer': return `M${f(P.d)}`;
    case 'gear': return `z=${P.z} m=${P.m}`;
    case 'plate': return `${f(P.w)}×${f(P.d)}×${f(P.t)}`;
    default: return '';
  }
}

/* בדיקת מידות: מתקן ערכים שלא יוצרים גוף תקין, ומחזיר הסבר לכל תיקון. */
export function validateParams(kind, params) {
  const K = KINDS[kind]; if (!K) return { params, warns: [] };
  const p = { ...params }, warns = [];
  const fix = (k, v, why) => { v = Math.round(v * 1000) / 1000; if (p[k] !== v) { p[k] = v; warns.push(why); } };
  for (const [k, l, d, min, int] of K.params) {
    let v = p[k] ?? d;
    if (!Number.isFinite(v)) v = d;
    if (int && v !== Math.round(v)) fix(k, Math.round(v), `${l}: מספר שלם.`), v = p[k];
    const lo = min ?? 0;
    if (v < lo) fix(k, lo, `${l}: המינימום הוא ${lo}.`); else if (p[k] !== v) p[k] = v;
  }
  const pos = (k, l) => { if (!(p[k] > 0)) fix(k, KINDS[kind].params.find((x) => x[0] === k)[2], `${l} חייב להיות גדול מאפס.`); };
  switch (kind) {
    case 'box': ['w', 'h', 'd'].forEach((k) => pos(k, 'מידה')); if (p.r > Math.min(p.w, p.h, p.d) / 2 - 0.01) fix('r', Math.max(0, Math.min(p.w, p.h, p.d) / 2 - 0.01), 'רדיוס הפינות גדול מחצי הצלע הקצרה. הוקטן.'); break;
    case 'cylinder': pos('r', 'רדיוס'); pos('h', 'גובה'); break;
    case 'sphere': pos('r', 'רדיוס'); break;
    case 'tube': pos('ro', 'רדיוס חוץ'); pos('h', 'אורך'); if (!(p.ri < p.ro - 0.05)) fix('ri', Math.max(0, p.ro - Math.max(0.5, p.ro * 0.1)), 'רדיוס הפנים חייב להיות קטן מרדיוס החוץ. תוקן.'); break;
    case 'cone': pos('h', 'גובה'); if (!(p.r1 > 0) && !(p.r2 > 0)) fix('r1', 10, 'לחרוט צריך לפחות רדיוס אחד גדול מאפס.'); break;
    case 'torus': pos('R', 'רדיוס הטבעת'); pos('r', 'רדיוס החתך'); if (p.r >= p.R) fix('r', p.R * 0.9, 'רדיוס החתך חייב להיות קטן מרדיוס הטבעת. הוקטן.'); break;
    case 'plate': ['w', 'd', 't'].forEach((k) => pos(k, 'מידה'));
      if (p.hd > 0 && p.m < p.hd / 2 + 0.5) fix('m', p.hd / 2 + 0.5, 'הקדח יוצא מהשפה. המרחק מהשפה הוגדל.');
      if (p.hd > 0 && 2 * p.m > Math.min(p.w, p.d) - 0.5) fix('m', Math.max(p.hd / 2 + 0.5, (Math.min(p.w, p.d) - 0.5) / 2), 'הקדחים לא נכנסים בפלטה. המרחק מהשפה הוקטן.');
      if (p.hd > 0 && p.nx > 1 && (p.w - 2 * p.m) / (p.nx - 1) < p.hd + 0.5) fix('nx', Math.max(1, Math.floor((p.w - 2 * p.m) / (p.hd + 0.5)) + 1), 'יותר מדי קדחים לאורך: הם נוגעים זה בזה. הוקטן.');
      if (p.hd > 0 && p.nz > 1 && (p.d - 2 * p.m) / (p.nz - 1) < p.hd + 0.5) fix('nz', Math.max(1, Math.floor((p.d - 2 * p.m) / (p.hd + 0.5)) + 1), 'יותר מדי קדחים לרוחב: הם נוגעים זה בזה. הוקטן.');
      break;
    case 'angle': pos('l', 'אורך'); pos('a', 'צלע'); if (p.t >= p.a) fix('t', p.a * 0.5, 'העובי חייב להיות קטן מהצלע.'); break;
    case 'rhs': pos('l', 'אורך'); if (2 * p.t >= Math.min(p.w, p.h) - 0.1) fix('t', Math.max(0.2, (Math.min(p.w, p.h) - 0.2) / 2 * 0.5), 'עובי הדופן גדול מדי לפרופיל. הוקטן.'); break;
    case 'channel': pos('l', 'אורך'); if (2 * p.t >= p.w - 0.1 || p.t >= p.h - 0.1) fix('t', Math.max(0.2, Math.min(p.w / 2, p.h) * 0.4), 'העובי גדול מדי לפרופיל. הוקטן.'); break;
    case 'ibeam': pos('l', 'אורך'); if (2 * p.tf >= p.h - 0.1) fix('tf', p.h * 0.2, 'עובי האוגנים גדול מגובה הקורה. הוקטן.'); if (p.tw >= p.w) fix('tw', p.w * 0.3, 'עובי הגוף גדול מרוחב האוגן. הוקטן.'); break;
    case 'gear': { const root = p.m * (p.z - 2.5); if (p.z < 6) fix('z', 6, 'מינימום 6 שיניים.'); if (p.bore >= root - p.m) fix('bore', Math.max(0, Math.round((root - 2 * p.m) * 10) / 10), `קוטר הציר גדול מקוטר הבסיס של השיניים (${(Math.round(root * 10) / 10)} מ״מ). הוקטן.`); break; }
    case 'pulley': if (p.bore >= p.D - 2 * p.g - 1) fix('bore', Math.max(0, p.D - 2 * p.g - 2), 'קוטר הציר גדול מדי לגלגלת. הוקטן.'); if (2 * p.g >= p.D - 1) fix('g', p.D * 0.2, 'החריץ עמוק מדי. הוקטן.'); break;
    case 'bearing': if (p.D <= p.d + 2) fix('D', p.d + 4, 'קוטר החוץ חייב להיות גדול מקוטר הפנים. תוקן.'); break;
    case 'spring': if (p.wire * 2 >= p.D) fix('wire', p.D * 0.2, 'התיל עבה מדי לקוטר הקפיץ. הוקטן.'); if (p.l < p.n * p.wire) fix('l', p.n * p.wire * 1.05, 'הקפיץ קצר מכדי שהכריכות ייכנסו (סגור לגמרי). הוארך.'); break;
  }
  return { params: p, warns };
}

/* הסברים למידות (מוצגים כהערה כשמצביעים על השדה) */
export const PARAM_TIPS = {
  w: 'רוחב החלק, בציר X.', h: 'גובה החלק, בציר Y (למעלה).', d: 'עומק, בציר Z. בברגים ואומים: קוטר הבורג הנומינלי (M).',
  r: 'רדיוס. בתיבה: עיגול הפינות (0 = פינות חדות).', ro: 'רדיוס החוץ של הצינור.', ri: 'רדיוס הפנים (החור). חייב להיות קטן מרדיוס החוץ.',
  r1: 'רדיוס הבסיס התחתון של החרוט.', r2: 'רדיוס הבסיס העליון (0 = חרוט מחודד).', R: 'הרדיוס מהמרכז עד מרכז החתך.',
  t: 'עובי החומר או הדופן.', hd: 'קוטר הקדחים (0 = בלי קדחים).', m: 'המרחק ממרכז הקדח לשפת הפלטה.', nx: 'כמה קדחים לאורך הרוחב.', nz: 'כמה קדחים לאורך העומק.',
  l: 'אורך החלק.', a: 'אורך כל צלע של הזווית.', tf: 'עובי האוגן העליון והתחתון.', tw: 'עובי הגוף (הדופן האמצעית).',
  d1: 'קוטר המדרגה הראשונה.', l1: 'אורך המדרגה הראשונה.', d2: 'קוטר המדרגה השנייה.', l2: 'אורך המדרגה השנייה.', d3: 'קוטר המדרגה השלישית.', l3: 'אורך המדרגה השלישית.',
  z: 'מספר השיניים. קוטר החלוקה = מודול × שיניים.', b: 'עובי (רוחב) החלק.', bore: 'קוטר החור לציר במרכז (0 = בלי חור).',
  D: 'קוטר החוץ.', g: 'עומק החריץ לרצועה.', wire: 'עובי התיל של הקפיץ.', n: 'מספר הכריכות.', depth: 'עומק השיחול של השרטוט.', angle: 'זווית הסיבוב של השרטוט (360 = סיבוב מלא).'
};
