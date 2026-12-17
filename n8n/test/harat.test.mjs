// חרט CAD licences (ht-*): trial, activation, checks, the owner's management — and that they stay apart from the Optimus licences.
import { run, check, workflow, nodeCode, crypto } from './harness.mjs';

const CODE = nodeCode(workflow('hasadna-access.json'), 'Auth · Handle').replace('__SHARED_KEY__', 'k');
const OWNER = CODE.match(/const ADMIN_EMAIL = '([^']+)'/)[1];   // the owner's address, as the build put it in
const SITE = 'https://devopsdevopshaim-wq.github.io';
let T = 1_800_000_000_000;
Date.now = () => T;
const DAY = 86400000;
const sd = {};
const call = async (body, { origin = SITE, ip = '10.0.0.1' } = {}) =>
  (await run(CODE, { json: { body, headers: { 'x-forwarded-for': ip, 'user-agent': 'Harat/1.0', ...(origin ? { origin } : {}) } }, sd }))[0].json;
const mach = () => crypto.randomBytes(32).toString('hex');
const tempFrom = (r) => ((r.mail && r.mail.text.match(/(?:הסיסמה הראשונית שלך|סיסמה ראשונית|הסיסמה הזמנית): (\S+)/)) || [])[1];

let r;
// ---- the owner signs in (the same admin as everywhere on the server)
r = await call({ action: 'forgot', email: OWNER }, { ip: '15.1.1.1' });
const device = crypto.randomBytes(16).toString('hex');
r = await call({ action: 'login', email: OWNER, password: tempFrom(r), device }, { ip: '15.1.1.1' });
let adm = r.body.token;
r = await call({ action: 'change-password', token: adm, password: 'Kp7rWq2zX' }, { ip: '15.1.1.1' });
check('owner signed in', !!adm && r.body.ok, r.body);
const relogin = async () => { const x = await call({ action: 'login', email: OWNER, password: 'Kp7rWq2zX', device }, { ip: '15.1.1.1' }); adm = x.body.token; };
const A = (action, data = {}) => call({ action, token: adm, ...data }, { ip: '15.1.1.1' });

// ---- management needs the owner
r = await call({ action: 'ht-list' });
check('ht-list without a session: signed-out', r.code === 401);
r = await call({ action: 'ht-create', email: 'x@y.co', token: 'a'.repeat(48) });
check('ht-create with a bad token refused', r.code === 401);

// ---- a trial
const m1 = mach();
r = await call({ action: 'ht-trial', email: 'Dana@Shop.co.il', name: 'דנה', phone: '050-1234567', machine: m1, agree: 'v1', version: '1.0', platform: 'win32' }, { origin: null, ip: '20.0.0.1' });
check('trial starts: 14 days, a token, a lead to the owner', r.body.ok && r.body.kind === 'trial' && /^[a-f0-9]{48}$/.test(r.body.token) && Math.round((Date.parse(r.body.until) - T) / DAY) === 14 && r.mail && r.mail.to === OWNER && /050-1234567/.test(r.mail.text), r);
const trialTok = r.body.token;
check('the token and the computer id are kept only as hashes', !JSON.stringify(sd).includes(trialTok) && !JSON.stringify(sd).includes(m1));
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: trialTok, machine: m1, version: '1.0' }, { origin: null });
check('trial token checks', r.body.ok && r.body.kind === 'trial', r.body);
r = await call({ action: 'ht-trial', email: 'dana@shop.co.il', name: 'דנה', phone: '0501234567', machine: m1, agree: 'v1' }, { origin: null, ip: '20.0.0.1' });
check('the same person on the same computer gets the trial back', r.body.ok && r.body.kind === 'trial' && r.body.token !== trialTok);
const trialTok2 = r.body.token;
r = await call({ action: 'ht-trial', email: 'other@shop.co.il', name: 'אחר', phone: '0501234567', machine: m1, agree: 'v1' }, { origin: null, ip: '20.0.0.2' });
check('a second trial on the same computer is refused', r.code === 403 && r.body.error === 'trial-used');
r = await call({ action: 'ht-trial', email: 'dana@shop.co.il', name: 'דנה', phone: '0501234567', machine: mach(), agree: 'v1' }, { origin: null, ip: '20.0.0.3' });
check('a second trial with the same email on another computer is refused', r.code === 403 && r.body.error === 'trial-used');
r = await call({ action: 'ht-trial', email: 'a@b.co', name: 'א', phone: '1', machine: mach(), agree: 'v1' }, { origin: null });
check('trial needs a name and a phone', r.code === 400 && r.body.error === 'bad-details');
r = await call({ action: 'ht-trial', email: 'a@b.co', name: 'אבי', phone: '0521112222', machine: mach() }, { origin: null });
check('trial needs the agreement', r.code === 400 && r.body.error === 'agreement-needed');
r = await call({ action: 'ht-trial', email: 'a@b.co', name: 'אבי', phone: '0521112222', machine: 'not-hex', agree: 'v1' }, { origin: null });
check('trial needs a computer id', r.code === 400);

// ---- the trial ends
T += 15 * DAY;
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: trialTok2, machine: m1 }, { origin: null });
check('after 14 days the trial ends', r.code === 403 && r.body.error === 'trial-ended', r.body);

await relogin();
// ---- the owner sells a licence: the trial becomes it, keeping the computer
r = await A('ht-create', { email: 'dana@shop.co.il', seats: 2, note: 'שולם' });
const code = r.body.license && r.body.license.code;
check('licence created, code mailed with Harat branding', r.body.ok && /^HT-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code) && r.mail.to === 'dana@shop.co.il' && r.mail.fromName === 'חרט CAD' && r.mail.text.includes(code) && r.body.license.machines === 1 && !r.body.license.trial, r.body);
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: trialTok2, machine: m1 }, { origin: null });
check('the trial computer is licensed at once (same token)', r.body.ok && r.body.kind === 'license' && r.body.until === null, r.body);
r = await A('ht-create', { email: 'dana@shop.co.il' });
check('a second licence for the same email refused', r.code === 400 && r.body.error === 'license-exists');

// ---- activation on another computer
const m2 = mach(), m3 = mach();
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code: code.toLowerCase().replace(/-/g, ' '), machine: m2, agree: 'v1', version: '1.0' }, { origin: null, ip: '30.0.0.1' });
check('activation (code typed loosely) on a second seat', r.body.ok && r.body.kind === 'license' && /^[a-f0-9]{48}$/.test(r.body.token), r.body);
const tok2 = r.body.token;
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m3, agree: 'v1' }, { origin: null, ip: '30.0.0.1' });
check('a third computer beyond 2 seats is refused, the owner is told', r.code === 403 && r.body.error === 'license-in-use' && r.mail && r.mail.to === OWNER);
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m2, agree: 'v1' }, { origin: null, ip: '30.0.0.1' });
check('re-activating a known computer works', r.body.ok);
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: tok2, machine: m2 }, { origin: null });
check('re-activation replaces the old token of that computer', r.code === 403 && r.body.error === 'license-moved');
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: trialTok2, machine: m2 }, { origin: null });
check('a token of one computer does not work on another', r.code === 403);

// ---- wrong codes lock
for (let i = 0; i < 5; i++) r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code: 'HT-AAAA-BBBB-CCCC-DDDD', machine: m3, agree: 'v1' }, { origin: null, ip: '40.0.0.' + i });
check('a wrong code', r.code === 401 && r.body.error === 'bad-license');
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code: 'HT-AAAA-BBBB-CCCC-DDDD', machine: m3, agree: 'v1' }, { origin: null, ip: '40.0.1.1' });
check('6 wrong codes lock for an hour and tell the owner', r.code === 429 && r.body.error === 'too-many' && r.mail && r.mail.to === OWNER);
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m2, agree: 'v1' }, { origin: null, ip: '40.0.1.2' });
check('while locked even the right code waits', r.code === 429);
T += 3700000;
await relogin();

// ---- the owner manages
r = await A('ht-release', { email: 'dana@shop.co.il' });
check('release computers', r.body.ok && r.body.licenses.find((l) => l.email === 'dana@shop.co.il').machines === 0);
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: trialTok2, machine: m1 }, { origin: null });
check('after release the old computers must activate again', r.code === 403 && r.body.error === 'license-moved');
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m3, agree: 'v1' }, { origin: null, ip: '30.0.0.9' });
const tok3 = r.body.token;
check('after release a new computer activates', r.body.ok);
r = await A('ht-set', { email: 'dana@shop.co.il', active: '0' });
r = await call({ action: 'ht-check', email: 'dana@shop.co.il', token: tok3, machine: m3 }, { origin: null });
check('revoked: checks fail', r.code === 403);
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m3, agree: 'v1' }, { origin: null, ip: '30.0.0.9' });
check('revoked: activation refused', r.code === 403 && r.body.error === 'license-revoked');
r = await A('ht-set', { email: 'dana@shop.co.il', active: '1', expires: '2027-01-01' });
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m3, agree: 'v1' }, { origin: null, ip: '30.0.0.9' });
check('an expiry date in the past: expired', r.code === 403 && r.body.error === 'license-expired');
r = await A('ht-set', { email: 'dana@shop.co.il', expires: '' });
r = await A('ht-rotate', { email: 'dana@shop.co.il' });
const lic = r.body.licenses.find((l) => l.email === 'dana@shop.co.il');
check('rotate: a new code is mailed, the old one stops', r.body.ok && lic.code !== code && r.mail.text.includes(lic.code));
r = await call({ action: 'ht-activate', email: 'dana@shop.co.il', code, machine: m3, agree: 'v1' }, { origin: null, ip: '30.0.0.9' });
check('the old code no longer works', r.code === 401);
r = await A('ht-settings', { trialDays: 30 });
check('trial length can be set', r.body.settings.trialDays === 30);
r = await A('ht-list');
check('list shows codes only for licences, never tokens', r.body.licenses.length === 1 && !JSON.stringify(r.body).includes('"tok"') && !JSON.stringify(r.body).includes(tok3));

// ---- apart from Optimus
check('Harat data lives only in sd.harat', !sd.licenses || !Object.keys(sd.licenses).includes('dana@shop.co.il'));
r = await call({ action: 'lic-check', token: tok3, email: 'dana@shop.co.il', device: m3 });
check('a Harat token opens nothing on the Optimus side', !r.body.ok);
r = await call({ action: 'me', token: tok3 });
check('a Harat token is not a session', !r.body.ok);
r = await A('ht-delete', { email: 'dana@shop.co.il' });
check('delete', r.body.ok && r.body.licenses.length === 0);
