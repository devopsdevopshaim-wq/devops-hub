// Sign-in and access control for the portfolio. (Built into "Auth · Handle" by build-access-workflow.py.)
//
//  Everyone (the admin and every client) signs in with email + password.
//  Passwords: an INITIAL password arrives by email (the person asks for it on the sign-in page, or the admin sends one); signing
//             in with it forces choosing one's own. Only salted hashes are kept, so nobody, the admin included, can read a password
//             someone chose; the admin can reset it, set a new initial one, or test a password.
//  The admin  signs in from anywhere (no device or address limit; an hourly guess budget protects unknown devices).
//  A client   must come from a device the admin approved. The first device is accepted and the admin is told; every other new
//             device waits for the admin. A device is a random id kept in its browser; its IP address is recorded with it.
//             Clients with "IP lock" must also come from an approved address.
//  The secret ADMIN_PASSWORD (optional) sets the admin password whenever it is changed: a way back in that needs no email.
__SEC__

const ADMIN_EMAIL = '__ADMIN_EMAIL__';
const RENEW = '__RENEW__';
// Filled in by the deploy from the SPIDER secret; never written in the repository.
const set = (v) => !!v && !/^__/.test(v);
const ADMIN_PW = '__ADMIN_PASSWORD_HASH__';   // "p1$iterations$salt$hash" made from ADMIN_PASSWORD; only the hash is here
const LOGIN_URL = 'https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/client.html';
// פריים מגנטים: its customers sign up from the frame designer and see only that (sites ['frame']), with no end date
const FRAME_URL = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/design.html';
const STUDIO_DL = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/download.html';
const STUDIO_FILM = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/media/promo/guide.mp4';
const STUDIO_ADMIN = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/admin.html';
const PARTNER_PCT = 0.3;   // the partner's share of every payment by a customer he brought (the owner chose 30%)
const STUDIO_EXE = 'https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/desktop-latest/FrameStudio-Setup.exe';
const FRAME_ADMIN_URL = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/admin.html';
const FRAME_SIGN = 'פריים מגנטים · חיים קריספין · 054-4979771';
const ADMIN_TOTP = '__ADMIN_TOTP_SECRET__';   // authenticator-app key of the admin; empty = no second step
// Invoices through Morning (חשבונית ירוקה): MORNING_CLIENT_ID / MORNING_CLIENT_SECRET in the secret.
//   docType 320 = חשבונית מס/קבלה (עוסק מורשה), 400 = קבלה (עוסק פטור)
const INVOICE = { clientId: '__MORNING_CLIENT_ID__', clientSecret: '__MORNING_CLIENT_SECRET__', docType: 320, sandbox: false };
// Shared by the sign-in and the leads & prices workflows (derived at install time, never in the repository).
// The sign-in hands the signed-in admin a proof that lasts 30 minutes; the other workflow checks the signature.
const SHARED = '__SHARED_KEY__';
const bizProof = () => { if (!set(SHARED)) return ''; const e = Date.now() + 30 * 60000; return e + '.' + hmacSha256Hex(SHARED, 'biz|' + e); };
const CLIENT_SESSION_DAYS = 7;   // capped by the end of the subscription
const ADMIN_SESSION_DAYS = 0.5;  // the admin signs in again every 12 hours
const MAX_CLIENTS = 500;
const SIGNUP_DAYS = 30;   // how long a self-registered client has access, until the admin extends or closes it
const USAGE_DAYS = 120;   // how long the daily usage counters are kept
const DEFAULT_MAX_DEVICES = 3;
const MIN_PASSWORD = 8;
const TEMP_ADMIN_MIN = 60, TEMP_CLIENT_DAYS = 14;   // how long an emailed initial password works

const sd = $getWorkflowStaticData('global');
sd.clients = sd.clients || {};
sd.admin = sd.admin || {};
sd.sessions = sd.sessions || {};
sd.lock = sd.lock || {};
sd.fails = sd.fails || {};
sd.log = sd.log || [];
// the full licence (bought for good) is 1500 ₪ since v144: a price still at the old default moves once; one the owner set stays
if (sd.licSettings && !sd.licSettings.price1500) { if (sd.licSettings.price === 990) sd.licSettings.price = 1500; for (const L0 of Object.values(sd.licenses || {})) if (!L0.paid && L0.price === 990) L0.price = 1500; sd.licSettings.price1500 = true; }
const now = Date.now();
const DAY = 86400000, HOUR = 3600000;
const ACTIVE_MS = 4 * 60000;   // a licensed computer counts as working this long after its last check (the program checks every 90 seconds)
const IPK = ipKey();

const out = (body, code, mail) => [{ json: { code: code || 200, body, mail: mail || null } }];
const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const email = (e) => String(e || '').replace(/[\u0000-\u001f\u007f\s]+/g, '').toLowerCase().slice(0, 120);
const phone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('972')) d = '0' + d.slice(3); return d.slice(0, 15); };
// v277: the free trial also takes numbers from abroad, in international form (+39 333…, 0090 532…): kept as +<digits>.
// Israeli numbers (0…, +972…, 00972…) stay as before (0…), so the one-trial-per-phone check is unchanged for them.
const trialPhone = (p) => { const s = String(p || '').trim(); if (!/^(\+|00)/.test(s)) return phone(s); const d = s.replace(/\D/g, '').replace(/^00/, ''); return d.startsWith('972') ? phone(d) : '+' + d.slice(0, 16); };   // 16: one digit too many still fails trialPhoneOk instead of being cut to fit
const trialPhoneOk = (ph) => /^0\d{8,11}$/.test(ph) || /^\+[1-9]\d{7,14}$/.test(ph);
// an initial password: 12 characters without look-alikes (about 68 bits)
const PW_CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rndPassword = () => { const h = rnd(12); let o = ''; for (let i = 0; i < 12; i++) o += PW_CHARS[parseInt(h.substr(i * 2, 2), 16) % PW_CHARS.length]; return o.slice(0, 4) + '-' + o.slice(4, 8) + '-' + o.slice(8); };
const mailTo = (to, subject, text) => ({ to, subject, text, soft: true });   // soft: a failed send never blocks the answer
const log = (what, who) => { sd.log.unshift({ at: new Date(now).toISOString(), what, who, ip: IPK.slice(0, 6) }); if (sd.log.length > 300) sd.log.length = 300; };
const when = () => new Date(now).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' });
// ---- אופטימוס updates: the desktop program is versioned "1.0.N". A licence may run every version up to L.appVer (set from the
// version it was first used with); a newer one opens only after the owner approved it (a paid update) or published it as free.
const vparse = (v) => /^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(String(v || '')) ? String(v).split('.').map(Number) : null;
const vcmp = (a, z) => { const x = vparse(a), y = vparse(z); if (!x || !y) return 0; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
const UPD_DL = (v) => `https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/desktop-v${v}/FrameStudio-Setup-${v}.exe`;
// Who pays for an update: only the full licence bought for good (paid, with no end date). A monthly or yearly subscriber gets every
// update while the subscription runs, and so does every licence that was never bought for good (trial, event pass, free tier).
const lifetime = (L) => !!L.paid && !L.paidUntil;
const updWho = (L) => lifetime(L) ? 'full' : L.paidUntil && Date.parse(L.paidUntil) > now ? 'sub' : 'free';
const updFor = (L, running) => {
  const U = sd.appUpd || { versions: [] }, pubs = (U.versions || []).slice().sort((a, z) => vcmp(z.ver, a.ver)), latest = pubs[0] || null;
  const freeTop = pubs.filter((x) => x.free).map((x) => x.ver)[0] || '', who = updWho(L), incl = who !== 'full';
  const may = (v) => !!vparse(v) && (incl || !L.appVer || vcmp(v, L.appVer) <= 0 || (!!freeTop && vcmp(v, freeTop) <= 0));
  if (vparse(running) && freeTop && L.appVer && vcmp(running, L.appVer) > 0 && vcmp(running, freeTop) <= 0) L.appVer = String(running);   // a free update: approved by being free
  if (incl && vparse(running) && (!L.appVer || vcmp(running, L.appVer) > 0)) L.appVer = String(running);   // included: what runs is what was approved (kept if it later becomes a full licence)
  const locked = !!vparse(running) && !may(running);
  const r = { cur: L.appVer || '', locked, running: vparse(running) ? String(running) : '', req: L.updReq || null, price: U.price || 49, phone: '054-4979771', who, incl };
  if (locked && L.appVer) r.back = { ver: L.appVer, url: UPD_DL(L.appVer) };
  if (latest) { r.latest = { ver: latest.ver, notes: latest.notes || '', price: latest.free ? 0 : (latest.price || U.price || 49), free: !!latest.free, at: latest.at }; r.allowed = may(latest.ver); if (r.allowed) r.latest.url = UPD_DL(latest.ver); }
  return r;
};
// ---- אופטימוס plans: a free trial (every feature for 2 events or 30 days, whichever comes last, never past 90 days), then the free
// tier (watermark, a little cloud AI, no collage / pro frame editor / local AI). An event pass opens everything for 48 hours; a month,
// a year or the full licence (paid) keep it open. The program enforces the tier; the server only says which tier a licence is in.
const TRIAL = { events: 2, days: 30, maxDays: 90, eventPrints: 20 }, PASS_HOURS = 48;
// AI design packages a month (cloud designs; the on-computer ones are always free). The owner edits names, numbers and prices.
const AI_PACKS = [{ id: 'basic', name: 'בסיסי', designs: 1500, price: 0 }, { id: 'pro', name: 'פרו', designs: 4000, price: 49 }, { id: 'biz', name: 'עסקי', designs: 10000, price: 119 }];
// 🎁 the owner's offers (lic-offer): '1+1' (pay a month / year / pass, the same again free) or 'percent' (a discount on a plan),
// for every customer or for chosen ones, until a date. Each customer sees the ones meant for them (usage -> offers).
const offersFor = (L) => ((sd.licSettings && sd.licSettings.offers) || []).filter((o) => o && o.active !== false && (!o.until || Date.parse(o.until) > now) && (o.to === 'all' || (Array.isArray(o.to) && o.to.includes(L.email))) && !((L.offersUsed || {})[o.id]))
  .map((o) => ({ id: o.id, kind: o.kind, plan: o.plan, pct: o.pct || 0, title: o.title || '', until: o.until || null }));
const aiPacks = () => (sd.licSettings && Array.isArray(sd.licSettings.aiPacks) && sd.licSettings.aiPacks.length ? sd.licSettings.aiPacks : AI_PACKS);
const planOf = (L) => {
  const pass = L.passUntil && Date.parse(L.passUntil) > now ? L.passUntil : null;
  if (L.paid && (!L.paidUntil || Date.parse(L.paidUntil) > now)) return { tier: 'pro', until: L.paidUntil || null, pass };
  // 🎁 the owner's gift: the full program free until a date (lic-gift); after it, back to what the licence was
  if (L.giftUntil && Date.parse(L.giftUntil) > now) return { tier: 'pro', until: L.giftUntil, gift: true, pass };
  if (pass) return { tier: 'pass', until: pass };
  if (L.trial) {
    const st = Date.parse(L.trial.start) || now, ev = (L.trial.events || []).length, ends = st + TRIAL.days * DAY, hard = st + TRIAL.maxDays * DAY;
    if (now < hard && (ev < TRIAL.events || now < ends)) return { tier: 'trial', events: ev, eventsMax: TRIAL.events, eventPrints: TRIAL.eventPrints, ends: new Date(ends).toISOString(), hardEnd: new Date(hard).toISOString() };
  }
  return { tier: 'free', was: L.trial ? 'trial' : L.paidUntil ? 'sub' : '' };
};
// a licence that opens: paid, on trial (even an ended one: it opens as the free tier), or once paid for a period or a pass
const licOpens = (L) => !!(L.paid || L.trial || L.paidUntil || L.passUntil);
const LIC_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const licCode = () => { const h = rnd(16); let o = ''; for (let i = 0; i < 16; i++) o += LIC_ABC[parseInt(h.substr(i * 2, 2), 16) % LIC_ABC.length]; return 'FS-' + o.match(/.{4}/g).join('-'); };
const alert = (subject, text) => ({ to: ADMIN_EMAIL, subject: 'SPIDER · ' + subject, text: text + `\n\nזמן: ${when()}\nכתובת: ${IP}\n`, alert: true });
// 84.229.12.7 -> 84.229.x.x : enough to recognise a network, not enough to expose a person
const maskIp = (ip) => /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? ip.split('.').slice(0, 2).join('.') + '.x.x' : /:/.test(ip) ? ip.split(':').slice(0, 3).join(':') + '::' : 'לא ידוע';
const UA = line(HDR['user-agent'], 110);
// ---- security events: every attempt that looks like an attack is kept for the owner (sd.sec) and, at most once an hour per
// kind, emailed. A sign-in as the admin from a new device is always emailed.
const SEC_NAMES = { origin: 'בקשה מאתר זר נחסמה', 'admin-fail': 'סיסמת מנהל שגויה ממכשיר לא מוכר', 'admin-new': 'כניסת מנהל ממכשיר חדש', 'admin-only': 'ניסיון לפעולת מנהל בלי הרשאה', lock: 'נעילה אחרי ניסיונות כושלים', 'bad-code': 'קודי הפעלה שגויים' };
const secEvent = (kind, text, who, always) => {
  sd.sec = (sd.sec || []); sd.sec.unshift({ at: new Date(now).toISOString(), kind, text: line(text, 200), who: line(who, 120), ip: maskIp(IP), ua: line(UA, 90) }); if (sd.sec.length > 300) sd.sec.length = 300;
  sd.secAlert = sd.secAlert || {};
  if (!always && sd.secAlert[kind] > now - HOUR) return null;
  sd.secAlert[kind] = now;
  return alert('🛡️ התראת אבטחה: ' + (SEC_NAMES[kind] || kind), text + (who ? '\nמי: ' + who : '') + '\nמכשיר: ' + (UA || 'לא ידוע') + '\n\nכל אירועי האבטחה: מסך הניהול ← רישיונות סטודיו ← 🛡️ אבטחה.');
};

// tidy up: expired sessions and codes, locks, counters, and anything left by the older (plain) format
for (const [t, s] of Object.entries(sd.sessions)) if (t.length !== 64 || s.exp < now) delete sd.sessions[t];
delete sd.otp;   // the emailed sign-in code was retired
for (const [e, t] of Object.entries(sd.lock)) if (t < now) delete sd.lock[e];
for (const [e, a] of Object.entries(sd.fails)) if (!a.some((t) => now - t < HOUR)) delete sd.fails[e];
sweep();

if (!ORIGIN_OK) { const m = secEvent('origin', 'בקשה לשרת מאתר זר: ' + line(ORIGIN, 100) + ' (נחסמה)', ''); return out({ ok: false, error: 'forbidden' }, 403, m); }
const b = $json.body || {};
if (JSON.stringify(b).length > (b.action === 'plan-set' ? 45000 : 30000)) return out({ ok: false, error: 'too-big' }, 413);
if (!hit('all', IPK, 240, 10 * 60000)) return out({ ok: false, error: 'rate-limited' }, 429);

// the optional ADMIN_PASSWORD secret: when its value changes, it becomes the admin password (and signs the admin out everywhere)
if (set(ADMIN_PW) && sd.admin.seedHash !== ADMIN_PW) {
  sd.admin = { ...sd.admin, pw: ADMIN_PW, seedHash: ADMIN_PW, pwAt: new Date(now).toISOString(), pwBy: 'secret', tmp: null };
  for (const [t, s] of Object.entries(sd.sessions)) if (s.role === 'admin') delete sd.sessions[t];
  // whoever sets the secret owns the system: a new admin password also lifts any lock-out left by earlier failed guesses
  for (const k of Object.keys(sd.lock)) if (k === 'admin-guess' || k.startsWith(ADMIN_EMAIL)) delete sd.lock[k];
  for (const k of Object.keys(sd.fails)) if (k === 'admin-guess' || k.startsWith(ADMIN_EMAIL)) delete sd.fails[k];
}
const acct = (e) => (e === ADMIN_EMAIL ? sd.admin : sd.clients[e]);
const tempOk = (a) => !!(a && a.tmp && a.tmp.exp > now);
const pwState = (a) => (tempOk(a) ? (a.pw ? 'reset' : 'initial') : a && a.pw ? (a.pwBy === 'client' ? 'chosen' : 'admin-set') : 'none');
const active = (c) => !!c && c.active !== false && (!c.expiresAt || Date.parse(c.expiresAt) > now);
const tokenHash = () => { const t = String(b.token || ''); return /^[a-f0-9]{48}$/.test(t) ? sha256hex(t) : ''; };
const session = () => { const h = tokenHash(); const s = h && sd.sessions[h]; return s && s.exp > now ? s : null; };
const admin = () => { const s = session(); return s && s.role === 'admin' && !s.mc ? s : null; };   // a session that still has to choose a password is not an admin yet
// presence: a signed-in page pings every minute; "online" = pinged in the last ONLINE_MIN minutes
const ONLINE_MIN = 6;
const seen = (s) => { s.seen = now; const c = s.role === 'client' && sd.clients[s.email]; if (c) c.lastSeen = new Date(now).toISOString(); };
const nSessions = (e) => Object.values(sd.sessions).filter((s) => s.email === e).length;
const view = (c) => { const { pw, tmp, ...rest } = c; return { ...rest, hasPassword: !!pw || tempOk(c), pwState: pwState(c), tmpExp: tempOk(c) ? new Date(c.tmp.exp).toISOString() : null, sessions: nSessions(c.email), failed: (sd.fails[c.email] || []).filter((t) => now - t < HOUR).length, activeNow: active(c), daysLeft: c.expiresAt ? Math.ceil((Date.parse(c.expiresAt) - now) / DAY) : null }; };
const adminView = () => ({ email: ADMIN_EMAIL, pwState: pwState(sd.admin), pwAt: sd.admin.pwAt || null, lastLogin: sd.admin.lastLogin || null, devices: (sd.adminDevices || []).length, sessions: nSessions(ADMIN_EMAIL), tmpExp: tempOk(sd.admin) ? new Date(sd.admin.tmp.exp).toISOString() : null });
// an initial password (replaces the old one when `revoke`): returns it in clear once, keeps only its hash
const giveTemp = (a, plain, ms, by, revoke) => { a.tmp = { h: pwHash(plain), exp: now + ms, at: now }; a.pwBy = a.pwBy || by; if (revoke) { a.pw = null; a.pwBy = by; } a.pwAt = new Date(now).toISOString(); };
const closeSessions = (e, except) => { for (const [t, s] of Object.entries(sd.sessions)) if (s.email === e && t !== except) delete sd.sessions[t]; };
const newSession = (e, role, exp, extra) => { const token = rnd(24); sd.sessions[sha256hex(token)] = { email: e, role, exp, at: now, ...(extra || {}) }; return token; };

// ---- devices. A device is a random id kept in the browser (only its hash is stored here) plus the addresses it came from.
//   ok      the device is approved, and (for clients with IP lock) so is the address
//   pending waits for the admin
function checkDevice(c, devHash, register) {
  c.devices = c.devices || [];
  const iso = new Date(now).toISOString();
  let d = c.devices.find((x) => x.id === devHash);
  let news = '';
  if (!d) {
    if (register !== true) return { status: 'pending', news };   // only a login may add a device; a page load may not
    const first = c.devices.length === 0;   // the first device is trusted: the admin gave the password to its owner
    d = { id: devHash, ua: UA, first: iso, last: iso, approved: first, how: first ? 'first' : '', ips: [] };
    c.devices.push(d);
    if (c.devices.length > 20) { const i = c.devices.findIndex((x) => !x.approved); c.devices.splice(i >= 0 ? i : 0, 1); }
    news = first ? 'first-device' : 'new-device';
  }
  let r = d.ips.find((x) => x.k === IPK);
  if (!r && register) {
    // an address the device was not seen at before: free for ordinary clients (the admin is told), approved by hand with IP lock
    r = { k: IPK, ip: maskIp(IP), first: iso, last: iso, approved: !c.ipLock || (news === 'first-device') };
    d.ips.push(r);
    if (d.ips.length > 20) d.ips.shift();
    if (!news && d.approved) news = r.approved ? 'new-ip' : 'blocked-ip';
  }
  if (register) { d.last = iso; d.ua = UA || d.ua; if (r) r.last = iso; }
  const ok = d.approved && (!c.ipLock || (r && r.approved));
  return { status: ok ? 'ok' : 'pending', news, d };
}
// The emailed temporary password reaches only the owner's mailbox, so signing in with it approves this device (and address)
// with no step by the admin. If the client is over their device limit, the device unused the longest makes room (its sessions end).
function approveByMail(c, d) {
  const others = c.devices.filter((x) => x.approved && x !== d);
  let evicted = null;
  if (!d.approved && others.length >= (c.maxDevices || DEFAULT_MAX_DEVICES)) {
    others.sort((x, y) => Date.parse(x.last) - Date.parse(y.last));
    evicted = others[0];
    c.devices = c.devices.filter((x) => x !== evicted);
    for (const [t, s] of Object.entries(sd.sessions)) if (s.email === c.email && s.dev === evicted.id) delete sd.sessions[t];
  }
  if (!d.approved) { d.approved = true; d.how = 'email'; }
  const r = d.ips.find((x) => x.k === IPK);
  if (r) r.approved = true;
  return evicted;
}
function deviceMail(c, news) {
  const who = `${c.name || c.email} (${c.email})`;
  const where = `מכשיר: ${UA || 'לא ידוע'}`;   // the address itself is added below
  const manage = '\n\nלאישור או לחסימה: מסך הניהול ← לקוחות ← עריכה ← מכשירים.';
  if (news === 'first-device') return alert('לקוח נכנס בפעם הראשונה', `${who} נכנס בפעם הראשונה מהמכשיר הזה, והוא נרשם כמכשיר המאושר שלו.\n${where}`);
  if (news === 'new-device') return alert('מכשיר חדש מחכה לאישור', `${who} ניסה להיכנס ממכשיר חדש. הוא לא ייכנס עד שתאשר.\n${where}${manage}`);
  if (news === 'blocked-ip') return alert('כתובת חדשה מחכה לאישור', `${who} ניסה להיכנס מכתובת חדשה, ויש לו נעילת כתובת. הוא לא ייכנס עד שתאשר.\n${where}${manage}`);
  if (news === 'new-ip' && hit('ip-alert', c.email, 1, 6 * HOUR)) return alert('כתובת חדשה ללקוח', `${who} נכנס ממכשיר מוכר אבל מכתובת חדשה.\n${where}`);
  return null;
}

switch (b.action) {
  // ---------------------------------------------------------------- public
  case 'info':
    return out({ ok: true, password: true, signup: !sd.signupClosed });

  case 'ping': {
    const s = session();
    if (!s || s.mc) return out({ ok: false, error: 'signed-out' }, 401);
    seen(s);
    return out({ ok: true });
  }

  // Usage statistics (first party). A page sends a small "view" or "open" note; only counters are kept, per day, for USAGE_DAYS days.
  // A visitor is a random id from the browser, kept as a short hash; no address, no cookie, nothing that names a person. The admin's own
  // visits are not counted, and a client's visits are counted under the client's email so the admin can see who uses what.
  case 'track': {
    if (!hit('track', IPK, 90, 10 * 60000)) return out({ ok: true });
    const s0 = session();
    if (s0 && s0.role === 'admin') return out({ ok: true });
    // one note, or a batch of up to 20 collected by the page (a single n8n call per visit)
    let evs = [{ ev: b.ev, page: b.page, app: b.app, ref: b.ref, step: b.step, src: b.src }];
    if (b.events) { try { const j = JSON.parse(b.events); if (Array.isArray(j)) evs = j.slice(0, 20); } catch (x) {} }
    for (const e1 of evs) {
      if (!e1 || typeof e1 !== 'object') continue;
      // 📣 v260: the download page's way to a customer, per source and day: visit → video → reg → verify → download (also the
      // partners page: pvisit, pjoin). Each visitor counts once a day for each step; only counts and short hashes are kept.
      if (e1.ev === 'funnel') {
        const step = ['visit', 'video', 'reg', 'verify', 'download', 'apk', 'pvisit', 'pjoin'].indexOf(String(e1.step)) >= 0 ? String(e1.step) : '';
        if (!step) continue;
        const sc = String(e1.src || '').toLowerCase(), src = /^[a-z0-9][a-z0-9_-]{0,23}$/.test(sc) ? sc : 'direct';
        const d0 = new Date(now + 3 * HOUR).toISOString().slice(0, 10);
        sd.funnel = sd.funnel || {}; sd.funnelSeen = sd.funnelSeen || {};
        for (const d of Object.keys(sd.funnel)) if (now - Date.parse(d) > 180 * DAY) delete sd.funnel[d];
        for (const d of Object.keys(sd.funnelSeen)) if (d !== d0) delete sd.funnelSeen[d];
        const seen = sd.funnelSeen[d0] = sd.funnelSeen[d0] || {};
        const vk = /^[a-zA-Z0-9]{8,40}$/.test(String(b.vid || '')) ? sha256hex('fn|' + b.vid + '|' + step).slice(0, 12) : '';
        if (vk && seen[vk]) continue;
        if (vk && Object.keys(seen).length < 6000) seen[vk] = 1;
        const D = sd.funnel[d0] = sd.funnel[d0] || {};
        if (!D[src] && Object.keys(D).length >= 60) continue;
        const X = D[src] = D[src] || {}; X[step] = (X[step] || 0) + 1;
        continue;
      }
      // an app installed from the browser (the studio, the manager's phone app, the guests' live app): counted by kind and day
      if (e1.ev === 'install') {
        const kind = ['studio', 'phone', 'live', 'site'].indexOf(String(e1.app)) >= 0 ? String(e1.app) : 'site', d0 = new Date(now + 3 * HOUR).toISOString().slice(0, 10);
        sd.installs = sd.installs || { total: {}, days: {} };
        sd.installs.total[kind] = (sd.installs.total[kind] || 0) + 1;
        const dd = sd.installs.days[d0] = sd.installs.days[d0] || {}; dd[kind] = (dd[kind] || 0) + 1;
        for (const d of Object.keys(sd.installs.days)) if (now - Date.parse(d) > 120 * DAY) delete sd.installs.days[d];
        continue;
      }
      const ev = e1.ev === 'open' ? 'open' : 'view';
      const key = (v) => line(v, 70).replace(/[?#].*$/, '').replace(/^https?:\/\/[^/]+/, '').replace(/[.$]/g, '_');
      const page = key(e1.page) || '/', app = key(e1.app);
      if (ev === 'open' && !app) continue;
      const day = new Date(now + 3 * HOUR).toISOString().slice(0, 10);
      sd.usage = sd.usage || {};
      for (const d of Object.keys(sd.usage)) if (now - Date.parse(d) > USAGE_DAYS * DAY) delete sd.usage[d];
      const u = sd.usage[day] = sd.usage[day] || { v: 0, o: 0, vis: {}, uv: 0, nv: 0, p: {}, a: {}, br: {}, os: {}, dv: {}, ref: {}, h: new Array(24).fill(0), c: {} };
      const add = (m, k, cap) => { if (!k) return; if (m[k] == null && Object.keys(m).length >= (cap || 60)) k = 'אחר'; m[k] = (m[k] || 0) + 1; };
      const vid = /^[a-zA-Z0-9]{8,40}$/.test(String(b.vid || '')) ? sha256hex('vis|' + b.vid).slice(0, 10) : '';
      const who = s0 && s0.email ? s0.email : '';
      if (ev === 'open') {
        u.o++; add(u.a, app);
        if (who) { u.c[who] = u.c[who] || { v: 0, a: {} }; add(u.c[who].a, app, 25); }
      } else {
        u.v++; add(u.p, page);
        const ua = String(HDR['user-agent'] || '');
        add(u.br, /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'אחר', 12);
        add(u.os, /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'אחר', 12);
        add(u.dv, /Mobi|Android|iPhone/.test(ua) ? 'נייד' : /iPad|Tablet/.test(ua) ? 'טאבלט' : 'מחשב', 4);
        const rh = line(e1.ref, 120).replace(/^https?:\/\//, '').split('/')[0].replace(/[.$]/g, '_');
        if (rh && !/github\.io$/.test(rh)) add(u.ref, rh, 30);
        u.h[Math.floor(((now + 3 * HOUR) % DAY) / HOUR)]++;
        if (who) { u.c[who] = u.c[who] || { v: 0, a: {} }; u.c[who].v++; }
      }
      if (vid && !u.vis[vid] && Object.keys(u.vis).length < 800) {
        u.vis[vid] = 1; u.uv++;
        // new or returning: the first day a visitor id was seen (hashes only, the oldest forgotten past 4000)
        sd.usageSeen = sd.usageSeen || {};
        if (!sd.usageSeen[vid]) { sd.usageSeen[vid] = day; u.nv++; const ks = Object.keys(sd.usageSeen); if (ks.length > 4000) for (const k of ks.slice(0, ks.length - 4000)) delete sd.usageSeen[k]; }
      }
    }
    return out({ ok: true });
  }

  // Anyone may open an account: the first (initial) password arrives by email, no step by the admin; the admin sees it in the list (and is told at the first
  // sign-in) and controls what the client sees afterwards (sites, days, suspension). New accounts see every open site (never the hidden ones)
  // for SIGNUP_DAYS days. Someone who already has an account just gets an initial password, as with "forgot".
  // ---- אופטימוס licences: the studio program (desktop or browser) opens only with an activation code. The owner issues one code
  // per email; it is fixed to that person, works on ONE computer (bound on first activation by a hashed machine id), and the owner
  // can see, revoke, free or replace it. Codes are random (16 characters, ~79 bits), activation is rate-limited and locks after
  // repeated failures, and every activation from another computer is refused and reported to the owner.
  // the studio's price, for the download page (public)
  case 'lic-info': { const ls = sd.licSettings || { price: 1500, currency: '₪' }; return out({ ok: true, aiPacks: aiPacks(), price: ls.price, currency: ls.currency || '₪', passPrice: ls.passPrice || 79, monthPrice: ls.monthPrice || 89, yearPrice: ls.yearPrice || 790, trial: TRIAL, passHours: PASS_HOURS, promo: ls.promo || '', terms: ls.terms || '' }); }
  // ---- a free trial, registered and verified: full name, phone and email; a 6-digit code goes to the email (and, if the email
  // can't go out, the owner sees the code in the admin and sends it by WhatsApp). The right code proves the person: on the download
  // page it opens the download; in the program it starts the trial on that computer (one trial per email and per computer). The
  // owner sees every registration (sd.trialLeads) and is told of each new verified one.
  // ---- 🤝 the partners programme (v256). Someone who wants to sell אופטימוס (an entrepreneur, a photographer, a marketer) signs up
  // on partners.html, says yes to getting the details, and at once gets by email the explainer film, the download page and a
  // personal link (download.html?ref=CODE). Every customer who registers through that link is kept with the partner (the first
  // link wins), and of every payment that customer makes the partner earns PARTNER_PCT; the owner sees it all in the admin
  // ("🤝 שותפים") and records what he paid out. Nothing is ever sent to anyone who did not ask: the partner asks by himself.
  case 'partner-join': {
    const e = email(b.email), nm = line(b.name, 60), ph = phone(b.phone), area = line(b.area, 60), how = line(b.how, 200);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || nm.split(/\s+/).filter((w) => w.length > 1).length < 2 || !/^0\d{8,11}$/.test(ph)) return out({ ok: false, error: 'bad-details' }, 400);
    if (!(b.agree === '1' || b.agree === true)) return out({ ok: false, error: 'agree-needed' }, 400);
    if (!hit('pj-ip', IPK, 6, HOUR) || !hit('pj-all', 'all', 300, DAY) || !hit('pj-mail', e, 3, DAY)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.partners = sd.partners || {};
    if (!sd.partners[e] && Object.keys(sd.partners).length >= 3000) return out({ ok: false, error: 'too-many' }, 400);
    const iso = new Date(now).toISOString(), fresh = !sd.partners[e];
    const taken = new Set(Object.values(sd.partners).map((x) => x.code));
    let code = ''; for (let i = 0; i < 20 && (!code || taken.has(code)); i++) code = rnd(3).toUpperCase();
    const P = sd.partners[e] = Object.assign(sd.partners[e] || { email: e, code, joinedAt: iso, active: true, payouts: [] }, { name: nm, phone: ph, area, how, lastAt: iso, consent: { at: iso, ip: maskIp(IP), ua: line(UA, 90) } });
    const link = STUDIO_DL + '?ref=' + P.code;
    log(fresh ? 'שותף חדש נרשם' : 'שותף ביקש שוב את הפרטים', e);
    const toPartner = { to: e, fromName: 'אופטימוס · פריים מגנטים', replyTo: ADMIN_EMAIL, soft: true, subject: 'אופטימוס · הקישור האישי שלך לתוכנית השותפים',
      text: `שלום ${nm},

תודה שהצטרפת לתוכנית השותפים של אופטימוס, התוכנה לעריכה, מסגרות והדפסת מגנטים באירועים.

🎬 סרטון ההסבר על התוכנה:
${STUDIO_FILM}

⬇️ דף ההורדה (עם הסרטון, ההסבר וניסיון חינם):
${STUDIO_DL}

🔗 הקישור האישי שלך, אותו שולחים ללקוחות:
${link}

קוד השותף שלך: ${P.code}

איך זה עובד:
• כל מי שנרשם להורדה דרך הקישור שלך נרשם על שמך.
• מכל תשלום של לקוח כזה (רישיון, מנוי, כרטיס לאירוע, עדכון) מגיעים לך ${Math.round(PARTNER_PCT * 100)}%.
• בסוף כל חודש נשלח לך סיכום, והעמלה משולמת בהעברה בנקאית.

חשוב: שולחים את הקישור רק בשיחה אישית או למי שביקש לשמוע. אסור לשלוח הודעות פרסומת בכמויות למי שלא הסכים (חוק הספאם).

שאלות? אפשר לענות למייל הזה.

פריים מגנטים · חיים קריספין

אם לא נרשמת, אפשר להתעלם מההודעה.` };
    const toOwner = fresh ? alert('שותף חדש באופטימוס: ' + nm, `${nm}
טלפון: ${ph}
מייל: ${e}${area ? '\nאזור: ' + area : ''}${how ? '\nאיך ימכור: ' + how : ''}
קוד שותף: ${P.code}

כדאי להתקשר אליו/ה בימים הקרובים.
מסך הניהול: ${STUDIO_ADMIN}#partners`) : null;
    return [{ json: { code: 200, body: { ok: true, code: P.code, link }, mail: toPartner, mail2: toOwner } }];
  }
  case 'trial-code': {
    const e = email(b.email), nm = line(b.name, 60), ph = trialPhone(b.phone), where = b.where === 'app' ? 'app' : 'download';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || nm.split(/\s+/).filter((w) => w.length > 1).length < 2 || !trialPhoneOk(ph)) return out({ ok: false, error: 'bad-details' }, 400);
    if (e === ADMIN_EMAIL) return out({ ok: false, error: 'admin-use-password' }, 400);
    if (!hit('tc-ip', IPK, 10, HOUR) || !hit('tc-all', 'all', 1500, DAY) || !hit('tc-mail', e, 5, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.trialLeads = sd.trialLeads || {};
    const iso = new Date(now).toISOString(), T0 = sd.trialLeads[e] || { email: e, firstAt: iso, verified: false, downloads: 0 };
    sd.trialLeads[e] = Object.assign(T0, { name: nm, phone: ph, lastAt: iso, where, ip: maskIp(IP), ua: line(UA, 110) });
    { const rf = String(b.ref || '').toUpperCase(), PR = /^[0-9A-F]{6}$/.test(rf) && Object.values(sd.partners || {}).find((x) => x.code === rf && x.active !== false);
      if (PR && PR.email !== e && !T0.ref && !((sd.licenses || {})[e] || {}).ref) { T0.ref = rf; T0.refAt = iso; log('נרשם דרך שותף ' + rf, e); } }
    // 📣 v259: where the registration came from (download.html?src=facebook, kept by the page for 60 days); the first source wins
    { const sc = String(b.src || '').toLowerCase().trim(); if (!T0.src && /^[a-z0-9][a-z0-9_-]{0,23}$/.test(sc)) { T0.src = sc; T0.srcAt = iso; } }
    const code = String(parseInt(rnd(4), 16) % 1000000).padStart(6, '0');
    T0.code = { h: sha256hex('tc:' + e + ':' + code), exp: now + 30 * 60000, tries: 0, plain: code };   // plain: the owner may send it by WhatsApp
    const ks = Object.keys(sd.trialLeads); if (ks.length > 5000) { ks.sort((a, z) => Date.parse(sd.trialLeads[a].lastAt) - Date.parse(sd.trialLeads[z].lastAt)); delete sd.trialLeads[ks[0]]; }
    log('קוד אימות לניסיון נשלח', e);
    // not soft: when the email can't go out the page hears it (mail-failed) and offers WhatsApp through the owner
    return out({ ok: true, step: 'code', via: 'email' }, 200, { to: e, fromName: 'אופטימוס · פריים מגנטים', subject: 'אופטימוס · קוד האימות שלך: ' + code,
      text: `שלום ${nm},\n\nקוד האימות שלך לאופטימוס: ${code}\n\nהקוד תקף ל־30 דקות. מזינים אותו ${where === 'app' ? 'בתוכנה' : 'בדף ההורדה'}.\nאם לא ביקשת אותו, אפשר להתעלם מההודעה.\n\nפריים מגנטים · 054-4979771` });
  }
  case 'trial-verify': {
    const e = email(b.email), code = String(b.code || '').replace(/\D/g, ''), mach = String(b.machine || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || code.length !== 6) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('tv-ip', IPK, 30, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const T0 = (sd.trialLeads || {})[e], c = T0 && T0.code;
    if (!c || c.exp < now || c.tries >= 5) { if (T0) delete T0.code; return out({ ok: false, error: 'code-expired' }, 401); }
    if (sha256hex('tc:' + e + ':' + code) !== c.h) { c.tries++; return out({ ok: false, error: 'bad-code', left: Math.max(0, 5 - c.tries) }, 401); }
    delete T0.code;
    const iso = new Date(now).toISOString(), first = !T0.verified;
    T0.verified = true; T0.verifiedAt = T0.verifiedAt || iso;
    const lead = () => alert('נרשם/ה לאופטימוס: ' + T0.name, `${T0.name}\nטלפון: ${T0.phone}\nמייל: ${e}\nנרשם/ה ${T0.where === 'app' ? 'בתוכנה' : 'להורדת התוכנה'} ואימת/ה את המייל.\nזה ליד חם: כדאי להתקשר בימים הקרובים.\nמסך הניהול ← רישיונות סטודיו.`);
    if (!/^[a-f0-9]{32,64}$/.test(mach)) {   // the download page
      T0.downloads = (T0.downloads || 0) + 1; T0.dlAt = iso; log('נרשם להורדת התוכנה', e);
      return out({ ok: true, step: 'download', url: STUDIO_EXE }, 200, first ? lead() : null);
    }
    // the program: the trial starts (or the same computer signs in again)
    const agreeVer = line(b.agree, 20); if (!/^v\d+$/.test(agreeVer)) return out({ ok: false, error: 'agreement-needed' }, 400);
    sd.licenses = sd.licenses || {}; sd.trialMachines = sd.trialMachines || {};
    const mh = sha256hex('lic-machine:' + mach), was = sd.trialMachines[mh];
    let L = sd.licenses[e];
    if (L && !L.trial) {   // a buyer verifying their email: the licence on this computer, as with the code
      if (L.machine && L.machine !== mh) return out({ ok: false, error: 'license-in-use' }, 403);
      if (!licOpens(L)) return out({ ok: false, error: 'license-unpaid' }, 402);
    }
    // one free trial per email, computer, phone and network: a second one waits for the owner's release ("שחרור" in the admin)
    sd.trialPhones = sd.trialPhones || {}; sd.trialIps = sd.trialIps || {}; sd.trialBlocked = sd.trialBlocked || {}; sd.trialAllow = sd.trialAllow || {};
    const iph = sha256hex('trial-ip:' + IP), allowed = !!sd.trialAllow[e];
    const blockedBy = (L && L.trial && L.machine && L.machine !== mh) ? ['email', e]
      : L ? null
      : allowed ? null
      : was && was !== e ? ['computer', was]
      : T0.phone && sd.trialPhones[T0.phone] && sd.trialPhones[T0.phone] !== e ? ['phone', sd.trialPhones[T0.phone]]
      : sd.trialIps[iph] && sd.trialIps[iph] !== e ? ['network', sd.trialIps[iph]] : null;
    if (blockedBy) {
      const WHY = { email: 'המייל הזה כבר קיבל ניסיון במחשב אחר', computer: 'במחשב הזה כבר היה ניסיון', phone: 'הטלפון הזה כבר קיבל ניסיון', network: 'מהרשת הזו כבר היה ניסיון' };
      const prev = sd.trialBlocked[e];
      sd.trialBlocked[e] = { email: e, name: T0.name, phone: T0.phone, why: blockedBy[0], prev: blockedBy[1], at: iso };
      log('ניסיון נוסף נחסם (' + WHY[blockedBy[0]] + ')', e);
      return out({ ok: false, error: 'trial-used', why: blockedBy[0] }, 403, prev && Date.parse(prev.at) > now - DAY ? null : alert('ניסיון נוסף נחסם באופטימוס: ' + T0.name, `${T0.name} (${e}, ${T0.phone}) ניסה/תה להתחיל ניסיון חינם, ונחסם/ה: ${WHY[blockedBy[0]]}${blockedBy[1] !== e ? ' (' + blockedBy[1] + ')' : ''}.\nכדי לאפשר: מסך הניהול ← רישיונות סטודיו ← משימות ← "שחרור".`));
    }
    if (!L && Object.keys(sd.licenses).length >= 2000) return out({ ok: false, error: 'too-many-clients' }, 400);
    const fresh = !L;
    if (fresh) {
      L = sd.licenses[e] = { email: e, name: T0.name, phone: T0.phone, note: 'ניסיון חינם', code: licCode(), createdAt: iso, active: true, machine: mh, boundAt: iso,
        platform: line(b.platform, 20), desktop: b.desktop === '1' || b.desktop === true, history: [{ at: iso, what: 'התחיל ניסיון חינם (המייל אומת)', ip: maskIp(IP), ua: line(UA, 90) }],
        price: (sd.licSettings || {}).price || 1500, paid: false, payments: [], trial: { start: iso, events: [] }, agreement: { ver: agreeVer, at: iso, ip: maskIp(IP), ua: line(UA, 90) }, ...(T0.ref ? { ref: T0.ref } : {}), ...(T0.src ? { src: T0.src } : {}) };
      sd.trialMachines[mh] = e; if (T0.phone) sd.trialPhones[T0.phone] = e; sd.trialIps[iph] = e; delete sd.trialAllow[e]; delete sd.trialBlocked[e];
      for (const ix of [sd.trialPhones, sd.trialIps]) { const kx = Object.keys(ix); if (kx.length > 5000) for (const k of kx.slice(0, kx.length - 5000)) delete ix[k]; }
      const km = Object.keys(sd.trialMachines); if (km.length > 5000) for (const k of km.slice(0, km.length - 5000)) delete sd.trialMachines[k];
      log('ניסיון חינם התחיל', e);
    }
    if (!L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    if (!L.machine) { L.machine = mh; L.boundAt = iso; }
    T0.app = true;
    if (T0.ref && !L.ref && !L.paid) L.ref = T0.ref;
    if (T0.src && !L.src) L.src = T0.src;
    L.lastSeen = iso; L.lastIp = maskIp(IP); L.ua = line(UA, 110); L.version = line(b.version, 20);
    if (!L.appVer && vparse(b.version)) L.appVer = String(b.version);
    for (const [h, x] of Object.entries(sd.sessions)) if (x && x.lic === e) delete sd.sessions[h];
    const token = newSession(e, 'studio', now + 30 * DAY, { lic: e, mh });
    return out({ ok: true, token, role: 'studio', name: line(L.name, 60), email: e, code: L.code, exp: new Date(now + 30 * DAY).toISOString(), plan: planOf(L), upd: updFor(L, b.version) }, 200,
      fresh ? alert('ניסיון חינם חדש באופטימוס: ' + T0.name, `${T0.name}\nטלפון: ${T0.phone}\nמייל: ${e}\nהתקין/ה את אופטימוס, אימת/ה את המייל והתחיל/ה ניסיון חינם (${TRIAL.events} אירועים או ${TRIAL.days} יום).\nזה ליד חם: כדאי להתקשר בימים הקרובים.`) : null);
  }
  // how much the program is used: minutes of real work (the program counts them, also offline, and sends them when online)
  case 'usage': {
    const s = session(); if (!s || s.role !== 'studio') return out({ ok: false, error: 'signed-out' }, 401);
    const L = (sd.licenses || {})[s.lic]; if (!L || !L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    if (!hit('usage', s.lic, 30, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    let days = {}; try { days = JSON.parse(String(b.days || '{}')) || {}; } catch (er) { days = {}; }
    const U = L.usage = L.usage || { min: 0, prints: 0, ai: 0, days: {}, firstAt: new Date(now).toISOString() };
    let add = 0;
    for (const [d, m] of Object.entries(days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const v = Math.max(0, Math.min(24 * 60, Math.round(Number(m) || 0))); if (!v) continue;
      U.days[d] = Math.min(24 * 60, (U.days[d] || 0) + v); add += v;
    }
    const dk = Object.keys(U.days).sort(); if (dk.length > 120) for (const k of dk.slice(0, dk.length - 120)) delete U.days[k];
    U.min += add; U.prints += Math.max(0, Math.min(100000, Math.round(Number(b.prints) || 0))); U.ai += Math.max(0, Math.min(10000, Math.round(Number(b.ai) || 0)));
    U.lastAt = new Date(now).toISOString(); L.lastSeen = U.lastAt;
    return out({ ok: true, plan: planOf(L), offers: offersFor(L) });
  }
  // the program reports a day of real work (TRIAL.eventPrints prints or more): it counts as one of the trial's events
  case 'trial-event': {
    const s = session(); if (!s || s.role !== 'studio') return out({ ok: false, error: 'signed-out' }, 401);
    const L = (sd.licenses || {})[s.lic]; if (!L || !L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    if (!hit('trial-ev', s.lic, 20, DAY)) return out({ ok: false, error: 'rate-limited' }, 429);
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || '')) ? String(b.day) : new Date(now).toISOString().slice(0, 10), n = Math.max(0, Math.min(100000, Number(b.prints) || 0));
    // every plan: a day of real work is one event of this studio (the owner sees how many events each customer did)
    if (n >= TRIAL.eventPrints && (L.evDays || []).indexOf(day) < 0) L.evDays = (L.evDays || []).concat(day).sort().slice(-500);
    if (L.trial && planOf(L).tier === 'trial' && n >= TRIAL.eventPrints && (L.trial.events || []).indexOf(day) < 0) {
      L.trial.events = (L.trial.events || []).concat(day).slice(-10);
      L.history = [{ at: new Date(now).toISOString(), what: 'אירוע בניסיון (' + n + ' הדפסות, ' + day + ')' }].concat(L.history || []).slice(0, 30);
      log('אירוע בניסיון חינם ' + day, s.lic);
    }
    return out({ ok: true, plan: planOf(L) });
  }
  // the user asks to upgrade (an event pass, a month, a year, the full licence): the owner is told, records the payment and it opens
  case 'plan-request': {
    const s = session(); if (!s || s.role !== 'studio') return out({ ok: false, error: 'signed-out' }, 401);
    const L = (sd.licenses || {})[s.lic]; if (!L || !L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    const want = ['pass', 'month', 'year', 'full'].indexOf(String(b.want)) >= 0 ? String(b.want) : '';
    if (!want) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('plan-req', s.lic, 6, DAY)) return out({ ok: false, error: 'rate-limited' }, 429);
    const ls = sd.licSettings || {}, NAMES = { pass: 'כרטיס אירוע (' + PASS_HOURS + ' שעות)', month: 'מנוי חודשי', year: 'מנוי שנתי', full: 'רישיון מלא' };
    const PRICE = { pass: ls.passPrice || 79, month: ls.monthPrice || 89, year: ls.yearPrice || 790, full: ls.price || 1500 }[want];
    L.planReq = { want, at: new Date(now).toISOString(), note: line(b.note, 200) };
    L.history = [{ at: L.planReq.at, what: 'ביקש ' + NAMES[want] }].concat(L.history || []).slice(0, 30);
    log('בקשת שדרוג: ' + want, s.lic);
    return out({ ok: true, plan: planOf(L), req: L.planReq }, 200, alert('בקשת שדרוג באופטימוס: ' + NAMES[want], `${L.name || s.lic} (${s.lic}${L.phone ? ', ' + L.phone : ''}) מבקש/ת ${NAMES[want]} במחיר ${PRICE} ₪.${L.planReq.note ? '\nהערה: ' + L.planReq.note : ''}\nאחרי התשלום: מסך הניהול ← רישיונות סטודיו ← "רישום תשלום" ובוחרים את התוכנית.`));
  }
  case 'lic-activate': {
    const e = email(b.email), code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), mach = String(b.machine || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || code.length < 10 || !/^[a-f0-9]{32,64}$/.test(mach)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('lic-ip', IPK, 12, HOUR) || !hit('lic-all', 'all', 600, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.licenses = sd.licenses || {};
    if (sd.lock['lic:' + e] > now) return out({ ok: false, error: 'too-many' }, 429);
    const L = sd.licenses[e], good = L && sha256hex('lic-code:' + code) === sha256hex('lic-code:' + String(L.code).replace(/[^A-Z0-9]/g, ''));
    if (!good) {
      const f = (sd.fails['lic:' + e] = (sd.fails['lic:' + e] || []).filter((t) => now - t < HOUR).concat(now));
      log('הפעלת סטודיו נכשלה (קוד שגוי)', e);
      if (f.length >= 6) { sd.lock['lic:' + e] = now + HOUR; return out({ ok: false, error: 'too-many' }, 429, L ? alert('ניסיונות הפעלה כושלים לסטודיו', `6 קודי הפעלה שגויים עבור ${e} בשעה האחרונה. ההפעלה ננעלה לשעה.`) : null); }
      return out({ ok: false, error: 'bad-license' }, 401);
    }
    if (!L.active) { log('הפעלת סטודיו: רישיון מבוטל', e); return out({ ok: false, error: 'license-revoked' }, 403); }
    // a licence opens only after the owner recorded the payment, and only with the purchase agreement accepted (its version is kept)
    if (!licOpens(L)) { log('הפעלת סטודיו: עוד לא שולם', e); return out({ ok: false, error: 'license-unpaid' }, 402); }
    const agreeVer = line(b.agree, 20);
    if (!/^v\d+$/.test(agreeVer)) return out({ ok: false, error: 'agreement-needed' }, 400);
    const mh = sha256hex('lic-machine:' + mach), iso = new Date(now).toISOString();
    L.history = (L.history || []).slice(0, 29);
    // a paid licence has room for a second computer (the backup); only one of the two works at a time (activeMh, lic-check)
    if (L.machine && L.machine !== mh && L.machine2 !== mh && L.paid && !L.machine2) {
      L.machine2 = mh; L.boundAt2 = iso; L.platform2 = line(b.platform, 20);
      L.history.unshift({ at: iso, what: 'הופעל במחשב שני (גיבוי)', ip: maskIp(IP), ua: line(UA, 90) }); log('סטודיו הופעל במחשב שני (גיבוי)', e);
    }
    if (L.machine && L.machine !== mh && L.machine2 !== mh) {
      L.history.unshift({ at: iso, what: 'נדחה: מחשב אחר', ip: maskIp(IP), ua: line(UA, 90) });
      log('הפעלת סטודיו ממחשב אחר נדחתה', e);
      return out({ ok: false, error: 'license-in-use' }, 403, alert('ניסיון להפעיל סטודיו במחשב נוסף', `הקוד של ${L.name || e} (${e}) הוזן במחשב אחר מזה שהוא רשום אליו, והכניסה נחסמה.\nמחשב: ${UA || 'לא ידוע'}\nאם הלקוח החליף מחשב: במסך הניהול ← רישיונות סטודיו ← "שחרור מחשב".`));
    }
    sd.fails['lic:' + e] = [];
    if (!L.agreement || L.agreement.ver !== agreeVer) L.agreement = { ver: agreeVer, at: iso, ip: maskIp(IP), ua: line(UA, 90) };
    if (!L.machine) { L.machine = mh; L.boundAt = iso; L.platform = line(b.platform, 20); L.desktop = b.desktop === '1' || b.desktop === true; L.history.unshift({ at: iso, what: 'הופעל במחשב', ip: maskIp(IP), ua: line(UA, 90) }); log('סטודיו הופעל במחשב חדש', e); }
    L.lastSeen = iso; L.lastIp = maskIp(IP); L.ua = line(UA, 110); L.version = line(b.version, 20);
    if (!L.appVer && vparse(b.version)) L.appVer = String(b.version);
    // one session per computer; the other computer keeps its session and is told, at its next check, that this one works now
    for (const [h, x] of Object.entries(sd.sessions)) if (x && x.lic === e && (!x.mh || x.mh === mh || (x.mh !== L.machine && x.mh !== L.machine2))) delete sd.sessions[h];
    if (!L.activeMh || L.activeMh === mh || now - (L.activeAt || 0) > ACTIVE_MS) { L.activeMh = mh; L.activeAt = now; }
    const token = newSession(e, 'studio', now + 30 * DAY, { lic: e, mh });
    return out({ ok: true, token, role: 'studio', name: line(L.name, 60), email: e, exp: new Date(now + 30 * DAY).toISOString(), plan: planOf(L), upd: updFor(L, b.version) });
  }
  // ---- the licence holder moves the licence to this computer by himself (a new computer, or one that replaced a broken one).
  // The email and the licence code prove the licence; a 6-digit code to the licence's email proves the person. The computer
  // that worked least lately gives up its place; at most one move in 30 days (more: the owner releases it in the admin), and
  // the owner hears of every move. After the move the program signs in as usual (lic-activate).
  case 'lic-move-code':
  case 'lic-move': {
    const e = email(b.email), code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), mach = String(b.machine || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || code.length < 10 || !/^[a-f0-9]{32,64}$/.test(mach)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('lm-ip', IPK, 10, HOUR) || !hit('lm-mail', e, 6, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.licenses = sd.licenses || {};
    if (sd.lock['lic:' + e] > now) return out({ ok: false, error: 'too-many' }, 429);
    const L = sd.licenses[e], good = L && sha256hex('lic-code:' + code) === sha256hex('lic-code:' + String(L.code).replace(/[^A-Z0-9]/g, ''));
    if (!good) {
      const f = (sd.fails['lic:' + e] = (sd.fails['lic:' + e] || []).filter((t) => now - t < HOUR).concat(now));
      if (f.length >= 6) sd.lock['lic:' + e] = now + HOUR;
      return out({ ok: false, error: 'bad-license' }, 401);
    }
    if (!L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    if (!licOpens(L)) return out({ ok: false, error: 'license-unpaid' }, 402);
    const mh = sha256hex('lic-machine:' + mach), iso = new Date(now).toISOString();
    if (L.machine === mh || L.machine2 === mh) return out({ ok: true, already: true });
    const moves = (L.moves || []).filter((t) => now - t < 30 * DAY);
    if (moves.length) return out({ ok: false, error: 'move-limit', next: new Date(moves[0] + 30 * DAY).toISOString() }, 429);
    sd.moveCodes = sd.moveCodes || {};
    for (const [k, c] of Object.entries(sd.moveCodes)) if (c.exp < now) delete sd.moveCodes[k];
    if (b.action === 'lic-move-code') {
      const mc = String(parseInt(rnd(4), 16) % 1000000).padStart(6, '0');
      sd.moveCodes[e] = { h: sha256hex('lm:' + e + ':' + mh + ':' + mc), exp: now + 15 * 60000, tries: 0 };
      log('קוד העברת מחשב נשלח', e);
      return out({ ok: true, step: 'code' }, 200, { to: e, subject: 'אופטימוס · קוד להעברת הרישיון למחשב חדש: ' + mc,
        text: `שלום ${L.name || ''},\n\nביקשת להעביר את רישיון אופטימוס למחשב חדש.\nהקוד: ${mc}\n\nהקוד תקף ל־15 דקות. אם לא ביקשת, אפשר להתעלם מההודעה: הרישיון נשאר במחשבים שלך.\n\nאופטימוס` });
    }
    const mc = String(b.mailCode || '').replace(/\D/g, ''), want = sd.moveCodes[e];
    if (!want || want.exp < now || ++want.tries > 5) { delete sd.moveCodes[e]; return out({ ok: false, error: 'code-expired' }, 400); }
    if (sha256hex('lm:' + e + ':' + mh + ':' + mc) !== want.h) return out({ ok: false, error: 'bad-code' }, 400);
    delete sd.moveCodes[e];
    // the place given up: a free one; else the computer that worked least lately (never the one working right now)
    const slot = !L.machine ? 1 : (L.paid && !L.machine2) ? 2 : (L.machine2 && (L.activeMh === L.machine || (L.activeMh !== L.machine2 && Date.parse(L.boundAt2 || 0) < Date.parse(L.boundAt || 0)))) ? 2 : 1;
    const gone = slot === 1 ? L.machine : L.machine2;
    if (slot === 1) { L.machine = mh; L.boundAt = iso; L.platform = line(b.platform, 20); } else { L.machine2 = mh; L.boundAt2 = iso; L.platform2 = line(b.platform, 20); }
    if (gone) for (const [h, x] of Object.entries(sd.sessions)) if (x && x.lic === e && x.mh === gone) delete sd.sessions[h];
    if (L.activeMh === gone) L.activeMh = null;
    L.moves = moves.concat(now);
    L.history = [{ at: iso, what: 'הרישיון הועבר על ידי הלקוח למחשב חדש (' + (slot === 1 ? 'במקום הראשי' : 'במקום הגיבוי') + ')', ip: maskIp(IP), ua: line(UA, 90) }].concat(L.history || []).slice(0, 30);
    log('רישיון סטודיו הועבר למחשב חדש על ידי הלקוח', e);
    return [{ json: { code: 200, body: { ok: true, moved: true, slot }, mail: alert('לקוח העביר את הרישיון למחשב חדש', `${L.name || e} (${e}) העביר/ה את רישיון אופטימוס למחשב חדש, ${slot === 1 ? 'במקום המחשב הראשי' : 'במקום מחשב הגיבוי'}.\nהמחשב הקודם נותק.\nהעברה עצמית הבאה אפשרית בעוד 30 יום. אם זה לא הלקוח: מסך הניהול ← רישיונות ← 🔓 שחרור, וקוד חדש.`) } }];
  }
  case 'lic-check': {
    const s = session(), mach = String(b.machine || '').toLowerCase();
    if (!s || s.role !== 'studio') return out({ ok: false, error: 'signed-out' }, 401);
    const L = (sd.licenses || {})[s.lic];
    if (!L || !L.active) { delete sd.sessions[tokenHash()]; return out({ ok: false, error: 'license-revoked' }, 403); }
    if (!licOpens(L)) { delete sd.sessions[tokenHash()]; return out({ ok: false, error: 'license-unpaid' }, 402); }
    const cmh = /^[a-f0-9]{32,64}$/.test(mach) ? sha256hex('lic-machine:' + mach) : '';
    if (!cmh || s.mh !== cmh || (L.machine !== cmh && L.machine2 !== cmh)) { delete sd.sessions[tokenHash()]; return out({ ok: false, error: 'license-moved' }, 403); }
    // one computer at a time: the other one is active (it checked in lately) and this one did not ask to take over
    if (L.activeMh && L.activeMh !== cmh && now - (L.activeAt || 0) < ACTIVE_MS && !(b.takeover === '1' || b.takeover === true)) {
      return out({ ok: false, error: 'license-elsewhere', since: L.activeAt }, 409);
    }
    if (L.activeMh !== cmh) { L.history = [{ at: new Date(now).toISOString(), what: 'עבר לעבוד ב' + (cmh === L.machine2 ? 'מחשב השני (גיבוי)' : 'מחשב הראשי'), ip: maskIp(IP), ua: line(UA, 90) }].concat(L.history || []).slice(0, 30); }
    L.activeMh = cmh; L.activeAt = now;
    if (!L.lastSeen || now - Date.parse(L.lastSeen) > 10 * 60000) { L.lastSeen = new Date(now).toISOString(); L.lastIp = maskIp(IP); L.version = line(b.version, 20) || L.version; }
    if (s.exp - now < 7 * DAY) s.exp = now + 30 * DAY;   // in use: the session renews
    if (!L.appVer && vparse(b.version)) L.appVer = String(b.version);   // licences from before updates were managed: the version they run
    return out({ ok: true, role: 'studio', email: s.lic, name: line(L.name, 60), exp: new Date(s.exp).toISOString(), plan: planOf(L), upd: updFor(L, b.version) });
  }
  // a licence holder asks for the newest update (the owner is told; the owner approves it after the payment)
  case 'upd-request': {
    const s = session(); if (!s || s.role !== 'studio') return out({ ok: false, error: 'signed-out' }, 401);
    const L = (sd.licenses || {})[s.lic]; if (!L || !L.active) return out({ ok: false, error: 'license-revoked' }, 403);
    // any version may be asked for: one the owner published, or one installed before it was published (the owner decides)
    const U = sd.appUpd || { versions: [] }, v = line(b.ver, 20), pub = (U.versions || []).filter((x) => x.ver === v)[0] || { ver: v, price: U.price || 49, unpublished: true };
    if (!vparse(v)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('upd-req', s.lic, 6, DAY)) return out({ ok: false, error: 'rate-limited' }, 429);
    const iso = new Date(now).toISOString(), price = pub.free ? 0 : (pub.price || U.price || 49);
    // "שילמתי": the licence holder says how and with which reference; the owner checks the account and approves (a receipt then goes out)
    if (b.paid === '1' || b.paid === true) {
      L.updReq = Object.assign({ ver: v, at: iso }, L.updReq && L.updReq.ver === v ? L.updReq : {}, { paid: { at: iso, method: line(b.method, 30), ref: line(b.ref, 60) } });
      L.history = [{ at: iso, what: 'דיווח על תשלום לעדכון ' + v + (L.updReq.paid.method ? ' (' + L.updReq.paid.method + ')' : '') }].concat(L.history || []).slice(0, 30);
      log('דיווח תשלום לעדכון ' + v, s.lic);
      return out({ ok: true, upd: updFor(L, b.version) }, 200, alert('💰 שולם עדכון אופטימוס ' + v + ': ' + (L.name || s.lic), `${L.name || s.lic}\nמייל: ${s.lic}${L.phone ? '\nטלפון: ' + L.phone : ''}\nמדווח/ת ששילם/ה ${price} ₪ על העדכון לגרסה ${v}.\nאמצעי: ${L.updReq.paid.method || '—'}\nאסמכתא: ${L.updReq.paid.ref || '—'}${L.updReq.ref ? '\nאסמכתא שנתנו לו: ' + L.updReq.ref : ''}\n\nכשהכסף נכנס: מסך הניהול ← רישיונות סטודיו ← משימות לביצוע ← "✔ אישור עדכון". הקבלה נשלחת אליו במייל מיד, והעתק אליך.`));
    }
    const ref = 'UPD-' + (L.code || '').replace(/\W/g, '').slice(-4) + '-' + v.split('.').pop();
    L.updReq = { ver: v, at: iso, note: line(b.note, 200), agreed: b.agree === '1' || b.agree === true ? iso : null, price, ref };
    L.history = [{ at: iso, what: (L.updReq.agreed ? 'אישר/ה עדכון ותשלום לגרסה ' : 'ביקש עדכון לגרסה ') + v }].concat(L.history || []).slice(0, 30);
    log('בקשת עדכון סטודיו ' + v, s.lic);
    // the payment details (the owner's bank account from the admin settings), shown in the program and mailed to the licence holder
    const BI = (sd.licSettings || {}).bankInfo || {};
    const pay = price && BI.account ? { amount: price, ref, holder: BI.holder || '', bank: BI.bank || '', branch: BI.branch || '', account: BI.account, phone: '054-4979771' } : null;
    const payText = pay ? `שלום ${L.name || ''},\n\nאישרת את העדכון של אופטימוס לגרסה ${v}. אלה פרטי התשלום:\n\nסכום: ${price} ₪\nאסמכתא לציון בהעברה: ${ref}\n\n🏦 העברה בנקאית:\nשם החשבון: ${pay.holder}\nבנק: ${pay.bank}\nסניף: ${pay.branch}\nחשבון: ${pay.account}\n\nאחרי ההעברה לוחצים בתוכנה "💰 שילמתי" (או שולחים צילום אסמכתא בוואטסאפ 054-4979771). כשהתשלום מתקבל העדכון נפתח אצלך בתוכנה, וקבלה נשלחת אליך במייל.\n\nחיים קריספין · פריים מגנטים · אופטימוס` : '';
    const admin = alert('⬆️ ' + (L.updReq.agreed ? 'אישור עדכון ותשלום' : 'בקשת עדכון') + ' לאופטימוס ' + v + ': ' + (L.name || s.lic), `${L.name || s.lic}\nמייל: ${s.lic}${L.phone ? '\nטלפון: ' + L.phone : ''}\n${L.updReq.agreed ? 'אישר/ה את העדכון ואת התשלום' : 'מבקש/ת עדכון'} לגרסה ${v} (מאושר עד היום: ${L.appVer || '—'}, מותקן: ${line(b.version, 20) || '—'}).\nמחיר: ${price ? price + ' ₪' : 'חינם'}${pub.unpublished ? ' (הגרסה עוד לא פורסמה כעדכון)' : ''}.${pay ? '\nפרטי התשלום נשלחו אליו במייל (אסמכתא ' + ref + ').' : price ? '\n⚠️ פרטי החשבון עוד לא מולאו (מסך הניהול ← מחיר ותנאים ← 🏦), אז שולחים לו אותם בוואטסאפ.' : ''}${L.updReq.note ? '\nהערה: ' + L.updReq.note : ''}\n\nכשהכסף נכנס: מסך הניהול ← רישיונות סטודיו ← משימות לביצוע ← "✔ אישור עדכון".`);
    const body = { ok: true, upd: updFor(L, b.version), pay };
    if (payText) return [{ json: { code: 200, body, mail: { to: s.lic, fromName: 'אופטימוס · פריים מגנטים', replyTo: ADMIN_EMAIL, subject: 'אופטימוס · פרטי תשלום לעדכון ' + v + ' (' + price + ' ₪)', text: payText, soft: true }, mail2: admin } }];
    return out(body, 200, admin);
  }
  case 'lic-list':
  case 'lic-create':
  case 'lic-set':
  case 'lic-ai':
  case 'lic-gift':
  case 'lic-offer':
  case 'lic-release':
  case 'lic-rotate':
  case 'lic-mail':
  case 'lic-pay':
  case 'lic-settings':
  case 'upd-publish':
  case 'upd-unpublish':
  case 'upd-settings':
  case 'upd-grant':
  case 'lead-delete':
  case 'task-done':
  case 'pay-details':
  case 'lic-pulse':
  case 'trial-release':
  case 'lic-delete':
  case 'partner-list':
  case 'partner-payout':
  case 'partner-set':
  case 'partner-delete':
  case 'prospect-save':
  case 'prospect-delete':
  case 'ad-spend': {
    if (!admin()) { const sx = session(); return out({ ok: false, error: sx ? 'admin-only' : 'signed-out' }, sx ? 403 : 401, sx && sx.role !== 'admin' ? secEvent('admin-only', 'ניסיון לפעולת מנהל (' + line(b.action, 30) + ') מחשבון שאינו מנהל', sx.lic || sx.email || '') : null); }
    sd.licenses = sd.licenses || {};
    const newCode = licCode;
    const endSessions = (e) => { for (const [h, x] of Object.entries(sd.sessions)) if (x && x.lic === e) delete sd.sessions[h]; };
    const online = {}; for (const x of Object.values(sd.sessions)) if (x && x.lic && x.exp > now) online[x.lic] = 1;
    const view = (L) => ({ email: L.email, name: L.name || '', phone: L.phone || '', note: L.note || '', code: L.code, active: L.active !== false, createdAt: L.createdAt, bound: !!L.machine, bound2: !!L.machine2, boundAt2: L.boundAt2 || null, activeOn: L.activeMh ? (L.activeMh === L.machine2 ? 2 : 1) : 0, activeAt: L.activeAt || 0,
      boundAt: L.boundAt || null, platform: L.platform || '', desktop: !!L.desktop, lastSeen: L.lastSeen || null, lastIp: L.lastIp || '', ua: L.ua || '', version: L.version || '', session: !!online[L.email], history: (L.history || []).slice(0, 10),
      price: L.price || 0, paid: !!L.paid, payments: L.payments || [], ref: L.ref || '', src: L.src || '', agreement: L.agreement || null, appVer: L.appVer || '', updReq: L.updReq || null,
      plan: planOf(L), giftUntil: L.giftUntil || null, gifts: L.gifts || [], offers: offersFor(L), ai: { max: Number.isFinite(L.aiMax) ? L.aiMax : null, pack: L.aiPack || null, use: (sd.aiUse || {})['u:' + L.email] || null }, evDays: Array.from(new Set([].concat(L.evDays || [], (L.trial && L.trial.events) || []))).sort(), trial: L.trial || null, usage: L.usage ? { min: L.usage.min, prints: L.usage.prints, ai: L.usage.ai, lastAt: L.usage.lastAt, days: L.usage.days } : null, paidUntil: L.paidUntil || null, passUntil: L.passUntil || null, planReq: L.planReq || null, payDetails: L.payDetails || null });
    sd.licSettings = sd.licSettings || { price: 1500, currency: '₪' };
    const money = (v) => Math.max(0, Math.min(1000000, Math.round(Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')) * 100) / 100 || 0));
    const list = () => Object.values(sd.licenses).sort((a, z) => Date.parse(z.createdAt) - Date.parse(a.createdAt)).map(view);
    const mailCode = (L) => mailTo(L.email, 'אופטימוס · קוד ההפעלה האישי שלך', `שלום ${L.name || ''},\n\nקוד ההפעלה האישי שלך לאופטימוס:\n${L.code}\n\nהורדה והתקנה: ${STUDIO_DL}\nבהפעלה הראשונה מזינים את המייל הזה (${L.email}) ואת הקוד.\n\nהקוד אישי ומתאים למחשב אחד בלבד: אחרי ההפעלה הוא ננעל למחשב הזה. החלפת מחשב: פונים לחיים, 054-4979771.\nאין להעביר את הקוד לאחרים.\n\nפריים מגנטים`);
    sd.appUpd = sd.appUpd || { versions: [], price: 49 };
    const U = sd.appUpd;
    // the registrations: who registered (download page / program), verified or not; an unverified one shows its live code for WhatsApp
    const leads = () => Object.values(sd.trialLeads || {}).sort((a, z) => Date.parse(z.lastAt) - Date.parse(a.lastAt)).slice(0, 500)
      .map((T0) => ({ email: T0.email, name: T0.name, phone: T0.phone, firstAt: T0.firstAt, lastAt: T0.lastAt, where: T0.where, src: T0.src || '', ref: T0.ref || '', verified: !!T0.verified, verifiedAt: T0.verifiedAt || null, downloads: T0.downloads || 0, app: !!T0.app,
        code: T0.code && T0.code.exp > now ? T0.code.plain : '' }));
    // 📣 per source: registrations, verified, trials started in the program, paying customers and what they paid
    const sources = () => {
      const S = {}, at = (k) => (S[k] = S[k] || { src: k, regs: 0, verified: 0, trials: 0, paying: 0, revenue: 0, last: '' });
      for (const T0 of Object.values(sd.trialLeads || {})) { const x = at(T0.src || (T0.ref ? 'partner' : 'direct')); x.regs++; if (T0.verified) x.verified++; if (String(T0.firstAt || '') > x.last) x.last = T0.firstAt; }
      for (const L0 of Object.values(sd.licenses || {})) {
        const k = L0.src || (L0.ref ? 'partner' : (sd.trialLeads || {})[L0.email] ? 'direct' : ''); if (!k) continue;
        const x = at(k); if (L0.trial) x.trials++;
        const paid = (L0.payments || []).reduce((t, y) => t + (Number(y.amount) || 0), 0); if (paid) { x.paying++; x.revenue += paid; }
      }
      return Object.values(S).sort((a, z) => z.regs - a.regs);
    };
    const funnelSum = () => {
      const F = sd.funnel || {}, days = Object.keys(F).sort(), by = {}, daily = [];
      const add = (o, X) => { for (const k of Object.keys(X)) o[k] = (o[k] || 0) + X[k]; };
      for (const d of days) {
        const age = now + 3 * HOUR - Date.parse(d + 'T00:00:00Z'), dayTot = { day: d };
        for (const [src, X] of Object.entries(F[d])) {
          const o = by[src] = by[src] || { src, d30: {}, d7: {}, all: {} };
          add(o.all, X); if (age < 30 * DAY) add(o.d30, X); if (age < 7 * DAY) add(o.d7, X); add(dayTot, X);
        }
        if (age < 30 * DAY) daily.push(dayTot);
      }
      return { bySrc: Object.values(by), daily, since: days[0] || null };
    };
    const STUDIO_LOG = /ניסיון|נרשם|קוד אימות|סטודיו|שדרוג|אירוע|תשלום|עדכון/;
    const activity = () => (sd.log || []).filter((x) => STUDIO_LOG.test(x.what || '')).slice(0, 80).map((x) => ({ at: x.at, what: x.what, who: x.who }));
    // the owner's to-do list is worked out in the admin from the leads and licences; the server only keeps what was marked done
    sd.tasksDone = sd.tasksDone || {};
    if (b.action === 'task-done') {
      const k = line(b.key, 200); if (!k) return out({ ok: false, error: 'bad-input' }, 400);
      if (b.undo === '1' || b.undo === true) delete sd.tasksDone[k]; else sd.tasksDone[k] = new Date(now).toISOString();
      const ks = Object.keys(sd.tasksDone); if (ks.length > 3000) for (const x of ks.slice(0, ks.length - 3000)) delete sd.tasksDone[x];
      return out({ ok: true, tasksDone: sd.tasksDone });
    }
    if (b.action === 'lic-pulse') {
      const L = Object.values(sd.licenses), T = Object.values(sd.trialLeads || {}), on = (iso, ms) => iso && now - Date.parse(iso) < ms;
      const items = [].concat(
        L.filter((x) => x.updReq).map((x) => ({ kind: 'upd', at: x.updReq.at, name: x.name, email: x.email, phone: x.phone || '', text: (x.updReq.paid ? '💰 דיווח/ה ששילם/ה על העדכון לגרסה ' + x.updReq.ver + ' (' + (x.updReq.paid.method || '') + (x.updReq.paid.ref ? ', אסמכתא ' + x.updReq.paid.ref : '') + '): בודקים ומאשרים' : x.updReq.agreed ? 'אישר/ה עדכון ותשלום לגרסה ' + x.updReq.ver + ', מחכים לתשלום' : 'מבקש/ת עדכון לגרסה ' + x.updReq.ver) })),
        L.filter((x) => x.planReq).map((x) => ({ kind: 'plan', at: x.planReq.at, name: x.name, email: x.email, phone: x.phone || '', text: 'מבקש/ת ' + ({ pass: 'כרטיס אירוע', month: 'מנוי חודשי', year: 'מנוי שנתי', full: 'רישיון מלא' }[x.planReq.want] || x.planReq.want) })),
        Object.values(sd.trialBlocked || {}).map((x) => ({ kind: 'blocked', at: x.at, name: x.name, email: x.email, phone: x.phone || '', text: 'ניסה/תה ניסיון נוסף ונחסם/ה' })),
        T.filter((x) => on(x.firstAt, 7 * DAY)).map((x) => ({ kind: 'lead', at: x.firstAt, name: x.name, email: x.email, phone: x.phone || '', text: 'נרשם/ה' + (x.verified ? ' ואימת/ה' : '') })),
        L.filter((x) => x.trial && on(x.trial.start, 7 * DAY)).map((x) => ({ kind: 'trial', at: x.trial.start, name: x.name, email: x.email, phone: x.phone || '', text: 'התחיל/ה ניסיון חינם' })),
        (sd.sec || []).filter((x) => on(x.at, DAY) && x.kind !== 'admin-new').slice(0, 10).map((x) => ({ kind: 'sec', at: x.at, name: SEC_NAMES[x.kind] || x.kind, email: x.who || '', phone: '', text: x.text + ' · ' + x.ip }))
      ).sort((a, z) => Date.parse(z.at) - Date.parse(a.at)).slice(0, 40);
      const online = {}; for (const x of Object.values(sd.sessions)) if (x && x.lic && x.exp > now) online[x.lic] = 1;
      return out({ ok: true, at: new Date(now).toISOString(), items, counts: {
        online: L.filter((x) => online[x.email] && on(x.lastSeen, 15 * 60000)).length, leadsToday: T.filter((x) => on(x.firstAt, DAY)).length,
        trials: L.filter((x) => planOf(x).tier === 'trial').length, paying: L.filter((x) => ['pro', 'pass'].includes(planOf(x).tier)).length,
        plan: L.filter((x) => x.planReq).length, upd: L.filter((x) => x.updReq).length, blocked: Object.keys(sd.trialBlocked || {}).length,
        sec: (sd.sec || []).filter((x) => on(x.at, DAY) && x.kind !== 'admin-new').length } });
    }
    if (b.action === 'lic-list') return out({ ok: true, licenses: list(), settings: sd.licSettings, upd: U, installs: sd.installs || null, leads: leads(), sources: sources(), funnel: funnelSum(), adSpend: sd.adSpend || [], activity: activity(), tasksDone: sd.tasksDone, blocked: Object.values(sd.trialBlocked || {}),
      sec: (sd.sec || []).slice(0, 60), security: { twoFactor: set(ADMIN_TOTP), adminDevices: (sd.adminDevices || []).length } });
    // the owner's release: a blocked person may start a trial (once), or an existing trial starts over on any computer
    if (b.action === 'trial-release') {
      const e = email(b.email), L = sd.licenses[e], iso = new Date(now).toISOString();
      sd.trialAllow = sd.trialAllow || {}; sd.trialBlocked = sd.trialBlocked || {};
      if (L && L.trial) { L.machine = null; L.boundAt = null; if (b.fresh === '1' || b.fresh === true) L.trial = { start: iso, events: [] }; L.history = [{ at: iso, what: b.fresh === '1' || b.fresh === true ? 'ניסיון חדש שוחרר על ידי המנהל' : 'שוחרר למחשב אחר על ידי המנהל' }].concat(L.history || []).slice(0, 30); endSessions(e); }
      else sd.trialAllow[e] = iso;
      delete sd.trialBlocked[e];
      log('ניסיון שוחרר על ידי המנהל', e);
      return out({ ok: true, licenses: list(), leads: leads(), blocked: Object.values(sd.trialBlocked) });
    }
    if (b.action === 'pay-details') {
      const e = email(b.email), L = sd.licenses[e]; if (!L) return out({ ok: false, error: 'not-found' }, 404);
      const BI = (sd.licSettings || {}).bankInfo || {}; if (!BI.account) return out({ ok: false, error: 'no-bank' }, 400);
      const NAMES = { pass: 'כרטיס אירוע', month: 'מנוי חודשי', year: 'מנוי שנתי', full: 'רישיון מלא' }, want = NAMES[b.want] ? b.want : (L.planReq && L.planReq.want) || 'full';
      const ls = sd.licSettings || {}, amount = money(b.amount) || { pass: ls.passPrice || 79, month: ls.monthPrice || 89, year: ls.yearPrice || 790, full: ls.price || 1500 }[want];
      const ref = 'OPT-' + (L.code || '').replace(/\W/g, '').slice(-4) + '-' + new Date(now).toISOString().slice(5, 10).replace('-', '');
      L.payDetails = { want, amount, ref, at: new Date(now).toISOString() };
      L.history = [{ at: L.payDetails.at, what: 'נשלחו פרטי תשלום: ' + NAMES[want] + ' ' + amount + ' ₪' }].concat(L.history || []).slice(0, 30);
      log('נשלחו פרטי תשלום', e);
      const text = `שלום ${L.name || ''},\n\nתודה שבחרת באופטימוס! אלה פרטי התשלום עבור ${NAMES[want]}:\n\nסכום: ${amount} ₪\nאסמכתא לציון בהעברה: ${ref}\n\n🏦 העברה בנקאית:\nשם החשבון: ${BI.holder || ''}\nבנק: ${BI.bank || ''}\nסניף: ${BI.branch || ''}\nחשבון: ${BI.account}\n${BI.standing ? '\n🔁 הוראת קבע: ' + BI.standing + '\n' : ''}\nאחרי ההעברה שולחים צילום אסמכתא בוואטסאפ 054-4979771 או בתשובה למייל הזה. מיד כשהתשלום מתקבל אני פותח לך הכל בתוכנה, ונשלחת אליך קבלה במייל.\n\nחיים קריספין · פריים מגנטים · אופטימוס`;
      return out({ ok: true, license: view(L), licenses: list(), text }, 200, { to: e, fromName: 'אופטימוס · פריים מגנטים', replyTo: ADMIN_EMAIL, subject: 'אופטימוס · פרטי תשלום ל' + NAMES[want] + ' (' + amount + ' ₪)', text, keep: true });
    }
    if (b.action === 'lead-delete') { if (sd.trialLeads) delete sd.trialLeads[email(b.email)]; return out({ ok: true, leads: leads(), licenses: list() }); }
    // updates: publish a build as an update (notes, price, or free for everyone), take it back, the default price
    if (b.action === 'upd-settings') { U.price = money(b.price) || U.price; log('מחיר עדכון גרסה: ' + U.price, ADMIN_EMAIL); return out({ ok: true, upd: U, licenses: list() }); }
    if (b.action === 'upd-publish' || b.action === 'upd-unpublish') {
      const v = line(b.ver, 20); if (!vparse(v)) return out({ ok: false, error: 'bad-input' }, 400);
      U.versions = (U.versions || []).filter((x) => x.ver !== v);
      if (b.action === 'upd-publish') U.versions.push({ ver: v, notes: line(b.notes, 1500), price: money(b.price) || U.price, free: b.free === '1' || b.free === true, at: new Date(now).toISOString() });
      U.versions = U.versions.sort((a, z) => vcmp(z.ver, a.ver)).slice(0, 60);
      log((b.action === 'upd-publish' ? 'פורסם עדכון ' : 'בוטל פרסום עדכון ') + v, ADMIN_EMAIL);
      return out({ ok: true, upd: U, licenses: list() });
    }
    if (b.action === 'lic-settings') { sd.licSettings.price = money(b.price) || sd.licSettings.price; for (const k of ['passPrice', 'monthPrice', 'yearPrice']) if (money(b[k])) sd.licSettings[k] = money(b[k]); if (b.promo != null) sd.licSettings.promo = line(b.promo, 400);
      for (const k of ['holder', 'bank', 'branch', 'account', 'standing']) if (b['bank_' + k] != null) { sd.licSettings.bankInfo = sd.licSettings.bankInfo || {}; sd.licSettings.bankInfo[k] = line(b['bank_' + k], k === 'standing' ? 400 : 80); }
      for (const k of ['name', 'id', 'address', 'kind']) if (b['biz_' + k] != null) { sd.licSettings.biz = sd.licSettings.biz || {}; sd.licSettings.biz[k] = line(b['biz_' + k], 120); }
      if (b.aiPacks != null) { let P = []; try { P = JSON.parse(String(b.aiPacks)); } catch (x) { P = []; }
        P = (Array.isArray(P) ? P : []).slice(0, 6).map((x, i) => ({ id: /^[a-z0-9]{1,12}$/.test(String(x && x.id || '')) ? String(x.id) : 'p' + i, name: line(x && x.name, 30) || ('חבילה ' + (i + 1)), designs: Math.max(0, Math.min(100000, Math.round(Number(x && x.designs) || 0))), price: money(x && x.price) })).filter((x) => x.designs > 0);
        if (P.length) sd.licSettings.aiPacks = P; }
      delete sd.licSettings.payLinks; if (b.terms != null) sd.licSettings.terms = line(b.terms, 600); log('מחיר הסטודיו עודכן: ' + sd.licSettings.price, ADMIN_EMAIL); return out({ ok: true, settings: sd.licSettings, licenses: list() }); }
    if (b.action === 'lic-create') {
      const e = email(b.email), nm = line(b.name, 60);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || nm.length < 2) return out({ ok: false, error: 'bad-input' }, 400);
      if (sd.licenses[e]) return out({ ok: false, error: 'license-exists' }, 400);
      if (Object.keys(sd.licenses).length >= 2000) return out({ ok: false, error: 'too-many-clients' }, 400);
      const L = sd.licenses[e] = { email: e, name: nm, phone: phone(b.phone), note: line(b.note, 200), code: newCode(), createdAt: new Date(now).toISOString(), active: true, machine: null, history: [],
        price: money(b.price) || sd.licSettings.price, paid: false, payments: [], ...(/^[0-9A-F]{6}$/.test(String(b.ref || '').toUpperCase()) ? { ref: String(b.ref).toUpperCase() } : {}) };
      if (b.paidNow === '1' || b.paidNow === true) { L.payments.push({ at: new Date(now).toISOString(), date: line(b.payDate, 10) || new Date(now).toISOString().slice(0, 10), amount: money(b.amount) || L.price, method: line(b.method, 30), ref: line(b.ref, 60), note: '' }); L.paid = true; }
      log('רישיון סטודיו נוצר', e);
      return out({ ok: true, license: view(L), licenses: list() }, 200, b.send === '1' || b.send === true ? mailCode(L) : null);
    }
    // 🎁 a gift: N days of the full program, free, to chosen customers or to all (a lifetime licence needs none)
    if (b.action === 'lic-gift') {
      const days = Math.round(Number(b.days) || 0); if (!(days >= 1 && days <= 365)) return out({ ok: false, error: 'bad-input' }, 400);
      let to = []; if (b.to === 'all') to = Object.keys(sd.licenses); else { try { to = JSON.parse(String(b.to || '[]')); } catch (x) { to = []; } }
      const iso = new Date(now).toISOString(), note = line(b.note, 120); let n = 0;
      for (const e0 of (Array.isArray(to) ? to : []).slice(0, 2000)) {
        const L0 = sd.licenses[email(e0)]; if (!L0 || L0.active === false) continue;
        if (L0.paid && !L0.paidUntil) continue;   // a lifetime licence: nothing to add
        const from = Math.max(now, Date.parse(L0.giftUntil || '') || 0, L0.paid && L0.paidUntil ? Date.parse(L0.paidUntil) || 0 : 0);
        L0.giftUntil = new Date(from + days * DAY).toISOString();
        L0.gifts = (L0.gifts || []).concat({ at: iso, days, note }).slice(-20);
        L0.history = [{ at: iso, what: '🎁 מתנה: ' + days + ' ימים חינם' + (note ? ' (' + note + ')' : '') + ', עד ' + L0.giftUntil.slice(0, 10) }].concat(L0.history || []).slice(0, 30);
        n++;
      }
      log('🎁 מתנה של ' + days + ' ימים ל־' + n + ' לקוחות', ADMIN_EMAIL);
      return out({ ok: true, given: n, licenses: list(), settings: sd.licSettings });
    }
    // 🎁 offers: add (1+1 / percent, a plan, for all or chosen, until a date), stop or delete one
    if (b.action === 'lic-offer') {
      const O = sd.licSettings.offers = (sd.licSettings.offers || []).filter((o) => !o.until || Date.parse(o.until) > now - 60 * DAY).slice(-40);
      if (b.op === 'delete') sd.licSettings.offers = O.filter((o) => o.id !== String(b.id || ''));
      else if (b.op === 'stop') { const o = O.find((x) => x.id === String(b.id || '')); if (o) o.active = false; }
      else {
        const kind = ['1+1', 'percent'].includes(String(b.kind)) ? String(b.kind) : '';
        const plan = ['month', 'year', 'pass', 'full', 'any'].includes(String(b.plan)) ? String(b.plan) : '';
        const pct = Math.round(Number(b.pct) || 0), until = /^\d{4}-\d{2}-\d{2}$/.test(String(b.until || '')) ? String(b.until) + 'T23:59:59+02:00' : null;
        if (!kind || !plan || (kind === 'percent' && !(pct >= 1 && pct <= 90)) || (kind === '1+1' && !['month', 'year', 'pass'].includes(plan))) return out({ ok: false, error: 'bad-input' }, 400);
        let to = 'all'; if (b.to !== 'all') { try { to = JSON.parse(String(b.to || '[]')).map(email).filter((x) => sd.licenses[x]).slice(0, 2000); } catch (x) { to = []; } if (!to.length) return out({ ok: false, error: 'bad-input' }, 400); }
        O.push({ id: rnd(6), kind, plan, pct: kind === 'percent' ? pct : 0, to, until, title: line(b.title, 80), at: new Date(now).toISOString(), active: true });
        log('🎁 מבצע חדש: ' + kind + ' ' + plan + (to === 'all' ? ' לכולם' : ' ל־' + to.length), ADMIN_EMAIL);
      }
      return out({ ok: true, settings: sd.licSettings, licenses: list() });
    }
    // 📣 v260: what the owner paid for advertising, per source and day (to see the cost of a registration and of a customer)
    if (b.action === 'ad-spend') {
      sd.adSpend = (sd.adSpend || []).slice(-500);
      if (b.op === 'delete') sd.adSpend = sd.adSpend.filter((x) => x.id !== String(b.id || ''));
      else {
        const sc = String(b.src || '').toLowerCase().trim(), amt = money(b.amount), dt = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? String(b.date) : new Date(now + 3 * HOUR).toISOString().slice(0, 10);
        if (!/^[a-z0-9][a-z0-9_-]{0,23}$/.test(sc) || !amt) return out({ ok: false, error: 'bad-input' }, 400);
        sd.adSpend.push({ id: rnd(4), src: sc, amount: amt, date: dt, note: line(b.note, 120), at: new Date(now).toISOString() });
        log('הוצאת פרסום נרשמה: ' + sc + ' ' + amt, ADMIN_EMAIL);
      }
      return out({ ok: true, adSpend: sd.adSpend, funnel: funnelSum(), sources: sources() });
    }
    // 🤝 partners: who joined, the customers each one brought, what they paid, what the partner earned and what was paid out
    if (/^(partner|prospect)-/.test(b.action)) {
      sd.partners = sd.partners || {}; sd.prospects = sd.prospects || {};
      const iso = new Date(now).toISOString();
      if (b.action === 'partner-payout') { const P = sd.partners[email(b.email)], amt = money(b.amount); if (!P || !amt) return out({ ok: false, error: 'bad-input' }, 400);
        P.payouts = (P.payouts || []).concat({ at: iso, amount: amt, note: line(b.note, 120) }).slice(-100); log('עמלה שולמה לשותף ' + P.code + ': ' + amt, P.email); }
      else if (b.action === 'partner-set') { const P = sd.partners[email(b.email)]; if (!P) return out({ ok: false, error: 'not-found' }, 404);
        if (b.active != null) P.active = b.active === '1' || b.active === true; if (b.note != null) P.note = line(b.note, 300); }
      else if (b.action === 'partner-delete') { const P = sd.partners[email(b.email)]; if (P) { log('שותף נמחק ' + P.code, P.email); delete sd.partners[P.email]; } }
      else if (b.action === 'prospect-save') {
        const nm = line(b.name, 80), ph = phone(b.phone); if (nm.length < 2 && !ph) return out({ ok: false, error: 'bad-input' }, 400);
        const id = /^[a-f0-9]{8}$/.test(String(b.id || '')) && sd.prospects[b.id] ? String(b.id) : rnd(4);
        if (!sd.prospects[id] && Object.keys(sd.prospects).length >= 3000) return out({ ok: false, error: 'too-many' }, 400);
        const ST = ['new', 'asked', 'yes', 'no', 'partner', 'customer'];
        const X = sd.prospects[id] = Object.assign(sd.prospects[id] || { id, at: iso }, { name: nm, phone: ph, kind: line(b.kind, 40), city: line(b.city, 40), src: line(b.src, 120), note: line(b.note, 300),
          status: ST.indexOf(String(b.status)) >= 0 ? String(b.status) : (sd.prospects[id] && sd.prospects[id].status) || 'new', upd: iso });
        if (b.status === 'asked' && !X.askedAt) X.askedAt = iso;
        if (b.status === 'no') X.noAt = iso;   // said no: never asked again
      }
      else if (b.action === 'prospect-delete') delete sd.prospects[String(b.id || '')];
      const L = Object.values(sd.licenses || {});
      const partners = Object.values(sd.partners).sort((a, z) => Date.parse(z.joinedAt) - Date.parse(a.joinedAt)).map((P) => {
        const mine = L.filter((x) => x.ref === P.code), regs = Object.values(sd.trialLeads || {}).filter((x) => x.ref === P.code).length;
        const sales = mine.reduce((t, x) => t + (x.payments || []).reduce((u, y) => u + (Number(y.amount) || 0), 0), 0);
        const earned = Math.round(sales * PARTNER_PCT * 100) / 100, paidOut = (P.payouts || []).reduce((t, y) => t + (Number(y.amount) || 0), 0);
        return { email: P.email, name: P.name, phone: P.phone, area: P.area || '', how: P.how || '', code: P.code, joinedAt: P.joinedAt, active: P.active !== false, note: P.note || '',
          regs, customers: mine.length, paying: mine.filter((x) => (x.payments || []).length).length, sales, earned, paidOut, owed: Math.round((earned - paidOut) * 100) / 100, payouts: (P.payouts || []).slice(-10),
          list: mine.slice(0, 50).map((x) => ({ name: x.name || '', email: x.email, paid: (x.payments || []).reduce((u, y) => u + (Number(y.amount) || 0), 0) })) };
      });
      const prospects = Object.values(sd.prospects).sort((a, z) => Date.parse(z.upd || z.at) - Date.parse(a.upd || a.at)).slice(0, 1000);
      return out({ ok: true, pct: PARTNER_PCT, partners, prospects });
    }
    const e = email(b.email), L = sd.licenses[e];
    if (!L) return out({ ok: false, error: 'not-found' }, 404);
    const iso = new Date(now).toISOString(); L.history = (L.history || []).slice(0, 29);
    let receipt = null, receiptCopy = null;
    // a receipt for the payment just added to L.payments: the original to the licence holder, a copy to the owner
    const makeReceipt = (L, amt, what, method, ref, tail) => {
      sd.receiptNo = (sd.receiptNo || 1000) + 1;
      const rno = sd.receiptNo, BZ = (sd.licSettings || {}).biz || {};
      L.payments[L.payments.length - 1].receipt = rno;
      const rtext = (copy) => `${copy ? 'העתק' : 'מקור'}\nקבלה מס׳ ${rno}\n\n${BZ.name || 'פריים מגנטים · חיים קריספין'}${BZ.kind ? ' · ' + BZ.kind : ''}${BZ.id ? ' ' + BZ.id : ''}${BZ.address ? '\n' + BZ.address : ''}\n\nתאריך: ${new Date(now).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}\nהתקבל מ: ${L.name || ''} (${L.email})\nעבור: אופטימוס · ${what}\nסכום: ${amt} ₪\nאמצעי תשלום: ${line(method, 30) || 'העברה בנקאית'}${ref ? '\nאסמכתא: ' + line(ref, 60) : ''}\n\nתודה! ${tail}\nחיים קריספין · 054-4979771`;
      receipt = { to: L.email, fromName: 'אופטימוס · פריים מגנטים', replyTo: ADMIN_EMAIL, subject: 'אופטימוס · קבלה מס׳ ' + rno + ' (' + amt + ' ₪)', text: rtext(false), soft: true };
      receiptCopy = { to: ADMIN_EMAIL, fromName: 'אופטימוס', subject: 'העתק · קבלה מס׳ ' + rno + ' · ' + (L.name || L.email) + ' · ' + amt + ' ₪', text: rtext(true), soft: true };
    };
    if (b.action === 'lic-set') { L.active = b.active === '1' || b.active === true; if (!L.active) endSessions(e); L.history.unshift({ at: iso, what: L.active ? 'הופעל מחדש על ידי המנהל' : 'בוטל על ידי המנהל' }); log(L.active ? 'רישיון סטודיו הופעל' : 'רישיון סטודיו בוטל', e); }
    // AI designs in the cloud a month for this licence (cloudflare/src/ai-quota.mjs counts them); empty = the plan's own number
    else if (b.action === 'lic-ai') {
      const v = String(b.aiMax == null ? '' : b.aiMax).trim(), pk = aiPacks().find((x) => x.id === String(b.pack || ''));
      if (pk) { L.aiPack = pk.id; L.aiMax = pk.designs; L.history.unshift({ at: iso, what: 'חבילת AI: ' + pk.name + ' (' + pk.designs + ' עיצובים בחודש)' }); }
      else if ((delete L.aiPack, v === '')) { delete L.aiMax; L.history.unshift({ at: iso, what: 'עיצובי AI: לפי התוכנית' }); }
      else { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 100000) return out({ ok: false, error: 'bad-input' }, 400); L.aiMax = n; L.history.unshift({ at: iso, what: 'עיצובי AI בחודש: ' + n }); }
      log('מכסת AI עודכנה', e);
    }
    else if (b.action === 'lic-release') { L.machine = null; L.boundAt = null; L.machine2 = null; L.boundAt2 = null; L.activeMh = null; L.moves = []; endSessions(e); L.history.unshift({ at: iso, what: 'המחשב שוחרר על ידי המנהל' }); log('רישיון סטודיו שוחרר ממחשב', e); }
    else if (b.action === 'lic-rotate') { L.code = newCode(); L.machine = null; L.boundAt = null; L.machine2 = null; L.boundAt2 = null; L.activeMh = null; endSessions(e); L.history.unshift({ at: iso, what: 'קוד חדש הונפק' }); log('קוד סטודיו חדש הונפק', e); }
    else if (b.action === 'lic-pay') {
      // the owner records a payment (or takes one back); the licence opens once it is marked paid
      // the plan paid for: the full licence (default), a month or a year (paid until a date), or an event pass (open for PASS_HOURS)
      if (b.undo === '1' || b.undo === true) { L.payments = (L.payments || []).filter((p) => p.at !== String(b.at || '')); L.paid = L.payments.some((p) => p.kind !== 'pass' && p.kind !== 'update'); if (!licOpens(L)) endSessions(e); L.history.unshift({ at: iso, what: 'תשלום נמחק' }); }
      else {
        const amt = money(b.amount); if (!amt) return out({ ok: false, error: 'bad-amount' }, 400);
        const plan = ['pass', 'month', 'year'].indexOf(String(b.plan)) >= 0 ? String(b.plan) : 'full';
        L.payments = (L.payments || []).concat({ at: iso, date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? String(b.date) : iso.slice(0, 10), amount: amt, method: line(b.method, 30), ref: line(b.ref, 60), note: line(b.note, 200), ...(plan === 'full' ? {} : { kind: plan }) }).slice(-50);
        if (b.price) L.price = money(b.price) || L.price;
        const from = (v) => Math.max(now, Date.parse(v || '') || 0);
        // 🎁 a 1+1 offer this customer has for this plan: the same period again, free (once)
        const one = offersFor(L).find((o) => o.kind === '1+1' && o.plan === plan), k2 = one ? 2 : 1;
        if (one) { L.offersUsed = Object.assign({}, L.offersUsed, { [one.id]: new Date(now).toISOString() }); }
        if (plan === 'pass') L.passUntil = new Date(from(L.passUntil) + k2 * PASS_HOURS * HOUR).toISOString();
        else if (plan === 'month' || plan === 'year') { L.paid = true; L.paidUntil = new Date(from(L.paidUntil) + k2 * (plan === 'month' ? 30 : 365) * DAY).toISOString(); }
        else { L.paid = true; delete L.paidUntil; }
        if (one) L.history.unshift({ at: iso, what: '🎁 מבצע 1+1: עוד ' + ({ pass: 'כרטיס', month: 'חודש', year: 'שנה' })[plan] + ' חינם' });
        if (L.planReq) delete L.planReq;
        const PN = { pass: 'כרטיס אירוע (48 שעות)', month: 'מנוי חודשי', year: 'מנוי שנתי', full: 'רישיון מלא' };
        makeReceipt(L, amt, PN[plan] || plan, b.method, b.ref, 'הכל כבר פתוח אצלך בתוכנה (בחיבור הבא לאינטרנט).');
        L.history.unshift({ at: iso, what: 'נרשם תשלום ' + amt + ({ pass: ' (כרטיס אירוע)', month: ' (חודש)', year: ' (שנה)', full: '' })[plan] });
      }
      log('תשלום סטודיו עודכן', e);
    }
    else if (b.action === 'upd-grant') {
      // the owner approves an update for this licence (after the payment, recorded with it); undo puts the previous version back
      if (b.undo === '1' || b.undo === true) { L.appVer = line(b.ver, 20) && vparse(b.ver) ? String(b.ver) : L.appVer; L.history.unshift({ at: iso, what: 'אישור העדכון בוטל, חזרה לגרסה ' + L.appVer }); }
      else {
        const v = line(b.ver, 20); if (!vparse(v)) return out({ ok: false, error: 'bad-input' }, 400);
        const amt = money(b.amount);
        if (amt) L.payments = (L.payments || []).concat({ at: iso, date: iso.slice(0, 10), amount: amt, method: line(b.method, 30), ref: line(b.ref, 60), note: 'עדכון לגרסה ' + v, kind: 'update' }).slice(-50);
        if (amt) makeReceipt(L, amt, 'עדכון לגרסה ' + v, b.method, b.ref || (L.updReq && L.updReq.paid && L.updReq.paid.ref), 'העדכון לגרסה ' + v + ' נפתח אצלך בתוכנה: "⬆️ עדכון גרסה" ← הורדה והתקנה.');
        if (!L.appVer || vcmp(v, L.appVer) > 0) L.appVer = v;
        if (L.updReq && vcmp(L.updReq.ver, L.appVer) <= 0) delete L.updReq;
        L.history.unshift({ at: iso, what: 'עדכון לגרסה ' + v + ' אושר' + (amt ? ' (שולם ' + amt + ')' : ' (בלי תשלום)') });
      }
      log('עדכון סטודיו אושר ' + (L.appVer || ''), e);
    }
    else if (b.action === 'lic-delete') { endSessions(e); delete sd.licenses[e]; log('רישיון סטודיו נמחק', e); return out({ ok: true, licenses: list() }); }
    if (receipt) return [{ json: { code: 200, body: { ok: true, license: view(L), licenses: list(), receipt: L.payments[L.payments.length - 1].receipt }, mail: receipt, mail2: receiptCopy } }];
    return out({ ok: true, license: view(L), licenses: list() }, 200, b.action === 'lic-mail' || (b.action === 'lic-rotate' && (b.send === '1' || b.send === true)) ? mailCode(L) : null);
  }

  // ---- פריים מגנטים: a customer comes in without a password. With an email: a 6-digit code is emailed, and the right code opens a
  // customer session on that device (the mailbox is the proof). With a phone only, or when no code can be sent: the customer
  // enters the public screens as a visitor, and the visit is recorded. Either way the owner sees who came (frameVisitors).
  case 'frame-visit':
  case 'frame-code': {
    const nm = line(b.name, 60), raw = String(b.contact || b.email || '').trim();
    const isMail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email(raw)), e = isMail ? email(raw) : '', ph = isMail ? phone(b.phone) : phone(raw);
    if (nm.length < 2 || (!isMail && !/^0\d{8,11}$/.test(ph))) return out({ ok: false, error: 'bad-contact' }, 400);
    if (e === ADMIN_EMAIL) return out({ ok: false, error: 'admin-use-password' }, 400);
    if (!hit('fv-ip', IPK, 20, HOUR) || !hit('fv-all', 'all', 2000, DAY)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.frameVisitors = sd.frameVisitors || {};
    const key = e || 'tel:' + ph, v = sd.frameVisitors[key] || (sd.frameVisitors[key] = { email: e, phone: ph, firstAt: new Date(now).toISOString(), visits: 0, verified: false });
    v.name = nm; if (ph) v.phone = ph; v.lastAt = new Date(now).toISOString(); v.visits = (v.visits || 0) + 1; v.ua = line(UA, 120);
    const ks = Object.keys(sd.frameVisitors);
    if (ks.length > 5000) { ks.sort((a, z) => Date.parse(sd.frameVisitors[a].lastAt) - Date.parse(sd.frameVisitors[z].lastAt)); delete sd.frameVisitors[ks[0]]; }
    if (b.action === 'frame-visit' || !e) { log('לקוח נכנס למסך הלקוח', key); return out({ ok: true, step: 'in', verified: !!v.verified }); }
    if (!hit('fc-mail', e, 4, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const code = String(parseInt(rnd(4), 16) % 1000000).padStart(6, '0');
    sd.frameCodes = sd.frameCodes || {};
    sd.frameCodes[e] = { h: sha256hex('fc:' + e + ':' + code), exp: now + 10 * 60000, tries: 0, name: nm, phone: ph };
    for (const [k, c] of Object.entries(sd.frameCodes)) if (c.exp < now) delete sd.frameCodes[k];
    log('קוד כניסה נשלח למייל', e);
    // not soft: when the email can't go out the page hears it (mail-failed) and lets the customer in as a visitor instead
    return out({ ok: true, step: 'code', via: 'email' }, 200, { to: e, subject: 'פריים מגנטים · קוד הכניסה שלך: ' + code,
      text: `שלום ${nm},\n\nקוד הכניסה שלך: ${code}\n\nהקוד תקף ל־10 דקות. אם לא ביקשת אותו, אפשר להתעלם מההודעה.\n\nפריים מגנטים\n054-4979771` });
  }
  case 'frame-code-verify': {
    const e = email(b.email || b.contact), code = String(b.code || '').replace(/\D/g, ''), dev = String(b.device || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || code.length !== 6 || !/^[a-f0-9]{32}$/.test(dev)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('fcv-ip', IPK, 30, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    sd.frameCodes = sd.frameCodes || {};
    const fc = sd.frameCodes[e];
    if (!fc || fc.exp < now || fc.tries >= 5) { if (fc) delete sd.frameCodes[e]; return out({ ok: false, error: 'code-expired' }, 401); }
    if (sha256hex('fc:' + e + ':' + code) !== fc.h) { fc.tries++; return out({ ok: false, error: 'bad-code', left: Math.max(0, 5 - fc.tries) }, 401); }
    delete sd.frameCodes[e];
    let c = sd.clients[e];
    if (!c) {
      if (Object.keys(sd.clients).length >= MAX_CLIENTS) return out({ ok: false, error: 'too-many-clients' }, 400);
      c = sd.clients[e] = { email: e, name: fc.name, phone: fc.phone || '', note: 'לקוח פריים מגנטים (כניסה בקוד)', sites: ['frame'], plan: 'frame', createdAt: new Date(now).toISOString(),
        expiresAt: null, active: true, ipLock: false, maxDevices: DEFAULT_MAX_DEVICES, selfSignup: true };
      log('לקוח חדש נכנס בקוד למייל', e);
    } else if (Array.isArray(c.sites) && !c.sites.includes('*') && !c.sites.includes('frame')) c.sites.push('frame');
    if (!active(c)) return out({ ok: false, error: 'inactive' }, 403);
    // the code proved the mailbox: this device is approved like one reached with an emailed password
    const dh = sha256hex('dev:' + dev);
    const r = checkDevice(c, dh, true);
    if (r.status !== 'ok') approveByMail(c, r.d);
    let exp = now + CLIENT_SESSION_DAYS * DAY;
    if (c.expiresAt) exp = Math.min(exp, Date.parse(c.expiresAt));
    const token = newSession(e, 'client', exp, { dev: dh });
    c.lastLogin = new Date(now).toISOString();
    if (sd.frameVisitors && sd.frameVisitors[e]) sd.frameVisitors[e].verified = true;
    log('כניסת לקוח בקוד למייל', e);
    return out({ ok: true, token, role: 'client', name: line(c.name, 60), exp: new Date(exp).toISOString() });
  }

  case 'signup': {
    const e = email(b.email), nm = line(b.name, 60), frame = b.site === 'frame';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || nm.length < 2) return out({ ok: false, error: 'bad-input' }, 400);
    if (sd.signupClosed && !frame) return out({ ok: false, error: 'signup-closed' }, 403);
    if (e === ADMIN_EMAIL) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('su-ip', IPK, 3, HOUR) || !hit('su-all', 'all', 60, DAY) || !hit('su-mail', e, 3, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const reply = { ok: true, sent: true };
    const temp = rndPassword();
    if (sd.clients[e]) {
      const a = sd.clients[e], keep = a.pwAt;
      giveTemp(a, temp, TEMP_CLIENT_DAYS * DAY, 'reset', false); a.pwAt = keep;
      if (frame && Array.isArray(a.sites) && !a.sites.includes('*') && !a.sites.includes('frame')) a.sites.push('frame');
      log('הרשמה של כתובת שכבר רשומה: סיסמה ראשונית נשלחה', e);
    } else {
      if (Object.keys(sd.clients).length >= MAX_CLIENTS) return out({ ok: false, error: 'too-many-clients' }, 400);
      sd.clients[e] = frame
        ? { email: e, name: nm, phone: phone(b.phone), note: 'לקוח פריים מגנטים', sites: ['frame'], plan: 'frame', createdAt: new Date(now).toISOString(),
            expiresAt: null, active: true, ipLock: false, maxDevices: DEFAULT_MAX_DEVICES, selfSignup: true }
        : { email: e, name: nm, phone: phone(b.phone), note: 'נרשם בעצמו', sites: ['*'], plan: 'free', createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + SIGNUP_DAYS * DAY).toISOString(), active: true, ipLock: false, maxDevices: DEFAULT_MAX_DEVICES, selfSignup: true };
      giveTemp(sd.clients[e], temp, TEMP_CLIENT_DAYS * DAY, 'admin', true);
      log('לקוח חדש נרשם בעצמו', e);
    }
    if (frame) return out(reply, 200, mailTo(e, 'פריים מגנטים · הסיסמה הראשונית שלך',
      `שלום ${nm},\n\nנפתח לך חשבון בעורך המסגרות של פריים מגנטים. העיצובים שלך נשמרים בו ולא נמחקים.\nכניסה: ${FRAME_URL}\nמייל: ${e}\nסיסמה ראשונית: ${temp}\n\nבכניסה הראשונה בוחרים סיסמה משלך. הסיסמה הראשונית תקפה ל־${TEMP_CLIENT_DAYS} ימים.\n\n${FRAME_SIGN}\n`));
    return out(reply, 200, mailTo(e, 'SPIDER · ברוכים הבאים, הסיסמה הראשונית שלך',
      `שלום ${nm},\n\nתודה שנרשמת ל־SPIDER.\nכניסה: ${LOGIN_URL}\nמייל: ${e}\nסיסמה ראשונית: ${temp}\n\nבכניסה הראשונה תבחר סיסמה משלך. הסיסמה הראשונית תקפה ל־${TEMP_CLIENT_DAYS} ימים.\n\nSPIDER · חיים קריספין · 054-4979771\n`));
  }

  case 'health':
    // what the install checks: which kind of cryptography this n8n has, and which address it sees for the caller
    return out({ ok: true, crypto: PW_FAST ? 'node' : 'js', ip: IP });

  case 'login': {
    const e = email(b.email), pw = String(b.password == null ? '' : b.password).slice(0, 200);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || !pw) return out({ ok: false, error: 'bad-input' }, 400);
    const dev = String(b.device || '');
    const adm = e === ADMIN_EMAIL;
    sd.adminDevices = sd.adminDevices || [];
    // the owner's own devices (any that signed in as admin before) are never slowed or locked out
    const trustedDev = adm && /^[a-f0-9]{32}$/.test(dev) && sd.adminDevices.includes(sha256hex('dev:' + dev));
    if (!trustedDev && !hit('login-ip', IPK, 20, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const lk = e + '|' + IPK;                       // one address cannot lock the real owner out from another
    if (!trustedDev && (sd.lock[lk] > now || sd.lock[e] > now)) return out({ ok: false, error: 'too-many' }, 429);
    const c = sd.clients[e];
    const acc = adm ? sd.admin : c;
    // The admin's own devices (ones that already signed in as admin) are never held back. Guessing from any other device gets
    // 10 tries an hour in total, however many addresses it comes from, so a short, memorable password is not easy to brute-force.
    const trusted = trustedDev;
    // while unknown devices are held back, the emailed initial password still opens (the mailbox is the proof), never a guess
    const guessLock = adm && !trusted && sd.lock['admin-guess'] > now;
    // two checks every time (the chosen password and an emailed initial one), real or dummy, so the time reveals nothing
    const okMain = acc && acc.pw ? pwCheck(pw, acc.pw) : pwDummy(pw);
    const okTemp = tempOk(acc) ? pwCheck(pw, acc.tmp.h) : pwDummy(pw);
    if (guessLock && !okTemp) return out({ ok: false, error: 'too-many' }, 429);
    const good = guessLock ? okTemp : okMain || okTemp, viaTemp = guessLock || (!okMain && okTemp);
    const fail = (why) => {
      const f1 = (sd.fails[lk] = (sd.fails[lk] || []).filter((t) => now - t < HOUR).concat(now));
      const f2 = (sd.fails[e] = (sd.fails[e] || []).filter((t) => now - t < HOUR).concat(now));
      let mail = null, code = 401, error = 'bad-login';
      if (trusted) { log('כניסת מנהל: סיסמה שגויה ממכשיר מוכר', e); return out({ ok: false, error: 'bad-login' }, 401); }   // never a lock on the owner's own devices
      if (f1.length >= 8) { sd.lock[lk] = now + HOUR; error = 'too-many'; code = 429; if (adm || c) mail = alert('נחסמה כניסה אחרי ניסיונות כושלים', `8 סיסמאות שגויות עבור ${e} מהכתובת הזו. הכניסה משם נחסמה לשעה.`); }
      else if (f2.length >= 60) { sd.lock[e] = now + 10 * 60000; error = 'too-many'; code = 429; }   // many addresses at once: a short pause for everyone
      if (adm && !trusted) {
        const sm = secEvent('admin-fail', 'סיסמה שגויה לכניסת מנהל ממכשיר לא מוכר. מכשירים שכבר נכנסת מהם לא נחסמים.', e);
        if (sm && !mail) mail = sm;
        const f3 = (sd.fails['admin-guess'] = (sd.fails['admin-guess'] || []).filter((t) => now - t < HOUR).concat(now));
        if (f3.length >= 10) { sd.lock['admin-guess'] = now + HOUR; error = 'too-many'; code = 429; mail = alert('ניחושי סיסמה למנהל', '10 סיסמאות שגויות בשעה האחרונה ממכשירים לא מוכרים. כניסה ממכשירים לא מוכרים נחסמה לשעה. המכשירים שנכנסת מהם בעבר ממשיכים לעבוד.'); }
      }
      log('כניסה נכשלה' + (why ? ' · ' + why : ''), e);
      return out({ ok: false, error, left: Math.max(0, 8 - f1.length) }, code, mail);
    };
    if (!good) return fail('');

    if (adm) {
      if (set(ADMIN_TOTP)) {
        const t = String(b.totp || '').replace(/\D/g, '');
        if (t.length !== 6) return out({ ok: false, error: 'totp-needed' }, 401);   // the password was right; the session waits for the app code
        const step = totpStep(ADMIN_TOTP, t, now);
        if (!step || step <= (sd.totpLast || 0)) return fail('קוד אפליקציה');
        sd.totpLast = step;
      }
      sd.fails[lk] = [];
      const newAdminDev = /^[a-f0-9]{32}$/.test(dev) && !trusted;
      if (newAdminDev) { sd.adminDevices.unshift(sha256hex('dev:' + dev)); sd.adminDevices.length = Math.min(sd.adminDevices.length, 30); }
      if (newAdminDev) secEvent('admin-new', 'כניסת מנהל ממכשיר חדש. המכשיר נוסף למכשירים המוכרים שלך.', e);
      if (!viaTemp) sd.admin.tmp = null;
      sd.admin.lastLogin = new Date(now).toISOString();
      const token = newSession(e, 'admin', now + ADMIN_SESSION_DAYS * DAY, viaTemp ? { mc: true } : {});
      log('כניסת מנהל' + (viaTemp ? ' עם סיסמה ראשונית' : ''), e);
      return out({ ok: true, token, role: 'admin', name: 'מנהל', mustChange: viaTemp }, 200, alert('כניסת מנהל', 'נכנסת למערכת SPIDER כמנהל. אם זה לא אתה, בקש סיסמה ראשונית חדשה בעמוד הכניסה ובחר סיסמה חדשה, או החלף את ADMIN_PASSWORD בסוד SPIDER והרץ את ההתקנה.'));
    }

    // a client: right password, now the subscription and the device
    if (!active(c)) { log('כניסה, מנוי לא פעיל', e); return out({ ok: false, error: 'inactive' }, 403); }
    if (!/^[a-f0-9]{32}$/.test(dev)) return out({ ok: false, error: 'bad-device' }, 400);
    const dh = sha256hex('dev:' + dev);
    let r = checkDevice(c, dh, true);
    let mail = r.news ? deviceMail(c, r.news) : null;
    let verified = null;
    if (r.status !== 'ok' && viaTemp) {
      // a new device (or address) reached with the emailed temporary password: the owner proved their mailbox, nobody else needs to approve
      verified = { evicted: approveByMail(c, r.d) };
      r = { status: 'ok', news: '', d: r.d };
      mail = alert('מכשיר חדש אושר על ידי הלקוח', `${c.name || c.email} (${c.email}) אישר מכשיר חדש בעצמו, עם סיסמה זמנית שנשלחה למייל שלו.\nמכשיר: ${UA || 'לא ידוע'}${verified.evicted ? '\n(המכשיר שלא היה בשימוש הכי הרבה זמן הוסר, כי הגיעו למקסימום ' + (c.maxDevices || DEFAULT_MAX_DEVICES) + ' מכשירים)' : ''}`);
      log('מכשיר אושר במייל' + (verified.evicted ? ' (מכשיר ישן הוסר)' : ''), e);
    } else if (r.news) log(r.news === 'first-device' ? 'מכשיר ראשון' : r.news === 'new-device' ? 'מכשיר חדש, נשלח אימות למייל' : r.news === 'blocked-ip' ? 'כתובת חדשה, נשלח אימות למייל' : 'כתובת חדשה', e);
    if (r.status !== 'ok') {
      // the right password from somewhere new: a temporary password goes straight to the client's email (the admin is only updated in the system)
      // one that was sent in the last 10 minutes is still good: trying again must not replace the password the owner is about to type
      const already = tempOk(c) && c.tmp.at && now - c.tmp.at < 10 * 60000 && c.pwBy !== undefined;
      let sent = already;
      if (!already && hit('devmail', e, 3, HOUR)) {
        const temp = rndPassword();
        giveTemp(c, temp, DAY, 'verify', false);
        sent = true;
        mail = mailTo(e, 'SPIDER · אישור מכשיר חדש', `שלום ${c.name || ''},\n\nמישהו (כנראה אתה) נכנס ל־SPIDER ממכשיר חדש.\nכדי לאשר אותו, היכנס שוב מהמכשיר הזה והקלד כסיסמה את הסיסמה הזמנית: ${temp}\nאחרי הכניסה תבחר סיסמה חדשה משלך. הסיסמה הזמנית תקפה ליום אחד.\n\nאם זה לא אתה, אפשר להתעלם: בלי הסיסמה הזמנית אף אחד לא ייכנס, והסיסמה הקיימת שלך ממשיכה לעבוד.\n\nכניסה: ${LOGIN_URL}\n\nSPIDER · חיים קריספין · 054-4979771\n`);
      } else mail = null;
      return out({ ok: false, error: 'verify-device', sent }, 403, mail);
    }
    sd.fails[lk] = [];
    if (!viaTemp) c.tmp = null;
    let exp = now + CLIENT_SESSION_DAYS * DAY;
    if (c.expiresAt) exp = Math.min(exp, Date.parse(c.expiresAt));
    const token = newSession(e, 'client', exp, { dev: dh, ...(viaTemp ? { mc: true } : {}) });
    c.lastLogin = new Date(now).toISOString();
    log('כניסת לקוח' + (viaTemp ? ' עם סיסמה ראשונית' : ''), e);
    return out({ ok: true, token, role: 'client', name: line(c.name, 60), mustChange: viaTemp, exp: new Date(exp).toISOString() }, 200, mail);
  }

  // An initial password to the registered email (the admin's, or a client's). The answer is the same for any address.
  // It is a second way in, valid for a while; the current password keeps working, so a stranger asking cannot lock anyone out.
  case 'forgot': {
    const e = email(b.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!hit('fg-ip', IPK, 5, HOUR) || !hit('fg-all', 'all', 30, HOUR) || !hit('fg-mail', e, 3, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const ok = { ok: true, sent: true };
    const adm = e === ADMIN_EMAIL, a = acct(e);
    if (!a) { pwDummy('x'); log('בקשת סיסמה לכתובת לא מוכרת', e); return out(ok); }
    const temp = rndPassword();
    const keep = a.pwAt;
    giveTemp(a, temp, adm ? TEMP_ADMIN_MIN * 60000 : TEMP_CLIENT_DAYS * DAY, 'reset', false);
    a.pwAt = keep;   // the date of the chosen password does not change
    log('סיסמה ראשונית נשלחה למייל', e);
    // asked from the frame site: its own words and address (the owner's admin page, or the customers' designer)
    if (b.site === 'frame') return out(ok, 200, mailTo(e, 'פריים מגנטים · הסיסמה הראשונית שלך',
      `שלום${a.name ? ' ' + a.name : ''},\n\nהסיסמה הראשונית שלך: ${temp}\n\nהיא תקפה ${adm ? 'לשעה' : 'ל־' + TEMP_CLIENT_DAYS + ' ימים'}. נכנסים בעמוד ${adm ? FRAME_ADMIN_URL : FRAME_URL} עם המייל הזה, ובכניסה הראשונה בוחרים סיסמה משלך.\nאם לא ביקשת, אפשר להתעלם מהמייל: הסיסמה הקיימת שלך ממשיכה לעבוד.\n\n${FRAME_SIGN}\n`));
    return out(ok, 200, mailTo(e, 'SPIDER · הסיסמה הראשונית שלך',
      `שלום${a.name ? ' ' + a.name : ''},\n\nהסיסמה הראשונית שלך: ${temp}\n\nהיא תקפה ${adm ? 'לשעה' : 'ל־' + TEMP_CLIENT_DAYS + ' ימים'}. נכנסים בעמוד ${LOGIN_URL} עם המייל הזה, ובכניסה הראשונה בוחרים סיסמה משלך.\nאם לא ביקשת, אפשר להתעלם מהמייל: הסיסמה הקיימת שלך ממשיכה לעבוד.\n\nSPIDER · חיים קריספין · 054-4979771\n`));
  }

  // choose one's own password: after an initial one (no need for the old), or from the account with the current password
  case 'change-password': {
    const s = session();
    if (!s) return out({ ok: false, error: 'signed-out' }, 401);
    if (!hit('chg-ip', IPK, 10, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const np = String(b.password == null ? '' : b.password);
    if (np.length < MIN_PASSWORD || np.length > 100) return out({ ok: false, error: 'weak-password' }, 400);
    const a = acct(s.email);
    if (!a) return out({ ok: false, error: 'signed-out' }, 401);
    if (!s.mc) {
      if (!hit('chg-try', s.email, 10, HOUR)) return out({ ok: false, error: 'too-many' }, 429);
      if (!a.pw || !pwCheck(String(b.current || '').slice(0, 200), a.pw)) { log('החלפת סיסמה נכשלה', s.email); return out({ ok: false, error: 'bad-login' }, 403); }
    }
    a.pw = pwHash(np); a.tmp = null; a.pwBy = 'client'; a.pwAt = new Date(now).toISOString();
    const cur = tokenHash();
    closeSessions(s.email, cur);                      // every other open session ends; this one stays
    sd.sessions[cur].mc = false;
    log('הסיסמה הוחלפה', s.email);
    return out({ ok: true }, 200, s.role === 'admin' ? alert('סיסמת המנהל הוחלפה', 'סיסמת המנהל של SPIDER הוחלפה. אם זה לא אתה, בקש סיסמה ראשונית חדשה בעמוד הכניסה.') : null);
  }

  // ---------------------------------------------------------------- signed in
  case 'me': {
    const s = session();
    if (!s) return out({ ok: false, error: 'signed-out' }, 401);
    seen(s);
    // signed in with an initial password: nothing else opens until a password of their own is chosen
    if (s.mc) return out({ ok: true, mustChange: true, role: s.role, name: s.role === 'admin' ? 'מנהל' : (sd.clients[s.email] || {}).name || '', email: s.email });
    if (s.role === 'admin') return out({ ok: true, role: 'admin', name: 'מנהל', email: s.email, sites: 'all', biz: bizProof() });
    const c = sd.clients[s.email];
    if (!active(c)) { delete sd.sessions[tokenHash()]; return out({ ok: false, error: 'inactive' }, 403); }
    // the device may have been removed, and a client with IP lock must still be at an approved address
    const r = checkDevice(c, s.dev, 'ip');
    if (r.status !== 'ok') {
      // the session stays: it works again on an approved address, and a removed device lost its sessions already
      return out({ ok: false, error: r.d && r.d.approved ? 'ip-blocked' : 'device-revoked', renew: RENEW }, 403, r.news ? deviceMail(c, r.news) : null);
    }
    return out({ ok: true, role: 'client', name: c.name || '', email: s.email, sites: c.sites || [], expiresAt: c.expiresAt || null, plan: c.plan || '' }, 200, r.news ? deviceMail(c, r.news) : null);
  }

  case 'logout': {
    const h = tokenHash();
    if (h) delete sd.sessions[h];
    return out({ ok: true });
  }

  // ------------------------------------------------------------- admin only
  // who is on the site right now: the clients (members) split into online and offline, from the pings of their open pages
  case 'presence': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const last = {};
    for (const x of Object.values(sd.sessions)) if (x.role === 'client' && !x.mc && x.seen && now - x.seen < ONLINE_MIN * 60000) last[x.email] = Math.max(last[x.email] || 0, x.seen);
    const rows = Object.values(sd.clients).map((c) => ({ email: c.email, name: c.name || '', active: active(c), online: !!last[c.email] && active(c), last: c.lastSeen || null, plan: c.plan || '' }));
    const adminOn = Object.values(sd.sessions).some((x) => x.role === 'admin' && x.seen && now - x.seen < ONLINE_MIN * 60000);
    return out({ ok: true, members: rows.length, online: rows.filter((r) => r.online).length, offline: rows.filter((r) => !r.online).length, admin: adminOn, rows: rows.sort((a, c) => (c.online - a.online) || String(c.last || '').localeCompare(String(a.last || ''))).slice(0, 200), minutes: ONLINE_MIN });
  }

  case 'stats-get': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const days = Math.min(USAGE_DAYS, Math.max(1, parseInt(b.days, 10) || 30));   // the page asks for twice the range to compare with the period before
    const range = Math.min(days, Math.max(1, parseInt(b.range, 10) || days));   // the breakdowns below cover the last `range` days
    const list = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now + 3 * HOUR - i * DAY).toISOString().slice(0, 10);
      const u = (sd.usage || {})[d];
      const top = (m) => Object.entries(m || {}).sort((a, c) => c[1] - a[1]).slice(0, 15);
      list.push({ d, v: u ? u.v : 0, o: u ? u.o : 0, uv: u ? u.uv : 0, nv: u ? u.nv || 0 : 0, h: u ? u.h : null, p: u ? top(u.p) : [], a: u ? top(u.a) : [], dv: u ? top(u.dv) : [] });
    }
    const cur = list.slice(-range);
    const sum = (k) => { const m = {}; for (const d of cur) { const u = (sd.usage || {})[d.d]; if (u) for (const [x, n] of Object.entries(u[k] || {})) m[x] = (m[x] || 0) + n; } return Object.entries(m).sort((a, c) => c[1] - a[1]).slice(0, 25); };
    const hours = new Array(24).fill(0), clients = {};
    for (const d of cur) {
      const u = (sd.usage || {})[d.d]; if (!u) continue;
      u.h.forEach((n, i) => { hours[i] += n; });
      for (const [e, c] of Object.entries(u.c || {})) {
        const t = clients[e] = clients[e] || { v: 0, a: {} };
        t.v += c.v; for (const [x, n] of Object.entries(c.a || {})) t.a[x] = (t.a[x] || 0) + n;
      }
    }
    return out({ ok: true, days: list, pages: sum('p'), apps: sum('a'), browsers: sum('br'), os: sum('os'), devices: sum('dv'), refs: sum('ref'), hours,
      clients: Object.entries(clients).map(([e, c]) => ({ email: e, name: (sd.clients[e] || {}).name || '', views: c.v, apps: Object.entries(c.a).sort((a, x) => x[1] - a[1]).slice(0, 6) })).sort((a, c) => c.views - a.views).slice(0, 60),
      note: 'ניצול האתר בלבד: בלי כתובות IP ובלי הכניסות שלך כמנהל' });
  }

  case 'clients':
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    return out({ ok: true, clients: Object.values(sd.clients).map(view), admin: adminView(), signup: !sd.signupClosed });

  // the admin's AI keys and addresses, kept so they survive another browser or a cleared one. Only the signed-in admin can read or
  // write it; the content is whatever the admin screen sends (up to 20 KB) and is never logged or mailed.
  case 'ai-vault-get':
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    return out({ ok: true, blob: sd.aiVault ? sd.aiVault.blob : '', at: sd.aiVault ? sd.aiVault.at : null });
  case 'ai-vault-set': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const blob = String(b.blob == null ? '' : b.blob);
    if (blob.length > 20000) return out({ ok: false, error: 'too-big' }, 413);
    sd.aiVault = blob ? { blob, at: new Date(now).toISOString() } : null;
    log(blob ? 'מפתחות AI נשמרו בכספת' : 'כספת מפתחות AI נוקתה', ADMIN_EMAIL);
    return out({ ok: true, at: sd.aiVault ? sd.aiVault.at : null });
  }

  // The business plan the admin writes on plan.html: one document (up to 40 KB), readable and writable by the admin only.
  case 'plan-get':
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    return out({ ok: true, blob: sd.plan ? sd.plan.blob : '', at: sd.plan ? sd.plan.at : null });
  case 'plan-set': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const blob = String(b.blob == null ? '' : b.blob);
    if (blob.length > 40000) return out({ ok: false, error: 'too-big' }, 413);
    sd.plan = blob ? { blob, at: new Date(now).toISOString() } : null;
    return out({ ok: true, at: sd.plan ? sd.plan.at : null });
  }

  // The admin's AI relay: the page asks, this flow calls the vendor from the server. It works when the browser cannot reach the vendor itself
  // (CORS, an extension, a network block). Admin only, a fixed list of vendors, the key comes from the page or from the private vault and is never logged.
  case 'ai-relay': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    if (!hit('ai-relay', IPK, 60, 10 * 60000)) return out({ ok: false, error: 'rate-limited' }, 429);
    const pv = String(b.provider || '');
    let key = String(b.key || '').trim();
    if (!key && sd.aiVault) { try { const v = JSON.parse(sd.aiVault.blob || '{}'); key = String((v[pv] && v[pv].key) || '').trim(); } catch (x) {} }
    if (!/^[\x21-\x7e]{8,300}$/.test(key)) return out({ ok: true, ok2: false, status: 0, error: 'חסר מפתח (או שהוא לא תקין)' });
    const model = String(b.model || '');
    if (b.op !== 'models' && !/^[\w.:\-\/]{1,90}$/.test(model)) return out({ ok: true, ok2: false, status: 0, error: 'שם דגם לא תקין' });
    const prompt = String(b.prompt || '').slice(0, 12000), sys = String(b.system || '').slice(0, 3000);
    const msgs = (sys ? [{ role: 'system', content: sys }] : []).concat([{ role: 'user', content: prompt }]);
    const bearer = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    let req;
    if (pv === 'gemini') req = b.op === 'models' ? { method: 'GET', url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', headers: { 'x-goog-api-key': key } }
      : { method: 'POST', url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }, sys ? { systemInstruction: { parts: [{ text: sys }] } } : {})) };
    else if (pv === 'claude') req = b.op === 'models' ? { method: 'GET', url: 'https://api.anthropic.com/v1/models?limit=100', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } }
      : { method: 'POST', url: 'https://api.anthropic.com/v1/messages', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ model, max_tokens: 2048, messages: [{ role: 'user', content: prompt }] }, sys ? { system: sys } : {})) };
    else {
      const base = { openai: 'https://api.openai.com/v1', deepseek: 'https://api.deepseek.com', openrouter: 'https://openrouter.ai/api/v1', groq: 'https://api.groq.com/openai/v1', github: 'https://models.github.ai/inference' }[pv];
      if (!base) return out({ ok: false, error: 'bad-input' }, 400);
      const gh = pv === 'github' ? { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } : {};
      req = b.op === 'models' ? { method: 'GET', url: pv === 'github' ? 'https://models.github.ai/catalog/models' : base + '/models', headers: Object.assign({}, bearer, gh) }
        : { method: 'POST', url: base + '/chat/completions', headers: Object.assign({}, bearer, gh), body: JSON.stringify({ model, messages: msgs }) };
    }
    let r;
    try { r = await this.helpers.httpRequest(Object.assign({ json: false, returnFullResponse: true, ignoreHttpStatusErrors: true, timeout: 90000 }, req)); }
    catch (x) { return out({ ok: true, ok2: false, status: 0, error: 'השרת לא הצליח להגיע ל־' + pv + ': ' + String((x && x.message) || x).slice(0, 120) }); }
    const raw = typeof r.body === 'string' ? r.body : JSON.stringify(r.body || '');
    let j = null; try { j = JSON.parse(raw); } catch (x) {}
    if (r.statusCode < 200 || r.statusCode >= 300) return out({ ok: true, ok2: false, status: r.statusCode, error: raw.slice(0, 400) });
    if (b.op === 'models') {
      const l = Array.isArray(j) ? j : (j && (j.data || j.models)) || [];
      return out({ ok: true, ok2: true, models: l.map((m) => String(m.id || m.name || '').replace(/^models\//, '')).filter(Boolean).slice(0, 300) });
    }
    let text = '';
    if (j) {
      if (pv === 'gemini') { const c = j.candidates && j.candidates[0]; text = c && c.content ? (c.content.parts || []).map((x) => x.text || '').join('') : ''; }
      else if (pv === 'claude') text = (j.content || []).map((x) => x.text || '').join('');
      else text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    }
    return out({ ok: true, ok2: true, text: String(text).slice(0, 20000) });
  }

  case 'signup-set':
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    sd.signupClosed = b.open === 'false' || b.open === false;
    log(sd.signupClosed ? 'הרשמה עצמית נסגרה' : 'הרשמה עצמית נפתחה', ADMIN_EMAIL);
    return out({ ok: true, signup: !sd.signupClosed });

  // Moving to another server (n8n -> Cloudflare): the admin loads the clients exported from the old one. Accounts come over without passwords
  // (each client asks for an initial password on the sign-in page); an account that already exists here is left as it is.
  case 'clients-import': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    let list = []; try { list = JSON.parse(b.payload || '[]'); } catch (x) {}
    if (!Array.isArray(list)) return out({ ok: false, error: 'bad-input' }, 400);
    let added = 0, skipped = 0;
    const handover = [];
    for (const p of list.slice(0, MAX_CLIENTS)) {
      const e = email(p && p.email);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || e === ADMIN_EMAIL || sd.clients[e]) { skipped++; continue; }
      if (Object.keys(sd.clients).length >= MAX_CLIENTS) { skipped++; continue; }
      sd.clients[e] = {
        email: e, phone: phone(p.phone), name: line(p.name, 60), note: line(p.note, 200),
        sites: (Array.isArray(p.sites) ? p.sites : []).map((x) => line(x, 64)).filter(Boolean).slice(0, 200),
        plan: ['day', 'week', 'month', 'year', 'custom', 'free'].includes(p.plan) ? p.plan : 'custom',
        expiresAt: p.expiresAt && !isNaN(Date.parse(p.expiresAt)) ? new Date(p.expiresAt).toISOString() : null,
        active: p.active !== false, ipLock: p.ipLock === true,
        maxDevices: Math.max(1, Math.min(10, Math.round(Number(p.maxDevices) || DEFAULT_MAX_DEVICES))),
        createdAt: p.createdAt && !isNaN(Date.parse(p.createdAt)) ? new Date(p.createdAt).toISOString() : new Date(now).toISOString(), devices: [],
        ...(Array.isArray(p.payments) ? { payments: p.payments.slice(0, 200) } : {})
      };
      // an initial password for each, kept for the admin to hand over (WhatsApp); it works for 30 days and the client then chooses their own
      if (b.temp === '1' || b.temp === true) {
        const plain = rndPassword();
        giveTemp(sd.clients[e], plain, 30 * DAY, 'admin', true);
        handover.push({ email: e, name: sd.clients[e].name, phone: sd.clients[e].phone, password: plain });
      }
      added++;
    }
    if (handover.length) sd.handover = { at: new Date(now).toISOString(), list: handover.concat((sd.handover && sd.handover.list) || []).slice(0, MAX_CLIENTS) };
    log('ייבוא לקוחות משרת אחר: ' + added, ADMIN_EMAIL);
    return out({ ok: true, added, skipped, passwords: handover.length });
  }

  // The initial passwords made by the import, for the admin to pass on (shown once; they expire from here after 7 days)
  case 'import-passwords': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const h = sd.handover && now - Date.parse(sd.handover.at) < 7 * DAY ? sd.handover : null;
    if (!h) { delete sd.handover; return out({ ok: true, list: [], at: null }); }
    const res = out({ ok: true, list: h.list, at: h.at });
    if (b.clear === '1') delete sd.handover;
    return res;
  }

  case 'client-save': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    let p = {}; try { p = JSON.parse(b.payload || '{}'); } catch (x) {}
    const e = email(p.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return out({ ok: false, error: 'bad-input' }, 400);
    if (!sd.clients[e] && Object.keys(sd.clients).length >= MAX_CLIENTS) return out({ ok: false, error: 'too-many-clients' }, 400);
    const newPw = String(p.password == null ? '' : p.password);
    if (newPw && (newPw.length < MIN_PASSWORD || newPw.length > 100)) return out({ ok: false, error: 'weak-password' }, 400);
    const isNew = !sd.clients[e] && !(p.oldEmail && sd.clients[email(p.oldEmail)]);
    const old = p.oldEmail && email(p.oldEmail) !== e ? sd.clients[email(p.oldEmail)] : null;
    if (old) delete sd.clients[email(p.oldEmail)];
    const prev = sd.clients[e] || old || { createdAt: new Date(now).toISOString() };
    sd.clients[e] = {
      ...prev,
      email: e, phone: phone(p.phone), name: line(p.name, 60), note: line(p.note, 200),
      sites: (Array.isArray(p.sites) ? p.sites : []).map((x) => line(x, 64)).filter(Boolean).slice(0, 200),
      plan: ['day', 'week', 'month', 'year', 'custom', 'free'].includes(p.plan) ? p.plan : 'custom',
      expiresAt: p.expiresAt && !isNaN(Date.parse(p.expiresAt)) ? new Date(p.expiresAt).toISOString() : null,
      active: p.active !== false,
      ipLock: p.ipLock === true,
      maxDevices: Math.max(1, Math.min(10, Math.round(Number(p.maxDevices) || prev.maxDevices || DEFAULT_MAX_DEVICES)))
    };
    // a password typed by the admin is an initial one: the old password stops working, the client must choose their own
    if (newPw) giveTemp(sd.clients[e], newPw, TEMP_CLIENT_DAYS * DAY, 'admin', true);
    // a change in access applies at once: close the client's open sessions if they lost it, or got a new password
    if (!active(sd.clients[e]) || newPw) closeSessions(e);
    log(newPw ? 'עדכון לקוח וסיסמה ראשונית' : isNew ? 'לקוח חדש, סיסמה ראשונית נשלחה למייל' : 'עדכון לקוח', e);
    // a new client gets an initial password by email straight away, made here: it never passes through the admin
    const plain = newPw || (isNew && p.sendPassword !== false ? rndPassword() : '');
    if (plain && !newPw) giveTemp(sd.clients[e], plain, TEMP_CLIENT_DAYS * DAY, 'admin', true);
    const sent = plain && p.notify !== false ? mailTo(e, 'SPIDER · הסיסמה הראשונית שלך',
      `שלום ${line(p.name, 60)},\n\nנפתחה לך גישה ל־SPIDER.\nכניסה: ${LOGIN_URL}\nמייל: ${e}\nסיסמה ראשונית: ${plain}\n\nבכניסה הראשונה תבחר סיסמה משלך. הסיסמה הראשונית תקפה ל־${TEMP_CLIENT_DAYS} ימים.\n\nSPIDER · חיים קריספין · 054-4979771\n`) : null;
    return out({ ok: true, client: view(sd.clients[e]) }, 200, sent);
  }

  // approve or remove a device (or, with "ip", one address of it)
  case 'device-approve':
  case 'device-remove': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const c = sd.clients[email(b.email)];
    const d = c && (c.devices || []).find((x) => x.id === String(b.id || ''));
    if (!d) return out({ ok: false, error: 'not-found' }, 404);
    if (b.action === 'device-remove') {
      c.devices = c.devices.filter((x) => x !== d);
      for (const [t, s] of Object.entries(sd.sessions)) if (s.email === c.email && s.dev === d.id) delete sd.sessions[t];
      log('מכשיר הוסר', c.email);
    } else {
      if (!d.approved && c.devices.filter((x) => x.approved).length >= (c.maxDevices || DEFAULT_MAX_DEVICES)) return out({ ok: false, error: 'too-many-devices' }, 400);
      d.approved = true; d.how = 'admin';
      if (b.ip) { const r = d.ips.find((x) => x.k === String(b.ip)); if (r) r.approved = true; }
      else d.ips.forEach((r) => { r.approved = true; });
      log('מכשיר אושר', c.email);
    }
    return out({ ok: true, client: view(c) });
  }

  // a new initial password, made here and sent straight to the client's email (the admin is updated in the system, and never sees it)
  case 'client-reset': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const e = email(b.email), c = sd.clients[e];
    if (!c) return out({ ok: false, error: 'not-found' }, 404);
    const temp = rndPassword();
    giveTemp(c, temp, TEMP_CLIENT_DAYS * DAY, 'admin', true);
    closeSessions(e);
    log('סיסמה ראשונית חדשה', e);
    return out({ ok: true, client: view(c) }, 200, mailTo(e, 'SPIDER · הסיסמה הראשונית שלך',
      `שלום ${c.name || ''},\n\nנפתחה לך גישה ל־SPIDER.\nכניסה: ${LOGIN_URL}\nמייל: ${e}\nסיסמה ראשונית: ${temp}\n\nבכניסה הראשונה תבחר סיסמה משלך. הסיסמה הראשונית תקפה ל־${TEMP_CLIENT_DAYS} ימים.\n\nSPIDER · חיים קריספין · 054-4979771\n`));
  }

  // does this password open that account? (a password a client chose is never shown, but it can be tested)
  case 'client-check-password': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    if (!hit('chk', IPK, 30, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
    const e = email(b.email), a = acct(e), pw = String(b.password == null ? '' : b.password).slice(0, 200);
    if (!a || !pw) return out({ ok: false, error: 'not-found' }, 404);
    const main = a.pw ? pwCheck(pw, a.pw) : pwDummy(pw), temp = tempOk(a) ? pwCheck(pw, a.tmp.h) : pwDummy(pw);
    log('בדיקת סיסמה', e);
    return out({ ok: true, match: main || temp, kind: main ? 'chosen' : temp ? 'initial' : null });
  }

  case 'client-extend': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const e = email(b.email), c = sd.clients[e], days = Math.max(1, Math.min(3660, Number(b.days) || 0));
    if (!c) return out({ ok: false, error: 'not-found' }, 404);
    const from = Math.max(now, c.expiresAt ? Date.parse(c.expiresAt) : now);
    c.expiresAt = new Date(from + days * DAY).toISOString();
    c.active = true;
    log(`הארכה ב־${days} ימים`, e);
    return out({ ok: true, client: view(c) });
  }

  case 'client-delete': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    const e = email(b.email);
    delete sd.clients[e];
    for (const [t, s] of Object.entries(sd.sessions)) if (s.email === e) delete sd.sessions[t];
    log('מחיקת לקוח', e);
    return out({ ok: true });
  }

  case 'payment': {
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    let p = {}; try { p = JSON.parse(b.payload || '{}'); } catch (x) {}
    const e = email(p.email), c = sd.clients[e];
    if (!c) return out({ ok: false, error: 'not-found' }, 404);
    const amount = Math.round((Number(p.amount) || 0) * 100) / 100;
    if (amount <= 0 || amount > 100000) return out({ ok: false, error: 'bad-amount' }, 400);
    const METHOD = { cash: 1, check: 2, card: 3, transfer: 4, paypal: 5, bit: 10, other: 11 };
    const method = METHOD[p.method] ? p.method : 'other';
    const days = Math.max(0, Math.min(3660, Math.round(Number(p.days) || 0)));
    const desc = line(p.description, 120) || 'מנוי גישה ל־SPIDER';
    const pay = { id: rnd(6), at: new Date(now).toISOString(), amount, method, plan: line(p.plan, 10), days, description: desc, invoice: null };
    c.payments = c.payments || [];
    c.payments.unshift(pay);
    if (c.payments.length > 200) c.payments.length = 200;
    if (days) {
      const from = Math.max(now, c.expiresAt ? Date.parse(c.expiresAt) : now);
      c.expiresAt = new Date(from + days * DAY).toISOString();
      if (p.plan) c.plan = line(p.plan, 10);
      c.active = true;
    }
    log(`תשלום ${amount} ₪${days ? ' · +' + days + ' ימים' : ''}`, e);
    const body = { ok: true, client: view(c), payment: pay };
    if (!p.invoice) return out(body);
    if (!set(INVOICE.clientId) || !set(INVOICE.clientSecret)) { pay.invoice = { error: 'not-configured' }; return out({ ...body, invoice: pay.invoice }); }
    const doc = {
      description: desc, type: INVOICE.docType, lang: 'he', currency: 'ILS', vatType: 0,
      client: { name: c.name || e, emails: [e], phone: c.phone, add: true },
      payment: [{ date: new Date(now).toISOString().slice(0, 10), type: METHOD[method], price: amount, currency: 'ILS' }]
    };
    if (INVOICE.docType !== 400) doc.income = [{ description: desc, quantity: 1, price: amount, currency: 'ILS', vatType: 1 }];
    return [{ json: { code: 200, body, mail: null, invoice: {
      paymentId: pay.id, email: e,
      tokenUrl: INVOICE.sandbox ? 'https://api.sandbox.morning.dev/idp/v1/oauth/token' : 'https://api.morning.co/idp/v1/oauth/token',
      apiUrl: (INVOICE.sandbox ? 'https://sandbox.d.greeninvoice.co.il' : 'https://api.greeninvoice.co.il') + '/api/v1/documents',
      auth: { grant_type: 'client_credentials', client_id: INVOICE.clientId, client_secret: INVOICE.clientSecret },
      doc
    } } }];
  }

  // ---------------------------------------------------------------- חרט (Harat CAD) licences
  // A store of its own (sd.harat), apart from the Optimus licences: the same email can hold both, and nothing here touches them.
  // A licence: an HT- code, bound to up to `seats` computers (a hash of the computer's id). A trial: 14 days on one computer, once per
  // computer and per email. The program keeps working offline for 30 days after its last check (the program's own rule).
  // Tokens live in the licence itself (not in sd.sessions), so a Harat token never opens anything else on this server.
  case 'ht-trial':
  case 'ht-activate':
  case 'ht-check':
  case 'ht-list':
  case 'ht-create':
  case 'ht-set':
  case 'ht-release':
  case 'ht-rotate':
  case 'ht-delete':
  case 'ht-settings': {
    const H = (sd.harat = sd.harat || { lic: {}, trialMachines: {}, settings: { trialDays: 14, seats: 1 } });
    H.lic = H.lic || {}; H.trialMachines = H.trialMachines || {}; H.settings = Object.assign({ trialDays: 14, seats: 1 }, H.settings || {});
    const iso = new Date(now).toISOString(), A = b.action;
    const htCode = () => 'HT-' + licCode().slice(3);
    const norm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const machOf = () => { const m = String(b.machine || '').toLowerCase(); return /^[a-f0-9]{32,64}$/.test(m) ? sha256hex('ht-machine:' + m) : ''; };
    const okMail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
    const until = (L) => L.trial ? L.trialEnds : (L.expires || null);
    const live = (L) => L.active !== false && (!until(L) || Date.parse(until(L)) > now);
    const hist = (L, what) => { L.history = [{ at: iso, what, ip: maskIp(IP), ua: line(UA, 90) }].concat(L.history || []).slice(0, 30); };
    const issue = (L, mh) => { const t = rnd(24); L.tok = L.tok || {}; L.tok[mh] = { h: sha256hex('ht-tok:' + t), at: iso }; return t; };
    const reply = (L, token) => ({ ok: true, kind: L.trial ? 'trial' : 'license', email: L.email, name: line(L.name, 60), until: until(L), token: token || undefined, seats: L.seats || 1 });
    const view = (L) => ({ email: L.email, name: L.name || '', phone: L.phone || '', note: L.note || '', code: L.trial ? '' : L.code, trial: !!L.trial, active: L.active !== false, live: live(L),
      until: until(L), seats: L.seats || 1, machines: (L.machines || []).length, createdAt: L.createdAt, lastSeen: L.lastSeen || null, version: L.version || '', platform: L.platform || '', history: (L.history || []).slice(0, 10), agreement: L.agreement || null });
    const list = () => Object.values(H.lic).sort((a, z) => Date.parse(z.createdAt) - Date.parse(a.createdAt)).map(view);
    const SIGN = 'חרט CAD · פריים מגנטים · חיים קריספין · 054-4979771';
    const DL = 'https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/harat-latest/HaratCAD-Setup.exe';
    const codeMail = (L) => ({ to: L.email, fromName: 'חרט CAD', replyTo: ADMIN_EMAIL, soft: true, subject: 'חרט CAD · קוד ההפעלה שלך',
      text: `שלום ${L.name || ''},\n\nקוד ההפעלה של חרט CAD:\n${L.code}\n\nהורדה לווינדוס: ${DL}\nאו בדפדפן: https://devopsdevopshaim-wq.github.io/devops-hub/cad-studio/\n\nבתוכנה: לוחצים על "הפעלה" למעלה, מזינים את המייל הזה (${L.email}) ואת הקוד.\nהקוד אישי ומתאים ל־${L.seats || 1} ${(L.seats || 1) > 1 ? 'מחשבים' : 'מחשב'}. אין להעביר אותו לאחרים. החלפת מחשב: פונים אלינו.\n\n${SIGN}` });

    if (A === 'ht-trial') {
      const e = email(b.email), nm = line(b.name, 60), ph = line(b.phone, 20).replace(/[^\d+\-\s]/g, ''), mh = machOf();
      if (!okMail(e) || nm.length < 2 || ph.replace(/\D/g, '').length < 9 || !mh) return out({ ok: false, error: 'bad-details' }, 400);
      if (!/^v\d+$/.test(line(b.agree, 20))) return out({ ok: false, error: 'agreement-needed' }, 400);
      if (!hit('ht-trial-ip', IPK, 4, DAY) || !hit('ht-all', 'all', 300, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
      const old = H.lic[e];
      if (old && !old.trial) return out({ ok: false, error: 'license-exists' }, 400);
      if (H.trialMachines[mh] || old) {
        // the same person on the same computer gets the trial back (a reinstall); anything else is a second trial
        if (old && old.trial && (old.machines || []).includes(mh)) { const token = issue(old, mh); old.lastSeen = iso; return out(reply(old, token)); }
        log('ניסיון חרט נדחה: כבר היה', e);
        return out({ ok: false, error: 'trial-used' }, 403);
      }
      const L = H.lic[e] = { email: e, name: nm, phone: ph, trial: true, trialEnds: new Date(now + (H.settings.trialDays || 14) * DAY).toISOString(), active: true, seats: 1, machines: [mh], createdAt: iso,
        agreement: { ver: line(b.agree, 20), at: iso, ip: maskIp(IP) }, platform: line(b.platform, 20), version: line(b.version, 20), lastSeen: iso };
      H.trialMachines[mh] = { email: e, at: iso };
      hist(L, 'התחיל ניסיון');
      log('ניסיון חרט התחיל', e);
      const token = issue(L, mh);
      return out(reply(L, token), 200, alert('ניסיון חדש בחרט CAD: ' + nm, `${nm}\nמייל: ${e}\nטלפון: ${ph}\nמחשב: ${line(b.platform, 20) || '—'} · גרסה ${line(b.version, 20) || '—'}\nהניסיון נגמר ב־${L.trialEnds.slice(0, 10)}.\n\nניהול: https://devopsdevopshaim-wq.github.io/devops-hub/cad-studio/admin.html`));
    }

    if (A === 'ht-activate') {
      const e = email(b.email), code = norm(b.code), mh = machOf();
      if (!okMail(e) || code.length < 10 || !mh) return out({ ok: false, error: 'bad-input' }, 400);
      if (!hit('ht-ip', IPK, 12, HOUR) || !hit('ht-all', 'all', 300, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
      if (sd.lock['ht:' + e] > now) return out({ ok: false, error: 'too-many' }, 429);
      const L = H.lic[e], good = L && !L.trial && sha256hex('ht-code:' + code) === sha256hex('ht-code:' + norm(L.code));
      if (!good) {
        const f = (sd.fails['ht:' + e] = (sd.fails['ht:' + e] || []).filter((t) => now - t < HOUR).concat(now));
        log('הפעלת חרט נכשלה (קוד שגוי)', e);
        if (f.length >= 6) { sd.lock['ht:' + e] = now + HOUR; return out({ ok: false, error: 'too-many' }, 429, L ? alert('ניסיונות הפעלה כושלים בחרט', `6 קודים שגויים עבור ${e} בשעה האחרונה. ההפעלה ננעלה לשעה.`) : null); }
        return out({ ok: false, error: 'bad-license' }, 401);
      }
      if (L.active === false) return out({ ok: false, error: 'license-revoked' }, 403);
      if (!live(L)) return out({ ok: false, error: 'license-expired', until: until(L) }, 403);
      if (!/^v\d+$/.test(line(b.agree, 20))) return out({ ok: false, error: 'agreement-needed' }, 400);
      L.machines = L.machines || [];
      if (!L.machines.includes(mh)) {
        if (L.machines.length >= (L.seats || 1)) {
          hist(L, 'נדחה: מחשב נוסף'); log('הפעלת חרט במחשב נוסף נדחתה', e);
          return out({ ok: false, error: 'license-in-use', seats: L.seats || 1 }, 403, alert('ניסיון להפעיל את חרט במחשב נוסף', `הקוד של ${L.name || e} (${e}) הוזן במחשב נוסף מעבר ל־${L.seats || 1} המותרים, והוא נחסם.\nמחשב: ${UA || 'לא ידוע'}\nאם הלקוח החליף מחשב: בדף הניהול של חרט ← "שחרור מחשבים".`));
        }
        L.machines.push(mh); hist(L, 'הופעל במחשב'); log('חרט הופעל במחשב', e);
      }
      sd.fails['ht:' + e] = [];
      if (!L.agreement || L.agreement.ver !== line(b.agree, 20)) L.agreement = { ver: line(b.agree, 20), at: iso, ip: maskIp(IP) };
      L.lastSeen = iso; L.platform = line(b.platform, 20); L.version = line(b.version, 20);
      return out(reply(L, issue(L, mh)));
    }

    if (A === 'ht-check') {
      const e = email(b.email), mh = machOf(), t = String(b.token || ''), L = H.lic[e];
      if (!hit('ht-chk', IPK, 120, HOUR)) return out({ ok: false, error: 'rate-limited' }, 429);
      const T0 = L && mh && L.tok && L.tok[mh];
      if (!T0 || !/^[a-f0-9]{48}$/.test(t) || sha256hex('ht-tok:' + t) !== T0.h || !(L.machines || []).includes(mh)) return out({ ok: false, error: 'license-moved' }, 403);
      if (L.active === false) return out({ ok: false, error: 'license-revoked' }, 403);
      if (!live(L)) return out({ ok: false, error: L.trial ? 'trial-ended' : 'license-expired', until: until(L) }, 403);
      if (!L.lastSeen || now - Date.parse(L.lastSeen) > 10 * 60000) { L.lastSeen = iso; L.version = line(b.version, 20) || L.version; }
      return out(reply(L));
    }

    // ---- the owner's management (an admin session)
    if (!admin()) { const sx = session(); return out({ ok: false, error: sx ? 'admin-only' : 'signed-out' }, sx ? 403 : 401); }
    if (A === 'ht-list') return out({ ok: true, licenses: list(), settings: H.settings });
    if (A === 'ht-settings') {
      const d = Math.round(Number(b.trialDays)); if (d >= 1 && d <= 90) H.settings.trialDays = d;
      return out({ ok: true, settings: H.settings });
    }
    const e = email(b.email);
    if (A === 'ht-create') {
      if (!okMail(e)) return out({ ok: false, error: 'bad-email' }, 400);
      const old = H.lic[e];
      if (old && !old.trial) return out({ ok: false, error: 'license-exists' }, 400);
      const seats = Math.max(1, Math.min(50, Math.round(Number(b.seats) || 1)));
      const exp = b.expires && /^\d{4}-\d{2}-\d{2}$/.test(String(b.expires)) ? new Date(String(b.expires) + 'T23:59:59Z').toISOString() : null;
      // a trial that buys keeps its computer: the trial becomes the licence
      const L = H.lic[e] = { email: e, name: line(b.name, 60) || (old && old.name) || '', phone: line(b.phone, 20) || (old && old.phone) || '', note: line(b.note, 200), code: htCode(), trial: false, active: true, seats, expires: exp,
        machines: old ? (old.machines || []).slice(0, seats) : [], tok: old ? old.tok : {}, createdAt: iso, history: old ? old.history : [], agreement: old ? old.agreement : null };
      hist(L, old ? 'הניסיון הפך לרישיון' : 'רישיון נוצר');
      log('רישיון חרט נוצר', e);
      return [{ json: { code: 200, body: { ok: true, license: view(L), licenses: list() }, mail: b.send === '0' ? null : codeMail(L) } }];
    }
    const L = H.lic[e]; if (!L) return out({ ok: false, error: 'not-found' }, 404);
    if (A === 'ht-set') {
      if (b.active !== undefined) { L.active = b.active === '1' || b.active === true; hist(L, L.active ? 'הופעל מחדש' : 'בוטל'); if (!L.active) L.tok = {}; }
      if (b.seats !== undefined) L.seats = Math.max(1, Math.min(50, Math.round(Number(b.seats) || 1)));
      if (b.expires !== undefined) { const x = String(b.expires); if (L.trial && /^\d{4}-\d{2}-\d{2}$/.test(x)) L.trialEnds = new Date(x + 'T23:59:59Z').toISOString(); else if (!L.trial) L.expires = /^\d{4}-\d{2}-\d{2}$/.test(x) ? new Date(x + 'T23:59:59Z').toISOString() : null; hist(L, 'תוקף: ' + (until(L) || 'ללא הגבלה').slice(0, 10)); }
      if (b.note !== undefined) L.note = line(b.note, 200);
      if (b.name !== undefined) L.name = line(b.name, 60) || L.name;
      return out({ ok: true, licenses: list() });
    }
    if (A === 'ht-release') { L.machines = []; L.tok = {}; hist(L, 'המחשבים שוחררו'); log('מחשבי חרט שוחררו', e); return out({ ok: true, licenses: list() }); }
    if (A === 'ht-rotate') {
      if (L.trial) return out({ ok: false, error: 'bad-input' }, 400);
      L.code = htCode(); L.machines = []; L.tok = {}; hist(L, 'קוד חדש (הישן בוטל)');
      return [{ json: { code: 200, body: { ok: true, licenses: list() }, mail: b.send === '0' ? null : codeMail(L) } }];
    }
    if (A === 'ht-delete') { delete H.lic[e]; log('רישיון חרט נמחק', e); return out({ ok: true, licenses: list() }); }
    return out({ ok: false, error: 'unknown-action' }, 400);
  }

  case 'log':
    if (!admin()) return out({ ok: false, error: 'admin-only' }, 403);
    return out({ ok: true, log: sd.log.slice(0, 100), twoFactor: set(ADMIN_TOTP), password: true });
}
return out({ ok: false, error: 'unknown-action' }, 400);
