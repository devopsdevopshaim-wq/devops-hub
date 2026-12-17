/* בדיקות לחישובים: גאומטריה, פיצ'רים, מעבדה ויצוא. הרצה: npm install && npm test */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import * as M from '../js/model.js';
import * as Lab from '../js/lab.js';
import * as X from '../js/export.js';
import { createRequire } from 'node:module';
globalThis.ClipperLib = createRequire(import.meta.url)('clipper-lib');
const C = await import('../js/cam.js');
const { Grbl, cleanLines, parseStatus } = await import('../js/serial.js');

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const mesh = (part, pos = [0, 0, 0]) => {
  const m = new THREE.Mesh(M.buildGeometry(part, new Map()), new THREE.MeshBasicMaterial());
  m.position.fromArray(pos); m.updateMatrixWorld(true);
  return m;
};
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('✓', name); };

test('תיבה: נפח, מסה ומרכז מסה', () => {
  const p = Lab.massProps(mesh(M.newPart('box', { params: { w: 100, h: 60, d: 80, r: 0 } }), [10, 30, 0]), 'steel');
  near(p.volume, 480000, 1, 'volume');
  near(p.mass, 3.768, 1e-6, 'mass');
  near(p.com.x, 10, 1e-6, 'com.x'); near(p.com.y, 30, 1e-6, 'com.y');
  assert.ok(p.closed);
});

test('קדח עובר מוריד את נפח התיבה', () => {
  const part = M.newPart('box', { params: { w: 100, h: 20, d: 100, r: 0 } });
  part.features.push({ type: 'hole', p: [0, 10, 0], n: [0, 1, 0], d: 20, depth: 0 });
  const V = Lab.massProps(mesh(part), 'steel').volume;
  near(V, 200000 - Math.PI * 100 * 20, 200000 * 0.003, 'hole volume'); // חור מצולע: 48 צלעות
});

test('קליפה של תיבה פתוחה מלמעלה', () => {
  const part = M.newPart('box', { params: { w: 100, h: 50, d: 100, r: 0 } });
  part.features.push({ type: 'shell', t: 5, open: true });
  near(Lab.massProps(mesh(part), 'steel').volume, 100 * 50 * 100 - 90 * 45 * 90, 1, 'shell volume');
});

test('שרטוט: צורה בתוך צורה היא חור', () => {
  const part = M.newPart('extrude', { sketch: [{ t: 'rect', x: 0, y: 0, w: 100, h: 50 }, { t: 'rect', x: 10, y: 10, w: 20, h: 20 }], params: { depth: 10 } });
  near(Lab.massProps(mesh(part), 'steel').volume, (5000 - 400) * 10, 1, 'extrude volume');
});

test('קורה זיז מלאה תואמת את הנוסחה', () => {
  const m = mesh(M.newPart('box', { params: { w: 300, h: 20, d: 20, r: 0 } }));
  const r = Lab.beam(m, 'steel', { force: 100, mode: 'cantilever' });
  const I = (20 * 20 ** 3) / 12, W = 300 * 20 * 20 * 1e-9 * 7850 * Lab.G;
  near(r.sigma, ((100 * 300 + (W * 300) / 2) * 10) / I, 1e-6, 'sigma');
  near(r.delta, (100 * 300 ** 3) / (3 * 200000 * I) + (W * 300 ** 3) / (8 * 200000 * I), 1e-9, 'delta');
  assert.equal(r.verdict, 'pass');
});

test('יציבות: תיבה על הרצפה יציבה, זווית ההפלה לפי הגאומטריה', () => {
  const m = mesh(M.newPart('box', { params: { w: 100, h: 200, d: 100, r: 0 } }), [0, 100, 0]);
  const r = Lab.stability([{ mesh: m, material: 'steel' }]);
  assert.ok(r.inside);
  near(r.tipAngle, (Math.atan2(50, 100) * 180) / Math.PI, 0.01, 'tip angle');
});

test('התנגשויות: חפיפה נמדדת בנפח, נגיעה לא נחשבת', () => {
  const a = mesh(M.newPart('box', { params: { w: 50, h: 50, d: 50, r: 0 } }), [0, 0, 0]);
  const b = mesh(M.newPart('box', { params: { w: 50, h: 50, d: 50, r: 0 } }), [40, 0, 0]);
  const c = mesh(M.newPart('box', { params: { w: 50, h: 50, d: 50, r: 0 } }), [0, 50, 0]);
  const res = Lab.interferences([a, b, c], { exact: true, boolean: M.boolean });
  assert.equal(res.length, 1);
  near(res[0].volume, 10 * 50 * 50, 1, 'overlap volume');
});

test('STEP: תיבה = 6 פאות מישוריות בגוף סגור אחד', () => {
  const s = X.toSTEP([{ name: 'בדיקה', mesh: mesh(M.newPart('box')) }], 'test');
  assert.equal((s.match(/ADVANCED_FACE\(/g) || []).length, 6);
  assert.equal((s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length, 1);
  assert.equal((s.match(/EDGE_CURVE\(/g) || []).length, 12);
  assert.ok(s.startsWith('ISO-10303-21;') && s.trim().endsWith('END-ISO-10303-21;'));
});

test('STEP: אחרי פעולה בוליאנית הגוף עדיין סגור (צמתי T מתוקנים)', () => {
  const part = M.newPart('box', { params: { w: 80, h: 40, d: 60, r: 0 } });
  part.features.push({ type: 'hole', p: [0, 20, 0], n: [0, 1, 0], d: 16, depth: 0 });
  const s = X.toSTEP([{ name: 'p', mesh: mesh(part) }], 'p');
  assert.equal((s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length, 1);
  // כל קצה משותף לשתי פאות בדיוק
  const uses = new Map();
  for (const m of s.matchAll(/ORIENTED_EDGE\('',\*,\*,(#\d+),/g)) uses.set(m[1], (uses.get(m[1]) || 0) + 1);
  assert.ok([...uses.values()].every((c) => c === 2), 'every edge used twice');
});

test('מבט חזית של תיבה: 4 קווים גלויים ומידות נכונות', () => {
  const m = mesh(M.newPart('box', { params: { w: 100, h: 60, d: 80, r: 0 } }));
  const v = X.projectView([m], 'front');
  assert.equal(v.visible.length, 4);
  assert.equal(v.hidden.length, 0);
  assert.deepEqual(v.bounds.map((x) => Math.round(x)), [-50, -30, 50, 30]);
  const dxf = X.toDXF(X.viewPrims(v));
  assert.ok(dxf.includes('AC1009') && dxf.trim().endsWith('EOF'));
  assert.ok(dxf.includes('\r\n1\r\n100\r\n') && dxf.includes('\r\n1\r\n60\r\n'), 'dimension texts');
});

test('קדח נראה כקו מוסתר במבט חזית', () => {
  const part = M.newPart('box', { params: { w: 100, h: 20, d: 100, r: 0 } });
  part.features.push({ type: 'hole', p: [0, 10, 0], n: [0, 1, 0], d: 20, depth: 0 });
  const v = X.projectView([mesh(part)], 'front');
  assert.ok(v.hidden.length >= 2, 'hole outline hidden');
});

test('ZIP תקין', async () => {
  const z = X.zip([{ name: 'a.txt', data: 'hello' }, { name: 'תיקייה/ב.txt', data: new Uint8Array([1, 2, 3]) }]);
  assert.ok(z.size > 100);
});

/* ---------- CNC ---------- */
const machTris = (m) => { const a = []; Lab.worldTriangles(m, (p, q, r) => a.push(p.x, -p.z, p.y, q.x, -q.z, q.y, r.x, -r.z, r.y)); return new Float32Array(a); };
function millPlan(part, extra = {}) {
  const m = mesh(part), tris = machTris(m), B = C.bounds(tris);
  const stock = { x0: B.x0 - 3, y0: B.y0 - 3, z0: B.z0, x1: B.x1 + 3, y1: B.y1 + 3, z1: B.z1 + 1 };
  const T = (id) => C.DEFAULT_TOOLS.find((t) => t.id === id);
  const res = C.planMill(tris, { stock, material: 'alu', machine: 'mill', tools: { rough: T(2), finish: T(2) }, allow: 0.3, safe: 5, rampAngle: 3, drill: { on: true, tools: C.DEFAULT_TOOLS }, ...extra });
  return { res, tris };
}
test('CNC: כיס וקדחים בלי פגיעה בחלק ובלי תנועה מהירה בחומר', () => {
  const part = M.newPart('box', { params: { w: 80, h: 20, d: 60, r: 0 } });
  part.features.push({ type: 'pocket', p: [0, 10, 0], n: [0, 1, 0], w: 30, l: 20, depth: 8 });
  part.features.push({ type: 'hole', p: [30, 10, 20], n: [0, 1, 0], d: 6.6, depth: 0 });
  const { res, tris } = millPlan(part);
  assert.ok(res.ops.length >= 2 && res.time > 0);
  assert.ok(res.holes.length >= 1, 'hole found');
  for (const cell of [0.5, 0.3, undefined]) {
    const sim = C.simulate(res, tris, cell ? { cell } : {});
    assert.equal(sim.rapidHits, 0, 'rapids in stock ' + cell);
    assert.equal(sim.gouge, 0, 'gouges ' + cell);
  }
});
test('CNC: G-code ב-ASCII בלבד לכל בקרי הכרסום', () => {
  const { res } = millPlan(M.newPart('box', { params: { w: 40, h: 10, d: 30, r: 0 } }));
  for (const [id, p] of Object.entries(C.POSTS)) {
    if (!p.for.includes('mill')) continue;
    const g = C.gcode(res, { post: id, name: 'תיבה', origin: [0, 0, 0], originText: 'zero' });
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(g), id + ' ascii');
    assert.ok(/M30|M2/.test(g), id + ' end');
  }
});
test('CNC: חיתוך לייזר מייצר מסלול ו-G-code במצב לייזר (M4)', () => {
  const part = M.newPart('plate', { params: { w: 100, d: 60, t: 3, hd: 10, m: 12, nx: 2, nz: 2 } });
  const m = mesh(part), tris = machTris(m), B = C.bounds(tris);
  const res = C.plan2D(tris, { z: (B.z0 + B.z1) / 2, machine: 'laser', material: 'steel', kerf: 0.2, thickness: B.z1 - B.z0, lead: 2 });
  const cuts = res.ops.flatMap((o) => o.contours || []);
  assert.ok(res.ops.length > 0 && res.time > 0);
  const g = C.gcode(res, { post: 'grbl-laser', name: 'plate', origin: [0, 0, 0], originText: '' });
  assert.ok(/M4/.test(g), 'laser mode');
  assert.ok(cuts.length === 0 || cuts.length >= 5);
});

/* ---------- שליחה למכונה ---------- */
test('GRBL: ניקוי שורות ופענוח מצב', () => {
  assert.deepEqual(cleanLines('%\n(a)\nG0 X1 (b) ; c\n\nM30\n%'), ['G0 X1', 'M30']);
  const st = parseStatus('<Run|MPos:10.000,5.000,-1.000|FS:500,12000|WCO:1.000,1.000,1.000>');
  assert.equal(st.state, 'Run'); assert.equal(st.feed, 500); assert.deepEqual(st.wpos, [9, 4, -2]);
});
await (async () => {
  // GRBL מדומה עם מאגר של 127 בתים
  let ctrl, used = 0, max = 0; const q = [], enc = new TextEncoder(), dec = new TextDecoder(); let buf = '';
  const port = {
    open: async () => {}, close: async () => {},
    readable: new ReadableStream({ start(c) { ctrl = c; } }),
    writable: new WritableStream({ write(ch) { buf += dec.decode(ch); buf = buf.replace(/[?!~]/g, ''); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) { q.push(l); used += l.length + 1; max = Math.max(max, used); } } } })
  };
  const tick = setInterval(() => { const l = q.shift(); if (l !== undefined) { used -= l.length + 1; ctrl.enqueue(enc.encode('ok\r\n')); } }, 1);
  const g = new Grbl(port);
  await g.open();
  g.start(Array.from({ length: 300 }, (_, i) => `G1 X${i}.123 Y${i}.5 F800`).join('\n'));
  await new Promise((r) => { const t = setInterval(() => { if (!g.running) { clearInterval(t); r(); } }, 5); });
  clearInterval(tick); clearInterval(g.poll);
  assert.equal(g.acked, 300); assert.ok(max <= 127, 'buffer ' + max);
  n++; console.log('✓', 'GRBL: הזנה עם ספירת תווים לא עוברת את 127 בתים');
})();

/* ---------- בדיקת מידות ---------- */
test('מידות: ערכי ברירת המחדל תקינים, וערכים שגויים מתוקנים', () => {
  for (const [k, v] of Object.entries(M.KINDS)) {
    const d = Object.fromEntries(v.params.map((p) => [p[0], p[2]]));
    assert.equal(M.validateParams(k, d).warns.length, 0, k);
  }
  assert.ok(M.validateParams('tube', { ro: 10, ri: 12, h: 20 }).params.ri < 10);
  assert.ok(M.validateParams('gear', { z: 24, m: 2, b: 10, bore: 60 }).params.bore < 43);
  assert.ok(M.validateParams('box', { w: 20, h: 10, d: 30, r: 8 }).params.r < 5);
  assert.ok(M.validateParams('torus', { R: 10, r: 15 }).params.r < 10);
});

console.log(`\n${n} בדיקות עברו`);
process.exit(0);
