// Position-based dynamics: strands (hair, ribbon) and cloth tubes (skirts). World space; plain arrays, no per-frame allocation.
import * as THREE from 'three'
const G = -9.81, clamp = THREE.MathUtils.clamp, v = new THREE.Vector3(), R = new THREE.Matrix3()
const seg = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1) }

/** push point i of X out of capsules; returns true on contact */
function hit(X, i, caps, pad) {
  let any = false
  for (const c of caps) { const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], px = X[i] - c[0], py = X[i + 1] - c[1], pz = X[i + 2] - c[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1), ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, d2 = ex * ex + ey * ey + ez * ez, r = c[6] + pad
    if (d2 < r * r && d2 > 1e-12) { const k = r / Math.sqrt(d2) - 1; X[i] += ex * k; X[i + 1] += ey * k; X[i + 2] += ez * k; any = true } }
  return any
}

/** move points d and turn them about the vertical axis through `at` */
function bring(X, d, turn, at) { const c = Math.cos(turn), s = Math.sin(turn); for (let i = 0; i < X.length; i += 3) { const x = X[i] + d.x - at.x, z = X[i + 2] + d.z - at.z; X[i] = at.x + c * x + s * z; X[i + 1] += d.y; X[i + 2] = at.z - s * x + c * z } }

export class Strands {
  /** locks: [{pts, n nodes, pin glued nodes, k [root, tip] springiness rad/s, w half width, flat, mid point the lock wraps round, shade}] in head-local metres */
  constructor(locks, material, { K = 6, S = 2 } = {}) {
    this.locks = locks; this.K = K; this.S = S; const rest = [], out = []; let at = 0
    for (const l of locks) { l.at = at; at += l.n; const c = new THREE.CatmullRomCurve3(l.pts, false, 'centripetal'); for (const p of c.getSpacedPoints(l.n - 1)) { rest.push(p.x, p.y, p.z); const o = (l.mid ? v.copy(p).sub(l.mid) : v.set(p.x, Math.max(0, p.y - .12), p.z)).normalize(); out.push(o.x, o.y, o.z) } }
    this.R = new Float64Array(rest); this.O = new Float64Array(out); this.X = new Float64Array(rest); this.Q = new Float64Array(rest); this.U = new Float64Array(rest.length); this.L = new Float64Array(at)
    for (const l of locks) for (let i = 1; i < l.n; i++) { const a = (l.at + i) * 3; this.L[l.at + i] = Math.hypot(rest[a] - rest[a - 3], rest[a + 1] - rest[a - 2], rest[a + 2] - rest[a - 1]) }
    // mesh: S rings per node, K sides, pointed tips. hair = across (m), along (m), lock id, shade (dark where a lock tucks under its neighbour)
    const I = [], hair = []; let vn = 0
    locks.forEach((l, id) => { l.v0 = vn; l.m = (l.n - 1) * S + 1; let len = 0; for (let i = 1; i < l.n; i++) len += this.L[l.at + i]
      for (let j = 0; j < l.m; j++) for (let k = 0; k < K; k++) { const an = k / K * 2 * Math.PI, u = j / (l.m - 1); hair.push(Math.cos(an) * l.w, u * len, id + (l.id || 0), (l.shade ?? 1) * (.42 + .58 * Math.min(1, Math.max(0, Math.sin(an) * .75 + .45))) * (l.tuck ? .45 + .55 * Math.min(1, u * 5, (1 - u) * 5) : 1)); if (j < l.m - 1) { const a = vn + j * K + k, b = vn + j * K + (k + 1) % K; I.push(a, a + K, b, b, a + K, b + K) } } vn += l.m * K })
    const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'tang']) { this[n] = new THREE.BufferAttribute(new Float32Array(vn * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, this[n]) } g.setAttribute('hair', new THREE.Float32BufferAttribute(hair, 4)); g.setIndex(I); this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false
  }
  reset(e) { const { R: r, X, U } = this; for (let i = 0; i < r.length; i += 3) { v.set(r[i], r[i + 1], r[i + 2]).applyMatrix4(e.head); X[i] = v.x; X[i + 1] = v.y; X[i + 2] = v.z } U.fill(0) }
  carry(d, turn, at) { bring(this.X, d, turn, at) }
  step(h, e, left = 1) {      // left: steps still to go in this picture, this one included; what is pinned covers its way evenly in them
    const { R: r, X, Q, U, L } = this, m = e.head.elements, drag = Math.exp(-3.4 * h), q = 1 / left, lim = 5
    for (const l of this.locks) {
      const i0 = l.at * 3, ip = (l.at + l.pin) * 3, end = (l.at + l.n) * 3
      for (let i = i0; i < ip; i += 3) { v.set(r[i], r[i + 1], r[i + 2]).applyMatrix4(e.head); X[i] += (v.x - X[i]) * q; X[i + 1] += (v.y - X[i + 1]) * q; X[i + 2] += (v.z - X[i + 2]) * q }
      for (let i = ip; i < end; i += 3) {       // predict: momentum, gravity, wind, and a spring towards the styled shape relative to the node above
        Q[i] = X[i]; Q[i + 1] = X[i + 1]; Q[i + 2] = X[i + 2]
        const t = (i - ip) / Math.max(3, end - 3 - ip), om = (l.k[0] + (l.k[1] - l.k[0]) * Math.sqrt(t)) * h, s = om * om / (1 + om * om), gu = 1.3 * t * (1 + .6 * Math.sin(e.time * 3.1 + l.at))
        const x = X[i] + (U[i] * drag + e.wind.x * gu * h) * h, y = X[i + 1] + (U[i + 1] * drag + .62 * G * h) * h, z = X[i + 2] + (U[i + 2] * drag + e.wind.z * gu * h) * h, a = r[i] - r[i - 3], b = r[i + 1] - r[i - 2], c = r[i + 2] - r[i - 1]
        X[i] = x + (X[i - 3] + m[0] * a + m[4] * b + m[8] * c - x) * s; X[i + 1] = y + (X[i - 2] + m[1] * a + m[5] * b + m[9] * c - y) * s; X[i + 2] = z + (X[i - 1] + m[2] * a + m[6] * b + m[10] * c - z) * s
      }
      for (let it = 0; it < 4; it++) for (let i = ip; i < end; i += 3) {     // hair does not stretch: both ends share the correction, the last pass is exact from the root
        if (it === 2) hit(X, i, e.hair, .012)
        const dx = X[i] - X[i - 3], dy = X[i + 1] - X[i - 2], dz = X[i + 2] - X[i - 1], k = L[i / 3] / (Math.hypot(dx, dy, dz) || 1e-6) - 1, up = it < 3 && i > ip ? .5 : 0, dn = 1 - up
        X[i] += dx * k * dn; X[i + 1] += dy * k * dn; X[i + 2] += dz * k * dn; X[i - 3] -= dx * k * up; X[i - 2] -= dy * k * up; X[i - 1] -= dz * k * up
      }
      for (let i = ip; i < end; i++) U[i] = clamp((X[i] - Q[i]) / h, -lim, lim)
    }
  }
  draw(o, e) {
    const { X, O, K, S } = this, P = this.position.array, T = this.tang.array, N = this.normal.array; R.setFromMatrix4(e.head); const m = R.elements
    for (const l of this.locks) for (let j = 0; j < l.m; j++) {
      const f = j / S, i1 = Math.min(l.n - 2, f | 0), t = f - i1, b = (l.at + i1) * 3, a = i1 ? b - 3 : b, c = b + 3, d = i1 < l.n - 2 ? c + 3 : c, t2 = t * t, t3 = t2 * t
      const w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2, d0 = -1.5 * t2 + 2 * t - .5, d1 = 4.5 * t2 - 5 * t, d2 = -4.5 * t2 + 4 * t + .5, d3 = 1.5 * t2 - t
      const x = X[a] * w0 + X[b] * w1 + X[c] * w2 + X[d] * w3 - o.x, y = X[a + 1] * w0 + X[b + 1] * w1 + X[c + 1] * w2 + X[d + 1] * w3 - o.y, z = X[a + 2] * w0 + X[b + 2] * w1 + X[c + 2] * w2 + X[d + 2] * w3 - o.z
      let tx = X[a] * d0 + X[b] * d1 + X[c] * d2 + X[d] * d3, ty = X[a + 1] * d0 + X[b + 1] * d1 + X[c + 1] * d2 + X[d + 1] * d3, tz = X[a + 2] * d0 + X[b + 2] * d1 + X[c + 2] * d2 + X[d + 2] * d3, q = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= q; ty *= q; tz *= q
      const lx = O[b], ly = O[b + 1], lz = O[b + 2]; let nx = m[0] * lx + m[3] * ly + m[6] * lz, ny = m[1] * lx + m[4] * ly + m[7] * lz, nz = m[2] * lx + m[5] * ly + m[8] * lz; const sx0 = nx, sy0 = ny, sz0 = nz; q = nx * tx + ny * ty + nz * tz; nx -= q * tx; ny -= q * ty; nz -= q * tz; q = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= q; ny *= q; nz *= q
      const sx = ty * nz - tz * ny, sy = tz * nx - tx * nz, sz = tx * ny - ty * nx, u = j / (l.m - 1), w = l.w * (Math.min(1, (l.root ?? .06) + u * 4) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .42) / .58) ** 1.7)))
      for (let k = 0; k < K; k++) { const an = k / K * 2 * Math.PI, ca = Math.cos(an), sa = Math.sin(an) * l.flat, p = (l.v0 + j * K + k) * 3; P[p] = x + (sx * ca + nx * sa) * w; P[p + 1] = y + (sy * ca + ny * sa) * w; P[p + 2] = z + (sz * ca + nz * sa) * w
        const c2 = ca * .55, s2 = Math.sin(an); N[p] = sx * c2 + nx * s2 + sx0 * .5; N[p + 1] = sy * c2 + ny * s2 + sy0 * .5; N[p + 2] = sz * c2 + nz * s2 + sz0 * .5; T[p] = tx; T[p + 1] = ty; T[p + 2] = tz }
    }
    this.position.needsUpdate = this.normal.needsUpdate = this.tang.needsUpdate = true
  }
}

export class Cloth {
  /** a tube of fabric hung from the waist over a swinging hoop. More fabric than hoop (excess) is what makes real folds. */
  constructor(d, mat, trimMat, gemMat) {
    this.d = d; const tiers = [...d.tiers, ...(d.next || []).map(t => ({ ...t, set: 1 }))]; const K = d.cols, M = d.rows, n = K * M; this.X = new Float64Array(n * 3); this.O = new Float64Array(n * 3); this.U = new Float64Array(n * 3); this.sw = [0, 0, 0, 0]; this.lastW = null; this.S = new Float64Array(n * 3); this.ca = Array.from({ length: K }, (_, i) => Math.cos(i / K * 2 * Math.PI)); this.sa = Array.from({ length: K }, (_, i) => Math.sin(i / K * 2 * Math.PI))
    this.rad = Array.from({ length: M }, (_, j) => seg(d.rad, j / (M - 1)))
    // rest lengths come from the flat pattern, not from the pose
    const E = []; const slope = j => Math.hypot(d.len / (M - 1), this.rad[j + 1] - this.rad[j]), hoop = j => 2 * Math.PI * this.rad[j] * (1 + d.oval) / 2 * (j ? 1 + (d.excess - 1) * Math.min(1, j / 3) : 1) / K
    for (let j = 0; j < M; j++) for (let i = 0; i < K; i++) { const a = j * K + i, r = j * K + (i + 1) % K; if (j) E.push([a, r, hoop(j), .8], [a, j * K + (i + 2) % K, hoop(j) * 1.94, .06]); if (j < M - 1) { E.push([a, a + K, slope(j), 1]); const dg = Math.hypot(slope(j), (hoop(j) + hoop(j + 1)) / 2); E.push([a, r + K, dg, .18], [r, a + K, dg, .18]) } if (j < M - 2) E.push([a, a + 2 * K, slope(j) + slope(j + 1), .12]) }
    this.E = E.length; this.ea = new Uint16Array(E.map(e => e[0])); this.eb = new Uint16Array(E.map(e => e[1])); this.el = new Float64Array(E.map(e => e[2])); this.ek = new Float64Array(E.map(e => e[3]))
    // drawn surface: tiers sampled from the simulated sheet with smooth interpolation, plus gold piping on their edges
    const sideOf = (t, i, C) => { const u = i / C * t.petals + (t.phase || 0); return Math.abs(u - Math.floor(u) - .5) * 2 }, edge = (t, i, C) => t.v0 + (t.v1 - t.v0) * (1 - t.cut * sideOf(t, i, C) ** 2.2)      // where a petal ends
    this.meshes = []; this.tiers = tiers.map(({ v0, v1, lift = 0, c0, c1 = c0, petals = 0, cut = 0, phase = 0, trim, set = 0, rows: fine, ripple = .0045, drape = 0, puff = 0, gems }) => { const C = K * 3, rows = fine || Math.max(9, Math.round((v1 - v0) * 26)), g = new THREE.BufferGeometry(), I = []; const pos = new THREE.BufferAttribute(new Float32Array(C * rows * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(C * rows * 3), 3); for (const [k, a] of [['position', pos], ['normal', nor]]) g.setAttribute(k, a.setUsage(THREE.DynamicDrawUsage))
      const col = new Float32Array(C * rows * 3), pet = new Float32Array(C * rows * 2), a0 = new THREE.Color(c0), a1 = new THREE.Color(c1), c = new THREE.Color(), V0 = new Float32Array(C * rows)
      for (let j = 0; j < rows; j++) for (let i = 0; i < C; i++) { const t = j / (rows - 1), u = i / C * petals + phase, side = petals ? Math.abs(u - Math.floor(u) - .5) * 2 : 0, a = j * C + i   // petals: long in the middle, notched between
        V0[a] = v0 + (v1 - v0) * t * (1 - cut * side ** 2.2); const under = tiers.filter(o => (o.set || 0) === set).reduce((s, o) => { const gap = V0[a] - (o.petals && (o.lift || 0) > lift ? edge(o, i, C) : 9); return gap > -.02 ? Math.max(s, Math.exp(-Math.max(0, gap) / .055)) : s }, 0); c.copy(a0).lerp(a1, t * t).multiplyScalar((1 - .42 * side ** 5 * Math.min(1, t * 2)) * (1 - .40 * under)); c.g *= 1 - .12 * under; col.set([c.r, c.g, c.b], a * 3); pet.set([i / C + phase / (petals || 1), V0[a]], a * 2)
        if (j < rows - 1) { const r = j * C + (i + 1) % C; I.push(a, r, a + C, r, r + C, a + C) } }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pet', new THREE.BufferAttribute(pet, 2)); g.setIndex(I); const mesh = new THREE.Mesh(g, mat(petals, { set, v0, v1, cut, len: d.len, wide: 2 * Math.PI * seg(d.rad, v1) / (petals || 1) })); mesh.frustumCulled = false; this.meshes.push(mesh); mesh.userData = { set }; return { C, rows, lift, V0, pos, nor, trim, set, v1, ripple, drape, puff, petals, phase, gems, side: i => petals ? sideOf({ petals, phase }, i, C) : 0 } })
    for (const t of this.tiers) if (t.trim) { const g = new THREE.BufferGeometry(), I = [], Q = 5; t.tp = new THREE.BufferAttribute(new Float32Array(t.C * Q * 3), 3); t.tn = new THREE.BufferAttribute(new Float32Array(t.C * Q * 3), 3); g.setAttribute('position', t.tp.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', t.tn.setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < t.C; i++) for (let k = 0; k < Q; k++) { const a = i * Q + k, b = i * Q + (k + 1) % Q, c = (i + 1) % t.C * Q + k, e = (i + 1) % t.C * Q + (k + 1) % Q; I.push(a, b, c, b, e, c) } g.setIndex(I); const m = new THREE.Mesh(g, trimMat); m.frustumCulled = false; m.userData = { set: t.set, edge: t.v1 * .93 }; this.meshes.push(m) }
    // where a swag is gathered up, a little cluster of pearls holds it
    for (const t of this.tiers) if (t.gems && gemMat) { const n = t.petals * 3, b = new THREE.SphereGeometry(1, 14, 10); b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(1), 3)); t.gm = new THREE.InstancedMesh(b, gemMat, n); t.gm.frustumCulled = false; t.gm.userData = { set: t.set, edge: t.v1 * .7 }; this.meshes.push(t.gm) }
  }
  /** k: how far down the sheet the second design has replaced the first, 0..1 */
  show(on, k = 0) { this.k = k; for (const m of this.meshes) { const { set, edge } = m.userData; m.visible = on && (edge === undefined ? (set ? k > 0 : k < 1) : set ? k >= edge : k < edge) } }
  pin(j, i, e, out) { const { d } = this, a = i / d.cols * 2 * Math.PI, r = this.rad[j]; return out.set(Math.cos(a) * r, d.top - 1 - j / (d.rows - 1) * d.len, .012 + Math.sin(a) * r * d.oval - .012).applyMatrix4(e.waist) }
  reset(e) { const { d, X, U } = this; for (let j = 0; j < d.rows; j++) for (let i = 0; i < d.cols; i++) { this.pin(j, i, e, v); const k = (j * d.cols + i) * 3, w = .006 * Math.sin(i * 2.1) * Math.min(1, j / 3); X[k] = v.x + w * Math.cos(i); X[k + 1] = Math.max(v.y, e.floor); X[k + 2] = v.z + w * Math.sin(i) } U.fill(0); this.sw.fill(0); this.lastW = null }
  carry(o, turn, at) { bring(this.X, o, turn, at); if (this.lastW) { this.lastW[0] += o.x; this.lastW[1] += o.z } }
  step(h, e, left = 1) {      // left: steps still to go in this picture, this one included; what is pinned covers its way evenly in them
    const { d, X, O, U, E, ea, eb, el, ek } = this, K = d.cols, M = d.rows, drag = Math.exp(-1.5 * h), g = d.hoop === 1 ? e.grow : 1, w = this.sw
    v.set(0, d.top - 1, 0).applyMatrix4(e.waist); const wy = v.y, q = 1 / left; this.lastW ??= [v.x, v.z]; const mx = (v.x - this.lastW[0]) * q, mz = (v.z - this.lastW[1]) * q; this.lastW[0] += mx; this.lastW[1] += mz; const wx = this.lastW[0], wz = this.lastW[1]
    // the hoop is a pendulum: lags when she sets off, swings through when she stops
    const f = 6.2, z = .22; for (const [a, m] of [[0, mx], [1, mz]]) { w[a + 2] += (-f * f * w[a] - 2 * z * f * w[a + 2]) * h - m * .85; w[a] = clamp(w[a] + w[a + 2] * h, -.16, .16) }
    for (let i = 0; i < X.length; i += 3) { O[i] = X[i]; O[i + 1] = X[i + 1]; O[i + 2] = X[i + 2]
      if (i < K * 3) { this.pin(0, i / 3, e, v); X[i] += (v.x - X[i]) * q; X[i + 1] += (v.y - X[i + 1]) * q; X[i + 2] += (v.z - X[i + 2]) * q; continue }
      const t = i / X.length, gu = 1.5 * t * (1 + .8 * Math.sin(e.time * 2.3 + i * .021)); X[i] += (U[i] * drag + e.wind.x * gu * h) * h; X[i + 1] += (U[i + 1] * drag + G * h) * h; X[i + 2] += (U[i + 2] * drag + e.wind.z * gu * h) * h }
    const c = Math.cos(e.yaw), s = Math.sin(e.yaw)
    for (let it = 0; it < 6; it++) {
      for (let k = 0; k < E; k++) { const a = ea[k] * 3, b = eb[k] * 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, pa = a < K * 3 ? 0 : 1, pb = b < K * 3 ? 0 : 1; if (!(pa + pb)) continue; const m = (l - el[k] * g) / l * ek[k] / (pa + pb); X[a] += dx * m * pa; X[a + 1] += dy * m * pa; X[a + 2] += dz * m * pa; X[b] -= dx * m * pb; X[b + 1] -= dy * m * pb; X[b + 2] -= dz * m * pb }
      if (it % 2) for (let i = K * 3; i < X.length; i += 3) {       // stay outside hoop, legs and floor
        const dr = clamp((wy - X[i + 1]) / (d.len * g), 0, 1), cx = wx + w[0] * dr * dr * 1.4 + e.tilt[0] * dr * d.len * g, cz = wz + w[1] * dr * dr * 1.4 + e.tilt[1] * dr * d.len * g, rx = X[i] - cx, rz = X[i + 2] - cz, lx = c * rx - s * rz, lz = (s * rx + c * rz) / d.oval, r = seg(d.rad, dr) * d.hoop * g * (d.hoop === 1 ? .965 : 1), l = Math.hypot(lx, lz)
        if (l < r) { const k = r / (l || 1e-6); X[i] = cx + rx * k; X[i + 2] = cz + rz * k }
        // each column keeps to its own side of her: fabric that crossed the middle would otherwise be pushed out at the back and stay there
        const m = i / 3 % K, ax = this.ca[m], az = this.sa[m] * d.oval, px = X[i] - cx, pz = X[i + 2] - cz, dot = (c * px - s * pz) * ax + (s * px + c * pz) * this.sa[m] / d.oval, need = r * .8 - dot
        if (need > 0) { X[i] += (c * ax + s * az) * need; X[i + 2] += (c * az - s * ax) * need }
        if (d.hoop < 1) hit(X, i, e.legs, .012)
        const top = wy - (i / (K * 3) | 0) / (M - 1) * d.len * g * .72; if (X[i + 1] > top) X[i + 1] = top      // however hard she spins, a hem only lifts so far
        if (X[i + 1] < e.floor) { X[i + 1] = e.floor; X[i] += (O[i] - X[i]) * .25; X[i + 2] += (O[i + 2] - X[i + 2]) * .25 } }
    }
    const lim = 7; for (let i = K * 3; i < X.length; i++) U[i] = clamp((X[i] - O[i]) / h, -lim, lim)
  }
  draw(o) {
    const { d, X, S } = this, K = d.cols, M = d.rows
    for (let i = 0; i < X.length; i++) S[i] = X[i]
    for (const t of this.tiers) { if (t.set ? !(this.k > 0) : this.k >= 1) continue; const { C, rows, lift, V0, pos, nor, ripple, drape, puff } = t, P = pos.array, N = nor.array
      for (let j = 0; j < rows; j++) for (let i = 0; i < C; i++) {
        const a = j * C + i, y = clamp(V0[a], 0, 1) * (M - 1), r = Math.min(M - 2, y | 0), fy = y - r, c0 = i / 3 | 0, fx = i / 3 - c0; let x = 0, yy = 0, z = 0
        const a0 = cy(fx, 0), a1 = cy(fx, 1), a2 = cy(fx, 2), a3 = cy(fx, 3)
        for (let m = 0; m < 4; m++) { const rr = clamp(r + m - 1, 0, M - 1) * K, wy = cy(fy, m), p0 = (rr + (c0 + K - 1) % K) * 3, p1 = (rr + c0) * 3, p2 = (rr + (c0 + 1) % K) * 3, p3 = (rr + (c0 + 2) % K) * 3
          x += wy * (S[p0] * a0 + S[p1] * a1 + S[p2] * a2 + S[p3] * a3); yy += wy * (S[p0 + 1] * a0 + S[p1 + 1] * a1 + S[p2 + 1] * a2 + S[p3 + 1] * a3); z += wy * (S[p0 + 2] * a0 + S[p1 + 2] * a1 + S[p2 + 2] * a2 + S[p3 + 2] * a3) }
        P[a * 3] = x - o.x; P[a * 3 + 1] = yy - o.y; P[a * 3 + 2] = z - o.z }
      const norms = () => { for (let j = 0; j < rows; j++) for (let i = 0; i < C; i++) { const u = (j * C + (i + 1) % C) * 3, l = (j * C + (i + C - 1) % C) * 3, dn = (Math.min(rows - 1, j + 1) * C + i) * 3, up = (Math.max(0, j - 1) * C + i) * 3, ax = P[u] - P[l], ay = P[u + 1] - P[l + 1], az = P[u + 2] - P[l + 2], bx = P[dn] - P[up], by = P[dn + 1] - P[up + 1], bz = P[dn + 2] - P[up + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, q = 1 / (Math.hypot(x, y, z) || 1), k = (j * C + i) * 3; N[k] = x * q; N[k + 1] = y * q; N[k + 2] = z * q } }
      norms()
      for (let j = 0; j < rows; j++) { const f = j / (rows - 1); for (let i = 0; i < C; i++) { const k = (j * C + i) * 3, sd = drape ? t.side(i) : 0, l = lift * (.08 + .92 * f) + ripple * Math.min(1, f * 4 + .2) * Math.sin(i / C * Math.PI * 2 * 30) + (drape ? puff * Math.sin(Math.PI * Math.min(1, f * 1.04)) * (1 - sd * sd) + drape * Math.sin(f * f * Math.PI * 9) * Math.min(1, f * 3) * (1 - .55 * sd) : 0); P[k] += N[k] * l; P[k + 1] += N[k + 1] * l; P[k + 2] += N[k + 2] * l } }
      norms(); pos.needsUpdate = nor.needsUpdate = true
      if (t.tp) { const A = t.tp.array, B = t.tn.array, e = (rows - 1) * C; for (let i = 0; i < C; i++) { const k = (e + i) * 3, u = (e + (i + 1) % C) * 3, l = (e + (i + C - 1) % C) * 3; let tx = P[u] - P[l], ty = P[u + 1] - P[l + 1], tz = P[u + 2] - P[l + 2]; const q = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= q; ty *= q; tz *= q; const nx = N[k], ny = N[k + 1], nz = N[k + 2], bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx; for (let s = 0; s < 5; s++) { const c = Math.cos(s * 1.2566), n = Math.sin(s * 1.2566), p = (i * 5 + s) * 3; for (const [m, w0, w1] of [[0, nx, bx], [1, ny, by], [2, nz, bz]]) { const w = c * w0 + n * w1; A[p + m] = P[k + m] + w * .0028; B[p + m] = w } } } t.tp.needsUpdate = t.tn.needsUpdate = true }
      if (t.gm) { for (let n = 0; n < t.petals; n++) { const i = Math.round((n - t.phase + t.petals) % t.petals / t.petals * C) % C, k = ((rows - 1) * C + i) * 3, u = ((rows - 1) * C + (i + 1) % C) * 3; let tx = P[u] - P[k], tz = P[u + 2] - P[k + 2]; const q = 1 / (Math.hypot(tx, tz) || 1); tx *= q; tz *= q
        for (const [m, s, dy, r] of [[0, 0, 0, .0125], [1, -.0165, .006, .0075], [2, .0165, .006, .0075]]) t.gm.setMatrixAt(n * 3 + m, GEM.makeScale(r, r, r).setPosition(P[k] + N[k] * .008 + tx * s, P[k + 1] + dy + .004, P[k + 2] + N[k + 2] * .008 + tz * s)) } t.gm.instanceMatrix.needsUpdate = true } }
  }
}
const GEM = new THREE.Matrix4()
const cy = (t, m) => m === 0 ? ((2 - t) * t - 1) * t * .5 : m === 1 ? ((3 * t - 5) * t * t + 2) * .5 : m === 2 ? ((4 - 3 * t) * t + 1) * t * .5 : (t - 1) * t * t * .5
