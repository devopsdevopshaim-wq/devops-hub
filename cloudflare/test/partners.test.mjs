// 🤝 The partners programme (n8n/snippets/access-handle.js: partner-join, the ref on trial-code / trial-verify, partner-* and
// prospect-* in the admin), run against the generated handler (node build.mjs first) with a state of its own.
import * as nodeCrypto from 'node:crypto';
import handle from '../src/gen/handle.mjs';

let bad = 0;
const check = (n, ok, x) => { if (!ok) { bad++; console.error('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } else console.log('ok  ', n); };
const sd = {};
const requireShim = (m) => { if (m === 'crypto') return nodeCrypto; throw new Error('module not allowed: ' + m); };
let ip = 1, last = null;
async function call(body) {
  const ctx = { $json: { body, headers: { 'x-forwarded-for': '10.1.0.' + (ip++ % 200), 'user-agent': 'test' } }, $getWorkflowStaticData: () => sd, require: requireShim, $: () => ({ first: () => ({ json: {} }), all: () => [] }), ENV: {}, helpers: {} };
  const r = (await handle(ctx))[0].json; last = r; return r.body || r;
}
await call({ action: 'health' });
// an admin session for the test (the real one comes from signing in)
const token = nodeCrypto.randomBytes(24).toString('hex');
sd.sessions[nodeCrypto.createHash('sha256').update(token).digest('hex')] = { email: 'boss@test.local', role: 'admin', exp: Date.now() + 3600000, at: Date.now() };
const A = (action, extra) => call(Object.assign({ action, token }, extra || {}));

let r = await call({ action: 'partner-join', name: 'דני כהן', phone: '0501234567', email: 'dani@test.local' });
check('joining without agreeing is refused', !r.ok && r.error === 'agree-needed', r);
r = await call({ action: 'partner-join', name: 'דני', phone: '0501234567', email: 'dani@test.local', agree: '1' });
check('a full name is needed', !r.ok && r.error === 'bad-details', r);
r = await call({ action: 'partner-join', name: 'דני כהן', phone: '050-1234567', email: 'Dani@Test.local', agree: '1', area: 'מרכז' });
const code = r.code;
check('a partner joins and gets a code and a personal link', r.ok && /^[0-9A-F]{6}$/.test(code) && r.link.endsWith('?ref=' + code), r);
check('the partner gets the film, the download page and the link by email', last.mail && last.mail.to === 'dani@test.local' && /guide\.mp4/.test(last.mail.text) && last.mail.text.includes('?ref=' + code), last.mail);
check('the owner is told of the new partner', last.mail2 && last.mail2.alert && /שותף חדש/.test(last.mail2.subject), last.mail2);
check('the consent is kept', !!sd.partners['dani@test.local'].consent.at);
r = await call({ action: 'partner-join', name: 'דני כהן', phone: '0501234567', email: 'dani@test.local', agree: '1' });
check('joining again keeps the same code and does not tell the owner again', r.ok && r.code === code && !last.mail2, r);

// a customer registers through the link
r = await call({ action: 'trial-code', name: 'רונית לוי', phone: '0529876543', email: 'ronit@test.local', where: 'download', ref: code.toLowerCase() });
check('a registration through the link is kept with the partner', r.ok && sd.trialLeads['ronit@test.local'].ref === code, sd.trialLeads['ronit@test.local']);
r = await call({ action: 'trial-code', name: 'רונית לוי', phone: '0529876543', email: 'ronit@test.local', where: 'download', ref: 'ABCDEF' });
check('the first link wins', sd.trialLeads['ronit@test.local'].ref === code);
r = await call({ action: 'trial-code', name: 'דני כהן', phone: '0501234567', email: 'dani@test.local', where: 'download', ref: code });
check('a partner does not refer himself', !sd.trialLeads['dani@test.local'].ref);
r = await call({ action: 'trial-code', name: 'יוסי בר', phone: '0531112222', email: 'yossi@test.local', where: 'download', ref: 'ZZZZZZ' });
check('an unknown code is ignored', r.ok && !sd.trialLeads['yossi@test.local'].ref);
// the trial starts in the program: the licence keeps the partner
const tc = sd.trialLeads['ronit@test.local'].code.plain;
r = await call({ action: 'trial-verify', email: 'ronit@test.local', code: tc, machine: 'f'.repeat(32), agree: 'v1', version: '1.0.9' });
check('the trial starts', r.ok && r.token, r);
check('the licence made from it keeps the partner', sd.licenses['ronit@test.local'].ref === code, sd.licenses['ronit@test.local']);

// the customer pays: the partner earns 30%
r = await A('lic-pay', { email: 'ronit@test.local', amount: '1500', plan: 'full' });
check('the owner records a payment', r.ok, r);
r = await A('partner-list');
let P = r.partners && r.partners.find((x) => x.code === code);
check('the admin lists the partner with one registration and one paying customer', r.ok && P && P.regs === 1 && P.customers === 1 && P.paying === 1, P);
check('the partner earned 30% of 1500 = 450', P && P.sales === 1500 && P.earned === 450 && P.owed === 450, P);
r = await A('partner-payout', { email: 'dani@test.local', amount: '450', note: 'העברה' });
P = r.partners.find((x) => x.code === code);
check('a payout brings what is owed to 0', r.ok && P.paidOut === 450 && P.owed === 0, P);
r = await A('partner-set', { email: 'dani@test.local', active: '0' });
r = await call({ action: 'trial-code', name: 'מיכל אור', phone: '0547778888', email: 'michal@test.local', where: 'download', ref: code });
check('a stopped partner brings no new customers', !sd.trialLeads['michal@test.local'].ref);

// the list of candidates
r = await A('prospect-save', { name: 'מגנטים בצפון', phone: '0541234567', kind: 'מגנטים', city: 'חיפה', src: 'גוגל מפות' });
const pid = r.prospects && r.prospects[0] && r.prospects[0].id;
check('a candidate is added as new', r.ok && pid && r.prospects[0].status === 'new', r);
r = await A('prospect-save', { id: pid, name: 'מגנטים בצפון', phone: '0541234567', status: 'asked' });
check('marked as asked, with the date', r.prospects.find((x) => x.id === pid).status === 'asked' && !!r.prospects.find((x) => x.id === pid).askedAt);
r = await A('prospect-delete', { id: pid });
check('a candidate is deleted', r.ok && !r.prospects.find((x) => x.id === pid));
r = await call({ action: 'partner-list' });
check('the partners list is for the admin only', !r.ok, r);

// 📣 where registrations came from (v259)
r = await call({ action: 'trial-code', name: 'אבי שחר', phone: '0551234567', email: 'avi@test.local', where: 'download', src: 'Facebook' });
check('a registration keeps its source', sd.trialLeads['avi@test.local'].src === 'facebook', sd.trialLeads['avi@test.local']);
r = await call({ action: 'trial-code', name: 'אבי שחר', phone: '0551234567', email: 'avi@test.local', where: 'download', src: 'tiktok' });
check('the first source wins', sd.trialLeads['avi@test.local'].src === 'facebook');
r = await call({ action: 'trial-code', name: 'גל רון', phone: '0561234567', email: 'gal@test.local', where: 'download', src: '<script>' });
check('a bad source is ignored', !sd.trialLeads['gal@test.local'].src);
const ac = sd.trialLeads['avi@test.local'].code.plain;
r = await call({ action: 'trial-verify', email: 'avi@test.local', code: ac, machine: 'e'.repeat(32), agree: 'v1', version: '1.0.9' });
check('the licence keeps the source', r.ok && sd.licenses['avi@test.local'].src === 'facebook', sd.licenses['avi@test.local']);
await A('lic-pay', { email: 'avi@test.local', amount: '790', plan: 'year' });
r = await A('lic-list');
const fb = (r.sources || []).find((x) => x.src === 'facebook'), pt = (r.sources || []).find((x) => x.src === 'partner');
check('the admin sees facebook: 1 registration, 1 trial, 1 paying, 790', fb && fb.regs === 1 && fb.trials === 1 && fb.paying === 1 && fb.revenue === 790, r.sources);
check('a partner\'s customers count under "partner"', pt && pt.regs >= 1 && pt.paying === 1 && pt.revenue === 1500, pt);
check('the registration list shows the source', (r.leads || []).some((x) => x.email === 'avi@test.local' && x.src === 'facebook'));

// 📣 v260: the way to a customer per source (visits, video, registration) and the advertising spend
const V = 'abcdefgh1234';
await call({ action: 'track', ev: 'funnel', step: 'visit', src: 'facebook', vid: V });
await call({ action: 'track', ev: 'funnel', step: 'visit', src: 'facebook', vid: V });
await call({ action: 'track', ev: 'funnel', step: 'visit', src: 'facebook', vid: 'zzzzzzzz9999' });
await call({ action: 'track', ev: 'funnel', step: 'video', src: 'facebook', vid: V });
await call({ action: 'track', ev: 'funnel', step: 'hack', src: 'facebook', vid: V });
await call({ action: 'track', ev: 'funnel', step: 'visit', src: '<b>', vid: 'qqqqqqqq1111' });
r = await A('lic-list');
const ff = r.funnel && r.funnel.bySrc.find((x) => x.src === 'facebook'), fd = r.funnel && r.funnel.bySrc.find((x) => x.src === 'direct');
check('visits count each visitor once a day', ff && ff.d30.visit === 2 && ff.d30.video === 1 && !ff.d30.hack, ff);
check('a bad source counts as direct', fd && fd.d30.visit === 1, fd);
check('the days are listed', r.funnel.daily.length === 1 && r.funnel.daily[0].visit === 3, r.funnel.daily);
r = await A('ad-spend', { src: 'facebook', amount: '150', note: 'מודעה' });
check('ad spend is recorded', r.ok && r.adSpend.length === 1 && r.adSpend[0].amount === 150, r);
r = await A('ad-spend', { op: 'delete', id: r.adSpend[0].id });
check('and deleted', r.ok && r.adSpend.length === 0, r);
r = await call({ action: 'ad-spend', src: 'facebook', amount: '10' });
check('ad spend is for the admin only', !r.ok, r);

if (bad) { console.error(bad + ' failed'); process.exit(1); }
console.log('all partners tests passed');
