// The phone's AI jobs made by the studio's computer (relay.mjs), with an in-memory storage like a Durable Object's.
import { relayCall } from '../src/relay.mjs';
let fails = 0; const check = (n, ok, x) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + JSON.stringify(x))); if (!ok) fails++; };
const mem = new Map();
const storage = {
  get: async (k) => Array.isArray(k) ? new Map(k.map((x) => [x, mem.get(x)])) : mem.get(k),
  put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, b); else mem.set(k, v); },
  delete: async (k) => { for (const x of [].concat(k)) mem.delete(x); },
  list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix)))
};
const owner = { role: 'admin', email: 'Owner@x.com' }, other = { role: 'admin', email: 'b@x.com' }, client = { role: 'client', email: 'c@x.com' };
let t = 1_000_000;
const call = (who, b, dt) => { t += dt || 1000; return relayCall(storage, who, b, t); };
check('a customer cannot use it', (await call(client, { action: 'relay-state' })).code === 403);
check('no computer yet: offline', (await call(owner, { action: 'relay-state' })).body.online === false);
check('the computer says it is here', (await call(owner, { action: 'relay-beat', name: 'עמדה 1' })).body.ok);
let s = await call(owner, { action: 'relay-state' }); check('the phone sees the computer online, by name', s.body.online && s.body.name === 'עמדה 1', s);
check('another account does not see it', (await call(other, { action: 'relay-state' })).body.online === false);
const big = 'A'.repeat(350000);   // a photo bigger than one stored value (split and joined again)
check('a job that is not a picture is refused', (await call(owner, { action: 'relay-put', body: { action: 'ai', prompt: 'x' } })).code === 400);
const put = await call(owner, { action: 'relay-put', body: { action: 'restyle', prompt: 'dragon', image: big, w: 1024, h: 683 } });
check('the phone leaves a job', put.body.ok && /^[a-z0-9]{8,24}$/.test(put.body.id), put.body);
check('another account cannot take it', (await call(other, { action: 'relay-take' })).body.job === null);
let g = await call(owner, { action: 'relay-get', id: put.body.id }); check('waiting', g.body.state === 'wait', g.body);
const take = await call(owner, { action: 'relay-take', name: 'עמדה 1' });
check('the computer takes it whole (the big photo joined again)', take.body.job && take.body.job.id === put.body.id && take.body.job.body.image.length === 350000 && take.body.job.body.prompt === 'dragon', { id: take.body.job && take.body.job.id });
check('nothing more to take', (await call(owner, { action: 'relay-take' })).body.job === null);
g = await call(owner, { action: 'relay-get', id: put.body.id }); check('running', g.body.state === 'run');
check('the computer answers', (await call(owner, { action: 'relay-done', id: put.body.id, result: { ok: true, image: 'B'.repeat(250000), mime: 'image/png', model: 'flux-2-klein-4b' } })).body.ok);
g = await call(owner, { action: 'relay-get', id: put.body.id });
check('the phone gets the picture, from the studio computer', g.body.state === 'done' && g.body.result.ok && g.body.result.image.length === 250000 && g.body.result.source === 'המחשב בעמדה', { state: g.body.state });
check('and the job is gone', (await call(owner, { action: 'relay-get', id: put.body.id })).code === 404);
check('nothing is left in storage', ![...mem.keys()].some((k) => k.startsWith('rly:in:') || k.startsWith('rly:out:')), [...mem.keys()]);
// a failure, a job taken and never answered, the computer gone quiet, the old jobs cleared
const p2 = await call(owner, { action: 'relay-put', body: { action: 'restyle', prompt: 'x', image: 'QQ' } });
await call(owner, { action: 'relay-take' }); await call(owner, { action: 'relay-done', id: p2.body.id, result: { ok: false, error: 'local-failed', detail: 'GPU' } });
g = await call(owner, { action: 'relay-get', id: p2.body.id }); check('a failure comes back as a failure', g.body.state === 'fail' && g.body.result.error === 'local-failed');
const p3 = await call(owner, { action: 'relay-put', body: { action: 'image', prompt: 'y' } });
await call(owner, { action: 'relay-take' });
check('taken and not answered: offered again after 6 minutes', (await call(owner, { action: 'relay-take' }, 7 * 60000)).body.job.id === p3.body.id);
check('the computer quiet for a while: offline', (await call(owner, { action: 'relay-state' }, 30000)).body.online === false);
await call(owner, { action: 'relay-state' }, 16 * 60000);
check('jobs older than 15 minutes are cleared', ((mem.get('rly:q:owner@x.com')) || []).length === 0);
for (let i = 0; i < 24; i++) await call(owner, { action: 'relay-put', body: { action: 'image', prompt: 'z' + i } }, 10);
check('at most 24 waiting', (await call(owner, { action: 'relay-put', body: { action: 'image', prompt: 'more' } })).code === 429);
// v308: living photos, made by the Wan2GP of the computer
mem.clear(); const anim = (o) => ({ action: 'relay-put', body: { action: 'animate', size: '480x832', prompt: 'they smile', image: big, ...o } });
check('a living photo of a wrong size is refused', (await call(owner, anim({ size: '9x9' }))).code === 400);
const v1 = (await call(owner, anim())).body, v2 = (await call(owner, anim({ size: '832x480' }))).body, pic = (await call(owner, { action: 'relay-put', body: { action: 'image', prompt: 'x' } })).body;
check('a program from before v308 gets only pictures', (await call(owner, { action: 'relay-take' })).body.job.id === pic.id && (await call(owner, { action: 'relay-take' })).body.job === null);
await call(owner, { action: 'relay-beat', ready: false, wan: true }); s = await call(owner, { action: 'relay-state' });
check('the phone sees that the computer can animate, and that it does not make pictures now', s.body.wan === true && s.body.online === false, s.body);
const tk = (await call(owner, { action: 'relay-take', ready: false, wan: true, kinds: ['animate'] })).body.job; check('the computer takes the photo whole', tk.id === v1.id && tk.body.image.length === 350000);
check('only photos of the same shape join the run', (await call(owner, { action: 'relay-take', wan: true, kinds: ['animate'], size: '480x832' })).body.job === null);
for (let i = 0; i < 40; i++) await call(owner, { action: 'relay-beat', ready: false, wan: true, run: [{ id: v1.id, pct: i * 2, k: 'step' }] }, 60000);
g = await call(owner, { action: 'relay-get', id: v1.id }); check('40 minutes of work are not lost, and the phone sees how far', g.body.state === 'run' && g.body.pct === 78 && g.body.online, g.body);
check('a job in work is not given twice', (await call(owner, { action: 'relay-take', wan: true, kinds: ['animate'], size: '480x832' })).body.job === null);
check('the clip comes back', (await call(owner, { action: 'relay-done', id: v1.id, result: { ok: true, image: 'C'.repeat(3000000), mime: 'video/mp4' } })).body.ok);
g = await call(owner, { action: 'relay-get', id: v1.id }); g = await call(owner, { action: 'relay-get', id: v1.id }, 3600000); check('it can be collected again until the phone has it', g.body.result.image.length === 3000000 && g.body.result.mime === 'video/mp4');
await call(owner, { action: 'relay-drop', id: v1.id }); check('then it is gone', (await call(owner, { action: 'relay-get', id: v1.id })).code === 404);
await call(owner, { action: 'relay-take', wan: true, kinds: ['animate'] }); await call(owner, { action: 'relay-drop', id: v2.id });
check('the computer hears that the phone gave up', (await call(owner, { action: 'relay-beat', wan: true, run: [{ id: v2.id, pct: 1 }] })).body.gone[0] === v2.id);
await call(owner, { action: 'relay-state' }, 4 * 3600000); check('nothing is left behind', ![...mem.keys()].some((k) => k.startsWith('rly:in:') || k.startsWith('rly:out:')), [...mem.keys()]);
if (fails) process.exit(1);
