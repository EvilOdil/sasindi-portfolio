// Polished gold for fine things: it shows a dim room with a bright ceiling and candles in it, so that every rounded wire has its own light and dark.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const gilt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n,w;void main(){n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 n,w;void main(){vec3 v=normalize(w-cameraPosition),m=normalize(n);if(dot(m,v)>0.)m=-m;vec3 r=reflect(v,m);r.z=abs(r.z);
  vec3 c=mix(vec3(.13,.066,.018),vec3(.56,.345,.12),smoothstep(-.55,.75,r.y));r.x=abs(r.x);c+=vec3(1.,.72,.36)*(.50*pow(max(dot(r,normalize(vec3(.35,.5,.8))),0.),14.)+.16*pow(1.-abs(dot(m,v)),3.));gl_FragColor=vec4(c,1.);}` })
export const bare = g => { const o = g.index ? g.toNonIndexed() : g; for (const a in o.attributes) if (a !== 'position' && a !== 'normal') o.deleteAttribute(a); return o }
/** a round wire through points [x, y] or [x, y, z] */
export const wire = (pts, r, closed = false, fine = 4) => bare(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0)), closed), pts.length * fine, r, 7, closed))
export const lathe = (pts, n = 28) => bare(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n))
export const join = parts => mergeGeometries(parts.map(bare))
/** a curl: from a point along a soft bend into a spiral round `mid`; turns < 0 the other way round */
export const curl = (from, bend, mid, r, a0, turns) => [from, bend, ...Array.from({ length: 15 }, (_, i) => { const t = i / 14, a = a0 + turns * 6.2832 * t, q = r * (1 - .80 * t); return [mid[0] + Math.cos(a) * q, mid[1] + Math.sin(a) * q] })]
/** a slender leaf lying at a point, turned by a */
export const leaf = (x, y, a, s) => { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(s, s * .30, s * .13); return bare(g.rotateZ(a).translate(x + Math.cos(a) * s, y + Math.sin(a) * s, 0)) }
/** a small open rose of gold, looking towards +z */
export const rosette = (x, y, s) => { const parts = [bare(new THREE.SphereGeometry(s * .2, 12, 10).translate(x, y, s * .30))]
  for (const [n, d, big, h] of [[5, .62, .46, .02], [5, .36, .36, .16]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + (n === 5 && d < .5 ? .63 : 0) + Math.PI / 2; parts.push(bare(new THREE.SphereGeometry(1, 12, 8).scale(s * big, s * big * .92, s * .13).rotateY(-.45).rotateZ(a).translate(x + Math.cos(a) * s * d, y + Math.sin(a) * s * d, s * h))) } return join(parts) }
