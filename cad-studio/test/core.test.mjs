/* בדיקות לחישובים: גאומטריה, פיצ'רים, מעבדה ויצוא. הרצה: npm install && npm test */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import * as M from '../js/model.js';
import * as Lab from '../js/lab.js';
import * as X from '../js/export.js';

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

console.log(`\n${n} בדיקות עברו`);
