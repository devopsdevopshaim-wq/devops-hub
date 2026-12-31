// Living photos on this computer: runs the person's own Wan2GP (WanGP) for the event film (frame-studio/clip/), with no window and
// no files to carry. Plain Node, testable without Electron (test/wan.test.js); main.js only wires it to IPC.
// The page sends photos and texts. The Python program that runs is the one inside the installer, never one from the page or the site.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');

const SIZES = ['480x832', '832x480'];
const MAX_JOBS = 40, MAX_PHOTO = 8 << 20;

function isWan(dir) { try { return !!dir && fs.existsSync(path.join(dir, 'wgp.py')); } catch { return false; } }

/** The Python of a Wan2GP folder: the environments its installers make. */
function pythonOf(dir, home, platform) {
  const exe = platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'], conda = platform === 'win32' ? ['python.exe'] : ['bin', 'python'];
  const list = ['venv', '.venv', 'env', 'env_uv', 'env_venv'].map((v) => path.join(dir, v, ...exe));
  for (const v of [path.join(dir, 'env_conda'), path.join(dir, 'env'), path.join(home, 'Miniconda3', 'envs', 'wan2gp'), path.join(home, 'Anaconda3', 'envs', 'wan2gp')]) list.push(path.join(v, ...conda));
  return list.find((p) => fs.existsSync(p)) || '';
}

/** What the page sent, or an error word. Names become file names, so only plain ones pass. */
function validate(o) {
  if (!o || typeof o !== 'object' || !SIZES.includes(o.size) || !Array.isArray(o.jobs) || !o.jobs.length || o.jobs.length > MAX_JOBS) return { error: 'bad-input' };
  const seen = new Set(), jobs = [];
  for (const j of o.jobs) {
    if (!j || typeof j.name !== 'string' || !/^\w[\w-]{0,59}$/.test(j.name) || seen.has(j.name)) return { error: 'bad-input' };
    if (typeof j.prompt !== 'string' || !j.prompt || j.prompt.length > 4000 || typeof j.photo !== 'string' || j.photo.length > MAX_PHOTO * 1.4) return { error: 'bad-input' };
    const photo = Buffer.from(j.photo, 'base64'); if (photo[0] !== 0xff || photo[1] !== 0xd8) return { error: 'bad-input' };
    seen.add(j.name); jobs.push({ name: j.name, prompt: j.prompt, photo });
  }
  return { size: o.size, jobs };
}

/** Reads what the program prints: which photo is being made, how far, and which clip is ready. */
function createParser(on) {
  let buf = '', name = '';
  return (text) => {
    buf += text; const lines = buf.split(/[\r\n]+/); buf = lines.pop().slice(-4000);
    for (const l of lines) {
      let m;
      if ((m = /^=== (\d+)\/(\d+)\s+([\w-]+)/.exec(l))) { name = m[3]; on({ k: 'start', name, n: +m[1], of: +m[2] }); }
      else if (/^Ready after/.test(l)) { on({ k: 'ready', name }); name = ''; }
      else if (/^FAILED:/.test(l)) { on({ k: 'failed', name }); name = ''; }
      else if (/^Loading (Model|Text Encoder)/.test(l)) on({ k: 'load', name });
      else if ((m = /(\d{1,3})%\|.*?([\d.]+[kMG]?)\/([\d.]+[kMG]?)/.exec(l))) on({ k: /[MG]$/.test(m[3]) ? 'download' : 'step', name, pct: Math.min(100, +m[1]) });
    }
  };
}

function createWan({ root, home, script, platform = process.platform, places, log = () => {} }) {
  const memo = path.join(root, 'folder.json');
  let child = null, busy = false, stopped = false;

  function find() {
    let saved = ''; try { saved = JSON.parse(fs.readFileSync(memo, 'utf8')).dir || ''; } catch { /* not chosen yet */ }
    const near = places || [home, path.join(home, 'Desktop'), path.join(home, 'Documents'), path.join(home, 'Downloads'), ...(platform === 'win32' ? ['C:\\', 'D:\\', 'E:\\'] : [])];
    return [saved, ...near.map((d) => path.join(d, 'Wan2GP'))].find(isWan) || '';
  }
  function status() { const dir = find(); return { found: !!dir, ready: !!dir && !!pythonOf(dir, home, platform), dir, busy }; }
  /** A folder the person picked in the program's own dialog: Wan2GP itself, or the folder that holds it. */
  function choose(dir) {
    const d = [dir, path.join(String(dir || ''), 'Wan2GP')].find(isWan); if (!d) return { ok: false, error: 'not-wan' };
    fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(memo, JSON.stringify({ dir: d })); return { ok: true, ...status() };
  }
  function kill() {
    const c = child; if (!c) return;
    // python.exe of a venv starts the real Python as a child of its own: end the whole tree, or the card stays taken
    if (platform === 'win32') execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'), ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true }, () => {});
    else { try { process.kill(-c.pid, 'SIGKILL'); } catch { c.kill('SIGKILL'); } }
  }

  async function run(input, on = () => {}) {
    if (busy) return { ok: false, error: 'busy' };
    const v = validate(input); if (v.error) return { ok: false, error: v.error };
    const dir = find(); if (!dir) return { ok: false, error: 'no-wan' };
    const py = pythonOf(dir, home, platform); if (!py) return { ok: false, error: 'no-python' };
    busy = true; stopped = false; const made = [], failed = [];
    // a folder of its own for every run: the last one may still be on its way out when the button is pressed again
    const kit = path.join(root, 'run-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    try {
      for (const d of await fs.promises.readdir(root).catch(() => [])) if (d.startsWith('run-')) await fs.promises.rm(path.join(root, d), { recursive: true, force: true }).catch(() => {});   // left by a crash
      await fs.promises.mkdir(path.join(kit, 'photos'), { recursive: true });
      await fs.promises.writeFile(path.join(kit, 'animate.py'), await script());
      await fs.promises.writeFile(path.join(kit, 'jobs.json'), JSON.stringify({ size: v.size, seconds: 5, jobs: v.jobs.map(({ name, prompt }) => ({ name, prompt })) }));
      for (const j of v.jobs) await fs.promises.writeFile(path.join(kit, 'photos', j.name + '.jpg'), j.photo);
      const names = new Set(v.jobs.map((j) => j.name));
      const parse = createParser((e) => {
        if (e.name && !names.has(e.name)) return;
        if (e.k === 'ready' && e.name) { try { on({ k: 'clip', name: e.name, clip: fs.readFileSync(path.join(kit, 'clips', e.name + '.mp4')).toString('base64') }); made.push(e.name); } catch (x) { log('wan: ' + x.message); failed.push(e.name); on({ k: 'failed', name: e.name }); } }
        else { if (e.k === 'failed') failed.push(e.name); on(e); }
      });
      const bin = path.dirname(py), env = { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8', PATH: [bin, path.join(bin, '..', 'Library', 'bin'), process.env.PATH || process.env.Path || ''].join(path.delimiter) };
      if (platform === 'win32') delete env.Path;
      const code = stopped ? 1 : await new Promise((done) => {
        child = spawn(py, ['animate.py', dir], { cwd: kit, env, windowsHide: true, detached: platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
        for (const s of [child.stdout, child.stderr]) { s.setEncoding('utf8'); s.on('data', parse); }
        child.on('error', (e) => { log('wan: ' + e.message); done(-1); }); child.on('close', done);
      });
      child = null; parse('\n');
      if (stopped) return { ok: false, error: 'stopped', made };
      let why = '', detail = '';
      if (code) { try { const t = (await fs.promises.readFile(path.join(kit, 'report.txt'), 'utf8')).replace(/^\ufeff/, ''), at = t.indexOf('-'.repeat(40)); why = t.slice(0, at < 0 ? 600 : at).trim().slice(0, 600); detail = t.slice(-3000); } catch { /* it ended before the report */ } }
      return { ok: !code, error: code ? 'failed' : undefined, why, detail, made, failed };
    } catch (e) { log('wan: ' + e.message); return { ok: false, error: 'failed', why: '', detail: String(e.message).slice(0, 300), made, failed }; }
    finally {
      child = null; busy = false;
      // the photos do not stay on the disk; Windows may hold a file for a moment after the program ended
      fs.promises.rm(kit, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
    }
  }
  function cancel() { if (!busy) return { ok: false }; stopped = true; kill(); return { ok: true }; }
  function shutdown() { stopped = true; kill(); }
  return { status, choose, run, cancel, shutdown };
}

module.exports = { createWan, createParser, validate, pythonOf, isWan };
