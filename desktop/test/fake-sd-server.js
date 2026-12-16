#!/usr/bin/env node
// Stand-in for stable-diffusion.cpp's sd-server in tests: checks the model arguments the way fake-sd-cli does, answers the
// native async API (GET /sdcpp/v1/capabilities, POST /sdcpp/v1/img_gen, GET /sdcpp/v1/jobs/{id}, POST .../cancel) behind
// the key from --api-key-file, and logs one JSON line at start and per job to FAKE_SD_LOG.
// Env: FAKE_SRV_NO_API=1 (an older server: 404 on the native API), FAKE_SRV_FAIL=1 (every job fails), FAKE_SD_SLOW (ms per job)
'use strict';
const fs = require('fs');
const http = require('http');
const args = process.argv.slice(2);
const log = process.env.FAKE_SD_LOG;
const get = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const write = (o) => { if (log) fs.appendFileSync(log, JSON.stringify(Object.assign({ server: true, pid: process.pid }, o)) + '\n'); };
for (const f of ['-p', '-o', '-W', '-H', '--seed', '-r', '-i', '--strength', '-n']) if (args.includes(f)) { console.error('error: per-picture argument at start: ' + f); process.exit(2); }
const one = get('-m') !== undefined;
for (const f of one ? ['-m'] : ['--diffusion-model', '--vae', '--llm']) if (!get(f) || !fs.existsSync(get(f))) { console.error('[ERROR] no file ' + get(f)); process.exit(3); }
const key = get('--api-key-file') ? fs.readFileSync(get('--api-key-file'), 'utf8').trim() : '';
const port = Number(get('--listen-port'));
if (get('--listen-ip') !== '127.0.0.1' || !port || !key) { console.error('error: listen/key'); process.exit(4); }
const steps = Number(get('--steps')) || 4;
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const jobs = new Map();
let n = 0;
write({ start: true, args });
http.createServer((req, res) => {
  const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.headers.authorization !== 'Bearer ' + key) return json(401, { error: 'unauthorized' });
  if (process.env.FAKE_SRV_NO_API && req.url.startsWith('/sdcpp/')) return json(404, { error: 'not found' });
  const ch = [];
  req.on('data', (c) => ch.push(c));
  req.on('end', () => {
    if (req.method === 'GET' && req.url === '/sdcpp/v1/capabilities') return json(200, { model: 'fake' });
    if (req.method === 'POST' && req.url === '/sdcpp/v1/img_gen') {
      let body;
      try { body = JSON.parse(Buffer.concat(ch).toString('utf8')); } catch { return json(400, { error: 'json' }); }
      if (!body.prompt || !(body.width > 0) || !(body.height > 0)) return json(400, { error: 'fields' });
      const id = 'job_' + (++n);
      const j = { id, kind: 'img_gen', status: 'generating', progress: { stage: 'sampling', completed: 0, total: steps }, result: null, error: null };
      jobs.set(id, j);
      write({ job: id, body: Object.assign({}, body, { init_image: body.init_image ? 'b64' : undefined, ref_images: (body.ref_images || []).map(() => 'b64') }) });
      const slow = /^slow\b/.test(body.prompt) ? 3000 : Number(process.env.FAKE_SD_SLOW || 0);   // the env is read at start; a slow job by its prompt
      let k = 0;
      const tick = () => {
        if (j.status !== 'generating') return;
        if (j.cancel) { j.status = 'cancelled'; j.error = { code: 'cancelled', message: 'job cancelled by client' }; return; }
        if (k < steps) { k++; j.progress = { stage: 'sampling', completed: k, total: steps }; return setTimeout(tick, slow / steps); }
        if (process.env.FAKE_SRV_FAIL) { j.status = 'failed'; j.error = { code: 'generation_failed', message: 'generate_image returned empty results' }; return; }
        j.status = 'completed'; j.result = { output_format: 'png', images: [{ index: 0, b64_json: PNG }] };
      };
      setTimeout(tick, 10);
      return json(202, { id, kind: 'img_gen', status: 'queued', poll_url: '/sdcpp/v1/jobs/' + id });
    }
    let m = /^\/sdcpp\/v1\/jobs\/([\w-]+)(\/cancel)?$/.exec(req.url);
    if (m && jobs.has(m[1])) {
      const j = jobs.get(m[1]);
      if (m[2] && req.method === 'POST') { j.cancel = true; write({ cancel: j.id }); }
      return json(200, j);
    }
    json(404, { error: 'not found' });
  });
}).listen(port, '127.0.0.1');
process.on('SIGTERM', () => { write({ stop: true }); process.exit(0); });
