// Curtains: velvet gathered at the top, swept aside and held by a cord with a tassel, then falling free; gold thread runs along the inner edge, and a sheer veil can hang inside it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gilt, wire, join, lathe, bare } from './gilt.js'

const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const cloth = (base, sheen) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uBase: { value: new THREE.Vector3(...base) }, uSheen: { value: new THREE.Vector3(...sheen) } }, vertexShader: 'attribute vec3 fold;varying vec3 n,w,f;void main(){f=fold;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  // fold: how far from the inner hem in metres, how far along it, and how deep in a pleat (0) or out on its back (1)
  fragmentShader: `varying vec3 n,w,f;uniform vec3 uBase,uSheen;void main(){vec3 v=normalize(w-cameraPosition),m=normalize(n);if(dot(m,v)>0.)m=-m;vec3 l=normalize(vec3(0.,.42,0.)-v*.8+.30*cross(v,vec3(0.,1.,0.)));float d=max(dot(m,l),0.),rim=pow(1.-abs(dot(m,v)),2.2),deep=mix(.30,1.,f.z);
  vec3 c=uBase*(.22+1.05*d*d)*deep+uSheen*(rim*.55+.30*pow(d,7.))*deep;
  float px=max(fwidth(f.x),fwidth(f.y)),seen=1.-smoothstep(.012,.05,px),s=f.y*11.,vine=abs(f.x-.075-.022*sin(s)),cord=smoothstep(.020+px,.014,f.x),line=smoothstep(.0045+px,.002,abs(f.x-.128));
  float g=max(cord,max(line*.6*seen,smoothstep(-.02,.25,f.y)*(seen*smoothstep(.0055+px,.0015,vine)*.6+(1.-seen)*.14*step(f.x,.12))));c=mix(c,vec3(.50,.31,.105)*(.35+.95*d)*mix(.6,1.,f.z),g);gl_FragColor=vec4(c,1.);}` })
const veil = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 fold;varying vec3 n,w,f;void main(){f=fold;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 n,w,f;void main(){vec3 v=normalize(w-cameraPosition);float a=1.-abs(dot(normalize(n),v)),e=smoothstep(.022,.012,f.x);gl_FragColor=vec4(mix(vec3(.86,.72,.52),vec3(.62,.42,.18),e),.13+.34*pow(a,1.6)+.10*f.z+.35*e);}' })

/** x: the middle of the opening; half: half its width; top: height of its upper edge at a distance from the middle; foot, tie: heights; z: where it hangs; reach: how far in it comes at the top, as a share of half; pleats */
export function drapes({ x: cx = 0, half, top, foot, tie, z, reach = .72, pleats = 7, base = [.020, .030, .098], sheen = [.075, .105, .26], sheer = false, front = 1, U = 96, T = 56 }) {
  const root = new THREE.Group(), mat = cloth(base, sheen)
  const sheet = (side, reach, at, held, n, deep) => { const p = [], f = [], idx = [], h = tie - foot, cut = .60, P = (u, t) => { const x0 = half - u * half * reach, y0 = top(x0), xt = half - .04 - u * held, yt = tie - u * .10; let x, y, k
      if (t < cut) { k = t / cut; const a = (1 - k) ** 2, b = 2 * k * (1 - k), c = k * k, xm = xt + (x0 - xt) * .80, ym = yt + (y0 - yt) * .30 * (1 - u * .45); x = a * x0 + b * xm + c * xt; y = a * y0 + b * ym + c * yt }
      else { k = (t - cut) / (1 - cut); x = xt - u * held * 1.15 * sm(k * 1.25) * (1 - .12 * k); y = yt * (1 - k) + (foot + .015) * k } return [x, y] }
    for (let j = 0; j <= T; j++) { let run = 0, last = null; const row = []; for (let i = 0; i <= U; i++) { const u = i / U, t = j / T, [x, y] = P(u, t), wide = t < cut ? 1 - .74 * sm(t / cut) ** 1.4 : .26 + .62 * sm((t - cut) / (1 - cut) * 1.3), ph = (u * n + .16 * Math.sin(u * 9 + 1) + .05 * Math.sin(t * 5 + u * 4)) * 6.2832, big = .85 + .3 * Math.sin(u * 13 + 2), w = Math.sin(ph) + .22 * Math.sin(ph * 2 + .8)
          if (last) run += Math.hypot(x - last[0], y - last[1]); last = [x, y]; row.push(run); p.push(cx + side * x, y, z + front * (at + deep * w * wide * big + .09 * u * Math.sin(Math.PI * Math.min(1, t / cut)))); f.push(0, h > 0 ? (t < cut ? (cut - t) * 4.6 : (cut - t) * h / (1 - cut)) : 0, sm((w * front + 1) / 2)); if (i < U && j < T) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, b, a + 1, a + 1, b, b + 1) } }
      for (let i = 0; i <= U; i++) f[(j * (U + 1) + i) * 3] = run - row[i] }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('fold', new THREE.Float32BufferAttribute(f, 3)); g.setIndex(idx); g.computeVertexNormals(); return g }
  for (const side of [-1, 1]) { root.add(new THREE.Mesh(sheet(side, reach, 0, .30, pleats, .085), mat))
    if (sheer) { const m = new THREE.Mesh(sheet(side, reach * 1.24, -.10, .40, pleats + 3, .035), veil); m.renderOrder = 3; root.add(m) }
    // the cord goes round twice, and a tassel hangs from its knot
    const x = half - .04 - .15, ring = (y, r) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 6.2832; return [Math.cos(a) * .185, y + .028 * Math.cos(a), Math.sin(a) * .115 + .02] }), y = tie - .06, k = .55 + half * .2, parts = [wire(ring(y, 0), .013, true, 3), wire(ring(y - .032, 0), .013, true, 3), bare(new THREE.SphereGeometry(.03, 14, 10).translate(-.10, y - .03, .13)), wire([[-.10, y - .04, .13], [-.106, y - .14, .145], [-.10, y - .22, .14]], .007), lathe([[.001, 0], [.018, -.005], [.027, -.03], [.018, -.052], [.026, -.062], [.030, -.10], [.040, -.24], [.036, -.245], [.001, -.24]], 18).translate(-.10, y - .22, .14)]
    const g = join(parts); if (front < 0) g.rotateY(Math.PI); const m = new THREE.Mesh(g, gilt); m.position.set(cx + side * x, 0, z); m.scale.x = side * front; root.add(m) }
  return root
}

/** the twelve tall windows along the sides of the ballroom, all drawn as two things: the velvet, and the gold of cords and rods */
export function createSides() {
  const one = drapes({ half: 2.2, top: () => 8.98, foot: .02, tie: 3.5, z: 0, reach: .60, pleats: 5, U: 56, T: 36 }), parts = new Map(), put = (g, mat, m) => { g = g.clone().applyMatrix4(m); parts.has(mat) ? parts.get(mat).push(g) : parts.set(mat, [g]) }, root = new THREE.Group(), at = new THREE.Matrix4()
  const rod = join([bare(new THREE.CylinderGeometry(.04, .04, 4.7, 14).rotateZ(Math.PI / 2)), ...[-1, 1].flatMap(q => [bare(new THREE.SphereGeometry(.085, 16, 12).scale(1.3, 1, 1).translate(q * 2.42, 0, 0)), bare(new THREE.SphereGeometry(.04, 12, 10).translate(q * 2.56, 0, 0))])]).translate(0, 9.02, 0)
  for (const s of [-1, 1]) for (const o of [-17.6, -10.6, -3.5, 3.5, 10.6, 17.6]) { at.makeRotationY(-s * Math.PI / 2).setPosition(s * 15.66, 16, -271.9 - o); for (const m of one.children) { m.updateMatrix(); put(m.geometry, m.material, at.clone().multiply(m.matrix)) } put(rod, gilt, at) }
  for (const [mat, list] of parts) root.add(new THREE.Mesh(mergeGeometries(list), mat)); return root
}
