// Tests of the local AI engine (desktop/local-ai.js) without Electron, Hugging Face or GitHub:
// pure discovery functions against fixtures shaped like the real APIs, the zip extractor, and a full
// install + run against a local mock server and a fake sd-cli (test/fake-sd-cli.js). Linux/macOS only (the fake is a
// Node script with a shebang). Run: node --test test/  (or npm run test:local-ai)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const L = require('../local-ai');

const FIX = path.join(__dirname, 'fixtures');
const fx = (n) => JSON.parse(fs.readFileSync(path.join(FIX, n), 'utf8'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'local-ai-test-'));
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* ignore */ } });

// ---------------------------------------------------------------- pure functions

test('picks the diffusion GGUF by quant preference', () => {
  const f = L.pickFile('diffusion', fx('hf-tree-flux2-klein-gguf.json'));
  assert.equal(f.path, 'flux-2-klein-4b-Q4_K.gguf');
  assert.equal(f.size, 2502000000);
  assert.match(f.sha256, /^[0-9a-f]{64}$/);
});

test('picks Qwen3-4B Q4_K_M, not the UD build', () => {
  const f = L.pickFile('llm', fx('hf-tree-qwen3-4b-gguf.json'));
  assert.equal(f.path, 'Qwen3-4B-Q4_K_M.gguf');
});

test('finds the VAE in a Comfy-Org split_files tree, not the text encoder', () => {
  const f = L.pickFile('vae', fx('hf-tree-comfy-flux2-klein-4b.json'), 'split_files/vae');
  assert.equal(f.path, 'split_files/vae/flux2-vae.safetensors');
  assert.equal(f.size, 336213556);
  assert.equal(L.pickFile('vae', fx('hf-tree-flux2-klein-gguf.json')), null);
  assert.equal(L.pickFile('diffusion', fx('hf-tree-comfy-flux2-klein-4b.json')), null);
});

test('reads the model-info "siblings" shape too', () => {
  const f = L.pickFile('vae', fx('hf-model-siblings.json'));
  assert.equal(f.path, 'split_files/vae/flux2-vae.safetensors');
  assert.equal(f.sha256, '');   // not a sha256 -> no hash check, size check only
});

test('size limits reject wrong files', () => {
  const tree = [{ type: 'file', path: 'flux-2-klein-4b-Q4_0.gguf', size: 1000 }];
  assert.equal(L.pickFile('diffusion', tree), null);
  assert.equal(L.pickFile('diffusion', tree, '', true).path, 'flux-2-klein-4b-Q4_0.gguf');
});

test('release assets: vulkan and cpu per platform, old naming', () => {
  const rel = fx('gh-release-latest.json');
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'vulkan').name, 'sd-master-abc1234-bin-win-vulkan-x64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'vulkan').sha256, '4'.repeat(64));
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'cpu').name, 'sd-master-abc1234-bin-win-cpu-x64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'linux', 'vulkan').name, 'sd-master-abc1234-bin-Linux-Ubuntu-24.04-x86_64-vulkan.zip');
  assert.equal(L.pickReleaseAsset(rel, 'linux', 'cpu').name, 'sd-master-abc1234-bin-Linux-Ubuntu-24.04-x86_64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'darwin', 'vulkan').name, 'sd-master-abc1234-bin-Darwin-macOS-15.6-arm64.zip');
  const old = fx('gh-release-old.json');
  assert.equal(L.pickReleaseAsset(old, 'win32', 'cpu').name, 'sd-master-1c32fa0-bin-win-avx2-x64.zip');
  assert.equal(L.pickReleaseAsset({ assets: [] }, 'win32', 'vulkan'), null);
});

test('progress parser: load, sample, decode, never backwards', () => {
  const feed = L.createProgressParser(4);
  const seen = [];
  const push = (s) => { const p = feed(s); if (p) seen.push(p.pct); };
  push('[INFO ] loading\n\r|################                  | 1/3 - 850.50MB/s\x1b[K');
  push('\r|##################################| 3/3 - 2.10GB/s\x1b[K\n');
  push('\r|============>                     | 1/4 - 3.21s/it\x1b[K');
  push('\r|=========================>        | 3/4 - 1.50it/s\x1b[K');
  push('\r|==================================| 4/4 - 3.00s/it\x1b[K\n');
  push('\r|======>  | 1/6 - 0.50s/it\x1b[K');
  push('\r|=====| 6/6 - 0.40s/it\x1b[K');
  push('\r|########| 2/3 - 900.00MB/s\x1b[K');   // loading lines after sampling are ignored
  assert.deepEqual(seen, [10, 25, 45, 75, 90, 92, 99]);
});

test('input validation', () => {
  const ok = { mode: 'image', prompt: 'a cat', w: 1024, h: 768 };
  assert.equal(L.validateRunInput(ok).error, undefined);
  assert.equal(L.validateRunInput({ ...ok, w: 1000 }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, w: 240 }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, h: 1552 }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, mode: 'shell' }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, prompt: 'x'.repeat(2001) }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, prompt: '   ' }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, seed: -5 }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, prompt: '--output /etc/passwd' }).prompt, 'output /etc/passwd');
  assert.equal(L.validateRunInput({ ...ok, mode: 'restyle' }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, mode: 'restyle', imageB64: Buffer.from('GIF89a....').toString('base64') }).error, 'bad-input');
  assert.equal(L.validateRunInput({ ...ok, mode: 'restyle', imageB64: 'not base64!!' }).error, 'bad-input');
  const r = L.validateRunInput({ ...ok, mode: 'restyle', imageB64: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64') });
  assert.equal(r.ext, '.jpg');
});

test('exact sd-cli arguments', () => {
  const input = L.validateRunInput({ mode: 'restyle', prompt: 'make it a watercolor', w: 1024, h: 768, seed: 7, imageB64: Buffer.from([0xff, 0xd8, 0xff, 0]).toString('base64') });
  const a = L.buildArgs({ diffusion: 'D.gguf', llm: 'L.gguf', vae: 'V.safetensors' }, input, { out: 'o.png', ref: 'i.jpg', offload: true, vaeTiling: true });
  assert.deepEqual(a, ['--diffusion-model', 'D.gguf', '--vae', 'V.safetensors', '--llm', 'L.gguf', '-p', 'make it a watercolor',
    '--cfg-scale', '1.0', '--sampling-method', 'euler', '--steps', '4', '-W', '1024', '-H', '768', '--seed', '7', '-o', 'o.png',
    '-r', 'i.jpg', '--offload-to-cpu', '--vae-tiling']);
});

test('GPU parsing (reg.exe, nvidia-smi) and speed', () => {
  const reg = [
    'HKEY_LOCAL_MACHINE\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0000',
    '    DriverDesc    REG_SZ    NVIDIA GeForce RTX 3060',
    '    HardwareInformation.qwMemorySize    REG_QWORD    0x300000000',
    '',
    'HKEY_LOCAL_MACHINE\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0000\\Settings',
    '    Foo    REG_SZ    bar',
    'HKEY_LOCAL_MACHINE\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0001',
    '    DriverDesc    REG_SZ    Intel(R) UHD Graphics 630',
    '    HardwareInformation.MemorySize    REG_DWORD    0x40000000',
    'ERROR: Access is denied.',
  ].join('\r\n');
  assert.deepEqual(L.parseRegGpus(reg), [{ name: 'NVIDIA GeForce RTX 3060', vramMB: 12288 }, { name: 'Intel(R) UHD Graphics 630', vramMB: 1024 }]);
  assert.deepEqual(L.parseNvidiaSmi('NVIDIA GeForce RTX 4070, 12282\n'), [{ name: 'NVIDIA GeForce RTX 4070', vramMB: 12282 }]);
  assert.equal(L.speedFor({ vramMB: 8192 }, 'vulkan'), 'fast');
  assert.equal(L.speedFor({ vramMB: 4096 }, 'vulkan'), 'slow');
  assert.equal(L.speedFor(null, 'vulkan'), 'slow');
  assert.equal(L.speedFor({ vramMB: 24576 }, 'cpu'), 'slow');
});

// ---------------------------------------------------------------- zip extractor

test('zip: deflate (zip CLI), stored + zip64 (python), unsafe paths rejected', async () => {
  const src = path.join(TMP, 'zsrc'); fs.mkdirSync(path.join(src, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(src, 'bin', 'a.txt'), 'hello '.repeat(1000));
  fs.copyFileSync(path.join(__dirname, 'fake-sd-cli.js'), path.join(src, 'bin', 'sd-cli')); fs.chmodSync(path.join(src, 'bin', 'sd-cli'), 0o755);
  const z1 = path.join(TMP, 'z1.zip');
  execFileSync('zip', ['-qr', z1, 'bin'], { cwd: src });
  const out1 = path.join(TMP, 'zout1');
  const w = await L.extractZip(z1, out1);
  assert.deepEqual(w.sort(), ['bin/a.txt', 'bin/sd-cli']);
  assert.equal(fs.readFileSync(path.join(out1, 'bin', 'a.txt'), 'utf8'), 'hello '.repeat(1000));
  assert.ok(fs.statSync(path.join(out1, 'bin', 'sd-cli')).mode & 0o100, 'keeps the executable bit');
  assert.equal(L.findBinary(out1, 'linux'), path.join(out1, 'bin', 'sd-cli'));

  const z2 = path.join(TMP, 'z2.zip');
  execFileSync('python3', ['-I', '-c', [
    'import zipfile,sys',
    'z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_STORED,allowZip64=True)',
    'zi=zipfile.ZipInfo("sd-cli.exe");zi.compress_type=zipfile.ZIP_STORED',
    'f=z.open(zi,"w",force_zip64=True);f.write(b"MZ"+b"x"*5000);f.close()',
    'z.writestr("stable-diffusion.dll",b"dll"*100,compress_type=zipfile.ZIP_DEFLATED)',
    'z.close()'].join('\n'), z2]);
  const out2 = path.join(TMP, 'zout2');
  await L.extractZip(z2, out2);
  assert.equal(fs.statSync(path.join(out2, 'sd-cli.exe')).size, 5002);
  assert.equal(L.findBinary(out2, 'win32'), path.join(out2, 'sd-cli.exe'));

  const z3 = path.join(TMP, 'z3.zip');
  execFileSync('python3', ['-I', '-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1],"w")\nz.writestr("../evil.txt","x")\nz.close()', z3]);
  await assert.rejects(L.extractZip(z3, path.join(TMP, 'zout3')), /unsafe path/);
  assert.equal(fs.existsSync(path.join(TMP, 'evil.txt')), false);
});

// ---------------------------------------------------------------- full install + run against a mock server

function makeFile(name, size) {
  const b = crypto.randomBytes(size);
  return { name, data: b, size, sha256: crypto.createHash('sha256').update(b).digest('hex') };
}

function startMock(state) {
  const log = [];
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    log.push({ path: u.pathname, range: req.headers.range || '' });
    const json = (code, body, headers) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json' }, headers || {})); res.end(JSON.stringify(body)); };
    if (u.pathname === '/gh/repos/leejet/stable-diffusion.cpp/releases/latest') {
      return json(200, { tag_name: 'master-999-test', assets: state.engines.map((e) => ({ name: e.name, size: e.size, digest: 'sha256:' + e.sha256, browser_download_url: state.base + '/dl/' + e.name })) });
    }
    let m = /^\/hf\/api\/models\/(.+?)\/tree\/main$/.exec(u.pathname);
    if (m) {
      const repo = m[1], files = state.repos[repo];
      if (!files) return json(404, { error: 'Repository not found' });
      if (files === 'gated') return json(401, { error: 'Access to model is restricted' });
      const entries = files.map((f) => ({ type: 'file', oid: 'x', size: f.size, lfs: { oid: f.lfsOid || f.sha256, size: f.size, pointerSize: 134 }, path: f.path }));
      // two pages, like the API does with a Link header
      if (u.searchParams.get('cursor') !== '2' && entries.length > 1) {
        return json(200, [{ type: 'directory', oid: 'd', size: 0, path: 'split_files' }].concat(entries.slice(0, 1)),
          { Link: '<' + state.base + '/hf/api/models/' + repo + '/tree/main?recursive=true&cursor=2>; rel="next"' });
      }
      return json(200, u.searchParams.get('cursor') === '2' ? entries.slice(1) : entries);
    }
    m = /^\/hf\/(.+?)\/resolve\/main\/(.+)$/.exec(u.pathname);
    let file = null;
    if (m) {
      const files = state.repos[m[1]];
      file = Array.isArray(files) ? files.find((f) => f.path === decodeURIComponent(m[2])) : null;
      if (file && file.refuse) { res.writeHead(403); return res.end('denied'); }
    } else if ((m = /^\/dl\/(.+)$/.exec(u.pathname))) {
      file = state.engines.find((e) => e.name === m[1]);
    }
    if (!file) { res.writeHead(404); return res.end('nope'); }
    let start = 0;
    const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (r) start = Number(r[1]);
    const end = r && r[2] ? Number(r[2]) : file.size - 1;
    const body = file.data.subarray(start, end + 1);
    res.writeHead(r ? 206 : 200, Object.assign({ 'Content-Length': body.length, 'Content-Type': 'application/octet-stream' }, r ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + file.size } : {}));
    // stream slowly when asked, so an install can be cancelled half way
    const chunk = 64 * 1024;
    for (let i = 0; i < body.length; i += chunk) {
      if (!res.write(body.subarray(i, i + chunk))) await new Promise((ok) => res.once('drain', ok));
      if (state.slow) await new Promise((ok) => setTimeout(ok, state.slow));
      if (res.destroyed) return;
    }
    res.end();
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => { state.base = 'http://127.0.0.1:' + server.address().port; ok({ server, log }); }));
}

function engineZip(name) {
  const dir = fs.mkdtempSync(path.join(TMP, 'eng-'));
  fs.mkdirSync(path.join(dir, 'bin'));
  fs.copyFileSync(path.join(__dirname, 'fake-sd-cli.js'), path.join(dir, 'bin', 'sd-cli'));
  fs.chmodSync(path.join(dir, 'bin', 'sd-cli'), 0o755);
  fs.writeFileSync(path.join(dir, 'bin', 'libstable-diffusion.so'), 'fake');
  const z = path.join(dir, name);
  execFileSync('zip', ['-qr', z, 'bin'], { cwd: dir });
  const data = fs.readFileSync(z);
  return { name, data, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') };
}

function mockState() {
  const diff = Object.assign(makeFile('d', 2 * 1024 * 1024), { path: 'flux-2-klein-4b-Q4_0.gguf' });
  const diff8 = Object.assign(makeFile('d8', 1000), { path: 'flux-2-klein-4b-Q8_0.gguf' });
  const llm = Object.assign(makeFile('l', 700 * 1024), { path: 'Qwen3-4B-Q4_K_M.gguf' });
  const vaeBad = Object.assign(makeFile('vb', 1000), { path: 'split_files/vae/flux2-vae.safetensors', refuse: true });
  const vae = Object.assign(makeFile('v', 300 * 1024), { path: 'split_files/vae/flux2-vae.safetensors' });
  return {
    engines: [engineZip('sd-master-test-bin-Linux-Ubuntu-24.04-x86_64-vulkan.zip'), engineZip('sd-master-test-bin-Linux-Ubuntu-24.04-x86_64.zip')],
    repos: {
      'leejet/FLUX.2-klein-4B-GGUF': [diff, diff8],
      'unsloth/Qwen3-4B-GGUF': [llm],
      'Comfy-Org/flux2-klein-4B': [vaeBad],   // listed but the download is refused -> next candidate
      // 'Comfy-Org/flux2-klein' missing -> 404 -> next
      'Comfy-Org/flux2-dev': [vae],
      'black-forest-labs/FLUX.2-klein-4B': 'gated',
      'black-forest-labs/FLUX.2-dev': 'gated',
    },
    files: { diff, llm, vae },
    slow: 0,
  };
}

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(2000)]).toString('base64');

test('install (discover, download, verify, extract, probe) and run with the fake sd-cli', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  const { server, log } = await startMock(state);
  t.after(() => server.close());
  const sdLog = path.join(TMP, 'sd-log.jsonl');
  process.env.FAKE_SD_LOG = sdLog;
  const root = path.join(TMP, 'root1');
  const eng = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });

  assert.equal(eng.status().state, 'none');
  const r0 = await eng.run({ mode: 'image', prompt: 'x', w: 512, h: 512 });
  assert.equal(r0.error, 'not-installed');

  // 1. start, then cancel half way through the big file
  state.slow = 15;
  const progress = [];
  const p1 = eng.install((p) => progress.push(p));
  await new Promise((ok) => {
    const iv = setInterval(() => {
      const st = eng.status();
      const d = st.progress && st.progress.files.find((f) => f.key === 'diffusion');
      if (d && d.done > 300 * 1024) { clearInterval(iv); ok(); }
    }, 20);
  });
  assert.equal(eng.status().state, 'installing');
  assert.equal(eng.cancelInstall(), true);
  const c1 = await p1;
  assert.equal(c1.ok, false); assert.equal(c1.error, 'cancelled');
  const part = path.join(root, 'downloads', 'flux-2-klein-4b-Q4_0.gguf.part');
  const partSize = fs.statSync(part).size;
  assert.ok(partSize > 0 && partSize < state.files.diff.size, 'partial file kept: ' + partSize);
  assert.equal(eng.status().state, 'partial');

  // 2. install again: resumes with Range, verifies sha256 and sizes
  state.slow = 0;
  const progress2 = [];
  const r = await eng.install((p) => progress2.push(p));
  assert.equal(r.ok, true, JSON.stringify(r));
  const rangeReq = log.find((x) => x.path.endsWith('/flux-2-klein-4b-Q4_0.gguf') && x.range === 'bytes=' + partSize + '-');
  assert.ok(rangeReq, 'resumed with Range from ' + partSize);
  const st = eng.status();
  assert.equal(st.state, 'ready');
  assert.equal(st.engine.variant, 'vulkan');
  // the warm-up reads every model file once (the test files are small, so there is always room in memory)
  const w = await eng.warm();
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(w.bytes, state.files.diff.size + state.files.llm.size + state.files.vae.size);
  assert.equal(st.files.vae.repo, 'Comfy-Org/flux2-dev', 'skipped the refused and the missing VAE repos');
  assert.equal(st.files.diffusion.path, 'flux-2-klein-4b-Q4_0.gguf');
  assert.equal(fs.readFileSync(path.join(root, 'models', 'flux-2-klein-4b-Q4_0.gguf')).equals(state.files.diff.data), true);
  assert.equal(fs.existsSync(path.join(root, 'downloads')), false);
  const last = progress2[progress2.length - 1];
  assert.equal(last.phase, 'done');
  assert.equal(last.done, last.total);
  assert.deepEqual(last.files.map((f) => f.key).sort(), ['diffusion', 'engine', 'llm', 'vae']);

  // 3. restyle: right args, PNG back, progress up to 99
  fs.rmSync(sdLog, { force: true });
  const pr = [];
  const out = await eng.run({ mode: 'restyle', prompt: 'turn into a watercolor painting', imageB64: JPEG, w: 1024, h: 768, seed: 123 }, (p) => pr.push(p.pct));
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.mime, 'image/png');
  assert.equal(Buffer.from(out.image, 'base64').readUInt32BE(0), 0x89504e47);
  assert.ok(out.ms >= 0);
  const call = JSON.parse(fs.readFileSync(sdLog, 'utf8').trim().split('\n')[0]);
  const a = call.args;
  const val = (f) => a[a.indexOf(f) + 1];
  assert.equal(val('--steps'), '4'); assert.equal(val('--cfg-scale'), '1.0'); assert.equal(val('--sampling-method'), 'euler');
  assert.equal(val('-W'), '1024'); assert.equal(val('-H'), '768'); assert.equal(val('--seed'), '123');
  assert.equal(val('-p'), 'turn into a watercolor painting');
  assert.ok(a.includes('-r'));
  assert.ok(!a.includes('--offload-to-cpu') && a.includes('--clip-on-cpu'), JSON.stringify(a) + ' unknown VRAM -> the fast placement first (text encoder on the CPU, no offload)');
  assert.ok(a.includes('--vae-tiling'));
  assert.ok(val('--diffusion-model').startsWith(path.join(root, 'models')));
  assert.ok(!fs.existsSync(val('-r')), 'temp input removed');
  assert.ok(pr.length >= 4 && pr[pr.length - 1] >= 90, 'progress ' + pr.join(','));
  assert.deepEqual(pr.slice().sort((x, y) => x - y), pr, 'progress only goes up');

  // 4. image mode, big card: no offload
  eng.setGpuHint({ name: 'RTX 4080', vramMB: 16384 });
  fs.rmSync(sdLog, { force: true });
  const img = await eng.run({ mode: 'image', prompt: 'a gold frame', w: 512, h: 512 });
  assert.equal(img.ok, true);
  const a2 = JSON.parse(fs.readFileSync(sdLog, 'utf8').trim()).args;
  assert.ok(!a2.includes('-r') && !a2.includes('--offload-to-cpu') && !a2.includes('--vae-tiling'));

  // 5. out of video memory -> retried once with offload
  process.env.FAKE_SD_OOM_UNLESS_OFFLOAD = '1';
  fs.rmSync(sdLog, { force: true });
  const oom = await eng.run({ mode: 'image', prompt: 'a gold frame', w: 512, h: 512 });
  delete process.env.FAKE_SD_OOM_UNLESS_OFFLOAD;
  assert.equal(oom.ok, true, JSON.stringify(oom));
  const calls = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(calls.length, 2); assert.equal(calls[0].oom, true); assert.ok(calls[1].args.includes('--offload-to-cpu'));

  // 5b. flash attention on a graphics card; an engine build that does not know it -> once more without, and off from then on
  assert.ok(calls[0].args.includes('--diffusion-fa'), 'flash attention on the GPU');
  process.env.FAKE_SD_NO_FA = '1';
  fs.rmSync(sdLog, { force: true });
  const nofa = await eng.run({ mode: 'image', prompt: 'a gold frame', w: 512, h: 512 });
  delete process.env.FAKE_SD_NO_FA;
  assert.equal(nofa.ok, true, JSON.stringify(nofa));
  const fc = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(fc.length, 2); assert.equal(fc[0].nofa, true); assert.ok(!fc[1].args.includes('--diffusion-fa'));
  fs.rmSync(sdLog, { force: true });
  await eng.run({ mode: 'image', prompt: 'a gold frame', w: 512, h: 512 });
  assert.ok(!JSON.parse(fs.readFileSync(sdLog, 'utf8').trim()).args.includes('--diffusion-fa'), 'stays off');

  // 5c. a 6 GB laptop card: a video memory budget under its size (4 GiB), and after "allocated capacity check" a smaller one (3)
  eng.setGpuHint({ name: 'NVIDIA GeForce RTX 4050 Laptop GPU', vramMB: 6144 });
  process.env.FAKE_SD_CAP_GIB = '3.5';
  fs.rmSync(sdLog, { force: true });
  const cap = await eng.run({ mode: 'restyle', prompt: 'a storybook', imageB64: JPEG, w: 768, h: 512 });
  delete process.env.FAKE_SD_CAP_GIB;
  assert.equal(cap.ok, true, JSON.stringify(cap));
  const cc = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const mv = (c) => c.args[c.args.indexOf('--max-vram') + 1];
  // the fast placement (4 GiB, text encoder on the CPU) fails, then the slow one at 4, then at 3 works
  assert.equal(cc.length, 3); assert.equal(cc[0].cap, true); assert.ok(cc[0].args.includes('--clip-on-cpu') && !cc[0].args.includes('--offload-to-cpu'));
  assert.equal(mv(cc[0]), '4'); assert.equal(mv(cc[1]), '4'); assert.ok(cc[1].args.includes('--offload-to-cpu')); assert.equal(mv(cc[2]), '3');
  assert.ok(cc[2].args.includes('--stream-layers') && cc[2].args.includes('--offload-to-cpu'));

  // 5d. a build without --stream-layers: found in the start of its output (before the usage), dropped, and the run goes on
  process.env.FAKE_SD_NO_STREAM = '1';
  fs.rmSync(sdLog, { force: true });
  const ns = await eng.run({ mode: 'restyle', prompt: 'a storybook', imageB64: JPEG, w: 768, h: 512 });
  delete process.env.FAKE_SD_NO_STREAM;
  assert.equal(ns.ok, true, JSON.stringify(ns));
  const nc = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(nc.length, 2); assert.equal(nc[0].nostream, true); assert.ok(!nc[1].args.includes('--stream-layers') && nc[1].args.includes('--max-vram'));

  // 6. one at a time
  process.env.FAKE_SD_SLOW = '400';
  fs.rmSync(sdLog, { force: true });
  const [q1, q2] = await Promise.all([
    eng.run({ mode: 'image', prompt: 'one', w: 256, h: 256 }),
    eng.run({ mode: 'image', prompt: 'two', w: 256, h: 256 }),
  ]);
  assert.equal(q1.ok && q2.ok, true);
  const qc = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(qc.length, 2);
  assert.ok(qc[1].start >= qc[0].end, 'second run started after the first ended');

  // 7. cancel kills the running one and drops the queued one
  process.env.FAKE_SD_SLOW = '8000';
  const k1 = eng.run({ mode: 'image', prompt: 'slow', w: 256, h: 256 });
  const k2 = eng.run({ mode: 'image', prompt: 'queued', w: 256, h: 256 });
  await new Promise((ok) => setTimeout(ok, 400));
  assert.equal(eng.status().running, true);
  const t0 = Date.now();
  eng.cancel();
  const [kr1, kr2] = await Promise.all([k1, k2]);
  assert.equal(kr1.error, 'cancelled'); assert.equal(kr2.error, 'cancelled');
  assert.ok(Date.now() - t0 < 3000);

  // 8. timeout
  const eng2 = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true, timeoutMs: 500 });
  const to = await eng2.run({ mode: 'image', prompt: 'slow', w: 256, h: 256 });
  assert.equal(to.error, 'timeout');
  delete process.env.FAKE_SD_SLOW;

  // 9. bad input never reaches the engine
  assert.equal((await eng.run({ mode: 'image', prompt: 'x', w: 4096, h: 512 })).error, 'bad-input');

  // 10. switch to the CPU build keeps the models
  const before = log.length;
  const cpu = await eng.install(() => {}, { variant: 'cpu' });
  assert.equal(cpu.ok, true, JSON.stringify(cpu));
  assert.equal(eng.status().engine.variant, 'cpu');
  assert.ok(!log.slice(before).some((x) => /resolve\/main/.test(x.path) && !x.range), 'no model downloaded again');

  // 11. remove
  const rm = await eng.remove();
  assert.equal(rm.state, 'none');
  assert.equal(fs.existsSync(root), false);
});

test('falls back to the CPU build when the Vulkan build sees no GPU', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  const { server } = await startMock(state);
  t.after(() => server.close());
  process.env.FAKE_SD_NO_GPU = '1';
  t.after(() => { delete process.env.FAKE_SD_NO_GPU; });
  const eng = L.createEngine({ root: path.join(TMP, 'root2'), hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  const r = await eng.install(() => {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(eng.status().engine.variant, 'cpu');
});

test('sha256 mismatch and missing files are reported', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  state.files.llm.lfsOid = 'f'.repeat(64);
  const { server } = await startMock(state);
  t.after(() => server.close());
  const eng = L.createEngine({ root: path.join(TMP, 'root3'), hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  const r = await eng.install(() => {});
  assert.equal(r.ok, false);
  assert.equal(r.error, 'install-failed');
  assert.match(r.detail, /sha256 mismatch for Qwen3-4B-Q4_K_M\.gguf/);
  assert.equal(eng.status().state, 'error');

  delete state.repos['Comfy-Org/flux2-dev'];
  const eng2 = L.createEngine({ root: path.join(TMP, 'root4'), hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  const r2 = await eng2.install(() => {});
  assert.equal(r2.error, 'not-found');
  assert.match(r2.detail, /not-found:vae/);
  assert.match(r2.detail, /black-forest-labs\/FLUX\.2-dev \(http 401\)/);
});

test('offline install is reported as offline', async () => {
  const eng = L.createEngine({ root: path.join(TMP, 'root5'), hfBase: 'http://127.0.0.1:1', ghApi: 'http://127.0.0.1:1', platform: 'linux' });
  const r = await eng.install(() => {});
  assert.equal(r.ok, false);
  // every HF candidate failed with a network error -> not-found listing "(network)" for each
  assert.equal(r.error, 'offline', JSON.stringify(r));
});

// ---------------------------------------------------------------- ⚡ the fast model (DreamShaper XL Lightning)

test('fast model: exact sd-cli arguments (one file, the photo with -i and --strength, 8-bit on a small card)', () => {
  const a = L.buildFastArgs('/m/fast.safetensors', { mode: 'restyle', prompt: 'anime', w: 768, h: 512, seed: 7 }, { out: '/t/o.png', ref: '/t/i.jpg', q8: true, clipCpu: true, vaeTiling: true, maxVram: 4.5 });
  const get = (f) => a[a.indexOf(f) + 1];
  assert.equal(get('-m'), '/m/fast.safetensors'); assert.equal(get('-i'), '/t/i.jpg'); assert.equal(get('--strength'), '0.6');
  assert.equal(get('--steps'), '6'); assert.equal(get('--cfg-scale'), '1.5'); assert.equal(get('--type'), 'q8_0'); assert.equal(get('--max-vram'), '4.5');
  assert.ok(a.includes('--clip-on-cpu') && a.includes('--vae-tiling') && !a.includes('--diffusion-model') && !a.includes('-r'));
  const b = L.buildFastArgs('/m/f', { mode: 'image', prompt: 'x', w: 512, h: 512, seed: 1 }, { out: '/o' });
  assert.ok(!b.includes('-i') && !b.includes('--strength') && !b.includes('--type'));
});

test('fast model: picks the Lightning checkpoint, not other files', () => {
  const tree = [{ type: 'file', path: 'DreamShaperXL_Lightning.safetensors', size: 6.9e9 }, { type: 'file', path: 'DreamShaperXL_Lightning-inpainting.safetensors', size: 6.9e9 }, { type: 'file', path: 'README.md', size: 10 }, { type: 'file', path: 'unet/diffusion_pytorch_model.safetensors', size: 5e9 }];
  assert.equal(L.pickFile('fast', tree).path, 'DreamShaperXL_Lightning.safetensors');
});

test('fast model: install alone (engine + one file), run a photo, FLUX untouched; then FLUX install keeps it', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  const fast = Object.assign(makeFile('f', 900 * 1024), { path: 'DreamShaperXL_Lightning.safetensors' });
  state.repos['Lykon/dreamshaper-xl-lightning'] = [fast];
  const { server } = await startMock(state);
  t.after(() => server.close());
  const sdLog = path.join(TMP, 'sd-log-fast.jsonl'); process.env.FAKE_SD_LOG = sdLog;
  const root = path.join(TMP, 'root-fast');
  const eng = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  assert.equal(eng.status().fast.ready, false);
  const r = await eng.installFast(() => {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const st = eng.status();
  assert.equal(st.fast.ready, true); assert.equal(st.ready, false, 'FLUX is not installed by the fast install');
  eng.setGpuHint({ name: 'RTX 4050 Laptop', vramMB: 6144 });
  const out = await eng.run({ mode: 'restyle', prompt: 'anime', imageB64: JPEG, w: 768, h: 512, fast: true });
  assert.equal(out.ok, true, JSON.stringify(out)); assert.equal(out.model, 'dreamshaper-xl-lightning');
  const last = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).pop().args;
  assert.ok(last.includes('-m') && last.includes('-i') && last.includes('--type') && last.includes('--clip-on-cpu'), last.join(' '));
  // FLUX asked without it installed: still not-installed
  assert.equal((await eng.run({ mode: 'image', prompt: 'x', w: 512, h: 512 })).error, 'not-installed');
  // installing FLUX afterwards keeps the fast model
  const r2 = await eng.install(() => {});
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(eng.status().fast.ready, true); assert.equal(eng.status().ready, true);
  // removing only the fast model keeps FLUX
  await eng.removeFast();
  assert.equal(eng.status().fast.ready, false); assert.equal(eng.status().ready, true);
});

// ---------------------------------------------------------------- 🟩 NVIDIA (CUDA) build

test('cuda: the Windows CUDA 12 build and its runtime are picked from the release', () => {
  const rel = { tag_name: 'master-1106-532d2c1', assets: [
    'cudart-sd-bin-win-cu12-x64.zip', 'sd-master-532d2c1-bin-win-cpu-x64.zip', 'sd-master-532d2c1-bin-win-cuda12-x64.zip',
    'sd-master-532d2c1-bin-win-rocm-10.1.0-x64.zip', 'sd-master-532d2c1-bin-win-vulkan-x64.zip'].map((name) => ({ name, size: 10, browser_download_url: 'https://x/' + name })) };
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'cuda').name, 'sd-master-532d2c1-bin-win-cuda12-x64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'cudart').name, 'cudart-sd-bin-win-cu12-x64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'win32', 'vulkan').name, 'sd-master-532d2c1-bin-win-vulkan-x64.zip');
  assert.equal(L.pickReleaseAsset(rel, 'linux', 'cuda'), null);
});

function runtimeZip(name) {
  const dir = fs.mkdtempSync(path.join(TMP, 'rt-'));
  fs.writeFileSync(path.join(dir, 'cudart64_12.dll'), 'fake cudart'); fs.writeFileSync(path.join(dir, 'cublas64_12.dll'), 'fake cublas');
  const z = path.join(dir, name); execFileSync('zip', ['-qj', z, path.join(dir, 'cudart64_12.dll'), path.join(dir, 'cublas64_12.dll')]);
  const data = fs.readFileSync(z); return { name, data, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') };
}

test('cuda: install puts NVIDIA\'s runtime next to sd-cli; a build that sees no NVIDIA card falls back to Vulkan', { skip: process.platform === 'win32' }, async (t) => {
  // the Linux test platform stands in for Windows (the fake engine is a Node script)
  L.ASSET_PATTERNS.linux.cuda = [/-bin-linux-test-cuda\.zip$/i]; L.CUDART.linux = [/^cudart-test\.zip$/i];
  t.after(() => { delete L.ASSET_PATTERNS.linux.cuda; delete L.CUDART.linux; delete process.env.FAKE_SD_CUDA; });
  const state = mockState();
  state.engines.push(engineZip('sd-master-test-bin-linux-test-cuda.zip'), runtimeZip('cudart-test.zip'));
  const { server } = await startMock(state);
  t.after(() => server.close());
  process.env.FAKE_SD_CUDA = '1';
  const root = path.join(TMP, 'root-cuda');
  const eng = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  const r = await eng.install(() => {}, { variant: 'cuda' });
  assert.equal(r.ok, true, JSON.stringify(r));
  const st = eng.status();
  assert.equal(st.engine.variant, 'cuda'); assert.equal(st.engine.cudaFellBack, false);
  const binDir = path.join(root, 'engine', 'bin');
  assert.ok(fs.existsSync(path.join(binDir, 'cudart64_12.dll')) && fs.existsSync(path.join(binDir, 'cublas64_12.dll')), 'runtime next to sd-cli');
  const out = await eng.run({ mode: 'image', prompt: 'x', w: 256, h: 256 });
  assert.equal(out.ok, true, JSON.stringify(out));
  // a computer where the CUDA build sees no NVIDIA card: the general build instead, the models kept
  delete process.env.FAKE_SD_CUDA;
  const r2 = await eng.install(() => {}, { variant: 'cuda' });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(eng.status().engine.variant, 'vulkan'); assert.equal(eng.status().engine.cudaFellBack, true);
  assert.equal(eng.status().ready, true);
});

// ---------------------------------------------------------------- 🔁 the model kept loaded between pictures (sd-server)

test('server args drop only what belongs to one picture', () => {
  const a = L.buildArgs({ diffusion: 'd', llm: 'l', vae: 'v' }, { mode: 'restyle', prompt: 'p', w: 512, h: 512, seed: 1 }, { out: 'o', ref: 'r', clipCpu: true, vaeTiling: true, fa: true, maxVram: 4 });
  assert.deepEqual(L.serverArgs(a), ['--diffusion-model', 'd', '--vae', 'v', '--llm', 'l', '--cfg-scale', '1.0', '--sampling-method', 'euler', '--steps', '4', '--clip-on-cpu', '--vae-tiling', '--diffusion-fa', '--max-vram', '4']);
  const f = L.buildFastArgs('m', { mode: 'restyle', prompt: 'p', w: 512, h: 512, seed: 1 }, { out: 'o', ref: 'r', q8: true });
  assert.deepEqual(L.serverArgs(f), ['-m', 'm', '--cfg-scale', L.FAST.cfg, '--sampling-method', L.FAST.sampler, '--steps', String(L.FAST.steps), '--type', 'q8_0']);
  const img = Buffer.from('abc');
  assert.deepEqual(L.serverBody({ mode: 'restyle', prompt: 'p', w: 512, h: 768, seed: 7, image: img }, true).init_image, img.toString('base64'));
  assert.equal(L.serverBody({ mode: 'restyle', prompt: 'p', w: 512, h: 768, seed: 7, image: img }, true).strength, Number(L.FAST.strength));
  assert.deepEqual(L.serverBody({ mode: 'restyle', prompt: 'p', w: 512, h: 768, seed: 7, image: img }, false).ref_images, [img.toString('base64')]);
  assert.equal(L.serverPct({ stage: 'sampling', completed: 2, total: 4 }, 1), 60);
  assert.equal(L.serverPct({ stage: 'preparing' }, 60), 60, 'never backwards');
});

test('server: one start for many pictures, cancel, idle release, fallback to sd-cli', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  const { server } = await startMock(state);
  t.after(() => server.close());
  const sdLog = path.join(TMP, 'sd-log-srv.jsonl'); process.env.FAKE_SD_LOG = sdLog;
  t.after(() => { delete process.env.FAKE_SRV_NO_API; delete process.env.FAKE_SRV_FAIL; });
  const root = path.join(TMP, 'root-srv');
  const eng = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true, serverIdleMs: 1500 });
  t.after(() => eng.shutdown());
  assert.equal((await eng.install(() => {})).ok, true);
  const srvBin = path.join(root, 'engine', 'bin', 'sd-server');
  fs.copyFileSync(path.join(__dirname, 'fake-sd-server.js'), srvBin); fs.chmodSync(srvBin, 0o755);
  const lines = () => fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  fs.rmSync(sdLog, { force: true });

  const pr = [];
  const a = await eng.run({ mode: 'restyle', prompt: 'watercolor', imageB64: JPEG, w: 1024, h: 768, seed: 5 }, (p) => pr.push(p.pct));
  assert.equal(a.ok, true, JSON.stringify(a)); assert.equal(a.kept, true); assert.equal(a.warm, false);
  assert.equal(Buffer.from(a.image, 'base64').readUInt32BE(0), 0x89504e47);
  assert.ok(pr.length && pr[pr.length - 1] >= 90 && pr.every((v, i) => !i || v >= pr[i - 1]), pr.join(','));
  assert.equal(eng.status().kept, true);
  assert.equal(fs.existsSync(path.join(root, 'server.key')), false, 'the key file is gone once the server read it');
  const b = await eng.run({ mode: 'image', prompt: 'a cat', w: 512, h: 512, seed: 6 });
  assert.equal(b.ok, true, JSON.stringify(b)); assert.equal(b.warm, true, 'the second picture used the loaded model');
  let L1 = lines();
  assert.equal(L1.filter((x) => x.start === true).length, 1, 'one server start for two pictures');
  assert.equal(L1.filter((x) => !x.server).length, 0, 'sd-cli not used');
  const jobs = L1.filter((x) => x.job);
  assert.equal(jobs.length, 2);
  assert.deepEqual(jobs[0].body.ref_images, ['b64']); assert.equal(jobs[0].body.width, 1024); assert.equal(jobs[0].body.seed, 5); assert.equal(jobs[0].body.prompt, 'watercolor');
  assert.deepEqual(jobs[1].body.ref_images, []);
  const start = L1.find((x) => x.start === true).args;
  assert.ok(start.includes('--diffusion-model') && start.includes('--clip-on-cpu') && !start.includes('-p'), start.join(' '));

  // cancel while it draws: cancelled, the server keeps the model
  const pc = eng.run({ mode: 'image', prompt: 'slow', w: 512, h: 512 });
  await new Promise((r) => setTimeout(r, 700));
  assert.equal(eng.cancel(), true);
  assert.equal((await pc).error, 'cancelled');
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(lines().some((x) => x.cancel), 'the job was cancelled on the server');
  assert.equal(eng.status().kept, true);

  // nothing for a while: the model is let go
  await new Promise((r) => setTimeout(r, 2200));
  assert.equal(eng.status().kept, false, 'released after the idle time');
  // the panel's button
  assert.equal((await eng.run({ mode: 'image', prompt: 'x', w: 512, h: 512 })).ok, true);
  assert.equal(eng.status().kept, true);
  assert.equal((await eng.release()).released, true);
  assert.equal(eng.status().kept, false);

  // a failed picture on the server: the same picture again with sd-cli
  process.env.FAKE_SRV_FAIL = '1';
  fs.rmSync(sdLog, { force: true });
  const c = await eng.run({ mode: 'image', prompt: 'x', w: 512, h: 512 });
  assert.equal(c.ok, true, JSON.stringify(c)); assert.equal(c.kept, undefined, 'made by sd-cli');
  L1 = lines();
  assert.ok(L1.some((x) => x.job) && L1.some((x) => !x.server), 'server tried, then sd-cli');
  delete process.env.FAKE_SRV_FAIL;
});

test('server: an older engine without the API -> sd-cli for the session', { skip: process.platform === 'win32' }, async (t) => {
  const state = mockState();
  const { server } = await startMock(state);
  t.after(() => server.close());
  const sdLog = path.join(TMP, 'sd-log-old.jsonl'); process.env.FAKE_SD_LOG = sdLog;
  process.env.FAKE_SRV_NO_API = '1';
  t.after(() => { delete process.env.FAKE_SRV_NO_API; });
  const root = path.join(TMP, 'root-old');
  const eng = L.createEngine({ root, hfBase: state.base + '/hf', ghApi: state.base + '/gh', platform: 'linux', anySize: true });
  t.after(() => eng.shutdown());
  assert.equal((await eng.install(() => {})).ok, true);
  const srvBin = path.join(root, 'engine', 'bin', 'sd-server');
  fs.copyFileSync(path.join(__dirname, 'fake-sd-server.js'), srvBin); fs.chmodSync(srvBin, 0o755);
  fs.rmSync(sdLog, { force: true });
  for (let i = 0; i < 2; i++) assert.equal((await eng.run({ mode: 'image', prompt: 'x', w: 512, h: 512 })).ok, true);
  const L1 = fs.readFileSync(sdLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(L1.filter((x) => x.start === true).length, 1, 'tried once only');
  assert.equal(L1.filter((x) => !x.server).length, 2, 'both pictures by sd-cli');
  assert.equal(eng.status().kept, false);
});
