// Projects are kept in this browser only (IndexedDB). Nothing is uploaded.
let db;
const open = () => (db ??= new Promise((ok, no) => { const r = indexedDB.open('prime-clip', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('media'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; }));
const run = async (stores, mode, fn) => { const d = await open(), tx = d.transaction(stores, mode); let q; const done = new Promise((ok, no) => { tx.oncomplete = () => ok(q?.result); tx.onerror = tx.onabort = () => no(tx.error); }); q = fn(tx); return done; };
const written = new Set();
export async function save(P, media, thumb) {
  const items = [...media.values()];
  for (const m of items) { const k = P.id + '/' + m.id; if (!written.has(k)) { await run(['media'], 'readwrite', (t) => t.objectStore('media').put(m.blob, k)); written.add(k); } }
  await run(['projects'], 'readwrite', (t) => t.objectStore('projects').put({ id: P.id, P, thumb, updated: Date.now(), media: items.map((m) => ({ id: m.id, name: m.name, kind: m.kind, faces: m.faces, focus: m.focus, bpm: m.bpm, say: m.say, of: m.of, good: m.good, old: m.old, art: !!m.art })) }));
}
export const list = async () => (await run(['projects'], 'readonly', (t) => t.objectStore('projects').getAll())).sort((a, b) => b.updated - a.updated);
export async function load(id) {
  const r = await run(['projects'], 'readonly', (t) => t.objectStore('projects').get(id)); if (!r) return null;
  for (const m of r.media) { m.blob = await run(['media'], 'readonly', (t) => t.objectStore('media').get(id + '/' + m.id)); written.add(id + '/' + m.id); } return r;
}
export async function remove(id) { await run(['projects', 'media'], 'readwrite', (t) => { t.objectStore('media').delete(IDBKeyRange.bound(id + '/', id + '/\uffff')); return t.objectStore('projects').delete(id); }); for (const k of written) if (k.startsWith(id + '/')) written.delete(k); }
