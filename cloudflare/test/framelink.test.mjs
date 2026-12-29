// The customer's frame link (framelink.mjs), with an in-memory storage like a Durable Object's.
import { linkPublic, linkOwner } from '../src/framelink.mjs';
let fails = 0; const check = (n, ok, x) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ' ' + JSON.stringify(x).slice(0, 300))); if (!ok) fails++; };
const mem = new Map();
const storage = {
  get: async (k) => Array.isArray(k) ? new Map(k.map((x) => [x, mem.get(x)])) : structuredClone(mem.get(k)),
  put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, b); else { if (JSON.stringify(v).length > 131072 * 2) throw new Error('too big'); mem.set(k, structuredClone(v)); } },
  delete: async (k) => { for (const x of [].concat(k)) mem.delete(x); }
};
const A = { role: 'admin', email: 'Owner@x.com' }, B = { role: 'studio', email: 'b@x.com' }, C = { role: 'client', email: 'c@x.com' };
const own = (w, b) => linkOwner(storage, w, b), pub = (b) => linkPublic(storage, b);
const PNG = 'iVBORw0KGgo' + 'A'.repeat(350001), JPG = '/9j/' + 'B'.repeat(4000), TH = 'data:image/webp;base64,UklGR' + 'C'.repeat(300);
check('signed out: refused', (await own(null, { action: 'fl-mine' })).code === 401);
check('a customer account: refused', (await own(C, { action: 'fl-mine' })).code === 403);
let m = (await own(A, { action: 'fl-mine' })).body; const k = m.key; check('a secret link is made once', /^[a-z0-9]{26}$/.test(k) && (await own(A, { action: 'fl-mine' })).body.key === k);
check('a frame is added to a category', (await own(A, { action: 'fl-add', name: 'זהב', cat: 'חתונה', data: PNG, thumb: TH })).body.frames.length === 1);
check('not a picture: refused', (await own(A, { action: 'fl-add', name: 'x', data: 'PHN2Zz4'.repeat(20), thumb: TH })).body.error === 'bad-image');
await own(A, { action: 'fl-add', name: 'שקט', cat: 'ברית', data: PNG, thumb: TH }); await own(A, { action: 'fl-biz', biz: 'סטודיו' });
let o = (await pub({ action: 'fl-open', k })).body; check('the link shows the library by category, and nothing of the owner', o.frames.length === 2 && o.cats.join() === 'חתונה,ברית' && o.biz === 'סטודיו' && !JSON.stringify(o).includes('@'), o);
check('a wrong link shows nothing', (await pub({ action: 'fl-open', k: 'a'.repeat(26) })).code === 404 && (await pub({ action: 'fl-open' })).code === 404);
check('the whole frame comes back (split and joined)', (await pub({ action: 'fl-frame', k, id: o.frames[0].id })).body.data === 'data:image/png;base64,' + PNG);
await own(A, { action: 'fl-set', id: o.frames[1].id, hidden: true });
check('a hidden frame is not in the link', (await pub({ action: 'fl-open', k })).body.frames.length === 1 && (await pub({ action: 'fl-frame', k, id: o.frames[1].id })).code === 404);
const S = { action: 'fl-send', k, sid: 'ab'.repeat(14), ok: true, name: 'נועה לוי', phone: '050-1234567', email: 'n@x.com', date: '2027-05-01', note: 'תודה', texts: ['נועה ודניאל', '1.5.27'], png: PNG, preview: JPG };
check('without the approval: refused', (await pub({ ...S, ok: false })).code === 400);
check('without a phone: refused', (await pub({ ...S, phone: '12' })).body.error === 'bad-contact');
check('a card number: refused', (await pub({ ...S, note: '4111 1111 1111 1111' })).body.error === 'card-number');
let s = await pub(S); check('sent, with a mail to the studio (details, words, preview)', s.body.ok && s.mail.to === 'owner@x.com' && s.mail.replyTo === 'n@x.com' && /נועה ודניאל/.test(s.mail.text) && /050-1234567/.test(s.mail.text) && s.mail.attachments[0].b64 === JPG, s.body);
m = (await own(A, { action: 'fl-mine' })).body; check('it waits under the customer\'s name', m.got.length === 1 && m.got[0].name === 'נועה לוי' && !('sid' in m.got[0]), m.got);
check('the print file is whole', (await own(A, { action: 'fl-got', id: m.got[0].id })).body.png === PNG);
check('one new', (await own(A, { action: 'fl-count' })).body.fresh === 1);
await own(A, { action: 'fl-done', id: m.got[0].id }); check('handled', (await own(A, { action: 'fl-count' })).body.fresh === 0);
s = await pub({ ...S, texts: ['נועה & דניאל'] }); m = (await own(A, { action: 'fl-mine' })).body; check('a fix from the same customer replaces it and is new again', s.body.again && m.got.length === 1 && m.got[0].n === 2 && !m.got[0].done);
check('another studio sees none of it', (await own(B, { action: 'fl-mine' })).body.got.length === 0 && (await own(B, { action: 'fl-got', id: m.got[0].id })).code === 404);
await own(A, { action: 'fl-newkey' }); check('a new link closes the old one', (await pub({ action: 'fl-open', k })).code === 404);
await own(A, { action: 'fl-remove', id: m.got[0].id }); for (const f of o.frames) await own(A, { action: 'fl-del', id: f.id });
check('deleted: nothing left in storage', ![...mem.keys()].some((x) => /^(flp|flv|flf|flt):/.test(x)), [...mem.keys()]);
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
