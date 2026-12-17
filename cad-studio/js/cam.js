/* חרט — CAM: מסלולי כלי ל-CNC, G-code וסימולציית הסרת חומר.
 *
 * צירי המכונה: X = X של המודל, Y = ‎-Z של המודל (מבט על), Z = Y של המודל (למעלה).
 * כל החישובים במ״מ. החלק מתקבל כמערך משולשים בצירי המכונה (Float32Array, 9 מספרים לכל משולש).
 *
 * מה יש:
 *  - כרסומת / ראוטר (3 צירים): חספוס בשכבות Z (פינוי לפי קווי מתאר מקבילים, כניסה בשיפוע), גימור קירות
 *    בשכבות, גימור תלת-ממדי בסכין כדורית, קידוח (G83) או כרסום סלילי של קדחים אנכיים, חיתוך היקפי עם גשרים.
 *  - לייזר / פלזמה / סילון מים: חיתוך דו-ממדי עם פיצוי רוחב חיתוך, כניסות, חורים לפני קו החוץ.
 *  - מחרטה: חריטה חיצונית (חספוס וגימור) מצד אחד בכל הצבה.
 *  - מעבדי G-code (post): GRBL, LinuxCNC, Mach3/Mach4, Fanuc, Haas, Siemens Sinumerik, ולייזר/פלזמה/מחרטה.
 *  - סימולציה במפת גבהים: הסרת חומר, תנועות מהירות בתוך החומר, פגיעה בחלק וחומר שנשאר.
 *
 * Clipper (globalThis.ClipperLib) משמש לחיבור, חיסור והיסט של מצולעים.
 */

const CL = () => {
  const c = globalThis.ClipperLib;
  if (!c) throw new Error('ספריית Clipper לא נטענה');
  return c;
};
const SC = 1000; // יחידת Clipper = מיקרון
const EPS = 1e-9;

/* ---------- מכונות, חומרים וכלים ---------- */
export const MACHINES = {
  mill: { label: 'כרסומת CNC (3 צירים)', kind: 'mill', maxRpm: 12000, rapid: 5000, clear: 'all', through: false },
  router: { label: 'ראוטר CNC (לוחות)', kind: 'mill', maxRpm: 24000, rapid: 8000, clear: 'profile', through: true },
  laser: { label: 'לייזר', kind: 'cut2d', rapid: 10000 },
  plasma: { label: 'פלזמה', kind: 'cut2d', rapid: 10000 },
  waterjet: { label: 'סילון מים (Waterjet)', kind: 'cut2d', rapid: 6000 },
  lathe: { label: 'מחרטה CNC', kind: 'lathe', maxRpm: 3000, rapid: 4000 }
};

export const POSTS = {
  grbl: { label: 'GRBL 1.1 (מכונות שולחניות, ראוטרים)', ext: 'nc', for: ['mill'], atc: false, cycles: false, comment: 'paren', laser: false },
  linuxcnc: { label: 'LinuxCNC', ext: 'ngc', for: ['mill'], atc: true, cycles: true, comment: 'paren' },
  mach3: { label: 'Mach3 / Mach4', ext: 'tap', for: ['mill'], atc: true, cycles: true, comment: 'paren' },
  fanuc: { label: 'Fanuc (כללי)', ext: 'nc', for: ['mill'], atc: true, cycles: true, comment: 'paren', percent: true, onum: true },
  haas: { label: 'Haas', ext: 'nc', for: ['mill'], atc: true, cycles: true, comment: 'paren', percent: true, onum: true, haas: true },
  sinumerik: { label: 'Siemens Sinumerik 828D/840D', ext: 'mpf', for: ['mill'], atc: true, cycles: false, comment: 'semi', siemens: true },
  'grbl-laser': { label: 'GRBL לייזר (מצב לייזר $32=1)', ext: 'nc', for: ['cut2d'], comment: 'paren', laserMode: true },
  'plasma-thc': { label: 'פלזמה (LinuxCNC / Mach3, M3/M5)', ext: 'tap', for: ['cut2d'], comment: 'paren' },
  'cut-generic': { label: 'חיתוך כללי (M3/M5, Fanuc-like)', ext: 'nc', for: ['cut2d'], comment: 'paren', percent: true },
  'fanuc-lathe': { label: 'Fanuc מחרטה (X בקוטר)', ext: 'nc', for: ['lathe'], comment: 'paren', percent: true, onum: true },
  'linuxcnc-lathe': { label: 'LinuxCNC מחרטה (G7, X בקוטר)', ext: 'ngc', for: ['lathe'], comment: 'paren' }
};

/* מהירות חיתוך Vc (מ׳/דקה, כרסום בכרביד), שבב לשן לסכין 6 מ״מ fz6 (מ״מ), עומק חספוס כשבר מהקוטר */
const CUT = {
  aluminum: { vc: 250, fz6: 0.045, ap: 1.0, drillVc: 80, turnVc: 300, turnF: 0.25, cut2d: 'metal' },
  steel: { vc: 110, fz6: 0.03, ap: 0.5, drillVc: 25, turnVc: 180, turnF: 0.2, cut2d: 'metal' },
  steel45: { vc: 90, fz6: 0.028, ap: 0.45, drillVc: 22, turnVc: 160, turnF: 0.2, cut2d: 'metal' },
  stainless: { vc: 70, fz6: 0.025, ap: 0.4, drillVc: 15, turnVc: 140, turnF: 0.18, cut2d: 'metal' },
  brass: { vc: 180, fz6: 0.04, ap: 0.8, drillVc: 60, turnVc: 250, turnF: 0.2, cut2d: 'metal' },
  copper: { vc: 150, fz6: 0.035, ap: 0.6, drillVc: 40, turnVc: 200, turnF: 0.18, cut2d: 'metal' },
  titanium: { vc: 45, fz6: 0.02, ap: 0.3, drillVc: 10, turnVc: 60, turnF: 0.15, cut2d: 'metal' },
  castiron: { vc: 90, fz6: 0.03, ap: 0.5, drillVc: 25, turnVc: 150, turnF: 0.25, cut2d: 'metal' },
  abs: { vc: 300, fz6: 0.08, ap: 1.0, drillVc: 60, turnVc: 300, turnF: 0.2, cut2d: 'plastic' },
  pla: { vc: 250, fz6: 0.07, ap: 1.0, drillVc: 50, turnVc: 250, turnF: 0.2, cut2d: 'plastic' },
  nylon: { vc: 300, fz6: 0.08, ap: 1.0, drillVc: 60, turnVc: 300, turnF: 0.2, cut2d: 'plastic' },
  pom: { vc: 350, fz6: 0.09, ap: 1.0, drillVc: 70, turnVc: 350, turnF: 0.25, cut2d: 'plastic' },
  acrylic: { vc: 300, fz6: 0.07, ap: 0.8, drillVc: 40, turnVc: 250, turnF: 0.15, cut2d: 'plastic' },
  wood: { vc: 500, fz6: 0.12, ap: 1.0, drillVc: 80, turnVc: 400, turnF: 0.3, cut2d: 'wood' },
  mdf: { vc: 500, fz6: 0.13, ap: 1.0, drillVc: 80, turnVc: 400, turnF: 0.3, cut2d: 'wood' }
};
export const UNMACHINABLE = { rubber: 'גומי לא מתאים לכרסום (נקרע ונמרח). חותכים אותו בסכין, בסילון מים או בלייזר.', glass: 'זכוכית לא מעבדים בכלי כרסום רגילים. חותכים בסילון מים או בכלי יהלום.', concrete: 'בטון לא מעבדים ב-CNC רגיל.' };
export const cutData = (material) => CUT[material] || CUT.steel;

export const DEFAULT_TOOLS = [
  { id: 1, type: 'flat', d: 3, flutes: 2, len: 12, name: 'סכין שטוחה 3 מ״מ' },
  { id: 2, type: 'flat', d: 6, flutes: 3, len: 20, name: 'סכין שטוחה 6 מ״מ' },
  { id: 3, type: 'flat', d: 10, flutes: 3, len: 30, name: 'סכין שטוחה 10 מ״מ' },
  { id: 4, type: 'flat', d: 12, flutes: 4, len: 35, name: 'סכין שטוחה 12 מ״מ' },
  { id: 5, type: 'ball', d: 6, flutes: 2, len: 20, name: 'סכין כדורית 6 מ״מ' },
  { id: 6, type: 'ball', d: 3, flutes: 2, len: 12, name: 'סכין כדורית 3 מ״מ' },
  ...[3.3, 4.2, 5, 5.5, 6, 6.6, 8, 8.5, 9, 10, 10.5, 11, 12, 13, 14].map((d, i) => ({ id: 10 + i, type: 'drill', d, flutes: 2, len: Math.round(d * 6), name: `מקדח ${d} מ״מ` }))
];
export const TOOL_TYPES = { flat: 'סכין שטוחה', ball: 'סכין כדורית', drill: 'מקדח' };

/* מהירות סיבוב והזנה לכלי ולחומר */
export function feeds(tool, material, machine = 'mill', maxRpm) {
  const c = cutData(material), M = MACHINES[machine] || MACHINES.mill;
  const top = maxRpm || M.maxRpm || 12000;
  if (tool.type === 'drill') {
    const rpm = Math.min(top, Math.round((c.drillVc * 1000) / (Math.PI * tool.d)));
    const fr = Math.min(0.3, Math.max(0.03, 0.012 * tool.d)) * (c.cut2d === 'metal' ? 1 : 1.6);
    return { rpm, feed: Math.round(rpm * fr), plunge: Math.round(rpm * fr), peck: Math.max(1, +(tool.d * (c.cut2d === 'metal' ? 1 : 2)).toFixed(1)) };
  }
  const rpm = Math.min(top, Math.round((c.vc * 1000) / (Math.PI * tool.d)));
  const fz = c.fz6 * Math.min(2, Math.max(0.35, tool.d / 6));
  const feed = Math.round(rpm * (tool.flutes || 2) * fz);
  const ap = +(Math.min(tool.len || tool.d * 3, tool.d * c.ap)).toFixed(2);
  return { rpm, feed, plunge: Math.round(feed / 3), ap, ae: +(tool.d * 0.4).toFixed(2) };
}

/* ---------- מצולעים ---------- */
const toCL = (pts) => pts.map((p) => ({ X: Math.round(p[0] * SC), Y: Math.round(p[1] * SC) }));
const fromCL = (path) => path.map((p) => [p.X / SC, p.Y / SC]);
function clip(subj, clipP, type, fill = 'nonzero') {
  const C = CL(), c = new C.Clipper(), out = new C.Paths();
  const ft = fill === 'evenodd' ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero;
  if (subj.length) c.AddPaths(subj, C.PolyType.ptSubject, true);
  if (clipP && clipP.length) c.AddPaths(clipP, C.PolyType.ptClip, true);
  c.Execute(type, out, ft, C.PolyFillType.pftNonZero);
  return out;
}
const union = (a, b = [], fill) => clip(a, b, CL().ClipType.ctUnion, fill);
const diff = (a, b) => clip(a, b, CL().ClipType.ctDifference);
const inter = (a, b) => clip(a, b, CL().ClipType.ctIntersection);
function offset(paths, d) {
  if (!paths.length) return [];
  const C = CL(), o = new C.ClipperOffset(2, 0.01 * SC), out = new C.Paths();
  o.AddPaths(paths, C.JoinType.jtRound, C.EndType.etClosedPolygon);
  o.Execute(out, d * SC);
  return out;
}
const clean = (paths, tol = 0.005) => CL().Clipper.CleanPolygons(paths, tol * SC).filter((p) => p.length > 2);
const areaOf = (p) => CL().Clipper.Area(p) / (SC * SC);
const rectPath = (x0, y0, x1, y1) => toCL([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
function inside(paths, x, y) {
  // עם nonzero: מספר החציות עם כיוון
  const C = CL(), pt = { X: Math.round(x * SC), Y: Math.round(y * SC) };
  let w = 0;
  for (const p of paths) { const r = C.Clipper.PointInPolygon(pt, p); if (r === -1) return true; if (r) w += C.Clipper.Orientation(p) ? 1 : -1; }
  return w !== 0;
}

/* ---------- חתך של רשת משולשים במישור Z ---------- */
export function bounds(tris) {
  const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i], y = tris[i + 1], z = tris[i + 2];
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
    if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z;
  }
  return b;
}
function prepare(tris) {
  const n = tris.length / 9, zmin = new Float32Array(n), zmax = new Float32Array(n);
  for (let t = 0; t < n; t++) {
    const a = tris[t * 9 + 2], b = tris[t * 9 + 5], c = tris[t * 9 + 8];
    zmin[t] = Math.min(a, b, c); zmax[t] = Math.max(a, b, c);
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => zmin[i] - zmin[j]);
  return { tris, n, zmin, zmax, order };
}
/* מחזיר את האזור (מסלולי Clipper) של החומר בגובה z */
export function section(P, z) {
  const T = P.tris;
  const zz = z + 1.37e-6; // לא בדיוק על קודקוד
  const segs = [];
  const cut = (ax, ay, az, bx, by, bz) => {
    // סדר קבוע של קצוות הצלע כדי ששני המשולשים שחולקים אותה יקבלו אותה נקודה
    if (ax > bx || (ax === bx && (ay > by || (ay === by && az > bz)))) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; [az, bz] = [bz, az]; }
    const t = (zz - az) / (bz - az);
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  };
  for (const t of P.order) {
    if (P.zmin[t] > zz) break;
    if (P.zmax[t] < zz) continue;
    const o = t * 9;
    const v = [[T[o], T[o + 1], T[o + 2]], [T[o + 3], T[o + 4], T[o + 5]], [T[o + 6], T[o + 7], T[o + 8]]];
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3];
      if ((a[2] - zz) * (b[2] - zz) < 0) pts.push(cut(a[0], a[1], a[2], b[0], b[1], b[2]));
    }
    if (pts.length === 2) segs.push(pts);
  }
  return chain(segs);
}
function chain(segs) {
  const key = (p) => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5);
  const map = new Map();
  segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); if (!map.has(k)) map.set(k, []); map.get(k).push(i); } });
  const used = new Uint8Array(segs.length), loops = [], open = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop = [segs[i][0], segs[i][1]];
    let end = segs[i][1], closed = false;
    for (let guard = 0; guard < segs.length; guard++) {
      const k = key(end), cand = map.get(k) || [];
      let next = -1, side = 0;
      for (const j of cand) if (!used[j]) { next = j; side = key(segs[j][0]) === k ? 1 : 0; break; }
      if (next < 0) break;
      used[next] = 1;
      end = segs[next][side];
      if (key(end) === key(loop[0])) { closed = true; break; }
      loop.push(end);
    }
    (closed ? loops : open).push(loop);
  }
  // שרשראות פתוחות (רשת עם חורים קטנים): מחברים לפי הקצה הקרוב
  while (open.length) {
    const a = open.pop();
    let best = -1, bd = 0.5 * 0.5, rev = false;
    for (let j = 0; j < open.length; j++) {
      const b = open[j], e = a[a.length - 1];
      const d0 = (b[0][0] - e[0]) ** 2 + (b[0][1] - e[1]) ** 2, d1 = (b[b.length - 1][0] - e[0]) ** 2 + (b[b.length - 1][1] - e[1]) ** 2;
      if (d0 < bd) { bd = d0; best = j; rev = false; }
      if (d1 < bd) { bd = d1; best = j; rev = true; }
    }
    if (best >= 0) { const b = open.splice(best, 1)[0]; if (rev) b.reverse(); open.push(a.concat(b)); continue; }
    const e = a[a.length - 1];
    if (a.length > 2 && (a[0][0] - e[0]) ** 2 + (a[0][1] - e[1]) ** 2 < 1) loops.push(a);
  }
  return clean(union(loops.filter((l) => l.length > 2).map(toCL), [], 'evenodd'));
}

/* גבהים של פאות אופקיות שפונות למעלה (רצפות) */
function floorHeights(P, z0, z1) {
  const T = P.tris, hs = new Map();
  for (let t = 0; t < P.n; t++) {
    const o = t * 9;
    const ax = T[o + 3] - T[o], ay = T[o + 4] - T[o + 1], az = T[o + 5] - T[o + 2];
    const bx = T[o + 6] - T[o], by = T[o + 7] - T[o + 1], bz = T[o + 8] - T[o + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz);
    if (l < EPS || nz / l < 0.9995) continue;
    const z = (T[o + 2] + T[o + 5] + T[o + 8]) / 3;
    if (z <= z0 + 0.01 || z >= z1 - 0.01) continue;
    const k = Math.round(z * 100);
    hs.set(k, (hs.get(k) || 0) + l / 2);
  }
  return [...hs.entries()].filter(([, a]) => a > 0.05).map(([k]) => k / 100);
}

/* ---------- מפת גבהים ---------- */
export function heightMap(P, x0, y0, x1, y1, cell, floor = -Infinity) {
  const nx = Math.max(2, Math.ceil((x1 - x0) / cell) + 1), ny = Math.max(2, Math.ceil((y1 - y0) / cell) + 1);
  const H = new Float32Array(nx * ny).fill(floor);
  const T = P.tris;
  for (let t = 0; t < P.n; t++) {
    const o = t * 9;
    const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-12) continue; // משולש אנכי: הפאות העליונות והתחתונות מכסות אותו
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell));
    for (let j = j0; j <= j1; j++) {
      const y = y0 + j * cell;
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * cell;
        const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
        const l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const z = l1 * az + l2 * bz + l3 * cz;
        if (H[j * nx + i] < z) H[j * nx + i] = z;
      }
    }
  }
  return { H, nx, ny, x0, y0, cell };
}
/* גרעין הכלי: הפרש הגובה של קצה הכלי מנקודת מגע במרחק d */
/* pad > 0: גרעין שמרני — כל תא נמדד בנקודה שלו הקרובה ביותר לכלי (לתכנון, כדי שעיגול לרשת לא יגרום פגיעה) */
function kernel(tool, cell, pad = 0) {
  const R = tool.d / 2, n = Math.ceil((R + Math.max(0, pad)) / cell), k = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const d = Math.max(0, Math.hypot(i * cell, j * cell) - pad);
    if (d > R + 1e-9) continue;
    const dz = tool.type === 'ball' ? R - Math.sqrt(Math.max(0, R * R - d * d)) : 0;
    k.push(i, j, dz);
  }
  return k;
}
/* גובה קצה הכלי הנמוך ביותר בנקודה בלי לחדור לחלק (drop cutter) */
function dropZ(map, K, x, y) {
  const { H, nx, ny, x0, y0, cell } = map;
  const ci = Math.round((x - x0) / cell), cj = Math.round((y - y0) / cell);
  let z = -Infinity;
  for (let k = 0; k < K.length; k += 3) {
    const i = ci + K[k], j = cj + K[k + 1];
    if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
    const h = H[j * nx + i] - K[k + 2];
    if (h > z) z = h;
  }
  return z;
}

function simplifyRow(row, tol) {
  const keep = new Uint8Array(row.length); keep[0] = keep[row.length - 1] = 1;
  const stack = [[0, row.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop();
    const a = row[i0], c = row[i1];
    let bi = -1, bd = tol;
    for (let i = i0 + 1; i < i1; i++) {
      const b = row[i], t = (b[0] - a[0]) / ((c[0] - a[0]) || 1), d = Math.abs(a[2] + (c[2] - a[2]) * t - b[2]);
      if (d > bd) { bd = d; bi = i; }
    }
    if (bi > 0) { keep[bi] = 1; stack.push([i0, bi], [bi, i1]); }
  }
  return row.filter((_, i) => keep[i]);
}

/* ---------- זיהוי קדחים אנכיים ---------- */
function circleOf(path) {
  const pts = fromCL(path);
  if (pts.length < 8) return null;
  let cx = 0, cy = 0;
  pts.forEach((p) => { cx += p[0]; cy += p[1]; });
  cx /= pts.length; cy /= pts.length;
  const rs = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy));
  const r = rs.reduce((a, b) => a + b, 0) / rs.length;
  if (r < 0.4 || rs.some((x) => Math.abs(x - r) > Math.max(0.03, r * 0.02))) return null;
  // רדיוס אמיתי של מצולע חסום: לפי השטח
  const A = Math.abs(areaOf(path));
  return { x: cx, y: cy, r: Math.sqrt(A / Math.PI) * 0.5 + r * 0.5 };
}
export function findHoles(levels, zTop) {
  // levels: [{z, keep}] מלמעלה למטה. קדח = חור עגול בצל החלק; הוא מתחיל בגובה שבו הופיע ונמשך כל עוד הוא קיים
  const holes = [];
  levels.forEach(({ z, keep }, idx) => {
    keep.forEach((p) => {
      if (CL().Clipper.Orientation(p)) return; // רק חורים
      const c = circleOf(p);
      if (!c) return;
      const h = holes.find((q) => q.last === idx - 1 && Math.hypot(q.x - c.x, q.y - c.y) < 0.05 && Math.abs(q.r - c.r) < 0.05);
      if (h) { h.bottom = z; h.last = idx; }
      else holes.push({ ...c, d: +(c.r * 2).toFixed(3), top: idx ? levels[idx - 1].z : zTop, bottom: z, last: idx });
    });
  });
  return holes;
}

/* קדחים שמקדחים ממלאים אותם בצל החלק רק בגבהים שבהם הם קיימים */
function holeFill(holes, z) {
  return holes.filter((h) => (h.tool || h.helix) && z < h.top - 1e-6 && z >= h.bottom - 1e-6)
    .map((h) => toCL(Array.from({ length: 48 }, (_, i) => [h.x + (h.r + 0.02) * Math.cos((i / 48) * Math.PI * 2), h.y + (h.r + 0.02) * Math.sin((i / 48) * Math.PI * 2)])));
}

/* ---------- עזרי מסלול ---------- */
function rotateTo(pts, x, y) {
  let bi = 0, bd = Infinity;
  pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; bi = i; } });
  return pts.slice(bi).concat(pts.slice(0, bi));
}
const plen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
function closedPts(path) { const p = fromCL(path); p.push(p[0]); return p; }
/* מסלול סגור עם כניסה בשיפוע: יורד מ-zFrom ל-z לאורך המסלול, מקיף כמה פעמים אם צריך, ומסיים בהקפה מלאה בעומק */
function rampLoop(pts, zFrom, z, angleDeg) {
  const q = pts.slice(0, -1), n = q.length; // בלי הנקודה החוזרת
  if (n < 2 || plen(pts) < EPS) return [];
  const rampLen = (zFrom - z) / Math.tan((angleDeg * Math.PI) / 180);
  const out = [[q[0][0], q[0][1], zFrom]];
  let s = 0, zz = zFrom, i = 0, guard = 0;
  // ירידה לאורך המסלול
  while (zz > z + 1e-6 && guard++ < 200000) {
    const a = q[i], b = q[(i + 1) % n];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
    zz = Math.max(z, zFrom - (s / rampLen) * (zFrom - z));
    i = (i + 1) % n;
    out.push([b[0], b[1], zz]);
  }
  // הקפה מלאה בעומק
  for (let k = 0; k < n; k++) { i = (i + 1) % n; out.push([q[i][0], q[i][1], z]); }
  return out;
}
function segInside(region, a, b, step) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / step));
  for (let i = 0; i <= n; i++) { const t = i / n; if (!inside(region, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; }
  return true;
}
/* גשרים: מרים את המסלול לגובה zTab בקטעים שווי מרחק */
function withTabs(pts3, zTab, n, w) {
  const L = plen(pts3);
  if (n < 1 || L < w * n * 2) return pts3;
  const centers = Array.from({ length: n }, (_, k) => (L * (k + 0.5)) / n);
  const inTab = (s) => centers.some((c) => Math.abs(s - c) < w / 2);
  const out = [];
  let s = 0;
  const push = (x, y, z, s0) => out.push([x, y, inTab(s0) ? Math.max(z, zTab) : z]);
  push(pts3[0][0], pts3[0][1], pts3[0][2], 0);
  for (let i = 1; i < pts3.length; i++) {
    const a = pts3[i - 1], b = pts3[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // נקודות פיצול בגבולות הגשרים
    const cuts = [];
    centers.forEach((c) => [c - w / 2, c + w / 2].forEach((e) => { if (e > s + 1e-6 && e < s + seg - 1e-6) cuts.push(e); }));
    cuts.sort((p, q) => p - q);
    cuts.forEach((e) => {
      const t = (e - s) / seg, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      out.push([x, y, inTab(e - 1e-4) ? Math.max(z, zTab) : z]);
      out.push([x, y, inTab(e + 1e-4) ? Math.max(z, zTab) : z]);
    });
    s += seg;
    push(b[0], b[1], b[2], s - 1e-4);
  }
  return out;
}

/* ---------- כרסום ---------- */
/* opts: { stock:{x0,y0,z0,x1,y1,z1}, material, machine, tools:{rough, finish?, finish3d?}, ap, ae, allow, finishAp, safe,
 *         rampAngle, through, breakthrough, clear:'all'|'profile', tabs:{n,w,h}, drill:{on, tools[]}, maxRpm, feedsOverride } */
export function planMill(tris, opts) {
  const P = prepare(tris), B = bounds(tris), st = opts.stock, warn = [];
  const T = opts.tools.rough, R = T.d / 2;
  const fr = { ...feeds(T, opts.material, opts.machine, opts.maxRpm), ...(opts.override || {}) };
  const ap = opts.ap || fr.ap, ae = Math.min(opts.ae || fr.ae, T.d * 0.9), allow = opts.allow ?? 0.3;
  const safe = st.z1 + (opts.safe ?? 5);
  const through = !!opts.through, zFloor = through ? B.z0 - (opts.breakthrough ?? 0.3) : B.z0;
  const zTop = st.z1;
  if (zTop - zFloor > (T.len || T.d * 3) + 0.01) warn.push(`עומק העיבוד (${(zTop - zFloor).toFixed(1)} מ״מ) גדול מאורך החיתוך של הכלי (${T.len} מ״מ). הכלי יפגע בחומר עם הגוף שלו.`);
  if (B.x0 < st.x0 - 1e-3 || B.y0 < st.y0 - 1e-3 || B.x1 > st.x1 + 1e-3 || B.y1 > st.y1 + 1e-3 || B.z1 > st.z1 + 1e-3) warn.push('החלק יוצא מגבולות חומר הגלם. הגדילו את חומר הגלם.');

  // גבהי עבודה: שלבי עומק, ורצפות אופקיות בדיוק בגובה שלהן
  const levels = [];
  for (let z = zTop - ap; z > zFloor + 1e-6; z -= ap) levels.push(z);
  levels.push(zFloor);
  floorHeights(P, zFloor, zTop).forEach((h) => levels.push(h));
  const L = [...new Set(levels.map((z) => Math.round(z * 1000) / 1000))].sort((a, b) => b - a)
    .filter((z, i, a) => i === 0 || a[i - 1] - z > 0.02);

  // צל החלק מלמעלה בכל גובה: איחוד של כל החתכים שמעליו (דגימה צפופה כדי לא לפספס מדפים)
  const samples = new Set(L.map((z) => z + 0.001));
  const fine = Math.min(ap / 3, 0.5);
  for (let z = Math.min(zTop, B.z1); z > zFloor; z -= fine) samples.add(Math.round(z * 1000) / 1000);
  floorHeights(P, zFloor - 1, zTop + 1).forEach((h) => { samples.add(h + 0.001); samples.add(h - 0.001); });
  const S = [...samples].sort((a, b) => b - a);
  let keep = [];
  const keepAt = new Map();
  let si = 0;
  for (const z of L) {
    while (si < S.length && S[si] >= z) { const sec = section(P, S[si]); if (sec.length) keep = clean(union(keep, sec)); si++; }
    keepAt.set(z, keep);
  }

  // קדחים
  const holes = opts.drill?.on ? findHoles(L.map((z) => ({ z, keep: keepAt.get(z) })), zTop) : [];
  const drillOps = [];
  if (holes.length) {
    const throughHole = (h) => h.bottom <= zFloor + 1e-3;
    holes.forEach((h) => {
      h.through = throughHole(h);
      const drill = (opts.drill.tools || []).filter((t) => t.type === 'drill').find((t) => Math.abs(t.d - h.d) <= 0.06);
      if (drill) h.tool = drill;
      else if (h.d > T.d * 1.15) h.helix = true;
      else { h.skip = true; warn.push(`קדח ${h.d.toFixed(2)} מ״מ ב-X${h.x.toFixed(1)} Y${h.y.toFixed(1)}: אין מקדח מתאים בספריית הכלים והסכין גדולה ממנו. הוסיפו מקדח ${h.d.toFixed(1)} מ״מ.`); }
    });
    // הקדחים שמקדחים לא מכורסמים בחספוס
    for (const z of L) {
      const filled = holeFill(holes, z);
      if (filled.length) keepAt.set(z, clean(union(keepAt.get(z), filled)));
    }
  }

  // חספוס
  const stockR = rectPath(st.x0, st.y0, st.x1, st.y1);
  const stockExp = offset([stockR], R + 0.5);
  const rough = [];
  const missedSet = new Set();
  let prevZ = zTop;
  const profile = opts.clear === 'profile';
  const tabH = opts.tabs?.n ? (opts.tabs.h ?? 2) : 0;
  const isOuter = (p) => CL().Clipper.Orientation(p);
  for (const z of L) {
    const keepZ = keepAt.get(z);
    const K = clean(offset(keepZ, R + allow));
    const outers = K.filter(isOuter), holesK = K.filter((p) => !isOuter(p));
    // איים עליונים: לא בתוך חור של איי אחר
    const top = outers.filter((o) => !holesK.some((hh) => CL().Clipper.PointInPolygon(o[0], hh.slice().reverse()) === 1));
    const items = [];
    // כיסים סגורים: חורי K פחות איים שבתוכם, טבעות מבפנים החוצה
    const pocketReg = holesK.length ? clean(diff(holesK.map((hh) => hh.slice().reverse()), outers.filter((o) => !top.includes(o)))) : [];
    if (pocketReg.length) {
      const comps = pocketReg.filter(isOuter).map((pp) => ({ p: pp, a: Math.abs(areaOf(pp)) })).sort((x, y) => x.a - y.a);
      const compOf = (path) => { const c = comps.findIndex((c) => CL().Clipper.PointInPolygon(path[0], c.p) !== 0); return c < 0 ? 0 : c; };
      for (let i = 0; i < 4000; i++) {
        const r = i === 0 ? pocketReg : clean(offset(pocketReg, -i * ae));
        if (!r.length) break;
        r.forEach((pp) => items.push({ kind: 'pocket', path: pp, ring: i, comp: compOf(pp) }));
      }
    }
    if (profile) {
      top.forEach((pp) => items.push({ kind: 'contour', path: pp, ring: 0, comp: -1 }));
    } else if (top.length) {
      // השטח הפתוח סביב החלק: קווי מתאר מקבילים לחלק מבחוץ פנימה, חתוכים בגבולות החומר (מתחילים ונגמרים באוויר)
      const rings = [];
      for (let j = 0; j < 4000; j++) {
        const ring = j === 0 ? top : clean(offset(top, j * ae));
        if (!diff(stockExp, ring).length) break; // הטבעת כבר מקיפה את כל החומר
        rings.push(ring);
      }
      for (let j = rings.length - 1; j >= 0; j--) rings[j].forEach((pp) => {
        if (!isOuter(pp)) return; // חורים שנוצרו בין איים: מכוסים מהטבעות הצמודות
        let pts = fromCL(pp);
        const out = pts.findIndex((q) => !inside(stockExp, q[0], q[1]));
        if (out < 0) { items.push({ kind: 'ring', path: pp, ring: j, comp: -2 }); return; }
        pts = pts.slice(out).concat(pts.slice(0, out)); pts.push(pts[0]);
        const C = CL(), c = new C.Clipper(), tree = new C.PolyTree();
        c.AddPath(toCL(pts), C.PolyType.ptSubject, false);
        c.AddPaths(stockExp, C.PolyType.ptClip, true);
        c.Execute(C.ClipType.ctIntersection, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
        C.Clipper.OpenPathsFromPolyTree(tree).forEach((op) => { if (op.length > 1) items.push({ kind: 'open', pts: fromCL(op), ring: j, comp: -2 }); });
      });
    } else {
      // מעל החלק (פנים החומר): טבעות מבחוץ פנימה, הראשונה באוויר
      for (let i = 1; i < 4000; i++) {
        const r = clean(offset(stockExp, -i * ae));
        if (!r.length) break;
        r.forEach((pp) => items.push({ kind: 'ring', path: pp, ring: i, comp: -3 }));
      }
    }
    // אזורים פנימיים צרים מהכלי
    keepZ.forEach((pp) => { if (!isOuter(pp) && Math.abs(areaOf(pp)) > 0.5 && !offset([pp.slice().reverse()], -(R + allow)).length) missedSet.add(Math.round(pp[0].X / 500) + ',' + Math.round(pp[0].Y / 500)); });
    const allowed = profile ? pocketReg : clean(diff(stockExp, K));
    const obst = clean(offset(keepZ, R + allow + 0.3));
    rough.push({ z, zFrom: prevZ, items, allowed, obst });
    prevZ = z;
  }
  const missed = missedSet.size;
  if (missed) warn.push(`יש ${missed} אזורים פנימיים צרים מהכלי (קדחים או חריצים קטנים): הכלי לא נכנס אליהם. בחרו כלי קטן יותר או סמנו קידוח.`);

  const moves = [];
  const mv = (t, x, y, z, f) => moves.push({ t, x, y, z, f });
  let cur = [st.x0, st.y0, safe];
  const feedPts = (pts, f) => pts.forEach((p) => { mv(1, p[0], p[1], p[2], f); cur = p; });
  const ramp = opts.rampAngle ?? 3;
  const segClear = (obst, a, b) => { const Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(Ls / 0.5)); for (let i = 0; i <= n; i++) { const t = i / n; if (inside(obst, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; } return true; };
  // מעבר לנקודה: בגובה נסיגה נמוך (מעל השכבה הקודמת) כשהדרך פנויה, אחרת דרך הגובה הבטוח
  const travel = (x, y, zr, obst) => {
    if (cur[2] >= safe - 1e-6) { mv(0, x, y, safe); mv(0, x, y, zr); }
    else if (segClear(obst, cur, [x, y])) { if (cur[2] < zr) mv(0, cur[0], cur[1], zr); mv(0, x, y, Math.max(zr, cur[2] > zr ? zr : zr)); }
    else { mv(0, cur[0], cur[1], safe); mv(0, x, y, safe); mv(0, x, y, zr); }
    cur = [x, y, zr];
  };
  const climb = !opts.conventional;
  rough.forEach(({ z, zFrom, items, allowed, obst }) => {
    const zr = Math.min(zFrom + 1, safe);
    // סדר: כיסים (מבפנים החוצה, כיס אחרי כיס), השטח הפתוח (מבחוץ פנימה), קווי מתאר
    // כיסים: מבפנים החוצה; השטח הפתוח סביב החלק: הטבעת הרחוקה קודם; פני החומר: מהשפה פנימה
    const order = items.slice().sort((a, b) => (a.comp - b.comp) || (a.comp === -3 ? a.ring - b.ring : b.ring - a.ring));
    let atDepth = false;
    while (order.length) {
      const { comp, ring: ringIdx } = order[0];
      let bi = 0, bd = Infinity;
      order.forEach((l, i) => {
        if (l.ring !== ringIdx || l.comp !== comp) return;
        const p = l.pts || fromCL(l.path); let d = Infinity;
        for (const q of (l.kind === 'open' ? [p[0], p[p.length - 1]] : p)) { const e = (q[0] - cur[0]) ** 2 + (q[1] - cur[1]) ** 2; if (e < d) d = e; }
        if (d < bd) { bd = d; bi = i; }
      });
      const it = order.splice(bi, 1)[0];
      if (it.kind === 'open') {
        let pts = it.pts;
        // כיוון: טיפוס = סביב האי עם כיוון השעון (ההפך מכיוון המסלול של Clipper)
        if (climb) pts = pts.slice().reverse();
        travel(pts[0][0], pts[0][1], zr, obst);
        mv(1, pts[0][0], pts[0][1], z, fr.plunge);
        feedPts(pts.map((q) => [q[0], q[1], z]), fr.feed);
        atDepth = true;
        continue;
      }
      let pts = closedPts(it.path);
      pts = rotateTo(pts.slice(0, -1), cur[0], cur[1]); pts.push(pts[0]);
      // כרסום טיפוס: החומר מימין לכיוון התנועה. אזורים פתוחים/כיסים: Clipper מקיף אותם נגד כיוון השעון; איים: הפוך
      const islandSide = it.kind === 'contour';
      if (islandSide === climb) pts.reverse();
      const start = pts[0];
      const near = Math.hypot(start[0] - cur[0], start[1] - cur[1]);
      const linked = atDepth && Math.abs(cur[2] - z) < 1e-6 && near < ae * 1.6 + 0.01 && allowed.length && segInside(allowed, cur, start, Math.max(0.2, ae / 4));
      let path3;
      if (linked) { mv(1, start[0], start[1], z, fr.feed); cur = [start[0], start[1], z]; path3 = pts.map((q) => [q[0], q[1], z]).slice(1); }
      else {
        travel(start[0], start[1], zr, obst);
        const air = !inside(stockExp.length ? [stockR] : [], start[0], start[1]) || (it.kind === 'ring' && it.comp === -3 && it.ring === 1);
        if (air) { mv(1, start[0], start[1], z, fr.plunge); path3 = pts.map((q) => [q[0], q[1], z]); }
        else path3 = rampLoop(pts, zr, z, ramp);
      }
      if (it.kind === 'contour' && tabH && z < zFloor + tabH - 1e-6) path3 = withTabs(path3, zFloor + tabH, opts.tabs.n, (opts.tabs.w || 6) + T.d);
      feedPts(path3, fr.feed);
      atDepth = true;
    }
  });
  mv(0, cur[0], cur[1], safe); cur[2] = safe;
  const rapidTo = (x, y, z) => { if (cur[2] < safe - 1e-6) mv(0, cur[0], cur[1], safe); mv(0, x, y, safe); if (z !== undefined) mv(0, x, y, z); cur = [x, y, z ?? safe]; };
  const ops = [{ name: 'חספוס', key: 'rough', tool: T, rpm: fr.rpm, feed: fr.feed, plunge: fr.plunge, moves: moves.splice(0) }];

  // גימור קירות בשכבות
  const FT = opts.tools.finish;
  if (FT && FT.type !== 'drill' && allow > 0) {
    const ff = feeds(FT, opts.material, opts.machine, opts.maxRpm), fR = FT.d / 2, fap = opts.finishAp || Math.max(0.2, Math.min(ff.ap, ap) / 2);
    const fl = [];
    for (let z = zTop - fap; z > zFloor + 1e-6; z -= fap) fl.push(z);
    fl.push(zFloor);
    floorHeights(P, zFloor, zTop).forEach((h) => fl.push(h));
    const FL = [...new Set(fl.map((z) => Math.round(z * 1000) / 1000))].sort((a, b) => b - a);
    let k2 = [];
    let sj = 0, zPrevF = zTop;
    cur = [cur[0], cur[1], safe];
    FL.forEach((z) => {
      while (sj < S.length && S[sj] >= z) { const sec = section(P, S[sj]); if (sec.length) k2 = clean(union(k2, sec)); sj++; }
      let kz = k2;
      const filled = holeFill(holes, z);
      if (filled.length) kz = clean(union(k2, filled));
      const C = clean(offset(kz, fR));
      C.forEach((p) => {
        let pts = fromCL(p);
        if (!profile && pts.every((q) => q[0] < st.x0 || q[0] > st.x1 || q[1] < st.y0 || q[1] > st.y1)) return;
        pts = rotateTo(pts, cur[0], cur[1]); pts.push(pts[0]);
        if (!opts.conventional) pts.reverse();
        // התוספת שהשאיר החספוס עוד עומדת מתחת לגובה הגימור הקודם: יורדים אליו מהר, משם בהזנה
        rapidTo(pts[0][0], pts[0][1], Math.min(safe, zPrevF + 0.5));
        mv(1, pts[0][0], pts[0][1], z, ff.plunge);
        let p3 = pts.map((q) => [q[0], q[1], z]);
        if (profile && CL().Clipper.Orientation(p) && tabH && z < zFloor + tabH - 1e-6) p3 = withTabs(p3, zFloor + tabH, opts.tabs.n, (opts.tabs.w || 6) + FT.d);
        feedPts(p3, ff.feed);
        mv(0, cur[0], cur[1], safe); cur[2] = safe;
      });
      zPrevF = z;
    });
    if (moves.length) ops.push({ name: 'גימור קירות', key: 'finish', tool: FT, rpm: ff.rpm, feed: ff.feed, plunge: ff.plunge, moves: moves.splice(0) });
  }

  // גימור תלת-ממדי בסכין כדורית (מקבילי בכיוון X)
  const BT = opts.tools.finish3d;
  if (BT && BT.type !== 'drill') {
    const bf = feeds(BT, opts.material, opts.machine, opts.maxRpm), bR = BT.d / 2;
    const step = opts.step3d || +(BT.d * 0.1).toFixed(3);
    const cell = Math.max(0.1, Math.min(step / 2, (B.x1 - B.x0 + B.y1 - B.y0) / 800));
    const mx0 = B.x0 - bR, my0 = B.y0 - bR, mx1 = B.x1 + bR, my1 = B.y1 + bR;
    const map = heightMap(P, mx0 - bR, my0 - bR, mx1 + bR, my1 + bR, cell, zFloor);
    const K = kernel(BT, cell, cell * 0.75);
    let dir = 1;
    for (let y = my0; y <= my1 + 1e-9; y += step) {
      const row = [];
      for (let x = mx0; x <= mx1 + 1e-9; x += cell) row.push([x, y, Math.max(zFloor, dropZ(map, K, x, y))]);
      if (dir < 0) row.reverse();
      dir = -dir;
      // מצמצמים נקודות (דאגלס-פויקר בגובה): כל נקודה שהוסרה נשארת במרחק 0.002 מ״מ מהקטע שמחליף אותה
      const simp = simplifyRow(row, 0.002);
      if (cur[2] >= safe - 1e-6 || Math.hypot(simp[0][0] - cur[0], simp[0][1] - cur[1]) > step * 1.5) { rapidTo(simp[0][0], simp[0][1], simp[0][2] + 1); mv(1, simp[0][0], simp[0][1], simp[0][2], bf.plunge); }
      else mv(1, simp[0][0], simp[0][1], Math.max(simp[0][2], cur[2]), bf.feed);
      feedPts(simp, bf.feed);
    }
    mv(0, cur[0], cur[1], safe); cur[2] = safe;
    ops.push({ name: 'גימור תלת-ממדי', key: 'finish3d', tool: BT, rpm: bf.rpm, feed: bf.feed, plunge: bf.plunge, moves: moves.splice(0) });
  }

  // קידוח וכרסום סלילי
  const byTool = new Map();
  holes.filter((h) => h.tool).forEach((h) => { const k = h.tool.id; if (!byTool.has(k)) byTool.set(k, []); byTool.get(k).push(h); });
  for (const list of byTool.values()) {
    const tool = list[0].tool, df = feeds(tool, opts.material, opts.machine, opts.maxRpm);
    cur = [cur[0], cur[1], safe];
    // שכן קרוב
    const rest = list.slice(), seq = [];
    while (rest.length) { let bi = 0, bd = Infinity; rest.forEach((h, i) => { const d = (h.x - cur[0]) ** 2 + (h.y - cur[1]) ** 2; if (d < bd) { bd = d; bi = i; } }); const h = rest.splice(bi, 1)[0]; seq.push(h); cur = [h.x, h.y, safe]; }
    seq.forEach((h) => {
      const tip = h.through ? 0.3 * tool.d + 0.5 : 0;
      moves.push({ t: 'drill', x: h.x, y: h.y, r: h.top + 2, z: h.bottom - tip, top: h.top, peck: df.peck, f: df.feed });
      if (h.top - (h.bottom - tip) > (tool.len || tool.d * 6)) warn.push(`קדח ${h.d} מ״מ עמוק מאורך המקדח.`);
    });
    drillOps.push({ name: `קידוח ${tool.d} מ״מ`, key: 'drill', tool, rpm: df.rpm, feed: df.feed, plunge: df.feed, moves: moves.splice(0) });
  }
  const hel = holes.filter((h) => h.helix);
  if (hel.length) {
    cur = [cur[0], cur[1], safe];
    hel.forEach((h) => {
      const rr = h.r - R - (allow > 0 && FT ? 0 : 0);
      const pitch = Math.min(ap, T.d * 0.3);
      const zEnd = h.through ? zFloor : h.bottom;
      rapidTo(h.x + rr, h.y, h.top + 1);
      let z = h.top + 0.5;
      mv(1, h.x + rr, h.y, z, fr.plunge);
      while (z > zEnd + 1e-6) { z = Math.max(zEnd, z - pitch); moves.push({ t: 3, x: h.x + rr, y: h.y, z, i: -rr, j: 0, f: fr.feed }); }
      moves.push({ t: 3, x: h.x + rr, y: h.y, z: zEnd, i: -rr, j: 0, f: fr.feed });
      mv(1, h.x, h.y, zEnd, fr.feed);
      mv(0, h.x, h.y, safe);
      cur = [h.x, h.y, safe];
    });
    drillOps.push({ name: 'כרסום סלילי של קדחים', key: 'helix', tool: T, rpm: fr.rpm, feed: fr.feed, plunge: fr.plunge, moves: moves.splice(0) });
  }
  // קידוח לפני גימור תלת-ממדי? הסדר: חספוס, קדחים, גימור — קדחים אחרי החספוס
  const outOps = [ops[0], ...drillOps, ...ops.slice(1)];
  return finish({ ops: outOps, warn, holes, stock: st, bounds: B, safe, machine: opts.machine || 'mill', levels: L.length, clear: profile ? 'profile' : 'all', through });
}

/* ערכי התחלה לחיתוך דו-ממדי לפי עובי (מ״מ): הזנה מ״מ/דקה. לכייל לפי המכונה והמקור */
const CUT2D = {
  laser: { metal: [[1, 8000], [2, 5000], [3, 3500], [5, 2000], [8, 1200], [10, 900], [15, 500]], plastic: [[3, 900], [5, 550], [8, 300], [10, 220]], wood: [[3, 1500], [6, 700], [9, 400], [12, 250]], kerf: { metal: 0.15, plastic: 0.2, wood: 0.2 }, pierce: 0.3, power: 1000 },
  plasma: { metal: [[1, 6000], [3, 3800], [6, 2000], [10, 1100], [12, 800], [16, 500], [20, 350]], kerf: { metal: 1.5 }, pierce: 0.5, power: 0 },
  waterjet: { metal: [[3, 600], [6, 300], [10, 180], [20, 80], [40, 35]], plastic: [[3, 2400], [6, 1200], [10, 700], [20, 300]], wood: [[6, 2500], [12, 1200], [20, 600]], kerf: { metal: 1.0, plastic: 1.0, wood: 1.0 }, pierce: 2, power: 0 }
};
export function cutDefaults(machine, material, t) {
  const D = CUT2D[machine] || CUT2D.laser, cls = cutData(material).cut2d || 'metal';
  const warn = [];
  let table = D[cls];
  if (!table) { table = D.metal; warn.push(machine === 'plasma' ? 'פלזמה חותכת רק מתכות שמוליכות חשמל.' : 'אין ערכי התחלה לחומר הזה במכונה הזו.'); }
  let feed;
  if (t <= table[0][0]) feed = table[0][1];
  else if (t >= table[table.length - 1][0]) { feed = table[table.length - 1][1] * table[table.length - 1][0] / t; if (t > table[table.length - 1][0] * 1.2) warn.push(`עובי ${t} מ״מ גבוה ממה שמקור רגיל חותך. בדקו את יכולת המכונה.`); }
  else for (let i = 1; i < table.length; i++) if (t <= table[i][0]) { const [t0, f0] = table[i - 1], [t1, f1] = table[i]; feed = f0 + (f1 - f0) * (t - t0) / (t1 - t0); break; }
  return { feed: Math.round(feed), kerf: (D.kerf[cls] ?? D.kerf.metal), pierce: +(D.pierce * (t >= 6 ? 1.6 : 1)).toFixed(1), power: D.power, warn };
}

/* ---------- חיתוך דו-ממדי (לייזר / פלזמה / סילון מים) ---------- */
/* opts: { z (גובה החתך), kerf, lead, pierce (שניות), feed, power, machine } */
export function plan2D(tris, opts) {
  const P = prepare(tris), B = bounds(tris), warn = [];
  const z = opts.z ?? (B.z0 + B.z1) / 2;
  const sec = section(P, z);
  if (!sec.length) return finish({ ops: [], warn: ['אין חתך בגובה שנבחר.'], stock: null, bounds: B, safe: 0, machine: opts.machine });
  const k = (opts.kerf ?? 0.2) / 2;
  const C = CL();
  const co = new C.ClipperOffset(2, 0.01 * SC), tree = new C.PolyTree();
  co.AddPaths(sec, C.JoinType.jtRound, C.EndType.etClosedPolygon);
  co.Execute(tree, k * SC);
  const lostHoles = sec.filter((p) => !C.Clipper.Orientation(p)).length - countHoles(tree);
  if (lostHoles > 0) warn.push(`${lostHoles} חורים קטנים מרוחב החיתוך ולא ייחתכו.`);
  const moves = [], lead = opts.lead ?? 2;
  let cur = [B.x0, B.y0];
  const outers = tree.Childs();
  const cutLoop = (path) => {
    let pts = fromCL(path);
    // כיוון: החומר הטוב מימין לכיוון התנועה
    if (C.Clipper.Orientation(path)) pts.reverse(); else pts.reverse();
    pts = rotateTo(pts, cur[0], cur[1]);
    pts.push(pts[0]);
    const a = pts[0], b = pts[1];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    // נורמל לצד הפסולת (שמאל לכיוון התנועה)
    const L = Math.min(lead, plen(pts) / 8);
    const li = [a[0] - (dy / l) * L, a[1] + (dx / l) * L];
    moves.push({ t: 0, x: li[0], y: li[1], z: 0 });
    moves.push({ t: 'on' });
    moves.push({ t: 1, x: a[0], y: a[1], z: 0, f: opts.feed });
    pts.slice(1).forEach((p) => moves.push({ t: 1, x: p[0], y: p[1], z: 0, f: opts.feed }));
    moves.push({ t: 'off' });
    cur = a;
  };
  const order = outers.slice();
  while (order.length) {
    let bi = 0, bd = Infinity;
    order.forEach((n, i) => { const p = fromCL(n.Contour()); const d = Math.min(...p.map((q) => (q[0] - cur[0]) ** 2 + (q[1] - cur[1]) ** 2)); if (d < bd) { bd = d; bi = i; } });
    const node = order.splice(bi, 1)[0];
    // חורים קודם (וחלקים בתוך חורים)
    const kids = node.Childs().slice();
    while (kids.length) {
      let ki = 0, kd = Infinity;
      kids.forEach((n, i) => { const p = fromCL(n.Contour()); const d = Math.min(...p.map((q) => (q[0] - cur[0]) ** 2 + (q[1] - cur[1]) ** 2)); if (d < kd) { kd = d; ki = i; } });
      const hole = kids.splice(ki, 1)[0];
      hole.Childs().forEach((c) => order.push(c));
      cutLoop(hole.Contour());
    }
    cutLoop(node.Contour());
  }
  const stock = { x0: B.x0, y0: B.y0, z0: z, x1: B.x1, y1: B.y1, z1: z };
  return finish({ ops: [{ name: 'חיתוך', key: 'cut', tool: { d: opts.kerf ?? 0.2, type: 'kerf', name: 'רוחב חיתוך' }, feed: opts.feed, power: opts.power, pierce: opts.pierce ?? 0.5, moves }], warn, stock, bounds: B, safe: 0, machine: opts.machine, z });
}
function countHoles(tree) { let n = 0; const walk = (node) => node.Childs().forEach((c) => { if (c.IsHole()) n++; walk(c); }); walk(tree); return n; }

/* ---------- מחרטה ---------- */
/* החלק בצירי מכונה אחרי סיבוב: הציר של המחרטה = ציר Z של tris (axis). opts: { stockD, doc, allow, side, feedRough, feedFinish, rpm } */
export function planLathe(tris, opts) {
  const B = bounds(tris), warn = [];
  const len = B.z1 - B.z0, bin = Math.max(0.05, Math.min(0.25, len / 2000)), nb = Math.ceil(len / bin) + 1;
  const r = new Float32Array(nb), sect = Array.from({ length: nb }, () => new Float32Array(8));
  const add = (x, y, z) => {
    const i = Math.round((z - B.z0) / bin); if (i < 0 || i >= nb) return;
    const rr = Math.hypot(x, y);
    if (rr > r[i]) r[i] = rr;
    const s = ((Math.atan2(y, x) + Math.PI) / (2 * Math.PI) * 8) | 0;
    if (rr > sect[i][s & 7]) sect[i][s & 7] = rr;
  };
  for (let t = 0; t < tris.length; t += 9) {
    for (let e = 0; e < 3; e++) {
      const a = t + e * 3, b = t + ((e + 1) % 3) * 3;
      const L = Math.hypot(tris[b] - tris[a], tris[b + 1] - tris[a + 1], tris[b + 2] - tris[a + 2]);
      const n = Math.max(1, Math.ceil(L / (bin * 0.5)));
      for (let s = 0; s <= n; s++) { const u = s / n; add(tris[a] + (tris[b] - tris[a]) * u, tris[a + 1] + (tris[b + 1] - tris[a + 1]) * u, tris[a + 2] + (tris[b + 2] - tris[a + 2]) * u); }
    }
  }
  for (let i = 1; i < nb; i++) if (r[i] === 0) r[i] = r[i - 1];
  let asym = 0;
  for (let i = 0; i < nb; i++) { const s = sect[i], mx = Math.max(...s), mn = Math.min(...s); if (mx > 0 && (mx - mn) / mx > 0.03) asym++; }
  if (asym > nb * 0.05) warn.push('החלק לא סימטרי סביב ציר החריטה (משושה, חריץ או קדח מהצד). במחרטה מתקבל רק המעטפת העגולה החיצונית.');
  // צד: מהקדמי (z1) אל עבר הפוטר. "צד שני" = הופכים.
  const front = opts.side === 'back' ? B.z0 : B.z1, dir = opts.side === 'back' ? 1 : -1;
  const prof = (zc) => { const i = Math.round((zc - B.z0) / bin); return r[Math.max(0, Math.min(nb - 1, i))]; };
  // מעטפת שאפשר להגיע אליה מהקדמי: מקסימום רץ
  const N = nb, zs = [], env = [];
  let run = 0;
  for (let k = 0; k < N; k++) {
    const zc = front + dir * k * bin;
    run = Math.max(run, prof(zc));
    zs.push(zc); env.push(run);
  }
  let hidden = 0;
  for (let k = 0; k < N; k++) if (env[k] - prof(zs[k]) > 0.05) hidden++;
  if (hidden > 2) warn.push('יש קטרים קטנים מאחורי כתף גדולה יותר. מהצד הזה הכלי לא מגיע אליהם: הפכו את החלק ועבדו "צד שני".');
  const Rs = (opts.stockD || (Math.max(...r) * 2 + 2)) / 2, doc = opts.doc || 1.5, ax = opts.allowX ?? 0.2, az = opts.allowZ ?? 0.1;
  if (Rs < Math.max(...r)) warn.push('קוטר חומר הגלם קטן מהחלק.');
  warn.push('בסוף העיבוד החלק עדיין מחובר לחומר הגלם: מנתקים אותו בסכין ניתוק או במסור.');
  const zLen = Math.min(len, opts.length || len);
  // Z של המכונה: 0 בפנים הקדמיות, שלילי לכיוון הפוטר. X = קוטר.
  const moves = [], safeX = Rs * 2 + 4, safeZ = 2;
  const fR = opts.feedRough || 0.2, fF = opts.feedFinish || 0.1;
  // חזית
  const face = opts.face ?? 0.5;
  moves.push({ t: 0, x: safeX, z: safeZ });
  for (let fz = face; fz > 1e-6; fz -= doc) {
    const zz = Math.max(0, fz - doc);
    moves.push({ t: 0, x: safeX, z: zz }); moves.push({ t: 1, x: -0.4, z: zz, f: fR }); moves.push({ t: 0, x: -0.4, z: zz + 1 }); moves.push({ t: 0, x: safeX, z: zz + 1 });
  }
  moves.push({ t: 0, x: safeX, z: safeZ });
  // חספוס: מעברים מהקוטר החיצוני פנימה
  const kMax = Math.round(zLen / bin);
  for (let R = Rs - doc; R > Math.min(...env.slice(0, kMax + 1)) + ax - 1e-6; R -= doc) {
    // קטע ההתחלה מהקדמי: כל עוד המעטפת + תוספת < R
    let k = 0;
    while (k <= kMax && env[k] + ax < R - 1e-6) k++;
    if (k === 0) continue;
    const zEnd = Math.min(-(k * bin) + az, 0);
    moves.push({ t: 0, x: 2 * (R + doc) + 1, z: safeZ });
    moves.push({ t: 1, x: 2 * R, z: safeZ, f: fR });
    moves.push({ t: 1, x: 2 * R, z: zEnd, f: fR });
    moves.push({ t: 1, x: 2 * (R + 0.5), z: zEnd + 0.5, f: fR });
    moves.push({ t: 0, x: 2 * (R + 0.5), z: safeZ });
  }
  moves.push({ t: 0, x: safeX, z: safeZ });
  const rough = moves.splice(0);
  // גימור לאורך המעטפת
  const pts = [];
  for (let k = 0; k <= kMax; k++) pts.push([2 * env[k], -k * bin]);
  const simp = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const a = simp[simp.length - 1], b = pts[i], c = pts[i + 1]; const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(cross) > 1e-4) simp.push(b); }
  simp.push(pts[pts.length - 1]);
  moves.push({ t: 0, x: Math.max(0, simp[0][0] - 2), z: safeZ });
  moves.push({ t: 1, x: Math.max(0, simp[0][0] - 2), z: 0, f: fF });
  simp.forEach((p) => moves.push({ t: 1, x: p[0], z: p[1], f: fF }));
  moves.push({ t: 1, x: simp[simp.length - 1][0] + 1, z: simp[simp.length - 1][1] + 0.5, f: fF });
  moves.push({ t: 0, x: safeX, z: safeZ });
  const c = cutData(opts.material);
  const rpm = Math.min(opts.maxRpm || MACHINES.lathe.maxRpm, Math.round((c.turnVc * 1000) / (Math.PI * Rs * 2)));
  return finishLathe({ ops: [{ name: 'חספוס חריטה', key: 'rough', tool: { name: 'סכין חריטה חיצונית (CNMG / DNMG)', type: 'turn', d: 0.8 }, rpm, feed: fR, moves: rough }, { name: 'גימור חריטה', key: 'finish', tool: { name: 'סכין גימור (VNMG / DCMT)', type: 'turn', d: 0.4 }, rpm: Math.min(opts.maxRpm || 3000, Math.round(rpm * 1.3)), feed: fF, moves: moves.splice(0) }], warn, stockD: Rs * 2, length: zLen, profile: env.slice(0, kMax + 1).map((v, k) => [v, -k * bin]), machine: 'lathe' });
}

/* ---------- סיכום: זמן ואורך ---------- */
function finish(res) {
  const M = MACHINES[res.machine] || MACHINES.mill;
  let feedLen = 0, rapidLen = 0, time = 0;
  res.ops.forEach((op) => {
    let p = null, t = 0, fl = 0, rl = 0;
    op.moves.forEach((m) => {
      if (m.t === 'drill') { const d = (m.r - m.z); fl += d * 2; t += (d / m.f) * 2 + 0.05; p = [m.x, m.y, m.r]; return; }
      if (m.t === 'on') { t += (op.pierce || 0) / 60; return; }
      if (m.t === 'off') return;
      if (p) {
        let d = Math.hypot(m.x - p[0], m.y - p[1], m.z - p[2]);
        if (m.t === 2 || m.t === 3) { const rr = Math.hypot(m.i, m.j); d = Math.hypot(2 * Math.PI * rr, m.z - p[2]); }
        if (m.t === 0) { rl += d; t += d / M.rapid; } else { fl += d; t += d / (m.f || op.feed || 100); }
      }
      p = [m.x, m.y, m.z];
    });
    op.time = t; op.feedLen = fl; op.rapidLen = rl;
    feedLen += fl; rapidLen += rl; time += t;
  });
  time += Math.max(0, res.ops.length - 1) * 0.5; // החלפת כלי
  return { ...res, feedLen, rapidLen, time };
}
function finishLathe(res) {
  let time = 0, feedLen = 0;
  res.ops.forEach((op) => {
    let p = null, t = 0, fl = 0;
    op.moves.forEach((m) => {
      if (p) { const d = Math.hypot((m.x - p[0]) / 2, m.z - p[1]); if (m.t === 0) t += d / MACHINES.lathe.rapid; else { fl += d; t += d / ((m.f || op.feed) * op.rpm); } }
      p = [m.x, m.z];
    });
    op.time = t; op.feedLen = fl; time += t; feedLen += fl;
  });
  return { ...res, time: time + 0.5, feedLen, rapidLen: 0 };
}

/* ---------- G-code ---------- */
const ascii = (s) => String(s || '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[()]/g, '').trim();
export function gcode(res, cfg) {
  const post = POSTS[cfg.post] || POSTS.grbl;
  const nf = (v) => { const s = (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
  const L = [];
  const cmt = (t) => { const a = ascii(t); if (!a) return; L.push(post.comment === 'semi' ? '; ' + a : '(' + a + ')'); };
  const o = cfg.origin || { x: 0, y: 0, z: 0 };
  const X = (v) => nf(v - o.x), Y = (v) => nf(v - o.y), Z = (v) => nf(v - o.z);
  if (res.machine === 'lathe') return latheCode(res, cfg, post, nf, L, cmt);
  if (post.percent) L.push('%');
  if (post.onum) L.push('O' + String(cfg.program || 1000).padStart(4, '0') + ' (' + (ascii(cfg.name) || 'HARAT').slice(0, 16).toUpperCase() + ')');
  cmt(`Harat CAD - ${ascii(cfg.name) || 'part'} - ${new Date().toISOString().slice(0, 10)}`);
  cmt(`Machine: ${ascii(MACHINES[res.machine]?.label.replace(/[^\x20-\x7e]/g, '')) || res.machine} / post ${cfg.post}`);
  cmt('Units mm. Work zero: ' + (cfg.originText || 'see setup sheet'));
  if (res.stock) cmt(`Stock X${nf(res.stock.x1 - res.stock.x0)} Y${nf(res.stock.y1 - res.stock.y0)} Z${nf(res.stock.z1 - res.stock.z0)}`);
  cmt('VERIFY THIS PROGRAM IN SIMULATION AND WITH A DRY RUN BEFORE CUTTING');
  const isCut = MACHINES[res.machine]?.kind === 'cut2d';
  if (post.siemens) L.push('G17 G71 G90 G94 G40');
  else L.push(isCut || !post.cycles ? 'G21 G90 G17 G94 G40' : 'G21 G90 G17 G94 G40 G49 G80');
  L.push('G54');
  let lastG = null, lastF = null;
  const emitMove = (m, op) => {
    const g = m.t === 0 ? 'G0' : m.t === 1 ? 'G1' : m.t === 2 ? 'G2' : 'G3';
    const parts = [];
    if (g !== lastG || m.t >= 2) parts.push(g);
    parts.push('X' + X(m.x), 'Y' + Y(m.y));
    if (!isCut) parts.push('Z' + Z(m.z));
    if (m.t >= 2) parts.push('I' + nf(m.i), 'J' + nf(m.j));
    const f = m.t === 0 ? null : Math.round(m.f || op.feed);
    if (f && f !== lastF) { parts.push('F' + f); lastF = f; }
    lastG = g;
    L.push(parts.join(' '));
  };
  // מסירים תנועות כפולות
  res.ops.forEach((op, oi) => {
    const toolNo = op.tool.id || oi + 1;
    cmt(`Op ${oi + 1}: ${op.key} - ${ascii(toolDesc(op.tool))} - ${op.rpm ? 'S' + op.rpm + ' ' : ''}F${Math.round(op.feed)}`);
    if (isCut) {
      lastG = null; lastF = null;
      op.moves.forEach((m) => {
        if (m.t === 'on') { L.push(post.laserMode ? 'M4 S' + Math.round(op.power ?? 1000) : 'M3' + (op.power ? ' S' + Math.round(op.power) : '')); if (!post.laserMode && op.pierce) L.push((post.siemens ? 'G4 F' : 'G4 P') + nf(op.pierce)); lastG = null; return; }
        if (m.t === 'off') { L.push('M5'); lastG = null; return; }
        emitMove(m, op);
      });
      return;
    }
    // החלפת כלי
    if (post.atc) {
      if (post.siemens) { L.push(`T${toolNo} D1`); L.push('M6'); }
      else L.push(`T${toolNo} M6`);
    } else if (oi === 0) {
      cmt(`Insert T${toolNo} ${ascii(toolDesc(op.tool))} and set the work zero before starting`);
    } else {
      L.push('M5');
      L.push('G0 Z' + Z(res.safe + 20));
      cmt(`TOOL CHANGE: insert T${toolNo} ${ascii(toolDesc(op.tool))}, set Z zero again, then resume`);
      L.push('M0');
    }
    L.push(`S${op.rpm} M3`);
    if (post.atc && !post.siemens) L.push(`G0 G43 H${toolNo} Z${Z(res.safe)}`);
    else L.push('G0 Z' + Z(res.safe));
    if (cfg.coolant) L.push('M8');
    lastG = null; lastF = null;
    let prev = null;
    op.moves.forEach((m) => {
      if (m.t === 'drill') {
        if (post.cycles) {
          if (lastG !== 'G83') { L.push(`G83 X${X(m.x)} Y${Y(m.y)} Z${Z(m.z)} R${Z(m.r)} Q${nf(m.peck)} F${Math.round(m.f)}`); lastG = 'G83'; }
          else L.push(`X${X(m.x)} Y${Y(m.y)}`);
        } else {
          // פריסת מחזור קידוח לתנועות
          if (lastG === 'G83') lastG = null;
          L.push(`G0 X${X(m.x)} Y${Y(m.y)}`); L.push(`G0 Z${Z(m.r)}`);
          let zz = m.top;
          while (zz > m.z + 1e-6) {
            zz = Math.max(m.z, zz - m.peck);
            L.push(`G1 Z${Z(zz)} F${Math.round(m.f)}`);
            L.push(`G0 Z${Z(m.r)}`);
            if (zz > m.z + 1e-6) L.push(`G0 Z${Z(zz + 0.5)}`);
          }
          lastG = 'G0'; lastF = null;
        }
        prev = null;
        return;
      }
      if (lastG === 'G83') { L.push('G80'); lastG = null; }
      if (prev && m.t <= 1 && prev.t === m.t && Math.abs(prev.x - m.x) < 5e-4 && Math.abs(prev.y - m.y) < 5e-4 && Math.abs(prev.z - m.z) < 5e-4) return;
      emitMove(m, op);
      prev = m;
    });
    if (lastG === 'G83') { L.push('G80'); lastG = null; }
    if (cfg.coolant) L.push('M9');
  });
  L.push('M5');
  if (!isCut) L.push(post.atc && !post.siemens ? 'G91 G28 Z0' : 'G0 Z' + Z(res.safe + 20));
  if (post.atc && !post.siemens) L.push('G90');
  L.push(post.siemens ? 'M30' : post.percent || post.onum ? 'M30' : 'M2');
  if (post.percent) L.push('%');
  return L.join('\n') + '\n';
}
function latheCode(res, cfg, post, nf, L, cmt) {
  const lin = cfg.post === 'linuxcnc-lathe';
  if (post.percent) L.push('%');
  if (post.onum) L.push('O' + String(cfg.program || 2000).padStart(4, '0'));
  cmt(`Harat CAD lathe - ${ascii(cfg.name) || 'part'} - ${new Date().toISOString().slice(0, 10)}`);
  cmt(`Stock D${nf(res.stockD)} - Z0 at front face, X in diameter`);
  cmt('VERIFY THIS PROGRAM IN SIMULATION AND WITH A DRY RUN BEFORE CUTTING');
  L.push(lin ? 'G18 G21 G90 G7 G95 G40' : 'G18 G21 G40 G99');
  res.ops.forEach((op, oi) => {
    const tn = String(oi + 1).padStart(2, '0');
    cmt(`Op ${oi + 1}: ${op.key} - ${ascii(op.tool.name) || 'turning tool'}`);
    L.push(lin ? `T${oi + 1} M6` : `T${tn}${tn}`);
    L.push(`G97 S${op.rpm} M3`);
    let lastG = null, lastF = null;
    op.moves.forEach((m) => {
      const g = m.t === 0 ? 'G0' : 'G1';
      const parts = [];
      if (g !== lastG) parts.push(g);
      parts.push('X' + nf(m.x), 'Z' + nf(m.z));
      if (m.t === 1 && m.f !== lastF) { parts.push('F' + nf(m.f)); lastF = m.f; }
      lastG = g;
      L.push(parts.join(' '));
    });
  });
  L.push('M5');
  L.push(lin ? 'M2' : 'M30');
  if (post.percent) L.push('%');
  return L.join('\n') + '\n';
}
export const toolDesc = (t) => t.type === 'kerf' ? `kerf ${t.d} mm` : t.type === 'turn' ? 'turning tool' : `${t.type === 'drill' ? 'drill' : t.type === 'ball' ? 'ball endmill' : 'flat endmill'} D${t.d}`;

/* ---------- סימולציה במפת גבהים ---------- */
export function simulate(res, tris, opts = {}) {
  const st = res.stock, B = res.bounds;
  const W = st.x1 - st.x0, Hh = st.y1 - st.y0;
  const cell = opts.cell || Math.max(0.1, Math.max(W, Hh) / (opts.res || 360));
  const nx = Math.ceil(W / cell) + 1, ny = Math.ceil(Hh / cell) + 1;
  const Hs = new Float32Array(nx * ny).fill(st.z1);
  const P = prepare(tris);
  const part = heightMap(P, st.x0, st.y0, st.x1, st.y1, cell, st.z0);
  let rapidHits = 0, firstRapid = null;
  const stamp = (K, x, y, z, rapid) => {
    const ci = Math.round((x - st.x0) / cell), cj = Math.round((y - st.y0) / cell);
    for (let k = 0; k < K.length; k += 3) {
      const i = ci + K[k], j = cj + K[k + 1];
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      const zz = z + K[k + 2], idx = j * nx + i;
      if (Hs[idx] > zz + 0.02) {
        if (rapid) { rapidHits++; if (!firstRapid) firstRapid = [x, y, z]; }
        Hs[idx] = zz;
      }
    }
  };
  const upto = opts.upto ?? Infinity;
  const total = res.ops.reduce((n, op) => n + op.moves.length, 0);
  const snaps = [], every = opts.snapshots ? Math.max(1, Math.ceil(total / opts.snapshots)) : 0;
  let count = 0;
  for (const op of res.ops) {
    // מרכז הכלי מעוגל לתא הקרוב: עד 0.71 תא באלכסון. הרדיוס מוקטן ב-0.75 תא כדי שהעיגול לא ייראה כפגיעה בקיר או בפינה
    const tl = op.tool.type === 'drill' ? { ...op.tool, type: 'flat' } : op.tool;
    const K = kernel({ ...tl, d: Math.max(cell, tl.d - 1.5 * cell) }, cell);
    let p = null;
    for (const m of op.moves) {
      if (count++ >= upto) break;
      if (every && count % every === 0) snaps.push({ at: count, H: Hs.slice() });
      if (m.t === 'drill') { stamp(K, m.x, m.y, m.z, false); p = [m.x, m.y, m.r]; continue; }
      if (m.t === 'on' || m.t === 'off') continue;
      if (p) {
        if (m.t === 2 || m.t === 3) {
          const cx = p[0] + m.i, cy = p[1] + m.j, rr = Math.hypot(m.i, m.j), a0 = Math.atan2(p[1] - cy, p[0] - cx);
          const n = Math.max(8, Math.ceil((2 * Math.PI * rr) / (cell * 0.7)));
          for (let s = 1; s <= n; s++) { const a = a0 + (m.t === 3 ? 1 : -1) * (s / n) * 2 * Math.PI; stamp(K, cx + rr * Math.cos(a), cy + rr * Math.sin(a), p[2] + (m.z - p[2]) * (s / n), false); }
        } else {
          const d = Math.hypot(m.x - p[0], m.y - p[1]), dz = Math.abs(m.z - p[2]);
          const n = Math.max(1, Math.ceil(Math.max(d / (cell * 0.7), dz / 0.5)));
          if (m.z < st.z1 + 0.01 || p[2] < st.z1 + 0.01) for (let s = 1; s <= n; s++) { const t = s / n; stamp(K, p[0] + (m.x - p[0]) * t, p[1] + (m.y - p[1]) * t, p[2] + (m.z - p[2]) * t, m.t === 0); }
        }
      }
      p = [m.x, m.y, m.z];
    }
  }
  // השוואה לחלק: פגיעה = נחתך מתחת לפני החלק; חומר שנשאר = מעל פני החלק (רק על החלק, ובפינוי מלא גם מסביב)
  let gouge = 0, gougeMax = 0, left = 0, leftMax = 0, cells = 0;
  const tol = opts.tol ?? 0.05, floorZ = B.z0;
  // תאים על קיר של החלק (שכן בגובה שונה) לא נספרים כחומר שנשאר: שם העיגול לתאים מטעה
  const edge = (idx) => {
    const i = idx % nx, j = (idx / nx) | 0, h0 = part.H[idx];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      if (Math.abs(part.H[jj * nx + ii] - h0) > 0.5) return true;
    }
    return false;
  };
  for (let idx = 0; idx < nx * ny; idx++) {
    const onPart = part.H[idx] > st.z0 + 1e-6 || (part.H[idx] > floorZ + 1e-6);
    const target = onPart ? part.H[idx] : ((opts.clear || res.clear) === 'all' ? floorZ : null);
    if (onPart) { cells++; if (Hs[idx] < part.H[idx] - tol) { gouge++; gougeMax = Math.max(gougeMax, part.H[idx] - Hs[idx]); } }
    if (target !== null && Hs[idx] > target + tol && !edge(idx)) { left++; leftMax = Math.max(leftMax, Hs[idx] - target); }
  }
  return { snaps, total, nx, ny, cell, H: Hs, part: part.H, x0: st.x0, y0: st.y0, z0: st.z0, z1: st.z1, rapidHits, firstRapid, gouge, gougeMax, gougeArea: gouge * cell * cell, left, leftMax, leftArea: left * cell * cell, cells, count };
}

export const fmtTime = (min) => { const m = Math.round(min); return m < 60 ? `${Math.max(1, m)} דק׳` : `${Math.floor(m / 60)} ש׳ ${m % 60} דק׳`; };
