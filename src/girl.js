// Sasindi as a fairy. Blender supplies body, bodice and hands; head, hair, wings and frock are built here because they move.
// Frame: metres, y up, facing -z, so her left is -x. Head-local units below are centimetres (times CM), y = 0 at the chin.
import * as THREE from 'three'
import faceOpen from './face-open.svg?url'
import faceShut from './face-shut.svg?url'
import wingArt from './wing.svg?url'
import { Strands, Cloth } from './physics.js'

const { lerp, smoothstep: sst } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), CM = .0112
const SKIN = '#d79a72', HAIR = '#4d2b1b'
let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647 }

// ---- soft storybook shading: a warm glow creeps round every edge, as if lit from behind
const soft = (color, { glow = .5, tint = '#ffd9a0', frag = '', head = '', vert = '', vhead = '', sss = 0, post = '', ...o } = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .62, ...o }); m.onBeforeCompile = s => {
  s.uniforms.uGlow = { value: new THREE.Color(tint).multiplyScalar(glow) }; s.uniforms.uT = clock
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vhead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow;uniform float uT;' + head).replace('#include <color_fragment>', '#include <color_fragment>\n' + frag).replace('#include <opaque_fragment>', `float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));${sss ? 'float lm=dot(outgoingLight,vec3(.33));outgoingLight*=mix(vec3(1.16,.90,.82),vec3(1.),smoothstep(.02,.42,lm));' : ''}${post}outgoingLight+=uGlow*pow(fr,3.)*(.35+diffuseColor.rgb);\n#include <opaque_fragment>`) }
  m.customProgramCacheKey = () => frag + vert + sss; return m }
const clock = { value: 0 }

// ---- head: half width, front depth and back depth by height
const cur = (T, y) => { let i = 1; while (i < T.length - 1 && T[i][0] < y) i++; const [a, b] = [T[i - 1], T[i]], [p, q] = [T[Math.max(0, i - 2)], T[Math.min(T.length - 1, i + 1)]], h = b[0] - a[0], t = THREE.MathUtils.clamp((y - a[0]) / h, 0, 1), m0 = (b[1] - p[1]) / (b[0] - p[0] || 1) * h, m1 = (q[1] - a[1]) / (q[0] - a[0] || 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * m1 }
const WID = [[0, .05], [.22, 1.6], [.6, 2.6], [1.8, 4.6], [3.4, 6.5], [5, 7.9], [7, 8.9], [9, 9.3], [11, 9.5], [14, 9.7], [17, 9.4], [20, 8.1], [22.5, 5.7], [24, 3.1], [24.7, 0]]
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
const HL = [[0, 18.9], [.35, 18.7], [.7, 16.6], [1.0, 13.0], [1.16, 10.0], [1.28, 9.6], [1.40, 11.3], [1.62, 11.4], [1.80, 9.4], [1.98, 6.4], [2.3, 4.6], [Math.PI, 3.9]], hairline = q => cur(HL, Math.abs(q))
const MIDH = V(0, 12, .6), KNOT = V(.3, 23.9, 6.2)
const scalp = d => {     // distance from MIDH to the head's surface in direction d
  let a = 3, b = 16; for (let i = 0; i < 18; i++) { const r = (a + b) / 2, x = MIDH.x + d.x * r, y = MIDH.y + d.y * r, z = -(MIDH.z + d.z * r), w = cur(WID, y), f = cur(FRO, y), k = cur(BAK, y); if (y < 24.7 && y > 0 && (x / w) ** 2 + ((z - (f - k) / 2) / ((f + k) / 2)) ** 2 < 1) a = r; else b = r } return a }
const KD = KNOT.clone().sub(MIDH).normalize()
/** point on the comb line that starts at angle q of the hairline: s 0 = hairline, 1 = knot */
function comb(q, s, lift) { const y = Math.max(5, hairline(q)), a = on(q, y).sub(MIDH); a.y += hairline(q) - y; a.normalize(); const an = a.angleTo(KD), d = a.multiplyScalar(Math.sin((1 - s) * an)).addScaledVector(KD, Math.sin(s * an)).normalize(); return MIDH.clone().addScaledVector(d, scalp(d) + lift) }
const wob = (q, s) => Math.sin(q * 13 + s * 1.5) * .5 + Math.sin(q * 29 + 1.7 - s * 2) * .32 + Math.sin(q * 47 + .6) * .18      // uneven handfuls
function capMesh(mat) {
  const nu = 288, nv = 40, P = [], H = [], T = [], I = [], at = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = i / nu * 2 * Math.PI - Math.PI, s = (j / nv) ** 1.15, w = wob(q, s), body = Math.sin(Math.min(1, s * 1.9) * Math.PI / 2), p = comb(q, s * .985, .12 + body * (.72 + .24 * w)); at.push(p); P.push(p.x * CM, p.y * CM, p.z * CM); H.push(q * .085 * (1 - .15 * s), s * .2, 0, (.72 + .28 * sst(w, -.7, .1)) * lerp(1, .45, sst(s, .8, 1))) }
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
  for (let i = 0; i < 54; i++) { const q = (i + rnd(.1, .9)) / 54 * 2 * Math.PI - Math.PI, j = rnd(-.10, .10), h = rnd(.05, .5), a = rnd(.03, .22); push(up, [comb(q, a, .25), comb(q + j * .3, lerp(a, 1, .25), .95 + h * .5), comb(q + j, lerp(a, 1, .55), 1.0 + h), comb(q + j * .6, lerp(a, 1, .82), .95 + h), comb(q, 1, .7)], { w: rnd(.0045, .0105), n: 10, pin: 10, flat: .22, root: 0 }) }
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
  // curtain fringe, parted a little to her left, sweeping past the brows
  const part = -.16, sweep = (q, y, l, n, w, sp) => { const s = Math.sign(q - part), r = comb(part + s * .16, .24, .55), e = on(q, y, l); tuft(free, [r, comb(part + (q - part) * .30, .09, 1.45), on(lerp(part, q, .62), lerp(18.8, y, .20), 1.75), on(lerp(part, q, .88), lerp(18.6, y, .56), l + .35), e, on(q + s * .13, y - 1.5, l + .75)], n, w, sp, { n: 12, pin: 4, k: [64, 30], flat: .3 }) }
  sweep(.78, 13.2, 1.2, 5, .0088, .75); sweep(1.02, 10.4, 1.3, 5, .0082, .8); sweep(.50, 15.2, 1.2, 3, .0056, .55); sweep(-.94, 12.6, 1.2, 5, .0086, .75); sweep(-1.12, 10.0, 1.3, 4, .0078, .8); sweep(-.66, 15.0, 1.2, 2, .0046, .5)
  // long tendrils in front of the ears
  for (const s of [-1, 1]) for (const [q, x, e, n, w, a] of [[1.14, 9.5, -6.5, 4, .0058, .95], [1.24, 10.1, -2.5, 3, .0042, -.8]]) { const W = t => a * Math.sin(t) * Math.min(1, t / 3), hy = 8.6 - e; tuft(free, [comb(s * q, .30, .7), comb(s * q, .15, 1.2), V(s * (x + .4), 9.6, -3.3), ...[.25, .45, .63, .8, 1].map((t, i) => V(s * (x + .3 - t * 1.6 + W(1.6 * (i + 1))), 9.6 - (hy + .8) * t, -3.2 + .7 * Math.cos(1.6 * (i + 1)) * Math.min(1, t * 2)))], n, w, .8, { n: 15, pin: 3, k: [36, 20], flat: .42 }) }
  // short curls that never reach the bun, at the nape
  for (let i = 0; i < 9; i++) { const q = Math.PI + (i - 4) * .15, d = i % 2 ? 1 : -1, l = rnd(2.2, 5), b = comb(q > Math.PI ? q - 2 * Math.PI : q, .05, .3), z = b.z; tuft(free, [comb(q > Math.PI ? q - 2 * Math.PI : q, .13, .3), b, V(b.x + d * .35, b.y - l * .4, z - .9), V(b.x - d * .3, b.y - l * .75, z - 1.3), V(b.x + d * .6, b.y - l, z - .7)], 3, .0024, .7, { n: 9, pin: 4, k: [44, 26], flat: .5, root: 0 }) }
  return { up, bun, free }
}
// strand-by-strand colour, and the two sliding highlights real hair has (Kajiya-Kay): a pale one off the surface, an amber one from inside
const hairMat = edge => soft(HAIR, { roughness: .85, glow: .32, tint: '#ff9d50', side: THREE.DoubleSide, vhead: 'attribute vec4 hair;attribute vec3 tang;varying vec4 vH;varying vec3 vT;', vert: 'vH=hair;vT=normalMatrix*tang;',
  head: 'varying vec4 vH;varying vec3 vT;float h1(float n){return fract(sin(n*127.1)*43758.5);}float ns(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}float strand(float x,float f){return mix(ns(x*f),.5,smoothstep(.25,.9,fwidth(x*f)));}float gS;',
  frag: 'float ax=vH.x*1000.+vH.z*31.+.5*sin(vH.y*38.+vH.z);gS=.42*strand(ax,.45)+.33*strand(ax+7.,1.3)+.25*strand(ax+19.,3.6);' + (edge ? 'if(vH.y<.0085&&strand(ax,1.1)*.0085>vH.y+.0012)discard;' : '') + 'diffuseColor.rgb*=(.50+.95*gS)*mix(.80,1.22,h1(floor(vH.z)+3.));diffuseColor.rgb*=pow(vec3(max(vH.w,.02)),vec3(.95,1.15,1.3));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.18,1.05),smoothstep(.05,.2,vH.y));',
  post: `vec3 hV=normalize(vViewPosition),hN=normalize(normal),hT=normalize(vT+vec3(1e-5)),spec=vec3(0.);
#if NUM_DIR_LIGHTS > 0
for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 L=directionalLights[i].direction,H=normalize(L+hV);float a=dot(normalize(hT+hN*(.10+(gS-.5)*.55)),H),b=dot(normalize(hT-hN*(.16-(gS-.5)*.7)),H),lit=smoothstep(-.15,.55,dot(hN,L));spec+=directionalLights[i].color*lit*(vec3(1.,.84,.66)*.038*pow(max(0.,1.-a*a),70.)+vec3(1.,.42,.16)*.050*pow(max(0.,1.-b*b),16.));}
#endif
outgoingLight+=spec*max(vH.w,0.)*(.35+1.3*gS);` })

// ---- the frock: layered petals over a plain underskirt, day length and ballroom length
const GOLD = '#ffb81f', LEMON = '#ffe27a', AMBER = '#f79a12'
const DAY = { rows: 11, cols: 54, len: .60, top: 1.05, excess: 1.12, hoop: .86, oval: .86, rad: [[0, .087], [.12, .150], [.5, .27], [1, .335]],
  tiers: [{ v0: 0, v1: .84, lift: -.004, c0: AMBER, c1: GOLD }, { v0: 0, v1: 1, lift: .008, c0: GOLD, c1: LEMON, petals: 10, cut: .34, trim: true }, { v0: 0, v1: .70, lift: .022, c0: AMBER, c1: LEMON, petals: 10, cut: .42, phase: .5, trim: true }] }
const GOWN = { rows: 15, cols: 60, len: 1.10, top: 1.05, excess: 1.10, hoop: 1, oval: .86, rad: [[0, .087], [.06, .150], [.2, .30], [.45, .45], [.75, .56], [1, .64]],
  tiers: [{ v0: 0, v1: .93, lift: -.004, c0: AMBER, c1: GOLD }, { v0: .30, v1: 1, lift: .010, c0: GOLD, c1: LEMON, petals: 12, cut: .30, trim: true }, { v0: .1, v1: .72, lift: .026, c0: AMBER, c1: LEMON, petals: 12, cut: .34, phase: .5, trim: true }, { v0: 0, v1: .42, lift: .040, c0: AMBER, c1: LEMON, petals: 12, cut: .42, trim: true }] }
const SPARK = 'vec2 gp=vPet*vec2(230.,80.),gc=floor(gp);float hh=fract(sin(dot(gc,vec2(12.98,78.23)))*43758.5),dt=smoothstep(.32,.05,length(fract(gp)-.5));'
const petalMat = petals => soft('#fff', { vertexColors: true, side: THREE.DoubleSide, roughness: .5, glow: .55, tint: '#fff0a0', vhead: 'attribute vec2 pet;varying vec2 vPet;', vert: 'vPet=pet;', head: 'varying vec2 vPet;',
  frag: SPARK + (petals ? `float pf=fract(vPet.x*${petals}.)-.5,ap=abs(pf),sv=fract(ap*4.5-vPet.y*7.)-.5;diffuseColor.rgb*=1.-.20*exp(-pf*pf*3500.)-.11*exp(-sv*sv*130.)*smoothstep(.03,.07,ap)*smoothstep(.47,.38,ap);` : '') + 'diffuseColor.rgb*=.96+.04*sin(vPet.x*600.);diffuseColor.rgb+=vec3(1.,.85,.45)*step(.955,hh)*dt*(.3+1.3*pow(.5+.5*sin(uT*2.6+hh*900.),6.));' })

// ---- wings: painted veins on a bending membrane, flapping with a lag towards the tip
const wingTex = new THREE.TextureLoader().load(wingArt); wingTex.anisotropy = 8
function wing(s, lower) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 8).translate(.5, 0, 0), L = lower ? .50 : .74, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { map: { value: wingTex }, uT: clock, uFlap: beat, uL: { value: L }, uS: { value: s }, uLow: { value: +!!lower } },
    vertexShader: 'uniform float uT,uL,uS,uLow;uniform vec2 uFlap;varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;float r=position.x;float a=uFlap.y*(sin(uFlap.x-r*1.15-uLow*.7))+.30+.10*r;float bend=a+uFlap.y*.45*r*sin(uFlap.x-1.5-r*2.);vec3 p=vec3(r*uL*cos(bend)*uS,position.y*uL*.52,r*uL*sin(bend));vec4 m=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*vec3(-sin(bend)*uS,0.,cos(bend)));vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform sampler2D map;uniform float uT;varying vec2 vUv;varying vec3 vN,vV;void main(){vec4 t=texture2D(map,vUv);if(t.a<.02)discard;float f=1.-abs(dot(normalize(vN),normalize(vV)));float h=f*1.5+vUv.x*1.1+vUv.y*.7+.06*sin(uT);vec3 ir=.80+.24*cos(6.283*(h*.8+vec3(.0,.38,.68)));vec2 c=floor(vUv*vec2(70.,40.));float k=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5);float gl=step(.95,k)*smoothstep(.4,.05,length(fract(vUv*vec2(70.,40.))-.5))*pow(.5+.5*sin(uT*3.+k*700.),4.);vec3 col=mix(ir*vec3(1.,.93,.82),vec3(1.,.90,.62)*1.25,t.r)+gl*vec3(1.,.9,.6);gl_FragColor=vec4(col,t.a*(.24+.68*t.r+.18*f+.6*gl));}' })
  const w = new THREE.Mesh(g, m); w.frustumCulled = false; w.renderOrder = 3; w.position.set(s * .022, lower ? .115 : .165, .098); w.rotation.set(0, 0, s * (lower ? -.62 : .62)); return w
}
const beat = { value: new THREE.Vector2(0, .3) }

// ---- fairy dust she leaves behind
const DUST = 90
function dustPoints() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('life', new THREE.BufferAttribute(new Float32Array(DUST * 2), 2).setUsage(THREE.DynamicDrawUsage))
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 800 }, uT: clock }, vertexShader: 'attribute vec2 life;uniform float uPx,uT;varying float vA;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vA=sin(3.1416*clamp(life.x,0.,1.))*(.55+.45*sin(uT*9.+life.y*40.));gl_Position=projectionMatrix*m;gl_PointSize=uPx*(.035+.05*life.y)/max(-m.z,.4);}', fragmentShader: 'varying float vA;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-length(q)),x=.018/(q.x*q.y+.018)*s*s+s*s*s*.8;gl_FragColor=vec4(vec3(1.,.84,.48)*x*vA*1.5,1.);}' }))
  p.frustumCulled = false; p.renderOrder = 4; p.onBeforeRender = r => { p.material.uniforms.uPx.value = r.domElement.height }; return p
}

export function createGirl(P) {
  const her = P.sasindi, head = new THREE.Group(); head.position.set(0, .347, .010); P.torso.add(head)
  const lit = { vertexColors: true }, skin = soft(SKIN, { glow: .6, roughness: .5, sss: 1 }), GLIT = 'vec3 gp=vP*150.,gc=floor(gp);float hh=fract(sin(dot(gc,vec3(12.98,78.23,37.7)))*43758.5);diffuseColor.rgb+=vec3(1.,.85,.45)*step(.93,hh)*smoothstep(.45,.05,length(fract(gp)-.5))*(.15+1.1*pow(.5+.5*sin(uT*2.6+hh*900.),6.));'
  const MAT = { skin: soft(SKIN, { glow: .6, roughness: .5, sss: 1, ...lit }), dress: soft('#fff', { roughness: .42, glow: .5, tint: '#fff0a0', vhead: 'varying vec3 vP;', vert: 'vP=position;', head: 'varying vec3 vP;', frag: GLIT, ...lit }), trim: soft('#ffd467', { roughness: .24, metalness: .45, glow: .8, ...lit }), pearl: soft('#fff4e2', { roughness: .16, glow: .5, ...lit }), nail: soft('#f0a79b', { roughness: .16 }), tip: soft('#ffffff', { roughness: .16 }) }
  // one continuous figure, bent by the joints
  her.updateMatrixWorld(true); const toHer = her.matrixWorld.clone().invert(), bones = [P.torso]; for (const s of 'LR') bones.push(P['arm' + s], P['fore' + s], P['leg' + s], P['shin' + s])
  const skeleton = new THREE.Skeleton(bones, bones.map(b => toHer.clone().multiply(b.matrixWorld).invert())), parts = []; her.traverse(o => o.isMesh && parts.push(o))
  for (const o of parts) { const g = o.geometry, m = MAT[o.material.name] ?? soft(o.material.color, { roughness: .3 }), W = g.attributes._w, M = toHer.clone().multiply(o.matrixWorld); o.material = W ? m : skin; if (!W) continue
    const n = W.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = V(), N3 = new THREE.Matrix3().getNormalMatrix(M)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M).toArray(p, i * 3); const b = v.x < 0 ? 1 : 5; v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N3).normalize().toArray(q, i * 3)
      const w = [W.getX(i), W.getY(i), W.getZ(i), W.getW(i)], t = Math.max(0, 1 - w[0] - w[1] - w[2] - w[3]), all = [[t, 0], ...w.map((x, k) => [x, b + k])].sort((a, c) => c[0] - a[0]).slice(0, 4), sum = all.reduce((a, c) => a + c[0], 0); all.forEach(([x, k], j) => { si[i * 4 + j] = k; sw[i * 4 + j] = x / sum }) }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.deleteAttribute('_w')
    const s = new THREE.SkinnedMesh(g, m); s.frustumCulled = false; her.add(s); s.bind(skeleton, new THREE.Matrix4()); o.removeFromParent() }
  const [open, shut] = [faceOpen, faceShut].map(u => { const t = new THREE.TextureLoader().load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t })
  const put3 = (g, m, to, ...p) => { const o = new THREE.Mesh(g, m); o.position.set(...p); to.add(o); return o }
  const face = headMesh(open), hm = hairMat(); head.add(face, capMesh(hairMat(true)))      // only the hairline cuts pixels away: doing it everywhere would stop hidden hair being skipped
  for (const [s, e] of [[-1, P.earL], [1, P.earR]]) { head.add(e); e.position.set(s * .0985, .094, .004); e.scale.setScalar(1.25); e.rotation.y = s * .26; put3(new THREE.SphereGeometry(.0058, 12, 10), soft('#ffd467', { roughness: .25, metalness: .45 }), head, s * .1075, .060, -.010) }

  // combed hair and the bun hold their shape: build them once. The bun as a whole sways on its knot; fringe, tendrils and nape curls are simulated.
  const { up, bun, free } = hairLocks(), knot = new THREE.Group(), pivot = KNOT.clone().multiplyScalar(CM), still0 = { head: new THREE.Matrix4() }, once = (l, o) => { const s = new Strands(l, hm, o); s.reset(still0); s.draw(V(), still0); return s.mesh }, fine = l => l.w < .0013
  head.add(once(up.filter(l => !fine(l)), { K: 5, S: 2 }), once(up.filter(fine), { K: 3, S: 2 }), knot); knot.position.copy(pivot); const bm = once(bun.filter(l => !fine(l)), { K: 8, S: 3 }); bm.add(once(bun.filter(fine), { K: 3, S: 2 })); bm.position.copy(pivot).negate(); knot.add(bm); put3(new THREE.SphereGeometry(3.9 * CM, 20, 14), soft('#24130c'), bm, BUN.x * CM, (BUN.y - .3) * CM, BUN.z * CM).scale.setScalar(.92)
  const locks = new Strands(free, hm), sway = V(), swayV = V(), kp = V(), kv = V(), kl = V(), hinv = new THREE.Quaternion()
  const cloth = d => new Cloth(d, petalMat, soft('#ffdf7e', { roughness: .25, metalness: .35, glow: .9 }))
  const gown = cloth(GOWN), day = cloth(DAY), wings = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, l]) => wing(s, l)); P.torso.add(...wings)
  const group = new THREE.Group(), dust = dustPoints(), D = { p: dust.geometry.attributes.position.array, l: dust.geometry.attributes.life.array, v: new Float32Array(DUST * 3) }; for (let i = 0; i < DUST; i++) { D.l[i * 2] = 2; D.l[i * 2 + 1] = Math.random() }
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

  const last = V(NaN), move = V(), carry = V(), wind = V(); let blinkAt = 2, wasBall = 0, yaw = 0
  /** advance hair and cloth. ball 0..1 turns the day dress into the gown; still = no motion wanted */
  function update(dt, time, { ball = 0, still = false, breeze = 1, happy = false, ground = her.position.y, speed = 0 } = {}) {
    her.updateMatrixWorld(true); colliders()
    const fresh = Number.isNaN(last.x); move.copy(her.position).sub(fresh ? her.position : last); last.copy(her.position); const far = move.length()
    // she covers ground far faster than anyone walks: hand cloth and hair only a walking pace of it, carry them along for the rest
    carry.copy(move).multiplyScalar(far > 0 ? 1 - Math.min(.45, 1.5 * Math.max(dt, .001) / far) : 0)
    const spun = Math.atan2(Math.sin(her.rotation.y - yaw), Math.cos(her.rotation.y - yaw)), most = 4.5 * dt, turn = spun - THREE.MathUtils.clamp(spun, -most, most); yaw = her.rotation.y
    gown.show(ball > .02); day.show(ball < .5)
    const m = P.torso.matrixWorld.elements, tilt = [-m[4] / Math.max(.4, m[5]), -m[6] / Math.max(.4, m[5])]
    const env = { head: head.matrixWorld, waist: P.torso.matrixWorld, floor: ground + .012, tilt: tilt, yaw: her.rotation.y, grow: lerp(.45, 1, ball), hair: hairHits, legs: legHits, time, wind: wind.set(Math.sin(time * .9) * .5 + Math.sin(time * 2.3) * .3, 0, Math.cos(time * .7) * .45).multiplyScalar(breeze) }
    const sims = [locks, ...(ball > .02 ? [gown] : []), ...(ball < .5 ? [day] : [])]
    const jump = fresh || far > 3, settle = s => { s.reset(env); for (let i = 0; i < 50; i++) s.step(1 / 60, env) }
    if (jump || (still && far > 1e-4)) { if (still) env.wind.set(0, 0, 0); sims.forEach(settle) }
    else { if (ball > .02 && wasBall <= .02) settle(gown); if (ball < .5 && wasBall >= .5) settle(day)
      if (!still && dt > 0) { const n = Math.min(3, Math.ceil(dt / .0175)), h = Math.min(dt, .05) / n; for (const s of sims) { s.carry(carry, turn, her.position); for (let i = 0; i < n; i++) s.step(h, env, (i + 1) / n) } } }
    knot.getWorldPosition(kp); if (jump || still || dt <= 0) { sway.set(0, 0, 0); swayV.set(0, 0, 0); kv.set(0, 0, 0) }
    else { const h = Math.min(dt, .04); kl.sub(kp).divideScalar(-h); kv.sub(kl); swayV.addScaledVector(kv.clampLength(0, .6), .5).addScaledVector(sway, -190 * h).multiplyScalar(Math.exp(-7 * h)); sway.addScaledVector(swayV, h).clampLength(0, .014); kv.copy(kl) }
    kl.copy(kp); const bend = move.copy(sway).applyQuaternion(head.getWorldQuaternion(hinv).invert()); knot.rotation.set(bend.z / .06, 0, -bend.x / .06)
    if (!still) { clock.value = time; beat.value.x += dt * (7 + 13 * Math.min(1, speed / 6)); beat.value.y = .30 + .12 * Math.min(1, speed / 6)
      for (let i = 0, born = 0; i < DUST; i++) { const k = i * 3; D.l[i * 2] += dt / (1.3 + D.l[i * 2 + 1] * 1.6)
        if (D.l[i * 2] >= 1 && born < 2 && Math.random() < dt * (speed > .5 ? 40 : 14)) { born++; const a = Math.random() * 6.283, r = .15 + Math.random() * .55; D.l[i * 2] = 0; D.p[k] = her.position.x + Math.cos(a) * r; D.p[k + 1] = her.position.y + .15 + Math.random() * 1.35; D.p[k + 2] = her.position.z + Math.sin(a) * r; D.v[k] = (Math.random() - .5) * .25; D.v[k + 1] = -.05 - Math.random() * .22; D.v[k + 2] = (Math.random() - .5) * .25 }
        else for (let c = 0; c < 3; c++) D.p[k + c] += D.v[k + c] * dt } dust.geometry.attributes.position.needsUpdate = dust.geometry.attributes.life.needsUpdate = true }
    dust.visible = !still; wasBall = ball; group.position.copy(her.position); for (const s of sims) s.draw(her.position, env)
    const t = time - blinkAt; if (t > .13) blinkAt = time + 1.6 + Math.random() * 3.6; const tex = !still && (t > 0 || happy) ? shut : open; if (face.material.map !== tex) face.material.map = tex
  }
  return { head, group, dust, update, sims: { locks, gown, day } }
}
