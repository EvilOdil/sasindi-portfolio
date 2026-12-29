// The flowers of the journey. They stand where the baked ones stood (tools/flowers.mjs, flowers.json), in the same light, and grow finer the nearer she comes to the end:
// the simple ones of every day at the cottages, crocuses and white winter roses in the snow, the roses of the castle, and on the terrace the fullest of all.
import * as THREE from 'three'
import { px, gz, half } from './land.js'

const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
// one flower, a unit across and about as high. A row is a ring of petals: how many, how far out, how high, how wide each, how much the lip rolls over, how light
const KINDS = [
  { rings: [[5, 1.10, .30, .80, .05, 1.10]], heart: [.26, .20], notch: -.22 },
  { rings: [[13, 1.12, .16, .74, .02, 1.10]], heart: [.34, .20], notch: -.10 },
  { rings: [[5, 1.10, .42, .94, .05, 1.02], [5, .86, .56, .80, .06, 1.06]], heart: [.24, .34], notch: -.14, stamens: 11 },
  { rings: [[5, 1.10, .60, .96, .26, 1.04], [5, .86, .84, .98, .22, 1], [5, .62, .98, 1.02, .15, .93], [4, .40, 1.06, 1.12, .08, .84], [3, .21, 1.08, 1.3, .03, .72]], notch: -.05, fine: 3 },
  { rings: [[6, 1.16, .50, .90, .34, 1.10], [6, .98, .74, .92, .30, 1.05], [6, .80, .94, .94, .24, 1], [5, .61, 1.06, 1.0, .17, .94], [5, .44, 1.13, 1.02, .11, .86], [4, .28, 1.16, 1.12, .06, .77], [3, .14, 1.15, 1.3, .02, .66]], notch: -.07, fine: 3 }]
function flower({ rings, heart, notch, stamens = 0, fine = 2 }) {
  const p = [], k = [], idx = [], put = (x, y, z, a, b) => { p.push(x, y, z); k.push(a, b); return p.length / 3 - 1 }
  rings.forEach(([n, R, H, wide, curl, lum], ring) => { for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832 + ring * .62 + .12 * Math.sin(i * 7 + ring), W = Math.PI / n * 1.28 * wide, A = ring < 3 ? 4 : 2, B = fine, start = p.length / 3, own = lum * (1 + .05 * Math.sin(i * 5.1 + ring * 2))
    for (let v = 0; v <= B; v++) for (let u = 0; u <= A; u++) { const t = v / B, s = u / A * 2 - 1, open = Math.sin(t * Math.PI / 2) ** .85, tip = t * t * t, r = R * (.13 + .87 * open + curl * .55 * tip) * (1 - .06 * s * s) * (1 + notch * tip * (Math.abs(s) - .55)), a = a0 + s * W * (.50 + .62 * Math.sin(Math.min(1, t * 1.15) * 1.9)) * (1 - .24 * tip)
      put(Math.cos(a) * r, H * (t ** 1.35 - curl * .55 * tip - .10 * s * s * t), Math.sin(a) * r, own * (.46 + .50 * t + .20 * tip - .17 * s * s * t + (s ? 0 : .03)), 0); if (u < A && v < B) { const q = start + v * (A + 1) + u; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1) } } } })
  if (heart) { const [r, h] = heart, c = put(0, h, 0, 1.15, 1), e = Array.from({ length: 7 }, (_, i) => put(Math.cos(i * .8976) * r, h * .72, Math.sin(i * .8976) * r, .8, 1)); e.forEach((v, i) => idx.push(c, e[(i + 1) % 7], v)) }
  for (let i = 0; i < stamens; i++) { const a = i / stamens * 6.2832, c = Math.cos(a), s = Math.sin(a), r = .34 + .07 * (i % 3), a1 = put(c * .1 - s * .012, .1, s * .1 + c * .012, .7, 1), b1 = put(c * .1 + s * .012, .1, s * .1 - c * .012, .7, 1), d = [[-.04, 0], [.04, 0], [0, .06]].map(([q, h]) => put(c * r - s * q, .50 + h, s * r + c * q, 1.3, 1)); idx.push(a1, b1, d[2], ...d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('kin', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(idx); return g
}
// a crocus: six slender petals in a cup on a pale stalk, and three blades
function crocus() {
  const p = [], k = [], idx = [], put = (x, y, z, a, b) => { p.push(x, y, z); k.push(a, b); return p.length / 3 - 1 }
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, o = i % 2 ? .86 : 1, at = (r, h, d) => [Math.cos(a + d) * r * o, h, Math.sin(a + d) * r * o], q = [[...at(.05, .95, 0), .55], [...at(.24, 1.28, -.62), .85], [...at(.30, 1.28, 0), .95], [...at(.24, 1.28, .62), .85], [...at(.25, 1.62, -.34), 1.05], [...at(.25, 1.62, .34), 1.05], [...at(.22, 1.84, 0), 1.2]].map(v => put(...v, 0)); for (const t of [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 5, 3], [2, 4, 6], [2, 6, 5]]) idx.push(...t.map(v => q[v])) }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5, c = Math.cos(a), s = Math.sin(a); idx.push(put(c * .02 - s * .022, 0, s * .02 + c * .022, .6, -1), put(c * .02 + s * .022, 0, s * .02 - c * .022, .6, -1), put(c * .4, .95, s * .4, 1.2, -1)) } idx.push(put(-.03, 0, 0, .7, 2), put(.03, 0, 0, .7, 2), put(0, 1, 0, 1, 2))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('kin', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(idx); return g
}
// a sprig of leaves: one picture, bent a little along its length
const sprigGeo = () => { const p = [], t = [], idx = []; for (let i = 0; i < 3; i++) for (const v of [0, 1]) { p.push(i / 2, -.16 * (i / 2) ** 2, (v - .5) * .86); t.push(i / 2 * .5, v) } for (const i of [0, 2]) idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(idx); return g }

/** the rose beds in the court of the castle: x, metres along the path, size, colour of the roses */
export const BEDS = [-1, 1].flatMap(s => [165, 169].flatMap(y => [[s * 6, y + 1, 1.3, [.60, .585, .56]], [s * 8, y, 1.4, [.60, .026, .044]]]))

/** list: flowers.json; material: how things outdoors are drawn (nature.js); climb: places in the ivy of the castle [x, metres, height, out x, out z]; settle: where the bushes inside have been lifted to */
export function createFlowers({ list, material, sprig, uTime, glow, climb, lift, mobile }) {
  const R = dice(77), outside = new THREE.Group(), inside = new THREE.Group(), hall = new THREE.Group(); inside.add(hall)
  // spot, turn and size, which way it leans, colour
  const HEAD = 'attribute vec3 spot,own;attribute vec2 turn;attribute vec2 lean;attribute vec2 kin;', PLACE = `float cc=cos(turn.x),ss=sin(turn.x);vec3 q=position*turn.y;q.xz=mat2(cc,ss,-ss,cc)*q.xz;vec3 up=normalize(vec3(lean.x,1.,lean.y)),ax=normalize(cross(up,vec3(0.,0.,1.)));q=ax*q.x+up*q.y+cross(ax,up)*q.z;`
  const TINT = 'vCol=kin.y>.5&&kin.y<1.5?mix(vec3(dot(own,vec3(.4,.4,.2))),vec3(.75),.12)*vec3(1.5,1.02,.30)*kin.x:own*kin.x;'
  const own = (vert, frag = '', more = {}, head = '') => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime, ...more }, vertexShader: `varying vec3 vCol;uniform float uTime;${HEAD}${head}void main(){${PLACE}vec3 w=spot+q;${vert}gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(w,1.);}`, fragmentShader: `varying vec3 vCol;${head.replace(/attribute[^;]*;/g, '')}void main(){vec3 lit=vCol;float a=1.;${frag}gl_FragColor=vec4(lit,a);}` })
  const CUT = 'vec4 g=texture2D(uSprig,vT);a=clamp((g.a-.5)/max(fwidth(g.a),.02)+.5,0.,1.);if(a<.03)discard;lit*=g.rgb*1.75;'
  const petal = [material(`${PLACE}w=spot+q;${TINT}`, '', { both: true, head: HEAD }), own(TINT)], leafHead = HEAD + 'varying vec2 vT;uniform sampler2D uSprig;', leaf = [material(`${PLACE}w=spot+q;vCol=own;vT=uv+vec2(kin.x,0.);`, 'float a;' + CUT, { both: true, head: leafHead, more: { uSprig: { value: sprig } } }), own('vCol=own;vT=uv+vec2(kin.x,0.);', CUT, { uSprig: { value: sprig } }, 'varying vec2 vT;uniform sampler2D uSprig;')]
  leaf[0].fragmentShader = leaf[0].fragmentShader.replace(/,1\.\);\}$/, ',a);}'); for (const m of leaf) m.alphaToCoverage = true
  const box = new THREE.Box3(), v = new THREE.Vector3()
  // many of one kind, in stretches along the path so those behind her cost nothing: each [x, y (height), z, turn, size, lean x, lean z, r, g, b, (kin)]
  const grow = (base, mat, all, into, kin) => { const by = new Map(); for (const l of all) { const k = Math.floor(-l[2] / 16); by.has(k) ? by.get(k).push(l) : by.set(k, [l]) }
    for (const [k, some] of by) { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const a in base.attributes) g.setAttribute(a, base.attributes[a]); let at = 0; for (const [name, n] of [['spot', 3], ['turn', 2], ['lean', 2], ['own', 3], ...kin ? [['kin', 2]] : []]) { const d = new Float32Array(some.length * n); some.forEach((l, i) => { for (let c = 0; c < n; c++) d[i * n + c] = l[at + c] ?? 0 }); g.setAttribute(name, new THREE.InstancedBufferAttribute(d, n)); at += n }
      g.instanceCount = some.length; box.makeEmpty(); for (const l of some) box.expandByPoint(v.set(l[0], l[1], l[2])); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += .5; const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 1 + (k + .5) * .016; into.add(m) } }
  const kinds = KINDS.map(flower), heads = KINDS.map(() => [[], []]), leaves = [[], []], halls = [[], []]
  const plant = (kind, x, y, h, r, own, lx, ly, green, where, collar = 2) => { const bud = kind > 2 && R() < .16, d = Math.hypot(lx, ly), s = Math.min(1.15, d * 1.9 + .15) / (d + .001), tx = lx * s + (R() - .5) * .3, tz = -ly * s + (R() - .5) * .3, big = r * [1.05, 1.08, 1.12, 1.16, 1.24][kind] * (.9 + .25 * R()) * (bud ? .56 : 1)
    const row = [x, h + (bud ? r * .5 : 0), -y, R() * 6.283, big, tx, tz, ...own]; (where === 2 ? halls[0] : heads[kind][where]).push(row)
    // a collar of leaves under it
    if (green) for (let i = 0; i < collar; i++) { const k = .85 + .45 * R(), a = R() * 6.283; (where === 2 ? halls[1] : leaves[where]).push([x, h - r * (.45 + .5 * R()), -y, a, r * (2.0 + 1.0 * R()), tx * .8 + (R() - .5) * .5, tz * .8 + (R() - .5) * .5, ...green.map(c => c * k), R() < .5 ? 0 : .5, 0]) } }
  const each = (name, f) => (list[name] || []).forEach(l => f(l[0], l[1], l[2], l[3], [l[4], l[5], l[6]], l[7], l[8], [l[9], l[10], l[11]]))
  // the village has the flowers of every day, bed by bed of one kind: daisies, buttercups, pink and blue ones with five petals. No roses there; those are the castle's
  const DAILY = [[1, .84, .82, .76], [0, .86, .62, .10], [1, .84, .82, .76], [0, .80, .42, .52], [0, .34, .42, .80], [1, .88, .74, .30], [0, .84, .80, .74]]
  each('village', (x, y, h, r, c, lx, ly, g) => { const l = Math.min(1.5, Math.max(...c) / .62), n = Math.sin(Math.round((x - lx) * .8) * 12.9898 + Math.round((y - ly) * .8) * 78.233) * 43758.5453, [kind, ...tone] = DAILY[Math.floor((n - Math.floor(n)) * 7)], k = (.12 + l) * (.80 + .22 * R()); plant(kind, x, y, h, r * (kind ? .70 : .66) * (.85 + .3 * R()), [tone[0] * k, tone[1] * k * .96, tone[2] * k * .86], lx, ly, r > .09 ? g : null, 0, 1) })
  each('forest', (x, y, h, r, c, lx, ly, g) => plant(2, x, y, h, r * .80, c, lx, ly, g, 0))
  // the rose beds before the castle doors are grown anew: a round bush each, leaves all over, roses where they find the light
  const ball = new THREE.IcosahedronGeometry(1, 4), dark = material('w=(modelMatrix*vec4(position,1.)).xyz;vCol=vec3(.050,.082,.040)*(.7+.5*normal.y);', '')
  for (const [x, y, k, tone] of BEDS) { const c = [.60 * k, .60 * k, .50 * k], m = new THREE.Mesh(ball, dark); m.position.set(x, 16 + c[1] * .92, -y); m.scale.set(c[0] * .86, c[1] * .86, c[0] * .86); m.renderOrder = 1.166; outside.add(m)
    const on = (e, a, f = 1) => { const v = [Math.cos(a) * Math.cos(e) * c[0] * f, Math.sin(e) * c[1] * f, Math.sin(a) * Math.cos(e) * c[0] * f]; return [x + v[0], 16 + c[1] * .92 + v[1], y - v[2], v] }
    for (let i = 0, n = mobile ? 230 : 360; i < n; i++) { const e = Math.asin(1 - 1.62 * (i + .5) / n), a = i * 2.39996 + R() * .5, [X, h, Y, v] = on(e, a, .93 + .1 * R()), q = .75 + .5 * R(), up = .55 + .45 * Math.max(0, Math.sin(e)), s = 1 / (.35 + Math.max(0, Math.sin(e))); leaves[0].push([X, h, -Y, R() * 6.283, .27 + .12 * R(), v[0] / c[0] * s * .9 + (R() - .5) * .6, v[2] / c[0] * s * .9 + (R() - .5) * .6, .17 * q * up, .25 * q * up, .12 * q * up, R() < .5 ? 0 : .5, 0]) }
    for (let i = 0, n = 17; i < n; i++) { const e = .12 + 1.3 * ((i * .618 + R() * .2) % 1), a = i * 2.39996 + R() * .6, [X, h, Y, v] = on(e, a, 1.02), q = .82 + .3 * R(); plant(3, X, Y, h, .062 + .024 * R(), tone.map(t => t * q), v[0] * .8, -v[2] * .8, null, 0) } }
  // a red rose is red also by candle and by moonlight; what the light of the place does is only a little lighter or darker
  const red = (c, low, more, blue) => c[0] > 2 * c[1] ? (r => [r, r * .050, r * blue])(low + more * Math.min(1, Math.max(...c) / .16)) : null
  const pale = v => { const l = Math.max(...v); return v.map(c => c + (l - c) * .06) }
  each('ballroom', (x, y, h, r, c, lx, ly, g) => plant(3, x, y, h + lift(x, y, h), r * .84, red(c, .30, .20, .055) || pale(c), lx, ly, g, 2))
  each('terrace', (x, y, h, r, c, lx, ly, g) => plant(mobile ? 3 : 4, x, y, h + lift(x, y, h), r * .80, red(c, .21, .17, .085) || pale(c).map(v => v * 1.2 + .003), lx, ly, g, 1, 3))
  // small white roses in the ivy of the castle
  for (const [x, y, h, nx, nz] of climb) { const k = .85 + .3 * R(), r = .046 + .03 * R(); plant(3, x + nx * .16, y - nz * .16, h, r, [.50 * k, .49 * k, .47 * k], nx * .7 + (R() - .5) * .3, -nz * .7, null, 0) }
  // crocuses push up through the snow beside the road, a few at first, more towards the bridge
  const early = [], TONE = [[.46, .36, .72], [.62, .55, .82], [.80, .80, .88]]
  for (let g = 0, n = mobile ? 26 : 52; g < n; g++) { const y0 = 84 + 54 * R() ** .8, side = R() < .5 ? -1 : 1, o = half(y0) + .45 + 1.7 * R() ** 1.5, tone = TONE[Math.floor(R() * 3)]; for (let i = 0, m = 4 + 6 * R(); i < m; i++) { const y = y0 + (R() - .5) * .9, x = px(y) + side * (o + (R() - .5) * .7), k = .85 + .3 * R(); if (Math.abs(x - px(y)) < half(y) + .22) continue; const l = glow(x, y); early.push([x, gz(x, y) - .02, -y, R() * 6.283, .085 + .045 * R(), (R() - .5) * .35, (R() - .5) * .35, ...tone.map((c, j) => c * k * l[j] * 1.1)]) } }
  grow(crocus(), material(`${PLACE}w=spot+q;vCol=kin.y>1.5?own*vec3(.8,.95,.8)*kin.x:kin.y<-.5?dot(own,vec3(.5))*vec3(.22,.38,.17)*kin.x:own*kin.x;`, '', { both: true, head: HEAD }), early, outside)
  heads.forEach((h, k) => h.forEach((l, w) => l.length && grow(kinds[k], petal[w], l, w ? inside : outside))); leaves.forEach((l, w) => l.length && grow(sprigGeo(), leaf[w], l, w ? inside : outside, true)); grow(kinds[3], petal[1], halls[0], hall); grow(sprigGeo(), leaf[1], halls[1], hall, true)
  return { outside, inside, hall }
}
