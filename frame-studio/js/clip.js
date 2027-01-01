/* 🎬 סרטון לאירוע (clip/): photos that come to life, a film of up to 30 seconds, on the whole window. It runs in a frame of its
   own (the page is copied by tools/sync-clip.py) and reaches back through FS.clip: the studio's photos and the way back.
   In Hebrew only for now, so css/home.css hides its buttons in the other languages. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.designer) return;
  var fr = null, back = null;
  FS.clip = {
    open: function () {
      if (document.body.classList.contains('gated') || (FS.lang && FS.lang !== 'he')) return; back = document.activeElement;
      if (!fr) { fr = document.createElement('iframe'); fr.id = 'fs-clip'; fr.setAttribute('aria-label', 'סרטון לאירוע'); fr.allow = 'web-share; fullscreen; autoplay'; fr.src = 'clip/studio.html'; document.body.appendChild(fr); }
      else if (FS.clip.shown) FS.clip.shown();
      fr.hidden = false; if (FS.tabs) FS.tabs.come('clip'); document.body.classList.add('dz-on'); fr.focus();
    },
    close: function () { if (!fr || fr.hidden) return; if (FS.clip.hidden) FS.clip.hidden(); fr.hidden = true; document.body.classList.remove('dz-on'); if (back && back.isConnected) back.focus(); back = null; },
    isOn: function () { return !!fr && !fr.hidden; },
    /* the marked photos, or all of them; each one as it was loaded, without the frame and the texts */
    photos: function () { return FS.designer.photos(); },
    photo: function (id) { return FS.designer.photo(id, 0, true); }
    /* shown, hidden: set by the page itself (clip/js/host.js) */
  };
})();
