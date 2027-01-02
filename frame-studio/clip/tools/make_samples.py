"""Demo photos: the AI-made people of frame-studio, placed on drawn event-hall backgrounds. Usage: make_samples.py PEOPLE_DIR OUT_DIR"""
import sys, random, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter
src, out = sys.argv[1:3]
SET = [('couple', (1500, 1200), ((58, 38, 34), (150, 98, 66)), 11, .92), ('bride', (1100, 1400), ((214, 190, 170), (248, 232, 216)), 5, .93), ('sample', (1200, 1500), ((36, 40, 62), (118, 78, 92)), 8, .9),
       ('dancer', (1500, 1150), ((40, 22, 58), (150, 52, 110)), 3, .93), ('grandma', (1200, 1400), ((120, 130, 104), (216, 206, 168)), 9, .9), ('henna', (1100, 1400), ((84, 20, 34), (196, 104, 44)), 4, .9)]
for name, (W, H), (a, b), seed, k in SET:
    r = random.Random(seed); bg = Image.new('RGB', (W, H)); d = ImageDraw.Draw(bg)
    for y in range(H): t = (y / H) ** .8; d.line([(0, y), (W, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * (1 - abs(t - .45) * 1.6 if abs(t - .45) < .6 else 0)) for i in range(3)))
    for _ in range(9): x = r.randrange(W); w = r.randrange(40, 160); d.rectangle([x, int(H * .1), x + w, int(H * .8)], fill=tuple(min(255, c + r.randrange(-18, 26)) for c in b))
    bg = bg.filter(ImageFilter.GaussianBlur(46)); li = Image.new('RGB', (W, H)); dl = ImageDraw.Draw(li)
    for _ in range(46): x, y, q = r.randrange(W), int(abs(r.gauss(.28, .2)) * H), r.randrange(14, 48); s = r.uniform(.25, .8); dl.ellipse([x - q, y - q, x + q, y + q], fill=(int(255 * s), int(206 * s), int(140 * s)))
    li = li.filter(ImageFilter.GaussianBlur(5)); bg = ImageChops.screen(bg, li)
    p = Image.open(os.path.join(src, name + '.webp')).convert('RGBA'); s = min(W * k / p.width, H * k / p.height); p = p.resize((int(p.width * s), int(p.height * s)), Image.LANCZOS)
    x = 0 if name == 'sample' else (W - p.width) // 2; y = H - p.height if name != 'dancer' else (H - p.height) // 2
    sh = Image.new('RGBA', (W, H)); sh.paste((0, 0, 0, 120), (x + 14, y + 18), p.split()[3]); bg = Image.alpha_composite(bg.convert('RGBA'), sh.filter(ImageFilter.GaussianBlur(26))); bg.alpha_composite(p, (x, y)); bg.convert('RGB').save(os.path.join(out, name + '.jpg'), quality=86)
