#!/usr/bin/env python3
"""Builds the English tab-by-tab video series "Optimus · In depth": 14 films, one for each main area of the program,
each 3 to 5 minutes, with the Edge voice (en-US-AvaMultilingualNeural).

  python3 videos/promo-src/series.py write            -> optimus-series/<slug>/script.json for voice_edge.py
  python3 videos/promo-src/voice_edge.py optimus-series/<slug> en
  python3 videos/promo-src/series.py build [slug ...] -> videos/promo-optimus-series-<slug>/   (then: npx hyperframes render)

Screens: optimus-series/cap/*.png (capture/cap-series.cjs, English studio). Layout, camera moves and captions come from
tutorial.py and guide3.py. The narration is in optimus-series/films.py.
"""
import json, os, shutil, subprocess, sys
import build as B
import tutorial as T
import guide3 as G3
from build import esc, GOLD, INK, DARK

ROOT = B.ROOT
S = os.path.join(ROOT, 'optimus-series')
sys.path.insert(0, S)
from films import FILMS   # noqa: E402

W, H = T.W, T.H
LEAD, TAIL, OV = T.LEAD, T.TAIL, T.OV
LANG = 'en'


def s_screen(sc, lang, f, voice_t, secs):
    head, pts = f['en']
    sc.add(f'<div style="position:absolute;inset:0;background:radial-gradient(120% 100% at 50% 0%,#221c17 0%,{DARK} 70%)"></div>')
    shots = [(img, cx, cy, min(k, 2.2)) for img, cx, cy, k in f['shots']]   # closer than this shows empty space and soft text
    T.screen_box(sc, lang, shots, voice_t, secs, f.get('wipe'))
    G3.chip(sc, lang, f['chip'])
    T.text_col(sc, lang, None, head, pts)
    T.points_in(sc, len(pts), voice_t, secs)
    if f.get('ex'):
        G3.examples(sc, lang, [(src, {'en': label}, r) for src, label, r in f['ex']], voice_t, secs)


def s_title(sc, lang, f, voice_t, secs):
    T.s_title(sc, lang, {'img': f['img'], 'en': f['en']}, voice_t, secs)
    n = len(f['en'][0])
    if n > 22:   # a long name gets a smaller title, so it stays on the screen (130px fits about 22 letters)
        sc.body = [b.replace('font-size:130px', f'font-size:{int(130 * 22 / n)}px') for b in sc.body]
    sc.add(f'<div class="chip" id="{sc.sid}-ep" style="left:50%;top:690px;transform:translateX(-50%);font-size:30px;background:rgba(214,183,126,.16);color:{GOLD};border:1px solid rgba(214,183,126,.45)">{esc(f["ep"])}</div>')
    sc.tw(f'tl.fromTo("#{sc.sid}-ep", {{opacity:0}}, {{opacity:1, duration:0.5}}, 1.6);')


KIND = dict(title=s_title, end=T.s_end, screen=s_screen, cards=G3.s_tips)


def scenes(film):
    out = []
    for s in film['scenes']:
        s = dict(s)
        s.setdefault('kind', 'screen')
        if s['kind'] == 'screen':
            s.setdefault('chip', film['chip'])
        out.append(s)
    return out


def write():
    for film in FILMS:
        d = os.path.join(S, film['slug']); os.makedirs(d, exist_ok=True)
        js = {'_note': 'Narration of the series film "%s" (series.py, films.py). Spoken by voice_edge.py.' % film['title'],
              'slug': 'optimus-series-' + film['slug'], 'langs': ['en'],
              'scenes': [{'id': s['id'], 'en': s['say']} for s in film['scenes']]}
        with open(os.path.join(d, 'script.json'), 'w', encoding='utf-8') as fh:
            json.dump(js, fh, ensure_ascii=False, indent=1)
        words = sum(len(s['say'].split()) for s in film['scenes'])
        print(f"{film['n']:2} {film['slug']:10} {len(film['scenes']):2} scenes {words} words ~{words / 2.45 + len(film['scenes']) * 1.3:.0f}s")


def build(film, dry=False):
    d = os.path.join(S, film['slug'])
    rep_f = os.path.join(d, 'voice', 'report-edge.json')
    rep = json.load(open(rep_f, encoding='utf-8')) if os.path.exists(rep_f) else {'langs': {}}
    secs = {s['id']: s['seconds'] for s in rep['langs'].get('en', {}).get('scenes', [])}
    vdir = os.path.join(d, 'voice', 'en-edge')
    sc_list = scenes(film)
    missing = [s['id'] for s in sc_list if s['id'] not in secs]
    if missing and not dry:
        sys.exit(f"{film['slug']}: no voice for {', '.join(missing)} (run voice_edge.py optimus-series/{film['slug']} en)")
    for s in sc_list:
        secs.setdefault(s['id'], round(len(s['say']) / 15.0, 2))
    T.PHONE = '+972 54-497-9771'
    dst = os.path.join(B.VID, f"promo-optimus-series-{film['slug']}")
    if os.path.isdir(os.path.join(dst, 'compositions')):
        shutil.rmtree(os.path.join(dst, 'compositions'))
    os.makedirs(os.path.join(dst, 'compositions'), exist_ok=True)
    B.copy_assets(dst)
    a = os.path.join(dst, 'assets')
    cap = os.path.join(S, 'cap')
    for f in os.listdir(cap):   # the screens as webp (a fresh capture's png is turned into webp first)
        if f.endswith('.png'):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(cap, f), '-c:v', 'libwebp', '-quality', '90', os.path.join(cap, f[:-4] + '.webp')], check=True)
            os.remove(os.path.join(cap, f))
    for f in os.listdir(cap):
        if f.endswith('.webp'):
            shutil.copy2(os.path.join(cap, f), os.path.join(a, 'cap', 'g-' + f))
        elif f.endswith('.jpg'):
            shutil.copy2(os.path.join(cap, f), os.path.join(a, 'cap', f))
    os.makedirs(os.path.join(a, 'voice'), exist_ok=True)
    hosts, audio, t = [], [], 0.0
    for i, s in enumerate(sc_list):
        sid_ = s['id']; v = secs[sid_]
        dur = LEAD + v + TAIL + (1.6 if s['kind'] == 'end' else 0)
        sid = f's{i + 1}-{sid_}'
        sc = T.Sc(sid, dur, LANG)
        if i > 0:
            B.enter(sc, ['wipe', 'zoom', 'iris'][i % 3] if s['kind'] != 'screen' else 'zoom')
        KIND[s['kind']](sc, LANG, s, LEAD, v)
        if s['kind'] != 'end':
            T.cap_bar(sc, LANG, s['say'], LEAD, v)
        with open(os.path.join(dst, 'compositions', sid + '.html'), 'w', encoding='utf-8') as fh:
            fh.write(sc.html())
        hosts.append(f'      <div id="{sid}" data-composition-id="{sid}" data-composition-src="compositions/{sid}.html" data-start="{t:.2f}" data-duration="{dur:.2f}" data-track-index="{1 + i % 2}" data-track-kind="graphics" data-width="{W}" data-height="{H}"></div>')
        clip = os.path.join(vdir, sid_ + '.m4a')
        if os.path.exists(clip):
            shutil.copy2(clip, os.path.join(a, 'voice', sid_ + '.m4a'))
            audio.append(f'      <audio id="vo-{sid_}" class="clip" src="assets/voice/{sid_}.m4a" data-start="{t + LEAD:.2f}" data-duration="{v:.2f}" data-track-index="{20 + i % 2}" data-volume="1"></audio>')
        if i > 0:
            audio.append(f'      <audio id="sfx-w{i}" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="{max(0, t - 0.05):.2f}" data-duration="1.0" data-track-index="11" data-volume="0.22"></audio>')
        t += dur - OV
    total = round(t + OV, 2)
    src = os.path.join(ROOT, 'music', 'pro.m4a')   # "Beauty Flow", Kevin MacLeod, CC BY 4.0 (music/CREDITS.md)
    if os.path.exists(src):
        bed = os.path.join(a, 'music', 'bed.m4a')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-t', f'{total + 1:.2f}', '-i', src, '-af', f'loudnorm=I=-16:TP=-1.5,afade=t=in:d=1,afade=t=out:st={max(0, total - 3):.2f}:d=3', '-c:a', 'aac', '-b:a', '160k', bed], check=True)
        audio.insert(0, f'      <audio id="bgm" class="clip" src="assets/music/bed.m4a" data-start="0" data-duration="{total:.2f}" data-track-index="10" data-volume="0.10"></audio>')
    index = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: {W}px; height: {H}px; overflow: hidden; background: {DARK}; }}
      #root {{ position: relative; width: {W}px; height: {H}px; overflow: hidden; background: {DARK}; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{total:.2f}" data-width="{W}" data-height="{H}">
{chr(10).join(hosts)}
{chr(10).join(audio)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
"""
    with open(os.path.join(dst, 'index.html'), 'w', encoding='utf-8') as fh:
        fh.write(index)
    with open(os.path.join(dst, 'hyperframes.json'), 'w') as fh:
        json.dump({"$schema": "https://hyperframes.heygen.com/schema/hyperframes.json", "paths": {"blocks": "compositions", "assets": "assets"}}, fh, indent=2)
    with open(os.path.join(dst, 'package.json'), 'w') as fh:
        json.dump({"name": f"promo-optimus-series-{film['slug']}", "private": True, "type": "module",
                   "scripts": {"check": "npx --yes hyperframes@0.8.185 check", "render": "npx --yes hyperframes@0.8.185 render"}}, fh, indent=2)
    print(f"promo-optimus-series-{film['slug']}: {total}s, {len(sc_list)} scenes" + (f', {len(missing)} without voice (dry)' if missing else ''))
    return dst


PAGE = os.path.join(B.FS, 'series.html')
OUT = os.path.join(B.FS, 'media', 'promo', 'series')


def page():
    """frame-studio/series.html: the 14 films, each with its poster, a player and a download link."""
    cards = []
    for film in FILMS:
        mp4 = os.path.join(OUT, f"en-{film['slug']}.mp4")
        mins = ''
        if os.path.exists(mp4):
            sec = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], capture_output=True, text=True).stdout or 0)
            mins = f'{int(sec // 60)}:{int(sec % 60):02d}'
        sub = film['scenes'][0]['en'][1]
        heads = [s['en'][0] for s in film['scenes'] if s.get('kind', 'screen') == 'screen'][:6]
        cards.append(f"""  <article class="se-card" id="{film['slug']}">
    <video src="media/promo/series/en-{film['slug']}.mp4" poster="media/promo/series/en-{film['slug']}.jpg" controls playsinline preload="none"></video>
    <div class="se-body">
      <p class="se-ep">Episode {film['n']} of 14{' · ' + mins if mins else ''}</p>
      <h2>{esc(film['title'])}</h2>
      <p class="se-sub">{esc(sub)}</p>
      <p class="se-in">{esc(' · '.join(heads))}</p>
      <a class="se-dl" href="media/promo/series/en-{film['slug']}.mp4" download>⬇ Download (MP4)</a>
    </div>
  </article>""")
    html = f"""<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="robots" content="noai, noimageai" />
<meta name="theme-color" content="#0D0B10" />
<title>Optimus · In depth: 14 video lessons</title>
<meta name="description" content="Fourteen English video lessons, one for every area of Optimus: frames, editing, AI, printing, the event center, the photo booth and more." />
<link rel="icon" href="icon.svg" type="image/svg+xml" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700&family=Heebo:wght@400;500;700&family=Frank+Ruhl+Libre:wght@500;700;900&display=swap" />
<link rel="stylesheet" href="css/download.css" />
<style>
  .dl-btn span {{ text-align: left; }}
  .se-list {{ display: grid; gap: 22px; }}
  .se-card {{ display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 22px; padding: 18px; border: 1px solid var(--line); border-radius: 22px; background: rgba(255,255,255,.025); align-items: center; }}
  .se-card video {{ width: 100%; aspect-ratio: 16 / 9; border-radius: 14px; background: #000; display: block; }}
  .se-ep {{ margin: 0; font: 500 13px 'Heebo', sans-serif; letter-spacing: .14em; color: var(--champ); text-transform: uppercase; }}
  .se-card h2 {{ margin: 6px 0 4px; font: 700 28px/1.15 'Frank Ruhl Libre', serif; }}
  .se-sub {{ margin: 0 0 8px; color: var(--ivory); }}
  .se-in {{ margin: 0 0 14px; color: var(--dim); font-size: 15px; }}
  .se-dl {{ font-weight: 600; text-decoration: none; }}
  .se-toc {{ display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 0 0 30px; padding: 0; list-style: none; }}
  .se-toc a {{ display: inline-block; padding: 6px 14px; border: 1px solid var(--line); border-radius: 999px; color: var(--ivory); text-decoration: none; font-size: 14px; }}
  @media (max-width: 760px) {{ .se-card {{ grid-template-columns: 1fr; }} }}
</style>
</head>
<body>
<header class="dl-top"><a href="./" class="dl-brand"><img src="icon.svg" alt="" width="34" height="34" /><span>Frame Magnets</span></a><a class="dl-back" href="download.html">Download Optimus →</a></header>
<main>
  <section class="dl-hero">
    <p class="dl-eyebrow">OPTIMUS · IN DEPTH</p>
    <h1>14 video lessons</h1>
    <p class="dl-lead">One film for every area of the program, 3 to 4 minutes each, on the real screens and with examples. Watch them in order, or jump to the area you need.</p>
  </section>
  <ul class="se-toc">
{chr(10).join(f'    <li><a href="#{f["slug"]}">{f["n"]}. {esc(f["title"])}</a></li>' for f in FILMS)}
  </ul>
  <div class="se-list">
{chr(10).join(cards)}
  </div>
  <section class="dl-cta">
    <h2>Questions?</h2>
    <p>Haim is here for you: +972 54-497-9771</p>
    <a class="dl-btn small" target="_blank" rel="noopener" href="https://wa.me/972544979771"><span><b>💬 WhatsApp</b></span></a>
  </section>
</main>
<footer class="dl-foot">© Haim Krispin · Frame Magnets · <a href="privacy.html">Privacy</a> · <a href="accessibility.html">Accessibility</a></footer>
</body>
</html>
"""
    with open(PAGE, 'w', encoding='utf-8') as fh:
        fh.write(html)
    print('wrote', PAGE)


def publish(film):
    """renders/guide.mp4 -> media/promo/series/en-<slug>.mp4 (720p) and its poster."""
    src = os.path.join(B.VID, f"promo-optimus-series-{film['slug']}", 'renders', 'guide.mp4')
    os.makedirs(OUT, exist_ok=True)
    dst = os.path.join(OUT, f"en-{film['slug']}.mp4")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', 'scale=1280:720', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27',
                    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', dst], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '4', '-i', dst, '-frames:v', '1', '-q:v', '4', dst[:-4] + '.jpg'], check=True)
    print('published', dst, os.path.getsize(dst) // 1024, 'KB')


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args or args[0] == 'write':
        write()
    elif args[0] == 'page':
        page()
    elif args[0] == 'publish':
        for film in FILMS:
            if film['slug'] in args[1:]:
                publish(film)
    else:
        dry = '--dry' in args
        want = [x for x in args[1:] if not x.startswith('--')]
        for film in FILMS:
            if not want or film['slug'] in want:
                build(film, dry)
