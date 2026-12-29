// The way out of the ballroom to the terrace: two tall doors of glass in slender gold frames, and over them a window like half a rose. As she comes near they swing out into the night.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const FLOOR = 16, R = 2.97, TOP = 4.98, AT = 295.12, W = R - .012
const gild = (g, k = 1) => { g.computeVertexNormals(); const n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = Math.abs(n.getZ(i)), l = (.34 + .62 * Math.max(0, z * .72 + y * .5 + x * .25) ** 1.6 + .5 * Math.max(0, z * .75 + y * .62) ** 14) * k; c.set([.47 * l, .285 * l, .088 * l], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g }
const bar = (x0, y0, x1, y1, w, d = .05) => new THREE.BoxGeometry(x1 - x0 || w, y1 - y0 || w, d).translate((x0 + x1) / 2, (y0 + y1) / 2, 0).toNonIndexed()
const wire = (pts, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), closed), pts.length * 5, r, 7, closed).toNonIndexed()
const metal = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
// glass is hardly there: a breath of blue, and long soft streaks where the candles of the room lie in it
const glass = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {}, vertexShader: 'varying vec3 p,w;void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 p,w;void main(){vec3 v=normalize(w-cameraPosition);float d=p.x*.55+p.y+v.x*2.6-v.y*3.,s=pow(.5+.5*sin(d*1.35+.6),14.)*.8+pow(.5+.5*sin(d*1.35+1.5),40.)*.5,low=smoothstep(5.,.4,p.y);gl_FragColor=vec4(mix(vec3(.16,.22,.46),vec3(.85,.62,.34),clamp(s*.7+low*.12,0.,1.)),.055+.13*s+.03*low);}` })

export function createGlass() {
  const root = new THREE.Group(), pane = glass(), F = .1, BASE = .92
  // one leaf, its hinge at x = 0: frame, a panel below, the glass above in tall lights with arched heads
  const parts = [bar(0, .02, F, TOP, F, .075), bar(W - F, .02, W, TOP, F, .075), bar(F, .02, W - F, .2, 0, .075), bar(F, TOP - F, W - F, TOP, F, .075), bar(F, BASE - .05, W - F, BASE + .05, 0, .075)]
  const inner = W - 2 * F, c = inner / 3, top = TOP - F - .16
  for (const i of [1, 2]) parts.push(bar(F + i * c - .014, BASE, F + i * c + .014, TOP - F, 0, .04))
  for (const h of [2.05, 3.15]) parts.push(bar(F, h - .012, W - F, h + .012, 0, .036))
  for (let i = 0; i < 3; i++) { const m = F + (i + .5) * c, r = c / 2; parts.push(wire(Array.from({ length: 13 }, (_, k) => { const a = Math.PI * k / 12; return [m + Math.cos(a) * r, top - r + Math.sin(a) * r] }), .013)) }
  // on the panel a line of gold, and in it a small rose between two tendrils
  const box = [[F + .14, .3], [W - F - .14, .3], [W - F - .14, .78], [F + .14, .78]]; box.forEach((a, i) => { const b = box[(i + 1) % 4], h = a[1] === b[1]; parts.push(bar(Math.min(a[0], b[0]) - (h ? .008 : 0), Math.min(a[1], b[1]), Math.max(a[0], b[0]) + (h ? .008 : 0), Math.max(a[1], b[1]), .016, .078)) })
  const mid = W / 2; for (const s of [-1, 1]) parts.push(wire([[.10, .54], [.30, .63], [.52, .57], [.68, .47], [.84, .50], [.87, .59], [.79, .62], [.75, .56]].map(([x, y]) => [mid + s * x, y]), .010).translate(0, 0, .036))
  for (const [r, n] of [[.085, 5], [.045, 3]]) parts.push(wire(Array.from({ length: n * 6 }, (_, k) => { const a = k / n / 6 * 6.2832; return [mid + Math.cos(a) * r * (.72 + .30 * Math.abs(Math.sin(a * n / 2))), .54 + Math.sin(a) * r * (.72 + .30 * Math.abs(Math.sin(a * n / 2)))] }), .009, true).translate(0, 0, .036))
  // a long handle by the meeting edge
  for (const z of [-.085, .085]) parts.push(new THREE.CapsuleGeometry(.018, .5, 6, 12).translate(W - .05, 1.42, z).toNonIndexed()); for (const y of [1.2, 1.64]) parts.push(new THREE.CylinderGeometry(.012, .012, .17, 10).rotateX(Math.PI / 2).translate(W - .05, y, 0).toNonIndexed())
  const frame = gild(mergeGeometries(parts.map(g => { for (const a in g.attributes) if (a !== 'position') g.deleteAttribute(a); return g }))), sheet = new THREE.PlaneGeometry(inner, TOP - F - BASE).translate(F + inner / 2, (TOP - F + BASE) / 2, 0)
  const board = new THREE.PlaneGeometry(inner, BASE - .2).translate(F + inner / 2, (BASE + .2) / 2, 0), wood = new THREE.MeshBasicMaterial({ color: '#8a6a48', side: THREE.DoubleSide })
  for (const s of [-1, 1]) { const leaf = new THREE.Group(); leaf.name = s < 0 ? 'left' : 'right'; leaf.position.set(s * R, FLOOR, -AT); leaf.scale.x = -s; leaf.add(new THREE.Mesh(frame, metal), new THREE.Mesh(board, wood)); const g = new THREE.Mesh(sheet, pane); g.renderOrder = 4; leaf.add(g); root.add(leaf) }
  // the half rose over them: petals of gold wire between two arcs, as in the floor
  const arc = (r, n = 40) => Array.from({ length: n + 1 }, (_, k) => [Math.cos(Math.PI * k / n) * r, Math.sin(Math.PI * k / n) * r]), fan = [wire(arc(R - .04), .055), wire(arc(.62, 20), .022), wire(arc(R - .30), .013), bar(-R, -.01, R, .10, 0, .10)]
  for (let i = 0; i < 6; i++) { const a = (i + .5) * Math.PI / 6, w = Math.PI / 13.5, at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; fan.push(wire([at(.62, 0), at(1.05, -w * .62), at(1.75, -w), at(2.3, -w * .72), at(R - .30, 0), at(2.3, w * .72), at(1.75, w), at(1.05, w * .62)], .014, true)) }
  const over = new THREE.Group(); over.position.set(0, FLOOR + TOP, -AT); const half = new THREE.Mesh(new THREE.CircleGeometry(R - .04, 40, 0, Math.PI), pane); half.renderOrder = 4
  over.add(new THREE.Mesh(gild(mergeGeometries(fan.map(g => { for (const a in g.attributes) if (a !== 'position') g.deleteAttribute(a); return g }))), metal), half); root.add(over)
  /** y: how far she has come, in metres along the path; `all`: this one and its likeness in the floor */
  root.userData.open = (y, all) => { const t = THREE.MathUtils.smootherstep(y, 280.5, 290.5) * 1.62; for (const g of all) for (const s of [-1, 1]) { const l = g.getObjectByName(s < 0 ? 'left' : 'right'); if (l) l.rotation.y = -s * t } }
  return root
}
