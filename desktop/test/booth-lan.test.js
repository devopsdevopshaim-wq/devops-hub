'use strict';
// The booth tablet's server (booth-lan.js): the key, the page, the operations, the limits.
const test = require('node:test');
const assert = require('node:assert');
const { createBoothLan, lanIPs } = require('../booth-lan');

async function up(ask) {
  const calls = [];
  const lan = createBoothLan({ port: 0, page: async () => '<!doctype html><title>booth</title>', ask: async (op, data) => { calls.push([op, data]); return ask ? ask(op, data) : { ok: true, op }; } });
  const i = await lan.start();
  return { lan, i, calls, base: 'http://127.0.0.1:' + i.port };
}
const post = (base, key, body) => fetch(base + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-booth-key': key }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('the page needs the key', async () => {
  const { lan, i, base } = await up();
  try {
    assert.ok(i.on && i.key.length >= 16);
    assert.strictEqual((await fetch(base + '/')).status, 403);
    assert.strictEqual((await fetch(base + '/?k=wrong')).status, 403);
    const r = await fetch(base + '/?k=' + i.key);
    assert.strictEqual(r.status, 200);
    assert.match(await r.text(), /booth/);
    assert.strictEqual(r.headers.get('cache-control'), 'no-store');
  } finally { lan.stop(); }
});

test('operations: key, allowed list, answer from the studio', async () => {
  const { lan, i, base, calls } = await up();
  try {
    assert.strictEqual((await post(base, 'nope', { op: 'config' })).status, 403);
    assert.strictEqual((await post(base, i.key, { op: 'rm-rf' })).status, 400);
    assert.strictEqual((await post(base, i.key, '{bad')).status, 400);
    const r = await (await post(base, i.key, { op: 'design', data: { i: 2 } })).json();
    assert.deepStrictEqual(r, { ok: true, op: 'design' });
    assert.deepStrictEqual(calls, [['design', { i: 2 }]]);
    const p = await (await post(base, i.key, { op: 'ping' })).json();
    assert.ok(p.ok); assert.strictEqual(calls.length, 1);   // ping does not reach the studio
  } finally { lan.stop(); }
});

test('a new key every time it is turned on; off refuses', async () => {
  const { lan, i } = await up();
  const k1 = i.key; lan.stop();
  assert.strictEqual(lan.info().on, false);
  const i2 = await lan.start();
  try { assert.notStrictEqual(i2.key, k1); } finally { lan.stop(); }
  await assert.rejects(fetch('http://127.0.0.1:' + i2.port + '/?k=' + i2.key));
});

test('too big a body is refused', async () => {
  const { lan, i, base } = await up();
  try {
    const big = JSON.stringify({ op: 'photo', data: { b64: 'A'.repeat(17 * 1024 * 1024) } });
    const r = await post(base, i.key, big).catch(() => ({ status: 413 }));
    assert.strictEqual(r.status, 413);
  } finally { lan.stop(); }
});

test('the addresses a tablet can reach: private IPv4, real cards first', () => {
  const ips = lanIPs({
    'vEthernet (WSL)': [{ address: '172.20.1.1', family: 'IPv4', internal: false }],
    lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    'Wi-Fi': [{ address: '192.168.1.23', family: 'IPv4', internal: false }, { address: 'fe80::1', family: 'IPv6', internal: false }],
    eth: [{ address: '169.254.3.3', family: 'IPv4', internal: false }],
  });
  assert.deepStrictEqual(ips, ['192.168.1.23', '172.20.1.1']);
});

test('a kept key is used again; a bad one is replaced', async () => {
  const lan = createBoothLan({ port: 0, page: async () => 'x', ask: async () => ({ ok: true }) });
  const a = await lan.start('Abcdefghijklmnop_-12'); assert.strictEqual(a.key, 'Abcdefghijklmnop_-12'); lan.stop();
  const b = await lan.start('short'); assert.notStrictEqual(b.key, 'short'); assert.ok(b.key.length >= 16); lan.stop();
});
