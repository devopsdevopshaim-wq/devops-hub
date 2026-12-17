"""Draw the Harat CAD icon (the site's favicon: an orange chevron with a bar on a dark rounded square)
to build/icon.png (512) and build/icon.ico. Usage: python3 cad-desktop/scripts/make-icon.py"""
import os
from PIL import Image, ImageDraw

S = 4
W = 512 * S
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build')
os.makedirs(out, exist_ok=True)
img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([0, 0, W - 1, W - 1], radius=112 * S, fill='#17202e')
k = 16 * S  # favicon viewBox 32 -> 512
def p(x, y): return (x * k, y * k)
w = int(2.8 * k)
orange = '#f2711c'
for a, b in [((9, 23), (16, 8)), ((16, 8), (23, 23)), ((11.5, 18), (20.5, 18))]:
    d.line([p(*a), p(*b)], fill=orange, width=w)
for c in [(9, 23), (16, 8), (23, 23), (11.5, 18), (20.5, 18)]:
    x, y = p(*c); r = w / 2
    d.ellipse([x - r, y - r, x + r, y + r], fill=orange)
icon = img.resize((512, 512), Image.LANCZOS)
icon.save(os.path.join(out, 'icon.png'))
icon.save(os.path.join(out, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('wrote build/icon.png and build/icon.ico')
