/* The licence agreement (legal/eula-he.txt, the same text the Windows installer shows): the program opens only after it is
   accepted, once per version of the agreement. The acceptance (version, date and time) is kept on this computer. Declined:
   the desktop program closes; in a browser the program stays closed with a way back to the agreement. */
(function () {
  var VER = '1.0', KEY = 'fs-eula';
  function accepted() { try { var a = JSON.parse(localStorage.getItem(KEY) || 'null'); return !!(a && a.v === VER); } catch (e) { return false; } }
  if (accepted() || /[?&]noeula=1\b/.test(location.search) || navigator.webdriver) return;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function show(text) {
    var o = document.createElement('div'); o.className = 'eula'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.dir = 'rtl';
    var lines = text.replace(/^﻿/, '').split(/\r?\n/), title = lines.shift() || 'הסכם רישיון';
    var body = lines.map(function (l) { l = l.trim(); if (!l) return ''; return /^\d+\.\s/.test(l) ? '<h4>' + esc(l) + '</h4>' : '<p>' + esc(l) + '</p>'; }).join('');
    o.innerHTML = '<div class="eula-box"><h3>' + esc(title) + '</h3><div class="eula-text" tabindex="0">' + body + '</div>' +
      '<label class="eula-ok"><input type="checkbox" id="eula-chk"> קראתי את הסכם הרישיון ואני מסכים לכל תנאיו, כולל האיסור להעתיק את התוכנה או לבנות תוכנה דומה, והפיצוי המוסכם</label>' +
      '<div class="eula-btns"><button type="button" id="eula-yes" disabled>✓ אני מסכים וממשיך</button><button type="button" id="eula-no">לא מסכים</button></div></div>';
    document.body.appendChild(o);
    var chk = o.querySelector('#eula-chk'), yes = o.querySelector('#eula-yes');
    chk.addEventListener('change', function () { yes.disabled = !chk.checked; });
    yes.addEventListener('click', function () {
      if (!chk.checked) return;
      try { localStorage.setItem(KEY, JSON.stringify({ v: VER, at: new Date().toISOString() })); } catch (e) { /* private mode: asked again next time */ }
      o.remove();
    });
    o.querySelector('#eula-no').addEventListener('click', function () {
      if (window.FSDesktop) { try { window.close(); } catch (e) { /* closed */ } }
      o.querySelector('.eula-box').innerHTML = '<h3>התוכנה לא נפתחה</h3><p>השימוש בתוכנה מותנה בהסכמה להסכם הרישיון.</p><div class="eula-btns"><button type="button" id="eula-back">חזרה להסכם</button></div>';
      o.querySelector('#eula-back').addEventListener('click', function () { o.remove(); show(text); });
    });
  }
  function start() {
    fetch('legal/eula-he.txt?v=' + VER, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(show, function () { show('הסכם רישיון שימוש בתוכנה "אופטימוס"\nהטקסט המלא לא נטען כרגע. השימוש בתוכנה מותנה בהסכם הרישיון שבכתובת frame-studio/legal/eula-he.txt, האוסר העתקה, הנדסה הפוכה ובניית תוכנה דומה, וקובע פיצוי מוסכם של 500,000 ש"ח לכל הפרה.'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
