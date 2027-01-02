/* 👁️ Sorting by the eyes (the owner, v299): of the photos that are loaded, only the ones where the people in front have their
   eyes open and look at the camera stay in the program. Everything runs on this computer, no photo leaves it.
   1. the faces, at every size (FS.findFaces: the whole photo and overlapping parts);
   2. each face is cut out of the original and enlarged; its 478 points give the head's direction and where the iris stands;
   3. each eye goes to a small network that knows one thing, open or closed (OCEC, models/ocec-eyes.onnx).
   A face that is not clearly good is looked at a second time, closer, mirrored and with other cuts, and the two looks are
   averaged. What is still in doubt is never removed: it stays, marked, for the owner to decide. The files on the computer are
   never touched, and what was removed can be brought back until the program is closed. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.findFaces || !FS.ortSession) return;
  var MODEL = 'models/ocec-eyes.onnx';
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function cut(im, cx, cy, s, n, flip) {
    var c = FS.canvas(n, n), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; if (flip) { x.translate(n, 0); x.scale(-1, 1); }
    x.drawImage(im, cx - s / 2, cy - s / 2, s, s, 0, 0, n, n); return c;
  }
  /* the eyes of a face cut, each as 40 x 24 pixels: how open (0 to 1), averaged over a few cuts */
  function opens(c, P, zooms) {
    var E = [[33, 133], [263, 362]], n = E.length * zooms.length, X = new Float32Array(n * 3 * 24 * 40), t = FS.canvas(40, 24), x = t.getContext('2d', { willReadFrequently: true }), k = 0; x.imageSmoothingQuality = 'high';
    E.forEach(function (e) {
      var a = P[e[0]], b = P[e[1]], w0 = Math.max(dist(a, b), dist(P[33], P[263]) * 0.26), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = Math.atan2(P[263].y - P[33].y, P[263].x - P[33].x);
      zooms.forEach(function (z) {
        var w = w0 * z, s = 40 / w; x.setTransform(1, 0, 0, 1, 0, 0); x.translate(20, 12); x.scale(s, s); x.rotate(-r); x.translate(-cx, -cy); x.drawImage(c, 0, 0);
        var d = x.getImageData(0, 0, 40, 24).data, o = k * 2880; for (var i = 0; i < 960; i++) { X[o + i] = d[i * 4] / 255; X[o + 960 + i] = d[i * 4 + 1] / 255; X[o + 1920 + i] = d[i * 4 + 2] / 255; } k++;
      });
    });
    return FS.ortSession(MODEL).then(function (s) { var f = {}; f[s.inputNames[0]] = new window.ort.Tensor('float32', X, [n, 3, 24, 40]); return s.run(f).then(function (r) { var v = r[s.outputNames[0]].data, m = zooms.length, a = 0, b = 0; for (var i = 0; i < m; i++) { a += v[i] / m; b += v[m + i] / m; } return [a, b]; }); });
  }
  function along(p, a, b) { var dx = b.x - a.x, dy = b.y - a.y; return ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy) - 0.5; }
  /* one look at a face: { open: [r, l], yaw, pitch, gx, down }, or null when no face is seen there. im: the picture, b: its box */
  function look(L, im, b, second) {
    var s = Math.max(b.w, b.h) * (second ? 1.55 : 1.95), c = cut(im, b.x + b.w / 2, b.y + b.h / 2, s, 640, second), r = L.detect(c), best = -1, bd = 1e9;
    (r.faceLandmarks || []).forEach(function (q, i) { var d = Math.hypot(q[1].x - 0.5, q[1].y - 0.55); if (d < bd) { bd = d; best = i; } }); if (best < 0 || bd > 0.3) return Promise.resolve(null);
    var P = r.faceLandmarks[best].map(function (p) { return { x: p.x * 640, y: p.y * 640, z: p.z * 640 }; }), B = {}; ((r.faceBlendshapes || [])[best] || { categories: [] }).categories.forEach(function (q) { B[q.categoryName] = q.score; });
    var sg = second ? -1 : 1, ax = Math.atan2(P[263].y - P[33].y, P[263].x - P[33].x), up = { x: P[10].x - P[152].x, y: P[10].y - P[152].y };
    return opens(c, P, second ? [1.05, 1.25, 1.5] : [1.1, 1.35]).then(function (o) {
      return { open: second ? [o[1], o[0]] : o, yaw: sg * Math.atan2(P[454].z - P[234].z, dist(P[454], P[234])) * 57.3, pitch: Math.atan2(P[152].z - P[10].z, Math.hypot(up.x, up.y)) * 57.3, roll: sg * ax * 57.3,
        gx: sg * (along(P[468], P[33], P[133]) + along(P[473], P[362], P[263])) / 2, down: ((B.eyeLookDownLeft || 0) + (B.eyeLookDownRight || 0)) / 2, up: ((B.eyeLookUpLeft || 0) + (B.eyeLookUpRight || 0)) / 2,
        blink: Math.min(B.eyeBlinkLeft || 0, B.eyeBlinkRight || 0), smile: Math.max(B.mouthSmileLeft || 0, B.mouthSmileRight || 0), lids: [dist(P[159], P[145]) / dist(P[33], P[133]), dist(P[386], P[374]) / dist(P[362], P[263])], px: dist(P[33], P[263]) * s / 640 };
    });
  }
  /* what one or two looks at a face say: 'good', 'closed', 'away' or 'doubt'. A camera-facing look: the iris stands against the turn of
     the head (half a hundredth of the eye's width for each degree), and the lids lower as the head tips back. Measured on 122
     labelled pictures and on eyes closed and turned by degrees. */
  function say(m) {
    var a = Math.abs(m.yaw), n = m.yaw > 0 ? 0 : 1, o = a > 28 ? m.open[n] * 0.85 + m.open[1 - n] * 0.15 : (m.open[0] + m.open[1]) / 2;
    var side = Math.abs(m.gx * 100 + 0.5 * m.yaw), low = (m.down - m.up) - (0.1 - 0.016 * m.pitch), laugh = m.smile > 0.6;
    if (o < 0.12 || (o < 0.35 && !laugh)) return 'closed';
    if (a > 42 || side > 9 || low > 0.45) return 'away';
    if (o < 0.7 || Math.min(m.open[0], m.open[1]) < 0.2 && a < 28 || a > 34 || side > 6 || low > 0.32 || m.px < 14) return 'doubt';
    return o > 0.9 && side < 4.5 && a < 28 && low < 0.25 ? 'good' : 'fair';
  }
  function mean(a, b) { var r = {}; Object.keys(a).forEach(function (k) { r[k] = Array.isArray(a[k]) ? a[k].map(function (v, i) { return (v + b[k][i]) / 2; }) : (a[k] + b[k]) / 2; }); return r; }
  function face(L, im, b) {
    return look(L, im, b, false).then(function (one) {
      if (one && say(one) === 'good') return 'good';
      return look(L, im, b, true).then(function (two) {
        if (!one && !two) return b.score >= 0.8 ? 'doubt' : 'none';
        if (!one || !two) { var s = say(one || two); return s === 'good' || s === 'fair' ? 'good' : 'doubt'; }
        var v = say(mean(one, two)), A = say(one), B = say(two);
        /* it goes out only when neither of the two looks found it good */
        if ((v === 'closed' || v === 'away') && (A === 'good' || B === 'good' || A === 'fair' || B === 'fair')) return 'doubt';
        return v === 'fair' ? 'good' : v;
      });
    });
  }
  /* one photo: { v: 'good' | 'closed' | 'away' | 'doubt' | 'none' | 'error', closed, away, people } */
  function photo(L, p) {
    return FS.loadImg(p.src).then(function (im) {
      return FS.findFaces(p, true).then(function (all) {
        if (!p.faces) throw new Error('faces');
        var big = Math.max.apply(null, all.map(function (f) { return f.w; }).concat(0)), F = all.filter(function (f) { return f.w >= big * 0.55 && f.score >= 0.55; }), R = [];
        return F.reduce(function (q, f) { return q.then(function () { return face(L, im, f); }).then(function (v) { if (v !== 'none') R.push(v); }); }, Promise.resolve()).then(function () {
          function n(k) { return R.filter(function (v) { return v === k; }).length; }
          var r = { closed: n('closed'), away: n('away'), doubt: n('doubt'), people: R.length }; r.v = !R.length ? 'none' : r.closed ? 'closed' : r.away ? 'away' : r.doubt ? 'doubt' : 'good'; return r;
        });
      });
    }).catch(function (e) { if (window.console) console.warn('eye sort: ' + (p.name || '') + ' ' + (e && e.message)); return { v: 'error', people: 0 }; });
  }
  FS.eyeCheck = function (p) { return Promise.all([window.FaceSig.load(), FS.ortSession(MODEL)]).then(function (a) { return photo(a[0], p); }); };

  /* ---------- the sorting of the photos in the program ---------- */
  var S = FS.state, OUT = [], DOUBT = [], bar = null, kept = 0;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function auto() { return ls('fs-eye-sort') !== '0'; }
  function why(r) { return r.v === 'closed' ? (r.closed > 1 ? r.closed + ' אנשים עם עיניים עצומות' : 'עיניים עצומות') : r.v === 'away' ? (r.away > 1 ? r.away + ' אנשים לא מביטים למצלמה' : 'מבט לא למצלמה') : r.v === 'doubt' ? 'לא בטוח, גם אחרי בדיקה שנייה' : ''; }
  function redraw() { if (S.cur >= S.photos.length) S.cur = S.photos.length - 1; if (S.cur < 0 && S.photos.length) S.cur = 0; S.sel = null; if (S.photos.length) FS.select(S.cur); if (FS.buildStrip) FS.buildStrip(); if (FS.buildGrid) FS.buildGrid(); FS.emit('doc'); FS.emit('history'); FS.emit('photos-changed'); }
  /* the place of each photo as it was loaded, so that one that comes back returns to its place */
  var place = 0; function number() { S.photos.forEach(function (p) { if (p._eo == null) p._eo = place++; }); }
  function drop(list) { var c = FS.cur && FS.cur(); S.photos = S.photos.filter(function (p) { return list.indexOf(p) < 0; }); list.forEach(function (p) { delete S.marked[p.id]; }); if (c && S.photos.indexOf(c) >= 0) S.cur = S.photos.indexOf(c); else S.cur = Math.min(Math.max(0, S.cur), S.photos.length - 1); }
  function back(list) {
    list.forEach(function (o) { S.photos.push(o.p); o.p.eyeSort = 'kept'; if (o.p.cadv) delete o.p.cadv; if (o.p.copies === 0) o.p.copies = 1; }); OUT = OUT.filter(function (o) { return list.indexOf(o) < 0; });
    var c = FS.cur && FS.cur(); S.photos = S.photos.map(function (p, i) { return [p._eo == null ? 1e6 + i : p._eo, i, p]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (a) { return a[2]; }); if (c) S.cur = S.photos.indexOf(c); redraw();
  }
  FS.eyeSort = function (list) {
    list = (list || S.photos).filter(function (p) { return !p.collage; }); if (!list.length) { FS.toast('אין תמונות למיין'); return Promise.resolve(); } if (FS.eyeSorting) return Promise.resolve();
    var stop = false, t0 = Date.now(), res = [], halt = function () { stop = true; }; FS.eyeSorting = true; FS.busy('👁️ מכין את בדיקת העיניים…', halt);
    return Promise.all([window.FaceSig.load(), FS.ortSession(MODEL)]).then(function (a) {
      return list.reduce(function (q, p, i) { return q.then(function () { if (stop) return; FS.busy('👁️ בודק עיניים ומבט · ' + (i + 1) + ' מתוך ' + list.length, halt); return new Promise(function (ok) { setTimeout(ok, 0); }).then(function () { return photo(a[0], p); }).then(function (r) { r.p = p; res.push(r); }); }); }, Promise.resolve());
    }).then(function () {
      FS.eyeSorting = false; FS.busy(); if (stop) { FS.toast('⏹ המיון נעצר. שום תמונה לא הוצאה.', 5000); return; }
      res = res.filter(function (r) { return S.photos.indexOf(r.p) >= 0; }); var bad = res.filter(function (r) { return r.v === 'closed' || r.v === 'away'; }), none = res.filter(function (r) { return r.v === 'none' || r.v === 'error'; }).length;
      res.forEach(function (r) { r.p.eyeSort = r.v; }); DOUBT = DOUBT.concat(res.filter(function (r) { return r.v === 'doubt'; }).map(function (r) { return { p: r.p, why: why(r) }; }));
      number();
      kept = res.length - bad.length; bad.forEach(function (r) { OUT.push({ p: r.p, why: why(r) }); }); if (bad.length) { drop(bad.map(function (r) { return r.p; })); redraw(); }
      tell(bad.length, res.filter(function (r) { return r.v === 'doubt'; }).length, none, Math.max(1, Math.round((Date.now() - t0) / 1000)));
    }, function (e) { FS.eyeSorting = false; FS.busy(); if (window.console) console.warn(e); FS.toast('בדיקת העיניים לא נטענה, ולכן שום תמונה לא הוצאה. מנסים שוב.', 7000); });
  };
  function tell(out, doubt, none, sec) {
    if (!bar) { bar = document.createElement('div'); bar.className = 'es-bar'; bar.setAttribute('role', 'status'); bar.innerHTML = '<span></span><button type="button" data-e="open">לראות מה הוצא</button><button type="button" data-e="x" aria-label="סגירה">✕</button>'; document.body.appendChild(bar); bar.addEventListener('click', function (v) { var k = v.target.dataset.e; if (k === 'open') FS.eyeSortOpen(); if (k) bar.classList.remove('on'); }); }
    bar.querySelector('span').textContent = '👁️ ' + (out ? 'נשארו ' + kept + ' תמונות, ' + out + ' הוצאו' : 'כל ' + kept + ' התמונות נשארו') + (doubt ? ' · ' + doubt + ' בספק, מחכות להחלטה שלך' : '') + (none ? ' · ' + none + ' בלי פנים' : '') + ' · ⏱ ' + sec + ' שניות';
    bar.querySelector('[data-e=open]').hidden = !out && !doubt; bar.querySelector('[data-e=open]').textContent = out ? 'לראות מה הוצא' : 'לראות'; bar.classList.add('on');
  }
  function tiles(L, k, act) { return '<div class="es-grid">' + L.map(function (o, i) { return '<figure><img loading="lazy" alt="" src="' + FS.esc(o.p.src) + '"><figcaption>' + FS.esc(o.why) + '</figcaption><button type="button" class="btn small" data-k="' + k + '" data-i="' + i + '">' + act + '</button></figure>'; }).join('') + '</div>'; }
  FS.eyeSortOpen = function () {
    DOUBT = DOUBT.filter(function (o) { return S.photos.indexOf(o.p) >= 0; });
    var b = FS.dialog('👁️ מיון לפי עיניים ומבט', '<div class="es"><p class="hint">נשארות רק תמונות שבהן כל מי שמקדימה עם עיניים פקוחות ומביט למצלמה. תמונות בלי פנים, כמו טבעות או עוגה, נשארות. הכול נבדק במחשב הזה, והקבצים המקוריים שלך לא נמחקים.</p>' +
      '<label class="mt-chk-l"><input type="checkbox" id="es-auto"' + (auto() ? ' checked' : '') + '> למיין לבד בכל טעינה של כמה תמונות</label><button type="button" class="btn primary wide" id="es-run">למיין עכשיו את ' + S.photos.length + ' התמונות שבתוכנה</button>' +
      (DOUBT.length ? '<h3>בספק · ' + DOUBT.length + '</h3>' + tiles(DOUBT, 'd', 'להוציא') : '') + (OUT.length ? '<h3>הוצאו · ' + OUT.length + '</h3><button type="button" class="btn wide" id="es-all">להחזיר את כולן</button>' + tiles(OUT, 'o', 'להחזיר') + '<p class="hint">אפשר להחזיר עד שסוגרים את התוכנה.</p>' : '') + '</div>', true);
    b.querySelector('#es-auto').addEventListener('change', function () { ls('fs-eye-sort', this.checked ? '1' : '0'); });
    b.querySelector('#es-run').addEventListener('click', function () { FS.closeDialog(); FS.eyeSort(); });
    if (OUT.length) b.querySelector('#es-all').addEventListener('click', function () { var n = OUT.length; back(OUT.slice()); FS.closeDialog(); FS.toast('↩ ' + n + ' תמונות חזרו'); });
    b.querySelector('.es').addEventListener('click', function (v) {
      var k = v.target.dataset.k, i = +v.target.dataset.i, at = b.scrollTop; if (!k) return;
      if (k === 'o') back([OUT[i]]); else { var o = DOUBT[i]; DOUBT.splice(i, 1); number(); OUT.push({ p: o.p, why: 'הוצאה ביד' }); drop([o.p]); redraw(); }
      FS.eyeSortOpen(); b.scrollTop = at;
    });
  };
  /* photos loaded together are sorted by themselves; a single photo that was chosen on its own stays */
  FS.on('photos-added', function (d) { if (d && d.files && d.n > 1 && auto() && window.FaceSig) FS.eyeSort(S.photos.slice(d.from, d.from + d.n)); });
  FS.eyeLook = look;
})();
