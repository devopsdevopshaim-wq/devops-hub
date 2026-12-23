// 📞 v277: the free trial (trial-code / trial-verify) takes Israeli numbers as before and, from abroad, numbers in
// international form (+39…, 0090…). Run against the generated handler (node build.mjs first) with a state of its own.
import * as nodeCrypto from 'node:crypto';
import handle from '../src/gen/handle.mjs';

let bad = 0;
const check = (n, ok, x) => { if (!ok) { bad++; console.error('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } else console.log('ok  ', n); };
const sd = {};
const requireShim = (m) => { if (m === 'crypto') return nodeCrypto; throw new Error('module not allowed: ' + m); };
let ip = 1, last = null;
async function call(body, fixedIp) {
  const ctx = { $json: { body, headers: { 'x-forwarded-for': fixedIp || ('10.2.0.' + (ip++ % 200)), 'user-agent': 'test' } }, $getWorkflowStaticData: () => sd, require: requireShim, $: () => ({ first: () => ({ json: {} }), all: () => [] }), ENV: {}, helpers: {} };
  const r = (await handle(ctx))[0].json; last = r; return r.body || r;
}
await call({ action: 'health' });
let n = 0;
const ask = (phone) => call({ action: 'trial-code', name: 'Test Person', email: 'p' + (++n) + '@test.local', phone, where: 'app' });
const stored = () => sd.trialLeads['p' + n + '@test.local'].phone;

// Israeli numbers: unchanged
for (const [p, want] of [['050-1234567', '0501234567'], ['+972 50 123 4567', '0501234567'], ['00972501234567', '0501234567'], ['03-1234567', '031234567']]) {
  const r = await ask(p); check('Israeli ' + p + ' is taken as ' + want, r.ok && stored() === want, [r, sd.trialLeads['p' + n + '@test.local']]);
}
// from abroad, international form
for (const [p, want] of [['+39 333 123 4567', '+393331234567'], ['+90 532 123 45 67', '+905321234567'], ['0090 532 123 45 67', '+905321234567'], ['+7 912 345-67-89', '+79123456789'], ['+1 (212) 555-0199', '+12125550199'], ['+44 7700 900123', '+447700900123']]) {
  const r = await ask(p); check('abroad ' + p + ' is taken as ' + want, r.ok && stored() === want, r);
}
// refused
for (const p of ['', '12345', '+12', '+0 123 456 789', '+39 1234567890123456', 'abc']) {
  const r = await ask(p); check('refused: "' + p + '"', !r.ok && r.error === 'bad-details', r);
}
// one trial per phone also holds for a number from abroad
const verify = async (e, mach, fixedIp) => {
  const code = sd.trialLeads[e].code.plain;
  return call({ action: 'trial-verify', email: e, code, machine: mach, agree: 'v1', platform: 'win' }, fixedIp);
};
await call({ action: 'trial-code', name: 'First Abroad', email: 'a1@test.local', phone: '+39 333 765 4321', where: 'app' });
let r = await verify('a1@test.local', 'a'.repeat(32), '10.3.0.1');
check('a trial from abroad starts', r.ok, r);
await call({ action: 'trial-code', name: 'Second Abroad', email: 'a2@test.local', phone: '0039 333 765 4321', where: 'app' });
r = await verify('a2@test.local', 'b'.repeat(32), '10.3.0.2');
check('the same number written another way gets no second trial', !r.ok && r.error === 'trial-used' && r.why === 'phone', r);

console.log(bad ? bad + ' trial-phone test(s) FAILED' : 'all trial-phone tests passed'); process.exit(bad ? 1 : 0);
