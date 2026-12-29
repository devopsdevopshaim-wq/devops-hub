// 📱 The booth tablet over the hall's Wi-Fi (v288): a small web server on this computer that a tablet on the same network
// opens (a QR code in the booth's settings). The tablet is only a screen: the guest takes a photo, picks one of the owner's
// designs and approves the result; the photo, the AI design (the local engine on this computer's graphics card) and the
// print all happen here, in the studio window, which answers every request (main.js passes them on).
//
// Plain Node (no Electron imports), so it can be tested without Electron. Safety:
//   - off until the owner turns it on in the studio, and off again when the program closes;
//   - every request carries a random key (a new one every time it is turned on) that is only in the QR code;
//   - only the booth page and a short list of operations; bodies up to 16 MB; one design at a time (the studio queues).
'use strict';

const http = require('node:http');
const os = require('node:os');
const crypto = require('node:crypto');

const PORT = 8790;                     // the usual port; a free one when it is taken
const MAX_BODY = 16 * 1024 * 1024;     // a phone photo as base64 JPEG, with room
const ASK_TIMEOUT_MS = 4 * 60 * 1000;  // an AI design on a slow card; the studio answers sooner
const OPS = ['config', 'photo', 'design', 'print', 'retake', 'ping'];

// the addresses a tablet on this computer's network can reach: private IPv4 first (home and hall routers)
function lanIPs(ifaces) {
  const all = [];
  const src = ifaces || os.networkInterfaces();
  for (const name of Object.keys(src)) {
    for (const a of src[name] || []) {
      if (!a || a.internal || (a.family !== 'IPv4' && a.family !== 4)) continue;
      if (/^169\.254\./.test(a.address)) continue;   // no DHCP answer: not a network a tablet is on
      all.push({ ip: a.address, name });
    }
  }
  const rank = (ip) => (/^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 5);
  const virtual = (n) => /vmware|virtualbox|vethernet|hyper-v|wsl|docker|vpn|tailscale|zerotier|loopback/i.test(n);
  all.sort((a, b) => (virtual(a.name) - virtual(b.name)) || (rank(a.ip) - rank(b.ip)));
  return [...new Set(all.map((x) => x.ip))];
}

function same(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

function createBoothLan(opts) {
  const page = opts.page;        // () => Promise<string|Buffer>: the tablet page (booth-tab.html)
  const ask = opts.ask;          // (op, data) => Promise<object>: the studio's answer
  const log = opts.log || (() => {});
  const port0 = opts.port || PORT;
  let server = null, key = '', port = 0, seen = 0, last = 0;

  function info() {
    const ips = server ? lanIPs(opts.ifaces) : [];
    return { ok: true, on: !!server, port, key: server ? key : '', ips, urls: ips.map((ip) => 'http://' + ip + ':' + port + '/?k=' + key), seen, last };
  }

  function send(res, status, body, type) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
    res.writeHead(status, {
      'Content-Type': type || 'application/json; charset=utf-8',
      'Content-Length': buf.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      Connection: 'close',   // a few requests a minute: no idle sockets left open on the hall's network
    });
    res.end(buf);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let n = 0; const parts = [];
      req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { if (!parts.over) { parts.over = true; reject(Object.assign(new Error('too-big'), { status: 413 })); } return; } parts.push(c); });
      req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
      req.on('error', reject);
    });
  }

  function withTimeout(p) {
    let t;
    return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('timeout'), { status: 504 })), ASK_TIMEOUT_MS); })]).finally(() => clearTimeout(t));
  }

  async function handle(req, res) {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, { ok: false, error: 'bad-url' }); }
    try {
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/booth')) {
        if (!same(url.searchParams.get('k'), key)) return send(res, 403, '<!doctype html><meta charset="utf-8"><title>🔒</title><p style="font:20px sans-serif;text-align:center;margin-top:20vh">🔒 סורקים שוב את הקוד מהמחשב · Scan the code on the computer again</p>', 'text/html; charset=utf-8');
        const html = await page();
        seen++; last = Date.now();
        return send(res, 200, html, 'text/html; charset=utf-8');
      }
      if (req.method === 'POST' && url.pathname === '/api') {
        if (!same(req.headers['x-booth-key'], key)) { req.resume(); return send(res, 403, { ok: false, error: 'key' }); }
        let msg;
        try { msg = JSON.parse(await readBody(req)); } catch (e) { return send(res, e.status || 400, { ok: false, error: e.status === 413 ? 'too-big' : 'bad-json' }); }
        const op = msg && typeof msg.op === 'string' ? msg.op : '';
        if (!OPS.includes(op)) return send(res, 400, { ok: false, error: 'op' });
        last = Date.now();
        if (op === 'ping') return send(res, 200, { ok: true });
        const out = await withTimeout(Promise.resolve(ask(op, msg.data && typeof msg.data === 'object' ? msg.data : {})));
        return send(res, 200, out && typeof out === 'object' ? out : { ok: false, error: 'no-answer' });
      }
      if (req.method === 'GET' && url.pathname === '/favicon.ico') return send(res, 204, '', 'text/plain');
      return send(res, 404, { ok: false, error: 'not-found' });
    } catch (e) {
      log('booth-lan: ' + (e && e.message));
      return send(res, e && e.status ? e.status : 500, { ok: false, error: e && e.status === 504 ? 'timeout' : 'failed' });
    }
  }

  function listen(p) {
    return new Promise((resolve, reject) => {
      const s = http.createServer((req, res) => { handle(req, res); });
      s.requestTimeout = ASK_TIMEOUT_MS + 30000;
      s.once('error', reject);
      s.listen(p, '0.0.0.0', () => { s.removeListener('error', reject); resolve(s); });
    });
  }

  // a key the studio kept (the same QR code after a restart of the program), or a new one
  async function start(want) {
    if (server) return info();
    key = typeof want === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(want) ? want : crypto.randomBytes(12).toString('base64url');
    try { server = await listen(port0); } catch { server = await listen(0); }
    port = server.address().port; seen = 0; last = 0;
    log('booth-lan: on, port ' + port);
    return info();
  }

  function stop() {
    if (server) { try { server.close(); if (server.closeAllConnections) server.closeAllConnections(); } catch { /* closing anyway */ } }
    server = null; key = ''; port = 0;
    return info();
  }

  return { start, stop, info };
}

module.exports = { createBoothLan, lanIPs, PORT };
