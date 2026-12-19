/* ☀️ The ivory look (css/ivory.css): white with gold touches, the program's default; the ☀️/🌙 button beside "🪶 קליל"
   switches to the night look and back (remembered). html.fs-ivory; FS.ivory(on) */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {}, K = 'fs-ivory';
  function get() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(K, v ? '1' : '0'); } catch (e) { /* private mode */ } }
  var on = get() !== '0';
  /* v251: 🌿 the light, quiet look (css/air.css) on top of the white one; 'fs-air' = '1' */
  var air = (function () { try { return localStorage.getItem('fs-air') === '1'; } catch (e) { return false; } })();
  FS.air = function (v) { air = !!v; try { localStorage.setItem('fs-air', air ? '1' : '0'); } catch (e) { /* private mode */ } if (air) on = true, set(true); apply(); };
  function apply() {
    document.documentElement.classList.toggle('fs-ivory', on);
    document.documentElement.classList.toggle('fs-air', on && air);
    var ab = document.getElementById('air-btn'); if (ab) { ab.textContent = on && air ? '✨ מראה זהב' : '🌿 מראה קליל'; ab.title = on && air ? 'חזרה למראה הלבן־זהב' : 'מראה לבן ונקי: פחות צבע ופחות צללים'; }
    var b = document.getElementById('ivory-btn'); if (b) { b.textContent = on ? '🌙 כהה' : '☀️ בהיר'; b.title = on ? 'מעבר למראה כהה' : 'מעבר למראה בהיר (לבן וזהב)'; }
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', on ? '#FBF8F2' : '#0F0F11');
  }
  FS.ivory = function (v) { on = !!v; set(on); apply(); };
  apply();
  function button() {
    var host = document.querySelector('#mt .mt-acts'); if (!host) return setTimeout(button, 1500);
    if (document.getElementById('ivory-btn')) return;
    var b = document.createElement('button'); b.id = 'ivory-btn'; b.type = 'button'; b.className = 'mt-btn';
    b.addEventListener('click', function () { FS.ivory(!on); });
    host.appendChild(b);
    var a = document.createElement('button'); a.id = 'air-btn'; a.type = 'button'; a.className = 'mt-btn';
    a.addEventListener('click', function () { FS.air(!(on && air)); });
    host.appendChild(a); apply();
  }
  setTimeout(button, 2300);
})();
