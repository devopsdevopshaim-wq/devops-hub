/* חרט · ניהול רישיונות: הכניסה היא כניסת המנהל של השרת (account.js של פריים מגנטים), והפעולות הן ht-* בשרת. */
const FS = window.FS || {}, ACC = FS.account, LIC = FS.license;
const $ = (s) => document.querySelector(s);
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (iso) => iso ? new Date(iso).toLocaleDateString('he-IL') : '';
const when = (iso) => iso ? new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const ERR = { 'license-exists': 'למייל הזה כבר יש רישיון.', 'bad-email': 'המייל לא תקין.', 'not-found': 'הלקוח לא נמצא.', 'admin-only': 'רק בעל העסק.', 'signed-out': 'פג תוקף הכניסה. נכנסים שוב.', offline: 'אין חיבור לשרת.' };
const err = (r) => ERR[r && r.error] || (ACC && ACC.msg ? ACC.msg(r || {}) : 'שגיאה') || 'שגיאה';
let all = [];

const call = (action, data) => LIC.admin(action, data).then((r) => { if (r && r.error === 'signed-out') { ACC.logout(); show(); } return r || { ok: false }; });

function show() {
  const inside = ACC && ACC.isAdmin && ACC.isAdmin();
  $('#login').hidden = !!inside; $('#app').hidden = !inside; $('#out').hidden = !inside;
  if (!inside) ACC.form($('#loginBox'), { adminOnly: true, done: show });
  else load();
}

async function load() {
  const r = await call('ht-list');
  if (!r.ok) { $('#sum').textContent = err(r); return; }
  all = r.licenses || []; $('#tDays').value = (r.settings || {}).trialDays || 14;
  draw();
}

function draw() {
  const q = $('#q').value.trim().toLowerCase(), f = $('#f').value;
  const list = all.filter((L) => (!q || [L.email, L.name, L.phone, L.note, L.code].join(' ').toLowerCase().includes(q))
    && (f === 'all' || (f === 'license' && !L.trial) || (f === 'trial' && L.trial) || (f === 'off' && !L.live)));
  const lic = all.filter((L) => !L.trial), tri = all.filter((L) => L.trial);
  $('#sum').textContent = `${lic.length} רישיונות (${lic.filter((L) => L.live).length} פעילים) · ${tri.length} ניסיונות (${tri.filter((L) => L.live).length} בתוקף)`;
  $('#rows').innerHTML = list.map((L) => `<tr data-e="${h(L.email)}" class="${L.live ? '' : 'off'}">
    <td><b>${h(L.name || '—')}</b><small dir="ltr">${h(L.email)}</small>${L.phone ? `<small dir="ltr">${h(L.phone)}</small>` : ''}${L.note ? `<small>${h(L.note)}</small>` : ''}</td>
    <td><span class="pill ${L.live ? (L.trial ? 'trial' : '') : 'off'}">${L.trial ? 'ניסיון' : 'רישיון'}${L.active ? (L.live ? '' : ' · פג') : ' · בוטל'}</span></td>
    <td class="code">${h(L.code || '—')}</td>
    <td>${L.machines} / ${L.seats}</td>
    <td>${L.until ? day(L.until) : 'לתמיד'}</td>
    <td>${when(L.lastSeen)}${L.version ? `<small>גרסה ${h(L.version)} · ${h(L.platform)}</small>` : ''}
      ${(L.history || []).length ? `<details class="hist"><summary>היסטוריה</summary><ul>${L.history.map((x) => `<li>${when(x.at)} · ${h(x.what)}</li>`).join('')}</ul></details>` : ''}</td>
    <td><div class="acts">
      ${L.trial ? `<button class="btn small primary" data-a="sell" data-tip="יוצר רישיון ושולח קוד ללקוח. המחשב של הניסיון נשאר מופעל.">הפיכה לרישיון</button><button class="btn small" data-a="extend" data-tip="מאריך את הניסיון עד תאריך שבוחרים.">הארכה</button>` :
        `<button class="btn small" data-a="resend" data-tip="קוד חדש נשלח ללקוח במייל. הקוד הישן מפסיק לעבוד וכל המחשבים צריכים להפעיל מחדש.">קוד חדש</button><button class="btn small" data-a="seats" data-tip="כמה מחשבים מותר להפעיל עם הקוד.">מחשבים</button><button class="btn small" data-a="exp" data-tip="תאריך סיום, או ריק לרישיון לתמיד.">תוקף</button>`}
      <button class="btn small" data-a="release" data-tip="מנתק את כל המחשבים. הלקוח מפעיל שוב עם הקוד במחשב החדש.">שחרור מחשבים</button>
      <button class="btn small" data-a="${L.active ? 'off' : 'on'}">${L.active ? 'ביטול' : 'הפעלה מחדש'}</button>
      <button class="btn small danger" data-a="del">מחיקה</button></div></td></tr>`).join('') || '<tr><td colspan="7" class="muted">אין לקוחות עדיין.</td></tr>';
}

$('#rows').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const email = b.closest('tr').dataset.e, L = all.find((x) => x.email === email), a = b.dataset.a;
  let r;
  if (a === 'sell') { const seats = prompt('כמה מחשבים?', '1'); if (seats === null) return; r = await call('ht-create', { email, seats }); }
  if (a === 'extend') { const d = prompt('להאריך את הניסיון עד (YYYY-MM-DD):', new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)); if (!d) return; r = await call('ht-set', { email, expires: d }); }
  if (a === 'resend') { if (!confirm(`לשלוח ל-${email} קוד חדש? הקוד הישן יפסיק לעבוד.`)) return; r = await call('ht-rotate', { email }); }
  if (a === 'seats') { const s = prompt('כמה מחשבים מותר?', String(L.seats)); if (s === null) return; r = await call('ht-set', { email, seats: s }); }
  if (a === 'exp') { const d = prompt('בתוקף עד (YYYY-MM-DD), או ריק לתמיד:', L.until ? L.until.slice(0, 10) : ''); if (d === null) return; r = await call('ht-set', { email, expires: d.trim() }); }
  if (a === 'release') { if (!confirm(`לנתק את כל המחשבים של ${email}?`)) return; r = await call('ht-release', { email }); }
  if (a === 'off' || a === 'on') { if (a === 'off' && !confirm(`לבטל את הרישיון של ${email}? התוכנה אצלו תחזור למצב צפייה.`)) return; r = await call('ht-set', { email, active: a === 'on' ? '1' : '0' }); }
  if (a === 'del') { if (!confirm(`למחוק את ${email} לגמרי? אי אפשר לבטל.`)) return; r = await call('ht-delete', { email }); }
  if (!r) return;
  if (!r.ok) return alert(err(r));
  all = r.licenses || all; draw();
});

$('#nGo').addEventListener('click', async () => {
  const m = $('#nMsg'), email = $('#nEmail').value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { m.className = 'msg bad'; m.textContent = ERR['bad-email']; return; }
  $('#nGo').disabled = true;
  const r = await call('ht-create', { email, name: $('#nName').value.trim(), phone: $('#nPhone').value.trim(), seats: $('#nSeats').value, expires: $('#nExp').value, note: $('#nNote').value.trim(), send: $('#nSend').checked ? '1' : '0' });
  $('#nGo').disabled = false;
  if (!r.ok) { m.className = 'msg bad'; m.textContent = err(r); return; }
  m.className = 'msg good'; m.textContent = `נוצר: ${r.license.code}${$('#nSend').checked ? ' · נשלח במייל ל-' + email : ''}`;
  ['#nEmail', '#nName', '#nPhone', '#nExp', '#nNote'].forEach((s) => ($(s).value = '')); $('#nSeats').value = 1;
  all = r.licenses || all; draw();
});
$('#q').addEventListener('input', draw); $('#f').addEventListener('change', draw); $('#reload').addEventListener('click', load);
$('#tSave').addEventListener('click', async () => { const r = await call('ht-settings', { trialDays: $('#tDays').value }); if (r.ok) { $('#tDays').value = r.settings.trialDays; alert('נשמר: ' + r.settings.trialDays + ' ימי ניסיון ללקוחות חדשים.'); } else alert(err(r)); });
$('#out').addEventListener('click', () => { ACC.logout(); show(); });

if (!ACC || !LIC) document.querySelector('.adm-main').innerHTML = '<div class="adm-card">לא ניתן לטעון את מודול הכניסה.</div>';
else show();
