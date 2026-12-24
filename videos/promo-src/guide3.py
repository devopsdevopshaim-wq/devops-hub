#!/usr/bin/env python3
"""Builds the new guide film "אופטימוס · המדריך" / "Optimus · The guide" (all updates to v279), in the program's 11 languages.

  python3 videos/promo-src/guide3.py he en     -> videos/promo-optimus-guide3-<lang>/   (then: npx hyperframes render)
  python3 videos/promo-src/guide3.py --dry he  (durations guessed from the text, for a look before the voice is ready)

Sources: optimus-guide-3/script.json (the narration), optimus-guide-3/voice/<lang>/<id>.m4a (spoken by frame-tts.yml with
the Gemini voice Sulafat, slug optimus-guide-3), optimus-guide-3/cap/<lang>/*.png (the program's screens in that language,
capture/cap-guide3.cjs), and examples from cap/, e2e/ and frame-studio/show/. The layout, camera moves and captions come
from tutorial.py and guide.py.
"""
import json, os, shutil, subprocess, sys
import build as B
import tutorial as T
from build import esc, GOLD, INK, DARK

ROOT = B.ROOT
G = os.path.join(ROOT, 'optimus-guide-3')
W, H = T.W, T.H
LEAD, TAIL, OV = T.LEAD, T.TAIL, T.OV
NAMES = {'he': ('עבודה מהירה', 'סטודיו עיצוב'), 'en': ('Quick workspace', 'Design studio')}

def L(he, en):
    return {'he': he, 'en': en}

# per scene: chip (he, en), head and points per language, shots (screen, centre x, centre y, zoom), examples
SCENES = {
    'intro': dict(kind='title', img='g-quick-main', he=('אופטימוס · המדריך', 'כל התוכנה, כולל כל החידושים'), en=('Optimus · The guide', 'The whole program, with every new feature')),
    'home': dict(chip=L('מסך הבית', 'Home'), he=('שישה מצבי עבודה', ['מגנטים ועיצובי AI', 'עמדת צילום, QR וסטריפים', 'מקשים 1 עד 6']),
                 en=('Six working modes', ['Magnets and AI designs', 'Photo booth, QR and strips', 'Keys 1 to 6']),
                 shots=[('g-home', .5, .5, 1), ('g-home', .5, .45, 1.45)]),
    'main': dict(chip=L('עבודה מהירה · ראשי', 'Quick workspace · Main'), he=('העבודה המהירה', ['תמונות או תיקייה שלמה', 'עותקים לפי מספר האנשים', 'הכול בשורה אחת למעלה']),
                 en=('The quick workspace', ['Photos or a whole folder', 'Copies by the number of people', 'Everything in one top row']),
                 shots=[('g-quick-main', .5, .5, 1), ('g-quick-main', .7, .4, 1.7), ('g-quick-main', .5, .06, 2.2)]),
    'frames': dict(chip=L('מסגרות', 'Frames'), he=('מסגרות', ['מסגרת לאורך ולרוחב', 'מסגרת אישית לאירוע', 'PNG משלכם']),
                   en=('Frames', ['Portrait and landscape frames', 'A personal frame for the event', 'Your own PNG']),
                   shots=[('g-tab-frames', .5, .5, 1), ('g-tab-frames', .88, .35, 1.9)], ex=[('cap/one-frames.webp', L('מסגרת לכל כיוון', 'A frame for each side'), 1.78)]),
    'edit': dict(chip=L('עבודה מהירה · ערוך תמונה', 'Quick workspace · Edit photo'), he=('ערוך תמונה', ['1, 2, 4, 6 או 9 ביחד', 'עריכה אוטומטית מקצועית', 'ביטול וחזרה']),
                 en=('Edit photo', ['1, 2, 4, 6 or 9 at a time', 'Professional auto edit', 'Undo and redo']),
                 shots=[('g-quick-edit', .5, .5, 1), ('g-quick-edit', .4, .5, 1.5)]),
    'design': dict(chip=L('עבודה מהירה · עורך מלא', 'Quick workspace · Full editor'), he=('העורך המלא', ['טקסט, אימוג׳י ולוגו', 'חיתוך, סיבוב וגרירה', 'כל המסומנות ביחד']),
                   en=('The full editor', ['Text, emoji and logo', 'Crop, rotate and drag', 'All marked photos at once']),
                   shots=[('g-quick-design', .5, .5, 1), ('g-quick-design', .88, .45, 1.8)]),
    'ai': dict(chip=L('עיצובי AI', 'AI designs'), he=('עיצובי AI', ['גיבורי על, תחפושות, פנטזיה', 'ציור שמן, אנימה, קריקטורה', 'האנשים האמיתיים נשמרים']),
               en=('AI designs', ['Superheroes, costumes, fantasy', 'Oil painting, anime, caricature', 'The real people are kept']),
               shots=[('g-quick-ai', .5, .5, 1), ('g-quick-ai', .2, .3, 1.6)],
               ex=[('e2e/original.jpg', L('המקור', 'Original'), .667), ('e2e/anime.png', L('אנימה', 'Anime'), .667), ('e2e/oil.png', L('ציור שמן', 'Oil painting'), .667), ('cap/fun-bighead.jpg', L('ראש גדול', 'Big head'), .667)]),
    'local': dict(chip=L('AI על המחשב', 'AI on the computer'), he=('AI בלי אינטרנט', ['יורד ומותקן לבד', 'נשאר טעון: מהיר יותר', 'עם אינטרנט: לענן המהיר']),
                  en=('AI without internet', ['Downloads and installs itself', 'Stays loaded: faster', 'Online: the fast cloud']),
                  shots=[('g-settings', .5, .5, 1), ('g-quick-ai', .5, .55, 1.5)], wipe=True),
    'print': dict(chip=L('הדפסה', 'Printing'), he=('הדפסה', ['המדפסת נבחרת לבד', '1, 2 או 4 על 15×20', 'ערכת נייר ודיו נלמדת']),
                  en=('Printing', ['The printer is chosen by itself', '1, 2 or 4 on a 15×20 sheet', 'Paper and ink kits learnt']),
                  shots=[('g-quick-print', .5, .5, 1), ('g-quick-print', .45, .5, 1.6), ('g-quick-print', .85, .45, 1.8)]),
    'save': dict(chip=L('שמירה ושליחה', 'Save and send'), he=('שמירה ושליחה', ['קובץ לכל עותק', 'בתיקייה שבחרתם', 'וואטסאפ ומייל']),
                 en=('Save and send', ['One file for each copy', 'In the folder you chose', 'WhatsApp and email']),
                 shots=[('g-send', .5, .5, 1), ('g-send', .6, .6, 1.6)]),
    'hub': dict(chip=L('מרכז האירוע', 'Event hub'), he=('מרכז האירוע', ['תיקיית המצלמה', 'בדיקה, מסגרת והדפסה', 'לוח בקרה חי']),
                en=('The event hub', ['The camera folder', 'Checked, framed and printed', 'A live dashboard']),
                shots=[('g-quick-hub', .5, .5, 1), ('g-quick-hub', .85, .35, 1.7), ('hub-live', .5, .5, 1)]),
    'booth': dict(chip=L('עמדת צילום', 'Photo booth'), he=('עמדת צילום', ['מצלמה פנימית או חיצונית', 'עיצוב, גודל ועותקים', 'רואים מה יודפס']),
                  en=('Photo booth', ['Built-in or external camera', 'Design, size and copies', 'See what will print']),
                  shots=[('g-booth', .5, .5, 1), ('g-booth', .6, .4, 1.5)]),
    'strips': dict(chip=L('סטריפים', 'Strips'), he=('סטריפים', ['2 או 3 תמונות', 'ממורכז על הפנים', 'שתי רצועות בדף']),
                   en=('Photo strips', ['2 or 3 photos', 'Centred on the faces', 'Two strips per sheet']),
                   shots=[('g-strips', .5, .5, 1), ('g-strips', .55, .35, 1.8)]),
    'qr': dict(chip=L('QR לאורחים', 'Guests\' QR'), he=('האורחים שולחים', ['סורקים QR', 'בוחרים מוצר ותמונה', 'רואים את ההדפסה בזמן אמת']),
               en=('Guests send photos', ['They scan a QR code', 'Choose a product and a photo', 'Watch their print live']),
               shots=[('g-qr', .5, .5, 1), ('g-tab-live', .88, .35, 1.8)], ex=[('g-guest', L('בטלפון של האורח', 'On the guest\'s phone'), .465)]),
    'screen': dict(chip=L('מסך האולם', 'Hall screen'), he=('מסך האולם', ['כל טלוויזיה או מקרן', 'תמונות בעלי השמחה', 'שליטה מאופטימוס']),
                   en=('The hall screen', ['Any TV or projector', 'The hosts\' photos', 'Controlled from Optimus']),
                   shots=[('g-hostwall', .5, .45, 1.15), ('g-tv', .5, .5, 1)], en_shots=[('g-hostwall', .5, .42, 1.2), ('g-hostwall', .5, .4, 1.6)]),
    'coloring': dict(chip=L('דפי צביעה', 'Coloring pages'), he=('דפי צביעה', ['כל תמונה לדף צביעה', 'חוברת עם שער', 'משחקים מהתמונות']),
                     en=('Coloring pages', ['Every photo a coloring page', 'A booklet with a cover', 'Games from the photos']),
                     shots=[('g-coloring', .5, .5, 1), ('g-coloring', .5, .5, 1.6)], ex=[('show/p-sketch.webp', L('קווים ברורים', 'Clear lines'), .75)]),
    'studio': dict(chip=L('סטודיו עיצוב · עריכה', 'Design studio · Edit'), he=('סטודיו העיצוב', ['חשיפה, צבע, חדות', 'היסטוגרמה ויישור', 'לכל התמונות בלחיצה']),
                   en=('The design studio', ['Exposure, colour, sharpness', 'Histogram and straightening', 'To every photo in one click']),
                   shots=[('g-tab-adjust', .5, .5, 1), ('g-tab-adjust', .85, .35, 1.9), ('g-tab-filters', .85, .4, 1.9)]),
    'tools': dict(chip=L('כלים חכמים', 'Smart tools'), he=('כלים חכמים', ['הסרת רקע וטשטוש', 'תאורת אולם ושיפור פנים', 'חדות לתמונות מהטלפון']),
                  en=('Smart tools', ['Background removal and blur', 'Hall light and face enhance', 'Sharp phone photos']),
                  shots=[('g-tab-ai', .5, .5, 1), ('g-tab-ai', .85, .35, 1.9)],
                  ex=[('cap/ai-orig.jpg', L('המקור', 'Original'), .667), ('cap/ai-bokeh.jpg', L('טשטוש רקע', 'Background blur'), .667), ('cap/ai-hall.jpg', L('תאורת אולם', 'Hall light'), .667)]),
    'collage': dict(chip=L('קולאז׳', 'Collage'), he=('קולאז׳', ['לוח מכמה תמונות', 'לב, עיגול, פולארויד', 'מדפיסים כרגיל']),
                    en=('Collage', ['One board, many photos', 'Heart, circle, polaroid', 'Print like any photo']),
                    shots=[('g-tab-collage', .5, .5, 1), ('g-tab-collage', .86, .3, 1.9)], ex=[('cap/collage-1.jpg', L('קולאז׳', 'Collage'), .667), ('cap/collage-2.jpg', L('קולאז׳', 'Collage'), .667)]),
    'curate': dict(chip=L('בחירה ומצגת', 'Select and slideshow'), he=('בחירה ומצגת', ['עיניים עצומות וטשטוש', 'תמונה רכה נתפסת לפני הדפסה', 'מצגת לסיום הערב']),
                   en=('Select and slideshow', ['Closed eyes and blur', 'Soft photos caught before print', 'A slideshow for the end']),
                   shots=[('g-tab-curate', .5, .5, 1), ('g-tab-curate', .86, .35, 1.9)]),
    'customers': dict(chip=L('תמונות לקוחות', 'Customer photos'), he=('תמונות לקוחות', ['מה שהאורחים הזמינו', 'עם השם וההקדשה', 'מוכן לעריכה ולהדפסה']),
                      en=('Customer photos', ['What the guests ordered', 'With the name and greeting', 'Ready to edit and print']),
                      shots=[('g-tab-customers', .5, .5, 1), ('g-tab-customers', .86, .3, 1.9)]),
    'output': dict(chip=L('סיום הערב', 'End of the evening'), he=('סיום הערב', ['קבצים או PDF', 'ZIP אחד עם הכול', 'תיקיית אירוע']),
                   en=('End of the evening', ['Files or a PDF', 'One ZIP with everything', 'An event folder']),
                   shots=[('g-tab-output', .5, .5, 1), ('g-tab-output', .86, .35, 1.9)]),
    'langs': dict(kind='langs', he=('11 שפות', 'נבחרת לבד לפי המחשב'), en=('11 languages', 'Picked by itself from the computer')),
    'tips': dict(kind='tips', he=('שלושה טיפים', [('🖱️', 'עכבר על כפתור: הסבר קצר'), ('⌨️', 'Ctrl+K: חיפוש כל הפעולות'), ('❓', 'סימן שאלה: המדריך')]),
                 en=('Three tips', [('🖱️', 'Mouse on a button: a short tip'), ('⌨️', 'Ctrl+K: search every action'), ('❓', 'Question mark: the guide')])),
    'end': dict(kind='end', he=('אופטימוס', 'מגנטים ותמונות לאירועים, במקום אחד', 'שאלות? חיים כאן בשבילכם', 'טלפון / וואטסאפ'),
                en=('Optimus', 'Event magnets and photos, in one place', 'Questions? Haim is here for you', 'Phone / WhatsApp')),
}
MIRROR_NOT = ('g-home', 'g-hostwall', 'g-tv', 'g-guest')
LANG_NAMES = ['עברית', 'English', 'Español', 'Português', 'Français', 'Deutsch', 'العربية', '简体中文', 'Русский', 'Italiano', 'Türkçe']


def chip(sc, lang, text, t0=0.3):
    tside, _ = T.side(lang)
    sc.add(f'<div class="chip" id="{sc.sid}-step" style="{tside}:80px;top:150px;font-size:28px;background:rgba(214,183,126,.16);color:{GOLD};border:1px solid rgba(214,183,126,.45)">{esc(text)}</div>')
    sc.tw(f'tl.fromTo("#{sc.sid}-step", {{opacity:0, y:-14}}, {{opacity:1, y:0, duration:0.4, ease:"expo.out"}}, {t0:.2f});')


def examples(sc, lang, ex, voice_t, secs):
    """Real results as cards rising over the lower part of the screen, one after another."""
    ch, gap = 420, 26
    ws = [int(ch * r) for _, _, r in ex]
    total = sum(ws) + gap * (len(ex) - 1)
    _, bside = T.side(lang)
    left0 = 70 + (1120 - total) / 2 if bside == 'left' else W - 70 - 1120 + (1120 - total) / 2
    for i, (src, label, r) in enumerate(ex):
        x0 = left0 + sum(ws[:i]) + gap * i
        rot = (-4, 2, -1, 3)[i % 4]
        cid = f'{sc.sid}-x{i}'
        img = f'assets/cap/{src}.webp' if src.startswith('g-') else f'assets/{src}'
        sc.add(f'<div id="{cid}" style="position:absolute;left:{x0:.0f}px;top:360px;width:{ws[i]}px;height:{ch}px;border-radius:14px;overflow:hidden;background:#000;'
               f'box-shadow:0 30px 70px rgba(0,0,0,.65),0 0 0 4px #fff;transform:rotate({rot}deg);opacity:0">'
               f'<img class="full" src="{img}" alt="" style="object-fit:cover;object-position:50% 0%">'
               f'<div class="chip" style="left:50%;bottom:12px;transform:translateX(-50%);font-size:24px;background:{GOLD};color:{INK};white-space:nowrap{T.WRAP(ws[i]) if lang in MORE else ""}">{esc(label[lang])}</div></div>')
        t = voice_t + secs * 0.38 + i * 0.75
        sc.tw(f'tl.fromTo("#{cid}", {{opacity:0, y:80, scale:0.85}}, {{opacity:1, y:0, scale:1, duration:0.6, ease:"back.out(1.5)"}}, {t:.2f});')


def s_screen(sc, lang, f, voice_t, secs):
    head, pts = f[lang]
    sc.add(f'<div style="position:absolute;inset:0;background:radial-gradient(120% 100% at 50% 0%,#221c17 0%,{DARK} 70%)"></div>')
    shots = f.get(lang + '_shots') or f['shots']
    if T.ltr(lang):   # the program's own screens are mirrored in a left-to-right language: so is the camera's aim
        shots = [(img, 1 - cx if img.startswith('g-') and img not in MIRROR_NOT else cx, cy, k) for img, cx, cy, k in shots]
    T.screen_box(sc, lang, shots, voice_t, secs, f.get('wipe'))
    chip(sc, lang, f['chip'][lang])
    T.text_col(sc, lang, None, head, pts)
    T.points_in(sc, len(pts), voice_t, secs)
    if f.get('ex'):
        examples(sc, lang, f['ex'], voice_t, secs)


def s_tips(sc, lang, f, voice_t, secs):
    head, cards = f[lang]
    d = 'ltr' if T.ltr(lang) else 'rtl'
    sc.add(f'<div style="position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 30%,#2a231c 0%,{DARK} 70%)"></div>')
    sc.add(f'<div class="ttl" id="{sc.sid}-h" style="left:0;right:0;text-align:center;top:150px;font-size:96px;color:#fff">{B.words(head)}</div>')
    sc.tw(f'tl.fromTo("#{sc.sid}-h .w", {{opacity:0, filter:"blur(10px)"}}, {{opacity:1, filter:"blur(0px)", duration:0.32, stagger:0.07}}, 0.4);')
    cw, chh, gap = 520, 360, 50
    x0 = (W - 3 * cw - 2 * gap) / 2
    order = range(3) if T.ltr(lang) else range(2, -1, -1)
    for slot, i in enumerate(order):
        x = x0 + slot * (cw + gap); ic, txt = cards[i]; cid = f'{sc.sid}-c{i}'
        sc.add(f'<div id="{cid}" style="position:absolute;left:{x:.0f}px;top:360px;width:{cw}px;height:{chh}px;border-radius:22px;background:linear-gradient(180deg,#2b241d,#1d1915);'
               f'box-shadow:0 30px 70px rgba(0,0,0,.45),0 0 0 1px rgba(214,183,126,.3);direction:{d};text-align:center;font-family:Heebo">'
               f'<div style="font-size:96px;margin-top:40px">{ic}</div>'
               f'<div style="font-size:40px;font-weight:600;color:#f3e7d3;margin:20px 30px 0;line-height:1.3">{esc(txt)}</div></div>')
        t = voice_t + 0.3 + i * max(1.2, (secs - 1.5) / 3)
        sc.tw(f'tl.fromTo("#{cid}", {{opacity:0, y:40, scale:0.94}}, {{opacity:1, y:0, scale:1, duration:0.55, ease:"back.out(1.4)"}}, {t:.2f});')


def s_langs(sc, lang, f, voice_t, secs):
    """The eleven languages appear one by one, as they are named, around the settings screen."""
    head, sub = f[lang]
    sc.add(f'<div style="position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 30%,#2a231c 0%,{DARK} 70%)"></div>')
    sc.add(f'<div class="ttl" id="{sc.sid}-h" style="left:0;right:0;text-align:center;top:120px;font-size:110px;color:#fff">{B.words(head)}</div>')
    sc.tw(f'tl.fromTo("#{sc.sid}-h .w", {{opacity:0, filter:"blur(10px)"}}, {{opacity:1, filter:"blur(0px)", duration:0.35, stagger:0.08}}, 0.35);')
    sc.add(f'<div class="sub" id="{sc.sid}-s" style="left:0;right:0;text-align:center;top:270px;font-size:42px;color:{GOLD}">{esc(sub)}</div>')
    sc.tw(f'tl.fromTo("#{sc.sid}-s", {{opacity:0}}, {{opacity:1, duration:0.4}}, {voice_t + secs * 0.7:.2f});')
    cols, cw, chh, gx, gy = 4, 380, 120, 36, 34
    rows = (len(LANG_NAMES) + cols - 1) // cols
    for i, nm in enumerate(LANG_NAMES):
        r, c = divmod(i, cols)
        n_in_row = min(cols, len(LANG_NAMES) - r * cols)
        x0 = (W - n_in_row * cw - (n_in_row - 1) * gx) / 2
        cc = c if T.ltr(lang) else n_in_row - 1 - c
        x, y = x0 + cc * (cw + gx), 380 + r * (chh + gy)
        cid = f'{sc.sid}-l{i}'
        sc.add(f'<div id="{cid}" style="position:absolute;left:{x:.0f}px;top:{y}px;width:{cw}px;height:{chh}px;border-radius:20px;background:linear-gradient(180deg,#2b241d,#1d1915);'
               f'box-shadow:0 20px 50px rgba(0,0,0,.4),0 0 0 1px rgba(214,183,126,.35);display:flex;align-items:center;justify-content:center;font-family:Heebo,\'Noto Sans\',sans-serif;font-size:46px;font-weight:700;color:#f3e7d3">{esc(nm)}</div>')
        t = voice_t + 0.3 + i * (secs * 0.62 / len(LANG_NAMES))
        sc.tw(f'tl.fromTo("#{cid}", {{opacity:0, y:24, scale:0.9}}, {{opacity:1, y:0, scale:1, duration:0.4, ease:"back.out(1.6)"}}, {t:.2f});')


KIND = dict(title=T.s_title, end=T.s_end, screen=s_screen, tips=s_tips, langs=s_langs)

# ---------- the 9 other languages: texts from frame-studio/guide/text/<lang>.json and optimus-guide-3/film-i18n.json ----------
MORE = ['es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr']
EXTRA = json.load(open(os.path.join(G, 'film-i18n.json'), encoding='utf-8'))
GUIDE_TEXT = os.path.join(B.FS, 'guide', 'text')


def add_langs():
    order = [s['id'] for s in json.load(open(os.path.join(G, 'script.json'), encoding='utf-8'))['scenes']]
    for lang in MORE:
        tx = json.load(open(os.path.join(GUIDE_TEXT, lang + '.json'), encoding='utf-8')); ex = EXTRA[lang]
        T.WIPE[lang] = ex['wipe']
        for k, f in SCENES.items():
            t = tx[k]
            kind = f.get('kind')
            if kind == 'title':
                f[lang] = tuple(ex['title'])
            elif kind == 'langs':
                f[lang] = (t['t'], ex['langs_sub'])
            elif kind == 'tips':
                f[lang] = (t['t'], [(ic, b) for (ic, _), b in zip(f['en'][1], t['b'])])
            elif kind == 'end':
                f[lang] = tuple(ex['end'])
            else:
                f[lang] = (t['t'], t['b'])
                f['chip'][lang] = ex['part'].format(n=order.index(k) + 1)
            for _src, label, _r in f.get('ex', []):
                label[lang] = ex['ex'][label['en']]


add_langs()
# Heebo and Frank Ruhl Libre have Hebrew and basic Latin only: other scripts get Noto Sans (Latin+, Cyrillic), Noto Sans
# Arabic, and the system's WenQuanYi Zen Hei for Chinese (the film is rendered on this machine)
NOTO = '\n'.join("@font-face{font-family:'%s';font-weight:%d;font-display:block;src:url('assets/fonts/%s-%d-%s.woff2') format('woff2');unicode-range:%s}" % (fam, w, ff, w, sub, rng)
                 for fam, ff, subs in (('Noto Sans', 'NotoSans', (('cyrillic', 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116'), ('latin-ext', 'U+0000-024F, U+1E00-1EFF, U+2000-206F, U+20A0-20C0'))),
                                       ('Noto Sans Arabic', 'NotoSansArabic', (('arabic', 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200E'),)))
                 for w in (400, 500, 700, 900) for sub, rng in subs)
STACK = "'Noto Sans','Noto Sans Arabic','WenQuanYi Zen Hei',sans-serif"


class Sc(T.Sc):
    def html(self):
        h = super().html()
        if self.lang in ('he', 'en'):
            return h
        h = h.replace("font-family:'Frank Ruhl Libre',serif", 'font-family:' + STACK).replace("font-family:'Heebo',sans-serif", 'font-family:' + STACK)
        h = h.replace('font-family:Heebo,', 'font-family:').replace('font-family:Heebo"', 'font-family:' + STACK.replace("'", '&#39;') + '"')
        return h.replace('<style>', '<style>\n' + NOTO, 1)


def voices(lang):
    """The Gemini voice (voice/<lang>/, frame-tts.yml) when every scene has one, else the Edge voice (voice_edge.py)."""
    script = json.load(open(os.path.join(G, 'script.json'), encoding='utf-8'))
    ids = [s['id'] for s in script['scenes']]
    for rep_name, sub in (('report.json', lang), ('report-edge.json', lang + '-edge')):
        f = os.path.join(G, 'voice', rep_name)
        rep = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {'langs': {}}
        secs = {s['id']: s['seconds'] for s in rep['langs'].get(lang, {}).get('scenes', []) if s.get('seconds')}
        if all(i in secs and os.path.exists(os.path.join(G, 'voice', sub, i + '.m4a')) for i in ids):
            return secs, os.path.join(G, 'voice', sub)
    return {}, os.path.join(G, 'voice', lang)


def build(lang, dry=False):
    script = json.load(open(os.path.join(G, 'script.json'), encoding='utf-8'))
    secs, vdir = voices(lang)
    T.PHONE = '054-4979771' if lang == 'he' else '+972 54-497-9771'
    missing = [s['id'] for s in script['scenes'] if s['id'] not in secs]
    if missing and not dry:
        sys.exit(f'{lang}: no voice yet for {len(missing)} scenes: {", ".join(missing)} (run frame-tts.yml or voice_edge.py, or --dry)')
    for s in script['scenes']:
        secs.setdefault(s['id'], round(len(s[lang]) / (13.0 if lang == 'he' else 15.0), 2))
    dst = os.path.join(B.VID, f'promo-optimus-guide3-{lang}')
    if os.path.isdir(os.path.join(dst, 'compositions')):
        shutil.rmtree(os.path.join(dst, 'compositions'))
    os.makedirs(os.path.join(dst, 'compositions'), exist_ok=True)
    B.copy_assets(dst)
    a = os.path.join(dst, 'assets')
    cap = os.path.join(G, 'cap', lang)
    for f in os.listdir(cap):   # the screens (webp; a fresh capture's png is turned into webp first)
        if f.endswith('.png'):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(cap, f), '-c:v', 'libwebp', '-quality', '90', os.path.join(cap, f[:-4] + '.webp')], check=True)
            os.remove(os.path.join(cap, f))
    for f in os.listdir(cap):
        if f.endswith('.webp'):
            shutil.copy2(os.path.join(cap, f), os.path.join(a, 'cap', 'g-' + f))
    os.makedirs(os.path.join(a, 'voice'), exist_ok=True)
    hosts, audio, t = [], [], 0.0
    for i, sc_ in enumerate(script['scenes']):
        sid_ = sc_['id']; f = SCENES[sid_]; v = secs[sid_]
        dur = LEAD + v + TAIL + (1.6 if f.get('kind') == 'end' else 0)
        sid = f's{i + 1}-{sid_}'
        sc = Sc(sid, dur, lang)
        if i > 0:
            B.enter(sc, ['wipe', 'zoom', 'iris'][i % 3] if f.get('kind') else 'zoom')
        KIND[f.get('kind', 'screen')](sc, lang, f, LEAD, v)
        if f.get('kind') != 'end':
            T.cap_bar(sc, lang, sc_[lang], LEAD, v)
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
        audio.insert(0, f'      <audio id="bgm" class="clip" src="assets/music/bed.m4a" data-start="0" data-duration="{total:.2f}" data-track-index="10" data-volume="0.11"></audio>')
    index = f"""<!doctype html>
<html lang="{lang}">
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
        json.dump({"name": f"promo-optimus-guide3-{lang}", "private": True, "type": "module",
                   "scripts": {"check": "npx --yes hyperframes@0.8.185 check", "render": "npx --yes hyperframes@0.8.185 render"}}, fh, indent=2)
    print(f'promo-optimus-guide3-{lang}: {W}x{H}, {total}s, {len(script["scenes"])} scenes, voice {os.path.basename(vdir)}' + (f', {len(missing)} without voice (dry)' if missing else ''))
    return dst


if __name__ == '__main__':
    args = sys.argv[1:]; dry = '--dry' in args
    for lang in [x for x in args if not x.startswith('--')] or ['he', 'en']:
        build(lang, dry)
