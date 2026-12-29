// Her wand: a slim gold rod with a pearl at the foot and a small star at the tip. It forms in her right hand at the end of her internship, in a few glints, and at the end the links come out of its star one by one, each with a trail of dust that goes along with it; both keep time with her hand (main.js, greet).
import * as THREE from 'three'

const COUNT = 320, LONG = .30, FOOT = -.075
export const GRIP = { at: .275, in: .021 }      // how far down the forearm, and in from the palm, the closed fingers hold it

/** hand = the joint it moves with; down, into, across = along the forearm, out of the palm, towards the thumb; soft = the material maker of girl.js; points = her dust, for the glints */
export function createWand(hand, { down, into, across }, soft, points) {
  const wand = new THREE.Group(), gold = soft('#f3c65c', { roughness: .22, metalness: .5, glow: .9 }), put = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.frustumCulled = false; wand.add(o); return o }
  wand.position.copy(down).multiplyScalar(GRIP.at).addScaledVector(into, GRIP.in)
  wand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(across, down), across, down))
  const held = wand.quaternion.clone(), wrist = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0)
  put(new THREE.CylinderGeometry(.0032, .0062, LONG - FOOT, 10).translate(0, (LONG + FOOT) / 2, 0), gold, 0)
  put(new THREE.SphereGeometry(.0105, 14, 10), soft('#fff4e2', { roughness: .16, glow: .6 }), FOOT); put(new THREE.TorusGeometry(.0062, .0022, 8, 16).rotateX(Math.PI / 2), gold, .045)
  const five = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .0145 : .031; five[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r) }
  const star = put(new THREE.ExtrudeGeometry(five, { depth: .004, bevelEnabled: true, bevelSize: .003, bevelThickness: .005, bevelSegments: 2 }).translate(0, 0, -.002), soft('#ffe7a6', { roughness: .25, emissive: '#ffc95e', emissiveIntensity: .55, glow: .9 }), LONG + .024)
  hand.add(wand); wand.visible = false

  const P = points.geometry.attributes.position, L = points.geometry.attributes.life, vel = new Float32Array(COUNT * 3), off = new Float32Array(COUNT * 3), span = new Float32Array(COUNT).fill(1), pull = new Float32Array(COUNT), who = new Array(COUNT).fill(null), tip = new THREE.Vector3(), was = new THREE.Vector3(NaN), away = new THREE.Vector3(), q = new THREE.Quaternion(), rnd = () => Math.random() - .5
  for (let i = 0; i < COUNT; i++) { L.array[i * 2] = 2; L.array[i * 2 + 1] = Math.random() }
  let size = 0, owed = 0, next = 0; const debt = [0, 0, 0, 0]
  /** on = she has it; lean = how far it tips along her forearm, in radians; hide 0..1 puts it by (while she holds a book); cast 0..1 lets more glints fall from the star; guests = the links on their way: p = where, dust 0..1 = how much goes along */
  function update(dt, { on, lean = 0, hide = 0, cast = 0, guests, still, face }) {
    size = still ? +on : Math.max(0, Math.min(1, size + (on ? dt / 1.5 : -dt / .5))); const s = size * size * (3 - 2 * size) * (1 - hide)
    wand.visible = s > .01; if (wand.visible) { wand.scale.setScalar(s); wand.quaternion.copy(held).multiply(wrist.setFromAxisAngle(X, lean)); hand.updateWorldMatrix(true, true); star.parent.getWorldQuaternion(q).invert(); away.copy(face).sub(star.getWorldPosition(tip)).applyQuaternion(q); star.rotation.y = Math.atan2(away.x, away.z) }      // the star keeps its flat side to us
    points.visible = !still; if (still) return
    const forming = size > 0 && size < 1 && on, far = was.distanceTo(tip) > 1.5 || Number.isNaN(was.x); if (far) was.copy(tip)
    const born = (v, guest) => {
      const i = next = (next + 1) % COUNT, e = Math.random(), k = i * 3; L.array[i * 2] = 0; who[i] = guest; span[i] = guest ? 2.2 + 2 * Math.random() : 1.2 + (1.2 + 2 * cast) * Math.random(); pull[i] = .7 + 1.7 * Math.random()
      P.array[k] = was.x + (tip.x - was.x) * e + rnd() * .03; P.array[k + 1] = was.y + (tip.y - was.y) * e + rnd() * .03; P.array[k + 2] = was.z + (tip.z - was.z) * e + rnd() * .03
      for (let c = 0; c < 3; c++) { vel[k + c] = rnd() * v; off[k + c] = rnd() * .3 }
      if (guest?.near) { P.array[k] = guest.p.x + off[k]; P.array[k + 1] = guest.p.y + off[k + 1]; P.array[k + 2] = guest.p.z + off[k + 2] }      // once up there it sheds its own
    }
    if (wand.visible) { for (owed += dt * (forming ? 60 : 3 + 75 * cast); owed >= 1; owed--) born(.08 + .2 * cast); guests?.forEach((g, j) => { for (debt[j] += dt * 26 * g.dust; debt[j] >= 1; debt[j]--) born(.1, g) }) }
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3, l = L.array[i * 2]; if (l >= 1) continue; L.array[i * 2] += dt / span[i]
      const drag = Math.exp(-dt * 1.3), g = guests && who[i]; vel[k] *= drag; vel[k + 1] = vel[k + 1] * drag - dt * (g ? .02 : .1); vel[k + 2] *= drag; for (let c = 0; c < 3; c++) P.array[k + c] += vel[k + c] * dt
      if (g) { const near = 1 - Math.exp(-dt * pull[i] * Math.min(1, l * 5)), turn = l * 5 + L.array[i * 2 + 1] * 6.3, at = [g.p.x + .05 * Math.cos(turn), g.p.y + .05 * Math.sin(turn) - .1 * l * l, g.p.z]; for (let c = 0; c < 3; c++) P.array[k + c] += (at[c] + off[k + c] - P.array[k + c]) * near }      // drawn after its link, each at its own pace, so they string out behind it
    }
    was.copy(tip); P.needsUpdate = L.needsUpdate = true
  }
  return { group: wand, points, update, tip: v => star.getWorldPosition(v), get size() { return size } }
}
createWand.count = COUNT
