// The mountains beyond the terrace: one piece of land round the valley, folded softly by smooth noise, higher the farther away. Moonlight lies on the slopes and mist fills the valley, so range stands behind range. Its colours are worked out once; only the lit mountain is drawn finer, and answers to the lanterns and the star upon it.
import * as THREE from 'three'

const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const quint = t => t * t * t * (t * (t * 6 - 15) + 10)      // no creases where two cells of the noise meet
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = quint(x - i), v = quint(y - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
const fold = (x, y) => { let s = 0, a = .56, f = 1; for (let i = 0; i < 4; i++) { s += a * noise(x * f + i * 17.3, y * f - i * 9.1); f *= 2.07; a *= .42 } return s }

/** the steepest mountain stands here, seen from the middle (on an upright screen closer to the centre, or it would be out of the picture, and lower, or its star would hide behind the heading); trail.js leads up to its top */
const UPRIGHT = innerWidth < innerHeight
export const PEAK = UPRIGHT ? [44, -207] : [103, -185]
const land = (x, z) => { const d = Math.hypot(x, z), wx = x / 62 + noise(x / 90, z / 90) * 1.3, wz = z / 62 + noise(x / 90 + 40, z / 90) * 1.3, n = fold(wx + 5.2, wz), ridge = 1 - Math.abs(2 * noise(wx * .8 + 9, wz * .8) - 1)
  // to the left of the lit mountain, and close beside it, the range keeps low, so nothing competes with it
  const low = 1 - .52 * sm((70 - x) / 90)
  return -27 + 5 * n * sm((d - 45) / 60) + low * (sm((d - 74) / 110) * 66 + sm((d - 175) / 110) * 58) * (.18 + .52 * n + .42 * ridge * ridge * n) }
/** how high the land is, x and z from the middle */
export const height = (x, z) => { const h = land(x, z), dx = x - PEAK[0], dz = z - PEAK[1], r0 = Math.hypot(dx, dz); if (r0 > 150) return h
  // broad at the foot, steeper and steeper upwards, with shoulders and ribs that wander; it grows out of the land about it without a seam
  const warp = sm((r0 - 6) / 62), wx = dx + 26 * (noise(x / 34 + 3, z / 34) - .5) * warp, wz = dz + 26 * (noise(x / 34 + 20, z / 34 + 7) - .5) * warp, r = Math.hypot(wx * .92, wz), a = Math.atan2(wz, wx), rib = Math.sin(a * 3 + .9 + r * .035) * .6 + Math.sin(a * 5 - r * .05 + 2) * .4, m = 47 * Math.exp(-r / 33) + 37 * Math.exp(-((r / 62) ** 2)) + 9 * rib * sm((r - 10) / 44) * Math.exp(-r / 70) + 7 * (fold(x / 21, z / 21) - .5) * sm(r / 20) * Math.exp(-r / 80)
  return -27 + Math.max(0, h + 27) * (.35 + .65 * sm(r0 / 120)) + (UPRIGHT ? .81 : 1) * m * (1 - sm((r0 - 95) / 55)) }

// The lit mountain, pixel by pixel: ribs and gullies, snow that thins out downwards and slips off the steep places, moonlight across it, mist adrift at its foot. Then what she and her visitor wake in it:
// every lantern warms the slope about it, and from the star gold runs down the snow, most of all when it answers.
const FINE = `vec2 pk=vAt.xz-uPeak;float pr=length(pk),kk=1.-smoothstep(88.,148.,pr);if(kk>.001){
  float c0=ribs(pk),e=1.3;vec2 gr=vec2(ribs(pk+vec2(e,0.))-c0,ribs(pk+vec2(0.,e))-c0)/e*(6.+13.*smoothstep(8.,60.,pr));vec3 n0=normalize(vNo);if(n0.y<0.)n0=-n0;vec3 n=normalize(n0-vec3(gr.x,0.,gr.y)*.62);
  float moon=smoothstep(-.12,.92,dot(n,normalize(vec3(-.58,.62,.52)))),high=vAt.y/uTop.y,snow=smoothstep(.40,.86,high+.50*(c0-.42)+.12*(n.y-.6))*smoothstep(.10,.62,n.y+.12*high+.38*smoothstep(.45,.85,high)+.22*(c0-.45));
  vec3 rock=mix(vec3(.0075,.0095,.034),vec3(.052,.070,.200),moon)*(.72+.56*c0),ice=mix(vec3(.022,.034,.125),vec3(.235,.290,.560),moon*moon*.65+moon*.35);
  float wood=(1.-smoothstep(.16,.34,high+.16*(c0-.5)))*smoothstep(.35,.62,nz(vAt.xz*.85)*.6+nz(vAt.xz*2.1)*.4);rock*=1.-.42*wood;
  vec3 col=mix(rock,ice,snow);col=mix(col,col*vec3(1.35,.88,.92)+vec3(.018,.004,.008),(.30+.45*uStar)*smoothstep(.35,.95,high));
  float lamp=vWay.x*smoothstep(vWay.y,vWay.y+.12,uLit*1.14),run=vWay.x*vWay.x*exp(-pow((high-uRunY)*6.,2.));col+=vec3(1.,.40,.10)*(lamp*.105+run*.24)*(.45+.85*moon)*(.65+.7*c0);
  vec3 up=uTop-vAt;float far=length(up),face=clamp(dot(n,up/far)*.75+.45,0.,1.),pour=exp(-far/11.)*.34+exp(-far/36.)*(.26+.12*uFlare)*(.25+.9*snow);col+=vec3(1.,.50,.17)*pour*face*face*(.12+.88*uStar)*(1.+.55*uFlare)*(.25+1.05*c0);
  float mist=smoothstep(.30,-.12,high+.10*nz(vAt.xz*.030+vec2(uTime*.030,uTime*.012))+.06*nz(vAt.xz*.075-vec2(uTime*.022,0.))-.08);col=mix(col,uFar*(.92+.10*uLit),max(vWay.z*.40,mist*.78));
  diffuseColor.rgb=mix(diffuseColor.rgb,col,kk);}`
const NOISE = `varying vec3 vAt,vNo,vWay;uniform vec3 uTop,uFar;uniform vec2 uPeak;uniform float uLit,uStar,uFlare,uRunY,uTime;
  float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}
  float crag(vec2 p){float s=0.,a=.54;p+=.55*vec2(nz(p*.7+3.),nz(p*.7+11.));for(int i=0;i<OCT;i++){float n=1.-abs(2.*nz(p)-1.);s+=a*n*n;p=mat2(1.62,1.18,-1.18,1.62)*p;a*=.46;}return s;}
  // ribs and gullies run down from the summit, as water and snow would have it
  float ribs(vec2 q){float r=length(q);return crag(vec2(atan(q.x,q.y)*3.4,r/36.)+.35*vec2(nz(q/17.),nz(q/17.+9.)));}`

/** centre: [x, z] of the terrace; the sky's colour at the horizon is what the distance fades to; trail: the path up the lit mountain, and how awake it is (trail.js) */
export function createHills([cx, cz], horizon, mobile, trail) {
  const ROUND = mobile ? 220 : 360, OUT = mobile ? 54 : 84, NEAR = 42, FAR = 330, FROM = -.35, TO = Math.PI + .35
  const n = (ROUND + 1) * (OUT + 1), p = new Float32Array(n * 3), idx = []
  for (let i = 0; i <= ROUND; i++) for (let j = 0; j <= OUT; j++) { const a = FROM + (TO - FROM) * i / ROUND, d = NEAR + (FAR - NEAR) * (j / OUT) ** 1.15, x = Math.cos(a) * d, z = -Math.sin(a) * d; p.set([cx + x, height(x, z), cz + z], (i * (OUT + 1) + j) * 3); if (i < ROUND && j < OUT) { const k = i * (OUT + 1) + j, l = k + OUT + 1; idx.push(k, l, k + 1, k + 1, l, l + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals()
  const N = g.attributes.normal, c = new Float32Array(n * 3), way = new Float32Array(n * 3), dark = new THREE.Color('#0d1433'), lit = new THREE.Color('#37468a'), out = new THREE.Color(), dawn = new THREE.Color('#a8747c'), moon = new THREE.Vector3(.72, .55, .42).normalize(), v = new THREE.Vector3()
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(N, i); if (v.y < 0) v.negate(); const d = Math.hypot(p[i * 3] - cx, p[i * 3 + 2] - cz), y = p[i * 3 + 1], l = sm((v.dot(moon) - .1) / .85), haze = Math.min(.82, .5 * sm((d - 90) / 240) + .42 * sm((20 - y) / 44) * sm((d - 60) / 120))
    out.copy(dark).lerp(lit, l * .75).lerp(horizon, haze); { const r = Math.hypot(p[i * 3] - cx - PEAK[0], p[i * 3 + 2] - cz - PEAK[1]); out.lerp(dawn, .34 * Math.exp(-((r / 26) ** 2))) } out.toArray(c, i * 3)
    way[i * 3 + 2] = haze; if (Math.hypot(p[i * 3] - cx - PEAK[0], p[i * 3 + 2] - cz - PEAK[1]) < 112) { let best = 1e9, at = 0; for (const [q, u] of trail.path) { const e = (q.x - p[i * 3]) ** 2 + (q.z - p[i * 3 + 2]) ** 2; if (e < best) { best = e; at = u } } way[i * 3] = Math.exp(-best / 34); way[i * 3 + 1] = at } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('way', new THREE.BufferAttribute(way, 3))
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, trail.awake, { uTop: { value: trail.top }, uFar: { value: horizon }, uPeak: { value: new THREE.Vector2(cx + PEAK[0], cz + PEAK[1]) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 way;varying vec3 vAt,vNo,vWay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;vNo=normal;vWay=way;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE.replace('OCT', mobile ? '3' : '5')).replace('#include <color_fragment>', '#include <color_fragment>\n' + FINE) }
  return new THREE.Mesh(g, m)
}
