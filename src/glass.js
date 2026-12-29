// The way out of the ballroom to the terrace: two tall doors, all of glass in slender gold. Closed, their tracery makes one great arch with a rose where the stems part; over them lie two scrolls and a second rose. As she comes near they swing out into the night.
import * as THREE from 'three'
import { gilt, wire, join, curl, leaf, rosette, bare } from './gilt.js'

const FLOOR = 16, R = 2.97, TOP = 4.98, AT = 295.12, W = R - .012
// a moulded bar: a flat core with a round bead along either face
const bar = (x0, y0, x1, y1, w) => { const up = Math.abs(y1 - y0) > Math.abs(x1 - x0), l = Math.hypot(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, core = new THREE.BoxGeometry(up ? w : l, up ? l : w, .036).translate(mx, my, 0), out = [core]
  for (const q of [-1, 1]) { const b = new THREE.CylinderGeometry(w * .36, w * .36, l, 14); if (!up) b.rotateZ(Math.PI / 2); out.push(b.scale(1, 1, .8).translate(mx, my, q * .018)) } return join(out) }
// glass is hardly there: a breath of blue, long soft streaks where the candles of the room lie in it, and a fine bevel that catches the light along its edge
const glass = (w, h, round) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 p,w;void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 p,w;void main(){vec3 v=normalize(w-cameraPosition);float d=p.x*.55+p.y+v.x*2.6-v.y*3.,s=pow(.5+.5*sin(d*1.35+.6),16.)*.7+pow(.5+.5*sin(d*1.35+1.5),44.)*.45,e=${round ? `${(R - .1).toFixed(2)}-length(p.xy)` : `min(min(p.x-.075,${w.toFixed(3)}-.075-p.x),min(p.y-.09,${h.toFixed(3)}-p.y))`},bevel=smoothstep(.085,.075,e)*smoothstep(.0,.02,e);
  gl_FragColor=vec4(mix(vec3(.16,.22,.46),vec3(.95,.74,.44),clamp(s*.7+bevel*.6,0.,1.)),.045+.11*s+.10*bevel);}` })

export function createGlass() {
  const root = new THREE.Group(), E = .062
  // one leaf, its hinge at x = 0 and the other leaf beyond x = W
  const parts = [bar(E / 2, .02, E / 2, TOP, E), bar(W - E / 2, .02, W - E / 2, TOP, E), bar(E, .075, W - E, .075, .11), bar(E, TOP - E / 2, W - E, TOP - E / 2, E)]
  const A = W - .30, SP = TOP - .16 - A, LOW = .84, on = a => [W - Math.cos(a) * A, SP + Math.sin(a) * A]      // half of the great arch, from its foot at the hinge up to where the leaves meet
  parts.push(wire([[W - A, .13], [W - A, .9], [W - A, SP - .5], ...Array.from({ length: 19 }, (_, i) => on(i / 18 * Math.PI / 2 * .985))], .020))
  parts.push(wire([[W - A + .085, LOW], [W - A + .085, SP - .4], ...Array.from({ length: 17 }, (_, i) => [W - Math.cos(i / 16 * 1.545) * (A - .085), SP + Math.sin(i / 16 * 1.545) * (A - .085)])], .008))
  // a rail that sags like a garland, and under it one long scroll
  const sag = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [W - A + t * (A - E), LOW - .16 * Math.sin(t * Math.PI)] }); parts.push(wire(sag, .017), wire(sag.map(([x, y]) => [x, y - .055]), .007))
  const cx = W - A / 2 - .03; for (const s of [-1, 1]) { parts.push(wire(curl([cx + s * .07, .38], [cx + s * .34, .50], [cx + s * .74, .385], .135, s > 0 ? 2.2 : .94, -s * 1.25), .011)); parts.push(leaf(cx + s * .28, .475, s > 0 ? .75 : Math.PI - .75, .055), leaf(cx + s * .40, .475, s > 0 ? -.8 : Math.PI + .8, .05)) } parts.push(rosette(cx, .39, .085))
  // two slender stems rise from the garland and part under the arch, each branch leaning over to meet it
  const X = [W - A * .66, W - A * .33], arch = x => SP + Math.sqrt(Math.max(0, A * A - (W - x) ** 2)), foot = x => { const t = (x - W + A) / (A - E); return LOW - .16 * Math.sin(t * Math.PI) }, PART = 2.75
  X.forEach((x, i) => { const y = PART + i * .42; parts.push(wire([[x, foot(x)], [x, 1.4], [x, 2.1], [x, y]], .012)); for (const s of [-1, 1]) { const to = x + s * A * .165, end = arch(to) - .01, h = end - y; parts.push(wire(Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), d = t ** 3; return [a * x + b * (x + s * .015) + c * (x + s * A * .175) + d * to, a * (y - .5) + b * (y + h * .10) + c * (y + h * .30) + d * end] }), .011)); parts.push(wire(curl([x, y - .75], [x + s * .05, y - .42], [x + s * .235, y - .28], .105, s > 0 ? 3.0 : .14, -s * 1.15), .0085)) } parts.push(leaf(x + .01, y - 1.02, 1.05, .085), leaf(x - .01, y - 1.02, Math.PI - 1.05, .085)) })
  // in the corner over the arch a single curl
  parts.push(wire(curl([.10, TOP - 1.35], [.13, TOP - .85], [.40, TOP - .42], .17, 3.5, -1.2), .011), leaf(.125, TOP - .95, 1.1, .08))
  // a long handle by the meeting edge, on a small plate at either end
  const hx = W - .115; for (const z of [-.075, .075]) { parts.push(wire([[hx, 1.12, z * .6], [hx, 1.2, z], [hx, 1.45, z * 1.12], [hx, 1.7, z], [hx, 1.78, z * .6]], .014)); for (const y of [1.12, 1.78]) parts.push(bare(new THREE.SphereGeometry(.03, 14, 10).scale(1, 1, .7).translate(hx, y, z * .45))) } for (const y of [1.12, 1.78]) parts.push(bar(hx, y, W - .03, y, .02))
  const frame = join(parts), pane = glass(W, TOP - .06), sheet = new THREE.PlaneGeometry(W - .06, TOP - .12).translate(W / 2, TOP / 2 + .03, 0)
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.name = s < 0 ? 'left' : 'right'; l.position.set(s * R, FLOOR, -AT); l.scale.x = -s; l.add(new THREE.Mesh(frame, gilt)); const g = new THREE.Mesh(sheet, pane); g.renderOrder = 4; l.add(g); root.add(l) }
  // the half round over them: a rose, and from it two long scrolls that follow the curve
  const arc = (r, a = 0, b = Math.PI, n = 40) => Array.from({ length: n + 1 }, (_, k) => [Math.cos(a + (b - a) * k / n) * r, Math.sin(a + (b - a) * k / n) * r]), fan = [wire(arc(R - .035), .045), wire(arc(R - .17, .06, Math.PI - .06), .010), bar(-R, .045, R, .045, .09)]
  for (const s of [-1, 1]) { const m = c => c.map(([x, y]) => [s * x, y]), w = (c, r) => fan.push(wire(m(c), r)), l = (x, y, a, k) => fan.push(leaf(s * x, y, s > 0 ? a : Math.PI - a, k))
    w(curl([.12, .58], [.62, .38], [1.62, .72], .50, 4.0, 1.35), .015); w(curl([.10, .84], [.42, 1.28], [.98, 1.72], .36, 3.6, -1.3), .013); w(curl([1.98, 1.05], [2.16, .80], [2.40, .42], .20, 1.4, -1.25), .010); w(curl([.70, 1.55], [.40, 1.75], [.20, 2.20], .16, 4.4, 1.1), .010)
    l(.55, .42, -.35, .10); l(.80, .40, .55, .11); l(.36, 1.18, 1.75, .10); l(.52, 1.38, .15, .10); l(2.05, .94, -.1, .09) }
  fan.push(rosette(0, .72, .20)); const over = new THREE.Group(); over.position.set(0, FLOOR + TOP, -AT); const half = new THREE.Mesh(new THREE.CircleGeometry(R - .04, 40, 0, Math.PI), glass(0, 0, true)); half.renderOrder = 4
  over.add(new THREE.Mesh(join(fan), gilt), half); root.add(over)
  /** y: how far she has come, in metres along the path; `all`: this one and its likeness in the floor */
  root.userData.open = (y, all) => { const t = THREE.MathUtils.smootherstep(y, 280.5, 290.5) * 1.62; for (const g of all) for (const s of [-1, 1]) { const l = g.getObjectByName(s < 0 ? 'left' : 'right'); if (l) l.rotation.y = -s * t } }
  return root
}
