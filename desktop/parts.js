// What is installed on this computer. The installer is small: it carries the program, and the heavy files of each kind of work
// ("parts") come only if the owner ticked it, on the installer's own page (build/installer.nsh) or later in the program ("מה מותקן").
// Plain Node, testable without Electron (test/parts.test.js); main.js only wires it to IPC.
//
// The choice is a small ini file in the user's profile (the installer reads it back, so running it again shows what is ticked now):
//   [parts]  stamp=12345  magnets=1  ai=1  designer=0 …
// No such file (a program updated by itself, a silent installation) = everything, as it was before.
// app/parts.json (written by scripts/copy-app.mjs) lists every file of every part with its size, SHA-256 and pinned addresses.
// A file is used only after its SHA-256 matched. A part that is missing still works with internet: the page takes it from the site.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const KEYS = ['magnets', 'ai', 'designer', 'clip', 'booth', 'strips', 'qr', 'frames', 'engine', 'guide'];

function parseIni(text) {
  const out = { stamp: '', on: {} }; let any = false;
  for (const line of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\s*([a-z]+)\s*=\s*([\w-]{0,40})\s*$/.exec(line); if (!m) continue;
    if (m[1] === 'stamp') out.stamp = m[2]; else if (KEYS.includes(m[1])) { out.on[m[1]] = m[2] === '1'; any = true; }
  }
  if (!any) return null;
  for (const k of KEYS) if (!(k in out.on)) out.on[k] = true;      // a kind of work that is newer than the file
  return out;
}
const writeIni = (c) => '[parts]\r\nstamp=' + c.stamp + '\r\n' + KEYS.map((k) => k + '=' + (c.on[k] ? 1 : 0)).join('\r\n') + '\r\n';
const read = (f) => { try { return parseIni(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/**
 * @param {{root:string, ini:string, installerIni?:string, manifest:{parts:Object<string,{p:string,n:number,sha:string,u:string[]}[]>}, fetch:typeof fetch, log?:Function, pause?:number}} o
 */
function createParts(o) {
  const parts = (o.manifest && o.manifest.parts) || {}, pause = o.pause === undefined ? 4000 : o.pause, log = o.log || (() => {});
  const all = new Map(); for (const id of Object.keys(parts)) for (const f of parts[id]) all.set(f.p, f);
  const at = (p) => path.join(o.root, 'files', ...p.split('/')), index = path.join(o.root, 'index.json');
  let have = {}; try { have = JSON.parse(fs.readFileSync(index, 'utf8')) || {}; } catch { have = {}; }
  const ok = new Set(); for (const [p, f] of all) { try { if (have[p] === f.sha && fs.statSync(at(p)).size === f.n) ok.add(p); } catch { /* not here */ } }
  let running = null, again = false, stop = null, error = '', now = null, tell = () => {};

  // a fresh run of the installer leaves its choice beside the program: it replaces the one in the profile
  const fresh = o.installerIni ? read(o.installerIni) : null; let choice = read(o.ini);
  function keep(c) { choice = c; fs.mkdirSync(path.dirname(o.ini), { recursive: true }); fs.writeFileSync(o.ini, writeIni(c)); }
  if (fresh && fresh.stamp && (!choice || choice.stamp !== fresh.stamp)) { try { keep(fresh); } catch { choice = fresh; } }

  const wanted = (id) => !choice || choice.on[id] !== false;
  const need = () => { const s = new Set(); for (const id of Object.keys(parts)) if (wanted(id)) for (const f of parts[id]) s.add(f.p); return s; };
  function saveIndex() { const j = {}; for (const p of ok) j[p] = all.get(p).sha; fs.mkdirSync(o.root, { recursive: true }); fs.writeFileSync(index + '.tmp', JSON.stringify(j)); fs.renameSync(index + '.tmp', index); }

  function status() {
    const out = { stamp: choice ? choice.stamp : '', choice: choice ? { ...choice.on } : null, busy: !!running, error, parts: {} };
    for (const id of Object.keys(parts)) {
      let total = 0, done = 0; for (const f of parts[id]) { total += f.n; done += ok.has(f.p) ? f.n : now && now.p === f.p ? now.done : 0; }
      out.parts[id] = { total, done, ready: parts[id].every((f) => ok.has(f.p)), wanted: wanted(id) };
    }
    return out;
  }

  /** The address of an installed file, or ''. rel: below /devops-hub/, with "/". */
  function file(rel) { return ok.has(rel) ? at(rel) : ''; }

  // the files of parts that are not ticked, and files no version uses any more
  function clean() {
    const keepSet = need(); let n = 0;
    (function walk(dir, rel) {
      let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const r = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) { walk(path.join(dir, e.name), r); try { fs.rmdirSync(path.join(dir, e.name)); } catch { /* not empty */ } continue; }
        if (keepSet.has(r) && ok.has(r) || keepSet.has(r.replace(/\.part$/, ''))) continue;
        try { fs.unlinkSync(path.join(dir, e.name)); ok.delete(r); n++; } catch { /* in use: next time */ }
      }
    })(path.join(o.root, 'files'), '');
    if (n) { saveIndex(); log('parts: removed ' + n + ' files'); }
  }

  async function one(f, signal) {
    const to = at(f.p), tmp = to + '.part'; fs.mkdirSync(path.dirname(to), { recursive: true });
    let last = null;
    for (const url of f.u) {
      let have0 = 0; try { have0 = fs.statSync(tmp).size; } catch { /* from the start */ } if (have0 >= f.n) { try { fs.unlinkSync(tmp); } catch { /* ignore */ } have0 = 0; }
      let fd = null;
      try {
        const res = await o.fetch(url, { signal, cache: 'no-store', headers: have0 ? { Range: 'bytes=' + have0 + '-' } : {} });
        if (!res.ok || !res.body) throw new Error('http-' + res.status);
        if (have0 && res.status !== 206) have0 = 0;      // the server began again
        const hash = crypto.createHash('sha256'); if (have0) hash.update(fs.readFileSync(tmp));
        fd = fs.openSync(tmp, have0 ? 'a' : 'w'); let done = have0; now = { p: f.p, done };
        const rd = res.body.getReader(); for (;;) { const x = await rd.read(); if (x.done) break; const b = Buffer.from(x.value); done += b.length; if (done > f.n) throw new Error('size'); fs.writeSync(fd, b); hash.update(b); now = { p: f.p, done }; tell(); }
        fs.closeSync(fd); fd = null;
        if (done < f.n) throw new Error('cut');      // the rest comes next time, from here
        if (hash.digest('hex') !== f.sha) { fs.unlinkSync(tmp); throw new Error('sha'); }
        fs.renameSync(tmp, to); ok.add(f.p); saveIndex(); now = null; tell(); return;
      } catch (e) {
        if (fd !== null) try { fs.closeSync(fd); } catch { /* closed */ } if (e.message === 'size') try { fs.unlinkSync(tmp); } catch { /* gone */ }
        now = null; if (signal.aborted) throw e; if (e.code === 'ENOSPC') throw Object.assign(new Error('disk-full'), { fatal: true }); last = e; log('parts: ' + f.p + ' ' + e.message);
      }
    }
    throw last || new Error('no address');
  }

  /** Brings the computer to the choice: removes what is not ticked, downloads what is missing. One run at a time. */
  function sync() {
    if (running) { again = true; if (stop) stop.abort(); return running; }
    running = (async () => {
      do {
        again = false; error = ''; stop = new AbortController(); clean(); const list = [...need()].filter((p) => !ok.has(p)).map((p) => all.get(p)).sort((a, b) => a.n - b.n);
        if (list.length) { tell(true); log('parts: ' + list.length + ' files to get'); }
        for (const f of list) {
          for (let i = 1; !again; i++) {
            try { await one(f, stop.signal); break; } catch (e) { if (again || stop.signal.aborted) break; if (e.fatal || i >= 3) { error = e.fatal ? e.message : 'download-failed'; break; } await new Promise((r) => setTimeout(r, i * pause)); }
          }
          if (again || error || stop.signal.aborted) break;
        }
      } while (again);
    })().catch((e) => { error = 'failed'; log('parts: ' + (e && e.message)); }).finally(() => { running = null; stop = null; now = null; tell(true); });
    return running;
  }

  /** A new choice from the program's own window. */
  function set(on) {
    const c = { stamp: choice ? choice.stamp : 'app', on: {} }; for (const k of KEYS) c.on[k] = on && k in on ? on[k] === true : wanted(k);
    keep(c); sync(); return status();
  }
  const missing = () => [...need()].some((p) => !ok.has(p));
  return { status, file, sync, set, missing, shutdown() { again = false; if (stop) stop.abort(); }, onChange(fn) { let t = 0; tell = (force) => { if (force || Date.now() - t > 400) { t = Date.now(); fn(status()); } }; } };
}

module.exports = { createParts, parseIni, KEYS };
