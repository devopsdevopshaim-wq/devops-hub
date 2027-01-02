/* חרט — מעבדה וירטואלית: חומרים, תכונות מסה, יציבות, עומס (קורה), נפילה, חום, ציפה והתנגשויות.
 * החישובים הם הערכות הנדסיות לפי נוסחאות מקובלות (קורה זיז / קורה פשוטה, אנרגיה, התפשטות לינארית).
 * הם מראים מגמה וסדר גודל ומתאימים לבדיקה ראשונית. הם לא מחליפים ניתוח אלמנטים סופיים (FEA) או בדיקה פיזית.
 */
import * as THREE from 'three';

/* צפיפות ק״ג/מ³, E GPa, כניעה MPa, α 1/°C, מקדם החזר בנפילה, צבע */
export const MATERIALS = {
  steel: { name: 'פלדה (S235)', rho: 7850, E: 200, sy: 235, alpha: 12e-6, e: 0.45, color: '#9aa7b8', metal: 0.6 },
  steel45: { name: 'פלדת מכונות (C45)', rho: 7850, E: 205, sy: 370, alpha: 11.5e-6, e: 0.45, color: '#8792a3', metal: 0.6 },
  stainless: { name: 'נירוסטה 304', rho: 8000, E: 193, sy: 215, alpha: 17.3e-6, e: 0.45, color: '#c9d1da', metal: 0.75 },
  aluminum: { name: 'אלומיניום 6061-T6', rho: 2700, E: 69, sy: 276, alpha: 23.6e-6, e: 0.4, color: '#d4dae2', metal: 0.55 },
  brass: { name: 'פליז', rho: 8500, E: 100, sy: 200, alpha: 19e-6, e: 0.4, color: '#d4b35a', metal: 0.7 },
  copper: { name: 'נחושת', rho: 8960, E: 117, sy: 70, alpha: 16.5e-6, e: 0.35, color: '#c97a4a', metal: 0.7 },
  titanium: { name: 'טיטניום Gr5', rho: 4430, E: 114, sy: 880, alpha: 8.6e-6, e: 0.5, color: '#a9a39a', metal: 0.5 },
  castiron: { name: 'ברזל יציקה', rho: 7200, E: 110, sy: 150, alpha: 10.5e-6, e: 0.2, color: '#6d7480', metal: 0.4, brittle: true },
  abs: { name: 'ABS', rho: 1040, E: 2.3, sy: 40, alpha: 90e-6, e: 0.5, color: '#3d7bd9', metal: 0 },
  pla: { name: 'PLA (הדפסת תלת-ממד)', rho: 1240, E: 3.5, sy: 50, alpha: 68e-6, e: 0.45, color: '#f2a03d', metal: 0, brittle: true },
  nylon: { name: 'ניילון PA6', rho: 1140, E: 2.8, sy: 70, alpha: 80e-6, e: 0.55, color: '#efeadf', metal: 0 },
  pom: { name: 'POM (דלרין)', rho: 1410, E: 3.1, sy: 65, alpha: 110e-6, e: 0.55, color: '#f5f5f0', metal: 0 },
  acrylic: { name: 'אקריליק (פרספקס)', rho: 1190, E: 3.2, sy: 70, alpha: 70e-6, e: 0.4, color: '#bfe3f2', metal: 0, brittle: true },
  rubber: { name: 'גומי', rho: 1100, E: 0.05, sy: 15, alpha: 200e-6, e: 0.8, color: '#2c2c2c', metal: 0 },
  wood: { name: 'עץ אלון', rho: 750, E: 11, sy: 40, alpha: 5e-6, e: 0.35, color: '#a8763e', metal: 0 },
  mdf: { name: 'MDF', rho: 750, E: 3.5, sy: 18, alpha: 8e-6, e: 0.3, color: '#b89a72', metal: 0, brittle: true },
  glass: { name: 'זכוכית', rho: 2500, E: 70, sy: 40, alpha: 9e-6, e: 0.2, color: '#a9d6d0', metal: 0.1, brittle: true },
  concrete: { name: 'בטון', rho: 2400, E: 30, sy: 3, alpha: 12e-6, e: 0.1, color: '#a3a3a0', metal: 0, brittle: true }
};
export const mat = (k) => MATERIALS[k] || MATERIALS.steel;
export const G = 9.81;

/* משולשים בעולם (מ״מ), עם תיקון כיוון כשהמראה הפכה את הסיבוב */
export function worldTriangles(mesh, cb) {
  const pos = mesh.geometry.getAttribute('position');
  mesh.updateMatrixWorld(true);
  const m = mesh.matrixWorld, flip = m.determinant() < 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const idx = mesh.geometry.index;
  const count = idx ? idx.count : pos.count;
  for (let i = 0; i < count; i += 3) {
    const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(m);
    b.fromBufferAttribute(pos, i1).applyMatrix4(m);
    c.fromBufferAttribute(pos, i2).applyMatrix4(m);
    if (flip) cb(a, c, b); else cb(a, b, c);
  }
}

/* נפח (מ״מ³), שטח פנים (מ״מ²) ומרכז נפח לפי משפט הדיברגנץ */
export function massProps(mesh, material) {
  let V = 0, A = 0;
  const cx = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  worldTriangles(mesh, (a, b, c) => {
    const v = a.dot(cr.crossVectors(b, c)) / 6;
    V += v;
    cx.x += v * (a.x + b.x + c.x) / 4; cx.y += v * (a.y + b.y + c.y) / 4; cx.z += v * (a.z + b.z + c.z) / 4;
    A += cr.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).length() / 2;
  });
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  let closed = true;
  if (V < 0) { V = -V; cx.multiplyScalar(-1); }
  if (V < 1e-9 || V > size.x * size.y * size.z * 1.05) closed = false;
  const com = V > 1e-9 ? cx.divideScalar(V) : box.getCenter(new THREE.Vector3());
  if (!closed) { V = Math.min(V, size.x * size.y * size.z); com.copy(box.getCenter(new THREE.Vector3())); }
  const m = mat(material);
  return { volume: V, area: A, mass: (V * 1e-9) * m.rho, com, box, size, closed, material: m };
}

/* ---------- יציבות ---------- */
function hull2(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
const segDist = ([px, py], [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
const inHull = (p, h) => {
  if (h.length < 3) return false;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) return false;
  }
  return true;
};

/* items: [{mesh, material}] — כל החלקים הגלויים יחד, על משטח אופקי בגובה הנקודה הנמוכה ביותר */
export function stability(items) {
  let M = 0;
  const com = new THREE.Vector3();
  const props = items.map((it) => { const p = massProps(it.mesh, it.material); M += p.mass; com.addScaledVector(p.com, p.mass); return p; });
  if (M <= 0) return null;
  com.divideScalar(M);
  let minY = Infinity;
  items.forEach((it) => worldTriangles(it.mesh, (a, b, c) => { minY = Math.min(minY, a.y, b.y, c.y); }));
  const all = new THREE.Box3();
  items.forEach((it) => all.expandByObject(it.mesh));
  const tol = Math.max(0.3, all.getSize(new THREE.Vector3()).y * 0.004);
  const pts = [];
  items.forEach((it) => worldTriangles(it.mesh, (a, b, c) => { [a, b, c].forEach((v) => { if (v.y - minY < tol) pts.push([v.x, v.z]); }); }));
  const hull = hull2(pts);
  const p = [com.x, com.z];
  const inside = inHull(p, hull);
  let edge = Infinity;
  for (let i = 0; i < hull.length; i++) edge = Math.min(edge, segDist(p, hull[i], hull[(i + 1) % hull.length]));
  if (!Number.isFinite(edge)) edge = 0;
  const hgt = com.y - minY;
  const tip = inside ? (Math.atan2(edge, Math.max(hgt, 1e-6)) * 180) / Math.PI : 0;
  // כוח דחיפה אופקי בגובה מרכז המסה שמפיל את המערכת: F = m g · d / h
  const push = inside && hgt > 0 ? (M * G * edge) / hgt : 0;
  return { mass: M, com, hull, minY, inside, edge, height: hgt, tipAngle: tip, push, props };
}

/* ---------- עומס: קורה ----------
 * axis — ציר האורך (הארוך ביותר בתיבה החוסמת). החתך מוערך מהתיבה החוסמת ומיחס המילוי (נפח / נפח התיבה),
 * כך שלפרופיל חלול מקבלים מומנט התמד קטן יותר מלמלא. mode: 'cantilever' (קצה אחד מקובע, כוח בקצה השני)
 * או 'simple' (שתי תמיכות בקצוות, כוח באמצע).
 */
export function beam(mesh, material, { force = 1000, mode = 'cantilever', dir = 'down' } = {}) {
  const P = massProps(mesh, material), m = P.material, s = P.size;
  const dims = [['x', s.x], ['y', s.y], ['z', s.z]].sort((a, b) => b[1] - a[1]);
  const axis = dims[0][0], L = dims[0][1];
  // כיוון הכוח: למטה (Y) אלא אם האורך הוא Y — אז הכוח בציר X
  const loadAxis = dir === 'down' ? (axis === 'y' ? 'x' : 'y') : dir;
  const hAxis = loadAxis, bAxis = ['x', 'y', 'z'].find((k) => k !== axis && k !== hAxis);
  const h = s[hAxis], b = s[bAxis];
  const fill = Math.min(1, Math.max(0.05, P.volume / Math.max(s.x * s.y * s.z, 1e-9)));
  // הערכה: I של חתך מלבני כפול יחס המילוי בחזקת 0.75 (בפרופיל חלול החומר רחוק מהציר, ולכן הוא מאבד פחות I משטח)
  const I = ((b * h ** 3) / 12) * Math.pow(fill, P.closed ? 0.75 : 1);
  const c = h / 2;
  const E = m.E * 1000; // N/mm²
  const W = P.mass * G; // משקל עצמי, N
  const F = Math.abs(force);
  let Mmax, delta;
  if (mode === 'simple') { Mmax = (F * L) / 4 + (W * L) / 8; delta = (F * L ** 3) / (48 * E * I) + (5 * W * L ** 3) / (384 * E * I); }
  else { Mmax = F * L + (W * L) / 2; delta = (F * L ** 3) / (3 * E * I) + (W * L ** 3) / (8 * E * I); }
  const sigma = (Mmax * c) / I; // MPa
  const A = P.volume / L;
  const tau = (1.5 * F) / Math.max(A, 1e-9);
  const vm = Math.sqrt(sigma ** 2 + 3 * tau ** 2);
  const n = m.sy / vm;
  const verdict = n >= 2 ? 'pass' : n >= 1 ? 'marginal' : 'fail';
  // חוזק לכל נקודה לאורך הקורה (0..1 מקצה הקיבוע) — לצביעת מפת המאמצים
  const stressAt = (t) => (mode === 'simple' ? (t <= 0.5 ? 2 * t : 2 * (1 - t)) : 1 - t);
  const shapeAt = (t) => (mode === 'simple' ? Math.sin(Math.PI * t) : (t * t * (3 - t)) / 2);
  const maxForce = (m.sy / 2) * I / c / (mode === 'simple' ? L / 4 : L); // כוח לפקטור בטיחות 2 (בלי משקל עצמי)
  return { axis, L, hAxis, bAxis, h, b, I, fill, sigma, tau, vm, delta, n, verdict, mass: P.mass, weight: W, Mmax, stressAt, shapeAt, box: P.box, material: m, mode, F, maxForce, closed: P.closed };
}

/* מפת צבעים: 0 כחול → 1 אדום */
export function heat(t, out = new THREE.Color()) {
  t = Math.max(0, Math.min(1, t));
  const stops = [[0, [0.13, 0.3, 0.85]], [0.35, [0.1, 0.75, 0.85]], [0.55, [0.3, 0.85, 0.3]], [0.75, [0.98, 0.85, 0.15]], [1, [0.9, 0.15, 0.1]]];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], k = (t - t0) / (t1 - t0);
      return out.setRGB(c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k);
    }
  }
  return out.setRGB(0.9, 0.15, 0.1);
}

/* ---------- נפילה ---------- */
export const SURFACES = {
  concrete: { name: 'בטון', stop: 0.5, e: 1 },
  steel: { name: 'רצפת פלדה', stop: 0.3, e: 1.05 },
  wood: { name: 'רצפת עץ', stop: 2, e: 0.8 },
  carpet: { name: 'שטיח', stop: 6, e: 0.5 },
  rubber: { name: 'משטח גומי', stop: 10, e: 0.6 },
  foam: { name: 'קצף אריזה', stop: 30, e: 0.2 }
};
/* h במ״מ. מרחק עצירה (מ״מ) = שקיעת המשטח + עיוות החלק */
export function drop(mass, material, h, surface = 'concrete') {
  const m = mat(material), s = SURFACES[surface] || SURFACES.concrete;
  const hm = h / 1000;
  const v = Math.sqrt(2 * G * hm);
  const energy = mass * G * hm;
  const stop = (s.stop + Math.min(5, 2 / Math.max(m.E, 0.05) * 10)) / 1000; // מ'
  const Fimp = energy / stop;
  const gs = hm / stop;
  const e = Math.min(0.9, m.e * s.e);
  const bounce = h * e * e;
  // מתכות רקיעות סופגות מכות גבוהות בלי להישבר; חומרים שבירים נסדקים כבר בתאוצה נמוכה
  const [hi, mid] = m.brittle ? [150, 50] : m.metal >= 0.3 ? [3000, 800] : [800, 200];
  const risk = gs > hi ? 'high' : gs > mid ? 'medium' : 'low';
  return { v, energy, Fimp, gs, e, bounce, risk, surface: s, material: m };
}

/* ---------- חום ---------- */
export function thermal(size, material, dT) {
  const m = mat(material);
  const d = (x) => x * m.alpha * dT;
  return { dx: d(size.x), dy: d(size.y), dz: d(size.z), strain: m.alpha * dT, stress: m.E * 1000 * m.alpha * Math.abs(dT), material: m };
}

/* ---------- ציפה ---------- */
export function buoyancy(items, fluid = 1000) {
  let M = 0, V = 0;
  items.forEach((it) => { const p = massProps(it.mesh, it.material); M += p.mass; V += p.volume; });
  const density = V > 0 ? M / (V * 1e-9) : 0;
  return { mass: M, volume: V, density, floats: density < fluid, submerged: Math.min(1, density / fluid) };
}

/* ---------- התנגשויות בין חלקים ----------
 * שלב 1: תיבות חוסמות ו-BVH מוצאים זוגות שהמשטחים שלהם נחתכים או נוגעים.
 * שלב 2 (exact): נפח החיתוך הבוליאני של שני הגופים — כמו Interference Detection. מגע בלבד נותן נפח אפסי.
 * שלב 2 (מהיר, לבדיקת תנועה): נקודה של גוף אחד שנמצאת בתוך השני עמוק מ-TOUCH.
 */
const TOUCH = 0.05; // מ״מ: מגע עד המרחק הזה לא נחשב התנגשות
function worldGeo(mesh) {
  mesh.updateMatrixWorld(true);
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.getAttribute('position').clone());
  g.applyMatrix4(mesh.matrixWorld);
  if (mesh.matrixWorld.determinant() < 0) {
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
  }
  g.computeVertexNormals();
  return g;
}
function signedVolume(g) {
  const p = g.attributes.position.array;
  let V = 0;
  for (let i = 0; i < p.length; i += 9) {
    V += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6;
  }
  return V;
}
function penetrates(A, B, limit = 3000) {
  const pos = B.geometry.attributes.position;
  const step = Math.max(1, Math.floor(pos.count / limit));
  const inv = A.matrixWorld.clone().invert();
  const sc = new THREE.Vector3().setFromMatrixScale(A.matrixWorld), s = Math.min(Math.abs(sc.x), Math.abs(sc.y), Math.abs(sc.z)) || 1;
  const v = new THREE.Vector3(), local = new THREE.Vector3(), tgt = {};
  for (let i = 0; i < pos.count; i += step) {
    v.fromBufferAttribute(pos, i).applyMatrix4(B.matrixWorld);
    local.copy(v).applyMatrix4(inv);
    const r = A.geometry.boundsTree.closestPointToPoint(local, tgt);
    if (!r || r.distance * s < TOUCH) continue;
    if (insideMesh(A, v)) return true;
  }
  return false;
}
export function interferences(meshes, { exact = true, boolean } = {}) {
  const out = [];
  meshes.forEach((m) => m.updateMatrixWorld(true));
  const boxes = meshes.map((m) => new THREE.Box3().setFromObject(m));
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (let i = 0; i < meshes.length; i++) {
    for (let j = i + 1; j < meshes.length; j++) {
      const bi = boxes[i], bj = boxes[j];
      if (!bi.intersectsBox(bj)) continue;
      const ov = bi.clone().intersect(bj).getSize(new THREE.Vector3());
      if (Math.min(ov.x, ov.y, ov.z) < TOUCH * 2) continue; // נגיעה בלבד
      const A = meshes[i], B = meshes[j];
      if (!A.geometry.boundsTree) A.geometry.computeBoundsTree();
      if (!B.geometry.boundsTree) B.geometry.computeBoundsTree();
      inv.copy(A.matrixWorld).invert();
      rel.multiplyMatrices(inv, B.matrixWorld);
      let cross = false;
      try { cross = A.geometry.boundsTree.intersectsGeometry(B.geometry, rel); } catch { cross = false; }
      let contained = false;
      if (!cross) {
        // גוף שלם בתוך גוף אחר, בלי משטחים שנחתכים
        const cB = bj.getCenter(new THREE.Vector3()), cA = bi.getCenter(new THREE.Vector3());
        contained = (bi.containsBox(bj) && insideMesh(A, cB)) || (bj.containsBox(bi) && insideMesh(B, cA));
        if (!contained) continue;
      }
      const tris = A.geometry.attributes.position.count + B.geometry.attributes.position.count;
      if (exact && boolean && tris < 900000) {
        let vol = 0;
        try { vol = Math.abs(signedVolume(boolean(worldGeo(A), worldGeo(B), 'intersect'))); } catch { vol = -1; }
        if (vol < 0) { if (penetrates(A, B) || penetrates(B, A) || contained) out.push({ a: i, b: j, overlap: ov, volume: null }); continue; }
        // נפח מתחת ל-TOUCH × שטח מגע סביר = מגע, לא התנגשות
        if (vol > Math.max(0.01, TOUCH * Math.min(ov.x * ov.y, ov.y * ov.z, ov.x * ov.z) * 0.5)) out.push({ a: i, b: j, overlap: ov, volume: vol });
      } else if (contained || penetrates(A, B) || penetrates(B, A)) out.push({ a: i, b: j, overlap: ov, volume: null });
    }
  }
  return out;
}
const ray = new THREE.Raycaster();
export function insideMesh(mesh, point) {
  ray.set(point, new THREE.Vector3(0.5773, 0.5774, 0.5775));
  ray.firstHitOnly = false;
  const side = mesh.material.side;
  mesh.material.side = THREE.DoubleSide;
  const hits = ray.intersectObject(mesh, false);
  mesh.material.side = side;
  // פגיעות כפולות בקצה בין שני משולשים נספרות פעם אחת
  let n = 0, last = -1;
  hits.forEach((h) => { if (Math.abs(h.distance - last) > 1e-6) n++; last = h.distance; });
  return n % 2 === 1;
}

/* מספר יפה */
export const fmt = (x, d = 1) => {
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  if (a >= 1e6) return (x / 1e6).toFixed(2) + 'M';
  if (a >= 1000) return Math.round(x).toLocaleString('he-IL');
  if (a >= 100) return x.toFixed(Math.max(0, d - 1));
  if (a >= 1) return x.toFixed(d);
  if (a === 0) return '0';
  return x.toPrecision(2);
};
