/* Languages (i18n) for Optimus. One file per language in i18n/<lang>.json (the source); tools/i18n-build.py turns them
   into i18n/dist/<lang>.js, which this script loads before the page's own scripts (document.write while the page is being
   read, so FS.t works in every script after it, also offline and inside the desktop program).
   - Languages: he (right to left), en, es, pt (Brazil), fr, de, ar (right to left, Western digits), zh (Simplified Chinese), ru, it, tr.
   - Which one: ?lang=xx in the link (saved), else the saved choice ('fs-lang'), else the phone's / computer's language when
     it is one of these, else English.
   - A page that is not translated yet keeps Hebrew: <html data-i18n-fixed="he"> (its shared modules still use FS.t).
   - FS.t(key, vars): the text in the current language, {name} filled from vars. With vars.count, "<key>_one" (when the
     language has it) is used for a singular count. A key missing in the language falls back to
     English (then Hebrew) and is written to the console once, as "[i18n] missing <lang>:<key>".
   - In HTML: data-i18n="key" (text), data-i18n-html="key" (trusted markup from the language files),
     data-i18n-attr="placeholder:key;aria-label:key" (attributes).
   - FS.i18n.set(lang): saved, <html lang/dir> changed, the HTML texts redone and FS.i18n.onChange listeners called, so a
     page that draws itself redraws in the new language without a reload. FS.i18n.picker() gives the language menu.
   - FS.locale (he-IL, en-US, es-ES, pt-BR, fr-FR, de-DE, ar-u-nu-latn, zh-CN, ru-RU, it-IT, tr-TR) for dates, times and numbers: FS.i18n.date / time / num.
   - A big page written in Hebrew (the studio) uses <html data-i18n-auto="studio">: in Hebrew nothing changes; in another
     language the files i18n/dist/studio-<lang>.js come in too, and every Hebrew text on the page (text, placeholder, title,
     aria-label, alt, alert / confirm / prompt) is looked up by its Hebrew wording in studio's he file and shown in the
     language. The page's code is left as it is. Order: the whole text, then each Hebrew part of it on its own. A text with no
     translation stays as it is and is written to the console once ("[i18n] missing text"), and FS.i18n.missing() lists them.
     Elements marked translate="no" (or class notranslate) and anything the user types are never changed. */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {};
  var LANGS = [
    { id: 'he', name: 'עברית', dir: 'rtl', locale: 'he-IL' },
    { id: 'en', name: 'English', dir: 'ltr', locale: 'en-US' },
    { id: 'es', name: 'Español', dir: 'ltr', locale: 'es-ES' },
    { id: 'pt', name: 'Português', dir: 'ltr', locale: 'pt-BR' },
    { id: 'fr', name: 'Français', dir: 'ltr', locale: 'fr-FR' },
    { id: 'de', name: 'Deutsch', dir: 'ltr', locale: 'de-DE' },
    { id: 'ar', name: 'العربية', dir: 'rtl', locale: 'ar-u-nu-latn' },
    { id: 'zh', name: '简体中文', dir: 'ltr', locale: 'zh-CN' },
    { id: 'ru', name: 'Русский', dir: 'ltr', locale: 'ru-RU' },
    { id: 'it', name: 'Italiano', dir: 'ltr', locale: 'it-IT' },
    { id: 'tr', name: 'Türkçe', dir: 'ltr', locale: 'tr-TR' }
  ];
  var KEY = 'fs-lang', FALLBACK = 'en';
  var byId = {}; LANGS.forEach(function (l) { byId[l.id] = l; });
  var D = window.FS_I18N = window.FS_I18N || {};
  var html = document.documentElement, warned = {}, listeners = [];
  var me = document.currentScript, base = me && me.src ? me.src.replace(/js\/i18n\.js(\?.*)?$/, '') : '';
  var ver = (me && /[?&]v=(\w+)/.exec(me.src || '') || [])[1] || window.FS_V || '';

  function ls(v) { try { if (v === undefined) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); } catch (e) { return null; } return null; }
  function pick(tag) { var p = String(tag || '').toLowerCase().split(/[-_]/)[0]; return byId[p] ? p : ''; }
  /* v281 <html data-i18n-local="he">: a page for customers in Israel (the site, the download page). Many computers there
     are set to English, so English alone does not decide: Hebrew anywhere in the browser's languages, or the Israeli time
     zone, keeps the page in Hebrew. Any other language the browser puts first (Arabic, Russian…) still wins. */
  var local = pick(html.getAttribute('data-i18n-local'));
  function detect() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || navigator.userLanguage || ''];
    var first = '';
    for (var i = 0; i < list.length; i++) {
      var p = pick(list[i]); if (!p) continue;
      if (!local || p !== FALLBACK) return p;
      first = first || p;
    }
    if (local) { try { if (/^Asia\/(Jerusalem|Tel_Aviv)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)) return local; } catch (e) { /* no Intl */ } }
    return first || FALLBACK;
  }
  var fixed = pick(html.getAttribute('data-i18n-fixed'));
  var auto = !fixed && (html.getAttribute('data-i18n-auto') || '').replace(/[^a-z]/g, '');
  var url = pick(new URLSearchParams(location.search).get('lang'));
  if (url && !fixed) ls(url);
  var lang = fixed || url || pick(ls()) || detect();

  /* the language files: the current one, and English (and Hebrew) for keys a language does not have yet */
  function src(file) { return base + 'i18n/dist/' + file + '.js' + (ver ? '?v=' + ver : ''); }
  function need(id) {
    if (D[id] || !base) return;
    document.write('<script src="' + src(id) + '"><\/script>');
  }
  var got = {}; /* bundles already in: 'studio-en' */
  function needB(id) {
    var f = auto + '-' + id; if (got[f] || !base) return; got[f] = 1;
    document.write('<script src="' + src(f) + '"><\/script>');
  }
  var loading = document.readyState === 'loading';
  if (loading) {
    need(lang); if (lang !== 'en') need('en'); if (lang !== 'he') need('he');
    if (auto && lang !== 'he') { needB('he'); needB('en'); if (lang !== 'en') needB(lang); }
  }

  function fill(s, vars) {
    return vars ? String(s).replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(vars, k) && vars[k] != null ? String(vars[k]) : m; }) : String(s);
  }
  /* one / many: with vars.count, a "<key>_one" text in the current language is used when the count is singular there */
  function plural(d, key, vars) {
    if (!vars || typeof vars.count !== 'number' || d[key + '_one'] == null) return key;
    try { return new Intl.PluralRules(byId[lang].locale).select(vars.count) === 'one' ? key + '_one' : key; } catch (e) { return vars.count === 1 ? key + '_one' : key; }
  }
  function t(key, vars) {
    var d = D[lang] || {};
    key = plural(d, key, vars);
    var s = d[key];
    if (s == null) {
      if (!warned[lang + ':' + key]) { warned[lang + ':' + key] = 1; try { console.warn('[i18n] missing ' + lang + ':' + key); } catch (e) { /* no console */ } }
      s = (D[FALLBACK] || {})[key];
      if (s == null) s = (D.he || {})[key];
      if (s == null) s = key;
    }
    return fill(s, vars);
  }

  function setHtml() {
    var L = byId[lang];
    html.lang = lang; html.dir = L.dir;
    html.classList.toggle('i18n-rtl', L.dir === 'rtl'); html.classList.toggle('i18n-ltr', L.dir !== 'rtl');
    FS.lang = lang; FS.dir = L.dir; FS.locale = L.locale;
  }
  function apply(root) {
    root = root || document;
    if (!root.querySelectorAll) return;
    root.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    root.querySelectorAll('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    root.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var i = pair.indexOf(':'); if (i < 1) return;
        el.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
  }
  function set(id) {
    id = pick(id); if (!id || fixed) return false;
    ls(id);
    if (id === lang) return true;
    var go = function () {
      lang = id; setHtml(); apply(document);
      listeners.forEach(function (fn) { try { fn(lang); } catch (e) { try { console.error(e); } catch (e2) { /* no console */ } } });
    };
    if (auto) { var go0 = go; go = function () { lang = id; autoChange(go0); }; }
    if (D[id]) { go(); return true; }
    /* the page is already read: the file comes in with a script tag */
    var s = document.createElement('script'); s.src = base + 'i18n/dist/' + id + '.js' + (ver ? '?v=' + ver : '');
    s.onload = go; s.onerror = function () { lang = id; location.reload(); };
    document.head.appendChild(s);
    return true;
  }
  /* the language menu: each language in its own name */
  function picker(opt) {
    opt = opt || {};
    var sel = document.createElement('select');
    sel.className = opt.className || 'i18n-pick'; sel.setAttribute('translate', 'no');
    sel.setAttribute('aria-label', t('lang_label'));
    LANGS.forEach(function (l) { var o = document.createElement('option'); o.value = l.id; o.textContent = l.name; o.lang = l.id; if (l.id === lang) o.selected = true; sel.appendChild(o); });
    sel.addEventListener('change', function () { set(sel.value); });
    listeners.push(function (id) { sel.value = id; sel.setAttribute('aria-label', t('lang_label')); });
    return sel;
  }
  function fmt(kind, v, o) {
    var d = v instanceof Date ? v : new Date(v);
    if (kind !== 'num' && isNaN(d)) return '';
    try {
      if (kind === 'num') return Number(v).toLocaleString(FS.locale, o);
      if (kind === 'time') return d.toLocaleTimeString(FS.locale, o || { hour: '2-digit', minute: '2-digit' });
      return d.toLocaleDateString(FS.locale, o || { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { return String(v); }
  }

  /* ---- auto mode: translate the Hebrew a page writes, by its wording ---- */
  var HE = /[\u0590-\u05FF]/;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'label', 'data-lbl'];   /* data-lbl: words that css shows with attr() */
  var rev = null, crev = null, origT = new WeakMap(), origA = new WeakMap(), missing = {}, obs = null, busy = false;
  function norm(x) { return String(x).replace(/\s+/g, ' ').trim(); }
  /* the words of a text without the emoji, arrows and punctuation around them. Letters of every language
     we translate to count as words (accented Latin, Hebrew, Arabic, Cyrillic, Chinese/Japanese), or a translated
     text that comes back here (an emoji the page swapped for an icon) would lose its first and last letters */
  var NOTW = '[^A-Za-z0-9\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]+';
  var CORE_A = new RegExp('^' + NOTW), CORE_B = new RegExp(NOTW + '$');
  function core(x) { return String(x).replace(CORE_A, '').replace(CORE_B, ''); }
  function buildRev() {
    rev = Object.create(null); crev = Object.create(null);
    var he = D.he || {};
    Object.keys(he).forEach(function (k) {
      var v = norm(he[k]); if (!v) return;
      if (!(v in rev)) rev[v] = k;
      var c = core(v); if (c.length > 1 && HE.test(c) && !(c in crev)) crev[c] = k;
    });
  }
  function word(k) { var s = (D[lang] || {})[k]; if (s == null) s = (D[FALLBACK] || {})[k]; return s; }
  /* one piece of text: as written, without its last punctuation, or by its words alone (an emoji in its own tag) */
  function trans(x) {
    var k = rev[x], s;
    if (k != null && (s = word(k)) != null) return s;
    var b = x.replace(/[.:!?,;…]+$/, '');
    if (b !== x && (k = rev[b]) != null && (s = word(k)) != null) return s + x.slice(b.length);
    var c = core(x); if (!c) return null;
    if ((k = crev[c]) != null && (s = word(k)) != null) { var i = x.indexOf(c); return x.slice(0, i) + core(s) + x.slice(i + c.length); }
    return null;
  }
  /* a text the program built from pieces ("איפוס " + name, a size and a number): each piece, then the longest known run of words */
  var SEP = /(\s*[·•|—–:()\[\]\/,]\s*|\s+-\s+)/, NUM = /(\d[\d×x.,%]*)/;
  function piece(seg, deep) {
    if (!seg || !HE.test(seg)) return seg;
    var lead = /^\s*/.exec(seg)[0], trail = /\s*$/.exec(seg)[0], t = norm(seg), r = trans(t);
    if (r != null) return lead + r + trail;
    if (!deep && NUM.test(t)) { var sub = t.split(NUM).map(function (x) { return piece(x, 1); }).join(''); return HE.test(sub) ? null : lead + sub + trail; }
    /* word runs only for a short piece, and only when every word is known: half-translated sentences read worse than either */
    var w = t.split(' '), res = [], i = 0;
    if (w.length > 4) return null;
    while (i < w.length) {
      var got = null, j;
      for (j = w.length; j > i; j--) { got = trans(w.slice(i, j).join(' ')); if (got != null) break; }
      if (got == null) { if (HE.test(w[i])) return null; res.push(w[i]); i++; } else { res.push(got); i = j; }
    }
    return lead + res.join(' ') + trail;
  }
  /* a text the program built from pieces ("איפוס " + name, a size and a number) */
  function pieces(text) {
    var left = false, tok = String(text).split(SEP), out = [], i = 0;
    /* the longest run of pieces that is a known text ("(" + list + "): " + a known sentence) */
    while (i < tok.length) {
      var got = null, k;
      for (k = tok.length; k > i + 1; k--) {
        var run = tok.slice(i, k).join(''), t = norm(run);
        if (HE.test(t) && (got = trans(t)) != null) { got = /^\s*/.exec(run)[0] + got + /\s*$/.exec(run)[0]; break; }
        got = null;
      }
      if (got != null) { out.push(got); i = k; continue; }
      var r = piece(tok[i], 0); if (r == null) { left = true; r = tok[i]; }
      out.push(r); i++;
    }
    return { out: out.join(''), left: left };
  }
  /* the text in the current language, or null when there is nothing to change */
  function tx(text) {
    if (lang === 'he' || !text || !HE.test(text)) return null;
    if (!rev) buildRev();
    var n = norm(text), s = trans(n);
    if (s != null) return /^\s*/.exec(text)[0] + s + /\s*$/.exec(text)[0];
    var r = pieces(text);
    if (r.left && !missing[n]) { missing[n] = 1; try { console.warn('[i18n] missing text (' + lang + '): ' + n.slice(0, 120)); } catch (e) { /* no console */ } }
    return r.out === text ? null : r.out;
  }
  function skip(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      var tag = e.nodeName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'CODE' || e.isContentEditable) return true;
      if (e.getAttribute('translate') === 'no' || (e.classList && e.classList.contains('notranslate'))) return true;
    }
    return false;
  }
  function doText(node) {
    var v = node.nodeValue;
    if (!v || !HE.test(v)) { if (origT.has(node) && lang === 'he') return; return; }
    if (skip(node.parentNode)) return;
    origT.set(node, v);
    var r = tx(v); if (r != null && r !== v) node.nodeValue = r;
  }
  function doAttrs(el) {
    /* a text area's own text is what the user typed; its placeholder is the page's */
    if (el.nodeType !== 1 || skip(el.nodeName === 'TEXTAREA' ? el.parentNode : el)) return;
    var o = origA.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a);
      if (v == null || !HE.test(v)) continue;
      if (!o) { o = {}; origA.set(el, o); }
      o[a] = v; var r = tx(v); if (r != null && r !== v) el.setAttribute(a, r);
    }
    if (el.getAttribute('dir') === 'rtl' && byId[lang].dir === 'ltr' && el !== html) { if (!o) { o = {}; origA.set(el, o); } o.dir = 'rtl'; el.setAttribute('dir', 'ltr'); }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) doAttrs(root);
    var w = document.createTreeWalker(root, 5 /* elements + text */), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function onMut(list) {
    if (busy) return; busy = true;
    try {
      list.forEach(function (m) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      });
    } finally { busy = false; }
  }
  /* back to the Hebrew the page wrote (switching to Hebrew without a reload) */
  function restore(root) {
    var w = document.createTreeWalker(root, 5), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (origT.has(n)) { n.nodeValue = origT.get(n); } }
      else { var o = origA.get(n); if (o) Object.keys(o).forEach(function (a) { n.setAttribute(a, o[a]); }); }
    }
  }
  function retranslate(root) {
    var w = document.createTreeWalker(root, 5), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (origT.has(n)) { var v = origT.get(n), r = tx(v); n.nodeValue = r == null ? v : r; } else doText(n); }
      else { var o = origA.get(n); if (o) Object.keys(o).forEach(function (a) { n.setAttribute(a, o[a]); }); doAttrs(n); }
    }
  }
  function startAuto() {
    if (!auto || obs || lang === 'he') return;
    obs = new MutationObserver(onMut);
    obs.observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat('dir') });
    walk(html);
    ['alert', 'confirm', 'prompt'].forEach(function (f) {
      var orig = window[f]; if (typeof orig !== 'function' || orig.i18n) return;
      var w = function (msg) { var a = Array.prototype.slice.call(arguments); if (typeof msg === 'string') { var r = tx(msg); if (r != null) a[0] = r; } return orig.apply(window, a); };
      w.i18n = 1; window[f] = w;
    });
  }
  function autoChange(go) {
    /* the studio files this language needs, then the page redone from the Hebrew it wrote */
    var want = ['he', 'en', lang].filter(function (x, i, a) { return a.indexOf(x) === i && !got[auto + '-' + x]; });
    var left = want.length;
    var done = function () {
      rev = null;
      if (lang === 'he') { if (obs) { obs.disconnect(); obs = null; } restore(html); }
      else if (!obs) startAuto(); else { busy = true; try { retranslate(html); } finally { busy = false; } }
      go();
    };
    if (!left) { done(); return; }
    want.forEach(function (x) {
      got[auto + '-' + x] = 1;
      var s = document.createElement('script'); s.src = src(auto + '-' + x);
      s.onload = s.onerror = function () { if (--left === 0) done(); };
      document.head.appendChild(s);
    });
  }

  setHtml();
  FS.t = t;
  /* a text the program draws on a photo or a page (sample names, wishes, booklet titles): in the language the studio opened in.
     What the user typed never passes through here. */
  window.FS_T = function (s) { var r = tx(s); return r == null ? s : r; };
  FS.i18n = {
    langs: LANGS.slice(), get lang() { return lang; }, fixed: !!fixed,
    t: t, set: set, apply: apply, picker: picker, auto: !!auto,
    tx: function (text) { var r = tx(text); return r == null ? text : r; },
    missing: function () { return Object.keys(missing); },
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    date: function (v, o) { return fmt('date', v, o); },
    time: function (v, o) { return fmt('time', v, o); },
    num: function (v, o) { return fmt('num', v, o); }
  };
  /* v281 a page puts the language menu where it wants it: <span data-i18n-picker></span> */
  function pickers() { document.querySelectorAll('[data-i18n-picker]').forEach(function (el) { if (!el.firstChild) el.appendChild(picker({ className: el.getAttribute('data-i18n-picker') || 'i18n-pick' })); }); }
  if (loading) document.addEventListener('DOMContentLoaded', function () { apply(document); pickers(); });
  else { apply(document); pickers(); }
  /* each studio file calls this when it is in; the translating starts once all of them are */
  FS.i18n._more = function () {
    var b = D.__b || {}, all = Object.keys(got).every(function (f) { return b[f]; });
    if (!all || lang === 'he') return;
    if (obs) { rev = null; busy = true; try { retranslate(html); } finally { busy = false; } } else startAuto();
  };
  if (auto && lang !== 'he' && !base) startAuto();
})();
