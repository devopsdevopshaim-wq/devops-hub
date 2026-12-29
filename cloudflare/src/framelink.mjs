// פריים מגנטים: the customer designs the event's frame alone, from a link (v289; the pages: my-frame.html, js/frame-link.js).
// The studio (the owner, or a licence holder: each has a library of their own) uploads frames by category and gets one secret
// link. Whoever has the link sees that library only, adds words on a 10×15 page and sends the approved frame with their
// contact details. It waits in the studio's program under the customer's name, and a mail goes to the studio.
//   the link (no sign-in, key k):  fl-open {k} → {biz, frames, cats}   fl-frame {k, id} → {data}   fl-send {k, sid, ...} → {ref}
//   signed in (admin | studio):    fl-mine · fl-add · fl-set · fl-del · fl-newkey · fl-biz · fl-got {id} · fl-done · fl-remove
import { FrameStore, hasCard } from './frame.mjs';

const KEY = /^[a-z0-9]{20,40}$/, ID = /^[a-z0-9]{6,24}$/, SID = /^[a-f0-9]{24,40}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^@\s]{1,80}@[^@\s]{1,80}\.[^@\s]{1,20}$/;
const MAX_FRAMES = 150, MAX_GOT = 300, MAX_IMG = 4200000, MAX_THUMB = 90000, MAX_PREVIEW = 900000;
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 60);
const long = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const b64ok = (s, max) => typeof s === 'string' && s.length > 60 && s.length <= max && /^[A-Za-z0-9+/]+={0,2}$/.test(s);
const rnd = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => (x % 36).toString(36)).join(''); };
// what the bytes are, by their first letters (never by what the sender says)
const mimeOf = (s) => s.startsWith('iVBORw0KGgo') ? 'image/png' : s.startsWith('/9j/') ? 'image/jpeg' : s.startsWith('UklGR') ? 'image/webp' : '';

async function linkOf(storage, me) {
  let L = await storage.get('flk:own:' + me);
  if (!L) { L = { key: rnd(26), biz: '' }; await storage.put('flk:own:' + me, L); await storage.put('flk:key:' + L.key, me); }
  return L;
}
const cats = (frames) => frames.map((f) => f.cat).filter((c, i, a) => a.indexOf(c) === i);

// what anyone with the link may do. Answers { code, body, mail }
export async function linkPublic(storage, b, now) {
  now = now || Date.now();
  const st = new FrameStore(storage), out = (body, code, mail) => ({ code: code || 200, body, mail }), a = String(b.action || '');
  const me = KEY.test(String(b.k || '')) ? await storage.get('flk:key:' + b.k) : null;
  if (!me) return out({ ok: false, error: 'bad-link' }, 404);
  const L = await linkOf(storage, me), frames = ((await storage.get('fl:' + me)) || []).filter((f) => !f.hidden);
  if (a === 'fl-open') {
    const list = [];
    for (const f of frames) list.push({ id: f.id, name: f.name, cat: f.cat, land: !!f.land, thumb: (await st.getBig('flt:' + me + ':' + f.id)) || '' });
    return out({ ok: true, biz: L.biz || '', frames: list, cats: cats(list) });
  }
  if (a === 'fl-frame') {
    const f = frames.find((x) => x.id === b.id); if (!f) return out({ ok: false, error: 'not-found' }, 404);
    const d = await st.getBig('flf:' + me + ':' + f.id);
    return d ? out({ ok: true, data: 'data:' + mimeOf(d) + ';base64,' + d }) : out({ ok: false, error: 'not-found' }, 404);
  }
  if (a === 'fl-send') {
    if (b.website) return out({ ok: true, ref: '—' });   // a bot filled the hidden field: pretend
    const sid = String(b.sid || ''), r = { name: clean(b.name, 60), phone: clean(b.phone, 24), email: clean(b.email, 120).toLowerCase(), date: DAY.test(b.date || '') ? b.date : '', note: long(b.note, 500),
      texts: (Array.isArray(b.texts) ? b.texts : []).slice(0, 20).map((t) => long(t, 200)).filter(Boolean), frame: clean(b.frameName, 60), land: !!b.land };
    if (!SID.test(sid) || b.ok !== true) return out({ ok: false, error: 'bad-input' }, 400);
    if (r.name.length < 2 || !/^[\d+\-\s().]+$/.test(r.phone) || (r.phone.match(/\d/g) || []).length < 9) return out({ ok: false, error: 'bad-contact' }, 400);
    if (r.email && !EMAIL.test(r.email)) return out({ ok: false, error: 'bad-email' }, 400);
    if (hasCard(JSON.stringify([r.note, r.texts]))) return out({ ok: false, error: 'card-number' }, 400);
    if (!b64ok(b.png, MAX_IMG) || mimeOf(b.png) !== 'image/png' || !b64ok(b.preview, MAX_PREVIEW) || mimeOf(b.preview) !== 'image/jpeg') return out({ ok: false, error: 'bad-image' }, 400);
    let got = (await storage.get('flg:' + me)) || [];
    // the same customer sending again (a fix) replaces the frame that waits, and it is new again
    const was = got.find((x) => x.sid === sid), id = was ? was.id : now.toString(36) + rnd(5);
    if (!was && got.length >= MAX_GOT) {   // room is made only from what the studio already marked as handled
      const old = got.filter((x) => x.done).pop(); if (!old) return out({ ok: false, error: 'full' }, 503);
      await st.delBig('flp:' + me + ':' + old.id); await st.delBig('flv:' + me + ':' + old.id); got = got.filter((x) => x !== old);
    }
    await st.putBig('flp:' + me + ':' + id, b.png); await st.putBig('flv:' + me + ':' + id, b.preview);
    got = got.filter((x) => x !== was); got.unshift(Object.assign({ id, sid, at: now, n: was ? (was.n || 1) + 1 : 1, done: false }, r));
    await storage.put('flg:' + me, got);
    const heDate = r.date ? r.date.split('-').reverse().join('.') : '';
    return out({ ok: true, ref: id.slice(-5).toUpperCase(), again: !!was }, 200, { to: me, replyTo: r.email || undefined,
      subject: '🖼️ ' + (was ? 'מסגרת מעודכנת' : 'מסגרת חדשה') + ' מ' + r.name + (heDate ? ' · ' + heDate : ''),
      text: r.name + (was ? ' שלח/ה גרסה מעודכנת של המסגרת.' : ' עיצב/ה ואישר/ה מסגרת לאירוע.') + '\n\nשם: ' + r.name + '\nטלפון: ' + r.phone + (r.email ? '\nמייל: ' + r.email : '') + (heDate ? '\nתאריך האירוע: ' + heDate : '') +
        (r.frame ? '\nמסגרת: ' + r.frame : '') + (r.texts.length ? '\n\nהכיתוב:\n' + r.texts.join('\n') : '') + (r.note ? '\n\nהערה: ' + r.note : '') +
        '\n\nההדמיה מצורפת. קובץ ההדפסה (10×15) מחכה בתוכנה: מסך הבית ← "מסגרות מלקוחות".\n',
      attachments: [{ name: 'frame-preview.jpg', type: 'image/jpeg', b64: b.preview }] });
  }
  return out({ ok: false, error: 'bad-action' }, 400);
}

// the studio's side. who: { role, email } from the session, or null
export async function linkOwner(storage, who, b, now) {
  now = now || Date.now();
  const st = new FrameStore(storage), out = (body, code) => ({ code: code || 200, body }), a = String(b.action || '');
  if (!who || !who.email) return out({ ok: false, error: 'signed-out' }, 401);
  if (who.role !== 'admin' && who.role !== 'studio') return out({ ok: false, error: 'admin-only' }, 403);
  const me = String(who.email).toLowerCase(), L = await linkOf(storage, me), id = String(b.id || '');
  let frames = (await storage.get('fl:' + me)) || [], got = (await storage.get('flg:' + me)) || [];
  const mine = () => ({ ok: true, key: L.key, biz: L.biz, frames, got: got.map(({ sid, ...x }) => x) });
  if (a === 'fl-count') return out({ ok: true, fresh: got.filter((x) => !x.done).length });
  if (a === 'fl-mine') {
    const thumbs = {}; for (const f of frames) thumbs[f.id] = (await st.getBig('flt:' + me + ':' + f.id)) || '';
    return out({ ...mine(), thumbs });
  }
  if (a === 'fl-biz') { L.biz = clean(b.biz, 60); await storage.put('flk:own:' + me, L); return out(mine()); }
  if (a === 'fl-newkey') { await storage.delete('flk:key:' + L.key); L.key = rnd(26); await storage.put('flk:own:' + me, L); await storage.put('flk:key:' + L.key, me); return out(mine()); }
  if (a === 'fl-add') {
    const thumb = String(b.thumb || '');
    if (!b64ok(b.data, MAX_IMG) || !mimeOf(b.data) || !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(thumb) || thumb.length > MAX_THUMB) return out({ ok: false, error: 'bad-image' }, 400);
    if (frames.length >= MAX_FRAMES) return out({ ok: false, error: 'too-many' }, 400);
    const f = { id: now.toString(36) + rnd(5), name: clean(b.name, 40) || 'מסגרת', cat: clean(b.cat, 30) || 'כללי', land: !!b.land, at: now };
    await st.putBig('flf:' + me + ':' + f.id, b.data); await st.putBig('flt:' + me + ':' + f.id, thumb);
    frames.push(f); await storage.put('fl:' + me, frames); return out({ ...mine(), id: f.id });
  }
  if (!ID.test(id)) return out({ ok: false, error: 'bad-input' }, 400);
  if (a === 'fl-set' || a === 'fl-del') {
    const f = frames.find((x) => x.id === id); if (!f) return out({ ok: false, error: 'not-found' }, 404);
    if (a === 'fl-del') { await st.delBig('flf:' + me + ':' + id); await st.delBig('flt:' + me + ':' + id); frames = frames.filter((x) => x !== f); }
    else { if ('name' in b) f.name = clean(b.name, 40) || f.name; if ('cat' in b) f.cat = clean(b.cat, 30) || f.cat; if ('hidden' in b) f.hidden = !!b.hidden; }
    await storage.put('fl:' + me, frames); return out(mine());
  }
  const g = got.find((x) => x.id === id); if (!g) return out({ ok: false, error: 'not-found' }, 404);
  if (a === 'fl-got') return out({ ok: true, png: (await st.getBig('flp:' + me + ':' + id)) || '', preview: (await st.getBig('flv:' + me + ':' + id)) || '' });
  if (a === 'fl-done') { g.done = b.done !== false; await storage.put('flg:' + me, got); return out(mine()); }
  if (a === 'fl-remove') { await st.delBig('flp:' + me + ':' + id); await st.delBig('flv:' + me + ':' + id); got = got.filter((x) => x !== g); await storage.put('flg:' + me, got); return out(mine()); }
  return out({ ok: false, error: 'bad-action' }, 400);
}
