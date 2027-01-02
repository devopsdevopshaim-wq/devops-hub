/* 🖌️ The big editor (designer/): templates, text, shapes, layers and people tools on the whole window. It runs in a frame of
   its own, so its styles and keys never meet the studio's. It reaches back through FS.designer: the studio's photos as they
   look now, a finished design as a page to print, the plan's band and the studio's AI. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.addPhotoFile) return;
  var fr = null, back = null;
  function close() { if (!fr) return; fr.hidden = true; if (!(FS.clip && FS.clip.isOn())) document.body.classList.remove('dz-on'); if (back && back.isConnected) back.focus(); back = null; }
  var quiet = 0;
  function loose(blob) { return FS.loadImg(URL.createObjectURL(blob)); }
  FS.designer = {
    open: function () {
      if (document.body.classList.contains('gated')) return; back = document.activeElement;
      if (!fr) { fr = document.createElement('iframe'); fr.id = 'fs-dz'; fr.setAttribute('aria-label', 'עורך מוגדל'); fr.src = 'designer/studio.html'; document.body.appendChild(fr); }
      else { try { fr.contentWindow.TZ.ui.shown(); } catch (e) { /* still loading */ } }
      fr.hidden = false; if (FS.tabs) FS.tabs.come('designer'); document.body.classList.add('dz-on'); fr.focus();
    },
    close: close, isOn: function () { return !!fr && !fr.hidden; }, installed: !!window.FSDesktop,
    can: function () { return FS.can ? FS.can('clean') : true; }, mark: function (c) { return FS.planBand ? FS.planBand(c) : c; }, ask: function (b) { return FS.askServer(b); },
    /* the marked photos, or all of them */
    photos: function (all) { var m = all ? [] : FS.marked(); return (m.length ? m : FS.state.photos).map(function (p) { return { id: p.id, name: p.name || '', w: p.doc.w, h: p.doc.h, mm: p.doc.mm || null }; }); },
    /* own: the photo itself at its own size, without the frame and not at the size of the print (a small magnet has few pixels: the owner saw blurred photos) */
    photo: function (id, max, own) {
      var p = FS.state.photos.find(function (x) { return String(x.id) === String(id); }); if (!p) return Promise.reject(new Error('gone'));
      if (own) return fetch(p.src).then(function (r) { return r.blob(); });
      return new Promise(function (ok, no) { try { FS.renderFull(p, Math.min(1, max / Math.max(p.doc.w, p.doc.h)), false).toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/jpeg', 0.95); } catch (e) { no(e); } });
    },
    /* the people studio of the editor (designer/js/figures.js): faces, a look on everybody or on one person with the studio's
       face check (FS.restyleTry), always on a loose copy: the studio's own photos are not touched */
    faces: function (blob) { return loose(blob).then(function (im) { return FS.detectFaces(im).then(function (l) { URL.revokeObjectURL(im.src); l = l.filter(function (f) { return f.score >= 0.6; }); if (l.every(function (f) { return f.score >= 0.82; })) return l;
      /* a hand or a fold can look like a face: an unsure one stays only when the landmarks see a face there too */
      return FS.getLandmarker().then(function (lm) { return l.filter(function (f) { if (f.score >= 0.82) return true; var s = Math.max(f.w, f.h) * 1.9, c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(im, f.x + f.w / 2 - s / 2, f.y + f.h / 2 - s / 2, s, s, 0, 0, 320, 320); return (lm.detect(c).faceLandmarks || []).length > 0; }); }, function () { return l; }); }).then(function (l) { return l.sort(function (a, b) { return a.x - b.x; }).slice(0, 16); }); }); },
    limbs: function (canvas, n) { return FS.checkBodies(canvas, n); },
    marks: function (canvas) { return FS.getLandmarker().then(function (l) { return (l.detect(canvas).faceLandmarks || [])[0] || null; }); },
    /* quick: 1280 instead of 1536 on the long side. Nothing is asked in a dialog: the editor lies over the studio */
    restyle: function (blob, words, drawn, face, quick) {
      quiet++; FS._aiQuiet = true; function end() { if (!--quiet) FS._aiQuiet = false; }
      return loose(blob).then(function (im) { return FS.restyleTry({ src: im.src, doc: {}, _person: face || null, _L: quick ? 1280 : 0 }, FS.lookWords(words, drawn)).then(function (r) { URL.revokeObjectURL(im.src); return r; }, function (e) { URL.revokeObjectURL(im.src); throw e; }); }).then(function (im) { return fetch(im.src).then(function (r) { return r.blob(); }); }).then(function (b) { end(); return b; }, function (e) { end(); throw e; });
    },
    warm: function () { if (FS.getLandmarker) FS.getLandmarker().catch(function () {}); }, lanes: function () { return navigator.onLine === false || FS.aiEngine && FS.aiEngine() === 'local' ? 1 : 6; },
    stop: function () { FS.aiStop(); }, why: function (m) { return FS.aiError(m); },
    /* finished pages: each one a page of its real size, marked, in the magnets workspace. The studio's frame is not added on top. */
    take: function (list) { return new Promise(function (ok, no) { (FS.whenFree || function (f) { f(); })(function () { FS.designer.takeNow(list).then(ok, no); }); }); },
    takeNow: function (list) {
      var S = FS.state, first = S.photos.length;
      return list.reduce(function (q, f) { return q.then(function () { return FS.addPhotoFile(new File([f.blob], f.name, { type: f.blob.type })); }).then(function (p) {
        if (f.photo) { p.doc.photo.adj = Object.assign({}, FS.ADJ0); if (FS.snap) FS.snap(p); return; }   /* an edited photo: the size and the frame of any photo that is added */
        var im = FS.img(p.src); if (f.mm) FS.applyFormat(p.doc, 'cm', im, f.mm[0], f.mm[1]); else FS.applyFormat(p.doc, 'orig', im); p.doc.frame = null; p.doc.photo.adj = Object.assign({}, FS.ADJ0);   /* the automatic look is for photos: a finished design keeps its colours */
         p.doc.layers = []; FS.fitPhoto(p.doc, im); p.collage = true; if (FS.snap) FS.snap(p);
      }); }, Promise.resolve()).then(function () {
        S.marked = {}; S.photos.slice(first).forEach(function (p) { S.marked[p.id] = 1; }); if (FS.select) FS.select(first); if (FS.buildStrip) FS.buildStrip(); close(); if (FS.home) FS.home.go('magnets'); FS.emit('photos-added', { from: first, n: list.length }); FS.toast('🖌️ העיצוב נכנס לאופטימוס, מסומן ומוכן להדפסה.', 6000);
      });
    }
  };
})();
