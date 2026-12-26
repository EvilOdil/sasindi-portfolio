"""blender -b -P blender/world.py -- [samples] [ext|int]   builds + bakes half the world to build/<half>.glb and public/world/<half>.json"""
import bpy, sys, os, math, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../build'); os.makedirs(OUT, exist_ok=True)
SAMPLES = int(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else 64
HALF = sys.argv[-1]; assert HALF in ('ext', 'int')
pi = math.pi
def ss(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
H = 16.
def px(y): return 3.4 * math.sin((y - 4) / 19) * ss(4, 26, y) * (1 - ss(118, 142, y))
def pz(y): return H * ss(58, 142, y)
def noise(x, y): return math.sin(x * .31 + 1.3) * math.cos(y * .27) + .5 * math.sin(x * .83 + y * .61) + .25 * math.sin(x * 1.9 - y * 1.7)
def gz(x, y):
    d = abs(x - px(y)); wide = 7 if y < 72 else 3.4
    if y > 160: return H + (max(0, abs(x) - 40) * .3)
    z = pz(y) + ss(wide, wide + 16, d) * (1.1 + noise(x, y) * .8) + max(0, d - 20) ** 1.25 * .16 * (1 + .25 * noise(x * .3, y * .3))
    if 140 < y < 160: z -= 22 * ss(140, 144, y) * (1 - ss(156, 160, y))      # the chasm under the bridge
    return z

STONE, PALE, WOOD, DWOOD = (.42, .38, .34), (.66, .6, .52), (.2, .105, .05), (.095, .05, .028)
GOLD, LEAF = (.72, .43, .11), [(.12, .2, .045), (.2, .28, .06), (.3, .33, .08), (.09, .15, .04)]
AUT = [(.62, .3, .05), (.68, .42, .08), (.5, .2, .04), (.4, .36, .08)]
RED, PINK, IVORY, SNOW = (.58, .02, .045), (.8, .32, .32), (.78, .7, .56), (.86, .9, .97)
WARM = (1, .58, .22)

# ------------------------------------------------------------------ exterior pieces
def terrain(b, y0, y1):
    ys = np.linspace(y0, y1, int((y1 - y0) / .8) + 1)
    off = np.unique(np.concatenate([np.arange(-6, 6.1, .6), np.sign(np.arange(-26, 27)) * (6 + np.abs(np.arange(-26, 27)) ** 1.42 * .85)]))
    v = [(px(y) + o, y, gz(px(y) + o, y) - (.05 if abs(o) < 2 else 0)) for y in ys for o in off]; n = len(off); f = []; c = []
    for j in range(len(ys) - 1):
        for i in range(n - 1):
            f.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
            o = (off[i] + off[i + 1]) / 2; y = ys[j]; k = .5 + .3 * noise(o * 1.3, y)
            rk = ss(84, 104, y); g = (np.array((.16, .215, .06)) * (.88 + .24 * k) + np.array((.07, .04, 0)) * max(0, k - .4)) * (1 - rk) + np.array((.27, .27, .31)) * rk
            dirt = np.array((.26, .19, .12)); m = 1 - ss(2.1, 3.6 if y > 60 or y < -4 else 7, abs(o) + .5 * noise(o * 3, y * 2) * .5)
            c.append(g * (1 - m) + dirt * m)
    b.add(v, f, np.array(c))

def cobbles(b, y0, y1, half=2.1, square=False):
    y = y0
    while y < y1:
        hw = half + (3.6 * ss(6, 10, y) * (1 - ss(26, 31, y)) if square else 0)
        o = -hw + R.uniform(0, .3)
        while o < hw:
            r = R.uniform(.17, .31); cx, cy = px(y) + o + r + R.uniform(-.05, .05), y + R.uniform(-.1, .1)
            col = jit((.47, .42, .36) if R.random() < .75 else (.4, .37, .38), .22)
            seg = 9; a0 = R.uniform(0, 6); rr = [R.uniform(.92, 1.06) * r for _ in range(seg)]; z = gz(cx, cy); h = R.uniform(.04, .075)
            v = [(cx + math.cos(a0 + k / seg * 2 * pi) * rr[k] * s1, cy + math.sin(a0 + k / seg * 2 * pi) * rr[k] * s1 * .9, z + hh) for s1, hh in ((1, -.08), (.97, h * .6), (.8, h)) for k in range(seg)] + [(cx, cy, z + h * 1.15)]
            f = [(j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + (k + 1) % seg, (j + 1) * seg + k) for j in (0, 1) for k in range(seg)] + [(2 * seg + k, 2 * seg + (k + 1) % seg, 3 * seg) for k in range(seg)]
            b.add(v, f, col); o += r * 2 + .03
        y += .46

def grass(b, y0, y1, n, cols, lo=2.4, hi=15):
    for _ in range(n):
        y = R.uniform(y0, y1); o = lo + (hi - lo) * R.random() ** 1.6; x = px(y) + o * R.choice((-1, 1))
        if y < 31 and y > 6 and o < 6.3: continue
        z = gz(x, y); a = R.uniform(0, 6.3); h = R.uniform(.1, .28); w = .022
        lx, ly = R.uniform(-.1, .1), R.uniform(-.1, .1)
        b.add([(x - math.cos(a) * w, y - math.sin(a) * w, z), (x + math.cos(a) * w, y + math.sin(a) * w, z), (x + lx, y + ly, z + h)], [(0, 1, 2)], jit(R.choice(cols), .2))

def rosebush(b, x, y, k=1., col=RED, n=9, z=None):
    z = gz(x, y) if z is None else z
    b.leaves(x, y, z + .4 * k, .62 * k, .62 * k, .5 * k, int(150 * k), .1, LEAF[:2] + LEAF[3:], (.03, .05, .015))
    for _ in range(int(n * k)):
        a, e = R.uniform(0, 6.3), R.uniform(.1, 1.3)
        b.rose(x + math.cos(a) * math.cos(e) * .62 * k, y + math.sin(a) * math.cos(e) * .62 * k, z + .38 * k + math.sin(e) * .5 * k, R.uniform(.07, .115), jit(col, .15), 6)

def tree(b, x, y, k=1., cols=LEAF, dens=1.):
    z = gz(x, y)
    with b.at(x, y, z - .2, R.uniform(0, 6), k):
        top = (R.uniform(-.4, .4), R.uniform(-.4, .4), 3.6)
        b.tube([(0, 0, 0), (.1, 0, 1.2), (.0, .15, 2.4), top], [.42, .28, .23, .16], (.17, .115, .075), 8)
        for i in range(7):
            a = i * 2.4; r = 1.7 if i else 0; p = (top[0] + math.cos(a) * r, top[1] + math.sin(a) * r, 4.2 + (i % 3) * .75 + (1.3 if not i else 0))
            b.tube([(0, .1, 2.3), tuple((np.array(p) + (0, .1, 2.3)) / 2 + (0, 0, -.1)), p], [.12, .08, .03], (.17, .115, .075), 5)
            b.leaves(*p, 1.45, 1.45, 1.1, int(330 * dens), .2, cols, tuple(c * .35 for c in cols[0]))

def pine(b, x, y, k=1.):
    z = gz(x, y); hh = 8.5 * k
    b.tube([(x, y, z - .3), (x, y, z + hh * .5)], [.22 * k, .1 * k], (.11, .07, .05), 6)
    L = 8
    for i in range(L):
        t = i / L; r = (2.5 * (1 - t) ** .85 + .25) * k; zz = z + (.14 + .82 * t) * hh; n = 12; a0 = R.uniform(0, 6)
        rings = [(.02, .19 * hh), (.45, .085 * hh), (.8, .02 * hh), (1.0, -.035 * hh)]
        v = []; 
        for j, (rr, dz) in enumerate(rings):
            for q in range(2 * n):
                sp = 1 if q % 2 else (1 - .42 * rr); a = a0 + q / (2 * n) * 2 * pi
                v.append((x + math.cos(a) * r * rr * sp, y + math.sin(a) * r * rr * sp, zz + dz - (.02 * hh * rr if q % 2 else 0)))
        f = []; c = []
        for j in range(3):
            for q in range(2 * n):
                f.append((j * 2 * n + q, j * 2 * n + (q + 1) % (2 * n), (j + 1) * 2 * n + (q + 1) % (2 * n), (j + 1) * 2 * n + q))
                g = jit((.045, .1, .085), .25); sn = (.62, .42, .12)[j] * R.uniform(.5, 1.3); c.append([g[m] * (1 - sn) + SNOW[m] * sn for m in range(3)])
        b.add(v, f, np.clip(np.array(c), 0, 1))

def deadtree(b, x, y, lean, k=1.):
    """gnarled tree leaning over the path"""
    z = gz(x, y); col = (.1, .075, .07)
    def grow(p, d, r, n, depth):
        pts = [p]; rad = [r]
        for i in range(n):
            d = d + np.array([R.uniform(-.28, .28), R.uniform(-.28, .28), R.uniform(-.12, .2)]); d /= np.linalg.norm(d)
            p = p + d * .72 * k * (.8 if depth else 1); off = p[0] - px(p[1]); clear = 2.7
            if abs(off) < clear and p[2] < z + 6.5: p = p + np.array([(clear - abs(off)) * (1 if x > px(y) else -1), 0, .5])   # keep the path open for the camera
            pts.append(p); rad.append(r * (1 - .72 * (i + 1) / n))
            if depth < 3 and i > 0 and R.random() < .75:
                nd = d + np.array([R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.1, .7)]); grow(p, nd / np.linalg.norm(nd), rad[-1] * .72, max(3, n - 2), depth + 1)
        b.tube(pts, rad, col, 7 if depth == 0 else 4)
    grow(np.array([x, y, z - .3]), np.array([lean, 0, 1.6]) / math.hypot(lean, 1.6), .42 * k, 8, 0)
    for i in range(5):
        a = i * 1.3; b.tube([(x + math.cos(a) * 1.1 * k, y + math.sin(a) * 1.1 * k, z - .15), (x + math.cos(a) * .5 * k, y + math.sin(a) * .5 * k, z + .1), (x, y, z + .8)], [.04, .15, .2], col, 5)

def lantern(b, x, y, z=None, h=2.9, arm=0, watts=60, col=WARM):
    z = gz(x, y) if z is None else z; I = (.045, .042, .05)
    b.lathe([(.2, 0), (.2, .12), (.09, .25), (.05, .5), (.045, h), (.001, h)], I, x, y, z, 8)
    lx = x + arm; 
    if arm: b.tube([(x, y, z + h - .1), (x + arm * .5, y, z + h + .2), (lx, y, z + h + .12)], .03, I, 5); h -= .55
    b.lathe([(.07, 0), (.17, .42), (.24, .44), (.05, .62), (.02, .72), (.001, .73)], I, lx, y, z + h, 6)
    b.lathe([(.085, .03), (.18, .4)], (1, .8, .5), lx, y, z + h, 6, e=(9, 4.6, 1.5))
    b.light(lx, y, z + h + .22, col, 1.5, watts)

def window(b, x, z, w, h, y=0, shutters=None, box=True, glow=(2.6, 1.25, .38), n=(2, 3), frame=DWOOD):
    """on the front plane (local -y is outside)"""
    b.quad((x - w / 2, y - .02, z), (x + w / 2, y - .02, z), (x + w / 2, y - .02, z + h), (x - w / 2, y - .02, z + h), (.5, .4, .25), .5, glow)
    for p, q in (((x - w / 2, y - .05, z), (x - w / 2, y - .05, z + h)), ((x + w / 2, y - .05, z), (x + w / 2, y - .05, z + h)), ((x - w / 2 - .05, y - .05, z), (x + w / 2 + .05, y - .05, z)), ((x - w / 2 - .05, y - .05, z + h), (x + w / 2 + .05, y - .05, z + h))): b.beam(p, q, .1, frame)
    for i in range(1, n[0]): b.beam((x - w / 2 + w * i / n[0], y - .05, z), (x - w / 2 + w * i / n[0], y - .05, z + h), .035, frame)
    for i in range(1, n[1]): b.beam((x - w / 2, y - .05, z + h * i / n[1]), (x + w / 2, y - .05, z + h * i / n[1]), .035, frame)
    if shutters:
        for sx in (-1, 1):
            sw = w * .48; cx = x + sx * (w / 2 + sw / 2 + .07)
            for i in range(3): b.box(cx + (i - 1) * sw / 3, y - .06, z - .02, sw / 3 - .015, .05, h + .04, jit(shutters, .1))
            for zz in (.18, .82): b.box(cx, y - .1, z + h * zz, sw * .95, .03, .07, tuple(c * .7 for c in shutters))
    if box:
        b.box(x, y - .2, z - .3, w + .2, .26, .2, WOOD)
        b.leaves(x, y - .22, z - .02, w * .6, .2, .16, 70, .08, LEAF[:3], None)
        for i in range(9): b.rose(x + R.uniform(-.55, .55) * w, y - .24 + R.uniform(-.14, .1), z + R.uniform(-.06, .1), .055, jit(R.choice((RED, PINK, (.85, .78, .66))), .1), 6)

def roof(b, w, d, rise, z, col, over=.45):
    """gable; ridge along local x"""
    hd = d / 2 + over; L = math.hypot(hd, rise); ang = math.atan2(rise, hd); rows = int(L / .34); W = w + over * 1.4; cols = int(W / .36)
    for sgn in (-1, 1):
        for r_ in range(rows):
            for c_ in range(cols + 1):
                t = r_ / rows; sag = -.14 * math.sin(c_ / cols * pi)
                x = -W / 2 + (c_ + (.5 if r_ % 2 else 0)) * W / (cols + .5); sw = W / (cols + .5) * .95
                y0, z0 = sgn * hd * (1 - t), z - over * rise / hd * 0 + rise * t + sag * t
                y1, z1 = sgn * (hd * (1 - t) - math.cos(ang) * .44), z + rise * t + math.sin(ang) * .44 + sag * t
                n = np.array([0, sgn * math.sin(ang), math.cos(ang)]); lo = n * (.1 + R.uniform(0, .035)); hi = n * .02
                a, bb, cc, dd = (np.array(p) for p in ((x, y0, z0), (x + sw, y0, z0), (x + sw, y1, z1), (x, y1, z1)))
                v = [a + lo, bb + lo, cc + hi, dd + hi, a, bb]
                b.add(v, [(0, 1, 2, 3), (4, 5, 1, 0), (5, 2, 1), (4, 0, 3)], jit(col, .22))
    b.tube([(-W / 2 + W * i / 8, 0, z + rise + .06 - .14 * math.sin(i / 8 * pi)) for i in range(9)], .11, tuple(c * .8 for c in col), 6)
    for sx in (-1, 1):
        for sgn in (-1, 1): b.beam((sx * (W / 2 - .02), sgn * hd, z), (sx * (W / 2 - .02), 0, z + rise), .16, DWOOD)

def house(b, x, y, rot, w=6, d=6, h=5.2, wall=(.66, .52, .34), rf=(.3, .13, .085), sh=(.13, .25, .33), gable=False, chim=True, sign=None, awning=None, z=None):
    with b.at(x, y, (gz(x, y) if z is None else z) - .1, rot):
        b.box(0, 0, -.6, w + .12, d + .12, 1.4, STONE, .5, ja=.2)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for i in range(int(h / .34)): b.box(sx * w / 2, sy * d / 2, .3 + i * .34, .5 if i % 2 else .32, .32 if i % 2 else .5, .31, jit(PALE, .13))
        b.box(0, 0, .8, w, d, h - .8, wall, .55, ja=.05)
        # half timber on the upper floor
        zf = h * .54
        for face in range(4):
            fw = w if face % 2 == 0 else d; fd = d if face % 2 == 0 else w
            with b.at(rz=face * pi / 2):
                yy = -fd / 2 - .03
                for zz in (zf, h - .1): b.beam((-fw / 2, yy, zz), (fw / 2, yy, zz), .17, DWOOD)
                n = max(2, int(fw / 1.5))
                for i in range(n + 1): b.beam((-fw / 2 + fw * i / n, yy, zf), (-fw / 2 + fw * i / n, yy, h), .13, DWOOD)
                for i in (0, n - 1):
                    a_, b_ = -fw / 2 + fw * i / n, -fw / 2 + fw * (i + 1) / n
                    b.beam((a_, yy, zf if i else h), (b_, yy, h if i else zf), .1, DWOOD)
                if face:
                    window(b, 0, zf + .55, .9, 1.15, yy, sh, face != 2)
        f = -d / 2
        dx = -w * .24
        b.box(dx, f - .05, .1, 1.3, .16, 2.35, DWOOD)
        for i in range(5): b.box(dx - .46 + i * .23, f - .15, .15, .21, .06, 2.15, jit(sh, .12))
        b.ball(dx + .42, f - .22, 1.15, .05, GOLD, 6)
        for i in range(7): b.box(dx + (i - 3) * .27, f - .1, 2.45 + .12 * math.cos((i - 3) * .5), .25, .25, .34, jit(PALE, .1))
        b.box(dx, f - .5, -.15, 1.8, .9, .27, STONE, .4)
        window(b, w * .2, 1.25, 1.5, 1.25, f - .02, sh, True, n=(3, 2))
        for q in (-.26, .24): window(b, w * q, zf + .5, .95, 1.2, f - .06, sh, True)
        lx = dx + 1.02
        b.beam((lx, f, 2.6), (lx, f - .4, 2.6), .05, (.04, .04, .04)); b.lathe([(.06, 0), (.12, .28), (.15, .3), (.02, .42)], (1, .7, .4), lx, f - .4, 2.15, 6, e=(8, 4, 1.3)); b.light(lx, f - .4, 2.3, WARM, 1., 25)
        if awning:
            for i in range(10):
                c = awning if i % 2 else (.8, .74, .62); a_ = w * .2 - 1.25 + i * .25
                b.quad((a_, f - 1.1, 2.55), (a_ + .25, f - 1.1, 2.55), (a_ + .25, f - .02, 3.02), (a_, f - .02, 3.02), c, .5)
                b.quad((a_, f - 1.1, 2.35), (a_ + .25, f - 1.1, 2.35), (a_ + .25, f - 1.1, 2.55), (a_, f - 1.1, 2.55), c)
        if sign:
            sx = w / 2 - .3; b.beam((sx, f, 3.35), (sx, f - 1.2, 3.35), .06, (.04, .04, .04))
            with b.at(sx, f - .75, 2.75):
                b.box(0, 0, -.32, .07, .85, .8, sign); 
                for s_ in (-1, 1): b.box(s_ * .05, 0, -.08, .03, .5, .34, GOLD)
        rise = (d if not gable else w) * .62
        if gable:
            for s_ in (-1, 1): 
                for i in range(6):
                    t0, t1 = i / 6, (i + 1) / 6; b.quad((-w / 2 * (1 - t0), s_ * d / 2, h + rise * .93 * t0), (w / 2 * (1 - t0), s_ * d / 2, h + rise * .93 * t0), (w / 2 * (1 - t1), s_ * d / 2, h + rise * .93 * t1), (-w / 2 * (1 - t1), s_ * d / 2, h + rise * .93 * t1), wall, .6, ja=.05)
            window(b, 0, h + .5, .8, .95, f - .03, None, False, n=(2, 2)); b.beam((0, f - .03, h), (0, f - .03, h + rise * .95), .12, DWOOD)
            with b.at(rz=pi / 2): roof(b, d, w, rise, h, rf)
        else:
            for s_ in (-1, 1):
                for i in range(6):
                    t0, t1 = i / 6, (i + 1) / 6; b.quad((s_ * w / 2, -d / 2 * (1 - t0), h + rise * .93 * t0), (s_ * w / 2, d / 2 * (1 - t0), h + rise * .93 * t0), (s_ * w / 2, d / 2 * (1 - t1), h + rise * .93 * t1), (s_ * w / 2, -d / 2 * (1 - t1), h + rise * .93 * t1), wall, .6, ja=.05)
            roof(b, w, d, rise, h, rf)
        if chim:
            b.box(w * .27, d * .12, h + .6, .85, .7, rise + .5, (.36, .22, .17), .3, ja=.25); b.box(w * .27, d * .12, h + rise + 1.1, 1.05, .9, .16, STONE)
            for i in (-1, 1): b.lathe([(.13, 0), (.1, .45)], (.4, .19, .12), w * .27 + i * .2, d * .12, h + rise + 1.26, 8)
        # climbing roses round the door
        for i in range(26):
            t = i / 25; a_ = dx - .95 + 1.9 * t if .35 < t < .65 else (dx - .95 if t < .5 else dx + .95); zz = min(1, t / .35, (1 - t) / .35) * 2.75
            b.leaves(a_ + R.uniform(-.12, .12), f - .2, zz + .1, .24, .14, .24, 22, .09, LEAF[:3], None)
            if i % 2 == 0: b.rose(a_ + R.uniform(-.2, .2), f - .36, zz + R.uniform(-.1, .2), .085, jit(RED if w > 5.5 else PINK, .15), 6)

def fountain(b, x, y, k=1.):
    z = gz(x, y); S = (.56, .51, .45); W = (.12, .3, .36)
    with b.at(x, y, z - .05, 0, k):
        b.lathe([(2.6, 0), (2.6, .18), (2.35, .2), (2.3, .72), (2.45, .8), (2.45, .92), (2.1, .92), (2.08, .5)], S, seg=24, ja=.08)
        b.lathe([(2.1, .72), (1.2, .74), (.001, .74)], W, seg=24, e=(.02, .06, .07))
        b.lathe([(.5, .5), (.42, .9), (.22, 1.1), (.26, 1.5), (.2, 1.75), (.9, 2.05), (1.15, 2.25), (1.1, 2.32), (.9, 2.24), (.001, 2.2)], S, seg=20, ja=.06)
        b.lathe([(1.02, 2.27), (.001, 2.29)], W, seg=20, e=(.03, .08, .09))
        b.lathe([(.18, 2.2), (.13, 2.7), (.42, 2.95), (.5, 3.05), (.1, 3.02), (.12, 3.3), (.17, 3.45), (.001, 3.62)], S, seg=14)
        for i in range(10):
            a = i / 10 * 2 * pi; b.tube([(math.cos(a) * r, math.sin(a) * r, zz) for r, zz in ((1.1, 2.3), (1.3, 2.25), (1.42, 1.9), (1.5, .8))], [.02, .03, .025, .03], (.7, .85, .9), 4, e=(.12, .18, .2))

def cart(b, x, y, rot):
    with b.at(x, y, gz(x, y), rot):
        b.box(0, 0, .6, 1.9, 1.1, .1, WOOD)
        for s_ in (-1, 1): b.box(0, s_ * .55, .65, 1.9, .06, .35, jit(WOOD)); b.box(s_ * .95, 0, .65, .06, 1.1, .35, jit(WOOD))
        for s_ in (-1, 1):
            with b.at(-.2, s_ * .68, .5, rx=pi / 2):
                b.ring(0, 0, 0, .48, .045, DWOOD, 20, 5)
                for i in range(4): a = i * pi / 4; b.beam((math.cos(a) * .47, math.sin(a) * .47, 0), (-math.cos(a) * .47, -math.sin(a) * .47, 0), .045, DWOOD)
        for s_ in (-1, 1): b.beam((.9, s_ * .4, .65), (2., s_ * .35, .35), .07, WOOD)
        b.leaves(0, 0, 1.05, .85, .45, .3, 260, .1, LEAF, (.04, .06, .02))
        for i in range(34): b.rose(R.uniform(-.8, .8), R.uniform(-.45, .45), 1.15 + R.uniform(0, .18), .1, jit(R.choice((RED, PINK, (.85, .6, .16), IVORY)), .1), 6)

def fence(b, y0, y1, side, off, col=(.55, .5, .42)):
    y = y0
    while y < y1:
        x = px(y) + side * off; z = gz(x, y); b.box(x, y, z - .1, .1, .1, 1., jit(col, .15)); x2 = px(y + 1.3) + side * off
        for zz in (.4, .75): b.beam((x, y, z + zz), (x2, y + 1.3, gz(x2, y + 1.3) + zz), .06, jit(col, .15))
        y += 1.3

def village():
    b = B('village'); terrain(b, -26, 76)
    cobbles(b, -16, 62, square=True); cobbles(b, 62, 77, 1.7)
    grass(b, -14, 76, 15000, [(.2, .29, .07), (.28, .34, .09), (.15, .22, .05), (.42, .38, .12)])
    BL, GR, RD, YL = (.12, .24, .35), (.16, .25, .15), (.34, .07, .05), (.5, .32, .1)
    OC, CR, RO, BU = (.68, .48, .26), (.74, .64, .47), (.66, .4, .3), (.5, .54, .54)
    T1, T2, T3 = (.32, .13, .08), (.2, .13, .12), (.15, .17, .22)
    house(b, 9.6, 5, -pi / 2 - .12, 6.6, 6, 5.4, CR, T1, BL, gable=True, awning=RED, sign=BL)
    house(b, 11.6, 13.5, -pi / 2, 6.2, 6, 6.2, OC, T3, GR, sign=RD)
    house(b, 11.8, 21.5, -pi / 2 + .05, 6.6, 6, 5.2, RO, T1, BL, gable=True, awning=BL)
    house(b, 11.5, 31, -pi / 2 + .25, 7, 6, 6, BU, T2, RD, sign=YL)
    house(b, -10.4, 6, pi / 2 + .1, 6.6, 6, 6, OC, T2, GR, gable=True, sign=GR)
    house(b, -10.6, 14, pi / 2, 6.4, 6, 5.2, CR, T1, RD, awning=GR)
    house(b, -10.4, 22.5, pi / 2 - .05, 7, 6, 6.4, RO, T3, BL, gable=True, sign=RD)
    house(b, -9.6, 32, pi / 2 - .22, 6.4, 6, 5.4, CR, T1, GR, awning=RED)
    house(b, 21, 26, -pi / 2, 7, 6, 6, CR, T1, RD); house(b, -20, 18, pi / 2, 7, 6, 7, OC, T1, BL); house(b, -19.5, 30, pi / 2, 7, 6, 6, BU, T2, BL)
    house(b, 21, 9, -pi / 2, 7, 6, 7.5, RO, T2, GR); house(b, 19, 40, -pi / 2 + .3, 6, 6, 5, OC, T1, BL); house(b, -18, 43, pi / 2 - .3, 6, 6, 5, CR, T3, RD)
    # chapel spire closes the left side
    with b.at(-22, 52, gz(-22, 52) - .3, .3):
        b.box(0, 0, 0, 4.4, 4.4, 11, PALE, .7, ja=.12); b.lathe([(3.4, 0), (1.2, 4.2), (.02, 9.5)], (.17, .19, .25), 0, 0, 11, 4, ja=.1)
        for r_ in range(4):
            with b.at(rz=r_ * pi / 2): window(b, 0, 8, 1.1, 2, -2.22, None, False, (.6, .35, .15))
    fountain(b, px(17) + 4.4, 18.5, .92)
    cart(b, -5.2, 9.2, 1.1); cart(b, 6., 27.5, 2.4)
    for x, y in ((5.6, 2.2), (-5.7, 1.5), (-5.2, 19), (6.4, 24), (-3.6, 34), (6.6, 41), (-1.8, 50)): lantern(b, x, y, watts=50)
    for y in np.arange(-6, 60, 2.3):
        for s_ in (-1, 1):
            o = (6.3 if 0 < y < 35 else 3.3) + R.uniform(0, 1.2)
            if s_ > 0 and 47 < y < 60: continue
            rosebush(b, px(y) + s_ * o, y, R.uniform(.7, 1.15), R.choice((RED, RED, PINK, (.82, .74, .6))))
    for x, y, k, c in ((-7, -5, 1.15, AUT), (8.5, -4, 1.2, LEAF), (-14.5, 0, 1.3, LEAF), (16, 1, 1.4, AUT), (-15, 26, 1.2, AUT), (16, 36, 1.2, LEAF), (-8, 42, 1.15, LEAF), (-12, 50, 1.3, AUT), (9, 43.5, 1., AUT), (-7.5, 58, 1.2, LEAF), (19, 52, 1.4, LEAF), (18, 63, 1.4, AUT), (-13, 65, 1.3, LEAF), (8, 70, 1.1, AUT), (-7, 71, 1.1, AUT), (-24, 38, 1.7, LEAF), (27, 33, 1.7, AUT), (27, 17, 1.7, LEAF), (-28, 10, 1.7, AUT)): tree(b, x, y, k, c)
    # bunting across the square
    for y, za in ((11, 6.2), (25, 6.)):
        p = [np.array((-7.4 + 15.4 * t, y + math.sin(t * 5) * .3, za - 1.5 * math.sin(t * pi))) for t in np.linspace(0, 1, 27)]
        b.tube(p, .015, IVORY, 4)
        for i, q in enumerate(p[1:-1]): b.add([q + (-.2, 0, 0), q + (.2, 0, 0), q + (0, .02, -.42)], [(0, 1, 2)], ((.58, .04, .06), (.8, .56, .14), (.14, .26, .42))[i % 3])
    # --- Belle-style inventor's cottage: x right of path at y=55
    cx, cy = px(54) + 9.2, 55
    house(b, cx, cy, -pi / 2, 7.4, 6.2, 4.4, (.72, .58, .38), (.33, .16, .09), (.1, .26, .38))
    with b.at(cx - 1, cy + 5, gz(cx, cy + 5) - .2):   # windmill tower
        b.lathe([(1.7, 0), (1.35, 3), (1.2, 5.6)], PALE, seg=14, ja=.16); b.lathe([(1.65, 5.5), (.8, 7), (.02, 8.4)], (.3, .14, .09), seg=14, ja=.2)
        with b.at(-1.5, 0, 5.4, rz=-pi / 2, rx=0):
            b.beam((0, .3, 0), (0, -.4, 0), .2, DWOOD)
            for i in range(4):
                a = i * pi / 2 + .5; u = np.array((math.cos(a), 0, math.sin(a))); w_ = np.array((-math.sin(a), 0, math.cos(a))); o = np.array((0, -.35, 0))
                b.beam(o, o + u * 3, .09, DWOOD); b.quad(o + u * .7, o + u * 2.9, o + u * 2.9 + w_ * .7, o + u * .7 + w_ * .7, (.78, .7, .54), .4)
                for q in (.7, 1.4, 2.1, 2.9): b.beam(o + u * q, o + u * q + w_ * .7, .04, DWOOD)
    fence(b, 47.5, 53.2, 1, 3.3); fence(b, 56.2, 62, 1, 3.3)
    ax = px(54.7) + 3.3; az = gz(ax, 54.7)
    for i in range(30):   # rose arch at the gate
        a = i / 29 * pi; p = (ax, 54.75 - math.cos(a) * 1.15, az + min(2.1, 9) * (1 if .25 < i / 29 < .75 else min(1, min(i, 29 - i) / 7)) + math.sin(a) * .45)
        b.leaves(*p, .28, .24, .28, 45, .1, LEAF[:3], (.03, .05, .015)); b.rose(p[0] - .25, p[1] + R.uniform(-.2, .2), p[2] + R.uniform(-.1, .25), .11, jit(RED, .15), 6)
    for i in range(16): rosebush(b, px(54) + 4.3 + R.uniform(0, 1.2), R.choice((R.uniform(48, 53), R.uniform(56.5, 62))), R.uniform(.6, 1), R.choice((RED, PINK, IVORY, (.8, .5, .12))))
    return b

def forest():
    b = B('forest'); terrain(b, 76, 140)
    cobbles(b, 77, 140, 1.55)
    grass(b, 76, 100, 2500, [(.3, .3, .2), (.4, .4, .34)], 2)
    for _ in range(330):
        y = R.uniform(76, 143); o = 4.4 + R.random() ** 1.3 * 38; x = px(y) + o * R.choice((-1, 1))
        if y > 135 and o < 9: continue
        pine(b, x, y, R.uniform(.75, 1.45) * (1 + max(0, o - 8) * .012))
    for y, s_ in ((80, -1), (84, 1), (91, -1), (96, 1), (103, -1), (109, 1), (116, -1), (121, 1), (128, -1), (133, 1)):
        deadtree(b, px(y) + s_ * R.uniform(3., 3.9), y, -s_ * .8, R.uniform(.95, 1.25))
    for i, y in enumerate((79, 87, 95, 103, 111, 119, 127, 136)): lantern(b, px(y) + (2.3 if i % 2 else -2.3), y, arm=-.5 if i % 2 else .5, h=2.7, watts=110)
    for _ in range(90):
        y = R.uniform(77, 139); x = px(y) + R.choice((-1, 1)) * R.uniform(2.3, 9); r = R.uniform(.15, .7)
        b.ball(x, y, gz(x, y), r, jit((.25, .25, .28), .2), 7, sz=.7, bump=.2)
    for _ in range(26): y = R.uniform(100, 138); rosebush(b, px(y) + R.choice((-1, 1)) * R.uniform(2.4, 4), y, R.uniform(.5, .8), IVORY, 6)
    return b

CS, SL = (.56, .53, .55), (.13, .17, .27)
def cwin(b, w, h, glow=(3, 1.5, .5)):
    """castle window facing local -y at origin, base centre"""
    pts = [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h - w / 2)] + [(math.cos(a) * w / 2, 0, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(.4, pi - .4, 5)] + [(-w / 2, 0, h - w / 2)]
    b.add([(p[0], -.06, p[2]) for p in pts], [tuple(range(len(pts)))], (.4, .3, .2), glow)
    b.archtrim(0, w + .12, -.05, h - w / 2, -.08, .16, tuple(c * 1.15 for c in CS)); b.beam((0, -.1, 0), (0, -.1, h), .06, SL); b.beam((-w / 2, -.1, h * .5), (w / 2, -.1, h * .5), .06, SL)
    b.box(0, -.12, -.2, w + .5, .3, .16, CS)

def tower(b, x, y, z0, r, h, rh, seg=20, rows=None, lit=.7):
    n = max(3, int(h / 1.6))
    b.lathe([(r * 1.1, 0), (r * 1.06, 1.2)] + [(r, 1.3 + (h - 2.6) * i / n) for i in range(n + 1)] + [(r * 1.16, h - .8), (r * 1.18, h), (r * .9, h)], CS, x, y, z0, seg, ja=.09)
    m = max(4, int(rh / 1.1))
    b.lathe([(r * 1.32 * (1 - t) ** 1.12 + .03, h - .2 + rh * t) for t in np.linspace(0, 1, m)], SL, x, y, z0, seg, ja=.25)
    b.lathe([(.05 + r * .02, 0), (.12 + r * .04, .4), (.03, .9), (.001, 1.6 + r * .2)], GOLD, x, y, z0 + h + rh - .5, 8)
    for i in range(seg // 2): a = i / (seg // 2) * 2 * pi; b.box(x + math.cos(a) * r * 1.08, y + math.sin(a) * r * 1.08, z0 + h - 1.5, r * .16, r * .16, .8, CS)
    rows = rows or max(1, int(h / 5.5)); k = max(.55, min(1.5, r * .32))
    for j in range(rows):
        for i in range(6):
            a = -pi / 2 + (i - 2.5) * .62 + (j % 2) * .3
            with b.at(x + math.cos(a) * (r + .02), y + math.sin(a) * (r + .02), z0 + 3 + j * (h - 6) / max(1, rows - .5), a + pi / 2, k): cwin(b, 1, 2.4, (3.4, 1.7, .55) if R.random() < lit else (.1, .13, .22))

def castle():
    b = B('castle'); terrain(b, 140, 176)
    # bridge
    for i in range(20):
        y = 139.5 + i * 1.1
        for o in range(-3, 4): b.box(o * .72, y, H - .22, .69, 1.05, .27 + R.uniform(0, .03), jit(CS, .12))
    for s_ in (-1, 1):
        with b.at(s_ * 2.75, 150, H - 9, pi / 2): b.archwall(24, 10, .5, tuple(c * .85 for c in CS), [(-7.4, 5.6, 0, 4.6), (0, 6.4, 0, 4.8), (7.4, 5.6, 0, 4.6)], .7, .12)
        for i in range(19): b.lathe([(.12, 0), (.09, .15), (.15, .4), (.08, .7), (.12, .8)], CS, s_ * 2.6, 140.4 + i * 1.08, H + .1, 8)
        b.box(s_ * 2.6, 150, H + .88, .42, 21.5, .16, CS, .8)
        for y in (140, 150, 160): b.box(s_ * 2.7, y, H - .2, .85, .85, 1.7, CS, .4, ja=.1); lantern(b, s_ * 2.7, y, H + 1.5, 1.2, watts=90)
    # gate
    for s_ in (-1, 1):
        b.box(s_ * 4.1, 162, H, 1.9, 1.9, 6.4, CS, .6, ja=.12); b.box(s_ * 4.1, 162, H + 6.4, 2.4, 2.4, .4, CS); b.lathe([(.9, 0), (.5, .5), (.75, 1.1), (.35, 1.9), (.001, 2.3)], CS, s_ * 4.1, 162, H + 6.8, 12)
        with b.at(s_ * 5.2, 162, H, 0 if s_ > 0 else pi): 
            b.box(15, 0, 0, 30, .9, 4.4, CS, .9, ja=.12); b.box(15, 0, 4.4, 30, 1.2, .3, CS, 1)
        with b.at(s_ * 3.15, 162, H, -s_ * 0 + (pi / 2 + .35 * s_)):   # iron leaf, open
            for i in range(11): h = 4.4 + 1.3 * math.sin(i / 10 * pi / 2); b.beam((i * .26 , 0, .1), (i * .26, 0, h), .05, (.05, .045, .05)); b.lathe([(.03, 0), (.07, .12), (.001, .36)], GOLD, i * .26, 0, h, 5)
            for zz in (.3, 2.1, 4.2): b.beam((0, 0, zz), (2.6, 0, zz), .07, (.05, .045, .05))
            for i in range(5): 
                with b.at(.3 + i * .52, 0, 3.2, rx=pi / 2): b.ring(0, 0, 0, .23, .025, GOLD, 14, 4)
    for i in range(14):    # courtyard paving
        for o in range(-9, 10): b.box(o * 1.05, 160.8 + i * 1.05, H - .15, 1.01, 1.01, .16 + R.uniform(0, .03), jit(CS, .13))
    for s_ in (-1, 1):
        for y in (165, 169): lantern(b, s_ * 3.6, y, H, watts=120); rosebush(b, s_ * 6, y + 1, 1.3, IVORY, 12, H); rosebush(b, s_ * 8, y, 1.4, RED, 12, H)
    # facade
    ops = [(0, 4.6, 0, 4.6)] + [(s_ * x, 1.7, 3.2, 6.6) for s_ in (-1, 1) for x in (8, 13, 18, 23)] + [(x, 2, 12, 15.5) for x in (-23, -18, -13, -8, 0, 8, 13, 18, 23)]
    with b.at(0, 175, H):
        b.archwall(56, 22, 1.2, CS, ops, .9, .09)
        for o in ops[1:]:
            with b.at(o[0], .7, o[2]): cwin(b, o[1], o[3] - o[2] + o[1] / 2)
        for zz in (10, 20.6): b.box(0, -.2, zz, 56.6, .7, .5, tuple(c * 1.1 for c in CS), 1)
        for x in (-28, -20.5, -15.5, -10.5, -5, 5, 10.5, 15.5, 20.5, 28): b.box(x, -.25, 0, .8, .6, 21, CS, .8, ja=.1)
        # portal
        for s_ in (-1, 1):
            b.lathe([(.75, 0), (.75, .5), (.5, .7), (.44, 6.1), (.62, 6.4), (.75, 6.9)], tuple(c * 1.2 for c in CS), s_ * 3.4, -1.3, 0, 16, flute=.05); b.box(s_ * 3.4, -.9, 6.9, 1.7, 1.8, .6, CS); b.lathe([(.35, 0), (.6, .5), (.25, 1), (.4, 1.4), (.001, 2)], CS, s_ * 3.4, -1.3, 7.5, 10)
            lantern(b, s_ * 5.2, -2.6, 0, 2.4, watts=170)
        b.archtrim(0, 5, 0, 4.6, -.2, .5, tuple(c * 1.25 for c in CS)); b.archtrim(0, 5.7, 0, 4.6, -.1, .22, GOLD); b.box(0, -.9, 7.5, 8.4, 1.6, .35, CS, .8)
        for s_ in (-1, 1):   # door leaves, open inward
            with b.at(s_ * 2.25, 1.3, 0, pi / 2 - s_ * .12): b.box(1.1, 0, 0, 2.2, .14, 6.1, DWOOD, .7); [b.box(1.1, k * .09, zz, 1.6, .05, 1.4, WOOD) for zz in (.5, 2.3, 4.1) for k in (-1, 1)]
        b.light(0, -1, 5.5, WARM, 3, 260)
        # mansard, dormers
        for s_ in (-1, 1): b.quad((-28.6 , -.4, 21), (28.6, -.4, 21), (26, 6, 31), (-26, 6, 31), SL, 1., ja=.25) if s_ > 0 else b.quad((-26, 6, 31), (26, 6, 31), (26, 40, 31), (-26, 40, 31), SL, 4)
        for x in (-18, -9, 9, 18):
            b.box(x, 1.6, 21, 2.6, 3.4, 3.6, CS, .8, ja=.08)
            with b.at(x, -.1, 21.6): cwin(b, 1.2, 2.5)
            with b.at(x, 1.4, 24.6, pi / 2, .75): roof(b, 4.6, 3.6, 3.6, 0, SL)
        for x in (-28, 28): b.quad((x, 0, 0), (x, 60, 0), (x, 60, 22), (x, 0, 22), CS, 2, ja=.08)
        for x in np.arange(-24, 25, 6): b.box(x, 9, 29, 1, 1, 6 + 1.5 * math.sin(x), (.42, .3, .28), 1, ja=.12)
    tower(b, -29, 176, H - 2, 4.6, 30, 15); tower(b, 29, 176, H - 2, 4.6, 30, 15)
    tower(b, -13, 187, H, 3.4, 42, 14); tower(b, 14, 190, H, 3.9, 47, 16)
    tower(b, 0, 204, H, 6.8, 56, 25, 24); tower(b, -7.6, 199, H, 2.1, 60, 12, 14); tower(b, 7.6, 201, H, 1.9, 50, 11, 14)
    tower(b, -23, 200, H, 3.2, 37, 13); tower(b, 25, 205, H, 3.6, 41, 14); tower(b, -36, 192, H - 6, 3.4, 26, 11); tower(b, 37, 196, H - 6, 3.4, 28, 11)
    for s_ in (-1, 1):   # little hanging turrets on the facade
        with b.at(s_ * 5.5, 174.2, H + 13): b.lathe([(.02, -3), (1.3, 0), (1.35, 8), (1.55, 8.3)], CS, seg=14, ja=.08); b.lathe([(1.9, 8.2), (.9, 11), (.03, 15.5)], SL, seg=14, ja=.2); b.lathe([(.12, 0), (.001, 1.3)], GOLD, 0, 0, 15.3, 6); b.at
        with b.at(s_ * 5.5, 172.85, H + 16.5): cwin(b, .8, 2.2)
    # far mountains
    for ring_, (d0, hh, col) in enumerate(((250, 70, (.25, .27, .36)), (360, 125, (.4, .43, .54)))):
        n = 90; v = []; f = []; c = []
        for i in range(n + 1):
            a = pi * (-.08 + 1.16 * i / n); hgt = hh * (.45 + .3 * abs(math.sin(i * .33 + ring_)) + .28 * abs(math.sin(i * .91)) + .1 * R.random())
            for t in (0, .45, .8, 1): v.append((math.cos(a) * (d0 + 60 * t * R.uniform(.8, 1.1)), 90 + math.sin(a) * (d0 + 60 * t), hgt * t ** 1.15 - 5))
        for i in range(n):
            for j in range(3): f.append((i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + j + 1, i * 4 + j + 1)); c.append(np.array(col) * R.uniform(.8, 1.15) if j < 2 else SNOW)
        b.add(v, f, np.array(c))
    return b

# ------------------------------------------------------------------ interiors
def candle(b, x, y, z, k=1., size=.55):
    b.lathe([(.03 * k, 0), (.028 * k, .2 * k), (.001, .2 * k)], (.85, .78, .62), x, y, z, 6, e=(.5, .3, .12)); b.lathe([(.001, .2 * k), (.022 * k, .25 * k), (.001, .34 * k)], (1, .8, .4), x, y, z, 5, e=(28, 15, 5)); b.light(x, y, z + .27 * k, WARM, size)

def chandelier(b, x, y, z, r, watts, tiers=2, top=None):
    b.tube([(x, y, z + .6), (x, y, top or z + 5)], .03, GOLD, 5); b.lathe([(.02, -.5), (.16, -.35), (.08, -.1), (.22, .15), (.1, .4), (.16, .6), (.03, .9)], GOLD, x, y, z, 10)
    for t in range(tiers):
        rr = r * (1 - .42 * t); zz = z + t * r * .55; n = 12 - 4 * t
        b.ring(x, y, zz - .05, rr, .035, GOLD, 32, 5)
        for i in range(n):
            a = i / n * 2 * pi; c, s_ = math.cos(a), math.sin(a)
            b.tube([(x + c * .1, y + s_ * .1, zz + .1), (x + c * rr * .5, y + s_ * rr * .5, zz - .28), (x + c * rr, y + s_ * rr, zz)], .022, GOLD, 4); b.lathe([(.02, -.04), (.09, .03)], GOLD, x + c * rr, y + s_ * rr, zz, 7); candle(b, x + c * rr, y + s_ * rr, zz + .02, 1.1, .42)
            for q in range(3): b.ball(x + c * rr * (1 - .24 * q), y + s_ * rr * (1 - .24 * q), zz - .2 - .1 * math.sin(q * 1.5), .045, (.9, .9, .95), 4, e=(1.1, .85, .5), sz=1.8)
    b.light(x, y, z + .3, WARM, 5. * r / 1.6, watts, .5)

def sconce(b, x, y, z, rot, watts=45):
    with b.at(x, y, z, rot):
        b.lathe([(.02, -.35), (.13, -.1), (.06, .2), (.02, .4)], GOLD, 0, -.05, 0, 8)
        for i in (-1, 0, 1): b.tube([(0, -.06, -.1), (i * .16, -.25, -.16), (i * .24, -.28, .02)], .018, GOLD, 4); candle(b, i * .24, -.28, .03, .8, .45)
        b.light(0, -.55, .2, WARM, 1.6, watts)

def panel(b, x, z, w, h, col=GOLD, t=.05, y=-.03):
    for p, q in (((x - w / 2, y, z), (x + w / 2, y, z)), ((x - w / 2, y, z + h), (x + w / 2, y, z + h)), ((x - w / 2, y, z), (x - w / 2, y, z + h)), ((x + w / 2, y, z), (x + w / 2, y, z + h))): b.beam(p, q, t, col)
    for sx in (-1, 1):
        for zz in (z, z + h): b.ball(x + sx * w / 2, y, zz, t * 1.5, col, 6)

def drape(b, x, z0, z1, w, col, y=-.12, pinch=.45, side=1, e=(0, 0, 0)):
    """velvet curtain with pleats, tied at pinch height"""
    n = 22; m = 12; v = []
    for j in range(m + 1):
        t = j / m; k = 1 - .62 * math.exp(-((t - pinch) / .17) ** 2) * 1. - (.18 if t < pinch else 0)
        for i in range(n + 1): u = i / n; v.append((x + side * (u * w * k), y - .09 * math.sin(u * 7 * pi) - .05, z0 + (z1 - z0) * t))
    b.add(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], col, e)
    b.tube([(x, y - .1, z0 + (z1 - z0) * pinch), (x + side * w * .2, y - .2, z0 + (z1 - z0) * pinch - .05), (x + side * w * .38, y - .1, z0 + (z1 - z0) * pinch)], .05, GOLD, 6)

SPINES = [(.32, .05, .05), (.08, .16, .28), (.1, .2, .12), (.4, .24, .09), (.22, .1, .06), (.46, .36, .2), (.16, .07, .17), (.05, .2, .22)]
def shelf(b, x, y, z, w, rows, rot, rh=.52):
    with b.at(x, y, z, rot):
        d = .5; h = rows * rh + .5
        b.quad((-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h), DWOOD, .8)
        for s_ in (-1, 1): b.box(s_ * w / 2, -d / 2, 0, .16, d + .08, h, WOOD, .6); b.lathe([(.07, 0), (.05, .1), (.05, h - .1), (.09, h)], GOLD, s_ * w / 2, -d - .06, 0, 6)
        b.box(0, -d / 2, h, w + .4, d + .24, .16, WOOD, .8); b.box(0, -d / 2, h + .16, w + .5, d + .34, .06, GOLD, 1); b.box(0, -d / 2, 0, w, d + .1, .3, WOOD, .8)
        for r_ in range(rows):
            zz = .3 + r_ * rh; b.box(0, -d / 2, zz, w, d, .045, WOOD, .8); u = -w / 2 + .1
            while u < w / 2 - .2:
                if R.random() < .035: u += R.uniform(.15, .4); continue
                bw, bh, bd = R.uniform(.055, .13), R.uniform(.3, .43), R.uniform(.28, .36); c = jit(R.choice(SPINES), .25); x0, x1, y0, z0, z1 = u, u + bw, -bd - .08, zz + .045, zz + .045 + bh
                b.add([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, -.05, z1), (x1, -.05, z1), (x0, -.05, z0), (x1, -.05, z0)], [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4, 6), (1, 7, 5, 2)], np.array([c, (.6, .52, .38), c, c]))
                if R.random() < .4: q = z0 + bh * .72; b.add([(x0, y0 - .004, q), (x1, y0 - .004, q), (x1, y0 - .004, q + .035), (x0, y0 - .004, q + .035)], [(0, 1, 2, 3)], GOLD)
                u += bw + .004

def rug(b, x, y, z, w, l, col, edge=GOLD):
    b.quad((x - w / 2, y - l / 2, z), (x + w / 2, y - l / 2, z), (x + w / 2, y + l / 2, z), (x - w / 2, y + l / 2, z), col, .5, ja=.05)
    for s_ in (-1, 1): b.quad((x + s_ * w * .42 - .07, y - l / 2, z + .008), (x + s_ * w * .42 + .07, y - l / 2, z + .008), (x + s_ * w * .42 + .07, y + l / 2, z + .008), (x + s_ * w * .42 - .07, y + l / 2, z + .008), edge, .5)
    for i in range(int(l / 1.6)):
        yy = y - l / 2 + .8 + i * 1.6; b.add([(x, yy - .5, z + .008), (x + .34, yy, z + .008), (x, yy + .5, z + .008), (x - .34, yy, z + .008)], [(0, 1, 2, 3)], edge)

def planks(b, x0, x1, y0, y1, z, col):
    x = x0; w = .3
    while x < x1:
        y = y0 - R.uniform(0, 2)
        while y < y1: l = R.uniform(1.4, 2.4); a, c = max(y, y0), min(y1, y + l); (b.quad((x, a, z), (x + w - .012, a, z), (x + w - .012, c, z), (x, c, z), jit(col, .28), .8) if c > a else None); y += l
        x += w
    b.quad((x0, y0, z - .02), (x1, y0, z - .02), (x1, y1, z - .02), (x0, y1, z - .02), (.02, .012, .008), 2)

def armchair(b, x, y, z, rot, col):
    with b.at(x, y, z, rot):
        b.box(0, 0, .3, .9, .85, .22, col, .25); b.box(0, .4, .4, .95, .16, 1.05, col, .25); b.lathe([(.48, 0), (.42, .14), (.001, .2)], col, 0, .4, 1.4, 10)
        for s_ in (-1, 1):
            b.box(s_ * .46, 0, .4, .14, .8, .34, col, .25); b.tube([(s_ * .46, -.42, .74), (s_ * .46, .35, .78)], .08, GOLD, 6)
            for yy in (-.36, .38): b.lathe([(.03, 0), (.06, .3)], GOLD, s_ * .4, yy, 0, 6)

def globe(b, x, y, z):
    b.lathe([(.5, 0), (.4, .08), (.08, .2), (.06, .55)], WOOD, x, y, z, 10); b.ball(x, y, z + 1.15, .5, (.16, .3, .34), 18)
    for _ in range(12): a, e = R.uniform(0, 6.3), R.uniform(-.9, .9); b.ball(x + math.cos(a) * math.cos(e) * .4, y + math.sin(a) * math.cos(e) * .4, z + 1.15 + math.sin(e) * .4, .13, (.5, .4, .2), 6)
    b.ring(x, y, z + 1.15, .6, .03, GOLD, 24, 5)

def library():
    b = B('library'); W, h, y0, y1 = 24, 12.5, 176.2, 216; L = y1 - y0; cy = (y0 + y1) / 2
    planks(b, -W / 2, W / 2, y0, y1, H, (.26, .13, .06)); rug(b, 0, cy, H + .02, 3.4, L - 2, (.32, .025, .04))
    with b.at(0, y0, H): b.archwall(W, h, .1, (.2, .13, .09), [(0, 4.6, 0, 4.6)], .8)
    DW = (.17, .095, .05)
    with b.at(0, y1, H):
        b.archwall(W, h, 1.6, DW, [(0, 4, 0, 4)] + [(s_ * 7.2, 3, 4.6, 8.4) for s_ in (-1, 1)], .7)
        b.archtrim(0, 4.3, 0, 4, -.08, .3, GOLD); b.box(0, -.15, 6.5, 7, .5, .35, GOLD, .8)
        for s_ in (-1, 1):
            b.lathe([(.5, 0), (.5, .4), (.34, .55), (.3, 5.8), (.42, 6), (.5, 6.5)], (.5, .36, .22), s_ * 2.9, -.5, 0, 14, flute=.05); sconce(b, s_ * 4.2, -.05, 2.6, 0); b.archtrim(s_ * 7.2, 3.2, 4.6, 8.4, -.05, .2, GOLD); drape(b, s_ * 5.5, 3.8, 10, 1.2, (.3, .025, .05), side=s_); drape(b, s_ * 8.9, 3.8, 10, 1.2, (.3, .025, .05), side=-s_)
            for i in (-.5, .5): b.beam((s_ * 7.2 + i, .4, 4.6), (s_ * 7.2 + i, .4, 9.8), .07, DWOOD)
            for zz in (5.8, 7, 8.2): b.beam((s_ * 7.2 - 1.5, .4, zz), (s_ * 7.2 + 1.5, .4, zz), .07, DWOOD)
            shelf(b, s_ * 7.6, 0, 0, 5.2, 6, 0)
        with b.at(0, -.06, 7.2):    # clock above the arch
            with b.at(0, 0, 1.6, rx=pi / 2): b.lathe([(.001, .02), (1.05, .02), (1.05, .1), (1.25, .12), (1.3, 0)], GOLD, seg=28); b.lathe([(.001, .03), (1., .03)], (.85, .78, .6), seg=28, e=(.35, .24, .1))
            b.beam((0, -.16, 1.6), (0, -.16, 2.4), .06, DWOOD); b.beam((0, -.16, 1.6), (.5, -.16, 1.35), .07, DWOOD)
    for s_ in (-1, 1):
        x = s_ * W / 2
        b.quad((x, y0, H), (x, y1, H), (x, y1, H + h), (x, y0, H + h), DW, .9)
        n = 7
        for i in range(n):
            yy = y0 + L * (i + .5) / n
            for lv, rows in ((0, 7), (5.2, 9)): shelf(b, x, yy, H + lv, L / n - .5, rows, -s_ * pi / 2)
        for i in range(n + 1):
            yy = y0 + L * i / n; b.lathe([(.32, 0), (.32, .4), (.2, .5), (.17, 4.4), (.3, 4.7), (.3, 4.9)], (.3, .17, .09), x - s_ * 2.1, yy, H, 12)
        b.box(x - s_ * 1.15, cy, H + 4.9, 2.3, L, .25, WOOD, .7); b.box(x - s_ * 2.3, cy, H + 4.86, .1, L, .34, GOLD, 1)
        for i in range(int(L / .34)): b.lathe([(.035, 0), (.055, .3), (.025, .5), (.04, .85)], GOLD, x - s_ * 2.2, y0 + .17 + i * .34, H + 5.15, 5)
        b.box(x - s_ * 2.2, cy, H + 6, .14, L, .09, WOOD, 1)
        for i in range(1, n): sconce(b, x - s_ * 2.32, y0 + L * i / n, H + 3.3, s_ * pi / 2 * -1, 40)
        # rolling ladder
        ly = 190 if s_ < 0 else 203
        for o in (-.3, .3): b.beam((x - s_ * 1.9, ly + o, H), (x - s_ * .75, ly + o, H + 4.7), .07, (.4, .22, .1))
        for i in range(11): t = (i + .6) / 11.5; b.beam((x - s_ * (1.9 - 1.15 * t), ly - .3, H + 4.7 * t), (x - s_ * (1.9 - 1.15 * t), ly + .3, H + 4.7 * t), .05, (.4, .22, .1))
    # coffered ceiling with a painted sky
    b.quad((-W / 2, y0, H + h), (W / 2, y0, H + h), (W / 2, y1, H + h), (-W / 2, y1, H + h), (.16, .24, .36), .8, ja=.12)
    for i in range(9): b.box(0, y0 + L * i / 8, H + h - .4, W, .32, .4, DW, .8); b.box(0, y0 + L * i / 8, H + h - .44, W, .1, .05, GOLD, 1)
    for i in range(7): b.box(-W / 2 + W * i / 6, cy, H + h - .4, .32, L, .4, DW, .8)
    for y in (184, 196, 208): chandelier(b, 0, y, H + 7, 1.7, 620, 2, H + h)
    # furniture
    for x, y, r_ in ((-5.4, 186, 2.), (5.4, 187, -2.2), (-5.2, 209, 1.2), (5.6, 198.5, -1.5)): armchair(b, x, y, H, r_, (.34, .04, .05) if x < 0 else (.07, .16, .26))
    globe(b, 5.3, 192, H); globe(b, -6, 198, H)
    for x, y in ((4.4, 203.5), (-4.6, 192.6)):
        b.lathe([(.55, 0), (.45, .08), (.1, .2), (.09, .7), (.75, .76), (.75, .84), (.001, .84)], WOOD, x, y, H, 14)
        for i in range(5): 
            with b.at(x + .15, y, H + .84 + i * .09, R.uniform(-.5, .5)): b.box(0, 0, 0, .5, .36, .08, jit(R.choice(SPINES), .2))
        candle(b, x - .35, y, H + .84, 1.6, .9); b.light(x - .35, y, H + 1.5, WARM, 1, 40)
    for _ in range(14):
        x, y = R.choice((-1, 1)) * R.uniform(3, 8.6), R.uniform(180, 213)
        for i in range(R.randint(2, 8)):
            with b.at(x, y, H + i * .1, R.uniform(-.4, .4)): b.box(0, 0, 0, .52, .38, .09, jit(R.choice(SPINES), .25)); b.box(.02, 0, .015, .5, .39, .055, (.6, .52, .38))
    # lectern for the storybook
    with b.at(2.5, 199.5, H): b.lathe([(.5, 0), (.42, .1), (.1, .25), (.08, .95), (.2, 1.1)], GOLD, seg=10)
    return b

def westwing():
    b = B('westwing'); W, h, y0, y1 = 18, 10.5, 217.6, 247; L = y1 - y0; cy = (y0 + y1) / 2; WL = (.13, .1, .17)
    planks(b, -W / 2, W / 2, y0, y1, H, (.15, .09, .075)); rug(b, 0, cy, H + .02, 3, L - 3, (.13, .03, .09), (.4, .26, .1))
    with b.at(0, y0, H): b.archwall(W, h, .1, WL, [(0, 4, 0, 4)], .7)
    ops = [(x, 2.4, .8, 6.6) for x in (-10, -5, 0, 5, 10)]
    for s_ in (-1, 1):
        with b.at(s_ * W / 2, cy, H, -s_ * pi / 2):
            b.archwall(L, h, .7, WL, ops, .7, .08)
            for x, w_, si, sp in ops:
                b.archtrim(x, w_ + .15, si, sp, -.04, .16, (.42, .28, .12))
                for i in (-.4, .4): b.beam((x + i, .3, si), (x + i, .3, sp + 1.1), .06, (.05, .045, .06))
                for zz in np.arange(si + 1.1, sp + .5, 1.15): b.beam((x - 1.2, .3, zz), (x + 1.2, .3, zz), .05, (.05, .045, .06))
                for q in (-1, 1): drape(b, x + q * 1.65, R.uniform(.1, 1.2), 8.6, 1.25, jit((.2, .02, .06), .15), side=-q, pinch=R.uniform(.35, .5))
                b.beam((x - 1.8, -.2, 8.65), (x + 1.8, -.2, 8.65), .09, GOLD)
            for x in (-12.6, -7.5, -2.5, 2.5, 7.5, 12.6): panel(b, x, .4, 1.1, 7.6, (.4, .27, .11))
    with b.at(0, y1, H):
        b.archwall(W, h, 2.8, WL, [(0, 4.4, 0, 4.4)], .7); b.archtrim(0, 4.7, 0, 4.4, -.06, .28, GOLD)
        for s_ in (-1, 1): panel(b, s_ * 5.6, .8, 4, 6.4, (.4, .27, .11), .09); b.quad((s_ * 5.6 - 1.7, -.04, 1.1), (s_ * 5.6 + 1.7, -.04, 1.1), (s_ * 5.6 + 1.7, -.04, 6.9), (s_ * 5.6 - 1.7, -.04, 6.9), (.2, .23, .3), .6, ja=.2); sconce(b, s_ * 3.1, -.05, 2.6, 0, 30)
    b.quad((-W / 2, y0, H + h), (W / 2, y0, H + h), (W / 2, y1, H + h), (-W / 2, y1, H + h), (.07, .06, .12), .8, ja=.15)
    for i in range(7): b.box(0, y0 + L * i / 6, H + h - .45, W, .4, .45, (.09, .065, .07), .8)
    # the rose table
    with b.at(2.7, 236, H):
        b.lathe([(1.9, 0), (1.9, .14), (1.6, .16), (1.6, .3), (.001, .3)], (.3, .27, .32), seg=28, ja=.08); b.lathe([(.55, .3), (.42, .42), (.14, .6), (.2, .8), (.12, 1), (.85, 1.18), (.92, 1.24), (.9, 1.3), (.001, 1.3)], GOLD, seg=20)
        b.light(0, 0, 1.95, (1, .22, .3), 0, 150, .25)
        for i in range(8): a = i * pi / 4 + .3; candle(b, math.cos(a) * 1.75, math.sin(a) * 1.75, .16, R.uniform(.9, 2.), .7)
    for x, y in ((-3, 231), (-3.4, 241), (5.9, 226)): b.lathe([(.35, 0), (.3, .06), (.05, .2), (.04, 1.6), (.16, 1.66)], GOLD, x, y, H, 8); [candle(b, x + math.cos(a) * .12, y + math.sin(a) * .12, H + 1.64, 1.1) for a in (0, 2, 4)]; b.light(x, y, H + 2.2, WARM, 1.4, 55)
    armchair(b, -5.4, 235, H, 1.9, (.16, .05, .13))
    for _ in range(30):    # splinters and fallen petals
        x, y = R.uniform(-7, 7), R.uniform(220, 245)
        if abs(x) < 1.8: continue
        with b.at(x, y, H + .03, R.uniform(0, 6), ry=R.uniform(-.2, .2)): b.box(0, 0, 0, R.uniform(.2, .9), .08, .05, jit((.2, .12, .08), .2))
    return b

def ballroom():
    b = B('ballroom'); W, h, y0, y1 = 32, 10, 249.8, 294; L = y1 - y0; cy = (y0 + y1) / 2; IV = (.72, .6, .42); BLU = (.12, .2, .34)
    ops = [(x, 3.2, .5, 6.6) for x in (-17.6, -10.6, -3.5, 3.5, 10.6, 17.6)]
    for s_ in (-1, 1):
        with b.at(s_ * W / 2, cy, H, -s_ * pi / 2):
            b.archwall(L, h, .9, IV, ops, .8)
            for x, w_, si, sp in ops:
                b.archtrim(x, w_ + .2, si, sp, -.05, .24, GOLD); b.beam((x, .4, si), (x, .4, sp + 1.6), .09, GOLD)
                for zz in np.arange(si + 1.3, sp + .5, 1.4): b.beam((x - 1.6, .4, zz), (x + 1.6, .4, zz), .06, GOLD)
                for q in (-1, 1): drape(b, x + q * 2.1, .1, 8.9, 1.5, BLU, side=-q, pinch=.38)
            for x in (-14.1, -7.05, 0, 7.05, 14.1): sconce(b, x, -.7, 3.4, 0, 60)
        for i in range(8):
            yy = y0 + .6 + (L - 1.2) * i / 7
            b.box(s_ * (W / 2 - 1.1), yy, H, 1.5, 1.5, .9, IV, .4); b.lathe([(.68, .9), (.72, 1.05), (.55, 1.2)] + [(.52 - .06 * t, 1.2 + 6.8 * t) for t in np.linspace(0, 1, 9)] + [(.6, 8.1), (.55, 8.3)], IV, s_ * (W / 2 - 1.1), yy, H, 20, flute=.07)
            b.lathe([(.5, 8.2), (.68, 8.5), (.85, 9.1), (.95, 9.3), (.001, 9.3)], GOLD, s_ * (W / 2 - 1.1), yy, H, 16, flute=.12); b.ring(s_ * (W / 2 - 1.1), yy, H + 1.2, .6, .05, GOLD, 20)
        b.box(s_ * (W / 2 - .9), cy, H + 9.3, 2., L, .7, IV, .8); b.box(s_ * (W / 2 - 1.85), cy, H + 9.55, .14, L, .22, GOLD, .8)
    for yy, flip in ((y0, 0), (y1, 0)):
        with b.at(0, yy, H):
            dw = 4.4 if yy == y0 else 6; ds = 4.4 if yy == y0 else 5
            t = .2 if yy == y0 else 1.2
            b.archwall(W, 17, t, IV, [(0, dw, 0, ds)] + ([(s_ * 9, 3.4, .5, 6.4) for s_ in (-1, 1)] if yy == y1 else []), .8)
            b.archtrim(0, dw + .4, 0, ds, -.08, .36, GOLD)
            for s_ in (-1, 1):
                sconce(b, s_ * 4.8, -.1, 3.2, 0, 70); drape(b, s_ * (dw / 2 + 1.), .1, 9.6, 2., BLU, side=-s_, pinch=.34); panel(b, s_ * 6, 1, 1.6, 7)
                if yy == y1: b.archtrim(s_ * 9, 3.6, .5, 6.4, -.05, .24, GOLD)
            for i in range(24): a = i / 24 * 2 * pi; b.beam((math.cos(a) * 1.1, -.1, 12 + math.sin(a) * 1.1), (math.cos(a) * (1.9 + .5 * (i % 2)), -.1, 12 + math.sin(a) * (1.9 + .5 * (i % 2))), .09, GOLD)
            b.rose(0, -.2, 11.5, .001) if False else None
    # vault: fresco sky between gold ribs
    n = 26; m = 40; v = []; f = []; c = []
    for j in range(m + 1):
        for i in range(n + 1): a = pi * i / n; v.append((-math.cos(a) * (W / 2 - 1.8), y0 + L * j / m, H + 10 + math.sin(a) * 6.4))
    for j in range(m):
        for i in range(n):
            f.append((j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1)); t = math.sin(pi * (i + .5) / n); q = .5 + .5 * noise(i * .9, j * .8); sky = np.array((.2, .34, .5)) * t + np.array((.62, .42, .3)) * (1 - t); c.append(sky * (1 - .45 * q * q) + np.array((.8, .7, .6)) * .45 * q * q)
    b.add(v, f, np.array(c))
    for j in range(9):
        yy = y0 + L * j / 8; b.tube([(-math.cos(a) * (W / 2 - 1.95), yy, H + 10 + math.sin(a) * 6.25) for a in np.linspace(0, pi, 25)], .17, GOLD, 6)
    for a in (.7, 1.2, pi - .7, pi - 1.2): b.tube([(-math.cos(a) * (W / 2 - 1.9), y, H + 10 + math.sin(a) * 6.3) for y in np.linspace(y0, y1, 30)], .08, GOLD, 5)
    chandelier(b, 0, 272, H + 7.6, 3.1, 1900, 3, H + 16.3)
    for x, y in ((-7.5, 260), (7.5, 260), (-7.5, 284), (7.5, 284)): chandelier(b, x, y, H + 7.4, 1.7, 650, 2, H + 15)
    for s_ in (-1, 1):
        for y in (253, 266, 278, 291):
            x = s_ * 11.8; b.lathe([(.42, 0), (.36, .1), (.1, .3), (.13, .8), (.06, 1.2), (.07, 1.9), (.2, 2)], GOLD, x, y, H, 10)
            for i in range(6): a = i * pi / 3; b.tube([(x, y, H + 1.9), (x + math.cos(a) * .3, y + math.sin(a) * .3, H + 1.8), (x + math.cos(a) * .45, y + math.sin(a) * .45, H + 2.05)], .02, GOLD, 4); candle(b, x + math.cos(a) * .45, y + math.sin(a) * .45, H + 2.05, .9)
            b.light(x, y, H + 2.6, WARM, 2, 60)
            for i in range(3): rosebush(b, x + R.uniform(-.8, .8), y + 1.4 + i * .5, .7, (.75, .42, .08), 12, H)
    fl = B('ballfloor')
    A_, B_, C_ = (.62, .48, .3), (.34, .19, .09), (.1, .14, .22)
    g = 1.
    for i in range(int(W / g)):
        for j in range(int(L / g) + 1):
            x, y = -W / 2 + i * g, y0 + j * g
            fl.quad((x, y, H), (x + g, y, H), (x + g, y + g, H), (x, y + g, H), jit(A_ if (i + j) % 2 else B_, .07), .5)
    n = 64
    for k, (r0, r1) in enumerate(((0, 1), (1, 2.2), (2.2, 5), (5, 5.4), (5.4, 7.6), (7.6, 8), (8, 8.3))):
        for i in range(n):
            a, c_ = i / n * 2 * pi, (i + 1) / n * 2 * pi; col = (GOLD, C_, None, GOLD, None, C_, GOLD)[k]
            if k == 2: col = A_ if (i // 2) % 4 in (0,) else (C_ if (i // 2) % 2 else (.5, .3, .1))
            if k == 4: col = B_ if (i // 4) % 2 else A_
            for q in range(max(1, int((r1 - r0) / .6))):
                m_ = max(1, int((r1 - r0) / .6)); a0, a1 = r0 + (r1 - r0) * q / m_, r0 + (r1 - r0) * (q + 1) / m_
                fl.quad((math.cos(a) * a0, 272 + math.sin(a) * a0, H + .012), (math.cos(a) * a1, 272 + math.sin(a) * a1, H + .012), (math.cos(c_) * a1, 272 + math.sin(c_) * a1, H + .012), (math.cos(c_) * a0, 272 + math.sin(c_) * a0, H + .012), jit(col, .05))
    return b, fl

def terrace():
    b = B('terrace'); y0, y1 = 295.2, 316; S = (.42, .42, .5)
    for i in range(-13, 14):
        for j in range(17):
            y = y0 + .6 + j * 1.2; x = i * 1.2
            if math.hypot(x, max(0, y - 304)) < 13.5: b.box(x, y, H - .2, 1.16, 1.16, .2 + R.uniform(0, .015), jit(S, .12), .6)
    n = 46
    P = [(-13.6, 296), (-13.6, 300)] + [(-math.cos(a) * 13.6, 304 + math.sin(a) * 13.6) for a in np.linspace(0, pi, n)] + [(13.6, 300), (13.6, 296)]
    for a, c in zip(P, P[1:]): b.beam((*a, H + 1.), (*c, H + 1.), .42, S, t2=.16); b.beam((*a, H + .08), (*c, H + .08), .46, S, t2=.2)
    for i, a in enumerate(np.linspace(0, pi, 92)): b.lathe([(.11, .15), (.07, .25), (.15, .5), (.07, .82), (.11, .92)], S, -math.cos(a) * 13.6, 304 + math.sin(a) * 13.6, H, 7)
    for a in np.linspace(0, pi, 8):
        x, y = -math.cos(a) * 13.6, 304 + math.sin(a) * 13.6; b.box(x, y, H, .8, .8, 1.35, S, .4); lantern(b, x, y, H + 1.3, 1.1, watts=80)
    for a in np.linspace(.1, pi - .1, 26): rosebush(b, -math.cos(a) * 12.5, 304 + math.sin(a) * 12.5, R.uniform(.7, 1.25), RED if R.random() < .75 else IVORY, 13, H)
    for s_ in (-1, 1):
        for y in (298.5, 303): b.lathe([(.5, 0), (.35, .2), (.3, .5), (.75, 1.1), (.8, 1.2)], S, s_ * 5.5, y, H, 14); rosebush(b, s_ * 5.5, y, 1.2, RED, 16, H + 1)
    with b.at(0, 295.25, H): 
        for s_ in (-1, 1): b.box(s_ * 11.6, .1, 0, 17, .2, 17, (.45, .43, .5), 1, ja=.08)
        b.box(0, .1, 8.2, 7, .2, 9, (.45, .43, .5), 1, ja=.08)
    # valley below: village lights and dark hills
    n = 80
    for d0, hh, col in ((90, 26, (.05, .07, .13)), (170, 60, (.09, .12, .21))):
        v = []; f = []
        for i in range(n + 1):
            a = pi * i / n; hg = hh * (.4 + .35 * abs(math.sin(i * .37 + d0)) + .3 * abs(math.sin(i * .83)))
            for t in (0, .5, 1): v.append((math.cos(a) * (d0 + 50 * t), 300 + math.sin(a) * (d0 + 50 * t), H - 40 + hg * t))
        b.add(v, [(i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1) for i in range(n) for j in range(2)], col)
    for _ in range(70): x, y = R.gauss(0, 22), R.uniform(350, 392); b.box(x, y, H - 34 + R.uniform(0, 3), .5, .5, .6, WARM, e=(9, 4.4, 1.3)); b.light(x, y, H - 33, WARM, 1.6)
    return b

# ------------------------------------------------------------------ to Blender, bake, export
def to_mesh(b, snow):
    V = np.concatenate(b.V); C = np.concatenate(b.C); E = np.concatenate(b.E)
    ln = np.array([len(f) for f in b.F]); idx = np.concatenate([np.array(f) for f in b.F]); st = np.concatenate([[0], np.cumsum(ln)[:-1]])
    if snow:
        p0, p1, p2 = V[idx[st]], V[idx[st + 1]], V[idx[st + 2]]; nn = np.cross(p1 - p0, p2 - p0); L = np.linalg.norm(nn, axis=1) + 1e-9; up = nn[:, 2] / L
        k = np.clip((p0[:, 1] - 74 + 5 * np.sin(p0[:, 0] * .9 + p0[:, 1] * .4)) / 22, 0, 1) * np.clip((np.abs(up) - .3) / .4, 0, 1) * .88
        k *= 1 - .45 * (np.abs(p0[:, 0] - np.array([px(y) for y in p0[:, 1]])) < 1.7) * (p0[:, 1] < 176); k *= E.sum(1) == 0
        C = C * (1 - k[:, None]) + np.array(SNOW) * k[:, None]
    me = bpy.data.meshes.new(b.name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel())
    me.loops.add(len(idx)); me.loops.foreach_set('vertex_index', idx.astype('i')); me.polygons.add(len(ln)); me.polygons.foreach_set('loop_start', st.astype('i')); me.polygons.foreach_set('loop_total', ln.astype('i'))
    me.update(calc_edges=True)
    for nme, A in (('base', C), ('emit', E)):
        at = me.color_attributes.new(nme, 'FLOAT_COLOR', 'CORNER'); A4 = np.ones((len(idx), 4), 'f'); A4[:, :3] = np.repeat(A, ln, 0); at.data.foreach_set('color', A4.ravel())
    o = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = o; me.color_attributes.render_color_index = me.color_attributes.find('Col')
    ob = bpy.data.objects.new(b.name, me); bpy.context.collection.objects.link(ob); ob.data.materials.append(MAT); print(b.name, 'faces', len(ln), 'loops', len(idx), flush=True); return ob

def setup(sun, sunv, world, wk):
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)
    S = bpy.data.lights.new('sun', 'SUN'); S.color = sun[0]; S.energy = sun[1]; S.angle = sun[2]; o = bpy.data.objects.new('sun', S); from mathutils import Vector
    o.rotation_euler = Vector(sunv).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    bg = bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (*world, 1); bg.inputs[1].default_value = wk

def plights(chunks):
    for l in LIGHTS:
        if l['w'] and l['chunk'] in chunks: d = bpy.data.lights.new('p', 'POINT'); d.energy = l['w'] * dict(library=2.3, westwing=2.4, ballroom=1.15).get(l['chunk'], 1); d.color = l['c']; d.shadow_soft_size = l['r']; o = bpy.data.objects.new('p', d); o.location = l['p']; bpy.context.collection.objects.link(o)

def bake(obs):
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o not in obs
    for o in obs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS', use_clear=True); print('baked', o.name, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = SAMPLES; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 6
w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.use_nodes = True
MAT = bpy.data.materials.new('baked'); MAT.use_nodes = True; nt = MAT.node_tree; nt.nodes.clear(); N = nt.nodes.new
out, add, dif, emi, a1, a2 = N('ShaderNodeOutputMaterial'), N('ShaderNodeAddShader'), N('ShaderNodeBsdfDiffuse'), N('ShaderNodeEmission'), N('ShaderNodeAttribute'), N('ShaderNodeAttribute')
a1.attribute_name = 'base'; a2.attribute_name = 'emit'; lk = nt.links.new; lk(a1.outputs[0], dif.inputs[0]); lk(a2.outputs[0], emi.inputs[0]); lk(dif.outputs[0], add.inputs[0]); lk(emi.outputs[0], add.inputs[1]); lk(add.outputs[0], out.inputs[0])

if HALF == 'ext':
    obs = [to_mesh(f(), True) for f in (village, forest, castle)]
    setup(((1, .74, .46), 4.6, .03), (-.62, -.5, .72), (.5, .58, .9), .85)
else:
    br, bf = ballroom(); obs = [to_mesh(f, False) for f in (library(), westwing(), br, bf, terrace())]
    setup(((.42, .56, 1), 2.2, .02), (-.75, .25, .62), (.16, .24, .5), .35)
plights({o.name for o in obs}); bake(obs)

for o in obs:     # sqrt-encode HDR (0..4) so 8 bit colour survives compression; shader undoes it
    me = o.data; at = me.color_attributes['Col']; A = np.empty(len(me.loops) * 4, 'f'); at.data.foreach_get('color', A); A = A.reshape(-1, 4)
    n = len(me.loops); vi = np.empty(n, 'i'); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    pn = np.empty(len(me.polygons) * 3, 'f'); me.polygons.foreach_get('normal', pn); lt = np.empty(len(me.polygons), 'i'); me.polygons.foreach_get('loop_total', lt); pn = np.repeat(pn.reshape(-1, 3), lt, 0)
    def lay(q): a = np.empty(n * 4, 'f'); me.color_attributes[q].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3]
    base = np.maximum(lay('base'), .004); glow = lay('emit'); irr = (A[:, :3] - glow) / base
    key = np.concatenate([np.round(co[vi] * 100), np.round(pn * 3), (glow.sum(1) > 0)[:, None]], 1).astype('i4'); _, g = np.unique(np.ascontiguousarray(key).view([('', 'i4')] * 7).ravel(), return_inverse=True); g = g.ravel(); cnt = np.bincount(g)
    irr = np.stack([np.bincount(g, irr[:, c])[g] / cnt[g] for c in range(3)], 1); A[:, :3] = np.maximum(irr * base + glow, 0); A[:, :3] = np.sqrt(np.clip(A[:, :3], 0, 4) / 4); A[:, 3] = 1; at.data.foreach_set('color', A.ravel())
    for n_ in ('base', 'emit'): me.color_attributes.remove(me.color_attributes[n_])
    o.hide_render = False
for o in list(bpy.data.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{HALF}.glb', export_normals=False, export_vertex_color='ACTIVE', export_materials='NONE', export_active_vertex_color_when_no_material=True, export_yup=True)
json.dump(dict(path=[[round(px(y), 3), round(pz(y), 3)] for y in range(-16, 330)], y0=-16, lights=[[*l['p'], *l['c'], l['s'], l['chunk']] for l in LIGHTS if l['s']]), open(f'{HERE}/../public/world/{HALF}.json', 'w'), separators=(',', ':'))
print('DONE')
