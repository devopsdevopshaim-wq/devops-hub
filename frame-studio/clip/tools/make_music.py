#!/usr/bin/env python3
"""Original background music for Prime Clip: six short pieces, written here as notes and played
with the FluidR3 GM soundfont (MIT). Needs: apt install fluidsynth fluid-soundfont-gm ffmpeg.
Usage: python3 make_music.py OUT_DIR"""
import json, random, struct, subprocess, sys, tempfile, os

SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
N = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
N.update({'C#': 1, 'D#': 3, 'F#': 6, 'G#': 8, 'A#': 10})
def chord(s):
    """'Dm7' -> pitch classes, root first."""
    r = s[:2] if len(s) > 1 and s[1] in 'b#' else s[:1]; q = s[len(r):]
    iv = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'sus': (0, 5, 7), 'add': (0, 4, 7, 14)}[q]
    return [N[r] + i for i in iv]
def near(pcs, lo):
    """chord voiced upwards from lo"""
    return sorted(next(p for p in range(lo, lo + 12) if p % 12 == c % 12) for c in pcs)

class Song:
    def __init__(s, bpm, seed=1): s.bpm, s.ev, s.r = bpm, [], random.Random(seed); s.prog = {}
    def inst(s, ch, prog, vol=100, pan=64, rev=60): s.prog[ch] = (prog, vol, pan, rev)
    def n(s, ch, t, d, p, v):
        j = s.r.uniform(-.008, .008) if ch != 9 else s.r.uniform(-.003, .003)
        v = max(1, min(127, int(v + s.r.uniform(-5, 5)))); t = max(0, t + j)
        s.ev += [(t, 1, 0x90 | ch, p, v), (t + d * .97, 0, 0x80 | ch, p, 0)]
    def save(s, path):
        T = 480; out = b''; last = 0
        def vl(x):
            b = [x & 127]
            while x > 127: x >>= 7; b.append((x & 127) | 128)
            return bytes(reversed(b))
        tr = b'\x00\xff\x51\x03' + struct.pack('>I', int(6e7 / s.bpm))[1:]
        for ch, (p, vol, pan, rev) in s.prog.items():
            if ch != 9: tr += bytes([0, 0xC0 | ch, p])
            for cc, v in ((7, vol), (10, pan), (91, rev), (93, 10)): tr += bytes([0, 0xB0 | ch, cc, v])
        for t, _, st, a, b in sorted(s.ev):
            k = int(t * T); tr += vl(max(0, k - last)) + bytes([st, a, b]); last = max(k, last)
        tr += b'\x60\xff\x2f\x00'
        open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, T) + b'MTrk' + struct.pack('>I', len(tr)) + tr)

def romantic():
    s = Song(72); s.inst(0, 0, 104); s.inst(1, 48, 62, 50, 90); s.inst(2, 42, 88, 76, 80); s.inst(3, 46, 70, 40, 90)
    pr = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'D']
    mel = [[(0, 2, 78), (2, 1, 76), (3, 1, 74)], [(0, 3, 73), (3, 1, 76)], [(0, 2, 74), (2, 1, 73), (3, 1, 71)], [(0, 3, 71), (3, 1, 74)],
           [(0, 1.5, 78), (1.5, .5, 79), (2, 2, 81)], [(0, 2, 76), (2, 1, 78), (3, 1, 76)], [(0, 2, 74), (2, 1, 71), (3, 1, 73)], [(0, 4, 74)]]
    for b, c in enumerate(pr):
        t = b * 4; c = chord(c); bass = near(c[:1], 38)[0]; v = near(c, 57); g = 0 if b < 2 else 1
        s.n(0, t, 4, bass, 66); s.n(0, t, 4, bass + 12, 50)
        if b < 7:
            ar = [v[0], v[1], v[2], v[0] + 12, v[2], v[1], v[2], v[0] + 12]
            for i, p in enumerate(ar): s.n(0, t + i / 2, 1, p, 52 + 8 * g + (6 if i == 0 else 0))
        else:
            for i, p in enumerate([v[0], v[1], v[2], v[0] + 12, v[1] + 12, v[2] + 12]): s.n(0, t + i * .12, 4, p, 62)
        for a, d, p in mel[b]: s.n(0, t + a, d, p, 84)
        if b >= 2:
            for p in near(c, 60): s.n(1, t, 4, p, 58 + b * 4)
            s.n(1, t, 4, bass, 56 + b * 4)
        if b >= 4:
            for a, d, p in mel[b]: s.n(2, t + a, d, p - 12, 80)
        if b in (4, 7):
            for i in range(8): s.n(3, t - 1 + i / 8, 1.5, near(c, 62)[i % 3] + 12 * (i // 3), 60)
    return s, 32
def party():
    s = Song(126, 2); s.inst(9, 0, 112, rev=20); s.inst(0, 38, 100, rev=5); s.inst(1, 81, 58, 40, 40); s.inst(2, 90, 62, 84, 60); s.inst(3, 62, 78, 64, 40); s.inst(4, 1, 84, 60, 40)
    pr = ['Am', 'F', 'C', 'G'] * 4
    for b, c in enumerate(pr[:15]):
        t = b * 4; c = chord(c); bass = near(c[:1], 33)[0]; v = near(c, 60); full = b >= 4 and b != 11
        if b == 0 or full or b == 14:
            s.n(9, t, .5, 49, 100 if b in (0, 4, 8, 12) else 1)
        for q in range(4):
            if full or b in (2, 3): s.n(9, t + q, .3, 36, 118)
            if full:
                s.n(0, t + q + .5, .4, bass, 104); s.n(0, t + q + .75, .2, bass + 12, 80); s.n(9, t + q + .5, .2, 46, 74)
                if q % 2: s.n(9, t + q, .3, 39, 108); s.n(9, t + q, .3, 38, 82)
            if b >= 1:
                for e in range(4): s.n(9, t + q + e / 4, .1, 42, 58 if e % 2 else 70)
        if b in (3, 11):
            for e in range(16): s.n(9, t + e / 4, .1, 38, 50 + e * 4)
        for a in (0, .75, 1.5, 2.5, 3.25):
            for p in v: s.n(4, t + a, .45, p, 86); full and s.n(1, t + a, .3, p, 72)
        for p in near(c, 55): s.n(2, t, 4, p, 60)
        if b >= 8:
            hook = [(0, .5, 2), (.75, .5, 2), (1.5, .5, 1), (2, .5, 2), (2.75, .75, 0), (3.5, .5, 1)]
            for a, d, i in hook: s.n(3, t + a, d, v[i] + 12, 92)
    t = 60
    for p in near(chord('Am'), 57) + [33, 45, 69]: s.n(4, t, 2.5, p, 105); s.n(2, t, 2.5, p, 90); s.n(1, t, 1.5, p, 80)
    s.n(9, t, 2, 49, 120); s.n(9, t, 1, 36, 124)
    return s, 62
def sweet():
    s = Song(104, 3); s.inst(9, 0, 84, rev=30); s.inst(0, 24, 100, 50); s.inst(1, 9, 80, 80, 70); s.inst(2, 32, 100, rev=20); s.inst(3, 78, 62, 64, 70); s.inst(4, 45, 80, 40, 60)
    pr = ['C', 'G', 'Am', 'F'] * 3
    M = [[(0, .5, 76), (.5, .5, 79), (1, 1, 84), (2.5, .5, 83), (3, 1, 79)], [(0, .5, 74), (.5, .5, 79), (1, 1, 83), (2.5, .5, 81), (3, 1, 79)],
         [(0, .5, 72), (.5, .5, 76), (1, 1, 81), (2.5, .5, 79), (3, 1, 76)], [(0, 1, 77), (1, .5, 76), (1.5, .5, 74), (2, 2, 72)]]
    for b, c in enumerate(pr):
        t = b * 4; c = chord(c); v = near(c, 60); bass = near(c[:1], 36)[0]
        for i, (a, d) in enumerate([(0, 1), (1, .5), (1.5, 1), (2.5, .5), (3, .5), (3.5, .5)]):
            for k, p in enumerate(v if i % 2 == 0 else v[::-1]): s.n(0, t + a + k * .02, d, p, 84 if i in (0, 4) else 66)
        if b >= 2:
            s.n(2, t, 1.4, bass, 92); s.n(2, t + 2, .9, bass + 7, 78); s.n(2, t + 3, .8, bass, 78)
            for q in range(4): s.n(9, t + q, .1, 39 if q % 2 else 36, 72); s.n(9, t + q + .5, .1, 70, 60)
        for a, d, p in M[b % 4]:
            s.n(1, t + a, d, p + 12, 74)
            if b >= 4: s.n(3, t + a, d, p, 72)
        if b >= 8:
            for q in range(8): s.n(4, t + q / 2, .3, v[q % 3] + 12, 72)
    t = 48
    for k, p in enumerate([48, 60, 64, 67, 72]): s.n(0, t + k * .04, 3, p, 92)
    for k, p in enumerate([84, 88, 91, 96]): s.n(1, t + k * .12, 2, p, 86)
    s.n(2, t, 2, 36, 96)
    return s, 51
def epic():
    s = Song(88, 4); s.inst(0, 48, 104, 50, 80); s.inst(1, 61, 92, 70, 80); s.inst(2, 47, 118, 64, 80); s.inst(3, 52, 84, 64, 100); s.inst(4, 45, 90, 40, 70); s.inst(9, 48, 100, rev=80); s.inst(5, 43, 110, 80, 60)
    pr = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb']
    L = [(0, 1.5, 74), (1.5, .5, 72), (2, 2, 69)], [(0, 1.5, 70), (1.5, .5, 72), (2, 2, 74)], [(0, 1.5, 77), (1.5, .5, 76), (2, 2, 72)], [(0, 2, 76), (2, 2, 74)]
    for b, c in enumerate(pr):
        t = b * 4; c = chord(c); v = near(c, 50); bass = near(c[:1], 31)[0]
        for i in range(16): s.n(0, t + i / 4, .22, v[(0, 2, 1, 2)[i % 4]], (92 if i % 4 == 0 else 66) + b)
        s.n(5, t, 3.9, bass, 92); s.n(5, t, 3.9, bass + 12, 80)
        if b >= 2:
            for a in (0, 1.5, 3): s.n(2, t + a, .8, 38 if b % 2 == 0 else 41 - 5, 104)
            s.n(9, t, 1, 36, 100)
        if b >= 4:
            for a, d, p in L[b % 4]: s.n(1, t + a, d, p - 12, 94); s.n(0, t + a, d, p, 100); s.n(0, t + a, d, p + 12, 90)
            for p in near(c, 58): s.n(3, t, 3.9, p, 70 + 3 * b)
        if b % 4 == 0 and b: s.n(9, t, 3, 49, 108)
        if b in (3, 7, 9):
            for i in range(8): s.n(2, t + 3 + i / 8, .12, 38, 60 + i * 8)
    t = 40
    for p in (26, 38, 50, 57, 62, 66, 69, 74): s.n(0, t, 3.4, p, 116); s.n(1, t, 3.2, max(p, 38), 104)
    for p in (62, 66, 69): s.n(3, t, 3.4, p, 110)
    s.n(2, t, 2, 38, 126); s.n(9, t, 4, 49, 124); s.n(9, t, 1, 36, 124)
    return s, 43.5
def hafla():
    s = Song(104, 5); s.inst(9, 0, 118, rev=30); s.inst(0, 105, 88, 50, 50); s.inst(1, 48, 96, 74, 60); s.inst(2, 33, 104, rev=15); s.inst(3, 71, 78, 60, 60); s.inst(4, 24, 86, 40, 40)
    # hijaz on D: D Eb F# G A Bb C
    H = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79]
    A = [[(0, .5, 4), (.5, .5, 3), (1, .5, 2), (1.5, .5, 3), (2, 1, 4), (3, .5, 5), (3.5, .5, 4)], [(0, .5, 3), (.5, .5, 2), (1, .5, 1), (1.5, .5, 2), (2, 1.5, 3), (3.5, .5, 2)],
         [(0, .5, 2), (.5, .5, 3), (1, .5, 4), (1.5, .5, 5), (2, .5, 6), (2.5, .5, 5), (3, .5, 4), (3.5, .5, 3)], [(0, .5, 2), (.5, .5, 1), (1, .5, 2), (1.5, .5, 1), (2, 2, 0)]]
    ch = ['D', 'Cm', 'D', 'D', 'D', 'Gm', 'Cm', 'D', 'D', 'Cm', 'D', 'D']
    for b in range(12):
        t = b * 4; c = chord(ch[b]); bass = near(c[:1], 36)[0]; v = near(c, 55)
        # maqsum: dum tek - tek dum - tek -
        for a, k in ((0, 'D'), (.5, 'T'), (1.5, 'T'), (2, 'D'), (3, 'T')):
            s.n(9, t + a, .3, 64 if k == 'D' else 62, 122 if k == 'D' else 108)
            if k == 'D': s.n(9, t + a, .3, 36, 96)
        for i in range(16):
            if i not in (0, 2, 6, 8, 12): s.n(9, t + i / 4, .1, 62, 44)
        if b >= 2:
            for i in range(8): s.n(9, t + i / 2, .1, 54, 84 if i % 2 else 58)
            for q in (1, 3): s.n(9, t + q, .1, 39, 84)
            for a, d in ((0, .75), (1.5, .5), (2, .9), (3, .5)): s.n(2, t + a, d, bass, 100)
            for a in (.5, 1.5, 2.5, 3.5):
                for p in v: s.n(4, t + a, .3, p, 74)
        if b >= 1:
            up = 0 if b < 8 else 12
            for a, d, i in A[b % 4]:
                p = H[i]; s.n(0, t + a, d, p, 100)
                if d >= .5 and b >= 4: s.n(0, t + a + d / 2, d / 2, p, 70)
                if b >= 4: s.n(1, t + a, d, p, 88); s.n(1, t + a, d, p + 12, 84)
                if b >= 8: s.n(3, t + a, d, p + up, 86)
        if b in (3, 7, 11):
            for i in range(8): s.n(9, t + 3 + i / 8, .1, 62 if i % 2 else 64, 90 + i * 3)
    t = 48
    for p in (38, 50, 62, 66, 69, 74): s.n(1, t, 1.5, p, 112); s.n(0, t, 1, max(50, p), 108)
    s.n(9, t, 1, 36, 124); s.n(9, t, 1, 64, 124); s.n(9, t, 2, 49, 110)
    return s, 51
def nostalgia():
    s = Song(80, 6); s.inst(0, 4, 100, 58, 60); s.inst(1, 89, 74, 64, 90); s.inst(2, 25, 90, 44, 60); s.inst(3, 73, 70, 76, 90); s.inst(4, 32, 92, rev=20); s.inst(9, 0, 64, rev=40)
    pr = ['FM7', 'G', 'Em', 'Am', 'FM7', 'G', 'C', 'Am', 'FM7', 'C']
    M = [[(0, 1, 81), (1, 1, 79), (2, 2, 76)], [(0, 1, 79), (1, 1, 74), (2, 2, 71)], [(0, 1.5, 76), (1.5, .5, 74), (2, 2, 71)], [(0, 3, 72), (3, 1, 74)],
         [(0, 1, 76), (1, 1, 77), (2, 2, 81)], [(0, 1, 79), (1, 1, 77), (2, 2, 74)], [(0, 3, 76), (3, 1, 74)], [(0, 4, 72)], [(0, 2, 69), (2, 2, 77)], [(0, 4, 76)]]
    for b, c in enumerate(pr):
        t = b * 4; c = chord(c); v = near(c, 57); bass = near(c[:1], 36)[0]
        for k, p in enumerate(v): s.n(0, t + k * .03, 3.8, p, 68)
        if b < 9:
            for i in range(8): s.n(2, t + i / 2, .9, (v + [v[0] + 12])[(0, 2, 1, 3, 2, 1, 3, 2)[i] % (len(v) + 1)], 66)
        for p in v: s.n(1, t, 4, p, 54 + b * 2)
        s.n(4, t, 2.8, bass, 78); s.n(4, t + 3, .9, bass + 7, 58)
        if b >= 1:
            for a, d, p in M[b]: s.n(0, t + a, d, p, 80); b >= 4 and s.n(3, t + a, d, p, 72)
        if 3 <= b < 9:
            for q in range(4): s.n(9, t + q, .1, 37 if q % 2 else 36, 70); s.n(9, t + q + .5, .1, 42, 48)
    return s, 41

T = [('romantic', romantic, 'רגע שלנו', 'פסנתר ומיתרים'), ('party', party, 'רחבה', 'ביט של מסיבה'), ('sweet', sweet, 'מתוק', 'גיטרה ופעמונים'),
     ('epic', epic, 'כניסה גדולה', 'תזמורת דרמטית'), ('hafla', hafla, 'חפלה', 'דרבוקה וסולם מזרחי'), ('nostalgia', nostalgia, 'געגוע', 'רך ונוסטלגי')]
out = sys.argv[1]; os.makedirs(out, exist_ok=True); idx = []
for id_, f, name, desc in T:
    s, beats = f(); d = tempfile.mkdtemp(); mid, wav = d + '/a.mid', d + '/a.wav'; s.save(mid)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.6', '-r', '48000', '-F', wav, SF, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    dur = min(30.0, beats * 60 / s.bpm + 1.2)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', f'loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=out:st={dur - 1.3}:d=1.3', '-t', f'{dur}', '-ar', '48000', '-c:a', 'aac', '-b:a', '144k', f'{out}/{id_}.m4a'], check=True)
    idx.append(dict(id=id_, name=name, desc=desc, bpm=s.bpm, dur=round(dur, 2))); print(id_, dur)
json.dump(idx, open(out + '/music.json', 'w'), ensure_ascii=False, indent=1)
