// Small things for the village and the ballroom: little boards over the doors in place of the big blank ones, night in the two arches beside the way out, and pots for the ballroom's bushes.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gz, px } from './land.js'

const GOLD = '#c79a4a', H = 16
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
// polished gold and stone, as they would look by candlelight: a picture of a lit ball, laid over every shape
const ball = stops => canvas(128, 128, g => { const r = g.createRadialGradient(46, 38, 3, 64, 64, 66); stops.forEach(([a, c]) => r.addColorStop(a, c)); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n)

// the houses with a sign: where they stand, how they are turned, how wide they are (blender/world.py), and what is on the board
const SIGNS = [[9.6, 5, -Math.PI / 2 - .12, 6.6, 'quill'], [11.6, 13.5, -Math.PI / 2, 6.2, 'book'], [11.5, 31, -Math.PI / 2 + .25, 7, 'quill'], [-10.4, 6, Math.PI / 2 + .1, 6.6, 'book'], [-10.4, 22.5, Math.PI / 2 - .05, 7, 'book']]
const DRAWN = { book: 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13', quill: 'M20 4C12 4 7 9 6 17M6 17c6 0 11-4 14-13M4 21l2-4M9 14h5' }
/** where the baked boards hang, [x, height, z], so world.js can leave them out */
export const BOARDS = SIGNS.map(([x, y, a, w]) => { const u = w / 2 - .3, v = 3.75; return [x + Math.cos(a) * u + Math.sin(a) * v, gz(x, y) - .1 + 2.83, -y - Math.sin(a) * u + Math.cos(a) * v] })

/** material: how things outdoors are drawn (nature.js) */
export function createDetails(material) {
  const outside = new THREE.Group(), inside = new THREE.Group(), put = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m }
  const gold = new THREE.MeshMatcapMaterial({ matcap: ball([[0, '#fff3c4'], [.22, '#f0c465'], [.55, '#a56a22'], [.85, '#4d2a10'], [1, '#8a5a26']]) })
  // the boards: dark wood no bigger than a hand's span or two, on two short chains, with one small sign on each side
  const wood = material('w=(modelMatrix*vec4(position,1.)).xyz;vCol=vec3(.055,.034,.020);', ''), face = name => { const map = canvas(128, 128, g => { g.fillStyle = '#4a3020'; g.fillRect(0, 0, 128, 128); g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(9, 9, 110, 110); g.translate(28, 28); g.scale(3, 3); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1.5; g.stroke(new Path2D(DRAWN[name])) }); return material('w=(modelMatrix*vec4(position,1.)).xyz;vUv=uv;vCol=vec3(.75);', 'lit*=texture2D(map,vUv).rgb;', { head: 'varying vec2 vUv;uniform sampler2D map;', more: { map: { value: map } } }) }
  const faces = { book: face('book'), quill: face('quill') }, plank = new THREE.BoxGeometry(.05, .36, .36), side = new THREE.PlaneGeometry(.36, .36), chain = new THREE.CylinderGeometry(.007, .007, .14, 5)
  SIGNS.forEach(([, , a, , name], i) => { const [x, h, z] = BOARDS[i], g = new THREE.Group(); g.position.set(x, h + .22, z); g.rotation.y = a; outside.add(g); put(g, plank, wood); for (const s of [-1, 1]) { put(g, side, faces[name], s * .027).rotation.y = s * Math.PI / 2; put(g, chain, wood, 0, .24, s * .12) } })
  // mortar under the stones of the bridge and the court, whose joints were open and black
  const mortar = material('w=(modelMatrix*vec4(position,1.)).xyz;vCol=vec3(.085,.088,.150);', ''); put(outside, new THREE.PlaneGeometry(5.1, 22.6).rotateX(-Math.PI / 2), mortar, 0, H, -149.9); put(outside, new THREE.PlaneGeometry(20, 14.8).rotateX(-Math.PI / 2), mortar, 0, H + .004, -167.7)
  // the bridge's two walls began as open shells: each now starts with a low stone post, capped with snow, and is closed along its top as far as the rail
  const lay = (c, frag) => material('w=(modelMatrix*vec4(position,1.)).xyz;vAt=w;vec3 wn=normalize(mat3(modelMatrix)*normal);vCol=vec3(' + c + ')*(.74+.20*wn.y+.10*wn.z);', frag, { head: 'varying vec3 vAt;' })
  const ashlar = lay('.40,.355,.42', 'float row=(vAt.y-15.)/.40,k=floor(row),ry=abs(fract(row)-.5)*.40,rx=abs(fract((vAt.x+vAt.z)/.62+k*.5)-.5)*.62;lit*=(.93+.14*fract(sin(k*12.9+floor((vAt.x+vAt.z)/.62+k*.5)*4.1)*43758.5))*(1.-.24*max(smoothstep(.182,.196,ry),smoothstep(.292,.306,rx)));'), snow = lay('.62,.64,.76', '')
  for (const x of [2.5, -2.88]) { put(outside, new THREE.BoxGeometry(.72, 2.4, .42), ashlar, x, H - .12, -138.05); put(outside, new THREE.BoxGeometry(.60, .06, 1.25), snow, x, H + 1.02, -138.9)
    put(outside, new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(.50, .10, .30), snow, x, H + 1.07, -138.05); put(outside, new THREE.BoxGeometry(.78, .05, .48), snow, x, H + 1.09, -138.05) }
  // and ends the same way inside the gate, where the open end of the wall stood beside the path like a blank slab
  const inner = ashlar.clone(); inner.uniforms = ashlar.uniforms; inner.vertexShader = ashlar.vertexShader.replace('.40,.355,.42', '.54,.42,.36')
  for (const x of [2.5, -2.88]) { put(outside, new THREE.BoxGeometry(.72, 2.4, .42), inner, x, H - .12, -161.92); put(outside, new THREE.BoxGeometry(.60, .06, 1.3), snow, x, H + 1.02, -161.2)
    put(outside, new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(.38, .09, .23), snow, x, H + 1.07, -161.92); put(outside, new THREE.BoxGeometry(.78, .05, .48), snow, x, H + 1.09, -161.92) }
  // Half way over the bridge the road changes, as the events she hosted give way to those she chaired: a carved band lies across it, then a round star, and from there a finer walk edged with old gold leads on to the gate.
  // It only tints the paving under it (twice the picture times this colour, so .5 leaves it alone), and so keeps its light, its joints and its snow
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.96, 14.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, vertexShader: 'varying vec2 p;varying float far;void main(){vec4 w=modelMatrix*vec4(position,1.);p=vec2(w.x,-w.z);w=viewMatrix*w;far=-w.z;gl_Position=projectionMatrix*w;}',
      fragmentShader: `varying vec2 p;varying float far;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
      float line(float d,float w){float e=max(fwidth(d),.002);return (1.-smoothstep(w,w+e*1.5,abs(d)))*min(1.,2.*w/e);}
      void main(){vec3 gold=vec3(1.02,.76,.36),dark=vec3(.36,.36,.43),pale=vec3(.60,.565,.55);vec3 c=vec3(.5);float px=max(fwidth(p.x),fwidth(p.y));
      float b=p.y-148.1;if(abs(b)<.30){float d=abs(fract(p.x/.5)-.5)*.5+abs(b);c=mix(dark,pale,1.-smoothstep(.13,.13+px*1.5,d));}
      c=mix(c,gold,max(line(abs(b)-.30,.016),line(abs(b)-.235,.007)));
      vec2 q=p-vec2(0.,149.75);float r=length(q),a=atan(q.x,q.y);
      if(r<1.12){float k=abs(fract(a/6.28318*8.+.5)-.5)*2.,big=mod(floor(a/6.28318*8.+.5),2.),tip=big<.5?.92:.62,ray=tip*(1.-k)/(1.+k*.9);c=mix(vec3(.43,.43,.50),pale*(fract(a/6.28318*8.+.5)<.5?1.16:.95),1.-smoothstep(ray-px,ray+px,r));}
      c=mix(c,gold,max(line(r-1.12,.018),line(r-1.02,.007)));
      float on=smoothstep(1.13,1.16,r)*step(149.75,p.y);if(on>.5&&abs(p.x)<.98){vec2 g=vec2(p.x+p.y,p.x-p.y)/.62,id=floor(g),f=abs(fract(g)-.5);float j=smoothstep(.47-px,.49,max(f.x,f.y))*(1.-smoothstep(.02,.09,px));c=mix(pale*(.93+.13*h(id)),vec3(.40,.40,.46),j*.7);}
      if(on>.5)c=mix(c,gold,max(line(abs(p.x)-.98,.016),line(abs(p.x)-1.07,.007)));
      float calm=(1.-smoothstep(9.,24.,far))*smoothstep(161.7,160.6,p.y);gl_FragColor=vec4(mix(vec3(.5),c,calm*.92),1.);}` })); m.position.set(0, H + .092, -154.8); outside.add(m) }
  // the lamp posts stood on rough blocks: each gets a turned foot of cast iron, and where it has snowed a drift about it (posts as in blender/world.py)
  const iron = material('w=position;vec3 n=normalize(normal);vCol=vec3(.052,.054,.070)*(.45+.75*max(n.y,0.)+1.5*pow(max(dot(n,normalize(vec3(-.55,.5,.65))),0.),4.));', ''), drift = material('w=position;float low=smoothstep(116.,150.,-w.z);vCol=vec3(.60,.64,.78)*mix(.40,.80,low)*(.70+.24*normal.y+.10*normal.z);', '')
  const footing = lathe([[.235, -.05], [.235, .045], [.212, .065], [.212, .125], [.165, .16], [.125, .25], [.098, .34], [.074, .5], [.084, .525], [.084, .55], [.062, .585], [.050, .80], [.046, .82]], 28), heap = new THREE.SphereGeometry(1, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  const posts = [[[5.6, 2.2], [-5.7, 1.5], [-5.2, 19], [6.4, 24], [-3.6, 34], [6.6, 41], [-1.8, 50]], [79, 87, 95, 103, 111, 119, 127, 136].map((y, i) => [px(y) + ((i % 2 === 1) === i < 6 ? 2.3 : -2.3), y]), [-1, 1].flatMap(s => [[s * 3.6, 165, H], [s * 3.6, 169, H], [s * 5.2, 172.4, H], ...[140, 150, 160].map(y => [s * 2.7, y, H + 1.5])])]
  posts.forEach((list, k) => { const foot = [], heaps = []; list.forEach(([x, y, z], i) => { const h = z ?? gz(x, y); foot.push(footing.clone().translate(x, h, -y)); if (k) { const s = h > H + 1 ? .7 : 1; const m = heap.clone(), P = m.attributes.position; for (let q = 0; q < P.count; q++) { const X = P.getX(q), Z = P.getZ(q), a = Math.atan2(Z, X), k = 1 + .22 * Math.sin(a * 2 + i) + .12 * Math.sin(a * 3 + i * 2.3), rr = Math.min(1, Math.hypot(X, Z)); P.setXYZ(q, X * k, (1 - rr * rr) ** 2, Z * k) } m.computeVertexNormals(); heaps.push(m.scale(.72 * s, .15 * s, .62 * s).rotateY(i * 1.7).translate(x + .03, h - .015, -y)) } }); put(outside, mergeGeometries(foot), iron); if (heaps.length) put(outside, mergeGeometries(heaps), drift) })
  // the ballroom: night in the arches, and moonlight falling in through them
  const arch = new THREE.Shape(); arch.moveTo(-1.7, .5); arch.lineTo(1.7, .5); arch.lineTo(1.7, 6.4); arch.absarc(0, 6.4, 1.7, 0, Math.PI); arch.closePath()
  const night = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
    void main(){float t=(p.y-.5)/7.6;vec3 c=mix(vec3(.060,.085,.21),vec3(.012,.020,.075),t);vec2 g=p*5.;float r=h(floor(g));c+=step(.90,r)*smoothstep(.13,.0,length(fract(g)-.5))*vec3(.5,.55,.7)*smoothstep(.2,.6,t);float ridge=1.7+.45*sin(p.x*1.3+.6)+.2*sin(p.x*3.1);c=mix(c,vec3(.020,.028,.085),smoothstep(ridge+.05,ridge-.05,p.y));c+=vec3(.05,.07,.14)*exp(-length(p-vec2(.9,6.3))*.55);
    float a=min(abs(p.x),abs(fract((p.y-.5)/1.18+.5)-.5)*1.18);if(p.y>6.4){vec2 q=p-vec2(0.,6.4);float w=atan(q.y,q.x);a=min(length(q)*abs(sin(w*2.)) *.5,abs(length(q)-.62));a=min(a,abs(q.y));}
    float edge=p.y>6.4?1.7-length(p-vec2(0.,6.4)):min(1.7-abs(p.x),p.y-.5);a=min(a,edge-.05);float bar=1.-smoothstep(.030,.045,a);c=mix(c,vec3(.36,.235,.085)*(.55+.45*t),bar);gl_FragColor=vec4(c,1.);}` })
  const pool = new THREE.MeshBasicMaterial({ map: canvas(128, 256, (g, w, h) => { g.filter = 'blur(13px)'; g.fillStyle = '#5f7bd0'; for (const x of [26, 68]) for (let y = 26; y < 220; y += 34) g.fillRect(x, y, 34, 27); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(0,0,0,.9)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, w, h) }), transparent: true, opacity: .30, depthWrite: false, blending: THREE.AdditiveBlending })
  // in the polished floor the windows are only a soft blue glow, without bars or outline
  const dim = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: night.vertexShader, fragmentShader: 'varying vec2 p;void main(){float e=p.y>6.4?1.7-length(p-vec2(0.,6.4)):min(1.7-abs(p.x),p.y-.5);gl_FragColor=vec4(mix(vec3(.10,.13,.30),vec3(.05,.07,.18),(p.y-.5)/7.6),.85*smoothstep(0.,1.15,e));}' }), soft = []
  const panes = [], pots = new THREE.Group(); for (const s of [-1, 1]) { panes.push(put(inside, new THREE.ShapeGeometry(arch, 24), night, s * 9, H, -294.3)); { const m = new THREE.Mesh(panes.at(-1).geometry, dim); m.position.copy(panes.at(-1).position); soft.push(m) } const m = put(inside, new THREE.PlaneGeometry(4.4, 7.5).rotateX(-Math.PI / 2), pool, s * 8.4, H + .03, -290.1); m.renderOrder = 3 }
  const pot = lathe([[1.02, 0], [1.06, .06], [1.0, .1], [1.13, .4], [1.2, .44], [1.2, .5], [1.12, .5], [1.1, .44]], 40).scale(1.2, 1, .92), rim = new THREE.TorusGeometry(1.2, .025, 8, 56).rotateX(Math.PI / 2).scale(1.2, 1, .92), soil = new THREE.CircleGeometry(1.12, 32).rotateX(-Math.PI / 2).scale(1.2, 1, .92), earth = new THREE.MeshBasicMaterial({ color: '#1d120b' }), stone = new THREE.MeshMatcapMaterial({ matcap: ball([[0, '#f3d9a8'], [.4, '#b98d58'], [.85, '#5a3a20'], [1, '#7a5230']]) })
  for (const s of [-1, 1]) for (const y of [253, 266, 278, 291]) { put(pots, pot, stone, s * 11.8, H, -(y + 1.9)); put(pots, rim, gold, s * 11.8, H + .47, -(y + 1.9)); put(pots, soil, earth, s * 11.8, H + .46, -(y + 1.9)) } inside.add(pots)
  // the candle stands of the West Wing were plain and pale: each is dressed in a turned one of old gold, darker in its hollows (places as in blender/world.py, and world.js for the two at the entrance)
  const old = new THREE.MeshMatcapMaterial({ matcap: ball([[0, '#ffe2a0'], [.16, '#d9a54c'], [.45, '#8a5a20'], [.8, '#3a2210'], [1, '#6e4a1e']]), vertexColors: true })
  const turned = lathe([[.37, 0], [.37, .03], [.345, .05], [.33, .085], [.25, .105], [.17, .135], [.12, .185], [.095, .25], [.075, .29], [.105, .32], [.105, .345], [.076, .375], [.068, .45], [.066, .78], [.085, .81], [.098, .84], [.085, .87], [.066, .90], [.064, 1.38], [.078, 1.41], [.078, 1.435], [.066, 1.46], [.075, 1.52], [.125, 1.575], [.185, 1.615], [.195, 1.645], [.195, 1.668], [.18, 1.676], [.001, 1.676]], 32)
  { const P = turned.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const h = P.getY(i), k = .55 + .45 * Math.min(1, h / 1.5); c.push(k, k * .97, k * .92) } turned.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)) }
  for (const [x, y] of [[-3.5, 221.8], [3.5, 221.8], [-3, 231], [-3.4, 241], [5.9, 226]]) put(inside, turned, old, x, H, -y)
  outside.traverse(m => { if (m.isMesh) m.renderOrder = 1 - m.getWorldPosition(new THREE.Vector3()).z / 1000 })
  return { outside, inside, mirrored: [pots, ...soft] }
}
