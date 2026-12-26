/* חרט — סטודיו CAD בדפדפן: ממשק, תלת-ממד, עריכה, הרכבה, מעבדה ושרטוטים. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import * as M from './model.js';
import * as Lab from './lab.js';
import * as X from './export.js';
import { openSketch } from './sketch.js';
import { initCNC } from './cnc-ui.js';
import { initTips } from './tips.js';
import { ensureEula, showAbout, showEula, DOWNLOAD_URL } from './legal.js';
import { initLicense, showLicense } from './licensing.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = (x, d = 2) => +(+x).toFixed(d);
const PALETTE = ['#9aa7b8', '#5b8def', '#f2711c', '#2bb673', '#e0b13b', '#a970e6', '#e5534b', '#35b5c9', '#8c6d4f', '#6b7a90'];

/* ---------- מצב ---------- */
const S = { parts: [], sel: [], mode: null, modeData: null, tool: 'translate', snap: 1, angle: 'first', explode: 0, name: 'פרויקט חדש' };
const meshes = new Map();   // meshId → Float32Array (גופים מיובאים ותוצאות בוליאניות)
const objs = new Map();     // partId → THREE.Mesh
const undo = [], redo = [];

/* ---------- סצנה ---------- */
const host = $('#viewport');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) {
  document.body.innerHTML = `<div class="no-gl"><h1>לא ניתן להפעיל את תצוגת התלת-ממד</h1><p>המחשב או הדפדפן לא מאפשרים WebGL, שחרט צריך כדי להציג חלקים בתלת-ממד.</p><ul><li>עדכנו את הדרייבר של כרטיס המסך (אתר היצרן: Intel, AMD או NVIDIA).</li><li>בדפדפן: מפעילים "האצת חומרה" בהגדרות ומפעילים מחדש.</li><li>בחיבור מרחוק (Remote Desktop) התצוגה לפעמים חסומה: נסו ישירות על המחשב.</li></ul><p class="muted">${String(e.message || e).replace(/[<>&]/g, '')}</p></div>`;
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.localClippingEnabled = true;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 200000);
camera.position.set(420, 320, 520);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a94a6, 1.6));
const head = new THREE.DirectionalLight(0xffffff, 1.5);
head.position.set(0.4, 0.6, 1);
camera.add(head);
scene.add(camera);
const sun = new THREE.DirectionalLight(0xffffff, 0.6);
sun.position.set(-300, 800, 200);
scene.add(sun);
let grid = new THREE.GridHelper(2000, 40, 0x8a97ab, 0xc9d1dc);
grid.material.transparent = true; grid.material.opacity = 0.55;
scene.add(grid);
const axes = new THREE.AxesHelper(60);
axes.material.depthTest = false; axes.renderOrder = 2;
scene.add(axes);
const root = new THREE.Group(); scene.add(root);
const fx = new THREE.Group(); scene.add(fx); // תוצאות מעבדה, מדידות
const tc = new TransformControls(camera, renderer.domElement);
tc.setSize(0.85);
scene.add(tc.getHelper());
tc.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; if (!e.value) commit('הזזה'); });
const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
let clipOn = false;

function resize() {
  const r = host.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / Math.max(r.height, 1);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host);
const anim = new Set(); // פונקציות שרצות בכל פריים
renderer.setAnimationLoop((t) => {
  anim.forEach((f) => f(t));
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
});

/* ---------- אובייקטים ---------- */
function materialFor(part) {
  const m = Lab.mat(part.material);
  return new THREE.MeshStandardMaterial({ color: part.color, metalness: m.metal * 0.6, roughness: 0.42, side: THREE.DoubleSide, clippingPlanes: clipOn ? [clip] : [], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
}
function makeObj(part) {
  const geo = M.buildGeometry(part, meshes);
  geo.computeBoundsTree();
  const obj = new THREE.Mesh(geo, materialFor(part));
  obj.userData = { id: part.id, name: part.name };
  const eg = new THREE.BufferGeometry();
  try { eg.setAttribute('position', new THREE.BufferAttribute(geo.attributes.position.count < 400000 ? X.featureEdges(geo, 28) : new Float32Array(0), 3)); } catch { eg.copy(new THREE.EdgesGeometry(geo, 28)); }
  const edges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x1b2230, transparent: true, opacity: 0.55, clippingPlanes: clipOn ? [clip] : [] }));
  edges.raycast = () => {};
  obj.add(edges);
  return obj;
}
function disposeObj(o) {
  o.geometry.disposeBoundsTree?.();
  o.geometry.dispose();
  o.material.dispose();
  o.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); });
}
function place(obj, part) {
  obj.position.fromArray(part.pos);
  obj.rotation.set(...part.rot.map(THREE.MathUtils.degToRad));
  obj.scale.fromArray(part.scale);
  if (S.explode > 0 && explodeDirs.has(part.id)) obj.position.addScaledVector(explodeDirs.get(part.id), S.explode * explodeSize);
  obj.visible = part.visible !== false;
  obj.updateMatrixWorld(true);
}
function rebuild(part) {
  const old = objs.get(part.id);
  if (old) { root.remove(old); disposeObj(old); }
  const o = makeObj(part);
  objs.set(part.id, o);
  root.add(o);
  place(o, part);
  return o;
}
function syncAll(full = false) {
  const ids = new Set(S.parts.map((p) => p.id));
  for (const [id, o] of objs) if (!ids.has(id)) { if (tc.object === o) tc.detach(); root.remove(o); disposeObj(o); objs.delete(id); }
  S.parts.forEach((p) => {
    let o = objs.get(p.id);
    if (!o || full || o.userData.sig !== sig(p)) { o = rebuild(p); o.userData.sig = sig(p); }
    else { place(o, p); o.material.color.set(p.color); o.userData.name = p.name; }
  });
  S.sel = S.sel.filter((id) => ids.has(id));
  highlight();
  renderTree();
  renderProps();
  $('#empty').hidden = S.parts.length > 0;
}
const sig = (p) => JSON.stringify([p.kind, p.params, p.features, p.sketch, p.plane, p.meshId, p.material]);
const partOf = (id) => S.parts.find((p) => p.id === id);
const selParts = () => S.sel.map(partOf).filter(Boolean);
const visibleParts = () => S.parts.filter((p) => p.visible !== false);

function highlight() {
  objs.forEach((o, id) => {
    const on = S.sel.includes(id);
    o.material.emissive.set(on ? 0x2563eb : 0x000000);
    o.material.emissiveIntensity = on ? 0.32 : 0;
    o.children[0].material.color.set(on ? 0x1d4ed8 : 0x1b2230);
  });
  const first = objs.get(S.sel[0]);
  if (first && first.visible && S.explode === 0 && !S.mode) { tc.attach(first); tc.setMode(S.tool); }
  else tc.detach();
  syncGizmoPrev();
}

/* תנועה של כמה חלקים יחד: ההפרש של החלק הראשון מוחל על כל השאר */
let gizmoPrev = new THREE.Matrix4();
function syncGizmoPrev() { if (tc.object) { tc.object.updateMatrixWorld(true); gizmoPrev.copy(tc.object.matrixWorld); } }
tc.addEventListener('objectChange', () => {
  const o = tc.object; if (!o) return;
  o.updateMatrixWorld(true);
  const delta = o.matrixWorld.clone().multiply(gizmoPrev.clone().invert());
  writeBack(o);
  S.sel.slice(1).forEach((id) => {
    const p = partOf(id), q = objs.get(id); if (!p || !q) return;
    q.updateMatrixWorld(true);
    const m = delta.clone().multiply(q.matrixWorld);
    m.decompose(q.position, q.quaternion, q.scale);
    q.updateMatrixWorld(true);
    writeBack(q);
  });
  gizmoPrev.copy(o.matrixWorld);
  renderPropsLive();
});
function writeBack(o) {
  const p = partOf(o.userData.id); if (!p) return;
  p.pos = o.position.toArray().map((v) => r1(v, 3));
  p.rot = [o.rotation.x, o.rotation.y, o.rotation.z].map((v) => r1(THREE.MathUtils.radToDeg(v), 3));
  p.scale = o.scale.toArray().map((v) => r1(v, 4));
}

/* ---------- ביטול / חזרה / שמירה ---------- */
let last = '[]';
function snapshot() { return JSON.stringify({ parts: S.parts, name: S.name }); }
function commit(what) {
  const now = snapshot();
  if (now === last) return;
  undo.push(last); if (undo.length > 80) undo.shift();
  redo.length = 0;
  last = now;
  syncAll();
  status(what ? 'בוצע: ' + what : '');
  autosave();
}
function restore(json) {
  const d = JSON.parse(json);
  S.parts = d.parts || []; S.name = d.name || S.name;
  last = json;
  syncAll();
  autosave();
}
function doUndo() { if (!undo.length) return status('אין מה לבטל'); redo.push(snapshot()); restore(undo.pop()); status('בוטל'); }
function doRedo() { if (!redo.length) return status('אין מה לחזור'); undo.push(snapshot()); restore(redo.pop()); status('חזרה'); }

/* IndexedDB */
const DB = 'harat-cad', STORE = 'kv';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return dbp;
}
async function idb(op, key, val) {
  try {
    const d = await db();
    return await new Promise((res, rej) => {
      const t = d.transaction(STORE, op === 'get' ? 'readonly' : 'readwrite'), s = t.objectStore(STORE);
      const r = op === 'get' ? s.get(key) : op === 'del' ? s.delete(key) : s.put(val, key);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  } catch { return undefined; }
}
let saveT = 0;
function autosave() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const used = new Set(S.parts.filter((p) => p.meshId).map((p) => p.meshId));
    const m = {};
    used.forEach((id) => { if (meshes.has(id)) m[id] = meshes.get(id); });
    await idb('put', 'project', { parts: S.parts, name: S.name, meshes: m, saved: Date.now() });
    $('#saveState').textContent = (window.haratDesktop ? 'נשמר במחשב ' : 'נשמר בדפדפן ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  }, 600);
}

/* ---------- הודעות ---------- */
function status(t) { $('#status').textContent = t || defaultHint(); }
function defaultHint() {
  if (!S.parts.length) return 'התחילו בבניית חלק, בשרטוט או בפתיחת קובץ.';
  if (!S.sel.length) return 'לחצו על חלק כדי לבחור אותו. Ctrl+לחיצה בוחרת כמה חלקים.';
  return 'גררו את החצים כדי להזיז. W הזזה · E סיבוב · R גודל · Delete מחיקה · Ctrl+D שכפול';
}
let toastT = 0;
function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast show ' + kind;
  clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), 4200);
}

/* ---------- מצלמה ---------- */
function sceneBox(parts = visibleParts()) {
  const b = new THREE.Box3();
  parts.forEach((p) => { const o = objs.get(p.id); if (o && o.visible) b.expandByObject(o); });
  return b;
}
function fit(dir) {
  const b = sceneBox(S.sel.length ? selParts() : visibleParts());
  const c = b.isEmpty() ? new THREE.Vector3() : b.getCenter(new THREE.Vector3());
  const r = b.isEmpty() ? 200 : Math.max(b.getSize(new THREE.Vector3()).length() / 2, 5);
  const d = dir ? new THREE.Vector3(...dir).normalize() : camera.position.clone().sub(controls.target).normalize();
  const dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
  controls.target.copy(c);
  camera.position.copy(c).addScaledVector(d, dist);
  camera.up.set(0, 1, 0);
  if (dir && Math.abs(d.y) > 0.99) camera.up.set(0, 0, -1);
  camera.near = Math.max(dist / 1000, 0.05); camera.far = dist * 100;
  camera.updateProjectionMatrix();
  camera.lookAt(c);
  updateGrid();
}
function updateGrid() {
  const b = sceneBox();
  const size = b.isEmpty() ? 400 : Math.max(b.getSize(new THREE.Vector3()).x, b.getSize(new THREE.Vector3()).z, 50);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => s * 10 >= size / 2) || 1000;
  const total = step * 40;
  scene.remove(grid); grid.geometry.dispose();
  grid = new THREE.GridHelper(total, 40, 0x8a97ab, 0xc9d1dc);
  grid.material.transparent = true; grid.material.opacity = 0.55;
  grid.position.y = b.isEmpty() ? 0 : Math.min(0, b.min.y) - 0.01;
  scene.add(grid);
  $('#gridInfo').textContent = 'משבצת ' + step + ' מ״מ';
}
const VIEWDIR = { front: [0, 0, 1], back: [0, 0, -1], top: [0, 1, 0], bottom: [0, -1, 0], right: [1, 0, 0], left: [-1, 0, 0], iso: [1, 0.8, 1.1] };

/* ---------- בחירה וקליקים ---------- */
const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  const m = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(m, camera);
  const list = [...objs.values()].filter((o) => o.visible);
  const hits = raycaster.intersectObjects(list, false);
  if (clipOn) return hits.find((x) => clip.distanceToPoint(x.point) >= 0) || null;
  return hits[0] || null;
}
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, e.button]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || down[2] !== 0 || tc.dragging) { down = null; return; }
  down = null;
  const hit = pick(e);
  if (S.mode) return modeClick(hit, e);
  if (!hit) { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) select([]); return; }
  const id = hit.object.userData.id;
  if (e.ctrlKey || e.metaKey || e.shiftKey) select(S.sel.includes(id) ? S.sel.filter((x) => x !== id) : [...S.sel, id]);
  else select([id]);
});
renderer.domElement.addEventListener('dblclick', (e) => { const hit = pick(e); if (hit) { select([hit.object.userData.id]); fit(); } });
function select(ids) { S.sel = ids; highlight(); renderTree(); renderProps(); status(); }

/* ---------- מצבי כלים (קדח, בליטה, כיס, הצמדה, מדידה) ---------- */
const MODES = {
  hole: { label: 'קדח', hint: 'לחצו על פאה של חלק כדי לקדוח בה. אפשר כמה קדחים ברצף. Esc לסיום.', fields: [['d', 'קוטר', 8], ['depth', 'עומק (0 = עובר)', 0]] },
  boss: { label: 'בליטה', hint: 'לחצו על פאה כדי להוסיף בליטה עגולה. Esc לסיום.', fields: [['d', 'קוטר', 20], ['h', 'גובה', 10]] },
  pocket: { label: 'כיס', hint: 'לחצו על פאה כדי לחתוך כיס מלבני. Esc לסיום.', fields: [['w', 'רוחב', 30], ['l', 'אורך', 20], ['depth', 'עומק (0 = עובר)', 5]] },
  mate: { label: 'הצמדת פנים', hint: 'שלב 1: לחצו על הפאה של החלק שזז.', fields: [['gap', 'מרווח', 0]], checks: [['points', 'ליישר גם את הנקודות', false]] },
  measure: { label: 'מדידה', hint: 'לחצו על שתי נקודות במודל.', fields: [] }
};
function setMode(mode) {
  S.mode = mode; S.modeData = mode ? { step: 0 } : null;
  const bar = $('#modeBar');
  if (!mode) { bar.hidden = true; highlight(); status(); $$('[data-mode]').forEach((b) => b.classList.remove('on')); return; }
  const m = MODES[mode];
  tc.detach();
  $$('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  bar.innerHTML = `<strong>${m.label}</strong>` +
    m.fields.map(([k, l, d]) => `<label>${l} <input type="number" step="any" min="0" data-mf="${k}" value="${modeVals[mode]?.[k] ?? d}"></label>`).join('') +
    (m.checks || []).map(([k, l, d]) => `<label class="chk"><input type="checkbox" data-mc="${k}" ${modeVals[mode]?.[k] ?? d ? 'checked' : ''}> ${l}</label>`).join('') +
    `<span class="mode-hint">${m.hint}</span><button type="button" class="btn small" data-act="mode-done">סיום (Esc)</button>`;
  bar.hidden = false;
  bar.querySelectorAll('input').forEach((i) => i.addEventListener('change', () => { modeVals[mode] = modeVals[mode] || {}; modeVals[mode][i.dataset.mf || i.dataset.mc] = i.type === 'checkbox' ? i.checked : +i.value; }));
  status(m.hint);
}
const modeVals = {};
const mv = (mode, k) => { const inp = $(`#modeBar [data-mf="${k}"]`) || $(`#modeBar [data-mc="${k}"]`); return inp ? (inp.type === 'checkbox' ? inp.checked : +inp.value) : 0; };

function modeClick(hit, ev) {
  const mode = S.mode;
  if (mode === 'measure') return measureClick(hit);
  if (!hit) return status('לא נלחץ חלק. נסו שוב או Esc לסיום.');
  const o = hit.object, part = partOf(o.userData.id);
  if (mode === 'hole' || mode === 'boss' || mode === 'pocket') {
    if (part.kind === 'mesh' && hit.object.geometry.attributes.position.count > 600000) return toast('הגוף גדול מדי לפעולה הזו.', 'warn');
    const p = o.worldToLocal(hit.point.clone());
    const n = hit.face.normal.clone().normalize();
    const f = { id: M.uid('f'), type: mode, p: p.toArray().map((v) => r1(v, 3)), n: n.toArray().map((v) => r1(v, 5)) };
    if (mode === 'hole') Object.assign(f, { d: mv(mode, 'd') || 8, depth: mv(mode, 'depth') });
    if (mode === 'boss') Object.assign(f, { d: mv(mode, 'd') || 20, h: mv(mode, 'h') || 10 });
    if (mode === 'pocket') Object.assign(f, { w: mv(mode, 'w') || 30, l: mv(mode, 'l') || 20, depth: mv(mode, 'depth') });
    part.features.push(f);
    S.sel = [part.id];
    commit(M.FEATURE_LABELS[mode] + ' ב-' + part.name);
    return;
  }
  if (mode === 'mate') {
    const nW = hit.face.normal.clone().transformDirection(o.matrixWorld).normalize();
    if (S.modeData.step === 0) {
      S.modeData = { step: 1, id: part.id, p: hit.point.clone(), n: nW };
      S.sel = [part.id]; highlight();
      addMarker(hit.point, nW, 0xf2711c);
      $('#modeBar .mode-hint').textContent = 'שלב 2: לחצו על הפאה של החלק שאליו מצמידים.';
      return;
    }
    const d = S.modeData;
    if (part.id === d.id) return status('בחרו פאה בחלק אחר.');
    const mover = partOf(d.id), mo = objs.get(d.id);
    const q = new THREE.Quaternion().setFromUnitVectors(d.n, nW.clone().negate());
    mo.quaternion.premultiply(q);
    const pa = d.p.clone().sub(mo.position).applyQuaternion(q).add(mo.position);
    const gap = mv('mate', 'gap') || 0;
    let t;
    if (mv('mate', 'points')) t = hit.point.clone().sub(pa);
    else t = nW.clone().multiplyScalar(hit.point.clone().sub(pa).dot(nW));
    t.addScaledVector(nW, gap);
    mo.position.add(t);
    mo.updateMatrixWorld(true);
    writeBack(mo);
    clearFx();
    setMode(null);
    commit('הצמדה של ' + mover.name + ' אל ' + part.name);
    S.sel = [mover.id]; highlight();
  }
}
function addMarker(p, n, color) {
  const a = new THREE.ArrowHelper(n, p, 30, color, 10, 6);
  a.traverse((x) => { if (x.material) { x.material.depthTest = false; } x.renderOrder = 5; });
  fx.add(a);
}

/* מדידה */
const labels = []; // {el, pos}
function measureClick(hit) {
  if (!hit) return;
  const d = S.modeData;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(sceneBox().getSize(new THREE.Vector3()).length() * 0.005 + 0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf2711c, depthTest: false }));
  dot.position.copy(hit.point); dot.renderOrder = 6; fx.add(dot);
  if (!d.a) { d.a = hit.point.clone(); status('עכשיו לחצו על הנקודה השנייה.'); return; }
  const a = d.a, b = hit.point.clone();
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xf2711c, depthTest: false }));
  line.renderOrder = 6; fx.add(line);
  const dist = a.distanceTo(b);
  addLabel(a.clone().add(b).multiplyScalar(0.5), dist.toFixed(2) + ' מ״מ');
  const rec = `מרחק ${dist.toFixed(2)} מ״מ · ΔX ${Math.abs(b.x - a.x).toFixed(2)} · ΔY ${Math.abs(b.y - a.y).toFixed(2)} · ΔZ ${Math.abs(b.z - a.z).toFixed(2)}`;
  labResult(`<h4>מדידה</h4><p class="big">${dist.toFixed(2)} מ״מ</p><p>${rec}</p>`);
  status(rec);
  S.modeData = { step: 0 };
}
function addLabel(pos, text, cls = '') {
  const el = document.createElement('div');
  el.className = 'v-label ' + cls; el.textContent = text;
  $('#labels').appendChild(el);
  labels.push({ el, pos });
}
function updateLabels() {
  if (!labels.length) return;
  const r = host.getBoundingClientRect();
  labels.forEach(({ el, pos }) => {
    const v = pos.clone().project(camera);
    el.style.transform = `translate(${((v.x + 1) / 2) * r.width}px, ${((1 - v.y) / 2) * r.height}px) translate(-50%, -130%)`;
    el.style.display = v.z > 1 ? 'none' : '';
  });
}
function clearFx() {
  fx.children.slice().forEach((c) => { fx.remove(c); c.traverse((x) => { x.geometry?.dispose(); x.material?.dispose?.(); }); });
  labels.splice(0).forEach((l) => l.el.remove());
  anim.clear();
  restoreHeat();
  S.parts.forEach((p) => { const o = objs.get(p.id); if (o) place(o, p); });
}

/* ---------- יצירה ---------- */
function addPart(kind, extra = {}) {
  const p = M.newPart(kind, { color: PALETTE[S.parts.length % PALETTE.length], ...extra });
  const g = M.buildGeometry(p, meshes);
  const sz = g.boundingBox.getSize(new THREE.Vector3());
  g.dispose();
  if (!extra.pos) {
    // ליד החלקים הקיימים, על הרצפה
    const b = sceneBox();
    const x = b.isEmpty() ? 0 : b.max.x + sz.x / 2 + 20;
    p.pos = [r1(x, 2), r1(sz.y / 2, 3), 0];
  }
  S.parts.push(p);
  S.sel = [p.id];
  commit('נוצר ' + p.name);
  if (S.parts.length === 1) fit([1, 0.8, 1.1]);
  return p;
}
async function newSketch(existing) {
  const res = await openSketch(existing ? { entities: existing.sketch, mode: existing.kind, value: existing.kind === 'revolve' ? existing.params.angle : existing.params.depth, plane: existing.plane, title: 'עריכת שרטוט — ' + existing.name } : {});
  if (!res) return;
  if (existing) {
    existing.sketch = res.entities; existing.kind = res.mode; existing.plane = res.plane;
    existing.params = res.mode === 'revolve' ? { angle: res.value } : { depth: res.value };
    commit('עדכון שרטוט');
    return;
  }
  addPart(res.mode, { name: res.mode === 'revolve' ? 'גוף סיבוב' : 'שיחול', sketch: res.entities, plane: res.plane, params: res.mode === 'revolve' ? { angle: res.value } : { depth: res.value } });
}

/* ---------- עריכה ---------- */
function needSel(n = 1) {
  if (S.sel.length < n) { toast(n === 1 ? 'בחרו קודם חלק (לחיצה עליו במודל או ברשימה).' : `בחרו ${n} חלקים (Ctrl+לחיצה).`, 'warn'); return false; }
  return true;
}
function duplicate(offset = true) {
  if (!needSel()) return;
  const out = selParts().map((p) => {
    const c = JSON.parse(JSON.stringify(p));
    c.id = M.uid(); c.name = p.name + ' (עותק)';
    c.features.forEach((f) => (f.id = M.uid('f')));
    if (offset) { const o = objs.get(p.id), b = new THREE.Box3().setFromObject(o); c.pos[0] = r1(c.pos[0] + b.getSize(new THREE.Vector3()).x + 15); }
    return c;
  });
  S.parts.push(...out); S.sel = out.map((p) => p.id);
  commit('שכפול');
}
function mirror(axis) {
  if (!needSel()) return;
  const k = { x: 0, y: 1, z: 2 }[axis];
  const out = selParts().map((p) => {
    const c = JSON.parse(JSON.stringify(p));
    c.id = M.uid(); c.name = p.name + ' (מראה)';
    c.pos[k] = -c.pos[k];
    // מראה = שיקוף הגוף סביב המישור: הופכים סקאלה בציר ומתקנים את הסיבוב
    const o = objs.get(p.id);
    const m = new THREE.Matrix4().makeScale(k === 0 ? -1 : 1, k === 1 ? -1 : 1, k === 2 ? -1 : 1).multiply(o.matrixWorld);
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(pos, q, s);
    const e = new THREE.Euler().setFromQuaternion(q);
    c.pos = pos.toArray().map((v) => r1(v, 3)); c.rot = [e.x, e.y, e.z].map((v) => r1(THREE.MathUtils.radToDeg(v), 3)); c.scale = s.toArray().map((v) => r1(v, 4));
    if (Math.abs(c.pos[k] - p.pos[k]) < 1e-6) { const b = new THREE.Box3().setFromObject(o); c.pos[k] = r1(c.pos[k] + b.getSize(new THREE.Vector3()).getComponent(k) + 10); }
    return c;
  });
  S.parts.push(...out); S.sel = out.map((p) => p.id);
  commit('מראה ' + axis.toUpperCase());
}
async function pattern(kind) {
  if (!needSel()) return;
  const f = await ask(kind === 'linear' ? 'תבנית קווית' : 'תבנית מעגלית', kind === 'linear'
    ? [['n', 'מספר עותקים (כולל המקור)', 4, 'number'], ['dist', 'מרחק בין עותקים (מ״מ)', 50, 'number'], ['axis', 'כיוון', 'x', 'select', [['x', 'X (ימינה)'], ['y', 'Y (למעלה)'], ['z', 'Z (קדימה)']]]]
    : [['n', 'מספר עותקים (כולל המקור)', 6, 'number'], ['angle', 'זווית כוללת (מעלות)', 360, 'number'], ['axis', 'ציר סיבוב', 'y', 'select', [['y', 'Y (אנכי)'], ['x', 'X'], ['z', 'Z']]], ['cx', 'מרכז הסיבוב X', 0, 'number'], ['cz', 'מרכז הסיבוב Z (או Y לציר X/Z)', 0, 'number']]);
  if (!f) return;
  const n = Math.max(2, Math.min(200, Math.round(f.n)));
  const out = [];
  selParts().forEach((p) => {
    for (let i = 1; i < n; i++) {
      const c = JSON.parse(JSON.stringify(p));
      c.id = M.uid(); c.name = p.name + ' ' + (i + 1);
      c.features.forEach((x) => (x.id = M.uid('f')));
      if (kind === 'linear') { const k = { x: 0, y: 1, z: 2 }[f.axis]; c.pos[k] = r1(c.pos[k] + f.dist * i, 3); }
      else {
        const full = Math.abs(f.angle) >= 359.99;
        const a = THREE.MathUtils.degToRad((f.angle / (full ? n : n - 1)) * i);
        const ax = new THREE.Vector3(f.axis === 'x' ? 1 : 0, f.axis === 'y' ? 1 : 0, f.axis === 'z' ? 1 : 0);
        const center = f.axis === 'y' ? new THREE.Vector3(f.cx, 0, f.cz) : f.axis === 'x' ? new THREE.Vector3(0, f.cz, f.cx) : new THREE.Vector3(f.cx, f.cz, 0);
        const q = new THREE.Quaternion().setFromAxisAngle(ax, a);
        const pos = new THREE.Vector3(...p.pos).sub(center).applyQuaternion(q).add(center);
        const oq = new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.rot.map(THREE.MathUtils.degToRad)));
        const e = new THREE.Euler().setFromQuaternion(q.clone().multiply(oq));
        c.pos = pos.toArray().map((v) => r1(v, 3));
        c.rot = [e.x, e.y, e.z].map((v) => r1(THREE.MathUtils.radToDeg(v), 3));
      }
      out.push(c);
    }
  });
  S.parts.push(...out);
  commit(kind === 'linear' ? 'תבנית קווית' : 'תבנית מעגלית');
}
function bake(o) {
  // הגאומטריה בעולם → גוף מיובא חדש ממורכז
  o.updateMatrixWorld(true);
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  return g;
}
function booleanOp(op) {
  if (!needSel(2)) return;
  const [a, ...rest] = selParts();
  try {
    let g = bake(objs.get(a.id));
    rest.forEach((p) => { g = M.boolean(g, bake(objs.get(p.id)), op); });
    const pos = g.getAttribute('position');
    if (!pos || pos.count < 3) { toast('התוצאה ריקה: החלקים לא חופפים.', 'warn'); return; }
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    const id = M.uid('m');
    meshes.set(id, new Float32Array(g.getAttribute('position').array));
    const names = { union: 'איחוד', subtract: 'חיסור', intersect: 'חיתוך' };
    const p = M.newPart('mesh', { name: a.name + ' · ' + names[op], meshId: id, color: a.color, material: a.material, pos: c.toArray().map((v) => r1(v, 3)) });
    S.parts = S.parts.filter((x) => !S.sel.includes(x.id));
    S.parts.push(p); S.sel = [p.id];
    commit(names[op] + ' של ' + (rest.length + 1) + ' חלקים');
  } catch (e) { console.error(e); toast('הפעולה נכשלה: ' + e.message, 'err'); }
}
async function shell() {
  if (!needSel()) return;
  const p = selParts()[0];
  if (!['box', 'cylinder'].includes(p.kind)) return toast('קליפה זמינה לתיבה ולגליל. לגוף אחר: חיסור של גוף קטן ממנו.', 'warn');
  const f = await ask('קליפה — הפיכת החלק לחלול', [['t', 'עובי דופן (מ״מ)', 3, 'number'], ['open', 'פתוח מלמעלה', true, 'checkbox']]);
  if (!f) return;
  p.features = p.features.filter((x) => x.type !== 'shell');
  p.features.push({ id: M.uid('f'), type: 'shell', t: f.t, open: f.open });
  commit('קליפה');
}
function del() {
  if (!needSel()) return;
  const n = S.sel.length;
  S.parts = S.parts.filter((p) => !S.sel.includes(p.id));
  S.sel = [];
  commit('נמחקו ' + n + ' חלקים');
}
function toggleHide() {
  if (!needSel()) return;
  const v = !selParts().every((p) => p.visible === false);
  selParts().forEach((p) => (p.visible = !v));
  commit(v ? 'הסתרה' : 'הצגה');
}

/* ---------- הרכבה ---------- */
function alignTo(axes) {
  if (!needSel(2)) return;
  const ref = S.sel[S.sel.length - 1];
  const rb = new THREE.Box3().setFromObject(objs.get(ref)), rc = rb.getCenter(new THREE.Vector3());
  S.sel.filter((id) => id !== ref).forEach((id) => {
    const o = objs.get(id), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
    if (axes.includes('x')) o.position.x += rc.x - c.x;
    if (axes.includes('y')) o.position.y += rc.y - c.y;
    if (axes.includes('z')) o.position.z += rc.z - c.z;
    if (axes === 'on') { o.position.x += rc.x - c.x; o.position.z += rc.z - c.z; o.position.y += rb.max.y - b.min.y; }
    if (axes === 'under') { o.position.x += rc.x - c.x; o.position.z += rc.z - c.z; o.position.y += rb.min.y - b.max.y; }
    o.updateMatrixWorld(true); writeBack(o);
  });
  commit(axes === 'on' ? 'הנחה מעל' : axes === 'under' ? 'הנחה מתחת' : 'מרכוז ' + axes.toUpperCase());
}
function toFloor() {
  const list = S.sel.length ? selParts() : visibleParts();
  list.forEach((p) => { const o = objs.get(p.id), b = new THREE.Box3().setFromObject(o); o.position.y -= b.min.y; o.updateMatrixWorld(true); writeBack(o); });
  commit('הנחה על הרצפה');
}
const explodeDirs = new Map();
let explodeSize = 0;
function setExplode(v) {
  if (v > 0 && S.explode === 0) {
    explodeDirs.clear();
    S.explode = 0; S.parts.forEach((p) => place(objs.get(p.id), p));
    const all = sceneBox(), c = all.getCenter(new THREE.Vector3());
    explodeSize = all.getSize(new THREE.Vector3()).length() * 0.6;
    S.parts.forEach((p) => {
      const pc = new THREE.Box3().setFromObject(objs.get(p.id)).getCenter(new THREE.Vector3());
      const d = pc.sub(c);
      explodeDirs.set(p.id, d.lengthSq() < 1e-6 ? new THREE.Vector3(0, 1, 0) : d.normalize());
    });
  }
  S.explode = v;
  S.parts.forEach((p) => { const o = objs.get(p.id); if (o) place(o, p); });
  highlight();
}
function checkInterference() {
  clearFx();
  const list = visibleParts().map((p) => objs.get(p.id));
  if (list.length < 2) return toast('צריך לפחות שני חלקים גלויים.', 'warn');
  const res = Lab.interferences(list, { exact: true, boolean: M.boolean });
  list.forEach((o) => o.material.emissive.set(0));
  res.forEach(({ a, b }) => { [a, b].forEach((i) => { list[i].material.emissive.set(0xdc2626); list[i].material.emissiveIntensity = 0.45; }); });
  const name = (i) => h(list[i].userData.name);
  labResult(`<h4>בדיקת התנגשויות</h4>${res.length ? `<p class="bad">נמצאו ${res.length} התנגשויות (החלקים צבועים באדום):</p><ul>${res.map((r) => `<li>${name(r.a)} ↔ ${name(r.b)} <span class="muted">${r.volume ? 'נפח חפיפה ' + Lab.fmt(r.volume) + ' מ״מ³, ' : ''}בתחום ${r1(r.overlap.x, 1)}×${r1(r.overlap.y, 1)}×${r1(r.overlap.z, 1)} מ״מ</span></li>`).join('')}</ul>` : '<p class="ok">אין התנגשויות בין החלקים. נגיעה בלבד לא נחשבת התנגשות.</p>'}`);
  setTimeout(() => highlight(), 6000);
}

/* ---------- מעבדה ---------- */
function labResult(html) {
  $('#labOut').innerHTML = html;
  sideTab('lab');
}
function labItems() {
  const list = S.sel.length ? selParts() : visibleParts();
  return list.filter((p) => p.visible !== false).map((p) => ({ part: p, mesh: objs.get(p.id), material: p.material }));
}
function massReport() {
  const items = labItems();
  if (!items.length) return toast('אין חלקים לבדיקה.', 'warn');
  let M0 = 0, V = 0, A = 0;
  const com = new THREE.Vector3();
  const rows = items.map(({ part, mesh, material }) => {
    const p = Lab.massProps(mesh, material);
    M0 += p.mass; V += p.volume; A += p.area; com.addScaledVector(p.com, p.mass);
    return `<tr><td>${h(part.name)}</td><td>${h(p.material.name)}</td><td>${Lab.fmt(p.volume / 1000)}</td><td>${Lab.fmt(p.mass * 1000)}</td>${p.closed ? '' : '<td class="warn" title="הגוף לא סגור. הערך מקורב.">≈</td>'}</tr>`;
  });
  com.divideScalar(M0 || 1);
  clearFx(); comMarker(com, 0x2563eb);
  labResult(`<h4>תכונות מסה</h4>
    <div class="kpis"><div><b>${Lab.fmt(M0)}</b><span>ק״ג</span></div><div><b>${Lab.fmt(V / 1000)}</b><span>סמ״ק</span></div><div><b>${Lab.fmt(A / 100)}</b><span>סמ״ר שטח</span></div></div>
    <p>מרכז מסה: X ${r1(com.x)} · Y ${r1(com.y)} · Z ${r1(com.z)} מ״מ (הכדור הכחול במודל)</p>
    <table class="tbl"><thead><tr><th>חלק</th><th>חומר</th><th>נפח סמ״ק</th><th>מסה גרם</th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
}
function comMarker(c, color) {
  const r = sceneBox().getSize(new THREE.Vector3()).length() * 0.012 + 1;
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color, depthTest: false }));
  s.position.copy(c); s.renderOrder = 7; fx.add(s);
  return s;
}
function stabilityTest() {
  const items = visibleParts().map((p) => ({ mesh: objs.get(p.id), material: p.material }));
  if (!items.length) return toast('אין חלקים לבדיקה.', 'warn');
  const r = Lab.stability(items);
  if (!r) return;
  clearFx();
  const col = r.inside ? (r.tipAngle > 10 ? 0x16a34a : 0xd97706) : 0xdc2626;
  comMarker(r.com, col);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([r.com, new THREE.Vector3(r.com.x, r.minY, r.com.z)]), new THREE.LineDashedMaterial({ color: col, dashSize: 6, gapSize: 4, depthTest: false }));
  line.computeLineDistances(); line.renderOrder = 7; fx.add(line);
  if (r.hull.length >= 3) {
    const pts = r.hull.map(([x, z]) => new THREE.Vector3(x, r.minY + 0.3, z)); pts.push(pts[0]);
    const hl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, depthTest: false }));
    hl.renderOrder = 7; fx.add(hl);
    const shape = new THREE.Shape(r.hull.map(([x, z]) => new THREE.Vector2(x, -z)));
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.y = r.minY + 0.2; fx.add(fill);
  }
  const verdict = !r.inside ? '<p class="bad big">לא יציב — המערכת תיפול.</p><p>מרכז המסה נמצא מחוץ לשטח התמיכה. הזיזו חלקים כבדים פנימה או הרחיבו את הבסיס.</p>'
    : r.tipAngle < 10 ? `<p class="warn big">יציב, אבל רגיש.</p><p>מספיקה הטיה של ${r1(r.tipAngle, 1)}° כדי להפיל.</p>` : `<p class="ok big">יציב.</p>`;
  labResult(`<h4>בדיקת יציבות</h4>${verdict}
    <div class="kpis"><div><b>${r1(r.tipAngle, 1)}°</b><span>זווית הפלה</span></div><div><b>${Lab.fmt(r.push)}</b><span>ניוטון דחיפה מפילה</span></div><div><b>${Lab.fmt(r.mass)}</b><span>ק״ג</span></div></div>
    <p>מרכז מסה בגובה ${r1(r.height)} מ״מ, ${r1(r.edge)} מ״מ מהשפה הקרובה של הבסיס. השטח הצבוע על הרצפה הוא שטח התמיכה.</p>
    <button type="button" class="btn small" data-act="tilt">הדמיית הטיה</button>`);
  $('[data-act=tilt]').addEventListener('click', () => tiltAnim(r));
}
function tiltAnim(r) {
  // מטים את כל המערכת סביב השפה הקרובה עד זווית ההפלה ומעבר לה
  if (r.hull.length < 2 || !r.inside) return;
  let best = null;
  for (let i = 0; i < r.hull.length; i++) {
    const a = r.hull[i], b = r.hull[(i + 1) % r.hull.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((r.com.x - a[0]) * dx + (r.com.z - a[1]) * dz) / L)) : 0;
    const p = [a[0] + t * dx, a[1] + t * dz], d = Math.hypot(r.com.x - p[0], r.com.z - p[1]);
    if (!best || d < best.d) best = { d, p, axis: new THREE.Vector3(dx, 0, dz).normalize() };
  }
  const pivot = new THREE.Vector3(best.p[0], r.minY, best.p[1]);
  const out = new THREE.Vector3(best.p[0] - r.com.x, 0, best.p[1] - r.com.z).normalize();
  const axis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), out).normalize();
  const tip = THREE.MathUtils.degToRad(r.tipAngle);
  const start = performance.now();
  const base = S.parts.map((p) => { const o = objs.get(p.id); return [o, o.position.clone(), o.quaternion.clone()]; });
  anim.add(function tilt(t) {
    const k = (t - start) / 2400;
    const ang = k < 0.6 ? tip * (k / 0.6) * 0.98 : k < 0.8 ? tip * 0.98 : k < 1.3 ? tip * (0.98 + (k - 0.8) * 0.2) + (k - 0.8) ** 2 * 6 : null;
    if (ang === null || ang > Math.PI / 2) { anim.delete(tilt); base.forEach(([o, p, q]) => { o.position.copy(p); o.quaternion.copy(q); }); return; }
    const q = new THREE.Quaternion().setFromAxisAngle(axis, ang);
    base.forEach(([o, p, q0]) => { o.position.copy(p).sub(pivot).applyQuaternion(q).add(pivot); o.quaternion.copy(q).multiply(q0); });
  });
}
let heatSaved = null;
function restoreHeat() {
  if (!heatSaved) return;
  const { obj, geo, mat } = heatSaved;
  obj.geometry.disposeBoundsTree?.(); obj.geometry.dispose(); obj.material.dispose();
  obj.geometry = geo; obj.material = mat; obj.children[0].visible = true;
  heatSaved = null;
}
async function loadTest() {
  if (!needSel()) return;
  const part = selParts()[0];
  const f = await ask('בדיקת עומס — ' + part.name, [
    ['force', 'כוח (ניוטון). 10 ניוטון ≈ 1 ק״ג', 1000, 'number'],
    ['mode', 'איך החלק מוחזק', 'cantilever', 'select', [['cantilever', 'קצה אחד מקובע, הכוח בקצה השני'], ['simple', 'שתי תמיכות בקצוות, הכוח באמצע']]],
    ['fix', 'איזה קצה מקובע (בקצה אחד)', 'min', 'select', [['min', 'הקצה השמאלי / התחתון / האחורי'], ['max', 'הקצה הימני / העליון / הקדמי']]]
  ], 'החישוב מניח שהחלק הוא קורה לאורך הציר הארוך שלו. זו הערכה הנדסית, לא ניתוח אלמנטים סופיים.');
  if (!f) return;
  clearFx();
  tc.detach();
  const o = objs.get(part.id);
  const r = Lab.beam(o, part.material, { force: f.force, mode: f.mode });
  const flip = f.mode !== 'simple' && f.fix === 'max';
  // מפת מאמצים וצורת העיוות
  const geo = o.geometry, pos = geo.getAttribute('position');
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', pos.clone());
  g2.setAttribute('normal', geo.getAttribute('normal').clone());
  const colors = new Float32Array(pos.count * 3), base = pos.array.slice();
  o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert();
  const ai = { x: 0, y: 1, z: 2 }[r.axis], li = { x: 0, y: 1, z: 2 }[r.hAxis];
  const lo = r.box.min.getComponent(ai), L = r.L;
  const v = new THREE.Vector3(), c = new THREE.Color();
  const tAt = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
    const t0 = (v.getComponent(ai) - lo) / L, t = flip ? 1 - t0 : t0;
    tAt[i] = t;
    // מאמץ כפוף גדל עם המרחק מהציר הניטרלי
    const mid = (r.box.min.getComponent(li) + r.box.max.getComponent(li)) / 2;
    const fib = Math.abs(v.getComponent(li) - mid) / (r.h / 2 || 1);
    Lab.heat(r.stressAt(Math.max(0, Math.min(1, t))) * (0.3 + 0.7 * fib), c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g2.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  heatSaved = { obj: o, geo, mat: o.material };
  o.geometry = g2;
  o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, clippingPlanes: clipOn ? [clip] : [] });
  o.children[0].visible = false;
  // עיוות מוגזם כדי שיהיה אפשר לראות
  const show = Math.min(L * 0.08, Math.max(r.delta * 1, L * 0.03));
  const scaleUp = r.delta > 0 ? show / r.delta : 0;
  const dirW = new THREE.Vector3(); dirW.setComponent(li, -1);
  const dirL = dirW.clone().transformDirection(inv).multiplyScalar(r.delta * scaleUp);
  const arrowAt = new THREE.Vector3(); arrowAt.copy(r.box.getCenter(new THREE.Vector3()));
  arrowAt.setComponent(ai, f.mode === 'simple' ? lo + L / 2 : flip ? lo : lo + L);
  arrowAt.setComponent(li, r.box.max.getComponent(li) + L * 0.18);
  const arrow = new THREE.ArrowHelper(dirW, arrowAt, L * 0.16, 0xdc2626, L * 0.05, L * 0.03); fx.add(arrow);
  // סימון קיבוע
  const fixW = r.box.getSize(new THREE.Vector3()).multiplyScalar(1.15); fixW.setComponent(ai, Math.max(L * 0.02, 2));
  const fixes = f.mode === 'simple' ? [lo, lo + L] : [flip ? lo + L : lo];
  fixes.forEach((x) => { const b = new THREE.Mesh(new THREE.BoxGeometry(fixW.x, fixW.y, fixW.z), new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35, depthWrite: false })); const cc = r.box.getCenter(new THREE.Vector3()); cc.setComponent(ai, x); b.position.copy(cc); fx.add(b); });
  const start = performance.now();
  anim.add(function bend(t) {
    if (!heatSaved || o.geometry !== g2) { anim.delete(bend); return; }
    const k = (Math.sin((t - start) / 450) + 1) / 2;
    for (let i = 0; i < pos.count; i++) {
      const s = r.shapeAt(Math.max(0, Math.min(1, tAt[i]))) * k;
      g2.attributes.position.array[i * 3] = base[i * 3] + dirL.x * s;
      g2.attributes.position.array[i * 3 + 1] = base[i * 3 + 1] + dirL.y * s;
      g2.attributes.position.array[i * 3 + 2] = base[i * 3 + 2] + dirL.z * s;
    }
    g2.attributes.position.needsUpdate = true;
  });
  const vtxt = { pass: '<p class="ok big">עובר — מקדם בטיחות טוב.</p>', marginal: '<p class="warn big">גבולי — יחזיק, אבל בלי מרווח בטיחות מספיק.</p>', fail: '<p class="bad big">נכשל — החומר ייכנע או יישבר.</p>' }[r.verdict];
  labResult(`<h4>בדיקת עומס — ${h(part.name)}</h4>${vtxt}
    <div class="kpis"><div><b>${Lab.fmt(r.vm)}</b><span>מאמץ מרבי MPa</span></div><div><b>${Lab.fmt(r.n, 2)}</b><span>מקדם בטיחות</span></div><div><b>${Lab.fmt(r.delta, 2)}</b><span>שקיעה מ״מ</span></div></div>
    <ul class="facts"><li>חומר: ${h(r.material.name)}, חוזק כניעה ${r.material.sy} MPa</li><li>אורך הקורה ${r1(r.L)} מ״מ לאורך ${r.axis.toUpperCase()}, חתך ${r1(r.b)}×${r1(r.h)} מ״מ${r.fill < 0.95 ? `, מילוי ${Math.round(r.fill * 100)}%` : ''}</li>
    <li>כוח ${Lab.fmt(r.F)} N + משקל עצמי ${Lab.fmt(r.weight, 2)} N</li><li>כוח מרבי למקדם בטיחות 2: כ-${Lab.fmt(r.maxForce)} N (≈${Lab.fmt(r.maxForce / Lab.G)} ק״ג)</li></ul>
    <div class="legend"><span>מאמץ נמוך</span><i></i><span>המאמץ הגבוה בחלק</span></div>
    <p class="note">הצבעים מראים איפה המאמץ גבוה. העיוות מוגזם כדי שיהיה אפשר לראות אותו. זו הערכה לפי נוסחת קורה, לא ניתוח אלמנטים סופיים: לפני ייצור כדאי לאמת בבדיקה אמיתית או ב-SolidWorks Simulation.</p>`);
}
async function dropTest() {
  const items = labItems();
  if (!items.length) return toast('אין חלקים לבדיקה.', 'warn');
  const f = await ask('בדיקת נפילה', [['h', 'גובה נפילה (מ״מ)', 1000, 'number'], ['surface', 'משטח', 'concrete', 'select', Object.entries(Lab.SURFACES).map(([k, v]) => [k, v.name])]], S.sel.length ? 'נבדקים החלקים שנבחרו.' : 'נבדקת כל המערכת. כדי לבדוק חלק אחד, בחרו אותו קודם.');
  if (!f) return;
  clearFx();
  let mass = 0, matKey = items[0].material;
  const big = items.map((it) => Lab.massProps(it.mesh, it.material)).reduce((a, b) => { mass += b.mass; return !a || b.mass > a.mass ? b : a; }, null);
  matKey = Object.keys(Lab.MATERIALS).find((k) => Lab.MATERIALS[k] === big.material) || matKey;
  const r = Lab.drop(mass, matKey, f.h, f.surface);
  // הנפשה
  const objsList = items.map((i) => i.mesh);
  const box = new THREE.Box3(); objsList.forEach((o) => box.expandByObject(o));
  const floor = Math.min(0, box.min.y);
  const base = objsList.map((o) => o.position.clone());
  const lift = f.h;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(box.getSize(new THREE.Vector3()).length() * 3, box.getSize(new THREE.Vector3()).length() * 3), new THREE.MeshStandardMaterial({ color: { concrete: 0x9ca3af, steel: 0x6b7280, wood: 0xa8763e, carpet: 0x7c3aed, rubber: 0x1f2937, foam: 0xfde68a }[f.surface], transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(box.getCenter(new THREE.Vector3()).x, floor - 0.5, box.getCenter(new THREE.Vector3()).z); fx.add(ground);
  let y = lift, vy = 0, last = performance.now(), bounces = 0;
  const g = 9810 * 0.35; // מ״מ/ש² בהאטה כדי שיהיה אפשר לראות
  anim.add(function fall(t) {
    const dt = Math.min(0.033, (t - last) / 1000); last = t;
    vy -= g * dt; y += vy * dt;
    if (y <= 0) { y = 0; vy = -vy * r.e; bounces++; if (bounces > 6 || Math.abs(vy) < 40) { vy = 0; anim.delete(fall); setTimeout(() => objsList.forEach((o, i) => o.position.copy(base[i])), 1200); } }
    objsList.forEach((o, i) => { o.position.copy(base[i]); o.position.y += y - (box.min.y - floor); });
  });
  objsList.forEach((o, i) => { o.position.y = base[i].y + lift; });
  const rv = { low: '<p class="ok big">סיכון נמוך לנזק.</p>', medium: '<p class="warn big">סיכון בינוני — ייתכנו מכות, עיקום או סדקים בפינות.</p>', high: '<p class="bad big">סיכון גבוה לנזק או שבר.</p>' }[r.risk];
  labResult(`<h4>בדיקת נפילה מ-${Lab.fmt(f.h / 10)} ס״מ על ${h(r.surface.name)}</h4>${rv}
    <div class="kpis"><div><b>${Lab.fmt(r.v, 2)}</b><span>מ'/ש' בפגיעה</span></div><div><b>${Lab.fmt(r.gs)}</b><span>תאוצת פגיעה (g)</span></div><div><b>${Lab.fmt(r.Fimp)}</b><span>כוח פגיעה ממוצע N</span></div></div>
    <ul class="facts"><li>מסה ${Lab.fmt(mass, 2)} ק״ג, אנרגיה ${Lab.fmt(r.energy, 2)} ג'אול</li><li>קפיצה ראשונה לגובה של כ-${Lab.fmt(r.bounce / 10)} ס״מ</li>${r.material.brittle ? '<li class="warn">החומר שביר: רגיש במיוחד לנפילות.</li>' : ''}</ul>
    <p class="note">הכוח מחושב לפי מרחק עצירה מקובל לכל משטח. ההנפשה מואטת.</p>`);
}
async function thermalTest() {
  const items = labItems();
  if (!items.length) return toast('אין חלקים לבדיקה.', 'warn');
  const f = await ask('בדיקת חום', [['t0', 'טמפרטורת התחלה (°C)', 20, 'number'], ['t1', 'טמפרטורת עבודה (°C)', 80, 'number']]);
  if (!f) return;
  const dT = f.t1 - f.t0;
  const rows = items.map(({ part, mesh, material }) => {
    const s = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    const r = Lab.thermal(s, material, dT);
    return `<tr><td>${h(part.name)}</td><td>${h(r.material.name)}</td><td>${r1(s.x, 1)} → ${(s.x + r.dx).toFixed(3)}</td><td>${r1(s.y, 1)} → ${(s.y + r.dy).toFixed(3)}</td><td>${r1(s.z, 1)} → ${(s.z + r.dz).toFixed(3)}</td><td>${Lab.fmt(r.stress)}</td></tr>`;
  });
  labResult(`<h4>התפשטות בחום: ${f.t0}°C → ${f.t1}°C</h4>
    <table class="tbl"><thead><tr><th>חלק</th><th>חומר</th><th>X מ״מ</th><th>Y מ״מ</th><th>Z מ״מ</th><th title="אם החלק תפוס משני הצדדים ולא יכול להתארך">מאמץ אם תפוס MPa</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <p class="note">כשמחברים חומרים שונים (למשל פלדה ואלומיניום), ההפרש בהתארכות קובע כמה מרווח צריך להשאיר.</p>`);
}
function floatTest() {
  const items = labItems();
  if (!items.length) return toast('אין חלקים לבדיקה.', 'warn');
  const r = Lab.buoyancy(items);
  labResult(`<h4>בדיקת ציפה במים</h4>${r.floats ? `<p class="ok big">צף.</p><p>כ-${Math.round(r.submerged * 100)}% מהנפח יהיה מתחת למים.</p>` : '<p class="bad big">שוקע.</p>'}
    <div class="kpis"><div><b>${Lab.fmt(r.density)}</b><span>צפיפות ממוצעת ק״ג/מ³</span></div><div><b>${Lab.fmt(r.mass, 2)}</b><span>ק״ג</span></div></div>
    <p class="note">החישוב מניח גוף אטום. חלל פתוח שמתמלא במים משנה את התוצאה.</p>`);
}
async function motionTest() {
  if (!needSel()) return;
  const part = selParts()[0];
  const f = await ask('בדיקת תנועה — ' + part.name, [
    ['type', 'סוג תנועה', 'rotate', 'select', [['rotate', 'סיבוב סביב ציר'], ['slide', 'הזזה הלוך-חזור']]],
    ['axis', 'ציר', 'y', 'select', [['x', 'X'], ['y', 'Y'], ['z', 'Z']]],
    ['speed', 'מהירות (סל״ד, או מ״מ לשנייה בהזזה)', 30, 'number'],
    ['stroke', 'מהלך בהזזה (מ״מ)', 50, 'number']
  ], 'החלק זז בזמן שהמערכת בודקת אם הוא פוגע בחלקים אחרים. התנגשות נצבעת באדום.');
  if (!f) return;
  clearFx();
  const o = objs.get(part.id);
  const others = visibleParts().filter((p) => p.id !== part.id).map((p) => objs.get(p.id));
  const p0 = o.position.clone(), q0 = o.quaternion.clone();
  const ax = new THREE.Vector3(f.axis === 'x' ? 1 : 0, f.axis === 'y' ? 1 : 0, f.axis === 'z' ? 1 : 0);
  const start = performance.now();
  let frame = 0;
  const hits = new Set();
  stopMotion = () => { anim.delete(step); o.position.copy(p0); o.quaternion.copy(q0); o.updateMatrixWorld(true); others.forEach((x) => x.material.emissive.set(0)); stopMotion = null; highlight(); };
  function step(t) {
    const sec = (t - start) / 1000;
    if (f.type === 'rotate') { o.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(ax, sec * (f.speed / 60) * Math.PI * 2)).multiply(q0); }
    else { const per = Math.max(0.2, (2 * f.stroke) / Math.max(f.speed, 1)); o.position.copy(p0).addScaledVector(ax, (f.stroke / 2) * (1 - Math.cos((sec / per) * Math.PI * 2))); }
    o.updateMatrixWorld(true);
    if (frame++ % 6 === 0 && others.length) {
      const res = Lab.interferences([o, ...others], { exact: false }).filter((r) => r.a === 0);
      others.forEach((x) => x.material.emissive.set(0));
      o.material.emissive.set(res.length ? 0xdc2626 : 0x2563eb); o.material.emissiveIntensity = res.length ? 0.5 : 0.2;
      res.forEach((r) => { const x = others[r.b - 1]; x.material.emissive.set(0xdc2626); x.material.emissiveIntensity = 0.45; hits.add(x.userData.name); });
      $('#motionHits').innerHTML = hits.size ? `<span class="bad">פגיעה ב: ${[...hits].map(h).join(', ')}</span>` : '<span class="ok">אין פגיעות עד עכשיו</span>';
    }
  }
  tc.detach();
  anim.add(step);
  labResult(`<h4>בדיקת תנועה — ${h(part.name)}</h4><p>${f.type === 'rotate' ? `סיבוב סביב ${f.axis.toUpperCase()} ב-${f.speed} סל״ד` : `הזזה לאורך ${f.axis.toUpperCase()}, מהלך ${f.stroke} מ״מ`}</p><p id="motionHits"></p><button type="button" class="btn small" data-act="stop-motion">עצירה</button>`);
  $('[data-act=stop-motion]').addEventListener('click', () => stopMotion && stopMotion());
}
let stopMotion = null;
function setSection(on, axis = 'x', t = 0.5) {
  clipOn = on;
  if (on) {
    const b = sceneBox();
    const n = new THREE.Vector3(axis === 'x' ? -1 : 0, axis === 'y' ? -1 : 0, axis === 'z' ? -1 : 0);
    const k = { x: 0, y: 1, z: 2 }[axis];
    const c = b.min.getComponent(k) + (b.max.getComponent(k) - b.min.getComponent(k)) * t;
    clip.set(n, c);
  }
  objs.forEach((o) => { o.material.clippingPlanes = on ? [clip] : []; o.children[0].material.clippingPlanes = on ? [clip] : []; o.material.needsUpdate = true; });
}

/* ---------- ייבוא ---------- */
const extOf = (n) => n.split('.').pop().toLowerCase();
const baseName = (n) => n.replace(/\.[^.]+$/, '');
function addMeshPart(name, positions, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  const arr = positions.slice();
  for (let i = 0; i < arr.length; i += 3) { arr[i] -= c.x; arr[i + 1] -= c.y; arr[i + 2] -= c.z; }
  const id = M.uid('m');
  meshes.set(id, arr);
  const p = M.newPart('mesh', { name, meshId: id, color: extra.color || PALETTE[S.parts.length % PALETTE.length], pos: c.toArray().map((v) => r1(v, 3)), ...extra });
  S.parts.push(p);
  return p;
}
function geoPositions(geo, matrix) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  if (matrix) g.applyMatrix4(matrix);
  return new Float32Array(g.getAttribute('position').array);
}
let occtPromise = null;
const OCCT_URL = new URL('../vendor/occt/', import.meta.url).href;
function loadOcct() {
  if (occtPromise) return occtPromise;
  occtPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = OCCT_URL + 'occt-import-js.js';
    s.onload = () => window.occtimportjs({ locateFile: (f) => OCCT_URL + f }).then(res, rej);
    s.onerror = () => { occtPromise = null; rej(new Error('לא הצלחתי לטעון את קורא ה-STEP.')); };
    document.head.appendChild(s);
  });
  return occtPromise;
}
async function importFiles(files) {
  files = [...files];
  if (!files.length) return;
  const busy = progress('פותח ' + files.length + ' קבצים…');
  const byName = new Map(files.map((f) => [f.name.toLowerCase(), f]));
  const used = new Set();
  const notes = [];
  let added = 0;
  const before = S.parts.length;
  try {
    // מכלולים קודם, כדי שקבצי החלקים שלהם לא ייפתחו פעמיים
    const order = files.slice().sort((a, b) => (extOf(b.name) === 'sldasm') - (extOf(a.name) === 'sldasm'));
    for (const file of order) {
      if (used.has(file.name.toLowerCase())) continue;
      const ext = extOf(file.name);
      try {
        if (ext === 'harat' || ext === 'json') { await openProject(file); continue; }
        if (['sldprt', 'sldasm', 'slddrw'].includes(ext)) {
          const { readSolidWorks } = await import('./solidworks.js');
          const resolve = async (n) => { const f = byName.get(String(n).toLowerCase()); if (!f) return null; used.add(f.name.toLowerCase()); return new Uint8Array(await f.arrayBuffer()); };
          const r = await readSolidWorks(file.name, new Uint8Array(await file.arrayBuffer()), resolve);
          notes.push(...r.notes);
          if (r.kind === 'drawing') { notes.push(file.name + ': קובץ שרטוט (SLDDRW) — אין בו גוף תלת-ממדי. פתחו את קבצי החלק או המכלול.'); continue; }
          r.components.forEach((c) => {
            if (!c.positions || !c.positions.length) return;
            addMeshPart(c.instance || c.name, c.positions, { visible: !c.hidden });
            added++;
          });
          if (r.preview && !r.components.some((c) => c.positions)) showPreview(file.name, r.preview);
        } else if (ext === 'stl') {
          const geo = new STLLoader().parse(await file.arrayBuffer());
          addMeshPart(baseName(file.name), geoPositions(geo)); added++;
        } else if (ext === 'obj') {
          const obj = new OBJLoader().parse(await file.text());
          obj.updateMatrixWorld(true);
          obj.traverse((m) => { if (m.isMesh) { addMeshPart(m.name || baseName(file.name), geoPositions(m.geometry, m.matrixWorld)); added++; } });
        } else if (ext === 'glb' || ext === 'gltf') {
          const buf = await file.arrayBuffer();
          const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej));
          gltf.scene.updateMatrixWorld(true);
          const mm = new THREE.Matrix4().makeScale(1000, 1000, 1000);
          gltf.scene.traverse((m) => { if (m.isMesh) { addMeshPart(m.name || baseName(file.name), geoPositions(m.geometry, mm.clone().multiply(m.matrixWorld))); added++; } });
        } else if (['step', 'stp', 'iges', 'igs'].includes(ext)) {
          busy.text('טוען קורא STEP (בפעם הראשונה זה לוקח כמה שניות)…');
          const occt = await loadOcct();
          const params = { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.002, angularDeflection: 0.4 };
          const data = new Uint8Array(await file.arrayBuffer());
          const res = ext.startsWith('i') ? occt.ReadIgesFile(data, params) : occt.ReadStepFile(data, params);
          if (!res || !res.success) throw new Error('הקובץ לא נקרא. ודאו שזה STEP/IGES תקין.');
          res.meshes.forEach((src, i) => {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(src.attributes.position.array, 3));
            if (src.index) geo.setIndex(Array.from(src.index.array));
            const color = src.color ? '#' + new THREE.Color(src.color[0], src.color[1], src.color[2]).getHexString() : undefined;
            addMeshPart(src.name || baseName(file.name) + (res.meshes.length > 1 ? ' ' + (i + 1) : ''), geoPositions(geo), color ? { color } : {});
            added++;
          });
        } else notes.push(file.name + ': סוג קובץ לא נתמך.');
      } catch (e) { console.error(e); notes.push(file.name + ': ' + e.message); }
    }
  } finally { busy.done(); }
  if (S.parts.length > before) {
    S.sel = S.parts.slice(before).map((p) => p.id);
    commit('ייבוא ' + added + ' חלקים');
    fit([1, 0.8, 1.1]);
    S.sel = []; highlight(); renderTree();
  }
  if (!added && !notes.length) notes.push('לא נמצאו גופים תלת-ממדיים בקבצים.');
  if (notes.length) toast(notes.join(' · '), added ? '' : 'warn');
  else if (added) toast('נפתחו ' + added + ' חלקים. בחרו חלק כדי לערוך אותו.');
}
function showPreview(name, blob) {
  const url = URL.createObjectURL(blob);
  labResult(`<h4>${h(name)}</h4><p>לקובץ אין רשת תלת-ממד שמורה, אז מוצגת תמונת התצוגה שלו:</p><img class="preview" src="${url}" alt="תמונת תצוגה של ${h(name)}"><p class="note">כדי לקבל את הגוף: שמרו אותו ב-SolidWorks 2015 ומעלה, או ייצאו STEP.</p>`);
}

/* ---------- פרויקט ---------- */
function b64(arr) { const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); }
function projectJSON() {
  const used = new Set(S.parts.filter((p) => p.meshId).map((p) => p.meshId));
  const m = {}; used.forEach((id) => { if (meshes.has(id)) m[id] = b64(meshes.get(id)); });
  return JSON.stringify({ app: 'harat-cad', version: 1, name: S.name, parts: S.parts, meshes: m });
}
async function openProject(file) {
  const d = JSON.parse(await file.text());
  if (d.app !== 'harat-cad') throw new Error('זה לא קובץ פרויקט של חרט.');
  Object.entries(d.meshes || {}).forEach(([id, s]) => meshes.set(id, unb64(s)));
  S.parts = d.parts || []; S.name = d.name || baseName(file.name); S.sel = [];
  $('#projName').value = S.name;
  commit('נפתח הפרויקט ' + S.name);
  fit([1, 0.8, 1.1]);
}
async function newProject() {
  if (S.parts.length && !(await confirmBox('להתחיל פרויקט חדש? הפרויקט הנוכחי יימחק מהדפדפן. אם תרצו לשמור אותו, הורידו קודם קובץ פרויקט.'))) return;
  S.parts = []; S.sel = []; S.name = 'פרויקט חדש'; $('#projName').value = S.name;
  meshes.clear(); clearFx(); setSection(false);
  commit('פרויקט חדש');
}

/* ---------- דוגמה ---------- */
function demo() {
  S.parts = []; S.sel = []; meshes.clear(); clearFx();
  const add = (kind, name, params, pos, extra = {}) => { const p = M.newPart(kind, { name, params, ...extra }); p.pos = pos; S.parts.push(p); return p; };
  add('plate', 'פלטת בסיס', { w: 320, d: 200, t: 12, hd: 11, m: 18, nx: 2, nz: 2 }, [0, 6, 0], { color: '#6b7a90' });
  const col = add('rhs', 'עמוד', { l: 260, w: 50, h: 50, t: 4 }, [-100, 142, 0], { color: '#5b8def' });
  col.rot = [0, 0, 90];
  add('rhs', 'זרוע', { l: 240, w: 40, h: 40, t: 3 }, [-5, 292, 0], { color: '#5b8def', material: 'aluminum' });
  add('box', 'תושבת מנוע', { w: 80, h: 60, d: 90, r: 3 }, [80, 42, 0], { color: '#9aa7b8' }).features.push({ id: M.uid('f'), type: 'hole', p: [0, 30, 0], n: [0, 1, 0], d: 22, depth: 0 });
  add('cylinder', 'מנוע', { r: 32, h: 90 }, [80, 117, 0], { color: '#2bb673' });
  add('shaft', 'ציר', { d1: 16, l1: 30, d2: 12, l2: 20, d3: 0, l3: 0 }, [80, 187, 0], { color: '#c9d1da', material: 'steel45' });
  add('gear', 'גלגל שיניים', { z: 24, m: 2, b: 12, bore: 12.2 }, [80, 190, 0], { color: '#e0b13b', material: 'brass' });
  [[-142, -82], [142, -82], [-142, 82], [142, 82]].forEach(([x, z], i) => add('bolt', 'בורג ' + (i + 1), { d: 10, l: 20 }, [x, 12, z], { color: '#3f4856', material: 'stainless' }));
  S.name = 'דוגמה: מתקן עם זרוע'; $('#projName').value = S.name;
  commit('נטענה דוגמה');
  // הצמדות פשוטות: הכול על הבסיס
  const box = (id) => new THREE.Box3().setFromObject(objs.get(id));
  const base = box(S.parts[0].id);
  const onTop = (p, y) => { const o = objs.get(p.id), b = box(p.id); o.position.y += y - b.min.y; o.updateMatrixWorld(true); writeBack(o); };
  onTop(S.parts[1], base.max.y); onTop(S.parts[3], base.max.y);
  onTop(S.parts[2], box(S.parts[1].id).max.y);
  onTop(S.parts[4], box(S.parts[3].id).max.y);
  onTop(S.parts[5], box(S.parts[4].id).max.y);
  onTop(S.parts[6], box(S.parts[5].id).max.y - 16);
  S.parts.filter((p) => p.kind === 'bolt').forEach((p) => onTop(p, base.max.y - 21)); // ראש הבורג על הפלטה
  commit('הצמדות בדוגמה');
  fit([1, 0.8, 1.1]);
  toast('זו מערכת לדוגמה. נסו: בחירת הזרוע ← מעבדה ← עומס, או מעבדה ← יציבות.');
}

/* ---------- שרטוטים וייצוא ---------- */
function exportTargets(scope) {
  // scope: 'sel' | 'all'
  const list = scope === 'sel' ? selParts() : visibleParts();
  return list.map((p) => ({ part: p, mesh: objs.get(p.id) }));
}
function localMesh(part) {
  // החלק בכיוון שלו (בלי הזזה וסיבוב במכלול) — לשרטוט ולייצוא של חלק בודד
  const o = objs.get(part.id);
  const m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  m.scale.fromArray(part.scale);
  m.userData.name = part.name;
  m.updateMatrixWorld(true);
  return m;
}
function drawingFor(meshList, info) {
  const tables = X.edgeTables(meshList);
  const keys = ['front', 'top', S.angle === 'third' ? 'right' : 'left', 'iso'];
  const views = keys.map((k) => X.projectView(meshList, k, { hidden: true, tables }));
  const sh = X.sheet(views, { ...info, angle: S.angle });
  return { views, sheet: sh };
}
function partInfo(list) {
  let mass = 0;
  list.forEach(({ part, mesh }) => { mass += Lab.massProps(mesh, part.material).mass; });
  const mats = [...new Set(list.map(({ part }) => Lab.mat(part.material).name))];
  return { mass: Lab.fmt(mass, 3) + ' kg', material: mats.length === 1 ? enMat(list[0].part.material) : 'MIXED' };
}
const enMat = (k) => ({ steel: 'STEEL S235', steel45: 'STEEL C45', stainless: 'AISI 304', aluminum: 'AL 6061-T6', brass: 'BRASS', copper: 'COPPER', titanium: 'TI GR5', castiron: 'CAST IRON', abs: 'ABS', pla: 'PLA', nylon: 'PA6', pom: 'POM', acrylic: 'PMMA', rubber: 'RUBBER', wood: 'OAK', mdf: 'MDF', glass: 'GLASS', concrete: 'CONCRETE' }[k] || String(k).toUpperCase());

let lastDrawing = null;
async function showDrawing(scope) {
  const sel = scope === 'sel';
  if (sel && !needSel()) return;
  const busy = progress('מכין שרטוט…');
  await new Promise((r) => setTimeout(r, 30));
  try {
    let list, title;
    if (sel && S.sel.length === 1) { const p = selParts()[0]; list = [{ part: p, mesh: localMesh(p) }]; title = p.name; }
    else { list = exportTargets(sel ? 'sel' : 'all'); title = S.name; }
    if (!list.length) return toast('אין חלקים לשרטוט.', 'warn');
    const d = drawingFor(list.map((x) => x.mesh), { title, ...partInfo(list) });
    lastDrawing = { ...d, title, list };
    const dlg = $('#drawDlg');
    $('#drawTitle').textContent = 'שרטוט — ' + title;
    $('#drawSvg').innerHTML = X.toSVG(d.sheet.prims, d.sheet.W, d.sheet.H);
    $('#drawScale').textContent = 'קנה מידה ' + d.sheet.scaleText + ' · ' + (S.angle === 'third' ? 'הטלה שלישית (ANSI)' : 'הטלה ראשונה (ISO)');
    dlg.showModal();
  } finally { busy.done(); }
}
function download(name, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function drawingFiles(title, d) {
  const base = X.safeName(title);
  const out = [{ name: base + '_sheet_A3.dxf', data: X.toDXF(d.sheet.prims) }, { name: base + '_sheet_A3.svg', data: X.toSVG(d.sheet.prims, d.sheet.W, d.sheet.H) }];
  d.views.filter((v) => v.key !== 'iso').forEach((v) => out.push({ name: `${base}_${v.key}.dxf`, data: X.toDXF(X.viewPrims(v)) }));
  return out;
}
async function exportPart(fmt, scope = 'sel') {
  if (scope === 'sel' && !S.sel.length) scope = 'all';
  const list = exportTargets(scope);
  if (!list.length) return toast('אין חלקים לייצוא.', 'warn');
  const name = X.safeName(list.length === 1 ? list[0].part.name : S.name);
  if (fmt === 'stl') download(name + '.stl', X.toSTL(list.map((x) => x.mesh), name));
  if (fmt === 'obj') download(name + '.obj', X.toOBJ(list.map((x) => { x.mesh.userData.name = x.part.name; return x.mesh; })), 'text/plain');
  if (fmt === 'step') download(name + '.step', X.toSTEP(list.map((x) => ({ name: x.part.name, mesh: x.mesh })), name), 'application/step');
  if (fmt === 'glb') {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const g = new THREE.Group(); g.scale.setScalar(0.001);
    list.forEach(({ part, mesh }) => { const m = new THREE.Mesh(mesh.geometry, new THREE.MeshStandardMaterial({ color: part.color, metalness: Lab.mat(part.material).metal * 0.6, roughness: 0.45 })); m.name = part.name; m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); g.add(m); });
    const buf = await new GLTFExporter().parseAsync(g, { binary: true });
    download(name + '.glb', buf, 'model/gltf-binary');
  }
  if (fmt === 'dxf') {
    const busy = progress('מכין מבטים…');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const one = list.length === 1;
      const meshesL = one ? [localMesh(list[0].part)] : list.map((x) => x.mesh);
      const d = drawingFor(meshesL, { title: one ? list[0].part.name : S.name, ...partInfo(list) });
      download(name + '_drawings.zip', X.zip(drawingFiles(one ? list[0].part.name : S.name, d)));
    } finally { busy.done(); }
  }
  toast('הקובץ ירד. SolidWorks פותח אותו דרך File ← Open.');
}
async function exportPackage() {
  const parts = visibleParts();
  if (!parts.length) return toast('אין חלקים לייצוא.', 'warn');
  const busy = progress('מכין חבילה לכל החלקים…');
  await new Promise((r) => setTimeout(r, 30));
  try {
    const files = [];
    const seen = new Map();
    const uniq = (n) => { const k = n.toLowerCase(); const c = (seen.get(k) || 0) + 1; seen.set(k, c); return c > 1 ? n + '_' + c : n; };
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      busy.text(`חלק ${i + 1} מתוך ${parts.length}: ${p.name}`);
      await new Promise((r) => setTimeout(r, 0));
      const n = uniq(X.safeName(p.name));
      const lm = localMesh(p);
      files.push({ name: `parts/${n}/${n}.step`, data: X.toSTEP([{ name: p.name, mesh: lm }], n) });
      files.push({ name: `parts/${n}/${n}.stl`, data: X.toSTL([lm], n) });
      const d = drawingFor([lm], { title: p.name, ...partInfo([{ part: p, mesh: lm }]) });
      drawingFiles(n, d).forEach((f) => files.push({ name: `parts/${n}/${f.name}`, data: f.data }));
    }
    busy.text('מכלול…');
    await new Promise((r) => setTimeout(r, 0));
    const all = parts.map((p) => ({ part: p, mesh: objs.get(p.id) }));
    const an = X.safeName(S.name);
    files.push({ name: `assembly/${an}.step`, data: X.toSTEP(all.map((x) => ({ name: x.part.name, mesh: x.mesh })), an) });
    files.push({ name: `assembly/${an}.stl`, data: X.toSTL(all.map((x) => x.mesh), an) });
    const d = drawingFor(all.map((x) => x.mesh), { title: S.name, ...partInfo(all) });
    drawingFiles(an, d).forEach((f) => files.push({ name: `assembly/${f.name}`, data: f.data }));
    files.push({ name: `${an}.harat`, data: projectJSON() });
    files.push({ name: 'BOM.csv', data: '\ufeff' + bomCSV(all) });
    files.push({ name: 'README.txt', data: readme() });
    download(an + '_package.zip', X.zip(files));
    toast('החבילה ירדה: STEP, STL ושרטוטי DXF (חזית, על, צד וגיליון A3) לכל חלק ולמכלול.');
  } finally { busy.done(); }
}
function bomCSV(all) {
  const rows = [['#', 'name', 'type', 'material', 'qty', 'mass_g', 'size_mm']];
  const groups = new Map();
  all.forEach(({ part, mesh }) => {
    const key = part.kind === 'mesh' ? part.name : part.kind + JSON.stringify(part.params) + part.material;
    const g = groups.get(key) || { part, mesh, qty: 0 };
    g.qty++; groups.set(key, g);
  });
  let i = 1;
  groups.forEach(({ part, mesh, qty }) => {
    const p = Lab.massProps(mesh, part.material), s = p.size;
    rows.push([i++, part.name, M.KINDS[part.kind]?.label || part.kind, Lab.mat(part.material).name, qty, Lab.fmt(p.mass * 1000), `${r1(s.x, 1)}x${r1(s.y, 1)}x${r1(s.z, 1)}`]);
  });
  return rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
const readme = () => `Harat CAD export - ${new Date().toISOString().slice(0, 10)}
Units: millimetres.

Opening in SolidWorks:
- *.step : File > Open > STEP. The body is a faceted (triangle) body. SolidWorks imports it as a solid or surface body that you can measure, mate and use in assemblies.
- *_front.dxf / *_top.dxf / *_right.dxf (or _left) : each view at 1:1 scale. File > Open > DXF > "Import to new part as 2D sketch" or "Create new drawing".
- *_sheet_A3.dxf : the full A3 sheet with three views, an isometric view, dimensions and a title block.
- *.stl : mesh for 3D printing or as a graphics body.
- *.harat : the project file. Open it again in Harat CAD to keep editing.
- BOM.csv : bill of materials.
`;

/* ---------- דיאלוגים ---------- */
function ask(title, fields, note) {
  return new Promise((resolve) => {
    const dlg = $('#askDlg');
    $('#askTitle').textContent = title;
    $('#askNote').textContent = note || '';
    $('#askBody').innerHTML = fields.map(([k, l, d, type, opts]) => type === 'select'
      ? `<label class="field"><span>${l}</span><select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${v === d ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
      : type === 'checkbox' ? `<label class="chk"><input type="checkbox" data-k="${k}" ${d ? 'checked' : ''}> ${l}</label>`
        : `<label class="field"><span>${l}</span><input type="number" step="any" data-k="${k}" value="${d}"></label>`).join('');
    const done = (ok) => {
      dlg.close();
      if (!ok) return resolve(null);
      const out = {};
      $$('[data-k]', dlg).forEach((i) => { out[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.tagName === 'SELECT' ? i.value : +i.value; });
      resolve(out);
    };
    $('#askOk').onclick = () => done(true);
    $('#askCancel').onclick = () => done(false);
    dlg.oncancel = (e) => { e.preventDefault(); done(false); };
    dlg.showModal();
    setTimeout(() => $('#askBody input, #askBody select')?.focus(), 30);
  });
}
function confirmBox(msg) {
  return new Promise((resolve) => {
    const dlg = $('#askDlg');
    $('#askTitle').textContent = 'אישור';
    $('#askNote').textContent = '';
    $('#askBody').innerHTML = `<p>${h(msg)}</p>`;
    $('#askOk').onclick = () => { dlg.close(); resolve(true); };
    $('#askCancel').onclick = () => { dlg.close(); resolve(false); };
    dlg.oncancel = (e) => { e.preventDefault(); dlg.close(); resolve(false); };
    dlg.showModal();
  });
}
function progress(text) {
  const el = $('#busy');
  el.hidden = false; $('#busyText').textContent = text;
  return { text: (t) => ($('#busyText').textContent = t), done: () => (el.hidden = true) };
}

/* ---------- עץ החלקים ---------- */
function renderTree() {
  const list = $('#tree');
  $('#partCount').textContent = S.parts.length;
  if (!S.parts.length) { list.innerHTML = '<li class="muted empty-tree">אין עדיין חלקים.</li>'; return; }
  list.innerHTML = S.parts.map((p) => `<li class="node ${S.sel.includes(p.id) ? 'on' : ''} ${p.visible === false ? 'hid' : ''}" data-id="${p.id}">
    <button type="button" class="eye" data-eye="${p.id}" title="${p.visible === false ? 'הצגה' : 'הסתרה'}" aria-label="${p.visible === false ? 'הצגה' : 'הסתרה'} ${h(p.name)}">${p.visible === false ? '◌' : '●'}</button>
    <span class="swatch" style="background:${h(p.color)}"></span>
    <button type="button" class="nm" data-pick="${p.id}"><span>${h(p.name)}</span><small>${h(M.KINDS[p.kind]?.label || '')} ${h(M.describe(p))}${p.features?.length ? ' · ' + p.features.length + ' פיצ׳רים' : ''}</small></button>
  </li>`).join('');
}
$('#tree').addEventListener('click', (e) => {
  const eye = e.target.closest('[data-eye]');
  if (eye) { const p = partOf(eye.dataset.eye); p.visible = p.visible === false; commit(p.visible ? 'הצגה' : 'הסתרה'); return; }
  const b = e.target.closest('[data-pick]');
  if (!b) return;
  const id = b.dataset.pick;
  if (e.ctrlKey || e.metaKey || e.shiftKey) select(S.sel.includes(id) ? S.sel.filter((x) => x !== id) : [...S.sel, id]);
  else select([id]);
});
$('#tree').addEventListener('dblclick', (e) => { const b = e.target.closest('[data-pick]'); if (b) { select([b.dataset.pick]); fit(); } });

/* ---------- לוח מאפיינים ---------- */
function renderProps() {
  const box = $('#props');
  if (!S.sel.length) {
    box.innerHTML = `<p class="muted">בחרו חלק כדי לראות ולשנות את המידות, המיקום, החומר והצבע שלו.</p>
      <div class="howto"><h4>איך מתחילים</h4><ol><li>בלשונית <b>בנייה</b> לוחצים על סוג חלק, או על <b>שרטוט חדש</b>.</li><li>בוחרים את החלק ומשנים מידות כאן.</li><li>גוררים את החצים במודל כדי להזיז.</li><li>ב<b>מעבדה</b> בודקים חוזק ויציבות.</li><li>ב<b>שרטוט וייצוא</b> מורידים קבצים ל-SolidWorks.</li></ol></div>`;
    return;
  }
  if (S.sel.length > 1) {
    box.innerHTML = `<h3>${S.sel.length} חלקים נבחרו</h3><p class="muted">אפשר להזיז את כולם יחד, למחוק, לשכפל, לאחד או לחסר (עריכה), ולמרכז (הרכבה). החלק האחרון שנבחר הוא חלק הייחוס במרכוז.</p>
      <label class="field"><span>חומר לכולם</span><select data-all="material">${Object.entries(Lab.MATERIALS).map(([k, m]) => `<option value="${k}">${h(m.name)}</option>`).join('')}</select></label>
      <label class="field"><span>צבע לכולם</span><input type="color" data-all="color" value="#9aa7b8"></label>`;
    box.querySelectorAll('[data-all]').forEach((i) => i.addEventListener('change', () => { selParts().forEach((p) => (p[i.dataset.all] = i.value)); commit('שינוי ' + (i.dataset.all === 'color' ? 'צבע' : 'חומר')); }));
    return;
  }
  const p = selParts()[0], K = M.KINDS[p.kind];
  const num = (attr, l, v, step = 'any') => `<label class="field"><span>${l}</span><input type="number" step="${step}" ${attr} value="${r1(v, 3)}"></label>`;
  const o = objs.get(p.id);
  let mp = null;
  try { mp = Lab.massProps(o, p.material); } catch { mp = null; }
  box.innerHTML = `
    <label class="field name-f"><span>שם</span><input type="text" data-name value="${h(p.name)}"></label>
    <p class="kind">${h(K.label)}${p.kind === 'mesh' ? ' — אפשר להזיז, לסובב, לשנות גודל, לקדוח ולחסר' : ''}</p>
    ${K.params.length ? `<h4>מידות (מ״מ)</h4><div class="grid2">${K.params.map(([k, l, d, min, int]) => num(`data-param="${k}" min="${min ?? 0}" data-tip="${h(M.PARAM_TIPS[k] || l)}"`, l, p.params[k] ?? d, int ? 1 : 'any')).join('')}</div>` : ''}
    ${p.kind === 'extrude' || p.kind === 'revolve' ? '<button type="button" class="btn small wide" data-act="edit-sketch">עריכת השרטוט</button>' : ''}
    <h4>מיקום (מ״מ)</h4><div class="grid3">${['X', 'Y', 'Z'].map((a, i) => num(`data-pos="${i}"`, a, p.pos[i])).join('')}</div>
    <h4>סיבוב (מעלות)</h4><div class="grid3">${['X', 'Y', 'Z'].map((a, i) => num(`data-rot="${i}"`, a, p.rot[i])).join('')}</div>
    <div class="rot-quick">${['x', 'y', 'z'].map((a) => `<button type="button" class="chip" data-rot90="${a}">+90° ${a.toUpperCase()}</button>`).join('')}</div>
    <h4>קנה מידה</h4><div class="grid3">${['X', 'Y', 'Z'].map((a, i) => num(`data-scale="${i}"`, a, p.scale[i])).join('')}</div>
    <h4>חומר וצבע</h4>
    <label class="field"><span>חומר</span><select data-material>${Object.entries(Lab.MATERIALS).map(([k, m]) => `<option value="${k}" ${k === p.material ? 'selected' : ''}>${h(m.name)}</option>`).join('')}</select></label>
    <div class="color-row"><input type="color" data-color value="${h(p.color)}" aria-label="צבע"><button type="button" class="chip" data-act="mat-color">צבע לפי החומר</button></div>
    ${p.features.length ? `<h4>פיצ׳רים</h4><ul class="feats">${p.features.map((f, i) => `<li><label class="chk"><input type="checkbox" data-foff="${i}" ${f.off ? '' : 'checked'}> ${M.FEATURE_LABELS[f.type]}</label>
      ${f.type === 'hole' ? `<input type="number" step="any" data-fv="${i}:d" value="${f.d}" title="קוטר" aria-label="קוטר"><input type="number" step="any" data-fv="${i}:depth" value="${f.depth}" title="עומק (0 = עובר)" aria-label="עומק">` : ''}
      ${f.type === 'boss' ? `<input type="number" step="any" data-fv="${i}:d" value="${f.d}" title="קוטר" aria-label="קוטר"><input type="number" step="any" data-fv="${i}:h" value="${f.h}" title="גובה" aria-label="גובה">` : ''}
      ${f.type === 'pocket' ? `<input type="number" step="any" data-fv="${i}:w" value="${f.w}" title="רוחב" aria-label="רוחב"><input type="number" step="any" data-fv="${i}:l" value="${f.l}" title="אורך" aria-label="אורך"><input type="number" step="any" data-fv="${i}:depth" value="${f.depth}" title="עומק" aria-label="עומק">` : ''}
      ${f.type === 'shell' ? `<input type="number" step="any" data-fv="${i}:t" value="${f.t}" title="עובי" aria-label="עובי">` : ''}
      <button type="button" class="x" data-fdel="${i}" aria-label="מחיקת הפיצ׳ר">×</button></li>`).join('')}</ul>` : ''}
    ${mp ? `<div class="mini-mass"><span>${Lab.fmt(mp.mass * 1000)} גרם</span><span>${Lab.fmt(mp.volume / 1000)} סמ״ק</span><span>${r1(mp.size.x, 1)}×${r1(mp.size.y, 1)}×${r1(mp.size.z, 1)}</span></div>` : ''}
    <div class="prop-actions"><button type="button" class="btn small" data-act="dup">שכפול</button><button type="button" class="btn small" data-act="hide">הסתרה</button><button type="button" class="btn small danger" data-act="del">מחיקה</button></div>`;
  const bind = (sel, fn) => box.querySelectorAll(sel).forEach((i) => i.addEventListener('change', () => fn(i)));
  bind('[data-name]', (i) => { p.name = i.value.trim() || p.name; commit('שינוי שם'); });
  bind('[data-param]', (i) => {
    const v = +i.value; if (!Number.isFinite(v)) return toast('צריך להקליד מספר.', 'warn');
    const { params, warns } = M.validateParams(p.kind, { ...p.params, [i.dataset.param]: v });
    p.params = params; commit('שינוי מידה');
    if (warns.length) toast(warns.join(' '), 'warn');
  });
  bind('[data-pos]', (i) => { p.pos[+i.dataset.pos] = +i.value || 0; commit('הזזה'); });
  bind('[data-rot]', (i) => { p.rot[+i.dataset.rot] = +i.value || 0; commit('סיבוב'); });
  bind('[data-scale]', (i) => { p.scale[+i.dataset.scale] = +i.value || 1; commit('קנה מידה'); });
  bind('[data-material]', (i) => { p.material = i.value; commit('חומר: ' + Lab.mat(i.value).name); });
  bind('[data-color]', (i) => { p.color = i.value; commit('צבע'); });
  bind('[data-foff]', (i) => { p.features[+i.dataset.foff].off = !i.checked; commit('פיצ׳ר'); });
  bind('[data-fv]', (i) => { const [k, key] = i.dataset.fv.split(':'); p.features[+k][key] = +i.value; commit('עדכון פיצ׳ר'); });
  box.querySelectorAll('[data-fdel]').forEach((b) => b.addEventListener('click', () => { p.features.splice(+b.dataset.fdel, 1); commit('נמחק פיצ׳ר'); }));
  box.querySelectorAll('[data-rot90]').forEach((b) => b.addEventListener('click', () => {
    const o2 = objs.get(p.id), ax = b.dataset.rot90;
    o2.rotateOnWorldAxis(new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), Math.PI / 2);
    o2.updateMatrixWorld(true); writeBack(o2); commit('סיבוב 90°');
  }));
  box.querySelector('[data-act=mat-color]').addEventListener('click', () => { p.color = Lab.mat(p.material).color; commit('צבע לפי חומר'); });
  box.querySelector('[data-act=dup]').addEventListener('click', () => duplicate());
  box.querySelector('[data-act=hide]').addEventListener('click', () => toggleHide());
  box.querySelector('[data-act=del]').addEventListener('click', () => del());
  box.querySelector('[data-act=edit-sketch]')?.addEventListener('click', () => newSketch(p));
}
function renderPropsLive() {
  const p = selParts()[0]; if (!p) return;
  $$('#props [data-pos]').forEach((i) => (i.value = r1(p.pos[+i.dataset.pos], 3)));
  $$('#props [data-rot]').forEach((i) => (i.value = r1(p.rot[+i.dataset.rot], 3)));
  $$('#props [data-scale]').forEach((i) => (i.value = r1(p.scale[+i.dataset.scale], 4)));
}
function sideTab(k) {
  $$('.side-tabs [data-side]').forEach((b) => b.setAttribute('aria-selected', b.dataset.side === k));
  $$('.side-pane').forEach((p) => (p.hidden = p.dataset.pane !== k));
}

/* ---------- סרגל הכלים ---------- */
function buildRibbon() {
  const groups = {};
  Object.entries(M.KINDS).forEach(([k, v]) => { if (['extrude', 'revolve', 'mesh'].includes(k)) return; (groups[v.group] = groups[v.group] || []).push([k, v.label]); });
  $('#kindButtons').innerHTML = Object.entries(groups).map(([g, list]) => `<div class="rgroup"><div class="rbtns">${list.map(([k, l]) => `<button type="button" class="rbtn" data-kind="${k}">${l}</button>`).join('')}</div><span class="rlabel">${g}</span></div>`).join('');
  $('#labMat').innerHTML = '<option value="">בחירה…</option>' + Object.entries(Lab.MATERIALS).map(([k, m]) => `<option value="${k}">${h(m.name)}</option>`).join('');
}
let cnc = null;
const cncDo = (f) => () => { sideTab('cnc'); if (!cnc) return toast('מודול ה-CNC עדיין נטען.', 'warn'); f(cnc); };
function setPartsOpacity(v) {
  objs.forEach((o) => { const m = o.material; if (v >= 1) { m.transparent = false; m.opacity = 1; m.depthWrite = true; } else { m.transparent = true; m.opacity = v; m.depthWrite = false; } m.needsUpdate = true; });
}
const ACTIONS = {
  about: () => showAbout(), eula: () => showEula(false), license: () => showLicense(),
  download: () => { window.open(DOWNLOAD_URL, '_blank', 'noopener'); toast('ההורדה מתחילה. ההתקנה עדיין לא חתומה דיגיטלית: אם Windows מזהיר, לוחצים More info ואז Run anyway.'); },
  'cnc-plan': cncDo((c) => c.runPlan()), 'cnc-sim': cncDo((c) => c.plan ? c.runSim() : toast('קודם מחשבים מסלול.', 'warn')),
  'cnc-code': cncDo((c) => c.plan ? c.showCode() : toast('קודם מחשבים מסלול.', 'warn')),
  'cnc-sheet': cncDo((c) => c.plan ? c.setupSheet() : toast('קודם מחשבים מסלול.', 'warn')),
  'cnc-send': cncDo((c) => c.plan ? c.send() : toast('קודם מחשבים מסלול, ומומלץ גם להריץ סימולציה.', 'warn')),
  'cnc-tools': cncDo((c) => c.editTools()), 'cnc-settings': cncDo(() => {}),
  sketch: () => newSketch(), import: () => $('#fileIn').click(), demo: () => demo(),
  undo: doUndo, redo: doRedo, dup: () => duplicate(), del, hide: toggleHide,
  'mirror-x': () => mirror('x'), 'mirror-y': () => mirror('y'), 'mirror-z': () => mirror('z'),
  'pat-lin': () => pattern('linear'), 'pat-circ': () => pattern('circular'),
  union: () => booleanOp('union'), subtract: () => booleanOp('subtract'), intersect: () => booleanOp('intersect'), shell,
  'align-x': () => alignTo('x'), 'align-y': () => alignTo('y'), 'align-z': () => alignTo('z'), 'align-xz': () => alignTo('xz'), 'place-on': () => alignTo('on'), 'place-under': () => alignTo('under'), floor: toFloor,
  interf: checkInterference,
  mass: massReport, stab: stabilityTest, load: loadTest, drop: dropTest, therm: thermalTest, float: floatTest, motion: motionTest,
  'lab-clear': () => { if (stopMotion) stopMotion(); clearFx(); setSection(false); $('#sectionOn').checked = false; highlight(); $('#labOut').innerHTML = ''; },
  'draw-sel': () => showDrawing('sel'), 'draw-all': () => showDrawing('all'),
  'x-step': () => exportPart('step'), 'x-stl': () => exportPart('stl'), 'x-obj': () => exportPart('obj'), 'x-glb': () => exportPart('glb'), 'x-dxf': () => exportPart('dxf'), 'x-pack': exportPackage,
  'save-proj': () => download(X.safeName(S.name) + '.harat', projectJSON(), 'application/json'), 'open-proj': () => $('#fileIn').click(), 'new-proj': newProject,
  shot: () => { renderer.render(scene, camera); renderer.domElement.toBlob((b) => download(X.safeName(S.name) + '.png', b)); },
  fit: () => fit(), help: () => $('#helpDlg').showModal()
};
document.addEventListener('click', (e) => {
  const k = e.target.closest('[data-kind]');
  if (k) { addPart(k.dataset.kind); return; }
  const a = e.target.closest('[data-act]');
  if (a && ACTIONS[a.dataset.act]) { ACTIONS[a.dataset.act](); return; }
  if (a && a.dataset.act === 'mode-done') { clearFx(); setMode(null); return; }
  const m = e.target.closest('[data-mode]');
  if (m) { if (S.mode === m.dataset.mode) { setMode(null); return; } if (['hole', 'boss', 'pocket'].includes(m.dataset.mode) && !S.parts.length) return toast('אין חלקים.', 'warn'); clearFx(); setMode(m.dataset.mode); return; }
  const t = e.target.closest('[data-tool]');
  if (t && t.closest('.gizmo-tools')) { S.tool = t.dataset.tool; tc.setMode(S.tool); $$('.gizmo-tools [data-tool]').forEach((b) => b.classList.toggle('on', b === t)); return; }
  const v = e.target.closest('[data-view]');
  if (v) { fit(VIEWDIR[v.dataset.view]); return; }
  const tab = e.target.closest('[role=tab][data-tab]');
  if (tab) { $$('[role=tab][data-tab]').forEach((b) => b.setAttribute('aria-selected', b === tab)); $$('.rpanel').forEach((p) => (p.hidden = p.dataset.panel !== tab.dataset.tab)); if (tab.dataset.tab === 'cnc') sideTab('cnc'); return; }
  const st = e.target.closest('.side-tabs [data-side]');
  if (st) sideTab(st.dataset.side);
});
$('#fileIn').addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });
$('#snap').addEventListener('change', (e) => { const v = +e.target.value; tc.setTranslationSnap(v || null); tc.setRotationSnap(v ? THREE.MathUtils.degToRad(v >= 5 ? 15 : 5) : null); tc.setScaleSnap(v ? 0.05 : null); });
$('#angleSel').addEventListener('change', (e) => { S.angle = e.target.value; });
$('#explode').addEventListener('input', (e) => setExplode(+e.target.value));
$('#sectionOn').addEventListener('change', () => setSection($('#sectionOn').checked, $('#sectionAxis').value, +$('#sectionPos').value));
$('#sectionAxis').addEventListener('change', () => clipOn && setSection(true, $('#sectionAxis').value, +$('#sectionPos').value));
$('#sectionPos').addEventListener('input', () => clipOn && setSection(true, $('#sectionAxis').value, +$('#sectionPos').value));
$('#labMat').addEventListener('change', (e) => { if (!e.target.value) return; const list = S.sel.length ? selParts() : S.parts; list.forEach((p) => { p.material = e.target.value; p.color = Lab.mat(e.target.value).color; }); commit('חומר: ' + Lab.mat(e.target.value).name + (S.sel.length ? '' : ' לכל החלקים')); e.target.value = ''; });
$('#projName').addEventListener('change', (e) => { S.name = e.target.value.trim() || 'פרויקט'; commit('שם הפרויקט'); });
$('#drawDl').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dl]'); if (!b || !lastDrawing) return;
  const base = X.safeName(lastDrawing.title), d = lastDrawing;
  if (b.dataset.dl === 'dxf') download(base + '_sheet_A3.dxf', X.toDXF(d.sheet.prims), 'application/dxf');
  if (b.dataset.dl === 'svg') download(base + '_sheet_A3.svg', X.toSVG(d.sheet.prims, d.sheet.W, d.sheet.H), 'image/svg+xml');
  if (b.dataset.dl === 'views') download(base + '_views.zip', X.zip(drawingFiles(lastDrawing.title, d)));
  if (b.dataset.dl === 'pdf') printSheet();
});
function printSheet() {
  const svg = $('#drawSvg').innerHTML;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:0;top:0';
  document.body.appendChild(frame);
  frame.contentDocument.write(`<!doctype html><html><head><title>${h(lastDrawing.title)}</title><style>@page{size:A3 landscape;margin:0}html,body{margin:0}svg{width:420mm;height:297mm;display:block}</style></head><body>${svg}</body></html>`);
  frame.contentDocument.close();
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 2000); }, 200);
}
$('#drawClose').addEventListener('click', () => $('#drawDlg').close());

/* גרירת קבצים */
['dragenter', 'dragover'].forEach((t) => host.addEventListener(t, (e) => { e.preventDefault(); host.classList.add('drop'); }));
['dragleave', 'drop'].forEach((t) => host.addEventListener(t, (e) => { e.preventDefault(); host.classList.remove('drop'); }));
host.addEventListener('drop', (e) => importFiles(e.dataTransfer.files));

/* מקלדת */
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
  else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); doRedo(); }
  else if (mod && k === 'd') { e.preventDefault(); duplicate(); }
  else if (mod && k === 's') { e.preventDefault(); ACTIONS['save-proj'](); }
  else if (mod && k === 'a') { e.preventDefault(); select(S.parts.map((p) => p.id)); }
  else if (k === 'delete' || k === 'backspace') { if (S.sel.length) { e.preventDefault(); del(); } }
  else if (k === 'escape') { if (S.mode) { clearFx(); setMode(null); } else select([]); }
  else if (k === 'w' || k === 'e' || k === 'r') { S.tool = { w: 'translate', e: 'rotate', r: 'scale' }[k]; tc.setMode(S.tool); $$('.gizmo-tools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === S.tool)); }
  else if (k === 'f') fit();
  else if (k === 'h') toggleHide();
  else if (k === 'm') { clearFx(); setMode(S.mode === 'measure' ? null : 'measure'); }
});

/* ---------- הפעלה ---------- */
async function boot() {
  if (window.haratDesktop) document.body.classList.add('desktop');
  buildRibbon();
  resize();
  const saved = await idb('get', 'project');
  if (saved && saved.parts && saved.parts.length) {
    Object.entries(saved.meshes || {}).forEach(([id, a]) => meshes.set(id, a instanceof Float32Array ? a : new Float32Array(a)));
    S.parts = saved.parts; S.name = saved.name || S.name;
    last = snapshot();
    syncAll();
    fit([1, 0.8, 1.1]);
    toast('הפרויקט הקודם נפתח.');
  } else { last = snapshot(); syncAll(); updateGrid(); }
  $('#projName').value = S.name;
  status();
  initTips();
  initLicense({ toast });
  try { cnc = initCNC({ scene, objs, selParts, visibleParts, toast, progress, download, Lab, renderer, camera, anim, setPartsOpacity }); } catch (e) { console.error(e); }
  window.harat = { cnc, S, objs, meshes, addPart, commit, Lab, X, M, importFiles, booleanOp, exportPackage, showDrawing, select, fit, demo, ACTIONS, setMode, modeClick: (o, e) => modeClick(o, e), loadTest, drawingFor, localMesh, projectJSON, camera, scene, setSection };
  document.body.classList.add('ready');
  ensureEula();
}
boot();
