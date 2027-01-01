/* 🗂️ Open tabs (v311): a bar at the bottom with everything that is open (photos, the big editor, the film, strips, QR), so the
   owner moves between them without closing anything. What runs in one goes on while another is on the screen, and the bar shows
   its time; when it ends, a note says how long it took. The guests' booth is not a tab: it takes the whole screen. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.mate || !FS.busy) return;
  var DEF = { work: ['magnets', 'עריכת תמונות'], designer: ['designer', 'עורך מוגדל'], clip: ['clip', 'סרטון לאירוע'], strips: ['strips', 'סטריפים 7.5×20'], qr: ['qr', 'QR לאפליקציה'] };
  var list = ['work'], J = {}, wins = {}, bar = document.createElement('nav'), took = document.createElement('div'), tookT = 0;
  bar.id = 'fs-tabs'; bar.setAttribute('dir', 'rtl'); bar.setAttribute('aria-label', 'לשוניות פתוחות');
  took.id = 'fs-took'; took.setAttribute('role', 'status'); took.setAttribute('dir', 'rtl'); took.hidden = true; took.addEventListener('click', function () { took.hidden = true; });
  document.body.appendChild(bar); document.body.appendChild(took);

  function on(k) { return k === 'designer' ? FS.designer && FS.designer.isOn() : k === 'clip' ? FS.clip && FS.clip.isOn() : !!wins[k] && !wins[k].hidden; }
  function cur() { return Object.keys(DEF).filter(function (k) { return k !== 'work' && on(k); })[0] || (document.body.classList.contains('hm-on') ? 'home' : 'work'); }
  /* everything that lies over the workspace steps back, and keeps running */
  function clear(but) {
    if (but !== 'designer' && on('designer')) FS.designer.close();
    if (but !== 'clip' && on('clip')) FS.clip.close();
    Object.keys(wins).forEach(function (k) { if (k !== but) wins[k].hidden = true; });
  }
  function come(k) { clear(k); if (list.indexOf(k) < 0) list.push(k); draw(); }
  function go(k) {
    if (k === 'home') { clear(); FS.home.show(); }
    else if (k === 'work') { clear(); FS.home.hide(); if (!FS.home.mode()) FS.home.go('magnets'); }
    else if (k === 'designer') FS.designer.open();
    else if (k === 'clip') FS.clip.open();
    else if (wins[k]) { come(k); FS.home.hide(); wins[k].hidden = false; if (wins[k].again) wins[k].again(); }
    draw();
  }
  function drop(k) {
    if (J[k] && J[k].run) return FS.toast('העבודה עדיין רצה. אפשר לעבור ללשונית אחרת, והיא תמשיך.', 4000);
    var was = cur() === k; list = list.filter(function (x) { return x !== k; }); if (was) go('work'); else draw();
  }
  /* a window of its own in the page (strips, QR). again: what to refresh when the owner comes back to it */
  FS.win = function (k, title, html, again) {
    var w = wins[k]; if (!w) { w = wins[k] = document.createElement('section'); w.className = 'fs-win'; w.id = 'fs-win-' + k; w.setAttribute('dir', 'rtl'); w.tabIndex = -1; document.body.appendChild(w); }
    w.innerHTML = '<div class="fs-win-in"><h2></h2><div class="fs-win-b"></div></div>'; w.querySelector('h2').textContent = title; w.setAttribute('aria-label', title);
    w.lastChild.lastChild.innerHTML = html; w.again = again || null; come(k); FS.home.hide(); w.hidden = false; w.focus({ preventScroll: true }); draw(); return w.lastChild.lastChild;
  };

  /* ---------- what is running, and for how long ---------- */
  function mmss(ms) { var s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function start(k) { var j = J[k]; if (!j || !j.run) { j = J[k] = { run: true, t0: Date.now(), n: 0 }; } j.end = 0; return j; }
  function tell(k, j) {
    var ms = j.end - j.t0; if (ms < 3000) { delete J[k]; return; }
    j.took = mmss(ms);
    var one = j.n > 1 ? Math.max(1, Math.round(ms / 1000 / j.n)) : 0, s = Math.round(ms / 1000);
    took.innerHTML = '⏱️ <b>' + DEF[k][1] + '</b> <span>' + (j.stop ? 'נעצר אחרי' : 'הסתיים תוך') + '</span> <b>' + (s < 60 ? s : j.took) + '</b> <span>' + (s < 60 ? 'שניות' : 'דקות') + '</span>' + (one ? '<small><span>בממוצע לתמונה:</span> ' + one + ' <span>שניות</span></small>' : '');
    took.hidden = false; clearTimeout(tookT); tookT = setTimeout(function () { took.hidden = true; }, 12000);
  }
  /* the workspace says so itself. A sign that closes and opens again at once is the same work (as in the clock of ui.js) */
  var busy0 = FS.busy, lit = false;
  FS.busy = function (msg, stop) {
    lit = !!msg;
    if (msg) { var j = start('work'), m = /(\d+) מתוך (\d+)/.exec(msg); if (m) j.n = Math.max(j.n, Number(m[2])); } else if (J.work && J.work.run && !J.work.end) J.work.end = Date.now();
    return busy0.call(FS, msg, typeof stop === 'function' ? function () { if (J.work) J.work.stop = true; stop(); } : stop);
  };
  FS.isBusy = function () { return lit; };
  /* something that adds pages waits for a run over the photos to end */
  FS.whenFree = function (fn) {
    if (!lit) return fn(); FS.toast('עיצוב התמונות עדיין רץ. זה יתבצע מיד כשהוא יסתיים.', 5000);
    var t = setInterval(function () { if (!lit && !(J.work && J.work.run)) { clearInterval(t); fn(); } }, 400);
  };
  function look(k) {
    try {
      var f = document.getElementById(k === 'clip' ? 'fs-clip' : 'fs-dz'), d = f && f.contentDocument, w = f && f.contentWindow; if (!d || !d.body) return null;
      if (k === 'clip') { var p = d.querySelector('#dlg[open] progress'); return p ? { pc: Math.round(p.value * 100) } : w.clipBusy && w.clipBusy() ? {} : null; }
      var b = d.getElementById('busy'), q = d.getElementById('ps-w'); return b && !b.hidden || q && !q.hidden && q.firstChild ? {} : null;
    } catch (e) { return null; }
  }
  setInterval(function () {
    ['clip', 'designer'].forEach(function (k) { var x = look(k); if (x) { start(k).pc = x.pc; } else if (J[k] && J[k].run && !J[k].end) J[k].end = Date.now(); });
    Object.keys(J).forEach(function (k) { var j = J[k]; if (j.run && j.end && Date.now() - j.end > 1200) { j.run = false; tell(k, j); } });
    draw();
  }, 500);

  /* ---------- the bar ---------- */
  var was = '';
  function draw() {
    var c = cur(), many = list.length > 1 || Object.keys(J).some(function (k) { return J[k].run; });
    document.documentElement.classList.toggle('tabs-many', many);
    var sig = c + list.join() + Object.keys(J).map(function (k) { return k + (J[k].run ? 1 : 0) + (J[k].took || ''); }).join();
    if (sig !== was) {
      was = sig; var f = document.activeElement && bar.contains(document.activeElement) && document.activeElement.dataset.k;
      bar.innerHTML = '<button type="button" class="tb-t tb-h' + (c === 'home' ? ' on' : '') + '" data-k="home">' + FS.modeIcon('home') + '<span>ראשי</span></button>' + list.map(function (k) {
        var j = J[k] || {};
        return '<span class="tb-w' + (c === k ? ' on' : '') + (j.run ? ' run' : '') + '"><button type="button" class="tb-t" data-k="' + k + '"' + (c === k ? ' aria-current="page"' : '') + '>' + (j.run ? '<i class="tb-sp"></i>' : FS.modeIcon(DEF[k][0])) + '<span>' + DEF[k][1] + '</span><em>' + (j.run ? '' : j.took ? '✓ ' + j.took : '') + '</em></button>' + (k === 'work' ? '' : '<button type="button" class="tb-x" data-x="' + k + '" title="סגירת הלשונית" aria-label="סגירת הלשונית">✕</button>') + '</span>';
      }).join('');
      var at = bar.querySelector('.on'); if (at && bar.scrollWidth > bar.clientWidth) at.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (f) { var b = bar.querySelector('[data-k="' + f + '"]'); if (b) b.focus(); }
    }
    list.forEach(function (k) { var j = J[k]; if (j && j.run) { var e = bar.querySelector('[data-k="' + k + '"] em'); if (e) e.textContent = mmss(Date.now() - j.t0) + (j.pc >= 0 ? ' · ' + j.pc + '%' : ''); } });
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-k],[data-x]'); if (!b) return; if (b.dataset.x) drop(b.dataset.x); else go(b.dataset.k); });
  FS.tabs = { go: go, come: come, draw: draw, cur: cur, clear: clear, list: function () { return list.slice(); } };
  document.documentElement.classList.add('tabs-on');
})();
