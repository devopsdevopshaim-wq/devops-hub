/* A body check for the AI's answers: a hand or an arm more than a person can have. The studio's vision AI lists every visible
   hand and the shoulder it is attached to; the same hand of the same person listed twice, or more hands than two a person, is a
   drawing mistake. Its own opinion ("looks odd") is not used: in the test it was wrong on good pictures, the list was not
   (6 good pictures passed, the one with a third arm was caught). No answer in time, or no internet: the picture passes unchecked. */
(function () {
  'use strict';
  var FS = window.FS, Q = 'You check a photo for anatomical mistakes made by an image generator. For every person, left to right, follow each shoulder down to its hand. List every visible hand once, with the person and the shoulder it is attached to by its own arm. A hand that belongs to no visible person or has no arm: owner "nobody". Hands hidden behind bodies or outside the picture are not listed. Answer ONLY JSON: {"people":n,"hands":[{"where":"...","owner":"person 1 left"}]}';
  FS.handsWrong = function (r, n) {
    /* v305: in a group the answer may name people by place ("person 1 left", "person 2 middle", "person 3 right"): there "right" is
       not a right hand, so only a third hand of one person counts */
    if (!r || !Array.isArray(r.hands)) return ''; var seen = {}, per = {}, bad = '', place = r.hands.some(function (h) { return /\d+\W*(middle|cent(er|re))/i.test(String(h && h.owner || '')); });
    r.hands.forEach(function (h) { var o = String(h && h.owner || '').toLowerCase(), m = /(\d+)\D*?(left|right)/.exec(o); if (/nobody|no one|none|unknown person/.test(o)) { bad = 'loose'; return; } var q = /\d+/.exec(o); if (q) { per[q[0]] = (per[q[0]] || 0) + 1; if (per[q[0]] > 2) bad = 'third'; } if (!m || place) return; var k = m[1] + m[2]; if (seen[k]) bad = 'third'; seen[k] = 1; });
    if (n && r.hands.length > n * 2 && (r.people || 0) <= n) bad = 'many'; return bad;
  };
  FS.checkBodies = function (im, n) {
    if (navigator.onLine === false || !FS.askServer) return Promise.resolve({ ok: true, seen: false });
    var W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, k = Math.min(1, 1152 / Math.max(W, H)), c = FS.canvas(Math.round(W * k), Math.round(H * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    /* v305: turned down only when two looks agree: about one look in five saw a third hand in a good picture, and every such miss cost
       the owner another drawing. The pictures with a real extra hand were caught in both looks */
    var pic = c.toDataURL('image/jpeg', 0.88).split(',')[1];
    function look() { return FS.askServer({ action: 'ai', tag: 'photo', prompt: Q, image: pic, mime: 'image/jpeg' }).then(function (r) { var m = /\{[\s\S]*\}/.exec(r && r.ok && r.text || ''), j = m ? JSON.parse(m[0]) : null, bad = FS.handsWrong(j, n); return { ok: !bad, seen: !!j, why: bad }; }); }
    var first = null, ask = look().then(function (a) { first = a; return a.ok ? a : look().then(function (b) { return b.seen ? b : a; }, function () { return a; }); }).catch(function () { return { ok: true, seen: false }; });
    return Promise.race([ask, new Promise(function (ok) { setTimeout(function () { ok(first || { ok: true, seen: false }); }, 9000); })]);
  };
})();
