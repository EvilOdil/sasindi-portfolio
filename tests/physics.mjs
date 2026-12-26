// node tests/physics.mjs  - hair and cloth must survive running, spinning and stopping dead
import * as THREE from 'three'
import assert from 'node:assert/strict'
import { Strands, Cloth } from '../src/physics.js'
const V = (x, y, z) => new THREE.Vector3(x, y, z), m = new THREE.MeshBasicMaterial()
const hair = new Strands([0, 1, 2].map(i => ({ pts: [V(i * .03 - .03, .2, .1), V(i * .03 - .03, .05, .13), V(i * .03, -.2, .13)], n: 14, pin: 3, k: [30, 15], w: .01, flat: .4 })), m)
const gown = new Cloth({ rows: 15, cols: 60, len: 1.03, top: 1.045, excess: 1.1, hoop: 1, oval: .84, rad: [[0, .14], [.2, .3], [1, .66]], tiers: [{ v0: 0, v1: 1, c0: '#fff', petals: 12, cut: .3, trim: true }] }, () => m, m)
const skull = new Float64Array([0, 1.48, 0, 0, 1.5, 0, .1]), e = { head: new THREE.Matrix4(), waist: new THREE.Matrix4(), floor: .01, yaw: 0, grow: 1, hair: [skull], legs: [], tilt: [0, 0], time: 0, wind: V(.5, 0, .4) }
let x = 0
const pose = () => { const r = new THREE.Matrix4().makeRotationY(e.yaw); e.head.copy(r).setPosition(x, 1.35, 0); e.waist.copy(r).setPosition(x, 1, 0); skull[0] = skull[3] = x }
pose(); hair.reset(e); gown.reset(e)
let worst = 0, hem = 0
for (let i = 0; i < 1500; i++) {
  const t = i / 90; e.time = t; x += t < 4 ? 2 / 90 : 0; e.yaw += t > 7 && t < 9 ? 7 / 90 : 0; pose(); hair.step(1 / 90, e); gown.step(1 / 90, e)
  for (const l of hair.locks) for (let j = l.pin; j < l.n; j++) { const a = (l.at + j) * 3, d = Math.hypot(hair.X[a] - hair.X[a - 3], hair.X[a + 1] - hair.X[a - 2], hair.X[a + 2] - hair.X[a - 1]); worst = Math.max(worst, Math.abs(d / hair.L[l.at + j] - 1)) }
  for (let k = 0; k < gown.X.length; k += 3) { assert(Number.isFinite(gown.X[k]), 'cloth finite'); hem = Math.max(hem, Math.hypot(gown.X[k] - x, gown.X[k + 2])); if (k >= 14 * 180) assert(gown.X[k + 1] < .45, 'hem stays low in a spin'); if (k >= 180) assert(gown.X[k + 1] > -.05, 'cloth above floor') }
}
// she turns on her heel and gets yanked about on a slow machine: no fabric may end up on the wrong side of her
for (let i = 0; i < 240; i++) { const h = i % 60 < 6 ? .05 : 1 / 60; if (i % 60 < 6) { e.yaw += Math.PI / 6; x += .5 } pose(); hair.step(h, e); gown.step(h, e) }
let flipped = 0; for (let k = 4 * 180; k < gown.X.length; k += 3) { const a = k / 3 % 60 / 60 * 2 * Math.PI, X = gown.X[k] - x, Z = gown.X[k + 2]; if ((Math.cos(e.yaw) * X - Math.sin(e.yaw) * Z) * Math.cos(a) + (Math.sin(e.yaw) * X + Math.cos(e.yaw) * Z) * Math.sin(a) < 0) flipped++ }
assert.equal(flipped, 0, 'gown is right way round')
for (let i = 0; i < 300; i++) { hair.step(1 / 60, e); gown.step(1 / 60, e) }
const calm = Math.max(...hair.U.map(Math.abs)), still = Math.max(...gown.U.map(Math.abs))
console.log('hair stretch', worst.toFixed(4), 'widest hem', hem.toFixed(2), 'speed at rest: hair', calm.toFixed(2), 'cloth', still.toFixed(2))
assert(worst < .01, 'hair keeps its length'); assert(hem < 1.25, 'gown does not explode'); assert(calm < .4 && still < 1, 'both come to rest')
hair.draw(V(x, 0, 0), e); gown.draw(V(x, 0, 0)); for (const g of [hair.mesh, ...gown.meshes]) assert(g.geometry.attributes.position.array.every(Number.isFinite), 'drawn surface finite')
console.log('PASS physics')
