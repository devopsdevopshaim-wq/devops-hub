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
})();
