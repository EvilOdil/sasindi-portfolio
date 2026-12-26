"""python3 blender/fit_base.py raw.npz -> blender/sasindi_base.npz
Reshapes the CC0 base mesh into our fairy as ONE continuous skin: storybook proportions, smooth bend weights, ears and nail beds.
The face and hair are drawn in src/girl.js; everything the dress hides is left out by character.py."""
import sys, os, numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(sys.argv[1]); F = D['body_f']
B = (D['body_v'] - [-1.34, 0, 0]) * [-1, -1, 1] * (1.462 / 1.5344); B[:, 1] -= .072; N = len(B); X, Y, Z = B.T; side = np.where(X < 0, -1, 1); A = np.abs(X)
def normals(v, f):
    n = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]); o = np.zeros_like(v)
    for k in range(4): np.add.at(o, f[:, k], n)
    return o / (np.linalg.norm(o, axis=1)[:, None] + 1e-12)
e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); G = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (N, N)).tocsr(); G.data[:] = 1; AVG = diags(1 / np.asarray(G.sum(1)).ravel()) @ G
def blur(q, n):
    for _ in range(n): q = .4 * q + .6 * (AVG @ q)
    return q
ss = lambda a, b, t: (lambda q: q * q * (3 - 2 * q))(np.clip((t - a) / (b - a), 0, 1))
centre = lambda m: (B[m].max(0) + B[m].min(0)) / 2

# ---- torso: slighter in every direction, higher waist, softer front, long neck
def torso(p):
    x, y, z = p.T; xs = np.interp(z, [.72, .85, 1.0, 1.13, 1.25, 1.30, 1.335], [.74, .74, .76, .80, .83, .80, .73]); ys = np.interp(z, [.8, 1.0, 1.13, 1.25, 1.33], [.78, .80, .80, .82, .82]); c = np.interp(z, [.8, 1.0, 1.12, 1.25, 1.335], [.012, .010, .016, .030, .008])
    q = y * ys + c; lim = .040; q = np.where(q > lim, lim + (q - lim) * np.interp(z, [.95, 1.05, 1.19, 1.24], [1, .62, .62, 1]), q)
    return np.stack([x * xs, q, np.interp(z, [0, .72, 1.0, 1.13, 1.25, 2], [.04, .76, 1.042, 1.150, 1.250, 2])], 1)
def bone(a, b, a2, b2, fat):
    a, b, a2, b2 = map(np.asarray, (a, b, a2, b2)); l1, l2 = np.linalg.norm(b - a), np.linalg.norm(b2 - a2); d1, d2 = (b - a) / l1, (b2 - a2) / l2; k = np.cross(d1, d2); c = d1 @ d2
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); q = (B - a) @ (np.eye(3) + K + K @ K / (1 + c)).T; al = q @ d2; t = al / l1
    return a2 + (al * l2 / l1)[:, None] * d2 + (q - al[:, None] * d2) * fat(t)[:, None], t
armside = A > .135 + np.maximum(0, 1.17 - Z) * .28; W = np.zeros((N, 4)); hand = np.zeros(N); foot = np.zeros(N); V = torso(B); parts = {}
out = {}; joints = {}
for s, nm in ((-1, 'L'), (1, 'R')):
    me = side == s; arm = me & armside & (Z > .5) & (Z < 1.33)
    outer = lambda z0, w: arm & (np.abs(Z - z0) < w) & (A > .185 + (1.17 - z0) * .22)
    el, wr = centre(outer(1.015, .012)), centre(outer(.80, .008)); sh = np.array((s * .150, -.089, 1.262)); S2 = torso(sh[None])[0]
    d = (el - sh) / np.linalg.norm(el - sh); E2 = S2 + d * .238; d2 = (wr - el) / np.linalg.norm(wr - el); W2 = E2 + d2 * .212
    m1, t1 = bone(sh, el, S2, E2, lambda t: np.interp(t, [-.2, .1, .5, 1], [.82, .78, .72, .76])); m2, t2 = bone(el, wr, E2, W2, lambda t: np.interp(t, [0, .3, .9, 1.05, 1.3], [.76, .74, .80, .92, .96]))
    hd = W2 + (m2 - W2) * np.array(1.)      # hand keeps nearly full size: small hands look brittle
    leg = me & (Z < .80) & ~armside; kn, an = centre(leg & (np.abs(Z - .455) < .008)), centre(leg & (np.abs(Z - .10) < .006)); hp = centre(leg & (np.abs(Z - .68) < .008)); hp = kn + (hp - kn) * ((.86 - kn[2]) / (hp[2] - kn[2]))
    H2, K2, A2 = np.array((s * .064, -.012, .86)), np.array((s * .056, -.004, .475)), np.array((s * .054, -.022, .095))
    g1, u1 = bone(hp, kn, H2, K2, lambda t: np.interp(t, [0, .3, 1], [.74, .76, .80])); g2, u2 = bone(kn, an, K2, A2, lambda t: np.interp(t, [0, .35, .85, 1], [.80, .82, .84, .88]))
    # the foot: its turn is shared along the calf and its point happens at the ankle joint, so nothing wrings
    ft = leg & (Z < .05); toe = B[ft][np.argsort(Y[ft])[-60:]].mean(0) - an; yaw = (np.arctan2(toe[0], toe[1]) - s * .05) * ss(.15, 1.0, u2); q = g2 - A2; cy, sy = np.cos(yaw), np.sin(yaw); fx, fy, fz = q[:, 0] * cy - q[:, 1] * sy, q[:, 0] * sy + q[:, 1] * cy, q[:, 2]
    fy, fz = fy + .012, fz + .012; pt = .86 * ss(.040, -.030, fz - .35 * fy); low = A2 - [0, .012, .012] + np.stack([fx, fy * np.cos(pt) + fz * np.sin(pt), fz * np.cos(pt) - fy * np.sin(pt)], 1)      # toes pointed, as in flight
    wa = blur(arm.astype(float), 34); wf = np.minimum(wa, blur((arm & (t1 > 1)).astype(float), 26)); wl = blur((me & ~armside & (Z < .80)).astype(float), 30); wk = np.minimum(wl, blur((me & ~armside & (Z < .455)).astype(float), 26))
    w = np.stack([wa - wf, wf, wl - wk, wk], 1); own = (me | (A < .06))[:, None]; w = w * own
    V = V + sum(w[:, k:k + 1] * (m - torso(B)) for k, m in enumerate((m1, m2, g1, low))); W += w * me[:, None]
    parts[s] = dict(arm=arm, t2=t2); joints[nm] = np.array([S2, E2, W2, H2, K2]); print(nm, joints[nm].round(3).tolist())
# soften muscle and bone into storybook forms, but leave fingers, toes and collarbones crisp
soft = np.clip(1 - sum((ss(.92, 1.05, parts[s]['t2']) * parts[s]['arm']) for s in parts), 0, 1) * ss(.07, .16, Z) * (1 - .55 * ss(1.19, 1.25, Z) * (A < .13)); soft = blur(soft, 6)[:, None]
for _ in range(16):
    for k in (.55, -.565): V = V + soft * k * (AVG @ V - V)
# ---- neck: gather to a slender column that runs up inside the head
cyn = -.030; t = ss(1.225, 1.345, Z) ** 1.25; r = np.hypot(V[:, 0], V[:, 1] - cyn) + 1e-9; k = 1 + (.0355 / r - 1) * t * (r > .02); near = A < .12; V[:, 0] *= np.where(near, k, 1); V[:, 1] = np.where(near, cyn + (V[:, 1] - cyn) * k, V[:, 1])
keepv = (Z < 1.335) | ((Z < 1.36) & (A > .09)); fk = keepv[F].all(1); f = F[fk]
de = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]); has = {tuple(q) for q in de}; rim = [q for q in map(tuple, de) if q[::-1] not in has]; ids = sorted({i for q in rim for i in q}); at = {i: k for k, i in enumerate(ids)}
VV, WW, FF = [V], [W], [f]; base = np.array(ids); prev = base
for z_, r_ in ((1.343, .0352), (1.362, .0350), (1.39, .0352), (1.425, .036)):
    p = V[base].copy(); a = np.arctan2(p[:, 1] - cyn, p[:, 0]); p = np.stack([np.cos(a) * r_, cyn + np.sin(a) * r_, np.full(len(a), z_)], 1); cur = np.arange(len(base)) + sum(map(len, VV)); VV.append(p); WW.append(np.zeros((len(base), 4)))
    FF.append(np.array([(prev[at[b]], prev[at[a_]], cur[at[a_]], cur[at[b]]) for a_, b in rim])); prev = cur
Vn, Wn, Fn = np.concatenate(VV), np.concatenate(WW), np.concatenate(FF)
sm = np.zeros(len(Vn)); sm[:N] = ss(1.24, 1.30, Z) * near; sm[N:] = 1; sm[prev] = 0; e = np.concatenate([Fn[:, [0, 1]], Fn[:, [1, 2]], Fn[:, [2, 3]], Fn[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); G2 = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(Vn),) * 2).tocsr(); G2.data[:] = 1; A2_ = diags(1 / np.maximum(1, np.asarray(G2.sum(1)).ravel())) @ G2
for _ in range(10): Vn = Vn + .5 * sm[:, None] * (A2_ @ Vn - Vn)
ids, inv = np.unique(Fn, return_inverse=True); out.update(v=Vn[ids].astype('f4'), w=Wn[ids].astype('f4'), f=inv.reshape(-1, 4).astype('i4')); print('skin', len(ids), out['v'].min(0).round(3), out['v'].max(0).round(3))
# ---- nail beds: fingertips are local maxima of distance along the skin from the wrist
nails = []; NV = normals(V, F)
for s in (-1, 1):
    m = np.flatnonzero(parts[s]['arm'] & (parts[s]['t2'] > .97)); at = -np.ones(N, int); at[m] = np.arange(len(m)); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); e = at[e]; e = e[(e >= 0).all(1)]; H, HN = V[m], NV[m]
    g = coo_matrix((np.linalg.norm(H[e[:, 0]] - H[e[:, 1]], axis=1), (e[:, 0], e[:, 1])), (len(m),) * 2).tocsr(); g = g.maximum(g.T); far = dijkstra(g, indices=np.flatnonzero(parts[s]['t2'][m] < 1.0), min_only=True); far[~np.isfinite(far)] = 0; tips = []
    for i in np.argsort(-far):
        nb = np.linalg.norm(H - H[i], axis=1) < .011
        if far[i] > .05 and far[i] >= far[nb].max() - 1e-9 and all(np.linalg.norm(H[i] - H[j]) > .012 for j in tips): tips.append(i)
        if len(tips) == 5: break
    hint = np.array((s * .8, .3, .5)); palm = np.linalg.svd(H - H.mean(0))[2][2]; palm = palm * np.sign(palm @ hint)
    for n_, i in enumerate(tips):
        back = H[(np.abs(far - far[i] + .020) < .004) & (np.linalg.norm(H - H[i], axis=1) < .03)].mean(0); a = H[i] - back; a /= np.linalg.norm(a); up = palm if n_ < 4 else np.array((s * .45, .75, .45)); up = up - a * (up @ a); up /= np.linalg.norm(up); w_ = np.cross(a, up)
        bed = (np.linalg.norm(H - (H[i] - a * .008), axis=1) < .0085) & (HN @ up > .80); c = H[bed].mean(0) if bed.any() else H[i] - a * .008 + up * .005; loc = np.linalg.norm(H - (H[i] - a * .008), axis=1) < .010; hw = np.ptp(H[loc] @ w_) / 2; nails.append(np.concatenate([c, a, up, [hw, (H[i] - c) @ a]]))
    print('nails', s, len(tips), [round(float(q[9]), 4) for q in nails[-5:]])
out['nails'] = np.array(nails); out['joints'] = np.stack([joints['L'], joints['R']])
# ---- her ears, from the same sculpt (origin where they meet the head)
for s, nm in ((-1, 'L'), (1, 'R')):
    m = (side == s) & (Y > -.062) & (Y < -.010) & (Z > 1.402) & (Z < 1.470) & (A > np.where(Y < -.045, .0715, .0655)); f = F[m[F].all(1)]; ids, inv = np.unique(f, return_inverse=True); out['ear' + nm + '_v'] = (B[ids] - [s * .068, -.036, 1.436]).astype('f4'); out['ear' + nm + '_f'] = inv.reshape(-1, 4).astype('i4'); print('ear', len(ids), np.ptp(out['ear' + nm + '_v'], 0).round(3))
np.savez_compressed(HERE + '/sasindi_base.npz', **out)
