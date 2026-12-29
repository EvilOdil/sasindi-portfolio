// Sasindi as a fairy. Blender supplies body, bodice and hands; head, hair, wings and frock are built here because they move.
// Frame: metres, y up, facing -z, so her left is -x. Head-local units below are centimetres (times CM), y = 0 at the chin.
import * as THREE from 'three'
import faceOpen from './face-open.svg?raw'
import faceShut from './face-shut.svg?raw'
import { createWings } from './wings.js'
import { createWand, GRIP } from './wand.js'
import { Strands, Cloth } from './physics.js'

const { lerp, smoothstep: sst } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), CM = .0112
const SKIN = '#d79a72', HAIR = '#4d2b1b'
let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647 }

// ---- soft storybook shading: a warm glow creeps round every edge, as if lit from behind
const soft = (color, { glow = .5, tint = '#ffd9a0', frag = '', head = '', vert = '', vhead = '', sss = 0, post = '', ...o } = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .62, ...o }); m.onBeforeCompile = s => {
  s.uniforms.uGlow = { value: new THREE.Color(tint).multiplyScalar(glow) }; s.uniforms.uT = clock; s.uniforms.uDress = dressed; s.uniforms.uBare = bare
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vhead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow;uniform float uT;' + head).replace('#include <color_fragment>', '#include <color_fragment>\n' + frag).replace('#include <opaque_fragment>', `float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));${sss ? 'float lm=dot(outgoingLight,vec3(.33));outgoingLight*=mix(vec3(1.16,.90,.82),vec3(1.),smoothstep(.02,.42,lm));' : ''}${post}outgoingLight+=uGlow*pow(fr,3.)*(.35+diffuseColor.rgb);\n#include <opaque_fragment>`) }
  m.customProgramCacheKey = () => frag + vert + sss + post; return m }
const clock = { value: 0 }, dressed = { value: new THREE.Vector3() }      // dressed: seed pearls along the hems from the projects on, gold sprigs with the gown; both 0..1, set with the belt. z: how far down the skirt the terrace gown has come, 0..1
const bare = { value: new THREE.Vector3(1, 1, 1) }

// ---- head: half width, front depth and back depth by height
const cur = (T, y) => { let i = 1; while (i < T.length - 1 && T[i][0] < y) i++; const [a, b] = [T[i - 1], T[i]], [p, q] = [T[Math.max(0, i - 2)], T[Math.min(T.length - 1, i + 1)]], h = b[0] - a[0], t = THREE.MathUtils.clamp((y - a[0]) / h, 0, 1), m0 = (b[1] - p[1]) / (b[0] - p[0] || 1) * h, m1 = (q[1] - a[1]) / (q[0] - a[0] || 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * m1 }
const WID = [[0, .05], [.22, 1.66], [.6, 2.75], [1.8, 4.8], [3.4, 6.75], [5, 8.12], [7, 9.05], [9, 9.4], [11, 9.54], [14, 9.7], [17, 9.4], [20, 8.1], [22.5, 5.7], [24, 3.1], [24.7, 0]]
const FRO = [[0, 6.3], [.22, 7.5], [.6, 8.0], [1.8, 8.5], [3.4, 8.6], [5, 8.8], [7, 8.9], [9, 8.7], [11, 8.8], [14, 9.4], [17, 9.2], [20, 7.9], [22.5, 5.6], [24, 3.1], [24.7, 0]]
const BAK = [[0, -6.2], [.22, -5.2], [.6, -4.4], [1.8, -1.5], [3.4, 2.6], [5, 6], [7, 8.6], [9, 9.8], [11, 10.5], [14, 10.8], [17, 10.4], [20, 8.8], [22.5, 6], [24, 3.2], [24.7, 0]]
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))
// point over the scalp: q = angle from the front (+ towards her right), y = height, off = lift
const on = (q, y, off = 0) => { const yy = THREE.MathUtils.clamp(y, 5, 24.6), w = cur(WID, yy), f = cur(FRO, yy), b = cur(BAK, yy), up = Math.max(0, (yy - 16) / 8.7) ** 1.5; const x = Math.sin(q), z = Math.cos(q), k = off * (1 - .45 * up); return V(x * (w + k), y + off * up, -((f - b) / 2 + z * ((f + b) / 2 + k))) }

function headMesh(tex) {
  const nu = 96, nv = 88, P = [], T = [], I = [], pw = (v, e) => Math.sign(v) * Math.abs(v) ** e
  for (let j = 0; j <= nv; j++) { const s = j / nv, y = 24.7 * (.5 - .5 * Math.cos(Math.PI * s)), w = Math.max(.01, cur(WID, y)), f = cur(FRO, y), b = cur(BAK, y)
    for (let i = 0; i <= nu; i++) { const q = i / nu * 2 * Math.PI, x = w * pw(Math.sin(q), .94), c = Math.cos(q), ax = Math.abs(x); let z = (f - b) / 2 + pw(c, .94) * (f + b) / 2
      if (c > 0) z += 1.15 * bump(x, y, 0, 6.5, .85, y > 6.5 ? 1.5 : .75) + .28 * bump(ax, y, .85, 6.25, .5, .5)      // button nose
        + .34 * bump(ax, y, .55, 4.45, 1.25, .42) + .34 * bump(x, y, 0, 3.42, 1.7, .48) - .22 * bump(x, y, 0, 3.92, 1.9, .16)      // full lips
        + .45 * bump(ax, y, 5.4, 5.9, 2, 1.7) - .30 * bump(ax, y, 3.9, 9.9, 1.9, 1.9) + .22 * bump(ax, y, 3.9, 13.4, 2.6, .9) + .25 * bump(x, y, 0, 1.2, 1.5, .9)      // cheeks, eye hollows, brow, chin
      P.push(x * CM, y * CM, -z * CM); T.push(...(c > .02 ? [.5 - x / 20, y / 20] : [.01, .3])) } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals()
  const N = g.attributes.normal, n = V(); for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; n.fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z) }
  return new THREE.Mesh(g, soft('#fff', { map: tex, roughness: .5, glow: .55, sss: 1 }))
}
// ---- hair: combed up from the hairline along the scalp into a knot at the crown
const HL = [[0, 18.9], [.35, 18.7], [.7, 16.6], [1.0, 13.0], [1.16, 10.0], [1.28, 9.6], [1.40, 11.3], [1.62, 11.4], [1.80, 9.9], [2.0, 7.4], [2.2, 5.0], [2.45, 2.7], [2.8, 1.1], [Math.PI, .7]], hairline = q => cur(HL, Math.abs(q))
const MIDH = V(0, 12, .6), KNOT = V(.3, 23.9, 6.2)
const scalp = d => {     // distance from MIDH to the head's surface in direction d
  let a = 3, b = 16; for (let i = 0; i < 18; i++) { const r = (a + b) / 2, x = MIDH.x + d.x * r, y = MIDH.y + d.y * r, z = -(MIDH.z + d.z * r), w = cur(WID, y), f = cur(FRO, y), k = cur(BAK, y); if (y < 24.7 && y > 0 && (x / w) ** 2 + ((z - (f - k) / 2) / ((f + k) / 2)) ** 2 < 1) a = r; else b = r } return a }
const KD = KNOT.clone().sub(MIDH).normalize()
/** at the back the hair is swept round in a soft curve on its way up, not combed straight like the ribs of a shell */
const sweep = (q, s) => { const t = q + .46 * sst(Math.abs(q), 1.45, 2.5) * Math.sin(Math.PI * Math.min(1, s * 1.08)) ; return t > Math.PI ? t - 2 * Math.PI : t }
/** and lies a little fuller there */
const full = (q, s) => .65 * sst(Math.abs(q), 1.5, 2.4) * Math.sin(Math.PI * Math.min(1, s)) ** .8
/** point on the comb line that starts at angle q of the hairline: s 0 = hairline, 1 = knot */
function comb(q, s, lift) { const y = Math.max(5, hairline(q)), a = on(q, y).sub(MIDH); a.y += hairline(q) - y; a.normalize(); const an = a.angleTo(KD), d = a.multiplyScalar(Math.sin((1 - s) * an)).addScaledVector(KD, Math.sin(s * an)).normalize(); return MIDH.clone().addScaledVector(d, scalp(d) + lift) }
const wob = (q, s) => Math.sin(q * 13 + s * 1.5) * .5 + Math.sin(q * 29 + 1.7 - s * 2) * .32 + Math.sin(q * 47 + .6) * .18      // uneven handfuls
function capMesh(mat) {
  const nu = 288, nv = 40, P = [], H = [], T = [], I = [], at = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = i / nu * 2 * Math.PI - Math.PI, s = (j / nv) ** 1.15, w = wob(q, s), body = Math.sin(Math.min(1, s * 1.9) * Math.PI / 2), p = comb(sweep(q, s), s * .985, .12 + body * (.72 + .24 * w * (1 - .7 * sst(Math.abs(q), 1.4, 2.2))) + full(q, s)); at.push(p); P.push(p.x * CM, p.y * CM, p.z * CM); H.push(q * .085 * (1 - .15 * s), s * .2, 0, (.72 + .28 * sst(w, -.7, .1)) * lerp(1, .45, sst(s, .8, 1))) }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = at[Math.min(nv, j + 1) * (nu + 1) + i], b = at[Math.max(0, j - 1) * (nu + 1) + i], t = a.clone().sub(b).normalize(); T.push(t.x, t.y, t.z) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('hair', new THREE.Float32BufferAttribute(H, 4)); g.setAttribute('tang', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, mat)
}

// ---- the locks. Each: centre line, nodes glued to the head (pin), springiness root -> tip, half width. `pts` in cm.
const BUN = V(.5, 27.9, 7.0), AX = V(.10, .90, .42).normalize(), BU = V(1, 0, 0).cross(AX).normalize(), BW = AX.clone().cross(BU)
const inBun = (a, polar, r) => BUN.clone().addScaledVector(AX, Math.cos(polar) * r * .86).addScaledVector(BU, Math.sin(polar) * Math.cos(a) * r).addScaledVector(BW, Math.sin(polar) * Math.sin(a) * r)
function hairLocks() {
  const up = [], bun = [], free = [], mid = BUN.clone().multiplyScalar(CM), push = (L, pts, o) => L.push({ pts: pts.map(p => p.clone().multiplyScalar(CM)), n: 9, pin: 9, k: [60, 40], w: .010, flat: .4, id: rnd(0, 400) | 0, ...o })
  /** a tuft: several fine locks that share a root and part towards the tips */
  const tuft = (L, pts, n, w, spread, o) => { for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-.5, .5), rnd(-1, 1)), cut = rnd(0, .16) * (i > 0), P = pts.map((p, j) => p.clone().addScaledVector(d, spread * (j / (pts.length - 1)) ** 1.4)); if (cut) P[P.length - 1].lerp(P[P.length - 2], cut * 3); push(L, P, { w: w * (i ? rnd(.38, .8) : 1), ...o }) } }
  // handfuls lying over the combed surface, so it has depth and a little disorder
  for (let i = 0; i < 54; i++) { const q = (i + rnd(.1, .9)) / 54 * 2 * Math.PI - Math.PI, j = rnd(-.10, .10), h = rnd(.05, .5), a = rnd(.03, .22), w = rnd(.0045, .0105); if (Math.abs(q) < 1.5) push(up, [comb(q, a, .25), comb(q + j * .3, lerp(a, 1, .25), .95 + h * .5), comb(q + j, lerp(a, 1, .55), 1.0 + h), comb(q + j * .6, lerp(a, 1, .82), .95 + h), comb(q, 1, .7)], { w, n: 10, pin: 10, flat: .22, root: 0 }) }
  // at the back they are many, fine and close, start out of sight at the nape and follow the sweep
  for (let i = 0; i < 90; i++) { const q = lerp(1.45, 2 * Math.PI - 1.45, (i + rnd(.1, .9)) / 90), g = q > Math.PI ? q - 2 * Math.PI : q, j = rnd(-.025, .025), h = rnd(0, .16), a = rnd(.05, .5), at = (t, l) => { const s = lerp(a, 1, t), k = sweep(g, s) + j * Math.sin(Math.PI * t); return comb(k > Math.PI ? k - 2 * Math.PI : k < -Math.PI ? k + 2 * Math.PI : k, s, l + full(g, s)) }; push(up, [at(0, .55), at(.2, .82 + h * .5), at(.4, .86 + h), at(.6, .86 + h), at(.8, .84 + h), at(1, .7)], { w: rnd(.0040, .0072), n: 14, pin: 14, flat: .26, root: 0 }) }
  // baby hairs along the forehead and temples
  for (let i = 0; i < 60; i++) { const q = rnd(-1.15, 1.15), t = (rnd(.04, .16)) * (Math.sign(q) || 1), d = rnd(.010, .030); push(up, [comb(q, .10, .7), comb(q + t * .25, .035, .75), comb(q + t * .65, -d * .6, .5), comb(q + t, -d, .3), comb(q + t * 1.35, -d * .5, .35)], { w: rnd(.0003, .0006), n: 9, pin: 9, flat: .8, shade: 1.5 }) }
  // the bun: broad locks wound the same way round, each layer riding on the last
  for (const [n, r, p0, p1, turn, w, shade] of [[8, 4.5, 2.35, 1.0, 3.6, .0150, .62], [9, 5.25, 2.25, .72, 3.9, .0140, .86], [8, 5.7, 1.95, .22, 4.6, .0125, 1], [5, 5.5, 1.05, .04, 4.2, .0125, .95]])
    for (let i = 0; i < n; i++) { const a0 = i / n * 2 * Math.PI + rnd(-.2, .2), rr = r + rnd(-.25, .35), pa = p0 + rnd(-.12, .12), pb = p1 + rnd(-.12, .2), P = []; for (let j = 0; j < 9; j++) { const t = j / 8; P.push(inBun(a0 + turn * t, lerp(pa, pb, t ** .85), (rr + .35 * Math.sin(t * 7 + i * 2)) * (1 - .30 * (2 * t - 1) ** 8))) } push(bun, P, { n: 12, pin: 12, w: w * rnd(.8, 1.15), flat: .46, mid, shade, tuck: 1, root: .4 }) }
  // loops pulled loose, out of step with the winding
  for (let i = 0; i < 9; i++) { const a0 = i / 9 * 6.283 + rnd(-.3, .3), p = rnd(.7, 1.7), out = rnd(6.3, 7.3), s = rnd(1.1, 1.9) * (i % 3 ? 1 : -1), tilt = rnd(-.5, .5); push(bun, [0, .2, .5, .8, 1].map(t => inBun(a0 + s * t, p + tilt * (t - .5) * 2, lerp(4.6, out, Math.sin(t * Math.PI) ** .8))), { n: 12, pin: 12, w: rnd(.0055, .0095), flat: .42, mid, tuck: 1 }) }
  // the wrap at its foot
  for (let i = 0; i < 3; i++) push(bun, [...Array(9)].map((_, j) => { const a = i * 2.1 + j / 8 * 5.2; return KNOT.clone().addScaledVector(AX, .55 + .5 * i + .25 * Math.sin(a * 2)).addScaledVector(BU, Math.cos(a) * (3.7 + .2 * i)).addScaledVector(BW, Math.sin(a) * (3.7 + .2 * i)) }), { n: 14, pin: 14, w: .0095, flat: .5, mid: KNOT.clone().multiplyScalar(CM), shade: .8, tuck: 1 })
  // ends that slipped out: soft curls, and hair-fine flyaways
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rnd(-.3, .3), p = rnd(.35, 1.75), c = rnd(.35, .75) * (i % 2 ? 1 : -1); tuft(bun, [inBun(a, p, 4.9), inBun(a + c * .5, p - .05, 6.3), inBun(a + c * 1.1, p + .12, 7.2), inBun(a + c * 1.7, p + .42, 7.4), inBun(a + c * 2.1, p + .75, 6.9)], 3, .0034, .7, { n: 10, pin: 10, flat: .5, mid }) }
  for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), p = rnd(.45, 1.9), c = rnd(-1, 1), o = rnd(6.3, 7.9); push(bun, [inBun(a, p, 5.2), inBun(a + c * .35, p, lerp(5.2, o, .7)), inBun(a + c * .8, p + .1, o), inBun(a + c * 1.3, p + rnd(.2, .5), o - rnd(-.2, .6))], { n: 8, pin: 8, w: rnd(.0005, .0011), flat: .8, mid }) }
  for (let i = 0; i < 40; i++) { const q = rnd(-3, 3), a = rnd(.1, .5), j = rnd(-.3, .3), h = rnd(1.5, 2.4); push(up, [comb(q, a, .8), comb(q + j * .5, a + .18, h), comb(q + j, a + .4, h * rnd(.7, 1.1))], { n: 7, pin: 7, w: rnd(.0004, .0009), flat: .8 }) }
  // curtain bangs: parted in the middle, lifted at the root, short over the forehead and longer towards the cheekbones, the ends turned out. They keep their shape down to the brow; only the ends swing.
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 8, q = lerp(.56, 1.2, u) + rnd(-.02, .02), y = lerp(13.6, 6.4, u ** 1.1) + rnd(-.3, .3), at = t => on(s * (.03 + (q - .03) * t ** .8), 19.2 - (19.2 - y) * t ** 1.6, 1.15 + .5 * Math.sin(Math.PI * t) + .25 * (i % 2))
    tuft(free, [comb(s * (.05 + .16 * u), .30, .6), comb(s * (.04 + .12 * u), .13, 1.5), at(.16), at(.36), at(.56), at(.78), at(1), on(s * (q + .15), y - 1.3, 2.1)], 4, lerp(.0066, .0088, u), .55, { n: 14, pin: 8, k: [90, 45], flat: .3 }) }
  // shorter pieces from the hairline at the temples lie under them, so no skin shows between the bangs and the combed hair
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const q0 = lerp(.22, 1.0, i / 7), h0 = hairline(q0), q1 = lerp(.98, 1.24, i / 7), y1 = lerp(10.4, 7.6, i / 7), at = (t, l) => on(s * lerp(q0, q1, t ** .85), lerp(h0, y1, t ** 1.2), l)
    tuft(free, [comb(s * q0, .22, .6), comb(s * q0, .06, .95), at(.3, 1.0), at(.65, 1.0), at(1, .95)], 3, .0082, .35, { n: 10, pin: 7, k: [90, 50], flat: .24, shade: .85 }) }
  // two soft strands in front of the ears: they end at the chin, with a small curve inwards
  for (const s of [-1, 1]) for (const [q, x, e, n, w, a] of [[1.14, 9.5, .3, 4, .0056, .7], [1.24, 10.0, 1.9, 3, .0042, .45]]) tuft(free, [comb(s * q, .30, .7), comb(s * q, .15, 1.2), V(s * (x + .4), 9.6, -3.3), ...[.25, .45, .63, .82, 1].map(t => V(s * (x + .3 - .5 * t + a * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 2.1 * t ** 5), 9.6 - (9.6 - e) * t, -3.2 - .5 * Math.sin(Math.PI * t) - .5 * t ** 4))], n, w, .55, { n: 15, pin: 4, k: [60, 36], flat: .42 })
  return { up, bun, free }
}
// strand-by-strand colour, and the two sliding highlights real hair has (Kajiya-Kay): a pale one off the surface, an amber one from inside
const hairMat = edge => soft(HAIR, { roughness: .85, glow: edge ? .32 : .06, tint: '#ff9d50', side: edge ? THREE.DoubleSide : THREE.FrontSide, vhead: 'attribute vec4 hair;attribute vec3 tang;varying vec4 vH;varying vec3 vT;', vert: 'vH=hair;vT=normalMatrix*tang;',
  head: 'varying vec4 vH;varying vec3 vT;float h1(float n){return fract(sin(n*127.1)*43758.5);}float ns(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}float strand(float x,float f){return mix(ns(x*f),.5,smoothstep(.25,.9,fwidth(x*f)));}float gS;',
  frag: 'float ax=vH.x*1000.+vH.z*31.+.5*sin(vH.y*38.+vH.z);gS=.42*strand(ax,.45)+.33*strand(ax+7.,1.3)+.25*strand(ax+19.,3.6);' + (edge ? 'if(vH.y<.0085&&strand(ax,1.1)*.0085>vH.y+.0012)discard;' : '') + 'diffuseColor.rgb*=(.50+.95*gS)*mix(.80,1.22,h1(floor(vH.z)+3.));diffuseColor.rgb*=pow(vec3(max(vH.w,.02)),vec3(.95,1.15,1.3));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.18,1.05),smoothstep(.05,.2,vH.y));' + (edge ? 'diffuseColor.rgb=mix(vec3(.68,.33,.17),diffuseColor.rgb,smoothstep(.001,.024,vH.y+.016*(strand(ax,2.3)-.5)));' : ''),      // it grows out of the skin softly, without a cut edge
  post: `vec3 hV=normalize(vViewPosition),hN=normalize(normal),hT=normalize(vT+vec3(1e-5)),spec=vec3(0.);
#if NUM_DIR_LIGHTS > 0
for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 L=directionalLights[i].direction,H=normalize(L+hV);float a=dot(normalize(hT+hN*(.10+(gS-.5)*.55)),H),b=dot(normalize(hT-hN*(.16-(gS-.5)*.7)),H),lit=smoothstep(-.15,.55,dot(hN,L));spec+=directionalLights[i].color*lit*(vec3(1.,.84,.66)*.038*pow(max(0.,1.-a*a),70.)+vec3(1.,.42,.16)*.050*pow(max(0.,1.-b*b),16.));}
#endif
outgoingLight+=spec*max(vH.w,0.)*(.35+1.3*gS);${edge ? '' : 'float turned=smoothstep(.05,.45,abs(dot(hN,hV)));outgoingLight=min(outgoingLight,vec3(.62,.36,.22))*mix(.35,1.,turned);'}` })      // the thin edge of a lock stays dark: lit, it would sparkle from afar

// ---- the frock: layered petals over a plain underskirt, day length and ballroom length
const GOLD = '#ffb81f', LEMON = '#ffe27a', AMBER = '#f79a12'
const DAY = { rows: 11, cols: 54, len: .60, top: 1.05, excess: 1.12, hoop: .86, oval: .86, rad: [[0, .087], [.12, .150], [.5, .27], [1, .335]],
  tiers: [{ v0: 0, v1: .84, lift: -.004, c0: AMBER, c1: GOLD }, { v0: 0, v1: 1, lift: .008, c0: GOLD, c1: LEMON, petals: 10, cut: .34, trim: true }, { v0: 0, v1: .70, lift: .022, c0: AMBER, c1: LEMON, petals: 10, cut: .42, phase: .5, trim: true }] }
const GOWN = { rows: 15, cols: 60, len: 1.10, top: 1.05, excess: 1.10, hoop: 1, oval: .86, rad: [[0, .087], [.06, .150], [.2, .30], [.45, .45], [.75, .56], [1, .64]],
  tiers: [{ v0: 0, v1: .93, lift: -.004, c0: AMBER, c1: GOLD }, { v0: .30, v1: 1, lift: .010, c0: GOLD, c1: LEMON, petals: 12, cut: .30, trim: true }, { v0: .1, v1: .72, lift: .026, c0: AMBER, c1: LEMON, petals: 12, cut: .34, phase: .5, trim: true }, { v0: 0, v1: .42, lift: .040, c0: AMBER, c1: LEMON, petals: 12, cut: .42, trim: true }],
  // and for the terrace, on the same sheet of cloth: a plain satin bell, and over it one overskirt in six soft swags, gathered up with pearls
  next: [{ v0: 0, v1: 1, lift: -.002, c0: '#f7bb48', c1: '#fbdc92', rows: 28, ripple: .0016, trim: true }, { v0: 0, v1: .54, lift: .014, c0: '#f9c454', c1: '#fde7ae', petals: 6, cut: .24, rows: 40, ripple: 0, drape: .0022, puff: .022, trim: true, gems: true }] }
const SPARK = 'vec2 gp=vPet*vec2(230.,80.),gc=floor(gp);float hh=fract(sin(dot(gc,vec2(12.98,78.23)))*43758.5),dt=smoothstep(.32,.05,length(fract(gp)-.5));'
// stitched into each petal, faintly: seed pearls a finger's width inside its hem, and a sprig with paired leaves up its middle. `side` is 0 in the middle of a petal and 1 between two; lengths are in metres.
const STITCH = ({ v0, v1, cut, len, wide }) => { const n = x => x.toFixed(4), drop = cut * (v1 - v0) * len; return `if(uDress.x>.01){float sd=ap*2.,hd=(${n(v0)}+${n(v1 - v0)}*(1.-${n(cut)}*pow(sd,2.2))-vPet.y)*${n(len)},sl=${n(2.2 * drop / (wide / 2))}*pow(sd,1.2),
  cs=1./sqrt(1.+sl*sl),dd=hd*cs-.013,al=length(vec2(ap*${n(wide)},${n(drop)}*pow(sd,2.2)))+hd*sl*cs,q=(fract(al/.0135)-.5)*.0135,rr=length(vec2(q,dd)),aa=max(fwidth(dd),.0002);
  float bead=smoothstep(.0029+aa,.0029-aa*.5,rr)*smoothstep(1.,.93,sd)*min(1.,.0032/aa);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.86)*(1.-.25*smoothstep(0.,.0029,rr)),bead*.85*uDress.x);
  float up=(${n(v1)}-vPet.y)*${n(len)}-.035,x=pf*${n(wide)},px=max(fwidth(x),.0002),fade=smoothstep(0.,.02,up)*smoothstep(.17,.07,up),k=fract(up/.024),ax=abs(x)-.0035-k*.011;
  float stem=smoothstep(.0008+px,.0008,abs(x)),leaf=smoothstep(.0011+px,.0011,abs(ax))*step(.12,k)*step(k,.86);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.47,.10),max(stem,leaf)*fade*.45*min(1.,.0024/px)*uDress.y);}` }
// soft cloth, for the terrace gown and its sleeves: fine uneven gathers running down it, a faint weave, and light that sinks in instead of shining back. `u` goes round, `d` goes down, in folds
const CLOTH = (u, d) => `{float a=${u},b=${d},g1=sin(a*6.283+1.7*sin(a*1.9)+.5*sin(b*3.1)),g2=sin(a*15.1+2.1*sin(a*2.7+1.)+.8*sin(b*4.3+a)),g3=sin(a*33.+1.4*sin(a*5.));float fd=.5+.5*(g1*.45+g2*.35+g3*.20);diffuseColor.rgb*=mix(vec3(.80,.74,.62),vec3(1.05,1.04,1.02),smoothstep(.12,.80,fd));diffuseColor.rgb*=.975+.025*sin(a*190.)*sin(b*160.);}`
const SOFT = 'outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.42+.75*dot(outgoingLight,vec3(.3,.5,.2))),.45);'
const petalMat = (petals, tier) => soft('#fff', { vertexColors: true, side: THREE.DoubleSide, roughness: tier.set ? .92 : .5, glow: tier.set ? .30 : .55, tint: '#fff0a0', vhead: 'attribute vec2 pet;varying vec2 vPet;', vert: 'vPet=pet;', head: 'varying vec2 vPet;uniform vec3 uDress;',
  // the change runs down the skirt as a line of golden light: above it the new gown, below it still the old one
  post: (tier.set ? SOFT : '') + 'float ln=vPet.y-uDress.z;outgoingLight+=vec3(1.,.74,.30)*exp(-abs(ln)*38.)*1.5*step(.001,uDress.z)*step(uDress.z,.999);',
  frag: `if(vPet.y${tier.set ? '>' : '<'}uDress.z)discard;` + SPARK + (tier.set ? CLOTH('vPet.x*22.', 'vPet.y*4.') : '') + (tier.set ? petals ? `float pf=fract(vPet.x*${petals}.)-.5,ap=abs(pf),dq=vPet.y/(${tier.v1.toFixed(3)}*(1.-${tier.cut.toFixed(3)}*pow(ap*2.,2.2)));float dw=dq*dq*24.+.9*sin(vPet.x*31.)+.7*sin(vPet.x*13.+dq*3.);diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.78,.66),pow(.5+.5*sin(dw),2.)*smoothstep(.15,.6,dq)*(.35+.65*ap*2.));` + STITCH(tier).replace('*uDress.y);}', '*0.);}') : '' : petals ? `float pf=fract(vPet.x*${petals}.)-.5,ap=abs(pf),sv=fract(ap*4.5-vPet.y*7.)-.5;diffuseColor.rgb*=1.-.20*exp(-pf*pf*3500.)-.11*exp(-sv*sv*130.)*smoothstep(.03,.07,ap)*smoothstep(.47,.38,ap);` + STITCH(tier) : '') + 'diffuseColor.rgb*=.96+.04*sin(vPet.x*600.);diffuseColor.rgb+=vec3(1.,.85,.45)*step(.955,hh)*dt*(.3+1.3*pow(.5+.5*sin(uT*2.6+hh*900.),6.));' })

// ---- fairy dust she leaves behind
const DUST = 90
function dustPoints(DUST, wane = 0) {      // wane: how much smaller a grain gets over its life, 0..1
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('life', new THREE.BufferAttribute(new Float32Array(DUST * 2), 2).setUsage(THREE.DynamicDrawUsage))
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 800 }, uT: clock, uWane: { value: wane } }, vertexShader: 'attribute vec2 life;uniform float uPx,uT,uWane;varying float vA;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vA=sin(3.1416*clamp(life.x,0.,1.))*(.55+.45*sin(uT*9.+life.y*40.));gl_Position=projectionMatrix*m;gl_PointSize=uPx*(.035+.05*life.y)*(1.-uWane*clamp(life.x,0.,1.))/max(-m.z,.4);}', fragmentShader: 'varying float vA;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-length(q)),x=.018/(q.x*q.y+.018)*s*s+s*s*s*.8;gl_FragColor=vec4(vec3(1.,.84,.48)*x*vA*1.5,1.);}' }))
  p.frustumCulled = false; p.renderOrder = 4; p.onBeforeRender = r => { p.material.uniforms.uPx.value = r.domElement.height }; return p
}

// ---- the belt grows up with her too: the model's cloth sash with its yellow flower until the projects, there one thin row of pearls instead, and with the gown a fuller row, a little larger towards the front, with seed pearls in the gaps.
function pearlBelt(her, torso, MAT, toHer) {
  const MID = 1.057, swaps = [], N = 72, around = (x, z) => ((Math.atan2(x, -z) / (2 * Math.PI) + 1) % 1) * N, R = new Float32Array(N), parts = her.children.filter(o => o.isSkinnedMesh && [MAT.dress, MAT.trim, MAT.pearl].includes(o.material)), v = V()
  // how far out the sash reaches, all the way round; under the flower, which sits to her left, it is taken from the other side
  for (const o of parts) { const g = o.geometry.attributes.position; for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i); if (Math.abs(v.y - MID) < .014) { const k = Math.round(around(v.x, v.z)) % N; R[k] = Math.max(R[k], Math.hypot(v.x, v.z)) } } }
  for (let k = 1; k < 15; k++) { const m = N - k, least = Math.min(R[k], R[m]) || Math.max(R[k], R[m]); R[k] = R[m] = least } R[0] = Math.min(R[0], (R[1] + R[N - 1]) / 2 + .001)
  const reach = a => { const i = Math.floor(a), t = a - i; return R[(i + N) % N] * (1 - t) + R[(i + 1) % N] * t }
  // the flower is made of small loose pieces: drop every piece that lies wholly in that spot. Corners at the same place belong together.
  for (const o of parts) { const g = o.geometry, at = g.attributes.position, I = g.index.array, seen = new Map(), up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (let i = 0; i < at.count; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map(x => Math.round(x * 2e4)).join(); up[i] = i; if (seen.has(key)) up[i] = seen.get(key); else seen.set(key, i) }
    for (let i = 0; i < I.length; i += 3) { up[root(I[i + 1])] = root(I[i]); up[root(I[i + 2])] = root(I[i]) }
    const stays = new Set(); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); const a = around(v.x, v.z); if (Math.min(a, N - a) > 14 || Math.abs(v.y - MID) > .05) stays.add(root(i)) }
    const keep = []; for (let i = 0; i < I.length; i += 3) if (stays.has(root(I[i]))) keep.push(I[i], I[i + 1], I[i + 2]); if (keep.length < I.length) swaps.push({ g, index: [g.index, new THREE.BufferAttribute(new I.constructor(keep), 1)] }) }
  // its shadow was painted onto the sash as well: colour that spot like the same spot on her other side
  for (const o of parts) { const g = o.geometry, at = g.attributes.position, was = g.attributes.color, c = was?.clone(), spot = [], other = []; if (!c) continue
    for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); const a = around(v.x, v.z); if (Math.abs(v.y - MID) < .06) { if (a > N - 15) (v.x < 0 ? spot : other).push(i); else if (a < 15) (v.x < 0 ? spot : other).push(i) } }
    for (const i of spot) { let near = -1, gap = 1e-4; const x = -at.getX(i), y = at.getY(i), z = at.getZ(i); for (const k of other) { const d = (at.getX(k) - x) ** 2 + (at.getY(k) - y) ** 2 + (at.getZ(k) - z) ** 2; if (d < gap) { gap = d; near = k } } if (near >= 0) c.setXYZ(i, was.getX(near), was.getY(near), was.getZ(near)) }
    swaps.push({ g, color: [was, c] }) }
  const row = (size, seeds) => { const beads = []; let a = 0; while (a < 2 * Math.PI) { const r = size(Math.max(0, Math.cos(a)) ** 3), step = 2 * r * 1.22 / reach(a / (2 * Math.PI) * N); beads.push([a, 0, r]); if (seeds) for (const s of [-1, 1]) beads.push([a + step / 2, s * (r + .0024), .0013]); a += step } return beads }
  const ball = new THREE.SphereGeometry(1, 12, 9); ball.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ball.attributes.position.count * 3).fill(1), 3))
  const M = new THREE.Matrix4(), toTorso = torso.matrixWorld.clone().invert().multiply(toHer.clone().invert())
  const rows = [row(() => .0021), row(f => .0030 + .0014 * f, true)].map(beads => { const m = new THREE.InstancedMesh(ball, MAT.pearl, beads.length); m.frustumCulled = false; torso.add(m); return { m, beads, k: -1 } })
  const show = (o, k) => { if (Math.abs(o.k - k) < .004 && k > .004 && k < .996 || o.k === k) return; o.k = k; o.m.visible = k > .01; if (k > .01) { o.beads.forEach(([a, y, r], i) => { const d = reach(a / (2 * Math.PI) * N) + r * (1.35 * k - 1); M.makeScale(r * k, r * k, r * k).setPosition(Math.sin(a) * d, MID + y, -Math.cos(a) * d); o.m.setMatrixAt(i, M.premultiply(toTorso)) }); o.m.instanceMatrix.needsUpdate = true } }
  let now = -1, plain = null
  /** y = metres along the path: 0 the flower, 1 the thin row, 2 the full one. It changes behind her back, on the way to each. */
  return (y, dt, still) => {
    const due = sst(y, 174, 181) + sst(y, 250, 257); now = now < 0 || still || Math.abs(due - now) < .004 ? due : now + (due - now) * (1 - Math.exp(-dt * 2.6))
    const p = now > .02; if (p !== plain) { plain = p; for (const { g, index, color } of swaps) { if (index) g.setIndex(index[+p]); if (color) g.setAttribute('color', color[+p]) } }
    dressed.value.set(Math.min(now, 1), Math.max(0, now - 1)); show(rows[0], Math.min(now, 1) * (1 - Math.max(0, now - 1))); show(rows[1], Math.max(0, now - 1))
  }
}

// ---- her face is a drawing; the same drawing with the corners of the mouth lifted, m = 0..1, is a gentle smile
const LIPS = [[78, 155.5, 83, 154.5, 91, 150.5, 95.5, 150.5, 97.5, 150.5, 98.5, 151.8, 100, 151.8, 101.5, 151.8, 102.5, 150.5, 104.5, 150.5, 109, 150.5, 117, 154.5, 122, 155.5, 119, 167.5, 110, 175, 100, 175, 90, 175, 81, 167.5, 78, 155.5], [78, 155.5, 85, 159.1, 92, 161.5, 100, 161.5, 108, 161.5, 115, 159.1, 122, 155.5], [75.5, 153.2, 76.1, 154.8, 77, 155.4, 78.3, 155.4], [124.5, 153.2, 123.9, 154.8, 123, 155.4, 121.7, 155.4]]
function smiling(svg, m) {
  const [lips, line, l, r] = LIPS.map(p => { const o = []; for (let i = 0; i < p.length; i += 2) { const x = p[i] - 100, u = (x / 22) ** 2; o.push(`${(100 + x * (1 + .14 * m)).toFixed(2)} ${(p[i + 1] + m * (1.2 - 8 * u)).toFixed(2)}`) } return `M${o[0]}C${o.slice(1).join(' ')}` })
  const a = svg.indexOf('<path d="M78 155'), b = svg.indexOf('<path d="M91 167')
  return 'data:image/svg+xml,' + encodeURIComponent(m ? `${svg.slice(0, a)}<path d="${lips}z" fill="url(#l)"/><path d="${line}" stroke="#741231" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="${l}${r}" stroke="#8a3a2a" stroke-width="1.5" fill="none" stroke-linecap="round"/>${svg.slice(b)}` : svg)
}

export function createGirl(P) {
  const her = P.sasindi, head = new THREE.Group(); head.position.set(0, .347, .010); P.torso.add(head)
  const lit = { vertexColors: true }, skin = soft(SKIN, { glow: .6, roughness: .5, sss: 1 }), GLIT = 'vec3 gp=vP*150.,gc=floor(gp);float hh=fract(sin(dot(gc,vec3(12.98,78.23,37.7)))*43758.5);diffuseColor.rgb+=vec3(1.,.85,.45)*step(.93,hh)*smoothstep(.45,.05,length(fract(gp)-.5))*(.15+1.1*pow(.5+.5*sin(uT*2.6+hh*900.),6.));'
  // on the terrace her petal sleeves and shoulder straps make way for a heart shaped neckline and floating sleeves
  // the heart: half its outline in metres from the middle, the same in the picture and in the cloth. What stands above it of the old petals is left out.
  const HEART = x => x < .05 ? 1.187 + .027 * Math.sin(Math.PI / 2 * (x / .05) ** .85) : 1.214 - .012 * sst(x, .05, .092)
  const SHED = 'if(uDress.z>.14&&vP.y>1.085&&vP.y<1.226&&abs(vP.x)<.118){float hx=abs(vP.x);if(vP.z>.012?vP.y>1.166:vP.y>(hx<.05?1.187+.027*sin(1.5708*pow(hx/.05,.85)):1.214-.012*smoothstep(.05,.092,hx))-.004)discard;}'
  // where straps and petal sleeves used to throw a shadow on her skin, it is even once they are gone
  const BARE = 'if(uDress.z>.14){float bk=smoothstep(1.165,1.19,vP.y)*(1.-smoothstep(1.285,1.32,vP.y))*smoothstep(.215,.17,abs(vP.x));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb/max(vColor.rgb,vec3(.2))*uBare,bk*.85);}'
  // under her arms and where the sleeves are sewn on, what shows between the folds is lining, not skin
  const LINED = 'float ar=length(vec2(.085,-.222)),ax2=abs(vP.x);vec2 fromJ=vec2(ax2-.123,vP.y-1.262),dn=vec2(.085,-.222)/ar;float al=dot(fromJ,dn),in2=dot(fromJ,vec2(-.934,-.357));float sewn=uDress.z>.14?step(.076,ax2)*step(vP.y,1.206+max(0.,ax2-.098)*1.25)*step(al,.088)*step(1.09,vP.y)*step(-.022,in2):0.;if(sewn>.5)diffuseColor.rgb=vec3(.93,.60,.145);'
  const SLEEVE = 'if(uDress.z>.14&&abs(vP.x)>.118&&vP.y>1.165)discard;', worn = { vhead: 'varying vec3 vP;', vert: 'vP=position;', head: 'varying vec3 vP;uniform vec3 uDress;' }
  const MAT = { skin: soft(SKIN, { glow: .6, roughness: .5, sss: 1, ...worn, head: worn.head + 'uniform vec3 uBare;', frag: BARE + LINED, post: 'if(sewn>.5)outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.42+.75*dot(outgoingLight,vec3(.3,.5,.2))),.6);', ...lit }), dress: soft('#fff', { roughness: .42, glow: .5, tint: '#fff0a0', ...worn, frag: SLEEVE + SHED + GLIT, ...lit }), trim: soft('#ffd467', { roughness: .24, metalness: .45, glow: .8, ...worn, frag: SLEEVE + 'if(uDress.z>.14&&vP.y>1.195&&vP.y<1.2355+(abs(vP.x)-.06)*1.1)discard;' + SHED, ...lit }), pearl: soft('#fff4e2', { roughness: .16, glow: .5, ...worn, frag: SHED, ...lit }), nail: soft('#f0a79b', { roughness: .16 }), tip: soft('#ffffff', { roughness: .16 }) }
  // one continuous figure, bent by the joints
  her.updateMatrixWorld(true); const toHer = her.matrixWorld.clone().invert(), bones = [P.torso]; for (const s of 'LR') bones.push(P['arm' + s], P['fore' + s], P['leg' + s], P['shin' + s])
  // turning a palm over twists the forearm along its whole length, not at the elbow: three more joints down each one share the turn (world.js)
  const DOWN = V(.1, -.24, -.085).normalize(), TURN = bones.length, TWIST = { 6: { at: TURN, down: DOWN }, 2: { at: TURN + 3, down: DOWN.clone().setX(-DOWN.x) } }
  for (const [k, s] of [[6, 'R'], [2, 'L']]) { const turns = [1, 2, 3].map(() => new THREE.Object3D()), f = P['fore' + s]; f.add(...turns); f.updateMatrixWorld(true); bones.push(...turns); P['turns' + s] = turns; P['down' + s] = TWIST[k].down }
  const skeleton = new THREE.Skeleton(bones, bones.map(b => toHer.clone().multiply(b.matrixWorld).invert())), parts = []; her.traverse(o => o.isMesh && parts.push(o))
  // the hands were modelled with the fingers fanned out: draw the tips together and let them curl a little. t runs down the hand, s across it, both in the forearm's own space.
  const INTO = V(-1, 0, 0).addScaledVector(DOWN, DOWN.x).normalize(), ACROSS = V().crossVectors(DOWN, INTO), back = skeleton.boneInverses.map(m => m.clone().invert())
  const FINGERS = [[.280, -.046, .320, -.061, .020, .011], [.285, -.026, .342, -.026, .003, .008], [.285, -.001, .350, .004, -.005, .006], [.285, .021, .335, .035, -.015, .004]]   // knuckle t, s; tip t, s; how far the tip moves in, and curls
  const relax = (v, b) => {
    const side = b < 5 ? -1 : 1; v.applyMatrix4(skeleton.boneInverses[b]); v.x *= side; const t = v.dot(DOWN), s = v.dot(ACROSS)
    if (t < .282 && s > .028) { const u = Math.min(1, (s - .028) / .035); v.addScaledVector(ACROSS, -.016 * u).addScaledVector(DOWN, .006 * u) }
    else if (t > .275) { let near, gap = 1; for (const f of FINGERS) { const at = Math.abs(s - lerp(f[1], f[3], (t - f[0]) / (f[2] - f[0]))); if (at < gap) { gap = at; near = f } } const u = Math.max(0, (t - .275) / (near[2] - .275)); v.addScaledVector(ACROSS, near[4] * u).addScaledVector(INTO, near[5] * u * u) }
    v.x *= side; return v.applyMatrix4(back[b])
  }
  // a little fuller than she was modelled: neck and arms widen about their own middle. Sleeves, necklace and bracelet widen along with them; hands and shoulders keep their size.
  const FULL = { arm: .15, fore: .13, neck: .10 }, joint = k => V().setFromMatrixPosition(back[k]), nape = head.getWorldPosition(V()).applyMatrix4(toHer), ease = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b), axis = V(), off = V()
  const fuller = (v, b, upper, fore) => {
    const swell = (from, dir, by) => { off.copy(v).sub(from); off.addScaledVector(dir, -off.dot(dir)); v.addScaledVector(off, by) }
    if (upper > 0) { const a = joint(b), e = joint(b + 1); axis.copy(e).sub(a); const L = axis.length(); axis.divideScalar(L); swell(a, axis, FULL.arm * upper * ease(off.copy(v).sub(a).dot(axis) / L, .05, .4)) }
    if (fore > 0) { const e = joint(b + 1); axis.copy(DOWN).setX(DOWN.x * (b < 5 ? -1 : 1)); swell(e, axis, FULL.fore * fore * (1 - ease(off.copy(v).sub(e).dot(axis), .13, .235))) }
    const up = v.y - nape.y, away = Math.hypot(v.x, v.z - nape.z); if (up > -.12) swell(nape, axis.set(0, 1, 0), FULL.neck * ease(up, -.085, -.045) * (1 - ease(away, .065, .10)))
  }
  // her right hand closed round the wand: the fingers roll up about the rod; the thumb keeps its shape, lifts from its root and lies along the rod, pointing to the star. Kept as a second shape of the hand, blended in as she takes the wand.
  const turnTo = V(), close = (v, n) => {
    v.applyMatrix4(skeleton.boneInverses[6]); n.transformDirection(skeleton.boneInverses[6]); const t = v.dot(DOWN), s = v.dot(ACROSS), h = v.dot(INTO), roll = a => { const c = Math.cos(a), k = Math.sin(a), d = n.dot(DOWN), i = n.dot(INTO); n.addScaledVector(DOWN, d * c - i * k - d).addScaledVector(INTO, d * k + i * c - i) }
    const thumb = s > .0365 && t < .285, d = ((t - .225) * .05 + (s - .034) * .018 + h * .018) / .056      // d: how far out along the thumb
    if (t > GRIP.at && !thumb) { const a = Math.min(3.5, (t - GRIP.at) / GRIP.in), r = GRIP.in - h; v.addScaledVector(DOWN, GRIP.at + r * Math.sin(a) - t).addScaledVector(INTO, GRIP.in - r * Math.cos(a) - h); roll(a) }
    else if (s > .02) { const u = ease(s, .02, .034) * ease(d, .006, .052); v.addScaledVector(INTO, .013 * u).addScaledVector(DOWN, .009 * u)
      // and it is a little fuller about its own middle line, which runs through (.264, .045, .021)
      const a = t - .264, b = s - .045, c = h - .021, k = a * .873 + b * .476 + c * .119, f = .32 * ease(s, .028, .037) * ease(k, -.032, -.012); v.addScaledVector(DOWN, (a - .873 * k) * f).addScaledVector(ACROSS, (b - .476 * k) * f).addScaledVector(INTO, (c - .119 * k) * f) }
    v.applyMatrix4(back[6]); n.transformDirection(back[6])
  }
  const fists = []
  for (const o of parts) { const g = o.geometry, m = MAT[o.material.name] ?? soft(o.material.color, { roughness: .3 }), W = g.attributes._w, M = toHer.clone().multiply(o.matrixWorld); o.material = W ? m : skin; if (!W) continue
    const n = W.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = V(), N3 = new THREE.Matrix3().getNormalMatrix(M)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M).toArray(p, i * 3); const b = v.x < 0 ? 1 : 5; v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N3).normalize().toArray(q, i * 3)
      const w = [W.getX(i), W.getY(i), W.getZ(i), W.getW(i)], t = Math.max(0, 1 - w[0] - w[1] - w[2] - w[3]), all = [[t, 0], ...w.map((x, k) => [x, b + k])].flatMap(([x, k]) => { const tw = TWIST[k]; if (!tw || !x) return [[x, k]]; const r = THREE.MathUtils.clamp((V().fromArray(p, i * 3).applyMatrix4(skeleton.boneInverses[k]).dot(tw.down) - .02) / .16, 0, 1) * 3, j = Math.min(2, r | 0); return [[x * (1 - r + j), j ? tw.at + j - 1 : k], [x * (r - j), tw.at + j]] }).sort((a, c) => c[0] - a[0]).slice(0, 4), sum = all.reduce((a, c) => a + c[0], 0); all.forEach(([x, k], j) => { si[i * 4 + j] = k; sw[i * 4 + j] = x / sum }); if (w[1] / sum > .9) relax(v.fromArray(p, i * 3), b + 1).toArray(p, i * 3)
      fuller(v.fromArray(p, i * 3), b, w[0] / sum, w[1] / sum); v.toArray(p, i * 3) }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.deleteAttribute('_w')
    const dp = new Float32Array(n * 3), dn = new Float32Array(n * 3); let grips = false; for (let i = 0; i < n; i++) { let k = 0; for (let j = 0; j < 4; j++) if (si[i * 4 + j] === TWIST[6].at + 2) k = sw[i * 4 + j]; if (k < .9) continue; v.fromArray(p, i * 3); turnTo.fromArray(q, i * 3); close(v, turnTo); for (let c = 0; c < 3; c++) { dp[i * 3 + c] = v.getComponent(c) - p[i * 3 + c]; dn[i * 3 + c] = turnTo.getComponent(c) - q[i * 3 + c] } grips = true }
    if (grips) { g.morphAttributes.position = [new THREE.BufferAttribute(dp, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(dn, 3)]; g.morphTargetsRelative = true }
    const s = new THREE.SkinnedMesh(g, m); if (grips) fists.push(s); s.frustumCulled = false; her.add(s); s.bind(skeleton, new THREE.Matrix4()); o.removeFromParent() }
  const belt = pearlBelt(her, P.torso, MAT, toHer)
  const STEPS = 5, [open, shut] = [faceOpen, faceShut].map(svg => Array.from({ length: STEPS }, (_, i) => { const u = smiling(svg, i / (STEPS - 1)), t = new THREE.TextureLoader().load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }))
  const put3 = (g, m, to, ...p) => { const o = new THREE.Mesh(g, m); o.position.set(...p); to.add(o); return o }
  const face = headMesh(open[0]), hm = hairMat(); head.add(face, capMesh(hairMat(true)))      // only the hairline cuts pixels away: doing it everywhere would stop hidden hair being skipped
  for (const [s, e] of [[-1, P.earL], [1, P.earR]]) { head.add(e); e.position.set(s * .0985, .094, .004); e.scale.setScalar(1.25); e.rotation.y = s * .26; put3(new THREE.SphereGeometry(.0058, 12, 10), soft('#ffd467', { roughness: .25, metalness: .45 }), head, s * .1075, .060, -.010) }

  // combed hair and the bun hold their shape: build them once. The bun as a whole sways on its knot; bangs and tendrils are simulated.
  const { up, bun, free } = hairLocks(), knot = new THREE.Group(), pivot = KNOT.clone().multiplyScalar(CM), still0 = { head: new THREE.Matrix4() }, once = (l, o) => { const s = new Strands(l, hm, o); s.reset(still0); s.draw(V(), still0); return s.mesh }, fine = l => l.w < .0013
  head.add(once(up.filter(l => !fine(l)), { K: 5, S: 2 }), once(up.filter(fine), { K: 3, S: 2 }), knot); knot.position.copy(pivot); const bm = once(bun.filter(l => !fine(l)), { K: 8, S: 3 }); bm.add(once(bun.filter(fine), { K: 3, S: 2 })); bm.position.copy(pivot).negate(); knot.add(bm); put3(new THREE.SphereGeometry(3.9 * CM, 20, 14), soft('#24130c'), bm, BUN.x * CM, (BUN.y - .3) * CM, BUN.z * CM).scale.setScalar(.92)
  const locks = new Strands(free, hm), sway = V(), swayV = V(), kp = V(), kv = V(), kl = V(), hinv = new THREE.Quaternion()
  const cloth = d => new Cloth(d, petalMat, soft('#ffdf7e', { roughness: .25, metalness: .35, glow: .9 }), MAT.pearl)
  const gown = cloth(GOWN), day = cloth(DAY), wings = createWings(clock), { beat } = wings; P.torso.add(...wings.meshes)
  let girth      // how far she reaches out at an angle round her and a height, bodice and all
  const flares = [['L', -1, 1], ['R', 1, 5]].map(([s, d, b]) => {
    // measured on her: how far her skin reaches round the arm, at each distance down from the shoulder joint
    const g = new THREE.Group(), down = P['fore' + s].position.clone().normalize(), A = 24, T = 12, from = -.04, by = .016, R = Array.from({ length: T }, () => new Float32Array(A)), v = V(); g.quaternion.setFromUnitVectors(V(0, -1, 0), down); const into = g.quaternion.clone().invert()
    her.traverse(o => { if (!o.isSkinnedMesh || o.material !== MAT.skin) return; const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight
      for (let i = 0; i < p.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === b) w += sw.getComponent(i, k); if (w < .2) continue; v.fromBufferAttribute(p, i).applyMatrix4(skeleton.boneInverses[b]).applyQuaternion(into); const t = Math.round((-v.y - from) / by), a = Math.round((Math.atan2(v.z, v.x) / 2 / Math.PI + 1) * A) % A; if (t >= 0 && t < T) R[t][a] = Math.max(R[t][a], Math.hypot(v.x, v.z)) } })
    for (let n = 0; n < 4; n++) for (const r of R) { const c = r.slice(); for (let a = 0; a < A; a++) { const l = c[(a + A - 1) % A], m = c[(a + 1) % A], k = [l, c[a], m].filter(x => x > 0); if (k.length) r[a] = c[a] > 0 ? Math.max(c[a], .5 * c[a] + .25 * ((l || c[a]) + (m || c[a]))) : k.reduce((x, y) => x + y) / k.length } }
    const skinAt = (t, a) => { const x = THREE.MathUtils.clamp((t - from) / by, 0, T - 1.001), i = x | 0, y = (a / 2 / Math.PI + 1) % 1 * A, k = y | 0, q = i => { const m = R[i][k % A] || .036, n = R[i][(k + 1) % A] || .036; return Math.min(.052, lerp(m, n, y - k)) }; return lerp(q(i), q(i + 1), x - i) }
    // two layers. The main one grows out of the bodice: under her arm, in front and behind, it is one cloth with it, however high the arm is raised; it lies soft and full on the arm, and thins out from gold to sheer. A longer sheer one floats below. Both are laid out afresh as she moves, so they rest on top of her arm and hang below it.
    const C = 96, N = 20, layers = [{ t0: [.016, .008], t1: [.092, .112], flare: .024, hang: .034, wave: .0048, puff: .0075, tip: .007, join: 9 }, { t0: [.030, .040], t1: [.124, .158], flare: .034, hang: .062, wave: .0070, puff: 0, tip: .013, join: 0 }].map(L => {
      const E = L.join, p = new Float32Array((E + N + 1) * (C + 1) * 3), uv = [], I = [], skin = [], geo = new THREE.BufferGeometry()
      for (let j = 0; j <= E + N; j++) for (let i = 0; i <= C; i++) { const u = Math.max(0, j - E) / N, a = i / C * 2 * Math.PI, o = .5 + .5 * Math.cos(a) * d, t = lerp(lerp(...L.t0, o), lerp(...L.t1, o), u) + L.tip * u ** 3 * Math.cos(a * 5 + .6 * Math.sin(a)); uv.push(i / C, u); skin.push(t, skinAt(t, a)); if (j < E + N && i < C) { const k = j * (C + 1) + i, n = k + 1; I.push(k, k + C + 1, n, n, k + C + 1, n + C + 1) } }
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(I)
      const mat = soft('#fbcf6c', { roughness: .85, glow: .40, tint: '#fff0a0', side: THREE.DoubleSide, transparent: true, vhead: 'varying vec2 vS;', vert: 'vS=uv;', head: 'varying vec2 vS;', post: SOFT + 'outgoingLight=max(outgoingLight,diffuseColor.rgb*.46);',
        frag: `float thin=${E ? 'smoothstep(.34,.98,vS.y)' : '1.'},sh=.5+.5*sin(vS.x*44.+1.6*sin(vS.x*19.)+vS.y*1.5);${CLOTH('vS.x*10.', 'vS.y*2.')}vec3 pearl=mix(vec3(.84,.97,.88),vec3(.95,.84,.98),.5+.5*sin(vS.x*12.6+vS.y*4.)),veil=mix(vec3(1.,.90,.62),pearl,.50)*(.88+.16*sh);diffuseColor.rgb=mix(diffuseColor.rgb,veil,thin*.9);diffuseColor.a=mix(1.,${E ? '.62' : '.46'}+.14*(1.-sh),thin);
          float he=smoothstep(1.-.020,1.-.008,vS.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.76,.32),he*.8);diffuseColor.a=mix(diffuseColor.a,.95,he);
          vec2 gp=vS*vec2(110.,34.),gc=floor(gp);float hh=fract(sin(dot(gc,vec2(12.98,78.23)))*43758.5),dt=thin*smoothstep(.34,.05,length(fract(gp)-.5))*step(.955,hh)*(.35+.9*pow(.5+.5*sin(uT*2.4+hh*900.),5.));diffuseColor.rgb+=vec3(1.,.88,.55)*dt;diffuseColor.a=min(1.,diffuseColor.a+dt);` })
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = E ? 2 : 1; g.add(m)
      return { L, p, skin, geo } })
    g.visible = false; P['arm' + s].add(g)
    const fall = V(0, -1, 0), to = V(), qi = new THREE.Quaternion(), side = V(), q3 = V(), M = new THREE.Matrix4(); let hold = null
    /** let the cloth fall: `dt` seconds have gone by, at `time` */
    g.userData.hang = (dt, time, still) => {
      // where it is sewn to the bodice, round the side of her body, in the space of her torso
      hold ||= Array.from({ length: C + 1 }, (_, i) => { const turn = Math.sin(i / C * 2 * Math.PI), f = turn * .84, x = Math.cos(f) * d, z = Math.sin(f), y = lerp(1.140, 1.192, turn * turn), R = girth(Math.atan2(-z, x) + Math.PI, y) || .105; return V(x * R, y, z * R + .012).applyMatrix4(skeleton.boneInverses[0]) })
      for (let n = 0; n < 6 && !hold.even; n++) hold.forEach((v, i) => { v.lerp(q3.copy(hold[(i + C - 1) % C]).add(hold[(i + 1) % C]).multiplyScalar(.5), .5) }); hold.even = true
      to.set(still ? 0 : .10 * Math.sin(time * 1.1 + b), -1, still ? 0 : .10 * Math.sin(time * .83 + b * 2)).normalize().applyQuaternion(g.getWorldQuaternion(qi).invert()); if (still) fall.copy(to); else fall.lerp(to, 1 - Math.exp(-6 * dt)).normalize()
      side.copy(fall).setY(0); const much = side.length(); M.copy(g.matrixWorld).invert().multiply(P.torso.matrixWorld)
      for (const { L, p, skin, geo } of layers) { const E = L.join, W = C + 1; for (let j = 0, n = E * W; j <= N; j++) for (let i = 0; i <= C; i++, n++) { const u = j / N, a = i / C * 2 * Math.PI, c = Math.cos(a), z = Math.sin(a), k = c * side.x + z * side.z, low = .5 + .5 * k, open = 1 - .8 * much * (1 - low)
          const w = Math.sin(a * 5 + .7 * Math.sin(a * 2) + (still ? 0 : .25 * Math.sin(time * 1.3 + b))) + .45 * Math.sin(a * 9 + 1), up = u ** 1.6, q = skin[n * 2 + 1] + .0006 + .0032 * Math.min(1, u * 9) + L.puff * Math.sin(Math.PI * Math.min(1, u * 1.7)) * (1 + .10 * Math.sin(a * 17)) + (L.flare * up + L.wave * w * up) * open, h = L.hang * u * u * low * much
          p[n * 3] = c * q + fall.x * h; p[n * 3 + 1] = -skin[n * 2] + fall.y * h * .4; p[n * 3 + 2] = z * q + fall.z * h }
        // the join: from the first round on her arm back to the bodice; on the outside of her shoulder there is none, that stays bare
        for (let i = 0; i <= C && E; i++) { const a = i / C * 2 * Math.PI, inner = sst(-Math.cos(a) * d, -.62, .05), z = Math.sin(a), k0 = (E * W + i) * 3; q3.copy(hold[i]).applyMatrix4(M); for (let j = 0; j < E; j++) { const v = (E - j) / E * inner, f = (j * W + i) * 3, puff = .016 * Math.sin(Math.PI * Math.min(1, v * .8 + .18 * inner)); p[f] = lerp(p[k0], q3.x, v); p[f + 1] = lerp(p[k0 + 1], q3.y, v) - puff * .3 * (1 - Math.abs(z)); p[f + 2] = lerp(p[k0 + 2], q3.z, v) + puff * z } }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); const N3 = geo.attributes.normal.array; for (let j = 0; j <= E + N; j++) { const a = j * W * 3, e = a + C * 3; for (let k = 0; k < 3; k++) N3[a + k] = N3[e + k] = N3[a + k] + N3[e + k] } } }
    return g
  })
  // the neckline: in front a sweetheart, dipping to a point between two soft curves; behind a plain edge, and up under each arm, where it meets the sleeve and moves with it. One piece all the way round, measured on her.
  const near = []; { const v = V(); her.traverse(o => { if (!o.isSkinnedMesh || ![MAT.skin, MAT.dress].includes(o.material)) return; const g = o.geometry.attributes, dress = o.material === MAT.dress; for (let i = 0; i < g.position.count; i++) { v.fromBufferAttribute(g.position, i); if (v.y < 1.068 || v.y > 1.30 || Math.abs(v.x) > .15 || dress && Math.abs(v.x) > .112 && v.y > 1.16) continue; let arm = 0; for (let k = 0; k < 4; k++) if (g.skinIndex.getComponent(i, k)) arm += g.skinWeight.getComponent(i, k); near.push({ x: v.x, y: v.y, z: v.z - .012, arm, dress }) } }) }
  /** a skinned sheet of the gown's cloth, X points round by H down; `at(i, j)` gives place, share of the arm, and where it is across the sheet */
  const sheet = (X, H, flip, at) => {
    const P0 = [], I = [], si = [], sw = [], uv = []; for (let j = 0; j < H; j++) for (let i = 0; i < X; i++) { const [x, y, z, arm, u] = at(i, j); P0.push(x, y, z + .012); si.push(0, x < 0 ? 1 : 5, 0, 0); sw.push(1 - arm, arm, 0, 0); uv.push(u, j / (H - 1)); if (i < X - 1 && j < H - 1) { const k = j * X + i; I.push(...(flip ? [k, k + 1, k + X, k + 1, k + X + 1, k + X] : [k, k + X, k + 1, k + 1, k + X, k + X + 1])) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(I); g.computeVertexNormals()
    const m = new THREE.SkinnedMesh(g, soft('#fbcf6c', { roughness: .92, glow: .30, tint: '#fff0a0', side: THREE.DoubleSide, vhead: 'varying vec2 vS;', vert: 'vS=uv;', head: 'varying vec2 vS;', post: SOFT })); m.frustumCulled = false; m.visible = false; her.add(m); m.bind(skeleton, new THREE.Matrix4()); return m
  }
  const bodice = (() => {
    const X = 241, H = 31, ang = i => i / (X - 1) * 2 * Math.PI - Math.PI / 2      // from the middle of her back, round and back again
    const reachAt = (a, y) => { let m = 0; for (const q of near) if (q.arm < .5 && Math.abs(q.y - y) < .009 && Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))) < .085) m = Math.max(m, Math.hypot(q.x, q.z)); return m }
    girth = (a, y) => reachAt(a, y) + .0012
    for (const q of near) q.a = Math.atan2(-q.z, q.x) + Math.PI      // 0 .. 2 pi, her front (-z) at 3/2 pi
    const spot = i => { const a = ang(i) + Math.PI, front = .5 - .5 * Math.sin(a), side = Math.abs(Math.cos(a)); return { a, front, side } }
    const top = i => { const { a, front, side } = spot(i), x = Math.abs(Math.cos(a)) * .105; return front > .5 ? lerp(lerp(HEART(x), 1.213, sst(x, .078, .104)), 1.213, 1 - sst(front, .5, .62)) : lerp(1.176, 1.213, sst(side, .45, .95)) }
    const foot = () => 1.064      // down to her pearl belt
    const R = Array.from({ length: H }, (_, j) => { const T = new Float32Array(X); for (let i = 0; i < X; i++) T[i] = reachAt(spot(i).a, lerp(top(i), foot(i), j / (H - 1))); for (let i = 0; i < X; i++) if (!T[i]) T[i] = T[i - 1] || T.find(q => q) || .1; T[X - 1] = T[0]; for (let n = 0; n < 12; n++) { const c = T.slice(); for (let i = 0; i < X; i++) T[i] = (c[(i + X - 2) % (X - 1)] + 2 * c[i] + c[(i + 1) % (X - 1)]) / 4 } for (let i = 0; i < X / 2; i++) T[i] = T[X - 1 - i] = (T[i] + T[X - 1 - i]) / 2; return T })
    for (let n = 0; n < 3; n++) { const c = R.map(t => t.slice()); for (let j = 1; j < H - 1; j++) for (let i = 0; i < X; i++) R[j][i] = Math.max(c[j][i], (c[j - 1][i] + 2 * c[j][i] + c[j + 1][i]) / 4) }
    return sheet(X, H, false, (i, j) => { const { a, side } = spot(i), q = j / (H - 1), l = R[j][i] + .0022 - .0015 * q ** 6 + .0032 * Math.sin(Math.PI * (.10 + .84 * q)); return [Math.cos(a) * l, lerp(top(i), foot(i), q), Math.sin(a) * l, .18 * sst(side, .75, 1) * (1 - q) ** 2, Math.abs(Math.cos(a))] })
  })()
  // the even tone of her skin: what it is over her collar bones
  { const sum = V(), v = V(); let n = 0; her.traverse(o => { const g = o.isSkinnedMesh && o.material === MAT.skin && o.geometry.attributes; if (g?.color) for (let i = 0; i < g.position.count; i++) if (v.fromBufferAttribute(g.position, i).y > 1.22 && v.y < 1.27 && Math.abs(v.x) < .05 && v.z < 0) { sum.add(v.fromBufferAttribute(g.color, i)); n++ } }); if (n) bare.value.copy(sum.divideScalar(n)) }
  // one line of tiny pearls along the heart, sewn on just below its edge, from sleeve to sleeve
  const seeds = (() => {
    const P0 = bodice.geometry.attributes.position, mid = 120, r = .00155, spots = []
    for (const d of [1, -1]) { let last = V().fromBufferAttribute(P0, mid), left = d > 0 ? 0 : 2.12 * r; for (let i = mid + d; ; i += d) { const p = V().fromBufferAttribute(P0, i), l = p.distanceTo(last); if (Math.abs(p.x) > .099 || p.z > 0) break; while (left <= l) { spots.push(last.clone().lerp(p, left / l)); left += 2.12 * r } left -= l; last = p } }
    const b = new THREE.SphereGeometry(1, 12, 9); b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(1), 3))
    const m = new THREE.InstancedMesh(b, MAT.pearl, spots.length), M = new THREE.Matrix4(), toTorso = P.torso.matrixWorld.clone().invert().multiply(toHer.clone().invert())
    spots.forEach((p, i) => { const l = Math.hypot(p.x, p.z - .012), k = 1 + .0007 / l; m.setMatrixAt(i, M.makeScale(r, r, r).setPosition(p.x * k, p.y - .0012, .012 + (p.z - .012) * k).premultiply(toTorso)) }); m.frustumCulled = m.visible = false; P.torso.add(m); return m
  })()
  const terrace = [...flares, bodice, seeds]
  const group = new THREE.Group(), dust = dustPoints(DUST), D = { p: dust.geometry.attributes.position.array, l: dust.geometry.attributes.life.array, v: new Float32Array(DUST * 3) }; for (let i = 0; i < DUST; i++) { D.l[i * 2] = 2; D.l[i * 2 + 1] = Math.random() }
  group.add(locks.mesh, ...gown.meshes, ...day.meshes)

  // ---- colliders, refreshed from the posed joints: [ax,ay,az, bx,by,bz, radius]
  const w = V(), cap = () => new Float64Array(7), C = { skull: cap(), neck: cap(), chest: cap(), chest2: cap(), shL: cap(), shR: cap(), legL: cap(), legR: cap(), shinL: cap(), shinR: cap() }
  const put = (c, k, o, x, y, z) => { w.set(x, y, z).applyMatrix4(o.matrixWorld); c[k] = w.x; c[k + 1] = w.y; c[k + 2] = w.z }
  const hairHits = [C.skull, C.neck, C.chest, C.chest2, C.shL, C.shR], legHits = [C.legL, C.legR, C.shinL, C.shinR]
  function colliders() {
    put(C.skull, 0, head, 0, .150, .010); put(C.skull, 3, head, 0, .165, .004); C.skull[6] = .103; put(C.neck, 0, head, 0, .02, .014); put(C.neck, 3, head, 0, -.06, .02); C.neck[6] = .046
    for (const [c, s] of [[C.chest, -1], [C.chest2, 1]]) { put(c, 0, P.torso, s * .046, .200, 0); put(c, 3, P.torso, s * .036, .06, 0); c[6] = .078 }
    for (const s of ['L', 'R']) { const a = P['arm' + s], d = s === 'L' ? -1 : 1; put(C['sh' + s], 0, a, 0, .0, 0); put(C['sh' + s], 3, a, d * .02, -.06, 0); C['sh' + s][6] = .058; put(C['leg' + s], 0, P['leg' + s], 0, 0, 0); put(C['leg' + s], 3, P['shin' + s], 0, 0, 0); C['leg' + s][6] = .070; put(C['shin' + s], 0, P['shin' + s], 0, 0, 0); put(C['shin' + s], 3, P['shin' + s], 0, -.36, 0); C['shin' + s][6] = .06 }
  }

  const last = V(NaN), pose = new Float32Array(16), move = V(), carry = V(), wind = V(); let blinkAt = 2, wasBall = 0, yaw = 0
  /** advance hair and cloth. ball 0..1 turns the day dress into the gown; bell 0..1 that one into the smooth gown of the terrace; still = no motion wanted */
  function update(dt, time, { ball = 0, still = false, bell = 0, breeze = 1, happy = false, smile = 0, ground = her.position.y, speed = 0, along = 0 } = {}) {
    wings.grow(along, dt, speed, still); belt(along, dt, still)
    her.updateMatrixWorld(true); colliders()
    const fresh = Number.isNaN(last.x); move.copy(her.position).sub(fresh ? her.position : last); last.copy(her.position); const far = move.length()
    // she covers ground far faster than anyone walks: hand cloth and hair only a walking pace of it, carry them along for the rest
    carry.copy(move).multiplyScalar(far > 0 ? 1 - Math.min(.45, 1.5 * Math.max(dt, .001) / far) : 0)
    const spun = Math.atan2(Math.sin(her.rotation.y - yaw), Math.cos(her.rotation.y - yaw)), most = 4.5 * dt, turn = spun - THREE.MathUtils.clamp(spun, -most, most); yaw = her.rotation.y
    gown.show(ball > .02, bell); dressed.value.z = bell; for (const f of terrace) f.visible = bell > .14; if (bell > .14) for (const f of flares) f.userData.hang(dt, time, still); day.show(ball < .5)
    const m = P.torso.matrixWorld.elements, tilt = [-m[4] / Math.max(.4, m[5]), -m[6] / Math.max(.4, m[5])]
    const env = { head: head.matrixWorld, waist: P.torso.matrixWorld, floor: ground + .012, tilt: tilt, yaw: her.rotation.y, grow: lerp(.45, 1, ball), hair: hairHits, legs: legHits, time, wind: wind.set(Math.sin(time * .9) * .5 + Math.sin(time * 2.3) * .3, 0, Math.cos(time * .7) * .45).multiplyScalar(breeze) }
    const sims = [locks, ...(ball > .02 ? [gown] : []), ...(ball < .5 ? [day] : [])]
    const jump = fresh || far > 3, settle = s => { s.reset(env); for (let i = 0; i < 50; i++) s.step(1 / 60, env) }
    const turned = still && head.matrixWorld.elements.some((x, i) => Math.abs(x - pose[i]) > 1e-3)      // without motion the hair is not simulated: put it back on her whenever she has moved or turned
    if (jump || turned) { pose.set(head.matrixWorld.elements); if (still) env.wind.set(0, 0, 0); sims.forEach(settle) }
    else { if (ball > .02 && wasBall <= .02) settle(gown); if (ball < .5 && wasBall >= .5) settle(day)
      if (!still && dt > 0) { const n = Math.max(1, Math.round(Math.min(dt, .05) * 120)), h = Math.min(dt, .05) / n;      // always the same small step, more of them for a long picture: cloth and hair would twitch with every change
      for (const s of sims) { s.carry(carry, turn, her.position); for (let i = 0; i < n; i++) s.step(h, env, n - i) } } }
    knot.getWorldPosition(kp); if (jump || still || dt <= 0) { sway.set(0, 0, 0); swayV.set(0, 0, 0); kv.set(0, 0, 0) }
    else { const h = Math.min(dt, .04); kl.sub(kp).divideScalar(-h); kv.sub(kl); swayV.addScaledVector(kv.clampLength(0, .6), .5).addScaledVector(sway, -190 * h).multiplyScalar(Math.exp(-7 * h)); sway.addScaledVector(swayV, h).clampLength(0, .014); kv.copy(kl) }
    kl.copy(kp); const bend = move.copy(sway).applyQuaternion(head.getWorldQuaternion(hinv).invert()); knot.rotation.set(bend.z / .06, 0, -bend.x / .06)
    if (!still) { clock.value = time; beat.value.x += dt * (7 + 13 * Math.min(1, speed / 6)); beat.value.y = .30 + .12 * Math.min(1, speed / 6)
      for (let i = 0, born = 0; i < DUST; i++) { const k = i * 3; D.l[i * 2] += dt / (1.3 + D.l[i * 2 + 1] * 1.6)
        if (D.l[i * 2] >= 1 && born < 2 && Math.random() < dt * (speed > .5 ? 40 : 14)) { born++; const a = Math.random() * 6.283, r = .15 + Math.random() * .55; D.l[i * 2] = 0; D.p[k] = her.position.x + Math.cos(a) * r; D.p[k + 1] = her.position.y + .15 + Math.random() * 1.35; D.p[k + 2] = her.position.z + Math.sin(a) * r; D.v[k] = (Math.random() - .5) * .25; D.v[k + 1] = -.05 - Math.random() * .22; D.v[k + 2] = (Math.random() - .5) * .25 }
        else for (let c = 0; c < 3; c++) D.p[k + c] += D.v[k + c] * dt } dust.geometry.attributes.position.needsUpdate = dust.geometry.attributes.life.needsUpdate = true }
    dust.visible = !still; wasBall = ball; group.position.copy(her.position); for (const s of sims) s.draw(her.position, env)
    const t = time - blinkAt; if (t > .13) blinkAt = time + 1.6 + Math.random() * 3.6; const tex = (!still && (t > 0 || happy) ? shut : open)[Math.round(smile * (STEPS - 1))]; if (face.material.map !== tex) face.material.map = tex
  }
  const wand = createWand(P.turnsR[2], { down: DOWN, into: INTO, across: ACROSS }, soft, dustPoints(createWand.count, .65))
  /** how far her right hand is closed, 0..1 */
  const grip = k => { for (const s of fists) s.morphTargetInfluences[0] = k }
  return { head, group, dust, wand, grip, update, sims: { locks, gown, day }, wings }
}
