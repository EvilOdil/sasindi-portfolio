// The way into the ballroom: velvet curtains hung in the arch, swept back to the sides and tied with gold, over a threshold of pale stone with a gold inlay at either edge. (The way out has doors of glass, glass.js; only its threshold is made here.)
import * as THREE from 'three'
import { drapes } from './drape.js'

const FLOOR = 16, sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const cloth = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })

/** half: half the width of the opening; spring: where its arch begins; z: where the curtains hang; from, to: the threshold, in metres along the path */
export function createDoor({ half, spring, z, from, to, open = false }) {
  const door = new THREE.Group(), R = half - .02
  if (!open) door.add(drapes({ half: R, top: x => FLOOR + spring + Math.sqrt(Math.max(0, R * R - x * x)), foot: FLOOR, tie: FLOOR + spring * .50, z, sheer: true }))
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
