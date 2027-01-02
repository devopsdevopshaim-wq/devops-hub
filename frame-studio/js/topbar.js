/* v252: one top row in the workspace. The owner: "לאחד עם לחצנים שיהיה נוח". The buttons that other parts of the program add to
   the workspace's actions (.mt-acts: help, the film, light, dark, look, commands, folder, install…) went to a second row of their
   own. Now only what is used all the time stays in the row (📂 photos, 💾 save, 📤 send, the plan, ⬆️ update); the rest goes into
   one "⋯ עוד" menu, which lists them with their own names and keeps working as before (the same buttons, moved). */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {};
  var KEEP = '#as-btn, #send-btn, #plan-pill, .upd-new, .mt-more, label.mt-btn';
  function setup() {
    var acts = document.querySelector('#mt .mt-acts'); if (!acts) return setTimeout(setup, 800);
    if (acts.querySelector('.mt-more')) return;
    var box = document.createElement('div'); box.className = 'mt-more';
    box.innerHTML = '<button type="button" class="mt-btn" id="mt-more-btn" aria-haspopup="true" aria-expanded="false" title="עוד פעולות">⋯ עוד</button><div class="mt-more-pop" role="menu" hidden></div>';
    acts.appendChild(box);
    var btn = box.querySelector('#mt-more-btn'), pop = box.querySelector('.mt-more-pop');
    /* v254: the menu opened behind the size bar below the top row (the top row is its own layer, blur behind it) and on a phone
       the top row cuts what sticks out. So the open menu lives straight in the workspace and is placed under the button. */
    var host = document.getElementById('mt') || document.body; host.appendChild(pop);
    function place() {
      var r = btn.getBoundingClientRect(), w = pop.offsetWidth || 240;
      var left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      pop.style.left = left + 'px'; pop.style.top = (r.bottom + 6) + 'px';
      pop.style.maxHeight = Math.max(160, window.innerHeight - r.bottom - 16) + 'px';
    }
    function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) place(); });
    window.addEventListener('resize', function () { if (!pop.hidden) place(); });
    pop.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(close, 0); });
    document.addEventListener('click', function (e) { if (!box.contains(e.target) && !pop.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    function tidy() {
      Array.prototype.slice.call(acts.children).forEach(function (el) { if (el.matches && !el.matches(KEEP)) pop.appendChild(el); });
      if (acts.lastElementChild !== box) acts.appendChild(box);   /* "⋯ עוד" always last (only when it is not: a move is itself a change the observer sees) */
      var empty = !pop.children.length; if (box.hidden !== empty) box.hidden = empty;
    }
    new MutationObserver(tidy).observe(acts, { childList: true });
    tidy();
  }
  setup();

  /* v257: send, save and photos in the main row too ("תכניס גם את שורת שליחה, שמירה ותמונות לשורה הראשית"). The words of these
     buttons go into a span.mt-lbl, so on a narrower screen (mate.css) the row keeps the icons, and the name stays in the tooltip.
     Re-done when a button changes its own text (the save button counts, the look button flips). */
  var LBL = '#mt .mt-acts > .mt-btn, #mt .mt-acts > button, #mt .mt-more > .mt-btn, #mt-switch button, #mt-qprint, #mt .mt-top .mt-sub button, #mt-undo';
  var EMO = /^((?:\p{Extended_Pictographic}|\uFE0F|\u200D|\u22EF|\u21B6|\u21B7)+\s*)/u;
  function label() {
    Array.prototype.forEach.call(document.querySelectorAll(LBL), function (b) {
      if (!b.title) b.title = b.textContent.trim();
      Array.prototype.slice.call(b.childNodes).forEach(function (n) {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
        var v = n.nodeValue, m = EMO.exec(v.trim()), lead = m ? m[1] : '', rest = v.trim().slice(lead.length);
        if (!rest) return;
        var sp = document.createElement('span'); sp.className = 'mt-lbl'; sp.textContent = rest;
        if (lead) b.insertBefore(document.createTextNode(lead), n);
        b.replaceChild(sp, n);
      });
    });
  }
  function watch() {
    var top = document.querySelector('#mt .mt-top'); if (!top) return setTimeout(watch, 800);
    var t = 0; new MutationObserver(function () { clearTimeout(t); t = setTimeout(label, 60); }).observe(top, { childList: true, subtree: true, characterData: true });
    var sw = document.getElementById('mt-switch'); if (sw) new MutationObserver(function () { clearTimeout(t); t = setTimeout(label, 60); }).observe(sw, { childList: true, subtree: true, characterData: true });
    label(); setTimeout(label, 2500); setTimeout(label, 6000);
  }
  watch();

  /* v258: the main screen's row (📐 גודל, 📁 תמונות, 🧾 הדפסים, 🏷️ פרטי העסק, 🧮 כמה להדפיס?) moves into the main row too ("תכניס גם
     את שורת גודל ותמונות לשורה הראשית"). The same element moves, so its buttons keep working; it shows only on the main screen.
     Its "ערוך תמונה / עיצוב / הדפסה" are the main row's own tabs, so they are hidden there. */
  function subUp() {
    var top = document.querySelector('#mt .mt-top'), main = document.querySelector('#mt .mt-view[data-view="main"]'), sub = main && main.querySelector(':scope > .mt-sub');
    if (!top || !main) return setTimeout(subUp, 800);
    if (!sub) return;
    /* v261 📱 on a phone (up to 700 px) the row stays in its screen: the top there is one slim row and the screens are at the bottom */
    var narrow = window.matchMedia ? window.matchMedia('(max-width: 700px)') : { matches: false };
    var put = function () {
      var tabs = top.querySelector('.mt-tabs');
      if (narrow.matches) { if (sub.parentNode !== main) main.insertBefore(sub, main.firstChild); sub.classList.remove('mt-sub-top'); sub.hidden = false; return; }
      if (sub.parentNode !== top) { if (tabs && tabs.nextSibling) top.insertBefore(sub, tabs.nextSibling); else top.appendChild(sub); }
      sub.classList.add('mt-sub-top'); sync();
    };
    var sync = function () { if (narrow.matches) return; var off = main.hidden; if (sub.hidden !== off) sub.hidden = off; };
    new MutationObserver(sync).observe(main, { attributes: true, attributeFilter: ['hidden'] });
    if (narrow.addEventListener) narrow.addEventListener('change', put); else if (narrow.addListener) narrow.addListener(put);
    put();
    label();
  }
  subUp();
})();
