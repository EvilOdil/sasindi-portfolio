// The sixteen columns of the ballroom, turned from pale marble and polished: a round foot, a slender fluted shaft, and a gilded capital. Places as in blender/world.py.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const COLUMNS = [-1, 1].flatMap(s => Array.from({ length: 8 }, (_, i) => [s * 14.9, 250.4 + 43 * i / 7]))
// a turned piece; `flute` cuts hollows into it between two heights
function turned(shape, seg, flute) { const g = new THREE.LatheGeometry(shape.map(p => new THREE.Vector2(...p)), seg), P = g.attributes.position
  if (flute) { const [a, b, n, deep] = flute; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = THREE.MathUtils.smoothstep(y, a, a + .25) * (1 - THREE.MathUtils.smoothstep(y, b - .25, b)), k = 1 - deep * t * Math.abs(Math.sin(Math.atan2(z, x) * n / 2)) ** .7; P.setX(i, x * k); P.setZ(i, z * k) } }
  g.computeVertexNormals(); const N = g.attributes.normal, w = shape.length; for (let j = 0; j < w; j++) { const a = j, b = seg * w + j, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l) } g.deleteAttribute('uv'); return g }
const slab = (w, h, y) => { const g = new THREE.BoxGeometry(w, h, w).translate(0, y + h / 2, 0); g.deleteAttribute('uv'); return g }

export function createColumns(marble) {
  const shaft = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [.50 - .085 * t ** 1.5, 1.02 + 7.03 * t] })
  const stone = mergeGeometries([slab(1.36, .30, 0), slab(1.24, .10, .30), turned([[.60, .40], [.65, .44], [.665, .50], [.65, .56], [.59, .60], [.555, .64], [.545, .70], [.56, .75], [.595, .78], [.60, .83], [.58, .88], [.53, .92], [.505, .98], ...shaft, [.43, 8.08]], 96, [1.15, 7.95, 20, .085]), slab(1.42, .16, 9.14)])
  const gold = mergeGeometries([turned([[.575, .612], [.60, .625], [.575, .640]], 48), turned([[.43, 8.02], [.475, 8.05], [.485, 8.09], [.475, 8.13], [.43, 8.16], [.425, 8.24], [.44, 8.42], [.49, 8.66], [.58, 8.88], [.69, 9.02], [.73, 9.08], [.71, 9.14], [.5, 9.14]], 96, [8.2, 9.3, 16, .14])])
  const mat = gilt => new THREE.ShaderMaterial({ uniforms: { uMarble: { value: marble } }, vertexShader: 'attribute vec3 at;varying vec3 n,w,p;void main(){p=position;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position+at,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', side: THREE.DoubleSide, fragmentShader: `varying vec3 n,w,p;uniform sampler2D uMarble;void main(){vec3 N=normalize(n),v=normalize(w-cameraPosition),r=reflect(v,N);float toward=-sign(w.x)*N.x,h=abs(w.y-16.);
      // the hall is bright in the middle: the side turned to it takes the light, and each chandelier stands in the polish as a long soft gleam
      float l=.50+.42*max(0.,toward*.8+.2)+.16*max(0.,abs(N.z))+.10*N.y;l*=mix(.80,1.06,smoothstep(0.,3.4,h))*mix(1.,.80,smoothstep(6.5,9.3,h));float s=0.;for(int i=0;i<5;i++){vec3 c=vec3(i==0?0.:(i<3?-7.5:7.5),24.,-(i==0?272.:(i==1||i==3)?260.:284.));vec3 d=normalize((c-w)*vec3(1.,.22,1.)),q=normalize(r*vec3(1.,.22,1.));s+=pow(max(0.,dot(q,d)),${gilt ? '26.' : '90.'});}
      ${gilt ? 'vec3 c=vec3(.52,.30,.085)*l*1.05+vec3(1.,.72,.34)*s*.55;' : 'vec3 m=texture2D(uMarble,vec2(atan(p.z,p.x)*.24+w.z*.13,p.y*.17+w.x*.3)).rgb;vec3 c=mix(vec3(.74,.72,.70),m,.30)*vec3(.72,.485,.26)*l*1.08+vec3(1.,.80,.52)*(s*.15+.08*pow(1.-abs(dot(N,v)),4.));'}
      gl_FragColor=vec4(c,1.);}` })
  const root = new THREE.Group(), at = new THREE.InstancedBufferAttribute(new Float32Array(COLUMNS.flatMap(([x, y]) => [x, 0, -y])), 3)
  for (const [g, m] of [[stone, mat(false)], [gold, mat(true)]]) { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setAttribute('at', at); o.instanceCount = COLUMNS.length; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, -272), 30); root.add(new THREE.Mesh(o, m)) }
  root.position.y = 16; return root
}
