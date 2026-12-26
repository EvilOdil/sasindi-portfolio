"""blender -b -P blender/character.py   Sasindi's body and bodice (head, hair, wings and skirts live in src/girl.js), the enchanted rose and the storybook -> public/world/cast.glb
Faces +Y (Blender). One mesh with bend weights; the joints are plain empties that src/world.js rotates."""
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); pi = math.pi; R = random.Random(4)
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context
MATS = {}
def mat(n, col, rough=.7, metal=0, e=0):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if e: p.inputs['Emission Color'].default_value = (*col, 1); p.inputs['Emission Strength'].default_value = e
    m.use_backface_culling = False; MATS[n] = m; return m
SKIN = mat('skin', (.47, .222, .124), .72); HAIR = mat('hair', (.022, .012, .009), .42); DRESS = mat('dress', (.92, .66, .24), .8); SHOE = mat('shoe', (.8, .7, .58), .6)
GOLD = mat('gold', (.85, .52, .14), .3, .8); GOWN = mat('gown', (.95, .56, .07), .5); GOWN2 = mat('gown2', (1, .7, .18), .55); WHITE = mat('eyewhite', (.88, .85, .82), .3); IRIS = mat('iris', (.07, .028, .012), .2); BLACK = mat('black', (.006, .004, .004), .3)
LIP = mat('lip', (.46, .1, .09), .45); PEARL = mat('pearl', (.9, .86, .8), .25); TIE = mat('tie', (.93, .6, .19), .8); RIB = mat('ribbon', (.95, .6, .12), .6)

def new(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.materials.append(m) if m else None
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); C.collection.objects.link(o); return o
def ell(c, r, m, seg=24, rot=None, name='e'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=1); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    M = Matrix.Translation(c) @ (rot.to_4x4() if rot else Matrix()) @ Matrix.Diagonal((*r, 1)); me.transform(M); me.materials.append(m); me.shade_smooth(); o = bpy.data.objects.new(name, me); C.collection.objects.link(o); return o
def tube(pts, rad, m, seg=10, flat=1., name='t', up=(0, 0, 1), cap=True):
    pts = [Vector(p) for p in pts]; rad = rad if hasattr(rad, '__len__') else [rad] * len(pts); v = []; n = len(pts)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); u = d.cross(Vector(up)) if not i else u - d * u.dot(d); u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0)); w = d.cross(u)
        for k in range(seg): a = k / seg * 2 * pi; v.append(p + (u * math.cos(a) + w * math.sin(a) * flat) * rad[i])
    f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)] + ([tuple(range(seg))[::-1], tuple((n - 1) * seg + k for k in range(seg))] if cap else [])
    return new(name, v, f, m)
def spline(pts, n=14):
    pts = [Vector(p) for p in pts]; P = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]; o = []
    for i in range(1, len(P) - 2):
        for j in range(n // (len(pts) - 1) + 1):
            t = j / (n // (len(pts) - 1) + 1); a, b, c, d = P[i - 1:i + 3]; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [pts[-1]]
def join(name, obs, origin=(0, 0, 0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    C.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = C.view_layer.objects.active; o.name = name; o.data.transform(Matrix.Translation(-Vector(origin))); o.location = origin; return o
def parent(c, p): c.parent = p; c.matrix_parent_inverse = Matrix(); c.location = Vector(c.location) - world(p)
def world(o): v = Vector(o.location); return v + world(o.parent) if o.parent else v

# ---------------- Sasindi: one skin, one dress, bent together. `_W` = how much each point follows (upper arm, forearm, thigh, shin); the rest follows the torso.
from mathutils.bvhtree import BVHTree
BASE = np.load(HERE + '/sasindi_base.npz'); BV, BW, BF = BASE['v'].astype(float), BASE['w'].astype(float), BASE['f']; JT = BASE['joints']      # see fit_base.py
def rgb(h): return np.array([((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)])
AMBER, GOLDY, LEMON, WHITE3 = rgb('#ee8a10'), rgb('#ffb81f'), rgb('#ffe27a'), np.ones(3)
TRIM = mat('trim', (1, .74, .22), .3, .6); NAIL = mat('nail', (.86, .42, .38), .2); TIP = mat('tip', (.98, .97, .95), .2); CLOTH = mat('dress', (1, 1, 1), .5)
ss = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((np.asarray(t, float) - a) / (b - a), 0, 1))
def tree(mask): fs = BF[mask[BF].all(1)]; return BVHTree.FromPolygons(BV.tolist(), fs.tolist())
SKINT = tree(np.ones(len(BV), bool)); TRUNK = tree((BW[:, :2].sum(1) < .42) & (BV[:, 2] > .8) & (BV[:, 2] < 1.33)); PARTS = []; LOOSE = .3      # the bodice barely follows her arms
def near_w(p):
    hit, n, i, d = SKINT.find_nearest(Vector(p)); q = BF[i]; k = 1 / (np.linalg.norm(BV[q] - p, axis=1) + 1e-4); return (BW[q] * k[:, None]).sum(0) / k.sum()
def piece(v, f, m, col=WHITE3, w=None, thick=0):
    """add a part of the figure; thick gives cloth a real edge"""
    v = np.asarray(v, float); col = np.broadcast_to(col, (len(v), 3)); w = np.array([near_w(p) for p in v]) * ((LOOSE, LOOSE, 1, 1)) if w is None else np.broadcast_to(w, (len(v), 4)); o = new('p', v, [tuple(int(i) for i in dict.fromkeys(q)) for q in f], m); me = o.data
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col, np.ones(len(v))].ravel()); a = me.attributes.new('_W', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', w.ravel())
    if thick: md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = -1; C.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    PARTS.append(o); return o
grid = lambda nj, ni, wrap=False: [(j * ni + i, j * ni + (i + 1) % ni, (j + 1) * ni + (i + 1) % ni, (j + 1) * ni + i) for j in range(nj - 1) for i in range(ni if wrap else ni - 1)]
def cord(pts, r, m, seg=8, closed=False, w=None):
    pts = np.asarray(pts, float); n = len(pts); T = (np.roll(pts, -1, 0) - np.roll(pts, 1, 0)) if closed else np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; r = np.broadcast_to(r, n); v = []; u = np.cross(T[0], (0, .3, 1)); u /= np.linalg.norm(u)
    for p, t, q in zip(pts, T, r): u = u - t * (u @ t); u /= np.linalg.norm(u); b = np.cross(t, u); v += [p + q * (u * math.cos(a) + b * math.sin(a)) for a in np.linspace(0, 2 * pi, seg, False)]
    fs = grid(n, seg, True); fs += [((n - 1) * seg + i, (n - 1) * seg + (i + 1) % seg, (i + 1) % seg, i) for i in range(seg)] if closed else []; return piece(v, fs, m, w=w)
def bead(c, r, m, w=None, seg=12):
    o = ell(c, (r,) * 3 if np.isscalar(r) else r, m, seg); v = np.array([q.co for q in o.data.vertices]); fs = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); return piece(v, fs, m, w=near_w(np.array(c)) if w is None else w)

# ---- the dress is cut from her own shape: radius of the trunk by angle (0 = front, + towards her right) and height, pulled taut like cloth
CY = -.014; NA, ZG = 180, np.linspace(.93, 1.262, 64); TH = np.arange(NA) / NA * 2 * pi; RAD = np.zeros((64, NA))
for j, z in enumerate(ZG):
    for i, a in enumerate(TH): d = Vector((math.sin(a), math.cos(a), 0)); h = TRUNK.ray_cast(Vector((0, CY, z)) + d * .4, -d, .4)[0]; RAD[j, i] = math.hypot(h.x, h.y - CY) if h else np.nan
    r = RAD[j]; ok = ~np.isnan(r) & (r > .03); RAD[j] = np.interp(TH, TH[ok], r[ok], period=2 * pi)
def gaussian_filter(q, sig, mode):
    for ax, (sg, md) in enumerate(zip(sig, (mode, mode) if isinstance(mode, str) else mode)):
        if not sg: continue
        r = int(3 * sg + 1); n = q.shape[ax]; q = sum(math.exp(-.5 * (d / sg) ** 2) * np.take(q, (np.arange(n) + d) % n if md == 'wrap' else np.clip(np.arange(n) + d, 0, n - 1), ax) for d in range(-r, r + 1)) / sum(math.exp(-.5 * (d / sg) ** 2) for d in range(-r, r + 1))
    return q
for j in range(64):      # taut across hollows: convex outline of every slice
    p = np.c_[np.sin(TH), np.cos(TH)] * RAD[j][:, None]; ca = np.cos(TH[None, :60] - 0); best = (p @ np.c_[np.sin(TH), np.cos(TH)].T).max(0); dual = np.c_[np.sin(TH), np.cos(TH)] / best[:, None]; RAD[j] = 1 / (dual @ np.c_[np.sin(TH), np.cos(TH)].T).max(0)
RAD = gaussian_filter(RAD, (2.4, 2.2), mode=('nearest', 'wrap')) + .0032
def rad(a, z):
    x = (np.asarray(a) % (2 * pi)) / (2 * pi) * NA; y = np.clip((np.asarray(z) - ZG[0]) / (ZG[-1] - ZG[0]) * 63, 0, 62.999); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; q = lambda J, I: RAD[J, I % NA]; return (q(j, i) * (1 - u) + q(j, i + 1) * u) * (1 - v) + (q(j + 1, i) * (1 - u) + q(j + 1, i + 1) * u) * v
def onb(a, z, off=0.): r = rad(a, z) + off; return np.stack([np.sin(a) * r, CY + np.cos(a) * r, np.broadcast_to(z, np.shape(r))], -1)
wrap_ = lambda a: (np.asarray(a) + pi) % (2 * pi) - pi
WAIST = 1.045
def neckline(a): q = np.abs(wrap_(a)); return 1.186 + .022 * np.exp(-((q - .55) / .34) ** 2) - .012 * ss(1.0, 1.5, q) - .014 * ss(1.7, 2.9, q)      # sweetheart front, low back
# base bodice with stitched princess seams
nz, na = 26, 120; A_ = np.arange(na) / na * 2 * pi; v, c = [], []
for j in range(nz):
    t = j / (nz - 1); z = WAIST - .022 + (neckline(A_) - WAIST + .022) * t; seam = sum(np.exp(-(wrap_(A_ - q) / .022) ** 2) for q in (0, .62, -.62, 1.25, -1.25, pi)); v.append(onb(A_, z, .0008 - .0016 * seam)); c.append(AMBER * (1 - .55 * t) + GOLDY * .55 * t - .10 * seam[:, None] * AMBER)
piece(np.concatenate(v), grid(nz, na, True), CLOTH, np.clip(np.concatenate(c), 0, 1), thick=.0022)
cord(onb(A_, neckline(A_), .0006), .0021, TRIM, closed=True)
def petal(surf, W_, m=13, n=17, pt=2.6, c0=AMBER, c1=LEMON, trim=.0011, edge=.0016, w=None):
    """leaf-shaped panel laid on surf(u -1..1, t 0..1, lift): veined, cupped, thick, gold-edged"""
    v, c = [], []; wd = lambda t: W_ * (.62 + .38 * np.sin(np.minimum(t / .55, 1) * pi / 2)) * np.sqrt(np.maximum(0, 1 - np.maximum(0, (t - .35) / .65) ** pt))
    ts = 1 - (1 - np.linspace(0, 1, n)) ** 1.35; us = np.linspace(-1, 1, m)
    for t in ts:
        for u in us: vein = np.exp(-(u / .07) ** 2) + .55 * np.exp(-(((abs(u) * 3.2 - t * 5.5) % 1 - .5) / .13) ** 2) * (abs(u) > .1) * (abs(u) < .93); v.append(surf(u * wd(t), t, .0016 * (1 - u * u) - .0011 * vein)); g = t ** 1.3; c.append((c0 * (1 - g) + c1 * g) * (1 - .16 * vein) * (1 - .12 * u ** 4))
    v = np.array(v); piece(v, grid(n, m), CLOTH, np.clip(c, 0, 1), w=w, thick=edge)
    if trim: q = v.reshape(n, m, 3); line = np.concatenate([q[2:-1, 0], q[-1:, m // 2], q[2:-1, -1][::-1]]); keep = np.r_[True, np.linalg.norm(np.diff(line, axis=0), axis=1) > 1e-4]; cord(line[keep], trim, TRIM, 6, w=w)
# two rings of petals climb from the waist and stand just clear of the neckline
for ring, (n, ph, hi, wid, off) in enumerate(((8, pi / 8, .004, .37, .0030), (8, 0, -.036, .30, .0062))):
    for i in range(n):
        a0 = i / n * 2 * pi + ph; top_ = float(neckline(a0)) + hi
        def surf(u, t, l, a0=a0, top_=top_, off=off): z = WAIST - .012 + (top_ - WAIST + .012) * t; return onb(np.array(a0 + u), np.array(z), off + l + .0045 * (1 - .9 * math.exp(-((abs(float(wrap_(a0))) - 1.57) / .45) ** 2)) * max(0, t - .72) ** 1.5 / .28 ** 1.5)
        petal(surf, wid)
        if abs(wrap_(a0)) < 1.0: bead(surf(0, .985, .003), .0024, PEARL)
# ---- sash: three soft folds, a gold line either side, and a little flower
nk = 25; v, c = [], []
for j in range(nk):
    t = j / (nk - 1); z = WAIST - .021 + .040 * t; fold = abs(math.sin(t * 3 * pi)) ** .6; v.append(onb(A_, z + .0014 * np.sin(A_ * 2 + 1), .0085 + .0042 * fold + (.004 if t < .02 else 0))); c.append(np.tile(GOLDY * (.62 + .38 * fold) + (LEMON - GOLDY) * .35 * fold, (na, 1)))
piece(np.concatenate(v), [q[::-1] for q in grid(nk, na, True)], CLOTH, np.clip(np.concatenate(c), 0, 1)); print('WAIST side %.4f front %.4f back %.4f' % tuple(rad(np.array(q), WAIST) for q in (pi / 2, 0, pi)))
for z in (WAIST - .0225, WAIST + .0205): cord(onb(A_, z + .0014 * np.sin(A_ * 2 + 1), .0088), .0019, TRIM, closed=True)
fc = onb(np.array(-.42), np.array(WAIST), .0165); fn = np.array((math.sin(-.42), math.cos(-.42), .12)); fn /= np.linalg.norm(fn); fx = np.cross(fn, (0, 0, 1)); fx /= np.linalg.norm(fx); fy = np.cross(fx, fn)
for lay, (n, L, w0, lift) in enumerate(((6, .027, .0105, .10), (5, .018, .0082, .55))):
    for i in range(n):
        a = i / n * 2 * pi + lay * .5; d = fx * math.cos(a) + fy * math.sin(a); e_ = np.cross(fn, d)
        petal(lambda u, t, l, d=d, e_=e_, L=L, lift=lift, lay=lay: fc + d * (.003 + L * t * math.cos(lift * t)) + e_ * u + fn * (.002 + .003 * lay + L * t * math.sin(lift) * .8 + l - 60 * u * u * .6), w0, 9, 12, 2.0, GOLDY, LEMON, .0005, .0008, near_w(fc))
bead(fc + fn * .008, .0044, PEARL)
# ---- her skin, only where the dress leaves it bare
zz = BV[:, 2]; ang = np.arctan2(BV[:, 0], BV[:, 1] - CY); trunk = BW[:, :2].sum(1) < .42; hid = trunk & (zz > .80) & (zz < neckline(ang) - .010); hid |= (zz <= .80) & (zz > .775) & (BW[:, :2].sum(1) < .42); hid |= (BW[:, 2:].sum(1) > .2) & (zz > .775) & (zz < .95)
fs = BF[~hid[BF].all(1)]; ids, inv = np.unique(fs, return_inverse=True); n0 = np.zeros_like(BV)
q = BV[BF]; fnm = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1]); [np.add.at(n0, BF[:, k], fnm) for k in range(4)]; n0 /= np.linalg.norm(n0, axis=1)[:, None] + 1e-12
blush = np.ones((len(BV), 3)); JNT = [(JT[k][1], .035) for k in (0, 1)] + [(JT[k][4], .045) for k in (0, 1)]
for k in range(len(BASE['nails'])): JNT.append((BASE['nails'][k][:3], .014))
for p, r in JNT: blush *= 1 - (1 - np.array((1.05, .80, .76))) * .55 * np.exp(-(np.linalg.norm(BV - p, axis=1) / r) ** 2)[:, None]      # warmer elbows, knees and fingertips, as painters do
piece(BV[ids], inv.reshape(-1, 4), SKIN, np.clip(blush[ids], 0, 1), BW[ids])
# bloomers: her own hips, a little larger, gathered above the knee
sel = (zz > .735) & (zz < 1.03) & (BW[:, :2].sum(1) < .3); fs = BF[sel[BF].all(1)]; ids, inv = np.unique(fs, return_inverse=True); g = ss(.735, .76, zz[ids]); puff = .004 + .010 * g * ss(1.03, .95, zz[ids]); ga = np.arctan2(BV[ids, 1] + .01, np.abs(BV[ids, 0]) - .06); piece(BV[ids] + n0[ids] * (puff + .0016 * np.sin(ga * 22) * (1 - .5 * g))[:, None], inv.reshape(-1, 4), CLOTH, GOLDY * .9, BW[ids])
LOOSE = 1
# ---- draped petal sleeves, hung from a gold strap
for s in (-1, 1):
    sj, ej = JT[(s + 1) // 2][0], JT[(s + 1) // 2][1]; d = (ej - sj) / np.linalg.norm(ej - sj); out_ = np.array((s, 0., 0)); out_ -= d * (out_ @ d); out_ /= np.linalg.norm(out_); fr = np.cross(d, out_) * s; fr *= np.sign(fr[1])
    def lay(phi, along, lift):      # point on her shoulder, `along` the arm from its top, seen from the arm's axis
        r_ = out_ * math.cos(phi) + fr * math.sin(phi); o = sj + d * max(along, -.004) + r_ * .25 - d * min(0, along + .004) * 0
        if along < .02: o = sj + d * .02 + (r_ * math.cos((.02 - along) * 13) - d * math.sin((.02 - along) * 13)) * .25; dr = sj + d * .02 - o
        else: dr = -r_
        dr = dr / np.linalg.norm(dr); h, n, i, _ = SKINT.ray_cast(Vector(o), Vector(dr), .4); h = np.array(h) if h else o + dr * .2; return h - dr * lift
    for ring, (phis, L, wid, off) in enumerate((((-1.35, -.45, .45, 1.35), .098, .56, .0035), ((-.9, 0, .9), .074, .50, .0080), ((-.45, .45), .050, .40, .0125))):
        for ph in phis: petal(lambda u, t, l, ph=ph, L=L, off=off: lay(ph + u * (.55 + .45 * t), -.030 + (L + .030) * t, off + l + .013 * t ** 2.2), wid, 11, 14, 2.4, w=None, trim=.0010)
    a = s * .60; b = s * 2.45; P0, P1 = onb(np.array(a), neckline(a), .002), onb(np.array(b), neckline(b), .002); mid = lay(0, -.034, .003); path = np.array(spline([P0, (P0 * .45 + mid * .55) + (0, .016, .012), mid, (P1 * .45 + mid * .55) + (0, -.016, .012), P1], 40)); q = []
    for p in path: h, n, i, _ = SKINT.find_nearest(Vector(p)); q.append(np.array(h) + np.array(n) * .0024)
    q = np.array(q); q = gaussian_filter(q, (1.2, 0), mode='nearest'); 
    for o_ in (-.0032, .0032): cord(q + np.array((s * o_, 0, 0)), .0023, CLOTH if o_ > 9 else TRIM, 8)
# ---- a fine chain with a drop, resting on the collarbones
q = []
for a in np.linspace(-pi, pi, 90, False):
    z = 1.262 - .034 * (.5 + .5 * math.cos(a)) ** 2 + .020 * (.5 - .5 * math.cos(a)); o = Vector((math.sin(a) * .3, -.026 + math.cos(a) * .3, z + .10)); h, n, i, _ = SKINT.ray_cast(o, (Vector((0, -.026, z - .01)) - o).normalized(), .5); q.append(np.array(h) + np.array(n) * .0012)
q = gaussian_filter(np.array(q), (2, 0), mode='wrap'); q = np.array([np.array(h[0]) + np.array(h[1]) * .0012 for h in (SKINT.find_nearest(Vector(p)) for p in q)]); cord(q, .0011, TRIM, 6, True); p = q[len(q) // 2]; bead(p + (0, .0035, -.007), (.0036, .0032, .0052), PEARL)
# ---- pearls round her left wrist, French tips on every nail
wj, ej = JT[0][2], JT[0][1]; d = (wj - ej) / np.linalg.norm(wj - ej); u_ = np.cross(d, (0, 1, 0)); u_ /= np.linalg.norm(u_); v_ = np.cross(d, u_); cw = wj - d * .012
hs = [np.array(SKINT.ray_cast(Vector(cw + (u_ * math.cos(a) + v_ * math.sin(a)) * .06), Vector(-(u_ * math.cos(a) + v_ * math.sin(a))), .06)[0] or cw) for a in np.linspace(0, 2 * pi, 20, False)]
for h in hs: r_ = h - cw; bead(h + r_ / np.linalg.norm(r_) * .0028, .0036, PEARL, seg=9)
for q in BASE['nails']:
    c_, a_, n_, hw, reach = q[:3], q[3:6], q[6:9], q[9], q[10]; x_ = np.cross(a_, n_); hw = min(hw, .0066) * .84; ln = hw * 1.75; end = reach + hw * .75; w = near_w(c_)
    for part in (0, 1):
        v = []; nj, ni = 9, 13; top = lambda t: np.sqrt(max(0, 1 - max(0, (t - .45) / .55) ** 2.6))
        for j in range(nj):
            for i in range(ni): u = i / (ni - 1) * 2 - 1; sm = .70 - .13 * u * u; t = sm * j / (nj - 1) if part == 0 else sm + (1 - sm) * j / (nj - 1); wd = hw * top(t) * (1 - .22 * max(0, .16 - t) / .16 * 1.6); al = end - (1 - t) * ln * 1.55; x = u * wd; v.append(c_ + a_ * al + x_ * x + n_ * (.0013 + part * .00012 - .42 * x * x / hw - .10 * max(0, al) ** 2 / hw))
        if part == 0:      # rest the plate on the finger, not in it
            sink = 0
            for p in v: h, nn, _, _ = SKINT.find_nearest(Vector(p)); sink = max(sink, .0005 - (Vector(p) - h).dot(nn))
        v = [p + n_ * sink for p in v]
        piece(v, grid(nj, ni), NAIL if part == 0 else TIP, w=w, thick=.0007)
body = join('body', PARTS)
# soft contact shadow, measured by casting rays from every point (her head and skirt stand in as simple shapes)
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.triangulate(bm, faces=bm.faces); hd = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1)['verts']
for q in hd: q.co = Vector((q.co.x * .097, q.co.y * .094 - .012, q.co.z * .125 + 1.475))
sk = bmesh.ops.create_cone(bm, segments=40, radius1=.24, radius2=.092, depth=.40, cap_ends=False)['verts']
for q in sk: q.co += Vector((0, CY, .815))
BT = BVHTree.FromBMesh(bm); bm.free(); me = body.data; n = len(me.vertices); no = np.zeros(n * 3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3); co = np.zeros(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
rs = np.random.default_rng(1).normal(size=(40, 3)); rs /= np.linalg.norm(rs, axis=1)[:, None]; ao = np.ones(n)
for i in range(n):
    p = Vector(co[i] + no[i] * .0012); dd = rs + no[i]; ao[i] = np.mean([1 if (h := BT.ray_cast(p, Vector(x), .16)[3]) is None else (h / .16) ** .7 for x in dd])
ed = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); cnt = np.bincount(ed.ravel(), minlength=n) + 1e-9
for _ in range(3): ao = .5 * ao + .5 * (np.bincount(ed[:, 0], ao[ed[:, 1]], n) + np.bincount(ed[:, 1], ao[ed[:, 0]], n)) / cnt
at = me.color_attributes['Col']; col = np.zeros(n * 4); at.data.foreach_get('color', col); col = col.reshape(-1, 4); mt = np.zeros(n, int)
for p in me.polygons: mt[list(p.vertices)] = p.material_index
sk_ = np.array([m.name == 'skin' for m in me.materials])[mt]; a = np.clip(ao * 1.12, 0, 1)[:, None]; col[:, :3] *= np.where(sk_[:, None], a ** np.array((.38, .72, .82)), a ** np.array((.55, .95, 1.25))); at.data.foreach_set('color', col.ravel()); me.color_attributes.active_color = at; print('BODY', n, 'ao', ao.min().round(2), ao.mean().round(2))

root = bpy.data.objects.new('sasindi', None); C.collection.objects.link(root)
def joint(n, p, up): o = bpy.data.objects.new(n, None); C.collection.objects.link(o); o.location = Vector(p); parent(o, up); return o
torso = joint('torso', (0, -.012, 1.0), root)
for k, q in enumerate('LR'): j = JT[k]; a = joint('arm' + q, j[0], torso); joint('fore' + q, j[1], a); l = joint('leg' + q, j[3], root); joint('shin' + q, j[4], l)
body.parent = root
for q in 'LR': new('ear' + q, BASE['ear' + q + '_v'].astype(float), BASE['ear' + q + '_f'].tolist(), SKIN)

# ---------------- the enchanted rose (origin at stem foot)
PET = mat('petal', (.72, .012, .05), .5, 0, .55); GRN = mat('stem', (.03, .13, .03), .6)
rs = [tube(spline([(0, 0, 0), (.02, .01, .2), (-.015, 0, .4), (0, 0, .56)], 18), .008, GRN, 8)]
for ring_, (n, op, sz, z) in enumerate(((3, .02, .075, .575), (4, .14, .085, .57), (5, .3, .092, .56), (5, .52, .096, .55), (6, .85, .1, .54))):
    for i in range(n):
        a = i / n * 2 * pi + ring_ * .7; v = []; 
        for j in range(8):
            for q in range(9):
                t, u = j / 7, q / 8 * 2 - 1; w = sz * 1.05 * math.sin((.16 + .7 * t) * pi); h = t * sz * 1.45; o = op * t * .8 + (.35 * max(0, t - .7) * op * 1.6); rad = .012 + ring_ * .006 + math.sin(o) * h + (.018 * (1 - t)); ang = u * w / max(.03, rad + .02) * .8; zz = z + math.cos(o) * h * .9 - sz * .42 * u * u * t * t
                v.append((math.cos(a + ang) * rad, math.sin(a + ang) * rad, zz))
        rs.append(new('p', v, [(j * 9 + q, j * 9 + q + 1, (j + 1) * 9 + q + 1, (j + 1) * 9 + q) for j in range(7) for q in range(8)], PET))
for z, a, l in ((.18, .5, .13), (.3, 3.4, .15), (.4, 1.9, .1), (.52, 0, .05), (.52, 2.1, .05), (.52, 4.2, .05)):
    d = Vector((math.cos(a), math.sin(a), .35)); s_ = Vector((-math.sin(a), math.cos(a), 0)); b = Vector((0, 0, z)); rs.append(new('l', [b, b + d * l * .5 + s_ * l * .3, b + d * l + Vector((0, 0, -.02)), b + d * l * .5 - s_ * l * .3, b + d * l * .55 + Vector((0, 0, .012))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], GRN))
join('rose', rs)
# ---------------- open storybook
bk = []; LE = mat('leather', (.32, .025, .045), .5); PG = mat('page', (.88, .76, .54), .9, 0, .18)
for s in (-1, 1):
    v = []; 
    for lift, m_, w in ((0, LE, .34), (.03, PG, .315)):
        n = 10; d = .225 if m_ is LE else .21; v = [(s * w * i / n, y, lift + (.035 * math.sin(i / n * pi) ** .7 if m_ is PG else 0) + abs(i / n) * .05) for i in range(n + 1) for y in (-d, d)] ; f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
        o = new('b', v, f, m_); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .016 if m_ is LE else .03; md.offset = -1 if s > 0 else 1; C.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); bk.append(o)
    for i in range(7): bk.append(new('ln', [(s * .06, .14 - i * .045, .083 + 0), (s * (.27 - .06 * (i % 3)), .14 - i * .045, .098), (s * (.27 - .06 * (i % 3)), .132 - i * .045, .098), (s * .06, .132 - i * .045, .083)], [(0, 1, 2, 3)], mat('ink', (.2, .09, .05), .9)))
join('book', bk)

# joints become empties holding their mesh: compression rewrites mesh transforms, joints must stay clean
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'body']:
    n = o.name; o.name = n + '_mesh'; e = bpy.data.objects.new(n, None); C.collection.objects.link(e); e.location = o.location; e.parent = o.parent; e.matrix_parent_inverse = Matrix()
    for c in list(o.children): c.parent = e; c.matrix_parent_inverse = Matrix()
    o.parent = e; o.matrix_parent_inverse = Matrix(); o.location = (0, 0, 0)
os.makedirs(HERE + '/../build', exist_ok=True)
bpy.ops.export_scene.gltf(filepath=HERE + '/../build/cast.glb', export_yup=True, export_attributes=True, export_vertex_color='ACTIVE'); print('CAST DONE', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
