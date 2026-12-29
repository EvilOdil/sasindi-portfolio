// The furniture of the library that is not baked: four round tables with the books that used to lie about on the boards, and the curtains of its two windows.
import * as THREE from 'three'
import { gilt, wire, lathe, join, bare } from './gilt.js'
import { drapes } from './drape.js'

const H = 16, TOPS = .84
/** x, metres along the path, turn, what lies on it; the first two are the ones with a candle */
export const TABLES = [[-4.6, 192.6, .3, 'stack'], [4.4, 203.5, -.4, 'stack'], [5.4, 187, .9, 'open'], [-5.2, 209, 2.2, 'open']]
const lit = (g, col) => { const n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const l = .30 + .62 * Math.max(0, n.getY(i)) + .26 * Math.max(0, n.getZ(i) * .8 + n.getX(i) * .3) + .10 * Math.max(0, -n.getX(i)); c.set(col.map(v => v * l), i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
const TONES = [[.150, .014, .016], [.016, .034, .070], [.018, .058, .030], [.150, .072, .020], [.060, .018, .036], [.145, .095, .044]], PAPER = [.27, .19, .095], WOOD = [.066, .024, .0095]
// a closed book lying down: two boards, a rounded back, the pages a little inside, two gold lines over the back
const book = (w, d, h, tone, paint, gold) => { const b = .012; paint(new THREE.BoxGeometry(w, b, d).translate(0, b / 2, 0), tone); paint(new THREE.BoxGeometry(w, b, d).translate(0, h - b / 2, 0), tone); paint(new THREE.CylinderGeometry(h / 2, h / 2, w, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, .55).translate(0, h / 2, d / 2 - .002), tone); paint(new THREE.BoxGeometry(w - .03, h - 2 * b, d - .025).translate(0, h / 2, .006), PAPER)
  for (const x of [-.34, .34]) gold(wire(Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + i / 6 * Math.PI; return [x * w, h / 2 + Math.sin(a) * (h / 2 + .001), d / 2 + Math.cos(a) * h * .28] }), .004, false, 2)) }
export function createLibrary() {
  const root = new THREE.Group(), wood = [], gold = [], dice = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(41)
  for (const [x, y, turn, what] of TABLES) { const M = new THREE.Matrix4().makeRotationY(turn).setPosition(x, H, -y), W = (g, c, m = M) => wood.push(lit(bare(g).applyMatrix4(m), c)), G = (g, m = M) => gold.push(bare(g).applyMatrix4(m))
    // a round top with a moulded edge, a turned stem, three feet that sweep out
    W(lathe([[.001, .775], [.20, .775], [.66, .79], [.71, .80], [.735, .815], [.735, .828], [.722, TOPS], [.001, TOPS]], 56), WOOD); W(lathe([[.17, .775], [.12, .745], [.055, .715], [.045, .66], [.062, .60], [.085, .53], [.088, .47], [.066, .40], [.045, .345], [.06, .32], [.085, .30], [.085, .24], [.06, .20], [.03, .17], [.001, .165]], 28), WOOD)
    for (let i = 0; i < 3; i++) { const a = i * 2.0944, at = (r, h) => [Math.cos(a) * r, h, Math.sin(a) * r]; W(wire([at(.05, .27), at(.17, .27), at(.29, .17), at(.38, .065), at(.46, .035)], .026), WOOD); W(new THREE.SphereGeometry(.036, 12, 10).scale(1.2, .8, 1.2).translate(...at(.47, .03)), WOOD) }
    G(wire(Array.from({ length: 40 }, (_, i) => [Math.cos(i * .15708) * .70, TOPS + .0005, Math.sin(i * .15708) * .70]), .0045, true, 2)); G(wire(Array.from({ length: 16 }, (_, i) => [Math.cos(i * .3927) * .066, .60, Math.sin(i * .3927) * .066]), .007, true, 2))
    const pile = (px, pz, n, first) => { let h = TOPS; for (let i = 0; i < n; i++) { const t = .062 + .03 * dice(), m = new THREE.Matrix4().makeRotationY(first + (dice() - .5) * .5).setPosition(px, h, pz).premultiply(M); book(.46 - i * .025, .33 - i * .018, t, TONES[Math.floor(dice() * 6)], (g, c) => W(g, c, m), g => G(g, m)); h += t + .001 } }
    if (what === 'stack') { const c = Math.cos(turn), s = Math.sin(turn); pile(.24 * c, .24 * s, 4, -turn + .1) }      // away from the candle, which stands a little to the left
    else { pile(-.30, -.20, 3, .5)
      // an open book: its pages rise in two soft curves from the fold
      const m = new THREE.Matrix4().makeRotationY(-.35).setPosition(.22, TOPS, .14).premultiply(M), page = (side, up) => { const g = new THREE.PlaneGeometry(.25, .34, 10, 1).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = (P.getX(i) + .125) / .25; P.setXYZ(i, side * t * .25, up + .042 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** .7 * (1 - t * .45) + .008, P.getZ(i)) } if (side < 0) g.index.array.reverse(); g.computeVertexNormals(); return g }
      for (const side of [-1, 1]) { W(page(side, .012), [.36, .27, .145], m); W(new THREE.BoxGeometry(.265, .010, .365).translate(side * .133, .005, 0), TONES[0], m); W(new THREE.BoxGeometry(.245, .014, .335).translate(side * .124, .015, 0), PAPER, m) } G(wire([[.004, .03, -.17], [.006, .034, 0], [.004, .03, .17], [.02, .012, .22]], .0045), m) } }
  const all = new THREE.Mesh(join2(wood), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); root.add(all, new THREE.Mesh(join(gold), gilt))
  // each stands in its own soft shade
  for (const [x, y] of TABLES.slice(2)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){float r=dot(p,p);gl_FragColor=vec4(.012,.005,.003,.62*exp(-r*3.6)*smoothstep(1.,.6,r));}' })); m.position.set(x, H + .012, -y); m.renderOrder = -1; root.add(m) }
  // wine red velvet at the two windows, on a rod with a bud at either end
  for (const s of [-1, 1]) { root.add(drapes({ x: s * 7.2, half: 1.98, top: () => H + 10.12, foot: H + 3.78, tie: H + 6.5, z: -215.72, reach: .66, pleats: 5, base: [.105, .009, .015], sheen: [.17, .028, .026], U: 64, T: 40 })); const rod = new THREE.Mesh(join([bare(new THREE.CylinderGeometry(.035, .035, 4.2, 14).rotateZ(Math.PI / 2)), ...[-1, 1].flatMap(q => [bare(new THREE.SphereGeometry(.075, 16, 12).scale(1.3, 1, 1).translate(q * 2.16, 0, 0)), bare(new THREE.SphereGeometry(.035, 12, 10).translate(q * 2.28, 0, 0))])]), gilt); rod.position.set(s * 7.2, H + 10.14, -215.72); root.add(rod) }
  return root
}
const join2 = list => { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), g = new THREE.BufferGeometry(); for (const k of ['position', 'color']) { const d = new Float32Array(n * 3); let at = 0; for (const q of list) { d.set(q.attributes[k].array, at); at += q.attributes[k].array.length } g.setAttribute(k, new THREE.BufferAttribute(d, 3)) } return g }

/** what of the baked library makes way: the loose books on the floor (their places are kept in `spots`), two of the four armchairs, the two old tables with their books (not their candles), and the old window curtains */
export const clear = spots => [
  { z: [178, 215], piece: ({ min, max, mid, size }) => { const x = Math.abs(mid[0]); if (x > 2.4 && x < 9.3 && min[1] > 15.97 && max[1] > 16.02 && max[1] < 16.835 && size[1] < .13 && Math.max(size[0], size[2]) < .72 && ![[-5.4, 186], [5.4, 187], [-5.2, 209], [5.6, 198.5], [5.3, 192], [-6, 198]].some(([a, b]) => Math.hypot(mid[0] - a, mid[2] + b) < .7)) { if (max[1] < 16.12) spots.push([mid[0], mid[2]]); return 'drop' } } },
  { z: [185.5, 210.5], piece: ({ min, max, mid, size }) => { if (min[1] > 15.95 && max[1] > 16.03 && [[5.4, 187], [-5.2, 209]].some(([a, b]) => Math.hypot(mid[0] - a, mid[2] + b) < 1 && Math.max(...size) < 1.5) && max[1] < 18) return 'drop'
    for (const [a, b] of TABLES.slice(0, 2)) if (Math.hypot(mid[0] - a, mid[2] + b) < .85 && min[1] > 15.95 && max[1] > 16.03 && max[1] < 17.6 && Math.max(...size) < 1.7 && !(Math.hypot(mid[0] - a + .35, mid[2] + b) < .09 && Math.max(size[0], size[2]) < .22)) return 'drop' } },
  { z: [215.3, 216.06], piece: ({ min, max, mid, size }) => { const x = Math.abs(mid[0]); return x > 5.3 && x < 9.1 && min[1] > 19.7 && max[1] < 26.2 && size[0] < 1.4 && (max[2] > -215.8 && size[1] > .3 || (size[1] < .4 && Math.abs(mid[1] - 22.6) < 1.2 && size[0] > .3)) && 'drop' } }]
/** the shade the books had left on the boards is taken away: round each spot the floor is brought to the light it has a little further out */
export function heal(root, spots) {
  const at = []; for (const s of spots) if (!at.some(a => Math.hypot(a[0] - s[0], a[1] - s[1]) < .3)) at.push(s); if (!at.length) return at.length
  const N = 8, STEP = .15, v = new THREE.Vector3(), near = at.map(() => []); root.updateMatrixWorld(true)
  root.traverse(o => { const c = o.isMesh && o.geometry.attributes.color, P = c && o.geometry.attributes.position; if (!c) return; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.y > 16.012 || v.y < 15.99 || v.z > -177 || v.z < -215 || Math.abs(v.x) < 1.72) continue; at.forEach((a, k) => { const r = Math.hypot(v.x - a[0], v.z - a[1]); if (r < N * STEP) near[k].push([c, i, r]) }) } })
  for (const list of near) { const sum = new Float32Array(N), n = new Float32Array(N); for (const [c, i, r] of list) { const b = Math.min(N - 1, r / STEP | 0); sum[b] += c.getX(i) + c.getY(i); n[b]++ } const mean = Array.from(sum, (s, b) => n[b] > 2 ? s / n[b] : 0), out = Math.max(mean[N - 1], mean[N - 2]); if (!out) continue
    const k = mean.map(m => m ? Math.min(6, Math.max(1, out / m)) : 1); for (const [c, i, r] of list) { const q = Math.max(0, r / STEP - .5), b = Math.min(N - 1, q | 0); let f = k[b] + (k[Math.min(N - 1, b + 1)] - k[b]) * Math.min(1, q - b); const have = c.getX(i) + c.getY(i); f = Math.max(1, Math.min(f, out * 1.03 / Math.max(have, .01))); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); c.needsUpdate = true } }
  return at.length
}
