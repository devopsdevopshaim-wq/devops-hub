/* booth-monitor.html (v230): the photographer's monitor of the photo booth, in its own window on the computer's screen while the
   booth runs full screen on the guests' screen. It shows the camera live (the same camera the booth uses, 'fs-booth-cam'), what the
   booth is doing (the step, the countdown, the design), every photo taken and printed, and can start a photo or start over.
   It talks to the booth through BroadcastChannel('fs-booth') (js/booth.js). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var STEP = { cam: '📸 מחכה לצילום', style: '🎨 בוחרים עיצוב', check: '🧾 לפני ההדפסה', done: '✅ הודפס' };
  var n = { shots: 0, prints: 0, copies: 0 }, last = 0, shots = [];
  function ls(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function time(at) { return new Date(at || Date.now()).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  function log(t) { var li = document.createElement('li'); li.textContent = time() + ' · ' + t; var l = $('log'); l.insertBefore(li, l.firstChild); while (l.children.length > 60) l.removeChild(l.lastChild); }
  function nums() { $('n-shots').textContent = n.shots; $('n-prints').textContent = n.prints; $('n-copies').textContent = n.copies; }

  /* the camera, live (a camera can be open in two windows of the same program) */
  function cam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('nocam').hidden = false; return; }
    var id = ls('fs-booth-cam'), want = { width: { ideal: 1280 }, height: { ideal: 720 } }; if (id) want.deviceId = { exact: id };
    navigator.mediaDevices.getUserMedia({ video: want, audio: false }).catch(function () { return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); }).then(function (st) {
      var v = $('v'); v.srcObject = st; v.play().catch(function () {}); $('nocam').hidden = true;
      if (ls('fs-booth-mirror') !== '0') v.classList.add('mir');
      var tr = st.getVideoTracks()[0]; $('cam').textContent = '📷 ' + (tr && tr.label || 'מצלמה');
    }, function () { $('nocam').hidden = false; });
  }

  var ch = null; try { ch = new BroadcastChannel('fs-booth'); } catch (e) { ch = null; }
  if (!ch) { $('link').textContent = '⚠️ הדפדפן הזה לא מחובר לעמדה'; return; }
  function alive() { last = Date.now(); $('link').textContent = '🟢 מחובר לעמדה'; $('link').className = 'bm-live on'; }
  setInterval(function () { if (Date.now() - last > 20000) { $('link').textContent = '⚪ העמדה סגורה או לא פעילה'; $('link').className = 'bm-live'; ch.postMessage({ t: 'hello' }); } }, 5000);
  ch.onmessage = function (e) {
    var m = e.data || {}; alive();
    if (m.t === 'state') { $('step').textContent = m.on ? (STEP[m.step] || '—') : 'העמדה סגורה'; if (m.cam) $('cam').textContent = '📷 ' + m.cam; }
    else if (m.t === 'opened') { $('step').textContent = 'העמדה נפתחה'; log('העמדה נפתחה'); }
    else if (m.t === 'closed') { $('step').textContent = 'העמדה סגורה'; log('העמדה נסגרה'); }
    else if (m.t === 'step') { $('step').textContent = STEP[m.step] || m.step; }
    else if (m.t === 'count') { var c = $('count'); c.hidden = false; c.textContent = m.k; clearTimeout(c._t); c._t = setTimeout(function () { c.hidden = true; }, 1300); }
    else if (m.t === 'cam') { $('cam').textContent = m.none ? '📷 אין מצלמה בעמדה' : '📷 ' + (m.name || 'מצלמה') + (m.w ? ' · ' + m.w + '×' + m.h : ''); if (!m.none) log('מצלמה: ' + (m.name || '') + (m.w ? ' ' + m.w + '×' + m.h : '')); }
    else if (m.t === 'shot') { n.shots++; nums(); addShot(m); log('📸 צולמה תמונה'); }
    else if (m.t === 'design') { $('design').textContent = m.name || '—'; if (!m.busy) log((m.failed ? '⚠️ ' : '🎨 ') + m.name); if (m.thumb && shots[0]) { shots[0].img.src = m.thumb; shots[0].cap.textContent = time(shots[0].at) + ' · ' + m.name; } }
    else if (m.t === 'print') { n.prints++; n.copies += m.copies || 1; nums(); log('🖨️ להדפסה: ' + (m.copies || 1) + ' · ' + (m.design || '')); if (shots[0]) shots[0].el.classList.add('printed'); }
  };
  function addShot(m) {
    var box = $('shots'); if (box.querySelector('.bm-empty')) box.innerHTML = '';
    var f = document.createElement('figure'), img = document.createElement('img'), cap = document.createElement('figcaption');
    img.src = m.thumb; img.alt = 'תמונה מהעמדה'; cap.textContent = time(m.at); f.appendChild(img); f.appendChild(cap); box.insertBefore(f, box.firstChild);
    shots.unshift({ el: f, img: img, cap: cap, at: m.at }); if (shots.length > 40) { var o = shots.pop(); o.el.remove(); }
  }
  $('shoot').addEventListener('click', function () { ch.postMessage({ t: 'shoot' }); log('📸 צילום מהמוניטור'); });
  $('restart').addEventListener('click', function () { ch.postMessage({ t: 'restart' }); log('↺ העמדה להתחלה'); });
  ch.postMessage({ t: 'hello' }); cam(); nums();
})();
