// The water of the fountain on the square. It wells up at the top, runs over the small bowl and then over the large one in full thin sheets, and spreads in rings where it falls. (The bowls are baked; the ten stiff rods that stood for water are taken out.)
import * as THREE from 'three'
import { px, gz } from './land.js'

const X = px(17) + 4.4, Y = 18.5, K = .92
/** GLSL for the baked village: the rods, some of them welded to the bowls, are drawn together into the stone of the large bowl */
export const RODS = `{vec2 d=w.xz-vec2(${X.toFixed(4)},${(-Y).toFixed(4)});float r=length(d)/${K.toFixed(2)},h=(w.y-(${(gz(X, Y) - .05).toFixed(4)}))/${K.toFixed(2)};if(r>1.17&&r<1.62&&h>.765&&h<2.36)gl_Position=projectionMatrix*viewMatrix*vec4(${X.toFixed(4)},w.y-(h-2.0)*${K.toFixed(2)},${(-Y).toFixed(4)},1.);}`
const VERT = 'attribute vec2 way;varying vec2 q;varying vec3 n,w;void main(){q=way;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}'
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}'

export function createFountain(uTime) {
  const root = new THREE.Group(); root.position.set(X, gz(X, Y) - .05, -Y); root.scale.setScalar(K)
  // a sheet: it follows a line [radius, height] round the middle; way.y is the time a drop has been falling, so that the water speeds up as it goes down
  const sheet = (line, order, strands, full) => { const c = new THREE.CatmullRomCurve3(line.map(([r, h]) => new THREE.Vector3(r, h, 0))).getPoints(22), g = new THREE.LatheGeometry(c.map(p => new THREE.Vector2(p.x, p.y)), 72), way = new Float32Array(g.attributes.position.count * 2), top = Math.max(...c.map(p => p.y)), fall = c.map(p => Math.sqrt(Math.max(0, top - p.y) + .012)), n = c.length
    for (let i = 0; i < way.length / 2; i++) { const k = i % n; way[i * 2] = (i / n | 0) / 72; way[i * 2 + 1] = k / (n - 1) * .22 + fall[k] * .55 } g.setAttribute('way', new THREE.BufferAttribute(way, 2)); const end = way[(n - 1) * 2 + 1]
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime }, vertexShader: VERT, fragmentShader: `uniform float uTime;varying vec2 q;varying vec3 n,w;${NOISE}void main(){float t=q.y/${end.toFixed(3)},s=q.y*3.2-uTime*3.4;
      float a=ns(vec2(q.x*${strands}.+.35*sin(q.y*5.),s),${strands}.),b=ns(vec2(q.x*${strands * 3}.,s*1.9+7.),${strands * 3}.),c=a*.62+b*.38,edge=abs(dot(normalize(n),normalize(w-cameraPosition)));
      float body=smoothstep(mix(.02,.30,t*t),mix(.45,.72,t),c),white=smoothstep(.56,.84,c)+.45*smoothstep(.80,1.,t);
      float al=(${full.toFixed(2)}*body+.30*white+.22*(1.-edge)*body)*smoothstep(0.,.06,t);gl_FragColor=vec4(mix(vec3(.40,.60,.66),vec3(1.,1.,.98),clamp(white*.75+.20,0.,1.)),clamp(al,0.,.86));}` })); m.renderOrder = order; root.add(m) }
  sheet([[.02, 3.60], [.05, 3.80], [.13, 3.90], [.25, 3.80], [.33, 3.50], [.38, 3.06]], 3.3, 14, .34)
  sheet([[.40, 3.06], [.51, 3.075], [.58, 3.0], [.64, 2.75], [.68, 2.30]], 3.2, 26, .40)
  sheet([[.95, 2.325], [1.12, 2.345], [1.23, 2.29], [1.33, 2.05], [1.41, 1.60], [1.47, 1.10], [1.50, .75]], 3.4, 48, .42)
  // the two pools: rings run outwards from where the water comes down, and the sky glints in them
  const pool = (R, h, fall, order) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 56).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime }, vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=position.xz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform float uTime;varying vec2 p;varying vec3 w;${NOISE}void main(){float r=length(p),d=r-${fall.toFixed(2)},a=atan(p.y,p.x)/6.2832+.5,wob=ns(vec2(a*18.,uTime*1.3),18.),k=exp(-abs(d)*2.6);
      vec2 o=p/max(r,.01);float wave=cos(abs(d)*30.-uTime*8.+wob*3.)*k*.24+(ns(p*5.+uTime*.7,997.)-.5)*.22;vec3 n=normalize(vec3(o.x*wave*sign(d),1.,o.y*wave*sign(d))),v=normalize(w-cameraPosition),q=reflect(v,n);
      float sky=pow(1.-max(-dot(v,n),0.),3.),sun=pow(max(dot(q,normalize(vec3(-.5,.62,-.6))),0.),26.),foam=smoothstep(.17,.02,abs(d)+.10*(ns(vec2(a*40.,uTime*3.),40.)-.5))*(.55+.45*wob);
      vec3 c=mix(vec3(.10,.30,.36),vec3(.70,.68,.74),clamp(sky*1.1+wave*.9,0.,1.))+vec3(1.,.86,.66)*sun*.55;gl_FragColor=vec4(mix(c,vec3(.95,.98,.98),foam*.8),clamp(.55+.3*sky+foam*.4,0.,.95)*smoothstep(${R.toFixed(2)},${(R - .05).toFixed(2)},r));}` })); m.position.y = h; m.renderOrder = order; root.add(m) }
  pool(2.08, .752, 1.50, 3.1); pool(1.02, 2.302, .68, 3.15)
  // drops leap where the sheets come down
  const n = 150, seed = new Float32Array(n * 4); for (let i = 0; i < n; i++) seed.set([i * 2.39996, (i * .618) % 1, (i * .367) % 1, i % 4 ? 0 : 1], i * 4)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); const drops = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime }, vertexShader: `attribute vec4 seed;uniform float uTime;varying float a;void main(){float t=fract(uTime*(1.5+.7*seed.z)+seed.y*7.),k=mod(seed.x+floor(uTime*(1.5+.7*seed.z)+seed.y*7.)*1.7,6.2832),up=seed.w>.5,s=0.;s=up?.6:1.;float r=(up?.68:1.50)+(seed.z-.4)*.42*t*s;vec4 m=modelViewMatrix*vec4(cos(k)*r,(up?2.31:.76)+(.34+.30*seed.y)*s*4.*t*(1.-t)*.62,sin(k)*r,1.);a=.8*(1.-t*t);gl_Position=projectionMatrix*m;gl_PointSize=min(9.,(10.+9.*seed.z)/-m.z*2.2);}`.replace('up=seed.w>.5,s=0.;s=up', 's=0.;bool up=seed.w>.5;s=up'), fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.92,.97,1.,a*smoothstep(1.,.2,r));}' }))
  drops.frustumCulled = false; drops.renderOrder = 3.5; root.add(drops); return root
}
