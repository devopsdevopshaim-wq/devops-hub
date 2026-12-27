#!/usr/bin/env python3
"""Builds the written guide to Optimus ("the complete guide") in the program's 11 languages.

  python3 frame-studio/tools/guide-book.py            -> frame-studio/guide/<lang>.html, guide/img/..., guide/index.html
  node frame-studio/tools/guide-pdf.cjs               -> frame-studio/media/guide/optimus-guide-<lang>.pdf (needs :8765)

Sources: guide/text/<lang>.json (the texts; he/en come from the guide film's script, videos/promo-src/optimus-guide-3),
the program's screens in each language (videos/promo-src/optimus-guide-3/cap/<lang>/, made by
videos/promo-src/capture/cap-guide3.cjs), and a few examples that have no language (AI styles, collage, smart tools).
After changing a text: change it in every guide/text/<lang>.json, then run both commands again.
"""
import html, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # frame-studio/
REPO = os.path.dirname(ROOT)
SRC = os.path.join(REPO, 'videos', 'promo-src')
CAP = os.path.join(SRC, 'optimus-guide-3', 'cap')
OUT = os.path.join(ROOT, 'guide')
LANGS = ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr']
NAMES = {'he': 'עברית', 'en': 'English', 'es': 'Español', 'pt': 'Português', 'fr': 'Français', 'de': 'Deutsch',
         'ar': 'العربية', 'zh': '简体中文', 'ru': 'Русский', 'it': 'Italiano', 'tr': 'Türkçe'}
RTL = ('he', 'ar')
FONT = {'he': "'Heebo'", 'ar': "'Noto Sans Arabic'", 'zh': "'Noto Sans SC'"}
ORDER = ['intro', 'home', 'main', 'frames', 'edit', 'design', 'ai', 'local', 'print', 'save', 'hub', 'booth', 'strips',
         'qr', 'screen', 'coloring', 'studio', 'tools', 'collage', 'curate', 'customers', 'output', 'langs', 'tips', 'end']
# the screen of each part (from cap/<lang>/), and a second, smaller one
SHOT = {'intro': 'quick-main', 'home': 'home', 'main': 'quick-main', 'frames': 'tab-frames', 'edit': 'quick-edit',
        'design': 'quick-design', 'ai': 'quick-ai', 'local': 'settings', 'print': 'quick-print', 'save': 'send',
        'hub': 'quick-hub', 'booth': 'booth', 'strips': 'strips', 'qr': 'qr', 'screen': 'hostwall', 'coloring': 'coloring',
        'studio': 'tab-adjust', 'tools': 'tab-ai', 'collage': 'tab-collage', 'curate': 'tab-curate',
        'customers': 'tab-customers', 'output': 'tab-output'}
SIDE = {'qr': 'guest', 'screen': 'tv'}
# examples with no language: (file under videos/promo-src or frame-studio, name in guide/img/x/)
EX = {'ai': ['e2e/original.jpg', 'e2e/anime.png', 'e2e/oil.png', 'cap/fun-bighead.jpg'],
      'tools': ['cap/ai-orig.jpg', 'cap/ai-bokeh.jpg', 'cap/ai-hall.jpg'],
      'collage': ['cap/collage-1.jpg', 'cap/collage-2.jpg'], 'frames': ['cap/one-frames.webp'],
      'coloring': ['show/p-sketch.webp']}
ICON = {'intro': '✨', 'home': '🏠', 'main': '⚡', 'frames': '🖼️', 'edit': '🎚️', 'design': '✏️', 'ai': '🪄', 'local': '💻',
        'print': '🖨️', 'save': '💾', 'hub': '📡', 'booth': '📸', 'strips': '🎞️', 'qr': '📱', 'screen': '📺',
        'coloring': '🖍️', 'studio': '🎨', 'tools': '🧠', 'collage': '🧩', 'curate': '⭐', 'customers': '🛍️',
        'output': '📦', 'langs': '🌍', 'tips': '💡', 'end': '🧲'}
TEL = {'he': '054-4979771'}
WA = 'https://wa.me/972544979771'


def webp(src, dst, width):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', f"scale='min({width},iw)':-2", '-c:v', 'libwebp',
                    '-quality', '74', dst], check=True)


def shot_src(lang, name):
    for ext in ('.png', '.webp'):
        f = os.path.join(CAP, lang, name + ext)
        if os.path.exists(f):
            return f
    return None


def page(lang, T, have):
    e = html.escape
    ui = T['ui']
    d = 'rtl' if lang in RTL else 'ltr'
    tel = TEL.get(lang, '+972 54-497-9771')
    toc, parts = [], []
    for i, k in enumerate(ORDER, 1):
        s = T[k]
        toc.append(f'<li><a href="#{k}"><span>{ICON[k]}</span>{e(s["t"])}</a></li>')
        body = ''.join(f'<p>{e(x)}</p>' for x in s['p'].split('\n'))
        if s.get('b'):
            body += '<ul class="pts">' + ''.join(f'<li>{e(b)}</li>' for b in s['b']) + '</ul>'
        if k == 'langs':
            body += '<div class="langs">' + ''.join(f'<a href="{l}.html" lang="{l}">{NAMES[l]}</a>' for l in LANGS) + '</div>'
        fig = ''
        if k in SHOT and (lang, SHOT[k]) in have:
            fig = f'<figure class="shot"><img src="img/{lang}/{SHOT[k]}.webp" alt="{e(s["t"])}" loading="lazy" width="1600" height="900"></figure>'
            if k in SIDE and (lang, SIDE[k]) in have:
                fig = (f'<div class="pair">{fig}<figure class="shot side"><img src="img/{lang}/{SIDE[k]}.webp" alt="" '
                       f'loading="lazy"></figure></div>')
        if k in EX:
            fig += '<div class="ex">' + ''.join(f'<img src="img/x/{os.path.splitext(os.path.basename(x))[0]}.webp" alt="" loading="lazy">'
                                                for x in EX[k]) + '</div>'
        if k == 'end':
            body += (f'<p class="cta"><a class="btn gold" href="../download.html?lang={lang}">{e(ui["dl"])}</a>'
                     f'<a class="btn" href="{WA}">💬 WhatsApp {e(tel)}</a></p>')
        parts.append(f'<section class="part" id="{k}"><header><span class="n">{e(ui["step"])} {i}</span>'
                     f'<h2><span class="ic" aria-hidden="true">{ICON[k]}</span>{e(s["t"])}</h2></header>'
                     f'<div class="txt">{body}</div>{fig}</section>')
    pick = ''.join(f'<option value="{l}.html"{" selected" if l == lang else ""}>{NAMES[l]}</option>' for l in LANGS)
    # v283: the narrated guide film in this language (videos/promo-src/guide3.py), above the written parts
    film = (f'<section class="film" aria-label="{e(ui["film"])}"><video src="../media/promo/guide-{lang}.mp4?v=5" poster="../media/promo/guide-{lang}.jpg?v=5" '
            f'controls playsinline preload="none"></video></section>')
    font = FONT.get(lang, "'Noto Sans'")
    return f'''<!DOCTYPE html>
<html lang="{lang}" dir="{d}" data-i18n-fixed="{lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{e(ui["title"])}</title>
<meta name="description" content="{e(ui["sub"])}" />
<link rel="icon" href="../optimus.svg" type="image/svg+xml" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@700;900&family=Heebo:wght@400;500;700&family=Noto+Sans:wght@400;600;700&family=Noto+Sans+Arabic:wght@400;600;700&family=Noto+Sans+SC:wght@400;600;700&display=swap" />
<link rel="stylesheet" href="guide.css" />
<style>body{{font-family:{font},'Noto Sans',system-ui,sans-serif}}</style>
</head>
<body>
<header class="top"><a class="brand" href="../download.html?lang={lang}"><img src="../optimus.svg" alt="" width="34" height="34"><b>Optimus</b></a>
<label class="pick"><span class="sr">{e(ui["lang"])}</span><select onchange="location.href=this.value">{pick}</select></label></header>
<main>
<section class="hero"><p class="eyebrow">Optimus</p><h1>{e(ui["title"])}</h1><p class="sub">{e(ui["sub"])}</p>
<p class="cta"><a class="btn gold" href="../media/guide/optimus-guide-{lang}.pdf" download>{e(ui["pdf"])}</a>
<a class="btn" href="../download.html?lang={lang}">{e(ui["dl"])}</a></p></section>
{film}
<nav class="toc" aria-label="{e(ui["toc"])}"><h2>{e(ui["toc"])}</h2><ol>{''.join(toc)}</ol></nav>
{''.join(parts)}
</main>
<footer class="foot"><p>{e(ui["contact"])}: <a href="{WA}" dir="ltr">{e(tel)}</a></p><p><a href="#">↑ {e(ui["top"])}</a></p></footer>
</body>
</html>
'''


def main():
    have = set()
    for lang in LANGS:
        for name in set(SHOT.values()) | set(SIDE.values()):
            f = shot_src(lang, name)
            if f:
                webp(f, os.path.join(OUT, 'img', lang, name + '.webp'), 1100 if name in ('guest',) else 1600)
                have.add((lang, name))
    for k, files in EX.items():
        for x in files:
            f = os.path.join(ROOT, x) if x.startswith('show/') else os.path.join(SRC, x)
            webp(f, os.path.join(OUT, 'img', 'x', os.path.splitext(os.path.basename(x))[0] + '.webp'), 700)
    for lang in LANGS:
        T = json.load(open(os.path.join(OUT, 'text', lang + '.json'), encoding='utf-8'))
        miss = [k for k in ORDER if k not in T] + [k for k in SHOT if (lang, SHOT[k]) not in have]
        open(os.path.join(OUT, lang + '.html'), 'w', encoding='utf-8').write(page(lang, T, have))
        print(lang, 'ok' if not miss else 'missing: ' + ', '.join(miss))
    # guide/ itself: the visitor's language (?lang= first, then the language chosen on the site), else Hebrew in Israel, else English
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write('''<!DOCTYPE html>
<html lang="he" data-i18n-fixed="he"><head><meta charset="utf-8" /><title>Optimus · Guide</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<script>(function () {
  var L = %s, q = (location.search.match(/[?&]lang=([a-z]{2})/) || [])[1], ls = navigator.languages || [navigator.language || ''];
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }
  var saved = null; try { saved = localStorage.getItem('fs-lang'); } catch (e) { /* private mode */ }
  var pick = L.indexOf(q) >= 0 ? q : L.indexOf(saved) >= 0 ? saved : null;
  for (var i = 0; !pick && i < ls.length; i++) { var c = String(ls[i]).slice(0, 2).toLowerCase(); if (c !== 'en' && L.indexOf(c) >= 0) pick = c; }
  if (!pick) pick = /^(he|iw)/i.test(ls.join(',')) || /Jerusalem|Tel_Aviv/.test(tz) ? 'he' : 'en';
  location.replace(pick + '.html' + location.hash);
})();</script></head>
<body><p><a href="he.html">עברית</a> · <a href="en.html">English</a></p></body></html>
''' % json.dumps(LANGS))


if __name__ == '__main__':
    main()
