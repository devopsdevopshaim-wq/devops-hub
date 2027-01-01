// A stand-in Wan2GP with a real Python environment, so the search, the start, the reading and the stop are tested as they
// run on Windows (.github/workflows/desktop-test.yml) and here. No graphics card and no model.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createWan, createParser, validate } = require('../wan');

const win = process.platform === 'win32', T = fs.mkdtempSync(path.join(os.tmpdir(), 'wan בדיקה ')), W = path.join(T, 'home', 'Wan2GP');
const script = () => fs.promises.readFile(path.join(__dirname, '..', '..', 'frame-studio', 'clip', 'tools', 'animate_wan2gp.py'));
const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
const job = (name, prompt = 'they smile') => ({ name, prompt, photo });
const make = (extra) => createWan({ root: path.join(T, 'data'), home: path.join(T, 'home'), places: [path.join(T, 'home')], script, ...extra });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let python = '';

test.before(() => {
  fs.mkdirSync(path.join(W, 'shared'), { recursive: true }); fs.writeFileSync(path.join(W, 'wgp.py'), '');
  execFileSync(win ? 'python' : 'python3', ['-m', 'venv', '--without-pip', path.join(W, 'venv')]);
  python = path.join(W, 'venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python');
  const site = execFileSync(python, ['-c', 'import sysconfig;print(sysconfig.get_paths()["purelib"])'], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }).trim();
  fs.writeFileSync(path.join(site, 'torch.py'), 'class cuda:\n    is_available=staticmethod(lambda: True)\n    get_device_name=staticmethod(lambda i: "Test card")\n');
  fs.writeFileSync(path.join(W, 'shared', 'api.py'), `
import os, sys, time, atexit
from pathlib import Path
out = sys.stdout; atexit.register(lambda: (out.write('reset\\n'), out.flush()))
class R:
    def __init__(s, ok, files, errors): s.success, s.generated_files, s.errors = ok, files, errors
class J:
    def __init__(s, r): s.r = r
    def result(s): return s.r
class S:
    def __init__(s, d): s.d = Path(d); s.d.mkdir(exist_ok=True)
    def list_model_defs(s): return [{'model_type': 'ti2v_2_2_fastwan'}]
    def get_model_def(s, m): return None
    def get_default_settings(s, m): return {}
    def submit_task(s, c):
        assert Path(c['image_start']).read_bytes()[:2] == b'\\xff\\xd8'
        print('Loading Model x ...'); sys.stderr.write('\\r 33%|###   | 1/3 [00:01<00:02]\\r100%|######| 3/3 [00:03<00:00]\\n')
        if 'HANG' in c['prompt']: Path(os.environ['WAN_PID']).write_text(str(os.getpid())); time.sleep(120)
        if 'MEMORY' in c['prompt']: raise RuntimeError('CUDA out of memory')
        if 'SMALL' in c['prompt'] and c['resolution'] not in ('480x832', '832x480'): return J(R(False, [], ['CUDA out of memory']))
        if 'NOPE' in c['prompt']: return J(R(False, [], ['no luck']))
        p = s.d / 'x.mp4'; p.write_bytes(('clip of ' + c['prompt'] + (' @' + c['resolution'] if 'SIZE' in c['prompt'] else '')).encode()); return J(R(True, [str(p)], []))
def init(root, output_dir, cli_args): return S(output_dir)
`);
});
test.after(() => fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

test('finds Wan2GP and its Python', () => {
  const s = make().status(); assert.equal(s.dir, W); assert.equal(s.ready, true);
  const none = make({ places: [path.join(T, 'none')], root: path.join(T, 'data2') }); assert.equal(none.status().found, false);
  assert.equal(none.choose(T).ok, false); assert.equal(none.choose(path.join(T, 'home')).ok, true); assert.equal(none.status().dir, W);
});

test('makes the clips one by one and leaves no photo behind', async () => {
  const seen = [], r = await make().run({ size: '480x832', jobs: [job('1_abc', 'a lion'), job('2_def', 'שלום')] }, (e) => seen.push(e));
  assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(r.made, ['1_abc', '2_def']);
  const clips = seen.filter((e) => e.k === 'clip'); assert.equal(Buffer.from(clips[0].clip, 'base64').toString(), 'clip of a lion'); assert.equal(Buffer.from(clips[1].clip, 'base64').toString(), 'clip of שלום');
  assert.ok(seen.some((e) => e.k === 'start' && e.of === 2)); assert.ok(seen.some((e) => e.k === 'step' && e.pct === 100));
  await wait(1500); assert.deepEqual(fs.readdirSync(path.join(T, 'data')).filter((d) => d.startsWith('run')), []);
});

test('pressing again right away does not lose the new run', async () => {
  const w = make(); for (let i = 0; i < 6; i++) { const r = await w.run({ size: '480x832', jobs: [job('1_a'), job('2_b')] }); assert.deepEqual([r.ok, r.made], [true, ['1_a', '2_b']], r.detail); }
});

test('a failure comes back with its reason in Hebrew', async () => {
  const r = await make().run({ size: '832x480', jobs: [job('1_a', 'MEMORY')] }); assert.equal(r.error, 'failed'); assert.match(r.why, /נגמר הזיכרון/);
  const q = await make().run({ size: '832x480', jobs: [job('1_a', 'NOPE'), job('2_b', 'fine')] }); assert.deepEqual(q.failed, ['1_a']); assert.deepEqual(q.made, ['2_b']);
});

test('clips are made at the size the model learned, and a small card falls back by itself', async () => {
  const text = async (jobs) => { const seen = []; const r = await make().run({ size: '480x832', jobs }, (e) => e.k === 'clip' && seen.push(Buffer.from(e.clip, 'base64').toString())); assert.equal(r.ok, true, JSON.stringify(r)); return seen; };
  assert.deepEqual(await text([job('1_a', 'SIZE')]), ['clip of SIZE @704x1216']);
  assert.deepEqual(await text([job('1_a', 'SIZE SMALL'), job('2_b', 'SIZE')]), ['clip of SIZE SMALL @480x832', 'clip of SIZE @480x832']);
});

test('stopping ends Python itself, and it can start again', async () => {
  const pid = path.join(T, 'pid'); process.env.WAN_PID = pid; const w = make(), p = w.run({ size: '480x832', jobs: [job('1_a', 'HANG')] });
  assert.equal((await w.run({ size: '480x832', jobs: [job('1_a')] })).error, 'busy');
  let early = null; p.then((r) => { early = r; }); for (let i = 0; i < 300 && !early && !fs.existsSync(pid); i++) await wait(100); assert.equal(early, null, 'it ended by itself: ' + JSON.stringify(early)); await wait(200); const id = +fs.readFileSync(pid, 'utf8');
  w.cancel(); assert.equal((await p).error, 'stopped'); await wait(500); assert.throws(() => process.kill(id, 0), 'Python is still running');
  assert.equal((await w.run({ size: '480x832', jobs: [job('1_a')] })).ok, true);
});

test('only plain input passes', () => {
  assert.ok(validate({ size: '480x832', jobs: [job('1_a')] }).jobs);
  for (const bad of [null, {}, { size: '1x1', jobs: [job('a')] }, { size: '480x832', jobs: [] }, { size: '480x832', jobs: [job('../a')] }, { size: '480x832', jobs: [job('a'), job('a')] }, { size: '480x832', jobs: [{ ...job('a'), photo: 'AAAA' }] }, { size: '480x832', jobs: Array.from({ length: 41 }, (_, i) => job('a' + i)) }]) assert.equal(validate(bad).error, 'bad-input');
});

test('a download is told apart from a step, also when a line comes in pieces', () => {
  const l = [], p = createParser((e) => l.push(e)); p('=== 1/2  1_'); p('x\nmodel.safetensors:  12%|#  | 1.2G/9.8G [00:10<01:10]\r'); p(' 66%|## | 2/3 [00:1'); p('0<00:05]\r');
  assert.deepEqual(l, [{ k: 'start', name: '1_x', n: 1, of: 2 }, { k: 'download', name: '1_x', pct: 12 }, { k: 'step', name: '1_x', pct: 66 }]);
});
