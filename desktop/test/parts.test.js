// The parts of the program against a real little web server: download, resume, a damaged file, a new choice, the installer's choice.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const { createParts, parseIni, KEYS } = require('../parts');

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'parts בדיקה ')), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const A = crypto.randomBytes(300000), B = crypto.randomBytes(1200000), C = Buffer.from('guide'); const files = { '/a': A, '/b': B, '/c': C, '/bad': Buffer.from('xuide') };
let base = '', srv, asks = [], cut = 0, down = false;
test.before(async () => {
  srv = http.createServer((q, r) => {
    asks.push(q.url + ' ' + (q.headers.range || '')); if (down) return r.writeHead(503).end(); const f = files[q.url]; if (!f) return r.writeHead(404).end();
    const m = /bytes=(\d+)-/.exec(q.headers.range || ''), from = m ? +m[1] : 0;
    r.writeHead(m ? 206 : 200, { 'Content-Length': f.length - from });
    if (cut && q.url === '/b' && !m) { r.write(f.subarray(0, cut)); setTimeout(() => r.destroy(), 60); return; }
    r.end(f.subarray(from));
  }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = 'http://127.0.0.1:' + srv.address().port;
});
test.after(() => { srv.close(); fs.rmSync(T, { recursive: true, force: true }); });
const f = (p, b, ...u) => ({ p, n: b.length, sha: sha(b), u: u.map((x) => base + x) });
let n = 0; function make(ini, extra = {}) {
  const dir = path.join(T, 'p' + ++n), mf = { parts: { designer: [f('frame-studio/models/pro/b.onnx', B, '/b')], clip: [f('frame-studio/clip/a.bin', A, '/a'), f('frame-studio/models/c x.txt', C, '/missing', '/c')], booth: [f('frame-studio/models/c x.txt', C, '/c')] } };
  fs.mkdirSync(dir, { recursive: true }); if (ini) fs.writeFileSync(path.join(dir, 'parts.ini'), ini);
  const o = { root: path.join(dir, 'parts'), ini: path.join(dir, 'parts.ini'), manifest: mf, fetch, pause: 5, ...extra }; return { o, dir, p: createParts(o) };
}
const list = (o) => { const r = []; (function w(d) { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) e.isDirectory() ? w(path.join(d, e.name)) : r.push(e.name); })(path.join(o.root, 'files')); return r.sort(); };

test('no choice file means everything, as before', async () => {
  const { p, o } = make(''); assert.equal(p.status().choice, null); assert.ok(p.missing()); await p.sync(); assert.equal(p.status().error, ''); assert.deepEqual(list(o), ['a.bin', 'b.onnx', 'c x.txt']); assert.ok(!p.missing());
  assert.deepEqual(fs.readFileSync(p.file('frame-studio/models/pro/b.onnx')), B); assert.equal(p.file('../parts.ini'), ''); assert.equal(p.file('frame-studio/js/core.js'), '');
  asks = []; const again = createParts(o); await again.sync(); assert.equal(asks.length, 0); assert.ok(again.status().parts.designer.ready);      // the next start downloads nothing
});
test('only what is ticked comes; adding and removing later, and a shared file stays', async () => {
  const { p, o, dir } = make('[parts]\r\nstamp=7\r\ndesigner=0\r\nclip=0\r\nbooth=1\r\nengine=0\r\n'); await p.sync(); assert.deepEqual(list(o), ['c x.txt']); assert.equal(p.status().choice.engine, false);
  p.set({ clip: true }); await p.sync(); assert.deepEqual(list(o), ['a.bin', 'c x.txt']); const c = parseIni(fs.readFileSync(path.join(dir, 'parts.ini'), 'utf8')); assert.equal(c.stamp, '7'); assert.equal(c.on.clip, true); assert.equal(c.on.designer, false); assert.deepEqual(Object.keys(c.on).sort(), [...KEYS].sort());
  p.set({ booth: false }); await p.sync(); assert.deepEqual(list(o), ['a.bin', 'c x.txt']); p.set({ clip: false }); await p.sync(); assert.deepEqual(list(o), []); assert.equal(p.file('frame-studio/clip/a.bin'), '');
});
test('a download that was cut goes on from where it stopped, also after a restart', async () => {
  const { p, o } = make('[parts]\nclip=0\nbooth=0\ndesigner=1\n'); cut = 400000; asks = []; await p.sync(); cut = 0; assert.ok(p.status().parts.designer.ready, p.status().error); assert.match(asks[1], /bytes=\d{3,}-/); assert.deepEqual(list(o), ['b.onnx']);
});
test('no internet: says so, and the next try finishes', async () => {
  const { p } = make('[parts]\nclip=0\nbooth=1\ndesigner=0\n'); down = true; await p.sync(); assert.equal(p.status().error, 'download-failed'); down = false; await p.sync(); assert.equal(p.status().error, ''); assert.ok(p.status().parts.booth.ready);
});
test('a damaged file is never used', async () => {
  const { p, o } = make('[parts]\nclip=0\nbooth=0\ndesigner=1\n', {}); o.manifest.parts.designer[0].u = [base + '/bad']; o.manifest.parts.designer[0].n = 5; const q = createParts(o); await q.sync(); assert.ok(!q.status().parts.designer.ready); assert.equal(q.file('frame-studio/models/pro/b.onnx'), ''); assert.deepEqual(list(o), []); p.shutdown();
});
test('a file that changed in a new version is brought again', async () => {
  const { p, o } = make('[parts]\nclip=0\nbooth=1\ndesigner=0\n'); await p.sync(); files['/c2'] = Buffer.from('guidf'); o.manifest.parts.booth[0] = f('frame-studio/models/c x.txt', files['/c2'], '/c2'); const q = createParts(o); assert.ok(q.missing()); await q.sync(); assert.equal(fs.readFileSync(q.file('frame-studio/models/c x.txt'), 'utf8'), 'guidf');
});
test('the installer\'s choice wins once, then the program\'s own', async () => {
  const first = path.join(T, 'beside.ini'); fs.writeFileSync(first, '\uFEFF[parts]\r\nstamp=99\r\ndesigner=0\r\nclip=0\r\nbooth=0\r\n'); const { p, o } = make('[parts]\nstamp=5\ndesigner=1\nclip=1\nbooth=1\n', { installerIni: first });
  assert.equal(p.status().stamp, '99'); assert.equal(p.status().choice.clip, false); p.set({ clip: true }); await p.sync(); const q = createParts(o); assert.equal(q.status().choice.clip, true);
});
test('a new choice in the middle of a download is followed', async () => {
  const { p, o } = make('[parts]\nclip=1\nbooth=1\ndesigner=1\n'); const run = p.sync(); p.set({ designer: false, clip: false }); await run; await p.sync(); assert.deepEqual(list(o), ['c x.txt']);
});
