// The way into the ballroom: velvet curtains hung in the arch, swept back to the sides and tied with gold, over a threshold of pale stone with a gold inlay at either edge. (The way out has doors of glass, glass.js; only its threshold is made here.)
import * as THREE from 'three'

const FLOOR = 16, sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const paint = (g, f) => { g.computeVertexNormals(); const n = g.attributes.normal, c = new Float32Array(n.count * 3), v = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.z < 0) v.negate(); c.set(f(v, i), i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
const cloth = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })

/** half: half the width of the opening; spring: where its arch begins; z: where the curtains hang; from, to: the threshold, in metres along the path */
export function createDoor({ half, spring, z, from, to, open = false }) {
  const door = new THREE.Group(), R = half - .02, TIE = spring * .56, U = 64, T = 48
  if (!open) for (const side of [-1, 1]) {
    // every thread falls from the arch, swings over to the tie and drops from there to the floor, a little wider again; the pleats are pressed together at the tie
    const p = [], idx = []
    for (let j = 0; j <= T; j++) for (let i = 0; i <= U; i++) {
      const u = i / U, t = j / T, x0 = R - u * R * .72, y0 = spring + Math.sqrt(Math.max(0, R * R - x0 * x0)), xt = R - .05 - u * .30, cut = .62; let x, y, wide
      if (t < cut) { const k = t / cut, a = (1 - k) ** 2, b = 2 * k * (1 - k), c = k * k, xm = xt + (x0 - xt) * .72, ym = TIE + (y0 - TIE) * .22 * (1 - u * .55); x = a * x0 + b * xm + c * xt; y = a * y0 + b * ym + c * (TIE - u * .10); wide = 1 - .72 * sm(k) }
      else { const k = (t - cut) / (1 - cut); x = xt - u * .34 * sm(k * 1.3) + .02 * sm(k); y = (TIE - u * .10) * (1 - k) + .025; wide = .28 + .5 * sm(k * 1.2) }
      p.push(side * x, FLOOR + y, z + (.1 * Math.sin(u * 5.5 * 2 * Math.PI) + .03 * Math.sin(u * 17 + t * 3)) * wide + .10 * u * Math.sin(Math.PI * Math.min(1, t / cut)))
      if (i < U && j < T) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx)
    // midnight blue velvet: lit warm by the candles of the room, and a gold hem down the inner edge
    door.add(new THREE.Mesh(paint(g, (n, i) => { const u = i % (U + 1) / U, l = .10 + .90 * Math.max(0, n.x * side * -.45 + n.y * .2 + n.z * .8) ** 2.2; return u > .955 ? [.42 * l, .25 * l, .07 * l] : [.030 * l + .003, .040 * l + .003, .125 * l + .006] }), cloth))
    const tie = new THREE.TorusGeometry(.19, .026, 10, 32).rotateX(Math.PI / 2).scale(1.08, 1.5, .72); tie.translate(side * (R - .20), FLOOR + TIE - .05, z + .03); door.add(new THREE.Mesh(paint(tie, n => { const l = .45 + .55 * Math.max(0, n.z * .7 + n.y * .5); return [.46 * l, .27 * l, .075 * l] }), cloth))
  }
  const slab = (a, b, color, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + .3, b - a).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color })); m.position.set(0, y, -(a + b) / 2); door.add(m) }
  slab(from, to, '#7b5b3e', 15.99); slab(from + .22, from + .32, '#a5762c', 16.004); slab(to - .32, to - .22, '#a5762c', 16.004)
  return door
}

/** four urns of pale stone on the terrace, for its roses: a turned foot, a fluted bowl, a rolled lip */
export function createUrns(places) {
  const shape = [[.50, 0], [.50, .07], [.44, .10], [.40, .15], [.27, .22], [.20, .30], [.185, .37], [.22, .42], [.27, .45], [.25, .48], [.34, .52], [.50, .60], [.62, .71], [.695, .84], [.715, .96], [.70, 1.04], [.72, 1.09], [.80, 1.13], [.825, 1.17], [.81, 1.21], [.76, 1.22], [.70, 1.18], [.02, 1.14]], root = new THREE.Group(), g = new THREE.LatheGeometry(shape.map(p => new THREE.Vector2(...p)), 88), P = g.attributes.position
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = sm((y - .5) / .1) * (1 - sm((y - .86) / .12)) * (i % shape.length < 18 ? 1 : 0), k = 1 - .055 * t * Math.abs(Math.sin(Math.atan2(z, x) * 11)); P.setX(i, x * k); P.setZ(i, z * k) }
  g.computeVertexNormals(); const n = g.attributes.normal, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = i % shape.length, soil = k > 20, l = (.30 + .34 * Math.max(0, n.getX(i) * .34 + n.getY(i) * .45 - n.getZ(i) * .55) + .24 * Math.max(0, n.getZ(i) * .8 + n.getY(i) * .3)) * (.6 + .4 * sm(P.getY(i) / .5)); c.set(soil ? [.012, .010, .014] : [.36 * l, .40 * l, .70 * l], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const [x, y] of places) { const m = new THREE.Mesh(g, cloth); m.position.set(x, FLOOR, -y); root.add(m) } return root
}

/** the stone trough along the balustrade of the terrace, for the bushes; [x, z] is the middle of its curve */
export function createTrough([x, z]) {
  const shape = [[11.72, 0], [11.72, .06], [11.80, .1], [11.80, .42], [11.70, .46], [11.70, .54], [11.86, .54], [11.86, .47], [13.12, .47]], g = new THREE.LatheGeometry(shape.map(p => new THREE.Vector2(...p)), 96, Math.PI / 2 + .02, Math.PI - .04), P = g.attributes.position, c = new Float32Array(P.count * 3)
  for (let i = 0; i < P.count; i++) { const k = i % shape.length, l = k > 6 ? 0 : .55 + .45 * (P.getY(i) / .54), n = k > 6 ? [.012, .010, .014] : [.085 * l, .098 * l, .20 * l]; c.set(n, i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, cloth); m.position.set(x, FLOOR, z); return m
}
