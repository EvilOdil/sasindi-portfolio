import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { createGirl } from './girl.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

const { clamp, lerp, smoothstep: sst } = THREE.MathUtils
const WARM = new THREE.Color('#ffd2a0')
const C = h => new THREE.Color(h)
const MOBILE = matchMedia('(max-width: 820px), (pointer: coarse)').matches
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches

// Light of each place along the path: [y, sky top, sky horizon, fog density, world tint, key light, fill, exposure]
const MOODS = [
  [0,   '#5f8ad6', '#ffbf86', .0021, '#ffffff', '#ffd09a', '#8fa2dc', 1.05],
  [58,  '#6282c8', '#f7ae88', .0034, '#fff2ea', '#ffc492', '#8a98d6', 1.02],
  [86,  '#33456f', '#8fa0c4', .0175, '#93a7dd', '#b9cdf5', '#5e74b5', 1.0],
  [135, '#26365f', '#8291bd', .0110, '#8fa0dc', '#b4c6f5', '#5a6cab', 1.05],
  [170, '#1d2a50', '#6b76a6', .0100, '#8a97d2', '#ffcf98', '#5a6aa8', 1.05],
  [182, '#101a3a', '#3b4675', .0040, '#ffffff', '#ffc27e', '#7a5a48', 1.0],
  [214, '#101a3a', '#3b4675', .0045, '#ffffff', '#ffc27e', '#7a5a48', 1.0],
  [224, '#141d48', '#4a5a9a', .0090, '#e8e6ff', '#a9b8ff', '#5b3f66', 1.1],
  [245, '#141d48', '#4a5a9a', .0090, '#e8e6ff', '#a9b8ff', '#5b3f66', 1.1],
  [256, '#101a40', '#35437c', .0030, '#ffffff', '#ffd08a', '#94714a', .96],
  [292, '#101a40', '#35437c', .0030, '#ffffff', '#ffd08a', '#94714a', .96],
  [303, '#0b1334', '#3d4a86', .0028, '#f2f0ff', '#c3ceff', '#5a4a72', 1.12],
].map(m => m.map(v => typeof v === 'string' ? C(v) : v))

export async function createWorld(canvas, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.25 : 1.5))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 900)

  // ---- loading: the village first; forest and castle rise out of the mist when they arrive, the interior follows
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), part = {}
  const load = (n) => fetch(`/world/${n}.bin`).then(async r => {   // gzipped glb; .bin so no server tries to be clever with the encoding
    if (!r.ok) throw new Error(`${n}: ${r.status}`)
    const size = +r.headers.get('content-length')
    const count = new TransformStream({ transform(c, q) { part[n] = (part[n] || 0) + c.length; if (n === 'village') onProgress(part[n] / size); q.enqueue(c) } })
    return loader.parseAsync(await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), '')
  })
  const json = n => fetch(`/world/${n}.json`).then(r => r.json())
  const village = load('village'), beyond = village.then(() => load('beyond')), interior = beyond.then(() => Promise.all([load('int'), json('int')]))
  beyond.catch(() => {}); interior.catch(() => {})   // reported through `ready`
  const [ext, cast, extData] = await Promise.all([village, load('cast'), json('ext')])
  const PATH = extData.path, Y0 = extData.y0
  const at = (y, o = new THREE.Vector3()) => { const t = clamp(y - Y0, 0, PATH.length - 1.001), i = t | 0, f = t - i, a = PATH[i], b = PATH[i + 1]; return o.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), -y) }

  // ---- shared atmosphere
  const U = { uTop: { value: C('#fff') }, uHor: { value: C('#fff') }, uFog: { value: .01 }, uTint: { value: C('#fff') }, uSun: { value: new THREE.Vector3(-.62, .38, -.6).normalize() }, uNight: { value: 0 }, uTime: { value: 0 } }
  const SKY = `vec3 skyCol(vec3 d){float h=clamp(d.y,0.,1.);vec3 c=mix(uHor,uTop,pow(h,.52));float s=max(dot(d,uSun),0.);return c+(1.-uNight)*uHor*(pow(s,6.)*.35+pow(s,90.)*.8);}`
  const DECL = 'uniform vec3 uTop,uHor,uSun,uTint;uniform float uFog,uNight,uTime;'
  // baked light lives in vertex colours, sqrt-encoded over 0..4
  const baked = (interior, show = { value: 1 }) => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uShow: show })
      // tint and fog per vertex: the meshes are dense, and pixels are what integrated GPUs run out of
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 vFog;varying float vCold;uniform float uShow;${DECL}${SKY}`).replace('#include <project_vertex>', `#include <project_vertex>
        vec3 w=(modelMatrix*vec4(transformed,1.)).xyz,ray=w-cameraPosition;float dist=length(ray);vCold=${interior ? '0.' : 'smoothstep(62.,96.,-w.z)'};
        vFog=vec4(skyCol(normalize(vec3(ray.x,abs(ray.y)*.35+dist*.02,ray.z))),mix(1.,(1.-exp(-pow(dist*uFog,1.25)))*${interior ? '.55' : '1.'},uShow));`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFog;varying float vCold;')
        .replace('#include <color_fragment>', `vec3 lit=vColor.rgb*vColor.rgb*4.;${interior ? '' : 'lit*=mix(vec3(1.),max(lit.r,lit.g)>1.2?vec3(.63,.68,.97):vec3(.56,.68,1.02),vCold);'}diffuseColor.rgb=lit;`)
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vFog.rgb,vFog.a);\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey = () => 'baked' + interior
    return m
  }
  const shown = { value: 0 }, matE = baked(false), matB = baked(false, shown), matI = baked(true)
  // The path runs one way, so tiles sorted along it are drawn near to far and hidden pixels cost nothing. They never move.
  const settle = (root, mat) => { root.updateMatrixWorld(true); root.traverse(o => { o.matrixAutoUpdate = false; if (o.isMesh) { o.material = mat; o.geometry.computeBoundingSphere(); o.renderOrder = 1 - o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).z / 1000 } }); return root }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;${DECL}${SKY}
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 n=normalize(d);vec3 c=skyCol(n);vec2 p=n.xz/(n.y+.16);float cl=smoothstep(.46,.8,fbm(p*1.25+vec2(uTime*.006,0.)))*smoothstep(.02,.2,n.y);
      float edge=smoothstep(.4,.75,fbm(p*1.25+vec2(uTime*.006,0.)+uSun.xz*.14));c=mix(c,mix(uHor*1.35+.06,mix(uTop,uHor,.45),edge),cl*mix(.8,.3,uNight));
      vec2 g=vec2(atan(n.x,n.z),n.y)*vec2(90.,110.);vec2 id=floor(g);float r=h2(id);float st=smoothstep(.13,0.,length(fract(g)-.5-.3*(vec2(h2(id+3.),h2(id+9.))-.5)))*step(.93,r);c+=st*uNight*(.7+.6*sin(uTime*2.+r*90.))*smoothstep(.02,.25,n.y)*(1.-cl);
      float m=dot(n,normalize(vec3(.34,.36,-.87)));c+=uNight*(smoothstep(.9991,.9994,m)*vec3(1.6,1.55,1.4)*(.75+.3*fbm(n.xy*60.))+pow(max(m,0.),300.)*.35+pow(max(m,0.),18.)*.12*vec3(.7,.8,1.2));gl_FragColor=vec4(c,1.);}` }))
  sky.frustumCulled = false; sky.renderOrder = 9;   // last, so only the sky you can see is painted
  scene.add(sky)

  const outside = new THREE.Group(), inside = new THREE.Group(); scene.add(outside, inside)
  outside.add(settle(ext.scene, matE))

  // ---- candle and lantern glows
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.1, 'rgba(255,255,255,.5)'); r.addColorStop(.35, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) })()
  const dots = (n, frag, vert, blending = THREE.AdditiveBlending, attrs = {}) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    for (const k in attrs) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(attrs[k]), attrs[k].length / n))
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: glowTex }, uPx: { value: 1 }, uAmt: { value: 1 }, uFocus: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending, vertexShader: `uniform float uTime,uPx,uAmt;uniform vec3 uFocus;varying vec4 vC;varying float vS;${vert}`, fragmentShader: `uniform sampler2D map;varying vec4 vC;varying float vS;void main(){${frag}}` }))
    p.frustumCulled = false; return p
  }
  const allPts = []
  const glows = (L) => { const p = dots(L.length, 'gl_FragColor=vec4(vC.rgb*texture2D(map,gl_PointCoord).a,1.);', `attribute vec4 gl;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=-m.z;float fl=.86+.1*sin(uTime*7.+position.x*9.+position.z*5.)+.06*sin(uTime*17.+position.z*13.);vC=vec4(gl.rgb*fl*.62*smoothstep(.6,2.5,d),1.);gl_Position=projectionMatrix*m;gl_PointSize=min(gl.w*uPx*1.25/max(d,.1),uPx*.55);}`, THREE.AdditiveBlending, { gl: L.flatMap(l => [l[3], l[4], l[5], l[6]]) }); L.forEach((l, i) => p.geometry.attributes.position.setXYZ(i, l[0], l[2], -l[1])); allPts.push(p); return p }
  outside.add(glows(extData.lights))

  // ---- weather that follows her: petals, snow, then candle dust
  const N = MOBILE ? 420 : 900, seeds = Array.from({ length: N * 4 }, Math.random)
  const wrap = (box, vel, sway) => `attribute vec4 sd;void main(){vec3 b=vec3(${box});vec3 p=sd.xyz*b+vec3(${vel})*uTime*(.6+.8*sd.w)+${sway}*vec3(sin(uTime*.9+sd.x*40.),.3*sin(uTime*1.3+sd.y*40.),cos(uTime*.7+sd.z*40.));p=mod(p-uFocus+b*.5,b)-b*.5+uFocus;vec4 m=modelViewMatrix*vec4(p,1.);float d=-m.z;gl_Position=projectionMatrix*m;vS=sd.w*6.283+uTime*(1.+sd.x*2.);`
  const petals = dots(N, 'vec2 q=gl_PointCoord-.5;float c=cos(vS),s=sin(vS);q=mat2(c,-s,s,c)*q;q.y*=1.3+.9*abs(sin(vS*.7));q.x+=.35*q.y*q.y;if(dot(q,q)>.17)discard;gl_FragColor=vec4(vC.rgb*(.75+.9*q.y+.25),vC.a);', wrap('26.,11.,30.', '.5,-.55,.2', '.6') + 'vC=vec4(mix(vec3(.75,.05,.09),vec3(.95,.45,.42),step(.55,sd.x)),step(sd.y,uAmt)*smoothstep(.5,1.6,d));gl_PointSize=uPx*.075/max(d,.1)*(.6+sd.w);}', THREE.NormalBlending, { sd: seeds })
  const snow = dots(N * 2, 'float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(vC.rgb,min(1.,a*1.8)*vC.a);', wrap('24.,12.,26.', '.35,-1.1,.15', '.5') + 'vC=vec4(.9,.95,1.05,step(sd.y,uAmt)*smoothstep(.4,2.,d));gl_PointSize=uPx*.09/max(d,.1)*(.5+sd.w);}', THREE.NormalBlending, { sd: Array.from({ length: N * 8 }, Math.random) })
  const dust = dots(N, 'gl_FragColor=vec4(vC.rgb*texture2D(map,gl_PointCoord).a*vC.a,1.);', wrap('18.,8.,22.', '.05,.07,.0', '.4') + 'vC=vec4(1.,.66,.3,uAmt*(.5+.5*sin(vS*1.4))*smoothstep(.5,2.,d));gl_PointSize=uPx*.055/max(d,.1)*(.4+sd.w);}', THREE.AdditiveBlending, { sd: seeds })
  allPts.push(petals, snow, dust); scene.add(petals, snow, dust)

  // ---- Sasindi
  const hemi = new THREE.HemisphereLight('#fff', '#432', 1.5), key = new THREE.DirectionalLight('#fff', 2.4), rim = new THREE.DirectionalLight('#fff', 2.2); scene.add(hemi, key, key.target, rim, rim.target)
  const P = {}; cast.scene.traverse(o => { P[o.name] = o }); const her = P.sasindi; scene.add(her)
  const girl = createGirl(P); scene.add(girl.group, girl.dust)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: .85, depthWrite: false })); scene.add(shadow)

  // ---- props inside the castle
  const rose = P.rose, book = P.book; rose.removeFromParent(); book.removeFromParent()
  book.traverse(o => { const c = { leather: '#2c3a7a', page: '#fbf4e3', ink: '#b98a35' }[o.material?.name]; if (c) { o.material = o.material.clone(); o.material.color.set(c) } })   // the same blue and ivory as the book that opens on the page
  rose.position.set(2.7, 17.32, -236); rose.scale.setScalar(1.35)
  book.position.set(2.5, 17.35, -199.5); book.rotation.set(.45, 0, 0); book.scale.setScalar(1.35)
  const dome = new THREE.Mesh(new THREE.LatheGeometry([[.5, 0], [.5, .72], [.46, .92], [.34, 1.08], [.17, 1.17], [.001, 1.2]].map(p => new THREE.Vector2(...p)), 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(mix(vec3(.35,.12,.16),vec3(.75,.82,1.),f)*(f*.75+.03),1.);}' }))
  dome.position.copy(rose.position)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff4a63', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.setScalar(3.6); halo.position.copy(rose.position).y += .75
  const bookGlow = halo.clone(); bookGlow.material = halo.material.clone(); bookGlow.material.color.set('#ffb054'); bookGlow.scale.setScalar(2.6); bookGlow.position.copy(book.position)
  const fallen = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.055, 10).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ color: '#a30f22', emissive: '#7a0616', side: THREE.DoubleSide })); inside.add(m); return m })
  inside.add(rose, book, dome, halo, bookGlow)
  // the book she holds up when a card's book is opened
  const held = book.clone(), heldGlow = halo.clone(); heldGlow.material = bookGlow.material.clone(); heldGlow.material.opacity = .22; heldGlow.position.set(0, .1, 0); held.add(heldGlow); held.visible = false; her.add(held)
  inside.visible = false

  let floor = null, arrived = false
  const forest = beyond.then(g => { outside.add(settle(g.scene, matB)); arrived = true })
  const ready = interior.then(([g, intData]) => {
    inside.add(settle(g.scene, matI), glows(intData.lights))
    // polished ballroom floor: the room again, mirrored, under a translucent floor
    const pick = n => g.scene.getObjectByName(n)
    floor = pick('ballfloor').children[0]; floor.material = baked(true); floor.material.transparent = true; floor.material.opacity = .8; floor.renderOrder = 2
    const flip = new THREE.Group(); flip.scale.y = -1; flip.position.y = 32 - .03; const twin = pick('ballroom').clone(); g.scene.updateMatrixWorld(true); twin.matrix.copy(pick('ballroom').matrixWorld); twin.matrixAutoUpdate = false; flip.add(twin); inside.add(flip); floor.userData.flip = flip
    size()
  })

  // ---- post
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', samples: 4, resolveDepthBuffer: false })
  const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, cam))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .7, .88); composer.addPass(bloom); composer.addPass(new OutputPass())
  function size() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = w < h ? 62 : 48; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); const px = h * renderer.getPixelRatio() / Math.tan(cam.fov * Math.PI / 360) * .5; for (const p of allPts) p.material.uniforms.uPx.value = px }
  addEventListener('resize', size); size()

  // ---- frame
  const S = { y: 0, target: 0, speed: 0, phase: 0, heading: 0, turn: 0, read: 0, reading: 0, glance: 0, look: { x: 0, y: 0 }, ball: 0 }
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), camP = new THREE.Vector3(), camL = new THREE.Vector3(); let first = true
  const mood = y => { let i = MOODS.findIndex(m => m[0] > y); if (i < 0) i = MOODS.length - 1; const a = MOODS[Math.max(0, i - 1)], b = MOODS[i], t = a === b ? 0 : sst(y, a[0], b[0]); const mix = k => v => v.copy(a[k]).lerp(b[k], t); mix(1)(U.uTop.value); mix(2)(U.uHor.value); U.uFog.value = lerp(a[3], b[3], t); key.color.copy(a[5]).lerp(b[5], t); hemi.color.copy(a[6]).lerp(b[6], t).lerp(C('#fff'), .35); renderer.toneMappingExposure = lerp(a[7], b[7], t) }

  // the open hand: her forearm held out to the side and towards us with the palm up. In the model the palm faces her hip, so the whole forearm is aimed.
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), PALM = new THREE.Vector3(.1, -.24, -.085), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3()
  const frameOf = (along, palm, out) => { v3.copy(along).normalize(); v4.copy(palm).addScaledVector(v3, -palm.dot(v3)).normalize(); return out.setFromRotationMatrix(m1.makeBasis(v3, v4, v5.crossVectors(v3, v4))) }
  const REST = frameOf(PALM, new THREE.Vector3(-1, 0, 0), new THREE.Quaternion()).invert(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, -.35)
  // a waving hand: forearm up, swaying, the palm turned to whoever she faces. s is 1 for her right hand, -1 for her left.
  const RESTL = frameOf(new THREE.Vector3(-PALM.x, PALM.y, PALM.z), new THREE.Vector3(1, 0, 0), new THREE.Quaternion()).invert(), ahead = new THREE.Vector3(0, .08, -1)
  const hail = (s, sway) => frameOf(aim.set(s * (.16 + .3 * sway), 1, -.12), ahead, q2).multiply(s > 0 ? REST : RESTL)
  const offer = sw => frameOf(aim.set(.84, .1 + .02 * sw, -.5), up, q2).multiply(REST)

  function frame(dt, time, still) {
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2), was = S.y
    S.y += (S.target - S.y) * k; const y = S.y
    S.speed = lerp(S.speed, dt > 0 ? (y - was) / dt : 0, still ? 1 : .2); if (still) S.speed = 0
    U.uTime.value = CALM ? 0 : time; mood(y); if (arrived) shown.value = still || CALM ? 1 : Math.min(1, shown.value + dt / 1.6)
    U.uNight.value = sst(y, 60, 130) * .55 + sst(y, 178, 240) * .45

    // body
    const p = at(y, her.position), q = at(y + .6, v1), moving = clamp(Math.abs(S.speed) / 2.2, 0, 1)
    const dir = S.speed < -.5 ? Math.PI : 0, faceUs = still ? 0 : S.turn
    let h = Math.atan2(-(q.x - p.x), -(q.z - p.z)) + dir + (1 - moving) * faceUs
    let dh = ((h - S.heading + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; S.heading += dh * (still ? 1 : 1 - Math.exp(-dt * 6)); her.rotation.y = S.heading
    S.phase += Math.min(Math.abs(S.speed), 7) * dt * 2.35; const a = Math.sin(S.phase), amp = moving * (.42 + .12 * clamp(Math.abs(S.speed) / 7, 0, 1)), br = Math.sin(time * 1.7)
    // she flies: upright and drifting at rest, leaning into it at speed with her legs trailing
    const fly = S.fly = lerp(S.fly || 0, moving, still ? 1 : 1 - Math.exp(-dt * 4)), sw = Math.sin(time * 1.3), hover = .27 + .045 * Math.sin(time * 1.9)
    her.rotation.order = 'YXZ'; her.rotation.x = -.34 * fly; her.rotation.z = .03 * sw * (1 - fly)
    P.legL.rotation.x = .04 + .05 * sw - .12 * fly; P.legR.rotation.x = .16 - .05 * sw - .22 * fly; P.shinL.rotation.x = -.16 - .06 * sw - .16 * fly; P.shinR.rotation.x = -.62 + .10 * sw - .10 * fly
    const wave = S.wave || 0, bye = S.bye || 0, show = S.show || 0   // show: the waving arm comes down once to an open hand, and rests there
    P.armL.rotation.set(-.10 - .45 * fly + bye * .2, 0, (-.24 - .06 * sw - .14 * S.ball) * (1 - bye) - bye * 1.75);   // bye: the other hand waves on once the links are up
    P.armR.rotation.set(-.10 - .45 * fly + wave * .2 + show * .3, 0, lerp((.24 - .06 * sw + .14 * S.ball) * (1 - wave) + wave * 1.75, .6 + .015 * sw, show))
    P.foreL.rotation.set(.22 * (1 - bye), 0, (-.22 - .05 * sw) * (1 - bye)); P.foreR.rotation.set(.22 * (1 - wave), 0, (.22 - .05 * sw) * (1 - wave))
    if (wave > .002) P.foreR.quaternion.slerp(q1.copy(P.armR.quaternion).invert().multiply(hail(1, Math.sin(time * 4.6))), wave)
    if (bye > .002) P.foreL.quaternion.slerp(q1.copy(P.armL.quaternion).invert().multiply(hail(-1, Math.sin(time * 4))), bye)
    if (show > .002) P.foreR.quaternion.slerp(q1.copy(P.armR.quaternion).invert().multiply(offer(sw)), show)
    // hand the twist about its own length on, a third to each joint down the forearm
    for (const s of 'LR') { const f = P['fore' + s].quaternion, d = P['down' + s], a = 2 * Math.atan2(f.x * d.x + f.y * d.y + f.z * d.z, f.w), turn = Math.atan2(Math.sin(a), Math.cos(a)); f.multiply(q1.setFromAxisAngle(d, -turn)); P['turns' + s].forEach((t, i) => t.quaternion.setFromAxisAngle(d, turn * (i + 1) / 3)) }
    // reading: elbows in, forearms up, the book open between her hands
    const rd = S.reading += (S.read - S.reading) * (still ? 1 : 1 - Math.exp(-dt * 4.5)); S.glance *= Math.exp(-dt * 1.6)
    if (rd > .002) for (const [arm, fore, m] of [[P.armL, P.foreL, 1], [P.armR, P.foreR, -1]]) { arm.rotation.x = lerp(arm.rotation.x, .5, rd); arm.rotation.z = lerp(arm.rotation.z, -.12 * m, rd); fore.rotation.x = lerp(fore.rotation.x, .8, rd); fore.rotation.z = lerp(fore.rotation.z, .5 * m, rd) }
    held.visible = rd > .02; held.scale.setScalar(.62 * rd); held.position.set(0, 1.02 + .06 * rd, -.42); held.rotation.set(.5, Math.PI, 0)
    P.torso.rotation.set(.05 * sw, 0, 0)
    her.position.y += still ? .27 : hover
    girl.head.rotation.set(-.34 * S.glance - .06 * rd + .02 * br + .22 * fly + .16 * sst(y, 301, 304) + S.look.y * .18 * (1 - moving), -S.look.x * .45 * (1 - moving) * (1 - show * .85) - (S.gaze || 0) * .34 + (show - (S.gaze || 0)) * .1,   // a glance at her hand, then straight at us
      .02 * br)
    // the dress becomes a gown as the ballroom doors open
    const due = sst(y, 250, 256), ball = still || first ? due : S.ball + clamp(due - S.ball, -dt * .75, dt * .75); S.ball = ball; first = false;   // the twirl keeps its own time, however fast she arrives
    if (ball > 0 && ball < 1) her.rotation.y += ball * Math.PI * 2
    girl.update(dt, time, { ball, along: y, ground: at(y, v2).y + .06, speed: Math.abs(S.speed), still: still || CALM, breeze: y < 150 ? 1 : y > 296 ? .8 : .12, happy: wave > .8 && Math.sin(time * .9) > .35, smile: S.smile || 0 })
    shadow.position.copy(p).y = at(y, v2).y + .11; shadow.scale.setScalar(.8 + ball * .5)
    const fin = sst(y, 299, 304); key.position.copy(p).add(v2.set(y > 176 ? 2 - fin * .9 : -4, y > 176 ? 4 - fin * 1.6 : 6, 4)); hemi.intensity = 1.5 + fin * 1.3; key.target.position.copy(p); rim.position.copy(p).add(v2.set(2, 4, -5)); rim.target.position.copy(p); rim.color.copy(U.uHor.value).lerp(key.color, .5); rim.intensity = 1.9; key.intensity = 2.4 + .5 * fin; key.color.lerp(WARM, fin)

    // camera trails her along the same path, so it always fits through the doors
    const nar = cam.aspect < 1, back = (nar ? 7.4 : 5.2) + sst(y, 252, 260) * .9 - sst(y, 299, 304) * (nar ? 2.6 : 3.1), end = sst(y, 299, 304), hero = 1 - sst(y, 0, 14)
    at(y - back, camP); const gy = at(y, v2).y + .06; camP.y = lerp(camP.y, gy, .6) + 2.05 - end * .45; at(y + 9, camL); camL.y = gy + .75 + hero * .95 + sst(y, 252, 262) * .7 - end * .12
    camP.x += S.look.x * .35; camP.y += -S.look.y * .18; camL.x += S.look.x * .9
    if (nar) camL.y -= 4.9 + hero * 1.2
    // and comes round close while she holds a book, leaving room for it below her chin
    if (rd > .002) { const d = nar ? 3.5 : 2.7, top = her.position.y + 1.5, f = v1.set(camP.x - p.x, 0, camP.z - p.z).normalize(); v2.copy(p).addScaledVector(f, d).setY(top - .55); camP.lerp(v2, rd); camL.lerp(v2.set(p.x, top - (nar ? 1.05 : .78), p.z), rd) }
    cam.position.copy(camP); cam.lookAt(camL); sky.position.copy(cam.position)

    outside.visible = camP.z > -177.5; inside.visible = y > 148; if (floor) floor.userData.flip.visible = y > 238 && y < 300
    const w = [1 - sst(y, 58, 84), sst(y, 70, 92) * (1 - sst(y, 168, 176)), sst(y, 176, 184)]
    ;[petals, snow, dust].forEach((s, i) => { s.visible = w[i] > .01; s.material.uniforms.uAmt.value = w[i] * (i ? 1 : .55); s.material.uniforms.uFocus.value.copy(cam.position).add(v2.set(0, 0, -10)) })
    // props
    const pulse = 1 + .08 * Math.sin(time * 1.6); halo.scale.setScalar(3.6 * pulse); rose.rotation.y = time * .12; rose.position.y = 17.34 + .03 * Math.sin(time); bookGlow.material.opacity = .55
    fallen.forEach((m, i) => { const t = (time * .07 + i / 5) % 1, an = i * 2.4 + t * 4; m.position.set(2.7 + Math.cos(an) * (.1 + .2 * t), 18.05 - Math.min(1, t * 1.6) * .7, -236 + Math.sin(an) * (.1 + .2 * t)); m.rotation.set(t < .62 ? t * 9 : -1.5, t < .62 ? t * 7 : i, 0) })
    composer.render(dt)
  }
  // called when frames run long: give up supersampling, never native sharpness
  const ease = () => { const r = renderer.getPixelRatio(), least = Math.min(1, devicePixelRatio); if (r > least) { renderer.setPixelRatio(Math.max(least, r * .87)); size() } }
  // where the held book is on screen, in pixels
  const bookAt = () => { held.getWorldPosition(v1).project(cam); return [(v1.x + 1) / 2 * innerWidth, (1 - v1.y) / 2 * innerHeight] }
  // and just above her open palm
  const handAt = () => { P.turnsR[2].localToWorld(v1.copy(PALM)); v1.y += .1; v1.project(cam); return [(v1.x + 1) / 2 * innerWidth, (1 - v1.y) / 2 * innerHeight] }
  return { S, bookAt, handAt, at, girl, ease, cam, frame, forest, ready, renderer, composer }
}
