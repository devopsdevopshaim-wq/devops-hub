/* A body check for the AI's answers: a hand or an arm more than a person can have. The studio's vision AI lists every visible
   hand and the shoulder it is attached to; the same hand of the same person listed twice, or more hands than two a person, is a
   drawing mistake. Its own opinion ("looks odd") is not used: in the test it was wrong on good pictures, the list was not
   (6 good pictures passed, the one with a third arm was caught). No answer in time, or no internet: the picture passes unchecked. */
(function () {
  'use strict';
  var FS = window.FS, Q = 'You check a photo for anatomical mistakes made by an image generator. For every person, left to right, follow each shoulder down to its hand. List every visible hand once, with the person and the shoulder it is attached to by its own arm. A hand that belongs to no visible person or has no arm: owner "nobody". Hands hidden behind bodies or outside the picture are not listed. Answer ONLY JSON: {"people":n,"hands":[{"where":"...","owner":"person 1 left"}]}';
  FS.handsWrong = function (r, n) {
    if (!r || !Array.isArray(r.hands)) return ''; var seen = {}, bad = '';
    r.hands.forEach(function (h) { var o = String(h && h.owner || '').toLowerCase(), m = /(\d+)\D*?(left|right)/.exec(o); if (/nobody|no one|none|unknown person/.test(o)) { bad = 'loose'; return; } if (!m) return; var k = m[1] + m[2]; if (seen[k]) bad = 'third'; seen[k] = 1; });
    if (n && r.hands.length > n * 2 && (r.people || 0) <= n) bad = 'many'; return bad;
  };
  FS.checkBodies = function (im, n) {
    if (navigator.onLine === false || !FS.askServer) return Promise.resolve({ ok: true, seen: false });
    var W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, k = Math.min(1, 1152 / Math.max(W, H)), c = FS.canvas(Math.round(W * k), Math.round(H * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    var ask = FS.askServer({ action: 'ai', tag: 'photo', prompt: Q, image: c.toDataURL('image/jpeg', 0.88).split(',')[1], mime: 'image/jpeg' }).then(function (r) { var m = /\{[\s\S]*\}/.exec(r && r.ok && r.text || ''), j = m ? JSON.parse(m[0]) : null, bad = FS.handsWrong(j, n); return { ok: !bad, seen: !!j, why: bad }; }).catch(function () { return { ok: true, seen: false }; });
    return Promise.race([ask, new Promise(function (ok) { setTimeout(function () { ok({ ok: true, seen: false }); }, 15000); })]);
  };
})();
