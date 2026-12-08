// v219: the products a guest picks from the QR (2-3 per event) and the guests' benefit shown in their app after the event
import { frameLive, liveFile } from "../src/live.mjs";
import { today } from '../src/frame.mjs';
let bad = 0;
const check = (n, ok, x) => { if (!ok) { bad++; console.error('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } else console.log('ok  ', n); };
function storage() {
  const m = new Map(), copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  return {
    m,
    async get(k) { if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, copy(m.get(x))])); return copy(m.get(k)); },
    async put(k, v) { if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) { if (JSON.stringify(b).length > 131072) throw new Error('value too big'); m.set(a, copy(b)); } return; } if (JSON.stringify(v).length > 131072) throw new Error('value too big'); m.set(k, copy(v)); },
    async delete(k) { (Array.isArray(k) ? k : [k]).forEach((x) => m.delete(x)); },
    async list({ prefix }) { return new Map([...m.entries()].filter(([k]) => k.startsWith(prefix)).sort().map(([k, v]) => [k, copy(v)])); }
  };
}
// v242: the photo booth on a tablet: its own key, its photos into the print queue, the evening closing not for it
const S = storage(), SITE = { name: 'פריים מגנטים' }, OWNER = { role: 'admin', email: 'studio@example.com' };
const call = (who, b) => frameLive(S, who, b, SITE), JPG = Buffer.from('jpeg-bytes-' + 'x'.repeat(3000)).toString('base64');
const back = (n) => new Date(Date.parse(today() + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const PRODUCTS = [{ id: 'magnet', name: 'מגנט', w: 7.5, h: 10 }, { id: 'block', name: 'בלוק', w: 10, h: 15 }];
let r = await call(OWNER, { action: 'ev-save', event: { title: 'חתונה', date: back(1), products: PRODUCTS } });
const ev = r.body.event;
check('no booth key until the owner asks', ev.bk === '');
r = await call(null, { action: 'booth-info', e: ev.id, bk: ev.k });
check('the guests key is not the booth key', r.code === 404);
r = await call(OWNER, { action: 'ev-booth', e: ev.id });
const bk = r.body.bk;
check('the owner gets a booth key', r.body.ok && /^[a-f0-9]{24}$/.test(bk) && bk !== ev.k && bk !== ev.v, r.body);
r = await call(OWNER, { action: 'ev-booth', e: ev.id });
check('asked again: the same key', r.body.bk === bk);
r = await call({ role: 'studio', email: 'other@example.com' }, { action: 'ev-booth', e: ev.id });
check('another studio cannot get it', !r.body.ok);
r = await call(null, { action: 'booth-info', e: ev.id, bk });
check('the tablet sees the event and its products', r.body.ok && r.body.title === 'חתונה' && r.body.products.length === 2, r.body);
r = await call(null, { action: 'guest-up', e: ev.id, k: ev.k, img: JPG, product: 'magnet' });
check('a guest after 23:00 the day after the event: closed', r.code === 403 && r.body.error === 'night', r.body);
r = await call(null, { action: 'booth-up', e: ev.id, bk, img: JPG, product: 'block' });
check('the booth still sends (the closing hour is for guests)', r.body.ok && r.body.gk, r.body);
const id = r.body.id, gk = r.body.gk;
r = await call(null, { action: 'booth-up', e: ev.id, bk, img: JPG });
check('no product chosen: the first one', r.body.ok);
r = await call(OWNER, { action: 'claim', e: ev.id, station: 'עמדה 1', max: 3 });
const got = r.body.photos || [];
check('the station gets the booth photos with their products', got.length === 2 && got.some((p) => p.product && p.product.id === 'block') && got.some((p) => p.product && p.product.id === 'magnet'), got.map((p) => p.product));
r = await call(null, { action: 'guest-status', e: ev.id, k: bk, items: [{ id, gk }] });
check('the tablet follows its photo', r.body.ok && r.body.items.length === 1 && r.body.items[0].st === 'claimed', r.body);
const fr = await liveFile(S, ev.id, '', bk, 'frame');
check('no frame set: none for the tablet', fr === null);
r = await call(OWNER, { action: 'ev-booth', e: ev.id, reset: true });
check('a new code', r.body.bk && r.body.bk !== bk);
r = await call(null, { action: 'booth-up', e: ev.id, bk, img: JPG });
check('the old tablet link is cancelled', r.code === 404);
r = await call(OWNER, { action: 'ev-save', event: Object.assign({}, ev, { open: false }) });
r = await call(null, { action: 'booth-up', e: ev.id, bk: (await call(OWNER, { action: 'ev-booth', e: ev.id })).body.bk, img: JPG });
check('a closed event: the booth too', r.code === 403 && r.body.error === 'closed');
if (bad) { console.error(bad + ' failed'); process.exit(1); }
console.log('all booth checks passed');
