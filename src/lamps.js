// The lamps of the journey: six slender panes between fine ribs, a small swept roof with a finial, and a candle's glow behind the glass. They take the place of the plain baked heads on the same posts; in the forest each hangs from a curved arm.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { px, gz } from './land.js'

const bare = g => { const o = g.index ? g.toNonIndexed() : g; for (const a in o.attributes) if (a !== 'position' && a !== 'normal') o.deleteAttribute(a); return o }
const lathe = (pts, n) => bare(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n)), wire = (pts, r, n = 5) => bare(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), pts.length * 4, r, n))
const LOW = .098, HIGH = .168, TALL = .40, at = (r, y, i) => { const a = i * Math.PI / 3; return [Math.sin(a) * r, y, Math.cos(a) * r] }
const head = () => { const p = [
  lathe([[.012, -.17], [.03, -.155], [.036, -.135], [.024, -.11], [.03, -.08], [.05, -.055], [.03, -.035], [.05, -.015], [.112, .004], [.116, .018], [.10, .028]], 24),
  // the roof: a hexagon at the eaves that sweeps up into a round neck
  lathe([[.16, .392], [.212, .398], [.216, .412], [.176, .438], [.132, .478], [.096, .528]], 6), lathe([[.098, .520], [.076, .556], [.056, .586], [.050, .604], [.064, .614], [.064, .624], [.040, .636], [.026, .656], [.018, .676], [.030, .694], [.030, .706], [.014, .724], [.001, .752]], 20)]
  for (let i = 0; i < 6; i++) { p.push(wire([at(LOW + .006, .02, i), at((LOW + HIGH) / 2 + .006, .21, i), at(HIGH + .006, .40, i)], .0085)); p.push(wire([at(.205, .405, i), at(.226, .425, i), at(.222, .448, i)], .008, 4)); if (i % 2) p.push(wire([at(.034, -.13, i), at(.092, -.125, i), at(.128, -.07, i), at(.112, .006, i)], .0065, 4)) }
  return mergeGeometries(p) }
const glass = () => bare(new THREE.CylinderGeometry(HIGH, LOW, TALL - .02, 6, 6, true).translate(0, .21, 0))
// a crook for the lamps of the forest: up from the post, over, and down to the finial, with one curl under it; it reaches half a metre along +x
const crook = () => mergeGeometries([wire([[0, -.42, 0], [0, -.12, 0], [.03, .10, 0], [.15, .245, 0], [.32, .265, 0], [.45, .20, 0], [.5, .085, 0], [.5, .03, 0]], .019, 8), wire([[.0, -.30, 0], [.12, -.20, 0], [.235, -.04, 0], [.25, .10, 0], [.175, .155, 0], [.125, .10, 0], [.155, .055, 0], [.19, .085, 0]], .011, 6), lathe([[.05, -.46], [.062, -.44], [.05, -.42], [.056, -.40], [.045, -.38]], 16)])

/** outdoor: the lights of ext.json; terrace: [x, metres] of its lamps; material: nature.js; due: GLSL, which card a lamp waits for (world.js) */
export function createLamps({ outdoor, terrace, material, due }) {
  const heads = outdoor.filter(l => l[6] === 1.5 || l[6] === 1 && l[7] === 'village').map(l => l[6] === 1 ? [l[0], l[2] - .15, -l[1], .58] : [l[0], l[2] - .22, -l[1], 1.04]), high = terrace.map(([x, y]) => [x, 18.4, -y, 1.0]), arms = heads.filter(l => -l[2] > 76 && -l[2] < 138).map(l => { const y = -l[2], s = Math.sign(l[0] - px(y)); return [l[0] + .5 * s, gz(px(y) + 2.3 * s, y) + 2.7 + .02, l[2], -s] })
  const outside = new THREE.Group(), inside = new THREE.Group(), many = (geo, list, mat, to) => { const g = new THREE.InstancedBufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length; g.boundingSphere = new THREE.Box3().setFromPoints(list.map(l => new THREE.Vector3(...l))).getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1; const m = new THREE.Mesh(g, mat); m.renderOrder = 1.08; to.add(m) }
  const IRON = 'vec3 n=normalize(normal);IN;vCol=vec3(.050,.052,.066)*(.5+.75*max(n.y,0.)+1.7*pow(max(dot(n,normalize(vec3(-.55,.5,.65))),0.),4.));', HEAD = 'attribute vec4 spot;varying vec3 vG,vN,vW;'
  const iron = (place, turn) => material(`${place}${IRON.replace('IN;', turn)}float snow=smoothstep(.35,.80,n.y)*smoothstep(78.,100.,-w.z);vCol=mix(vCol,vec3(.62,.66,.76),snow*.85);`, '', { both: true, head: 'attribute vec4 spot;' })
  // behind the glass: the candle, brightest low in the middle, amber towards the ribs; cold and dark while a lamp still waits
  const FLAME = `vec3 N=normalize(vN),V=normalize(vW-cameraPosition);float f=abs(dot(N,V)),d=(vG.y-.155)/.15,core=pow(f,5.)*exp(-d*d);vec3 warm=mix(vec3(.62,.27,.060),vec3(1.02,.60,.22),smoothstep(.45,.98,f)*exp(-d*d*.35))+vec3(.85,.72,.46)*core;float edge=smoothstep(.0,.05,vG.y-.02)*smoothstep(.41,.35,vG.y);warm*=.72+.28*edge;`
  many(head(), heads, iron('w=spot.xyz+position*spot.w;', ''), outside)
  many(glass(), heads, material('w=spot.xyz+position*spot.w;vG=position;vN=normal;vW=w;vCol=vec3(1.);', `${FLAME}float g=due(vW.x,-vW.z),on=g>0.?smoothstep(g-1.9,g-.3,uFront):1.;lit=mix(vec3(.045,.050,.075)*(1.+.8*pow(1.-f,2.)),warm,on)/(mix(vec3(1.),vec3(.56,.68,1.02),vCold)*mix(vec3(1.),vec3(.60,.71,.90),vLate));`, { head: HEAD + 'uniform float uFront_;', more: {} }), outside)
  many(crook(), arms, iron('w=spot.xyz+position*vec3(spot.w,1.,1.);', 'n.x*=spot.w;'), outside)
  const plain = (v, f) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `${HEAD}varying vec3 vCol;void main(){vec3 w=spot.xyz+position*spot.w;vG=position;vN=normal;vW=w;vCol=vec3(1.);${v}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec3 vG,vN,vW,vCol;void main(){vec3 lit=vCol;${f}gl_FragColor=vec4(lit,1.);}` })
  many(head(), high, plain(IRON.replace('IN;', ''), ''), inside); many(glass(), high, plain('', FLAME + 'lit=warm;'), inside)
  const glassMat = outside.children[1].material; glassMat.fragmentShader = glassMat.fragmentShader.replace('uniform float uFront_;', 'uniform float uFront;' + due); glassMat.vertexShader = glassMat.vertexShader.replace('uniform float uFront_;', '')
  return { outside, inside }
}
/** for tidy(): is this baked piece the head, the glass or the arm of a lamp? lights: [x, metres, height, r, g, b, size] */
export const oldLamps = lights => lights.map(([x, y, h, , , , size]) => ({ z: [y - .45, y + .45], piece: ({ min, max, mid, size: s }) => { const wide = Math.max(s[0], s[2]), d = Math.hypot(mid[0] - x, mid[2] + y); if (size === 1) return d < .06 && Math.abs(mid[1] - h) < .25 && wide < .36 && s[1] > .1 && s[1] < .5 && 'drop'
  const inside = Math.max(max[0] - x, x - min[0], max[2] + y, -y - min[2]) < .29 && min[1] > h - .26 && max[1] < h + .6      // some heads come apart into single faces, so anything within the head's own space counts
  return (inside || (d < .4 && Math.abs(-mid[2] - y) < .03 && s[0] > .4 && s[0] < .62 && s[1] < .4 && s[2] < .08 && mid[1] > h)) && 'drop' } }))
