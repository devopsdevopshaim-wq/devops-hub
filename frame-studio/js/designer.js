/* 🖌️ The big editor (designer/): templates, text, shapes, layers and people tools on the whole window. It runs in a frame of
   its own, so its styles and keys never meet the studio's. It reaches back through FS.designer: the studio's photos as they
   look now, a finished design as a page to print, the plan's band and the studio's AI. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.addPhotoFile) return;
  var fr = null, back = null;
  function close() { if (!fr) return; fr.hidden = true; document.body.classList.remove('dz-on'); if (back && back.isConnected) back.focus(); back = null; }
  FS.designer = {
    open: function () {
      if (document.body.classList.contains('gated')) return; back = document.activeElement;
      if (!fr) { fr = document.createElement('iframe'); fr.id = 'fs-dz'; fr.setAttribute('aria-label', 'עורך מוגדל'); fr.src = 'designer/studio.html'; document.body.appendChild(fr); }
      else { try { fr.contentWindow.TZ.ui.shown(); } catch (e) { /* still loading */ } }
      fr.hidden = false; document.body.classList.add('dz-on'); fr.focus();
    },
    close: close, isOn: function () { return !!fr && !fr.hidden; }, installed: !!window.FSDesktop,
    can: function () { return FS.can ? FS.can('clean') : true; }, mark: function (c) { return FS.planBand ? FS.planBand(c) : c; }, ask: function (b) { return FS.askServer(b); },
    /* the marked photos, or all of them */
    photos: function () { var m = FS.marked(); return (m.length ? m : FS.state.photos).slice(0, 60).map(function (p) { return { id: p.id, name: p.name || '', w: p.doc.w, h: p.doc.h, mm: p.doc.mm || null }; }); },
    photo: function (id, max) {
      var p = FS.state.photos.find(function (x) { return x.id === id; }); if (!p) return Promise.reject(new Error('gone'));
      return new Promise(function (ok, no) { try { FS.renderFull(p, Math.min(1, max / Math.max(p.doc.w, p.doc.h)), false).toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/jpeg', 0.95); } catch (e) { no(e); } });
    },
    /* finished pages: each one a page of its real size, marked, in the magnets workspace. The studio's frame is not added on top. */
    take: function (list) {
      var S = FS.state, first = S.photos.length;
      return list.reduce(function (q, f) { return q.then(function () { return FS.addPhotoFile(new File([f.blob], f.name, { type: f.blob.type })); }).then(function (p) {
        var im = FS.img(p.src); if (f.mm) FS.applyFormat(p.doc, 'cm', im, f.mm[0], f.mm[1]); else FS.applyFormat(p.doc, 'orig', im); p.doc.frame = null; p.doc.photo.adj = Object.assign({}, FS.ADJ0);   /* the automatic look is for photos: a finished design keeps its colours */
         p.doc.layers = []; FS.fitPhoto(p.doc, im); p.collage = true; if (FS.snap) FS.snap(p);
      }); }, Promise.resolve()).then(function () {
        S.marked = {}; S.photos.slice(first).forEach(function (p) { S.marked[p.id] = 1; }); if (FS.select) FS.select(first); if (FS.buildStrip) FS.buildStrip(); close(); if (FS.home) FS.home.go('magnets'); FS.emit('photos-added', { from: first, n: list.length }); FS.toast('🖌️ העיצוב נכנס לאופטימוס, מסומן ומוכן להדפסה.', 6000);
      });
    }
  };
})();
