"""Tiny mesh kit: every shape is appended to one big vertex-coloured mesh per chunk, then baked."""
import math, random
import numpy as np
from contextlib import contextmanager

R = random.Random(7)
NR = np.random.default_rng(7)
LIGHTS = []   # {p, c, s(sprite size), w(watts), chunk}

def jit(c, a=.08):
    k = 1 + R.uniform(-a, a)
    return tuple(min(1, max(0, v * k + R.uniform(-a, a) * .15)) for v in c)

class B:
    def __init__(s, name):
        s.name = name; s.V = []; s.F = []; s.C = []; s.E = []; s.n = 0; s.M = np.eye(4)

    @contextmanager
    def at(s, x=0, y=0, z=0, rz=0, k=1, rx=0, ry=0):
        old = s.M
        cz, sz, cx, sx, cy, sy = math.cos(rz), math.sin(rz), math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry)
        Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        T = np.eye(4); T[:3, :3] = Rz @ Ry @ Rx * k; T[:3, 3] = (x, y, z)
        s.M = old @ T
        try: yield s
        finally: s.M = old

    def world(s, p): return (s.M[:3, :3] @ np.array(p, float) + s.M[:3, 3])

    def add(s, v, f, c, e=(0, 0, 0)):
        v = np.asarray(v, float) @ s.M[:3, :3].T + s.M[:3, 3]
        s.V.append(v)
        s.F.extend([tuple(i + s.n for i in q) for q in f])
        c = np.asarray(c, float)
        s.C.append(np.tile(c, (len(f), 1)) if c.ndim == 1 else c)
        e = np.asarray(e, float)
        s.E.append(np.tile(e, (len(f), 1)) if e.ndim == 1 else e)
        s.n += len(v)

    # ---- primitives
    def quad(s, a, b, c, d, col, sub=0, e=(0, 0, 0), ja=0):
        a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
        nu = nv = 1
        if sub:
            nu = max(1, math.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / sub))
            nv = max(1, math.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / sub))
        U, W = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        U = U.ravel()[:, None]; W = W.ravel()[:, None]
        v = a * (1 - U) * (1 - W) + b * U * (1 - W) + c * U * W + d * (1 - U) * W
        f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        cc = np.array([jit(col, ja) for _ in f]) if ja else col
        s.add(v, f, cc, e)

    def box(s, x, y, z, w, d, h, col, sub=0, e=(0, 0, 0), ja=0):
        """x,y centre, z bottom"""
        x0, x1, y0, y1, z1 = x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h
        P = lambda i, j, k: ((x0, x1)[i], (y0, y1)[j], (z, z1)[k])
        if not sub:
            v = [P(i, j, k) for k in (0, 1) for j in (0, 1) for i in (0, 1)]
            s.add(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6)], col, e); return
        for q in (((0,0,0),(1,0,0),(1,0,1),(0,0,1)), ((1,0,0),(1,1,0),(1,1,1),(1,0,1)), ((1,1,0),(0,1,0),(0,1,1),(1,1,1)),
                  ((0,1,0),(0,0,0),(0,0,1),(0,1,1)), ((0,0,1),(1,0,1),(1,1,1),(0,1,1))):
            s.quad(*[P(*p) for p in q], col, sub, e, ja)

    def beam(s, a, b, t, col, e=(0, 0, 0), t2=None):
        """square bar from a to b"""
        a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d)
        u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(u, d)
        u = u * t / 2; w = w * (t2 or t) / 2
        v = [a - u - w, a + u - w, a + u + w, a - u + w, b - u - w, b + u - w, b + u + w, b - u + w]
        s.add(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], col, e)

    def lathe(s, prof, col, x=0, y=0, z=0, seg=16, e=(0, 0, 0), flute=0, ja=0, arc=2 * math.pi):
        """prof: [(r, z[, col])...]"""
        full = arc > 6.28
        n = seg if full else seg + 1
        v = []
        for p in prof:
            for i in range(n):
                a = i / seg * arc; r = p[0] * (1 - flute * (i % 2))
                v.append((x + math.cos(a) * r, y + math.sin(a) * r, z + p[1]))
        f = []; c = []
        for j in range(len(prof) - 1):
            pc = prof[j][2] if len(prof[j]) > 2 else col
            for i in range(seg):
                k = (i + 1) % n
                f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i)); c.append(jit(pc, ja) if ja else pc)
        s.add(v, f, np.array(c), e)

    def tube(s, pts, rad, col, seg=6, e=(0, 0, 0), closed=False):
        pts = [np.array(p, float) for p in pts]; n = len(pts)
        rad = rad if hasattr(rad, '__len__') else [rad] * n
        v = []
        for i, p in enumerate(pts):
            d = (pts[(i + 1) % n] - pts[i - 1]) if closed else pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
            d = d / (np.linalg.norm(d) + 1e-9)
            u = np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u)
            for k in range(seg):
                a = k / seg * 2 * math.pi; v.append(p + (u * math.cos(a) + w * math.sin(a)) * rad[i])
        m = n if closed else n - 1
        s.add(v, [(i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k) for i in range(m) for k in range(seg)], col, e)

    def ring(s, x, y, z, r, t, col, n=28, seg=6, e=(0, 0, 0)):
        s.tube([(x + math.cos(a) * r, y + math.sin(a) * r, z) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)], t, col, seg, e, True)

    def ball(s, x, y, z, r, col, seg=8, e=(0, 0, 0), sz=1, bump=0):
        m = max(3, seg // 2)
        prof = [(max(.001, math.sin(i / m * math.pi)) * r * (1 + R.uniform(-bump, bump)), -math.cos(i / m * math.pi) * r * sz) for i in range(m + 1)]
        s.lathe(prof, col, x, y, z, seg, e)

    def leaves(s, x, y, z, rx, ry, rz, n, size, cols, core=None, droop=0):
        """a shell of little leaf quads around a dark core"""
        if core: 
            s.ball(0, 0, 0, 0, core) if False else None
            with s.at(x, y, z): s.lathe([(max(.001, math.sin(i / 5 * math.pi)) * rx * .72, -math.cos(i / 5 * math.pi) * rz * .72) for i in range(6)], core, seg=8)
        d = NR.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        rad = NR.uniform(.72, 1.08, (n, 1)) * (1 + .16 * np.sin(d[:, :1] * 7 + d[:, 1:2] * 5) * np.cos(d[:, 2:] * 6))
        p = d * rad * (rx, ry, rz) + (x, y, z)
        nn = d + NR.normal(size=(n, 3)) * .55; nn /= np.linalg.norm(nn, axis=1)[:, None]
        u = np.cross(nn, NR.normal(size=(n, 3))); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(nn, u)
        k = NR.uniform(.6, 1.25, (n, 1)) * size
        v = np.stack([p - u * k, p - w * k * .5, p + u * k - (0, 0, droop * size), p + w * k * .5], 1).reshape(-1, 3)
        cols = np.array(cols, float)[NR.integers(0, len(cols), n)] * NR.uniform(.78, 1.15, (n, 1))
        s.add(v, [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)], np.clip(cols, 0, 1))

    def rose(s, x, y, z, r, col=(.62, .03, .06), seg=7):
        """spiralled cup, reads as a rose at any distance"""
        for k, (rr, h) in enumerate(((1, .75), (.7, .95), (.38, 1.05))):
            a0 = R.uniform(0, 6)
            with s.at(x, y, z, a0): s.lathe([(r * rr * .45, 0), (r * rr, r * h * .55), (r * rr * .88, r * h)], jit(tuple(c * (1 - .16 * k) for c in col), .12), seg=seg, flute=.12)
        s.lathe([(r * .3, r * .8), (.001, r * .95)], tuple(c * .5 for c in col), x, y, z, 6)

    def archwall(s, w, h, t, col, openings=(), sub=.8, ja=.03, back=None):
        """wall in local XZ centred on x, front at y=0, thickness into +y. openings: (cx, width, sill, spring)"""
        xs = set(np.linspace(-w / 2, w / 2, max(2, math.ceil(w / sub) + 1)).round(4))
        for cx, ow, *_ in openings:
            xs = {x for x in xs if not (cx - ow / 2 - .1 < x < cx + ow / 2 + .1)}
            xs |= {round(cx - math.cos(a) * ow / 2, 4) for a in np.linspace(0, math.pi, 13)}
        xs = sorted(xs)
        def top(o, x): return o[3] + math.sqrt(max(0, (o[1] / 2) ** 2 - (x - o[0]) ** 2))
        for a, b in zip(xs, xs[1:]):
            m = (a + b) / 2; o = next((o for o in openings if abs(m - o[0]) < o[1] / 2), None)
            spans = [((0, 0), (h, h))] if not o else ([((0, 0), (o[2], o[2]))] if o[2] > 0 else []) + [((top(o, a), top(o, b)), (h, h))]
            for (za, zb), (zc, zd) in spans:
                s.quad((a, 0, za), (b, 0, zb), (b, 0, zd), (a, 0, zc), col, sub, ja=ja)
                s.quad((b, t, zb), (a, t, za), (a, t, zc), (b, t, zd), back or col, sub, ja=ja)
            if o:
                s.quad((a, 0, top(o, a)), (a, t, top(o, a)), (b, t, top(o, b)), (b, 0, top(o, b)), col, sub)
                if o[2] > 0: s.quad((a, 0, o[2]), (b, 0, o[2]), (b, t, o[2]), (a, t, o[2]), col, sub)
        for cx, ow, sill, spring in openings:
            for sx in (-1, 1): s.quad((cx + sx * ow / 2, 0, sill), (cx + sx * ow / 2, t, sill), (cx + sx * ow / 2, t, spring), (cx + sx * ow / 2, 0, spring), col, sub)

    def archtrim(s, cx, w, sill, spring, y, t, col, foot=True):
        pts = [(cx - w / 2, y, sill), (cx - w / 2, y, spring)] + [(cx - math.cos(a) * w / 2, y, spring + math.sin(a) * w / 2) for a in np.linspace(.2, math.pi - .2, 11)] + [(cx + w / 2, y, spring), (cx + w / 2, y, sill)]
        for a, b in zip(pts, pts[1:]): s.beam(a, b, t, col)

    def light(s, x, y, z, col=(1, .62, .28), size=1., watts=0, r=.12):
        p = s.world((x, y, z))
        LIGHTS.append(dict(p=[round(float(v), 3) for v in p], c=list(col), s=size, w=watts, r=r, chunk=s.name))
