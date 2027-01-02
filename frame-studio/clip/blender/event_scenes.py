# Prime Clip - 3D event scenes for Blender (4.2 or newer; tested on 5.3).
# SPDX-License-Identifier: GPL-2.0-or-later
#
# Two uses of the same scenes:
#   plate  what the website uses. The photo is rendered as a white print, next to a mask, and the
#          corners of the photo are written per frame. The browser then puts any photo into the
#          real Cycles render, instantly.
#   final  a full render with your own photos, on your own computer.
#
#   blender -b --factory-startup --python event_scenes.py -- --scene wedding --photos a.jpg --out out
#   scenes: wedding polaroid gallery birthday stage
import argparse, json, math, os, random, sys
import bpy
from mathutils import Vector, Euler, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser()
ap.add_argument('--scene', default='wedding', choices=['wedding', 'polaroid', 'gallery', 'birthday', 'stage'])
ap.add_argument('--aspect', default='9x16', choices=['9x16', '16x9'])
ap.add_argument('--mode', default='final', choices=['plate', 'final'])
ap.add_argument('--photos', nargs='*', default=[])
ap.add_argument('--out', default='out')
ap.add_argument('--short', type=int, default=0, help='short side in pixels (576 plate, 1080 final)')
ap.add_argument('--samples', type=int, default=0)
ap.add_argument('--seconds', type=float, default=4.0)
ap.add_argument('--fps', type=int, default=25)
ap.add_argument('--only', type=int, nargs='*', help='render only these frames')
ap.add_argument('--hdri', default='')
A = ap.parse_args(argv)
V = A.aspect == '9x16'
PLATE = A.mode == 'plate'
SHORT = A.short or (576 if PLATE else 1080)
N = max(2, round(A.seconds * A.fps))
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
try: bpy.ops.preferences.addon_enable(module='cycles')
except Exception: pass


# ---------------------------------------------------------------- small helpers
def cl(x): return 0.0 if x < 0 else 1.0 if x > 1 else x
def lerp(a, b, t): return a + (b - a) * t
def ease(t): t = cl(t); return t * t * (3 - 2 * t)
def eout(t): t = cl(t); return 1 - (1 - t) ** 3
def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.0,)

def mat(name, col='#ffffff', rough=.5, metal=0.0, emit=0.0, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(col)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = rgb(col)
        b.inputs['Emission Strength'].default_value = emit
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def noise_mat(name, c1, c2, scale=6, rough=.5, stretch=(1, 1, 1), bump=.0, detail=6, distort=0.0, sharp=(.35, .65)):
    m = mat(name, c1, rough)
    nt, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
    co, mp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeMapping')
    n, r = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Scale'].default_value = stretch
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    n.inputs['Distortion'].default_value = distort
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = sharp
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = rgb(c1), rgb(c2)
    nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
        nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def add(kind, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(location=loc, rotation=rot, **kw)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(m)
    if smooth and kind != 'plane' and kind != 'cube':
        for p in o.data.polygons: p.use_smooth = True
    return o

def box(m, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, parent=None):
    o = add('cube', m, loc, rot, size=1)
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    if parent: o.parent = parent
    return o

def empty(loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new('e', None); S.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    return o

def aim(o, target): o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()

def area(loc, target, power, size, col='#fff1e0'):
    l = bpy.data.lights.new('a', 'AREA'); l.energy, l.size, l.color = power, size, rgb(col)[:3]
    o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = loc; aim(o, target)
    return o

def world(col='#ffffff', strength=.3, hdri=''):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    out = nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value, bg.inputs[1].default_value = rgb(col), strength
    path = A.hdri or hdri
    if path and os.path.exists(path):
        t = nt.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(os.path.abspath(path))
        nt.links.new(t.outputs[0], bg.inputs[0])

HERE = os.path.dirname(os.path.abspath(__file__))
HDRI = next((p for p in (os.path.join(HERE, 'apartment.exr'), os.path.join(HERE, '..', '..', 'studio', 'hdri', 'apartment.exr')) if os.path.exists(p)), '')

# ---------------------------------------------------------------- photo slots
SLOTS = []      # {o: plane, aspect, w, h, refl}
def photo(w, h, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), emit=0.0, coat=.0):
    """A photo print, w by h, standing in its own XY plane."""
    i = len(SLOTS)
    me = bpy.data.meshes.new('photo')
    x, y = w / 2, h / 2
    me.from_pydata([(-x, y, 0), (x, y, 0), (x, -y, 0), (-x, -y, 0)], [], [(3, 2, 1, 0)])
    uv = me.uv_layers.new()
    P = A.photos[i % len(A.photos)] if A.photos and not PLATE else None
    img = bpy.data.images.load(os.path.abspath(P)) if P else None
    k = (img.size[0] / img.size[1]) / (w / h) if img else 1      # cover crop
    su, sv = (1 / k, 1) if k > 1 else (1, k)
    for j, (a, b) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[j].uv = (.5 + (a - .5) * su, .5 + (b - .5) * sv + (1 - sv) * .15)
    m = mat('photo%d' % i, '#fafafa', .55, 0)
    b = m.node_tree.nodes['Principled BSDF']
    if emit:
        b.inputs['Base Color'].default_value = (0, 0, 0, 1)
        b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = emit
    if img:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img
        m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color' if emit else 'Base Color'])
    me.materials.append(m)
    o = bpy.data.objects.new('photo%d' % i, me); S.collection.objects.link(o)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    SLOTS.append(dict(o=o, w=w, h=h, aspect=w / h, refl=False))
    return o

def frame(m, w, h, t=.07, d=.06, parent=None, mount=None, mw=.0):
    """A picture frame around a w by h photo, in the XY plane facing +Z."""
    W, H = w + 2 * mw, h + 2 * mw
    for s in (-1, 1):
        for L, vert in ((H, True), (W, False)):      # mitred corners, stepped moulding
            for k, (o0, o1, z) in enumerate(((0, .3, .55), (.3, .78, 1.0), (.78, 1, .72))):
                a, b = o0 * t, o1 * t; q = L / 2; i = (W if vert else H) / 2
                pr = [(i + a, -q - a), (i + b, -q - b), (i + b, q + b), (i + a, q + a)]
                if not vert: pr = [(y, x) for x, y in pr]
                pr = [(x * s, y * s) for x, y in pr]
                if vert == False: pr = pr[::-1]
                vs = [(x, y, zz) for zz in (-d / 2, -d / 2 + d * z) for x, y in pr]
                me = bpy.data.meshes.new('fr'); me.from_pydata(vs, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
                me.materials.append(m); fo = bpy.data.objects.new('fr', me); S.collection.objects.link(fo); fo.parent = parent
                bv = fo.modifiers.new('b', 'BEVEL'); bv.width = t * .05; bv.segments = 2
    box(mount or m, (W, H, .012), (0, 0, -.012), parent=parent)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
def look(pos, tgt, lens, focus=None, f=2.8, roll=0.0):
    cam.location = pos; aim(cam, tgt)
    if roll: cam.rotation_euler = (cam.rotation_euler.to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler()
    c = cam.data; c.sensor_fit = 'HORIZONTAL' if not V else 'VERTICAL'; c.sensor_width = c.sensor_height = 36; c.lens = lens
    c.dof.use_dof = True; c.dof.aperture_fstop = f
    c.dof.focus_distance = (Vector(focus or tgt) - Vector(pos)).length

def petal_mesh(m, w=.07, l=.09):
    vs, fs, nx, ny = [], [], 6, 6
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx * 2 - 1, j / ny
            ww = w * math.sin(math.pi * min(1, .12 + v * .8)) ** .7
            vs.append((u * ww, (v - .5) * l * 2, .035 * (u * u) + .05 * (v - .5) ** 2 * 2))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('petal'); me.from_pydata(vs, [], fs); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return me

def inst(me, loc, rot, s=1):
    o = bpy.data.objects.new('i', me); S.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, (s, s, s)
    return o


# ---------------------------------------------------------------- scenes: each returns pose(p), p in 0..1
def sc_wedding():
    world('#ffe9d2', .55, HDRI)
    gold = mat('gold', '#e6b25a', .2, 1.0)
    fgold = mat('fgold', '#d9a550', .34, 1.0)
    marble = noise_mat('marble', '#f3eee8', '#cbbfb4', 1.1, .16, distort=1.6, sharp=(.52, .74), detail=10)
    wall = mat('wall', '#6d4a3e', .95)
    add('plane', marble, (0, 0, 0), size=30)
    add('plane', wall, (0, 9, 6), (math.pi / 2, 0, 0), size=40)
    fr = empty((0, 0, 1.36), (math.radians(82), 0, 0))
    photo(1.72, 2.15, fr, (0, 0, .012)); frame(fgold, 1.72, 2.15, .13, .1, fr)
    # rings, one leaning on the other
    y0 = -1.05
    for x, r, rot in ((-.17, .27, (math.radians(90), 0, math.radians(24))), (.23, .23, (math.radians(17), math.radians(-8), 0))):
        z = r + .035 if rot[0] > 1 else .1
        add('torus', gold, (x + .32, y0, z), rot, (1, 1, 1.5), major_radius=r, minor_radius=.034, major_segments=128, minor_segments=24)
    dia = mat('dia', '#ffffff', .0, 0, IOR=2.2, Transmission_Weight=1.0)
    add('ico_sphere', dia, (.32 - .17, y0, .27 * 2 + .13), (0, .3, .2), (1, 1, .8), smooth=False, radius=.085, subdivisions=2)
    # candles
    wax = mat('wax', '#fff3df', .5, 0, emit=.25); fl = mat('flame', '#ffb04a', .5, 0, emit=26)
    for x, y, h in ((-1.55, .9, .9), (-1.95, 1.7, 1.45), (1.6, 1.05, .7), (2.05, 1.9, 1.25), (-1.25, 2.4, .6), (1.15, 2.6, 1.7)):
        add('cylinder', wax, (x, y, h / 2), radius=.17, depth=h, vertices=48)
        add('uv_sphere', fl, (x, y, h + .13), (0, 0, 0), (.035, .035, .1), radius=1, segments=16, ring_count=10)
        l = bpy.data.lights.new('c', 'POINT'); l.energy, l.color, l.shadow_soft_size = 14, (1, .6, .28), .06
        o = bpy.data.objects.new('c', l); S.collection.objects.link(o); o.location = (x, y - .05, h + .2)
    bk = [mat('bk%d' % i, c, .5, 0, emit=e) for i, (c, e) in enumerate((('#ffc36b', 9), ('#ffdfae', 7), ('#ff9d6e', 6)))]
    for _ in range(70):
        add('uv_sphere', rnd.choice(bk), (rnd.uniform(-7, 7), rnd.uniform(6, 8.5), rnd.uniform(.4, 8)), radius=rnd.uniform(.025, .06), segments=8, ring_count=6)
    pm = petal_mesh(mat('rose', '#e8a3a6', .6, 0, Subsurface_Weight=.2)); pw = petal_mesh(mat('rosew', '#f7e4df', .6))
    for _ in range(46):
        x, y = rnd.uniform(-2.6, 2.6), rnd.uniform(-2.1, .8)
        if abs(x) < 1.1 and y > -.35 or (abs(x - .3) < .6 and abs(y - y0) < .35): continue
        inst(rnd.choice((pm, pw)), (x, y, .03), (rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), rnd.uniform(0, 6)), rnd.uniform(.8, 1.3))
    fall = [(inst(rnd.choice((pm, pw)), (0, 0, 0), (0, 0, 0), rnd.uniform(.8, 1.2)), rnd.uniform(-1.9, 1.9), rnd.uniform(-1.4, .9), rnd.uniform(0, 6), rnd.uniform(0, 6)) for _ in range(16)]
    area((-3.2, -4, 5), (0, 0, 1.2), 340, 2.6, '#ffe6c8'); area((3.4, -3, 2.6), (0, 0, 1), 120, 2, '#ffd9c0')
    S.view_settings.exposure = -.5
    def pose(p):
        e = ease(p)
        for o, x, y, z, a in fall:
            zz = (z - p * 2.1) % 6 - .3
            o.location = (x + .25 * math.sin(a + p * 5), y, zz); o.rotation_euler = (a + p * 4, a * 2 + p * 3, a)
        if V: look((lerp(-.75, .42, e), lerp(-7.9, -6.5, e), lerp(2.0, 1.62, e)), (0, 0, lerp(1.22, 1.3, e)), 52, (0, 0, 1.3), .32)
        else: look((lerp(-1.5, .75, e), lerp(-6.3, -5.2, e), lerp(1.85, 1.55, e)), (0, 0, lerp(1.02, 1.08, e)), 35, (0, 0, 1.3), .32)
    return pose

def sc_polaroid():
    world('#ffe9d2', .35, HDRI)
    wood = noise_mat('wood', '#4a2c1c', '#8a5a38', 2.2, .42, (9, .7, 1), .12, 8, .6, (.3, .72))
    gap = mat('gap', '#1c100a', .9)
    add('plane', gap, (0, 0, -.05), size=30)
    for i in range(-9, 10): box(wood, (.985, 14, .05), (i, rnd.uniform(-1, 1), -.025), bevel=.012)
    paper = mat('paper', '#fbf8f2', .5)
    P = [(-.62, 1.5, 9), (.72, .15, -8), (-.42, -1.35, 5)] if V else [(-2.15, .12, 7), (0, -.12, -4), (2.1, .15, 8)]
    if V: P = [(-.42, 1.78, 6), (.46, .02, -6), (-.36, -1.78, 5)]
    cards = []
    for i, (x, y, r) in enumerate(P):
        e = empty()
        box(paper, (1.98, 2.36, .018), (0, 0, 0), bevel=.006, parent=e)
        photo(1.74, 1.74, e, (0, .19, .0098))
        cards.append((e, x, y, r))
    # fairy lights along the table edge, dried leaves
    bulb = mat('bulb', '#ffc877', .4, 0, emit=16); wire = mat('wire', '#b98a4a', .3, 1)
    xs = (1.9, -1.95) if V else (3.62, -3.7)
    S.view_settings.exposure = -.12
    for sx in xs:
        for k in range(26):
            y = -4.4 + k * .36; x = sx + .22 * math.sin(k * 1.1 + sx) + .1 * math.sin(k * 2.3)
            add('uv_sphere', bulb, (x, y, .05), radius=.032, segments=12, ring_count=8)
            if k:
                a, b = Vector(prev), Vector((x, y, .03)); d = b - a
                o = add('cylinder', wire, (a + b) / 2, radius=.006, depth=d.length, vertices=6); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
            prev = (x, y, .03)
            if k % 4 == 0:
                l = bpy.data.lights.new('c', 'POINT'); l.energy, l.color, l.shadow_soft_size = 1.6, (1, .66, .32), .04
                q = bpy.data.objects.new('c', l); S.collection.objects.link(q); q.location = (x, y, .16)
    leaf = [petal_mesh(mat('leaf%d' % i, c, .6), .09, .17) for i, c in enumerate(('#7c8c6a', '#5f7358', '#a3a07a'))]
    for _ in range(34):
        s = rnd.choice(xs); inst(rnd.choice(leaf), (s + rnd.uniform(-.2, .5) * (1 if s > 0 else -1), rnd.uniform(-4, 4), .03), (rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), rnd.uniform(0, 6)), rnd.uniform(.7, 1.3))
    area((-3.4, 3.4, 5.5), (0, 0, 0), 420, 1.5, '#fff0dc'); area((4, -2, 5), (0, 0, 0), 90, 3, '#dfe8ff')
    def pose(p):
        for i, (e, x, y, r) in enumerate(cards):
            q = cl((p * A.seconds - .1 - i * .42) / .62); f = eout(q); b = math.sin(cl((q - .75) / .25) * math.pi) * .03
            e.location = (lerp(x + (1.6 if i % 2 else -1.6), x, f), lerp(y - 2.2, y, f), .012 + i * .022 + lerp(4.6, 0, f) + b)
            e.rotation_euler = (lerp(.9, 0, f), lerp(-.7 if i % 2 else .7, 0, f), math.radians(r) + lerp(1.1, 0, f))
        e = ease(p)
        if V: look((.05, lerp(-1.1, -.5, e), lerp(9.1, 8.0, e)), (0, 0, 0), 44, (0, 0, 0), 4, math.radians(lerp(-3, 1.5, e)))
        else: look((.05, lerp(-1.3, -.6, e), lerp(7.7, 6.8, e)), (0, 0, 0), 32, (0, 0, 0), 4, math.radians(lerp(-3, 1.5, e)))
    return pose

def sc_gallery():
    world('#fff4e6', .28, HDRI)
    wall = noise_mat('plaster', '#d8cfc4', '#cdc2b5', 3, .9, bump=.05)
    floor = noise_mat('oak', '#9c7550', '#c09a72', 2, .3, (1, 8, 1), .03)
    add('plane', wall, (0, 0, 4), (math.pi / 2, 0, 0), size=40); add('plane', floor, (0, -8, -1.9), size=40)
    box(mat('skirt', '#efe9e1', .5), (40, .05, .28), (0, -.03, -1.76), bevel=.01)
    blk = mat('blk', '#1d1a18', .35); oakf = mat('oakf', '#b98a5b', .45); gold = mat('g', '#d2a24e', .28, 1.0); mt = mat('mount', '#f7f4ee', .85)
    gap = 2.85 if V else 3.05
    for i, m in enumerate((blk, gold, oakf)):
        e = empty((-(i - 1) * -gap * -1, -.07, 0), (math.pi / 2, 0, 0)); e.location.x = (1 - i) * gap
        photo(1.62, 2.02, e, (0, 0, .008)); frame(m, 1.62, 2.02, .07, .1, e, mt, .2)
        l = bpy.data.lights.new('s', 'SPOT'); l.energy, l.spot_size, l.spot_blend, l.color, l.shadow_soft_size = 330, math.radians(50), .7, (1, .86, .7), .12
        o = bpy.data.objects.new('s', l); S.collection.objects.link(o); o.location = ((1 - i) * gap, -2.5, 3.7); aim(o, ((1 - i) * gap, 0, -.1))
    pot = mat('pot', '#b06a48', .8); gr = petal_mesh(mat('gr', '#4d6b46', .5), .13, .34)
    for px in (gap * 1.5, -gap * 1.5):
        add('cylinder', pot, (px, -.75, -1.55), radius=.32, depth=.7, vertices=48)
        for k in range(34):
            a = rnd.uniform(0, 6.28); h = rnd.uniform(.1, 2.1); r = rnd.uniform(.05, .45)
            inst(gr, (px + r * math.cos(a), -.75 + r * math.sin(a), -1.15 + h), (rnd.uniform(.3, 1.3), 0, a - 1.57), rnd.uniform(.7, 1.2))
    area((-5, -6, 4), (0, 0, 0), 260, 4, '#fff6ea')
    def pose(p):
        e = ease(p)
        # right to left, the way Hebrew reads: first frame is the right one
        if V:   # rest on each picture, then move on
            q = p * 3 - .5; x = gap * (1 - (ease((q - .18) / .64) + ease((q - 1.18) / .64)))
            look((x + .5 * math.cos(p * 3.14), lerp(-6.5, -6.1, p), .12), (x, 0, .02), 48, None, .8)
        else: x = lerp(1.35, -1.35, e); look((x * 1.35, lerp(-8.1, -7.5, e), .15), (x, 0, .02), 42, None, .8)
    S.view_settings.exposure = .36
    return pose

def sc_birthday():
    world('#ffffff', .5, HDRI)
    bg = mat('bg', '#8fc9dc', .9)
    add('plane', bg, (0, 0, -6.5), size=60); add('plane', bg, (0, 7, 0), (math.pi / 2, 0, 0), size=60)
    card = empty((0, 0, 0), (math.pi / 2, 0, 0))
    box(mat('card', '#ffffff', .45), (2.24, 2.74, .03), (0, 0, 0), bevel=.012, parent=card); photo(2.0, 2.5, card, (0, 0, .0165))
    st = mat('string', '#ffffff', .6)
    for s in (-1, 1): box(st, (.012, 9, .012), (s * .85, 1.37 + 4.5, 0), parent=card)
    cols = ['#ffcf3f', '#ff5d73', '#3fb8c9', '#ffffff', '#ff8f3f', '#8b6cf0']
    bm = [mat('bal' + c, c, .16, 0, Coat_Weight=.6) for c in cols]
    gm = mat('goldb', '#e9b44c', .16, 1.0)
    B = []
    spots = [(-1.75, .5), (1.8, .1), (-1.9, -1.9), (1.75, -2.3), (-1.5, 2.6), (1.6, 2.5), (-1.2, -3.1), (1.1, -3.5), (0, 3.6)] if V else \
            [(-2.5, .7), (2.5, .3), (-3.3, -.9), (3.4, -1.0), (-4.2, .9), (4.2, 1.1), (-2.2, -1.7), (2.2, -1.9), (-5.2, -.4), (5.2, -.2), (-3.4, 2.2), (3.3, 2.3)]
    for i, (x, z) in enumerate(spots):
        for j in range(2):
            y = rnd.uniform(.7, 1.6) if j == 0 else rnd.uniform(2.6, 4.6)
            r = rnd.uniform(.42, .6); xx = x + (0 if j == 0 else rnd.uniform(-.9, .9)); m = gm if (i + j) % 5 == 4 else bm[(i * 2 + j) % len(bm)]
            e = empty(); s = add('uv_sphere', m, (0, 0, 0), radius=r, segments=48, ring_count=32)
            for v in s.data.vertices:
                if v.co.z < 0: v.co.x *= 1 + v.co.z / r * .2; v.co.y *= 1 + v.co.z / r * .2; v.co.z *= 1.22
            s.parent = e
            k = add('cone', m, (0, 0, -r * 1.25), radius1=.05, radius2=.012, depth=.08, vertices=16); k.parent = e
            t = box(st, (.007, .007, 2.4), (0, 0, -r * 1.25 - 1.2), parent=e)
            B.append((e, xx, y, z + rnd.uniform(-.5, .5), rnd.uniform(0, 6), rnd.uniform(.8, 1.3)))
    cm = [mat('cf' + c, c, .35, .3) for c in cols] + [gm]
    C = []
    for i in range(130):
        o = box(rnd.choice(cm), (.075, .045, .003)); C.append((o, rnd.uniform(-3.2, 3.2) * (1 if V else 1.8), rnd.uniform(-2.6, 2.2), rnd.uniform(-3, 7), rnd.uniform(0, 6), rnd.uniform(.7, 1.3)))
    area((-3.5, -5, 5), (0, 0, 0), 620, 3, '#fff7ee'); area((4, -4, 1), (0, 0, 0), 170, 3, '#ffe3ea')
    def pose(p):
        for e, x, y, z, a, s in B:
            e.location = (x + .09 * math.sin(a + p * 4), y, z - .55 + p * 1.1 * s); e.rotation_euler = (.07 * math.sin(a + p * 5), .1 * math.sin(a * 2 + p * 4), a)
        for o, x, y, z, a, s in C:
            o.location = (x + .2 * math.sin(a + p * 7), y, (z - p * 3.4 * s + 3.5) % 10 - 3.5); o.rotation_euler = (a + p * 15 * s, a * 2 + p * 9, a)
        card.rotation_euler = (math.pi / 2, 0, .035 * math.sin(p * 6.28)); e = ease(p)
        if V: look((lerp(.7, -.3, e), lerp(-9.0, -7.5, e), lerp(-.5, .1, e)), (0, 0, 0), 50, (0, 0, 0), .45)
        else: look((lerp(1.3, -.6, e), lerp(-7.6, -6.4, e), lerp(-.4, .1, e)), (0, 0, 0), 42, (0, 0, 0), .45)
    S.view_settings.exposure = -.42
    return pose

def sc_stage():
    world('#0a1030', .06)
    fl = mat('floor', '#0b0d16', .13, 0); add('plane', fl, (0, 0, 0), size=60)
    dark = mat('dark', '#0c0e18', .6); trs = mat('truss', '#8d93a6', .35, 1.0)
    add('plane', dark, (0, 9, 6), (math.pi / 2, 0, 0), size=60)
    W, H, zc = (3.3, 4.4, 3.0) if V else (6.4, 3.6, 2.6)
    e = empty((0, 2, zc), (math.pi / 2, 0, 0))
    photo(W, H, e, (0, 0, .07), emit=1.0); box(mat('bez', '#05060a', .4), (W + .16, H + .16, .1), (0, 0, 0), bevel=.02, parent=e)
    SLOTS[0]['refl_z'] = True
    led = [mat('ledb', '#3f7bff', .5, 0, emit=14), mat('ledg', '#ffb52e', .5, 0, emit=12)]
    for s in (-1, 1):
        for k in range(3):
            x = s * (W / 2 + .45 + k * .55); h = H * (1.05 - k * .2)
            box(led[k % 2], (.05, .05, h), (x, 2.1 + k * .15, h / 2 + .08), bevel=.01)
        for dx in (-.14, .14):
            for dy in (-.14, .14): box(trs, (.035, .035, 9), (s * (W / 2 + 2.3) + dx, 2.4 + dy, 4.5))
        for k in range(30):
            box(trs, (.022, .022, .42), (s * (W / 2 + 2.3), 2.26, .15 + k * .3), (0, math.radians(45 if k % 2 else -45), 0))
    # light beams: soft additive cones
    beams = []
    for i in range(8):
        c = ('#5b8dff', '#ffc65a', '#b06bff', '#5b8dff')[i % 4]
        m = bpy.data.materials.new('beam%d' % i); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        out, mix, tr, em = [nt.nodes.new('ShaderNode' + n) for n in ('OutputMaterial', 'AddShader', 'BsdfTransparent', 'Emission')]
        co, sp, lw, mu, mp = [nt.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'SeparateXYZ', 'LayerWeight', 'Math', 'MapRange')]
        em.inputs[0].default_value = rgb(c); mp.inputs['From Min'].default_value = -7; mp.inputs['From Max'].default_value = 0; mp.inputs['To Max'].default_value = .5
        inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 3
        mu.operation = 'MULTIPLY'; L = nt.links
        L.new(co.outputs['Object'], sp.inputs[0]); L.new(sp.outputs['Z'], mp.inputs['Value']); L.new(lw.outputs['Facing'], inv.inputs[1]); L.new(inv.outputs[0], pw.inputs[0])
        L.new(mp.outputs[0], mu.inputs[0]); L.new(pw.outputs[0], mu.inputs[1]); L.new(mu.outputs[0], em.inputs[1]); L.new(tr.outputs[0], mix.inputs[0]); L.new(em.outputs[0], mix.inputs[1]); L.new(mix.outputs[0], out.inputs[0])
        n = 48; vs = [(.05 * math.cos(6.2832 * k / n), .05 * math.sin(6.2832 * k / n), 0) for k in range(n)] + [(.8 * math.cos(6.2832 * k / n), .8 * math.sin(6.2832 * k / n), -7) for k in range(n)]
        me = bpy.data.meshes.new('beam'); me.from_pydata(vs, [], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]); me.materials.append(m)
        for q in me.polygons: q.use_smooth = True
        o = bpy.data.objects.new('beam', me); S.collection.objects.link(o)
        x = (i - 3.5) * (.95 if V else 1.65); o.location = (x, 4.2, 7.4 if V else 6.6); beams.append((o, x, i))
        add('uv_sphere', mat('h%d' % i, c, .5, 0, emit=30), (x, 4.15, 7.4 if V else 6.6), radius=.08, segments=16, ring_count=8)
    crowd = mat('crowd', '#020308', .9)
    def limb(a, b, r):
        a, b = Vector(a), Vector(b); d = b - a
        o = add('cylinder', crowd, (a + b) / 2, radius=r, depth=d.length, vertices=12); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        add('uv_sphere', crowd, b, radius=r * 1.25, segments=12, ring_count=8)
    for i in range(22):
        x = (i - 10.5) * .5 + rnd.uniform(-.12, .12); y = rnd.uniform(-3.6, -2.6); h = rnd.uniform(.62, .86)
        add('uv_sphere', crowd, (x, y, h), (0, 0, 0), (.1, .115, .13), radius=1, segments=20, ring_count=12)
        limb((x, y, h - .2), (x, y, h - .05), .05)
        add('uv_sphere', crowd, (x, y, h - .34), (0, 0, 0), (.235, .13, .2), radius=1, segments=20, ring_count=12); add('cylinder', crowd, (x, y, h - .75), radius=.17, depth=.8)
        for sd in (-1, 1):
            if rnd.random() < .42:
                el = (x + sd * rnd.uniform(.26, .34), y, h - .02 + rnd.uniform(0, .1)); limb((x + sd * .19, y, h - .28), el, .042); limb(el, (el[0] - sd * rnd.uniform(-.05, .14), y, el[2] + .3), .034)
    area((0, -5, 7), (0, 2, 1), 60, 4, '#8fb0ff')
    def pose(p):
        for o, x, i in beams: o.rotation_euler = (math.radians(12 + 14 * math.sin(p * 5 + i)), math.radians((-1 if i % 2 else 1) * 22 * math.sin(p * 4.2 + i * .8)), 0)
        e = ease(p)
        if V: look((lerp(-.9, .4, e), lerp(-10.2, -8.4, e), lerp(1.5, 1.95, e)), (0, 2, 2.75), 46, (0, 2, 2.75), .5)
        else: look((lerp(-1.7, .8, e), lerp(-8.6, -7.0, e), lerp(1.45, 1.8, e)), (0, 2, 2.3), 40, (0, 2, 2.3), .5)
    return pose


pose = globals()['sc_' + A.scene]()

# ---------------------------------------------------------------- render
R = S.render
R.resolution_x, R.resolution_y = (SHORT, SHORT * 16 // 9) if V else (SHORT * 16 // 9, SHORT)
R.resolution_percentage = 100; R.fps = A.fps
R.engine = 'CYCLES'
c = S.cycles
c.samples = A.samples or (8 if PLATE else 96)
c.use_adaptive_sampling = True; c.adaptive_threshold = .03
c.use_denoising = True
if PLATE:
    c.denoising_prefilter = 'FAST'; c.denoising_quality = 'FAST'
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 6, 3, 3, 4, 24
c.caustics_reflective = c.caustics_refractive = False
c.sample_clamp_indirect = 4
R.use_persistent_data = True
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGB'
if not PLATE:
    try:   # use the graphics card when there is one
        pr = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
            try: pr.compute_device_type = kind
            except TypeError: continue
            pr.get_devices(); gpu = [d for d in pr.devices if d.type == kind]
            if gpu:
                for d in pr.devices: d.use = d.type == kind
                c.device = 'GPU'; print('GPU:', gpu[0].name); break
    except Exception as ex: print('CPU render:', ex)

os.makedirs(A.out, exist_ok=True)
frames = A.only if A.only else range(N)

def corners(s, mirror=False):
    out = []
    for v in s['o'].data.vertices[:4]:
        w = s['o'].matrix_world @ v.co
        if mirror: w = Vector((w.x, w.y, -w.z))
        q = world_to_camera_view(S, cam, w); out += [round(q.x, 5), round(1 - q.y, 5)]
    return out

meta = dict(scene=A.scene, w=R.resolution_x, h=R.resolution_y, fps=A.fps, frames=N,
            slots=[dict(aspect=round(s['aspect'], 4), refl=False) for s in SLOTS] + [dict(aspect=round(s['aspect'], 4), refl=True, of=i) for i, s in enumerate(SLOTS) if s.get('refl_z')], quads=[])
for f in range(N):
    pose(f / (N - 1)); bpy.context.view_layer.update()
    meta['quads'].append([corners(s) for s in SLOTS] + [corners(s, True) for s in SLOTS if s.get('refl_z')])
if PLATE: json.dump(meta, open(os.path.join(A.out, 'meta.json'), 'w'), separators=(',', ':'))

for f in frames:
    pose(f / (N - 1)); R.filepath = os.path.join(os.path.abspath(A.out), 'b_%04d.png' % f)
    if not os.path.exists(R.filepath): bpy.ops.render.render(write_still=True)

if PLATE:   # second pass: photo white, everything else black
    c.samples, c.use_denoising, c.use_adaptive_sampling = 16, False, False
    c.max_bounces = c.glossy_bounces = 1; c.diffuse_bounces = c.transmission_bounces = 0
    S.world = None
    for o in list(S.objects):
        if o.type == 'LIGHT': o.hide_render = True
    done = set()
    for m in bpy.data.materials:
        if not m.node_tree: continue
        ph = m.name.startswith('photo'); keep = m.name == 'floor' and A.scene == 'stage'
        if m.name.startswith('beam'):
            for n in m.node_tree.nodes:
                if n.type == 'EMISSION':
                    for l in list(n.inputs[1].links): m.node_tree.links.remove(l)
                    n.inputs[1].default_value = 0
            continue
        if keep: continue
        nt = m.node_tree; nt.nodes.clear()
        o, e = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value = (1, 1, 1, 1) if ph else (0, 0, 0, 1); e.inputs[1].default_value = 1 if ph else 0
        nt.links.new(e.outputs[0], o.inputs[0])
    S.view_settings.view_transform = 'Raw' if A.scene != 'stage' else 'Standard'
    if A.scene != 'stage': S.view_settings.exposure = 0
    R.image_settings.color_mode = 'BW'
    for f in frames:
        pose(f / (N - 1)); R.filepath = os.path.join(os.path.abspath(A.out), 'm_%04d.png' % f)
        if not os.path.exists(R.filepath): bpy.ops.render.render(write_still=True)
elif not A.only:   # frames -> one mp4 that the website can take in as a clip
    out = os.path.abspath(A.out); E = bpy.data.scenes.new('film'); q = E.sequence_editor_create()
    st = q.strips if hasattr(q, 'strips') else q.sequences
    i = st.new_image('f', os.path.join(out, 'b_0000.png'), 1, 1)
    for f in range(1, N): i.elements.append('b_%04d.png' % f)
    i.frame_final_duration = N
    r = E.render; r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = R.resolution_x, R.resolution_y, 100, A.fps
    E.frame_start, E.frame_end = 1, N; E.view_settings.view_transform = 'Standard'; r.use_sequencer = True
    try: r.image_settings.media_type = 'VIDEO'        # Blender 5
    except AttributeError: pass
    r.image_settings.file_format = 'FFMPEG'; r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'
    r.use_file_extension = False; r.filepath = os.path.join(out, A.scene + '.mp4')
    bpy.ops.render.render(animation=True, scene='film'); print('VIDEO', r.filepath)
print('DONE', A.scene, A.aspect)
