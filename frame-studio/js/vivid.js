/* v306: the movement of the living look (css/vivid.css): the home pictures are laid down one after the other when the home screen
   opens (after the opening film has gone), a light follows the mouse over a picture, and a tab answers the press with light. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS) return;
  var still = function () { return document.documentElement.classList.contains('fs-lite') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var home = document.getElementById('fs-home'), T = 0;
  function play() { if (!home || home.hidden || still()) return; home.classList.remove('vv-play'); void home.offsetWidth; home.classList.add('vv-play'); clearTimeout(T); T = setTimeout(function () { home.classList.remove('vv-play'); }, 1500); }
  function busy() { var s = document.getElementById('op-splash'); return !!(s && s.isConnected && !s.classList.contains('op-out') && getComputedStyle(s).display !== 'none'); }
  FS.homeIn = function () { if (!busy()) return play(); var n = 0, w = setInterval(function () { if (!busy() || ++n > 80) { clearInterval(w); play(); } }, 120); };
  if (home) {
    Array.prototype.forEach.call(home.querySelectorAll('.hm-tile'), function (t, i) { t.style.setProperty('--i', i); t.style.setProperty('--r', [4, -3, 5, -4, 3, -5, 4, -2, 3][i % 9] + 'deg'); });
    home.addEventListener('pointermove', function (e) { var t = e.target.closest('.hm-tile'); if (!t || still()) return; var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
    FS.homeIn();
  }
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('#mt .mt-tabs button, #fs-modebar button, .tools button[role=tab]'); if (!b || still()) return;
    var r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'vv-rip'; s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px'; b.appendChild(s); setTimeout(function () { s.remove(); }, 650);
  });
})();
