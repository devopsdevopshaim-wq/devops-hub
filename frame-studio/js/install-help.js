/* How to install, for the phone and browser in hand (the admin app and the Optimus app both use it).
   A page that a browser lets install sends 'beforeinstallprompt' (Chrome / Edge on Android and computers): then the
   install is one tap, and the callers do that. Everywhere else this explains the exact steps, by what the phone is:
   - inside WhatsApp / Instagram / Facebook / Telegram / TikTok (an in-app browser): nothing can be installed there, so
     first open the page in the real browser (on Android a button opens Chrome straight away; the link can be copied);
   - iPhone / iPad, Safari: Share ⬆, "Add to Home Screen"; iPhone Chrome or another browser: the same Share in its bar
     (iOS 16.4+), or Safari;
   - Android: Chrome ⋮ "Install app", Samsung Internet ≡ "Add page to → Home screen", Firefox ⋮ "Install";
   - a computer: the install icon at the end of the address bar (Chrome, Edge).
   FS.installHelp(name) opens the sheet. No dependencies. */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {};
  var T = function (k, v) { return FS.t ? FS.t(k, v) : k; };
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua);
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Telegram|TikTok|musical_ly|Snapchat|LinkedInApp|; wv\)/i.test(ua);
  var samsung = /SamsungBrowser/i.test(ua), firefox = /Firefox|FxiOS/i.test(ua), iosOther = ios && /CriOS|EdgiOS|FxiOS|OPiOS/i.test(ua);
  FS.installEnv = { ios: ios, android: android, inApp: inApp, samsung: samsung, firefox: firefox, phone: ios || android || /Mobi/i.test(ua) };

  function css() {
    if (document.getElementById('ih-css')) return;
    var s = document.createElement('style'); s.id = 'ih-css';
    s.textContent = '.ih{position:fixed;inset:0;z-index:2147483600;background:rgba(5,5,10,.6);display:flex;align-items:flex-end;justify-content:center;font:16px/1.6 Heebo,Assistant,Arial,sans-serif}' +
      '.ih-in{width:min(520px,100%);max-height:92vh;overflow:auto;background:#17151f;color:#f3f1ec;border-radius:22px 22px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -20px 50px rgba(0,0,0,.5)}' +
      '.ih h3{margin:0 0 6px;font-size:21px}.ih p{margin:6px 0;color:#cfcbd9}.ih ol{margin:10px 0;padding-inline-start:24px}.ih li{margin:8px 0}' +
      '.ih b.k{display:inline-block;min-width:26px;padding:0 6px;border-radius:7px;background:#2b2838;color:#fff;text-align:center}' +
      '.ih .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.ih button,.ih a.btn{flex:1;min-height:46px;border:0;border-radius:12px;font:700 16px Heebo,Arial,sans-serif;cursor:pointer;text-decoration:none;display:flex;align-items:center;justify-content:center}' +
      '.ih .go{background:linear-gradient(90deg,#f4c9cf,#edb6be);color:#17130e}.ih .x{background:#2b2838;color:#fff}.ih .ok{color:#8ee0b0;font-weight:700}';
    document.head.appendChild(s);
  }
  function steps() {
    var url = location.href.split('#')[0];
    if (inApp && android) return { h: T('install_inapp_android_h'), b: T('install_inapp_why') + T('install_inapp_android_b'),
      go: { t: T('install_open_chrome'), href: 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end' }, copy: url };
    if (inApp && ios) return { h: T('install_inapp_ios_h'), b: T('install_inapp_why') + T('install_inapp_ios_steps'), copy: url };
    if (ios && !iosOther) return { h: T('install_ios_h'), b: T('install_ios_steps') };
    if (ios) return { h: T('install_ios_other_h'), b: T('install_ios_other_steps'), copy: url };
    if (samsung) return { h: T('install_samsung_h'), b: T('install_samsung_steps'), copy: url };
    if (android && firefox) return { h: T('install_firefox_h'), b: T('install_firefox_steps') };
    if (android) return { h: T('install_android_h'), b: T('install_android_steps') };
    return { h: T('install_desktop_h'), b: T('install_desktop_steps'), copy: url };
  }
  FS.installHelp = function (name) {
    css(); var s = steps(), d = document.createElement('div'); d.className = 'ih'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="ih-in"><h3>📲 ' + s.h + (name ? ' · ' + name : '') + '</h3>' + s.b + '<div class="row">' +
      (s.go ? '<a class="btn go" href="' + s.go.href + '">' + s.go.t + '</a>' : '') +
      (s.copy ? '<button type="button" class="' + (s.go ? 'x' : 'go') + '" data-copy>' + T('install_copy') + '</button>' : '') +
      '<button type="button" class="x" data-close>' + T('common_close') + '</button></div><p class="ok" data-msg hidden></p></div>';
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-close]')) return d.remove();
      if (e.target.closest('[data-copy]')) {
        var m = d.querySelector('[data-msg]'), done = function () { m.hidden = false; m.textContent = T('install_copied'); };
        if (navigator.clipboard) navigator.clipboard.writeText(s.copy).then(done, function () { prompt(T('install_link_prompt'), s.copy); });
        else prompt(T('install_link_prompt'), s.copy);
      }
    });
    document.body.appendChild(d);
    var f = d.querySelector('a, button'); if (f) f.focus();
  };
})();
