/* 🛑 v298: closing the program cancels every page it sent to print that has not come out yet (owner). Works with the installed
   desktop program (FSDesktop.print queue and clear, built with v127 or later), so no new installer is needed.
   - Only a printer this run sent something to is looked at; nothing sent, nothing to wait for.
   - The rest of a job still being sent is stopped (FS.printStopped), and the sheet on its way is waited for, then removed too.
   - The jobs are known by their document name, "Frame Studio" (main.js names the sheets so; the page takes this title while a
     web page print goes out). Windows' own clearing empties the whole queue, so when pages of another program wait there too
     the owner is asked, and with no answer they stay.
   - A page the printer has already taken in still comes out: no program can call it back.
   autosave.js calls FS.cancelPrints() before it lets the window close. */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {}, NAME = 'Frame Studio', CAP = 14000;
  var used = {}, anyPrinter = false, flying = [], stopped = false, title = null;
  var P = function () { var p = window.FSDesktop && FSDesktop.print; return p && p.queue && p.clear ? p : null; };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  function named() { if (P() && title === null) { title = document.title; document.title = NAME; } }
  function unnamed() { if (title !== null) { document.title = title; title = null; } }
  FS.printStopped = function () { return stopped; };
  /* every send to a printer goes through here: send() returns the promise of FSDesktop.print.sheet or .run */
  FS.printSend = function (dev, send) {
    if (stopped) return Promise.resolve({ ok: false, reason: 'stopped', stopped: true });
    used[dev] = 1; named();
    var pr = Promise.resolve().then(send), end = function () { var i = flying.indexOf(pr); if (i >= 0) flying.splice(i, 1); if (!flying.length) unnamed(); };
    flying.push(pr); pr.then(end, end);
    return pr;
  };
  /* Windows' own print window: the printer chosen there is not told, so all of them are looked at */
  window.addEventListener('beforeprint', function () { if (!flying.length) { anyPrinter = true; named(); } });
  window.addEventListener('afterprint', function () { if (!flying.length) unnamed(); });

  function ask(dev, n) {
    return new Promise(function (ok) {
      if (!FS.dialog) return ok(false);
      var b = FS.dialog('🖨️ בתור יש גם דפים של תוכנה אחרת', '<p>במדפסת <b>' + FS.esc(dev) + '</b> ממתינים גם ' + n + ' דפים שלא נשלחו מכאן. ביטול ההדפסה יבטל גם אותם.</p>' +
        '<div class="row2"><button class="btn" id="pc-all">לבטל את כולם</button><button class="btn ghost" id="pc-keep">להשאיר את התור</button></div>');
      var dlg = b.closest && b.closest('dialog'), end = function (v) { if (dlg) dlg.removeEventListener('close', shut); if (FS.closeDialog) FS.closeDialog(); ok(v); }, shut = function () { end(false); };
      b.querySelector('#pc-all').addEventListener('click', function () { end(true); });
      b.querySelector('#pc-keep').addEventListener('click', function () { end(false); });
      if (dlg) dlg.addEventListener('close', shut);
    });
  }
  var asking = Promise.resolve();   /* one question at a time */
  function clean(dev, pass) {
    var p = P();
    return p.queue(dev).then(function (q) {
      var jobs = (q && q.jobs || []).filter(function (j) { return !/delet/i.test(j.status); });
      var mine = jobs.filter(function (j) { return j.name === NAME; }).length, other = jobs.length - mine;
      if (!jobs.length || !mine && !used[dev]) return;
      var go = other ? (asking = asking.then(function () { return ask(dev, other); })) : Promise.resolve(true);
      return go.then(function (yes) { if (yes) return p.clear(dev).then(function () { if (!pass) return clean(dev, 1); }); });
    }).catch(function () { /* a printer that does not answer does not hold the close */ });
  }
  FS.cancelPrints = function () {
    var p = P(); if (!p || !anyPrinter && !Object.keys(used).length) return Promise.resolve();
    stopped = true;
    if (FS.busy) FS.busy('🛑 מבטל דפים שעוד לא הודפסו…');
    var work = Promise.race([Promise.all(flying.map(function (f) { return f.catch(function () {}); })), wait(7000)])
      .then(function () { return anyPrinter && p.printers ? p.printers().then(function (l) { return l.map(function (x) { return x.name; }).filter(function (n) { return used[n] || !/pdf|xps|onenote|fax/i.test(n); }); }, function () { return Object.keys(used); }) : Object.keys(used); })
      .then(function (list) { if (FS.busy) FS.busy(); return Promise.all(list.slice(0, 8).map(function (d) { return clean(d, 0); })); });
    return Promise.race([work, wait(CAP)]).then(function () {
      if (FS.busy) FS.busy();
      /* still here (the owner chose to stay): printing works again */
      setTimeout(function () { stopped = false; }, 1500);
    });
  };
})();
