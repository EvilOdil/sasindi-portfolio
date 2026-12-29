import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { createGirl } from './girl.js'
import { createHills } from './hills.js'
import { createDoor, createTrough, createUrns } from './doors.js'
import { px, gz } from './land.js'
import { createSides } from './drape.js'
import { createGlass } from './glass.js'
import { createFountain, RODS } from './fountain.js'
import { createLibrary, clear, heal } from './library.js'
import { createColumns } from './columns.js'
import { createFlowers, BEDS } from './flowers.js'
import { createLamps, oldLamps } from './lamps.js'
import { tidy } from './tidy.js'
import { createNature } from './nature.js'
import { BOARDS, createDetails } from './details.js'
import { createGate } from './gate.js'
import { createSwirl } from './swirl.js'
import { createTrail } from './trail.js'
import { glint } from './glint.js'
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
  [164, '#1f2d54', '#7480ae', .0100, '#8a97d2', '#d6cde0', '#5a6aa8', 1.05],
  [174, '#1a2548', '#5d6494', .0078, '#b4b4dc', '#ffcb92', '#6a6690', 1.04],
  [182, '#101a3a', '#3b4675', .0040, '#ffffff', '#ffc27e', '#7a5a48', 1.0],
  [214, '#101a3a', '#3b4675', .0045, '#ffffff', '#ffc27e', '#7a5a48', 1.0],
  [224, '#141d48', '#4a5a9a', .0090, '#e8e6ff', '#a9b8ff', '#5b3f66', 1.1],
  [245, '#141d48', '#4a5a9a', .0090, '#e8e6ff', '#a9b8ff', '#5b3f66', 1.1],
  [256, '#101a40', '#35437c', .0030, '#ffffff', '#ffd08a', '#94714a', .96],
  [292, '#101a40', '#35437c', .0030, '#ffffff', '#ffd08a', '#94714a', .96],
  [303, '#0b1334', '#3d4a86', .0028, '#f2f0ff', '#c3ceff', '#5a4a72', 1.12],
].map(m => m.map(v => typeof v === 'string' ? C(v) : v))

export async function createWorld(canvas, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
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
  // what the ground is laid with, and the light that lies on it (nature.js)
  const cloth = n => new THREE.TextureLoader().loadAsync(`/world/${n}.webp`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t })
  const light = fetch('/world/light.bin').then(async r => { if (!r.ok) throw new Error(`light: ${r.status}`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) })
  const [ext, cast, extData, land, lights, stones, turf, bark, sprig, marble, scenes, blooms] = await Promise.all([village, load('cast'), json('ext'), json('land'), light, cloth('stones'), cloth('turf'), cloth('bark'), cloth('sprig'), cloth('marble'), cloth('scenes'), json('flowers')])
  const PATH = extData.path, Y0 = extData.y0
  const at = (y, o = new THREE.Vector3()) => { const t = clamp(y - Y0, 0, PATH.length - 1.001), i = t | 0, f = t - i, a = PATH[i], b = PATH[i + 1]; return o.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), -y) }

  // ---- shared atmosphere
  const U = { uTop: { value: C('#fff') }, uHor: { value: C('#fff') }, uFog: { value: .01 }, uTint: { value: C('#fff') }, uSun: { value: new THREE.Vector3(-.62, .38, -.6).normalize() }, uNight: { value: 0 }, uTime: { value: 0 }, uFront: { value: 0 } }      // uFront: the farthest she has been; the lamps of the forest and the candles of the library wake as she comes to them, and stay awake
  const SKY = `vec3 skyCol(vec3 d){float h=clamp(d.y,0.,1.);vec3 c=mix(uHor,uTop,pow(h,.52));float s=max(dot(d,uSun),0.);return c+(1.-uNight)*uHor*(pow(s,6.)*.35+pow(s,90.)*.8);}`
  // every lamp out of doors belongs to one card and lights up as that card comes: the single ones of the forest in turn, then those that stand in pairs on the bridge one by one, on the side of their card; the right one of a pair always first; in the court all the right ones come with the first position held and all the left ones with the second. x and metres along the path in, how far she has to be out (the stops in main.js); -1 where there is no such lamp
  const LAMP = 'float due(float x,float y){if(y<76.||y>173.5)return -1.;if(y<138.)return y-1.8;if(y<145.)return x<0.?139.4:137.;if(y<155.)return x<0.?149.2:146.6;if(y<162.7)return x<0.?158.8:156.2;return x<0.?164.4:161.9;}'
  const DECL = 'uniform vec3 uTop,uHor,uSun,uTint;uniform float uFog,uNight,uTime,uFront;'
  // baked light lives in vertex colours, sqrt-encoded over 0..4
  // The castle's outer walls and its keep stand where the rooms are. From the time these are drawn (`open`) that space is cut out of them, so the whole library shows through the door. Only the castle's own tiles pay for it.
  const open = { value: 0 }
  // The West Wing was baked very dark. It is lifted to a warm candlelight, the darkest corners most, though never as bright as the ballroom; the rose keeps its red glow about it. In that light some of the bake shows its seams, so here too: the boards are all of one wood, ceiling and hangings are plain cloth and paint, the frames on the walls are gold all along, and the splinters and the old armchair sink below the floor. Two more candle stands (LAMPS) light the entrance.
  const LAMPS = [[-3.5, 221.8], [3.5, 221.8]]
  const ASIDE = [3.026, 317.259, 4.25, 316.919]      // the middle lamps of the terrace: baked at x and y, moved to x and y
  const WING = `
        float wing=smoothstep(-249.8,-249.3,w.z)*smoothstep(-216.1,-216.8,w.z);
        if(wing>0.){vec3 c=vColor.rgb*vColor.rgb*4.+vec3(.0008,.0005,.0003);float l=dot(c,vec3(.3,.5,.2)),near=1.-smoothstep(2.5,7.,length(w-vec3(2.7,18.,-236.)));
        float ax=abs(w.x),ez=abs(w.z+232.3),fx=min(abs(ax-3.6),abs(ax-7.6)),fz=min(min(abs(abs(ez-2.5)-.55),abs(abs(ez-7.5)-.55)),abs(abs(ez-12.6)-.55));
        bool gold=(w.z>-246.998&&w.z<-246.87&&fx<.1&&min(abs(w.y-16.8),abs(w.y-23.2))<.1)||(ax<8.998&&ax>8.87&&fz<.1&&min(abs(w.y-16.4),abs(w.y-24.))<.1);
        if(gold)c=vec3(.26,.165,.06);
        else if(abs(w.z+246.96)<.012&&abs(ax-5.6)<1.75&&w.y>17.&&w.y<23.)c=vec3(.42,.5,.95)*(.016+.06*exp(-.35*length(vec2(ax-3.1,w.y-18.8))))+vec3(.05,.004,.01)*exp(-.3*length(w.xy-vec2(2.7,18.)));
        else if(w.y>26.48)c=vec3(.022,.018,.04);
        else {float ch=length(w.xz-vec2(-5.4,-235.));if(w.y<16.012&&ch<2.6){float up=mix(.012+.3*sqrt(l),l,smoothstep(1.2,2.6,ch));if(up>l){c*=up/l;l=up;}}
        if(w.y<16.012)c=mix(c,l*vec3(1.7,.88,.42),.8*(1.-.45*near));c=mix(c,l*vec3(1.3,.95,.62),.42*(1.-near))*(1.36*pow(l,.74)+.005)/l;c+=vec3(.011,.008,.006);vec3 e=vec3(ax-3.5,w.y-17.6,w.z+221.8);c*=1.+vec3(1.5,1.2,.85)*exp(-.2*dot(e,e));}
        vColor.rgb=mix(vColor.rgb,sqrt(c)*.5,wing);
        if(w.y>16.021&&w.y<16.32&&ax>1.6&&ax<7.7&&abs(w.z+232.5)<13.2&&length(w.xz-vec2(2.7,-236.))>2.05&&length(w.xz-vec2(-3.,-231.))>.45&&length(w.xz-vec2(-3.4,-241.))>.45&&length(w.xz-vec2(5.9,-226.))>.45||(length(w.xz-vec2(-5.4,-235.))<1.9&&w.y>16.021&&w.y<20.))gl_Position=projectionMatrix*viewMatrix*vec4(w.x,15.6,w.z,1.);}
        if(w.z>-293.998&&w.z<-293.87&&min(abs(abs(w.x)-5.2),abs(abs(w.x)-6.8))<.1&&min(abs(w.y-17.),abs(w.y-24.))<.1)vColor.rgb=vec3(.33,.25,.13);      // the ballroom's frames likewise
        // the poles of the baked candle stands sink out of sight inside the turned ones (details.js)
        if(wing>0.&&w.y>16.03&&w.y<17.67){float off=min(length(w.xz-vec2(-3.,-231.)),min(length(w.xz-vec2(-3.4,-241.)),length(w.xz-vec2(5.9,-226.))));if(off<.37&&(w.y<17.62||off>.1565))gl_Position=projectionMatrix*viewMatrix*vec4(w.x,15.6,w.z,1.);}
        // the library: its candles wake pair by pair, one with each project; its carpet is a deep wine red, and the hard gold lozenges of both carpets make way for a woven pattern
        if(w.z>-216.3&&w.z<-180.)vColor.rgb*=mix(.90,1.04,smoothstep(-2.,2.,uFront+8.6+w.z));
        if(w.y>16.012&&w.y<16.024&&abs(w.x)<1.75&&w.z>-215.3&&w.z<-177.)vColor.rgb*=vec3(.63,.88,1.50);
        if(w.y>16.025&&w.y<16.033&&abs(w.x)<.36&&w.z<-177.&&w.z>-246.)gl_Position=vec4(0.,0.,-2.,1.);
        // nor do those frames draw thin outlines in the floor, where the room is seen again upside down
        if(w.y<15.6&&w.z>-294.1&&w.z<-293.8&&min(abs(abs(w.x)-5.2),abs(abs(w.x)-6.8))<.12)vColor.rgb=vec3(.43,.33,.20);
        // where the lectern stood its shadow is taken off the library's boards
        if(w.y<16.012&&w.z<-197.){float r=length(w.xz-vec2(2.5,-199.5));vColor.rgb=mix(max(vColor.rgb,vec3(.20,.108,.048)),vColor.rgb,smoothstep(.55,1.15,r));}
        // the walls inside the way out to the terrace are not left black
        float dz=-w.z;
        if(abs(dz-294.)<.004&&abs(w.x)<5.&&w.y>16.02&&w.y<29.)vColor.rgb=max(vColor.rgb,vec3(.24,.165,.095));      // nor does the shadow of the old curtains stay on the wall around it
        else if(dz>293.9&&dz<295.3&&abs(w.x)<3.9&&w.y>16.02&&w.y<24.5)vColor.rgb=max(vColor.rgb,vec3(.23,.19,.17));
        // beyond the terrace: hills.js draws the mountains in place of the baked ones (six rows, each at its own distance), and the lights of the valley are not to be seen through the ballroom's floor
        if(w.z<-299.9){float d=length(w.xz-vec2(0.,-300.)),row=min(min(min(abs(d-90.),abs(d-115.)),min(abs(d-140.),abs(d-170.))),min(abs(d-195.),abs(d-220.)));if((row<.06&&max(vColor.r,vColor.b)<.6)||(w.y<-10.&&cameraPosition.z>-294.))gl_Position=vec4(0.,0.,-2.,1.);}`
  // the two ropes of flags over the village square are left out
  const ROPE = `float along=(w.x+7.4)/15.4,rope=(w.z>-18.?6.2:6.)-1.5*sin(3.14159*along);if(along>-.01&&along<1.01&&abs(abs(w.z+18.+.3*sin(along*5.))-7.)<.07&&w.y<rope+.05&&w.y>rope-.5)gl_Position=vec4(0.,0.,-2.,1.);`
  // colour and fog are clamped in the pixels: at the edge of a tiny far triangle they are reckoned from outside it and may be anything, which the bloom would blow up into green and pink flares
  // the castle's grey walls get courses of stone: fine joints and a little difference from block to block, gone where they would be too small to see
  const MASON = `if(vAt.z<-138.5&&max(lit.r,max(lit.g,lit.b))<1.1&&max(lit.r,max(lit.g,lit.b))-min(lit.r,min(lit.g,lit.b))<.34*max(lit.r,max(lit.g,lit.b))+.01){vec3 fx=dFdx(vAt),fy=dFdy(vAt),nn=normalize(cross(fx,fy));float px=max(length(fx),length(fy)),seen=1.-smoothstep(.05,.22,px);
        if(abs(nn.y)<.6&&seen>0.){vec2 b=vec2((abs(nn.x)>abs(nn.z)?vAt.z:vAt.x)/.94,vAt.y/.47);float row=floor(b.y);b.x+=.5*mod(row,2.)+.21*sin(row*2.3);vec2 id=vec2(floor(b.x),row),f=fract(b);float r=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5);vec2 e=min(f,1.-f)*vec2(.94,.47);float joint=1.-smoothstep(.010+px*.4,.030+px*1.4,min(e.x,e.y));lit*=1.+seen*((r-.5)*.16-.30*joint+.05*smoothstep(.05,.0,abs(f.y-.9)));}}`
  // leaves are pictures of sprigs in the light of the leaf they stand for; from afar they fill out a little, or the crowns would grow thin
  const LEAVES = `float far=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*60.,whole=diffuseColor.a*(1.+min(far,3.)*.45);diffuseColor.a=clamp((whole-.5)/max(fwidth(whole),.02)+.5,0.,1.);if(diffuseColor.a<.03)discard;lit*=diffuseColor.rgb*1.75;`
  // the walls of the ballroom are slabs of polished marble: the candles beside the doors and between the windows pool on them softly, a low skirting runs round under a line of gold, and the chandeliers lie in the polish
  const POLISH = `if(vAt.z<-294.015&&vAt.z>-295.31&&abs(vAt.x)<3.8&&vAt.y>16.02&&vAt.y<24.6){vec3 nn=normalize(cross(dFdx(vAt),dFdy(vAt)));float h=vAt.y-16.;lit=vec3(.40,.285,.165)*(.70+.30*smoothstep(0.,3.,h)-.16*smoothstep(-294.1,-295.2,vAt.z)+.10*abs(nn.x));}
        else if(vAt.z<-293.70&&vAt.z>-294.11&&abs(vAt.x)<4.&&vAt.y>16.02&&vAt.y<24.9)lit=max(lit,vec3(.20,.115,.036));      // within the arch of the glass doors the stone is pale and even
        if(vAt.z<-250.&&vAt.z>-295.3&&vAt.y<26.&&(vAt.z<-294.03&&abs(vAt.x)>6.||abs(vAt.x)>16.03&&vAt.z>-294.))lit=max(lit,vec3(.17,.115,.060));      // the depth of the windows is not left black
        if(vAt.z<-249.7&&vAt.z>-294.1){float side=step(abs(abs(vAt.x)-16.),.03),end=max(step(abs(vAt.z+294.),.03),step(abs(vAt.z+249.8),.03));vec3 nn=abs(normalize(cross(dFdx(vAt),dFdy(vAt))));
        if(side*step(.9,nn.x)+end*step(.9,nn.z)>.5){bool s=nn.x>.9;float u=s?vAt.z+271.9:vAt.x,h=abs(vAt.y-16.),px=max(length(dFdx(vAt)),length(dFdy(vAt)));vec2 q=vec2(u/2.4+.5,h/2.7),id=floor(q),e=min(fract(q),1.-fract(q))*vec2(2.4,2.7);
          vec3 m=texture2D(uMarble,q*.42+id*.37).rgb;m=mix(vec3(.74,.72,.70),m,.42);float joint=smoothstep(.010+px,.0,min(e.x,e.y))*.13*(1.-smoothstep(.04,.14,px));
          float c=s?abs(mod(u+3.525,7.05)-3.525):abs(abs(u)-4.8);vec2 d=vec2(c,h-3.9);float pool=exp(-dot(d,d*vec2(1.,.55))*.42);
          float l=.55*mix(.84,1.,smoothstep(0.,2.6,h))*mix(1.,.62,smoothstep(7.,15.,h))+.62*pool;vec3 v=normalize(vAt-cameraPosition),r=reflect(v,s?vec3(-sign(vAt.x),0.,0.):vec3(0.,0.,sign(vAt.z+272.)));float gleam=0.;for(int i=0;i<5;i++){vec3 a=vec3(i==0?0.:(i<3?-7.5:7.5),vAt.y>0.&&vAt.y<16.?8.:24.,-(i==0?272.:(i==1||i==3)?260.:284.));vec3 k=(a-vAt)*vec3(1.,.35,1.);gleam+=pow(max(0.,dot(normalize(r*vec3(1.,.35,1.)),normalize(k))),130.);}
          lit=m*vec3(.66,.43,.215)*l*(1.-joint)+vec3(1.,.74,.42)*gleam*.13;if(h<.40)lit=mix(m*vec3(.30,.18,.095)*(.75+.5*pool),vec3(.46,.27,.08)*(.8+.6*pool),smoothstep(.355-px,.36,h)*smoothstep(.40,.395-px,h));}

        // whatever is gilded on them, the arches above all, is of one smooth pale gold
        else if(max(abs(vAt.x)-15.2,max(-vAt.z-293.1,250.6+vAt.z))>0.&&abs(vAt.y-16.)<9.2&&lit.r>lit.b*2.6&&lit.r<1.2&&lit.g<lit.r*.72||abs(abs(vAt.x)-11.8)<.6&&abs(vAt.y-16.)<2.12&&vAt.y>7.&&lit.r>lit.b*2.6&&lit.r<1.2&&lit.g<lit.r*.72)lit=vec3(.31,.160,.042)*(.62+.34*nn.y+.30*abs(normalize(vAt-cameraPosition).z*nn.z+normalize(vAt-cameraPosition).x*nn.x)+.26*max(nn.x,nn.z));}`
  const baked = (interior, show = { value: 1 }, hollow = false, first = false, leafy = false) => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...leafy && { map: sprig, alphaToCoverage: true } })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uShow: show, uOpen: open, uMarble: { value: marble } })
      // tint and fog per vertex: the meshes are dense, and pixels are what integrated GPUs run out of
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 vFog;varying float vCold;uniform float uShow;${DECL}${SKY}`).replace('#include <project_vertex>', `#include <project_vertex>
        vec3 w=(modelMatrix*vec4(transformed,1.)).xyz,ray=w-cameraPosition;float dist=length(ray);vCold=${interior ? '0.' : 'smoothstep(62.,96.,-w.z)'};
        vFog=vec4(skyCol(normalize(vec3(ray.x,abs(ray.y)*.35+dist*.02,ray.z))),mix(1.,(1.-exp(-pow(dist*uFog,1.25)))*${interior ? '.55' : '1.'},uShow));${interior ? WING : ''}${first ? ROPE + RODS : ''}`)
      const walls = !interior && !first      // forest and castle: their stonework is drawn in the pixels
      if (hollow || walls || interior) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('vFog=vec4(', 'vAt=w;vFog=vec4(')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vFog;varying float vCold;${hollow || walls || interior ? 'varying vec3 vAt;uniform sampler2D uMarble;uniform float uOpen,uFront;' + LAMP : ''}`)
        .replace('#include <color_fragment>', `${hollow && !interior ? 'if(uOpen>.5&&vAt.z<-176.22&&vAt.y>10.&&vAt.y<28.6&&abs(vAt.x)<(vAt.z<-216.?17.:12.6))discard;' : ''}vec3 own=clamp(vColor.rgb,0.,1.),lit=own*own*4.;${interior ? '' : 'lit*=mix(vec3(1.),max(lit.r,lit.g)>1.2?vec3(.63,.68,.97):vec3(.56,.68,1.02),vCold);'}${walls && !leafy ? 'if(max(lit.r,lit.g)>1.){float d=due(vAt.x,-vAt.z);if(d>0.)lit*=mix(.07,1.,smoothstep(d-1.9,d-.3,uFront));}' : ''}${interior && !leafy ? POLISH : ''}${hollow && interior ? 'lit=min(lit,vec3(.8,.6,.35));' : ''}${walls && !leafy ? MASON : ''}${leafy ? LEAVES : ''}diffuseColor.rgb=lit;`)
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,clamp(vFog.rgb,0.,4.),clamp(vFog.a,0.,1.));\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey = () => 'baked' + interior + hollow + first + leafy
    return m
  }
  // the ballroom's floor: large slabs of honey marble with hairline joints, one gold line around the room, and in the middle a rose of twelve petals inlaid in gold wire. The candles pool softly on it; the room shows in it, more so from afar
  const marbled = () => { const m = baked(true), was = m.onBeforeCompile; m.transparent = true; m.customProgramCacheKey = () => 'marbled'
    m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('vFog=vec4(', 'vOn=w;vFog=vec4(')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('diffuseColor.rgb=lit;', `
        vec2 q=vOn.xz-vec2(0.,-272.);float r=length(q),px=max(length(dFdx(q)),length(dFdy(q)));vec2 slab=floor(q/3.2),e=abs(fract(q/3.2)-.5)*3.2;float turn=mod(slab.x+slab.y,2.);vec2 uv=(turn>.5?q.yx:q)/7.+slab*.37;
        vec3 stone=texture2D(uMarble,r<8.?q/8.5+.5:uv).rgb;float joint=smoothstep(.012+px,.0,1.6-max(e.x,e.y))*.16*step(8.3,r);
        #define WIRE(d,t) (smoothstep((t)+px*.9,(t),abs(d))*min(1.,(t)*2.2/px))
        float gold=max(max(WIRE(r-8.3,.05),WIRE(r-8.02,.018)),max(WIRE(max(abs(q.x)-9.7,abs(q.y)-19.9),.035),WIRE(r-.42,.03)));
        if(r<8.){float a=mod(atan(q.y,q.x)+.2618,.5236)-.2618;for(int i=-3;i<=3;i++){float b=a+float(i)*.5236;gold=max(gold,WIRE(length(vec2(cos(b),sin(b))*r-vec2(3.75,0.))-3.75,.020)*.85);}}
        float candle=.62+.55*exp(-dot(q,q)*.012);for(int i=0;i<4;i++){vec2 c=q-vec2(i<2?-7.5:7.5,mod(float(i),2.)<.5?-12.:12.);candle+=.34*exp(-dot(c,c)*.035);}candle*=1.-.35*smoothstep(12.,16.,abs(q.x));
        lit=stone*vec3(.55,.325,.145)*candle*(1.-joint)*(r<8.?1.05:1.);lit=mix(lit,vec3(.50,.25,.055)*candle,gold*.95);
        diffuseColor.a=mix(.90,.70,smoothstep(.45,.08,abs(normalize(vOn-cameraPosition).y)));diffuseColor.rgb=lit;`) }
    return m }
  const shown = { value: 0 }, matE = baked(false, undefined, false, true), matB = baked(false, shown), matC = baked(false, shown, true), matI = baked(true), matM = baked(true, undefined, true), leaf = new Map([[matE, baked(false, undefined, false, true, true)], [matB, baked(false, shown, false, false, true)], [matI, baked(true, undefined, false, false, true)], [matM, baked(true, undefined, true, false, true)]]), worn = (o, mat) => o.name.startsWith('leaf_') ? leaf.get(mat) : mat      // matM: the ballroom in its polished floor, where flames may not glare
  // The path runs one way, so tiles sorted along it are drawn near to far and hidden pixels cost nothing. They never move.
  const v3b = new THREE.Vector3()
  const settle = (root, mat) => { root.updateMatrixWorld(true); root.traverse(o => { o.matrixAutoUpdate = false; if (o.isMesh) { o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere, z = v3b.copy(b.center).applyMatrix4(o.matrixWorld).z; o.material = o.name.startsWith('leaf_') ? worn(o, mat) : mat === matB && z - b.radius * o.matrixWorld.getMaxScaleOnAxis() < -176 ? matC : mat; o.renderOrder = 1 - o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).z / 1000 } }); return root }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;${DECL}${SKY}
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 n=normalize(d);vec3 c=skyCol(n);vec2 p=n.xz/(n.y+.16);float cl=smoothstep(.46,.8,fbm(p*1.25+vec2(uTime*.006,0.)))*smoothstep(.02,.2,n.y);
      float edge=smoothstep(.4,.75,fbm(p*1.25+vec2(uTime*.006,0.)+uSun.xz*.14));c=mix(c,mix(uHor*1.35+.06,mix(uTop,uHor,.45),edge),cl*mix(.8,.3,uNight));
      // long soft clouds low in the evening sky over the village, lit from below by the sun that has gone
      if(uNight<.75&&n.y>-.02&&n.y<.62){float az=atan(n.x,-n.z);vec2 k=vec2(az*2.1+uTime*.0022,n.y*8.5);k+=.35*vec2(ns(k*2.3),ns(k*2.1+5.));float a=fbm(k*1.15+3.),b=fbm(k*1.15+vec2(3.05,2.72)),band=smoothstep(.03,.12,n.y)*(1.-smoothstep(.30,.58,n.y)),soft=smoothstep(.43,.70,a)*band;
        vec3 under=mix(vec3(1.02,.60,.42),vec3(1.05,.70,.55),smoothstep(.05,.4,n.y)),upper=mix(uTop,vec3(.62,.50,.66),.62);c=mix(c,mix(upper,under,smoothstep(-.10,.13,a-b)),soft*.78*(1.-smoothstep(.1,.75,uNight)));}
      vec2 g=vec2(atan(n.x,n.z),n.y)*vec2(90.,110.);vec2 id=floor(g);float r=h2(id);float st=smoothstep(.13,0.,length(fract(g)-.5-.3*(vec2(h2(id+3.),h2(id+9.))-.5)))*step(.93,r);c+=st*uNight*(.7+.6*sin(uTime*2.+r*90.))*smoothstep(.02,.25,n.y)*(1.-cl);
      float m=dot(n,normalize(vec3(.34,.36,-.87)));c+=uNight*(smoothstep(.9991,.9994,m)*vec3(1.6,1.55,1.4)*(.75+.3*fbm(n.xy*60.))+pow(max(m,0.),300.)*.35+pow(max(m,0.),18.)*.12*vec3(.7,.8,1.2));gl_FragColor=vec4(c,1.);}` }))
  sky.frustumCulled = false; sky.renderOrder = 9;   // last, so only the sky you can see is painted
  scene.add(sky)

  // the last two lamps of the forest change sides, so that right and left take turns all the way from here to the door: y, the post's x, the middle of the road
  const CROSS = [[127, -1.86, .44], [136, 2.627, .327]]
  const outside = new THREE.Group(), inside = new THREE.Group(); scene.add(outside, inside)
  const nature = createNature({ U, SKY, DECL, land, light: lights, stones, turf, bark, sprig, shown, mobile: MOBILE })
  // the big blank boards of the shops go too; details.js hangs small ones
  // the fence beside the last cottage began and broke off in the middle of the grass: its posts and rails go, the flowers behind it stay
  const FENCE = { z: [46.9, 64.4], piece: ({ min, max, mid, size }) => { const y = -mid[2], off = Math.abs(mid[0] - px(y) - 3.3), h = mid[1] - gz(px(y) + 3.3, y); return h > -.2 && h < 1.4 && (off < .22 && size[1] > .8 && size[1] < 1.4 && Math.max(size[0], size[2]) < .22 || off < .7 && size[2] > 1.1 && size[2] < 8.6 && size[0] < 2.6 && size[1] < 1.6 && h > .2) && 'drop' } }
  const LIT = extData.lights.filter(l => l[6] === 1.5 || l[6] === 1 && l[7] === 'village'), TERRACE = Array.from({ length: 8 }, (_, i) => [-Math.cos(i * Math.PI / 7) * 13.6, 304 + Math.sin(i * Math.PI / 7) * 13.6])      // every lamp whose head lamps.js makes anew
  tidy(ext.scene, oldLamps(LIT.filter(l => l[1] < 76)).concat(BOARDS.map(([x, h, z]) => ({ z: [-z - .6, -z + .6], piece: ({ mid, size }) => Math.hypot(mid[0] - x, mid[1] - h, mid[2] - z) < .15 && Math.max(...size) < 1.1 && 'drop' })), FENCE))
  outside.add(settle(ext.scene, matE), nature.root, createFountain(U.uTime))

  // ---- candle and lantern glows
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.1, 'rgba(255,255,255,.5)'); r.addColorStop(.35, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) })()
  const dots = (n, frag, vert, blending = THREE.AdditiveBlending, attrs = {}) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    for (const k in attrs) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(attrs[k]), attrs[k].length / n))
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: glowTex }, uPx: { value: 1 }, uAmt: { value: 1 }, uFocus: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending, vertexShader: `uniform float uTime,uPx,uAmt,uFront;uniform vec3 uFocus;varying vec4 vC;varying float vS;${vert}`, fragmentShader: `uniform sampler2D map;varying vec4 vC;varying float vS;void main(){${frag}}` }))
    p.frustumCulled = false; return p
  }
  const allPts = []
  const glows = (L) => { const p = dots(L.length, 'gl_FragColor=vec4(vC.rgb*texture2D(map,gl_PointCoord).a,1.);', `attribute vec4 gl;${LAMP}void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=-m.z;float fl=.86+.1*sin(uTime*7.+position.x*9.+position.z*5.)+.06*sin(uTime*17.+position.z*13.);float lies=-position.z,past=uFront-lies,on=1.;float mine=due(position.x,lies);float big=1.;if(mine>0.){float lit=smoothstep(mine-1.9,mine-.3,uFront),now=exp(-pow((uFront-mine)/1.7,2.));on=.03+1.12*lit+.55*now;big=1.+.25*lit+.45*now;}else if(lies>180.&&lies<216.3)on=.42+.62*smoothstep(-10.6,-6.6,past)+.25*exp(-pow((past+5.6)/2.6,2.));vC=vec4(gl.rgb*fl*on*(abs(gl.w-1.5)<.01||position.z>-76.&&gl.w<1.01?.30:.62)*smoothstep(.6,2.5,d),1.);gl_Position=projectionMatrix*m;gl_PointSize=position.y<-10.&&cameraPosition.z>-294.?0.:min(gl.w*big*uPx*1.25/max(d,.1),uPx*.55);}`, THREE.AdditiveBlending, { gl: L.flatMap(l => [l[3], l[4], l[5], l[6]]) }); L.forEach((l, i) => p.geometry.attributes.position.setXYZ(i, l[0], l[2], -l[1])); allPts.push(p); return p }
  const LIGHTS = extData.lights.map(l => { const c = CROSS.find(c => Math.abs(l[1] - c[0]) < .1 && Math.abs(l[0] - c[1]) < .7); return c ? [2 * c[2] - l[0], ...l.slice(1)] : l })
  outside.add(glows(LIGHTS.filter(([x, y, z]) => !(y > 176.6 && z > 10 && z < 28.6 && Math.abs(x) < (y > 216 ? 17 : 12.6)))))

  // ---- weather that follows her: petals, snow, then candle dust
  const N = MOBILE ? 420 : 900, seeds = Array.from({ length: N * 4 }, Math.random)
  const wrap = (box, vel, sway) => `attribute vec4 sd;void main(){vec3 b=vec3(${box});vec3 p=sd.xyz*b+vec3(${vel})*uTime*(.6+.8*sd.w)+${sway}*vec3(sin(uTime*.9+sd.x*40.),.3*sin(uTime*1.3+sd.y*40.),cos(uTime*.7+sd.z*40.));p=mod(p-uFocus+b*.5,b)-b*.5+uFocus;vec4 m=modelViewMatrix*vec4(p,1.);float d=-m.z;gl_Position=projectionMatrix*m;vS=sd.w*6.283+uTime*(1.+sd.x*2.);`
  const petals = dots(N, 'vec2 q=gl_PointCoord-.5;float c=cos(vS),s=sin(vS);q=mat2(c,-s,s,c)*q;q.y*=1.3+.9*abs(sin(vS*.7));q.x+=.35*q.y*q.y;if(dot(q,q)>.17)discard;gl_FragColor=vec4(vC.rgb*(.75+.9*q.y+.25),vC.a);', wrap('26.,11.,30.', '.5,-.55,.2', '.6') + 'vC=vec4(mix(vec3(.92,.84,.80),vec3(.90,.55,.60),step(.6,sd.x)),step(sd.y,uAmt)*smoothstep(.5,1.6,d));gl_PointSize=uPx*.075/max(d,.1)*(.6+sd.w);}', THREE.NormalBlending, { sd: seeds })
  const snow = dots(N * 2, 'float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(vC.rgb,min(1.,a*1.8)*vC.a);', wrap('24.,12.,26.', '.35,-1.1,.15', '.5') + 'vC=vec4(.9,.95,1.05,step(sd.y,uAmt)*smoothstep(.4,2.,d));gl_PointSize=uPx*.09/max(d,.1)*(.5+sd.w);}', THREE.NormalBlending, { sd: Array.from({ length: N * 8 }, Math.random) })
  const dust = dots(N, 'gl_FragColor=vec4(vC.rgb*texture2D(map,gl_PointCoord).a*vC.a,1.);', wrap('18.,8.,22.', '.05,.07,.0', '.4') + 'vC=vec4(1.,.66,.3,uAmt*(.5+.5*sin(vS*1.4))*smoothstep(.5,2.,d));gl_PointSize=uPx*.055/max(d,.1)*(.4+sd.w);}', THREE.AdditiveBlending, { sd: seeds })
  allPts.push(petals, snow, dust); scene.add(petals, snow, dust)

  // ---- Sasindi
  const hemi = new THREE.HemisphereLight('#fff', '#432', 1.5), key = new THREE.DirectionalLight('#fff', 2.4), rim = new THREE.DirectionalLight('#fff', 2.2); scene.add(hemi, key, key.target, rim, rim.target)
  const P = {}; cast.scene.traverse(o => { P[o.name] = o }); const her = P.sasindi; scene.add(her)
  const girl = createGirl(P); scene.add(girl.group, girl.dust, girl.wand.points)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: .85, depthWrite: false })); scene.add(shadow)

  const swirl = createSwirl(dots, glint(), MOBILE ? 170 : 300); allPts.push(swirl.dust); scene.add(swirl.dust)

  // ---- props inside the castle
  const rose = P.rose, book = P.book; rose.removeFromParent(); book.removeFromParent()
  book.traverse(o => { const c = { leather: '#2c3a7a', page: '#fbf4e3', ink: '#b98a35' }[o.material?.name]; if (c) { o.material = o.material.clone(); o.material.color.set(c) } })   // the same blue and ivory as the book that opens on the page
  rose.position.set(2.7, 17.32, -236); rose.scale.setScalar(1.35)
  book.scale.setScalar(1.35)
  const dome = new THREE.Mesh(new THREE.LatheGeometry([[.5, 0], [.5, .72], [.46, .92], [.34, 1.08], [.17, 1.17], [.001, 1.2]].map(p => new THREE.Vector2(...p)), 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(mix(vec3(.35,.12,.16),vec3(.75,.82,1.),f)*(f*.75+.03),1.);}' }))
  dome.position.copy(rose.position)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff4a63', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.setScalar(3.6); halo.position.copy(rose.position).y += .75
  // the rose grows brighter with every award
  const petalled = []; rose.traverse(o => { if (o.material?.emissive) { o.material = o.material.clone(); petalled.push([o.material, o.material.emissiveIntensity, o.material.color.clone()]) } })
  // on the castle, seen from Home, a window is lit for each place she has been to: from the lowest row up to the keep, one after another when she is back
  const PLACES = [[-18, 38.9, 174.5, 47.5], [-9, 38.9, 174.5, 77], [9, 38.9, 174.5, 182], [18, 38.9, 174.5, 220], [-2.4, 57.9, 197, 260], [2.7, 69.9, 197, 303.4]], windows = dots(6, 'float r=length(gl_PointCoord-.5)*2.,a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(vC.rgb*(a*1.1+.25*smoothstep(1.,0.,r)),1.);', 'attribute float on;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=-m.z;vC=vec4(vec3(1.35,.62,.14)*on*(.92+.08*sin(uTime*1.7+position.x)),1.);gl_Position=projectionMatrix*m;gl_PointSize=on<.01?0.:uPx*15.*(.7+.3*on)/max(d,.1);}', THREE.AdditiveBlending, { on: [0, 0, 0, 0, 0, 0] })
  PLACES.forEach(([x, h, y], i) => windows.geometry.attributes.position.setXYZ(i, x, h, -y)); windows.renderOrder = 10; allPts.push(windows); outside.add(windows); let home = 0
  const kindle = (y, dt, still) => { windows.visible = y < 40; if (!windows.visible) { home = 0; return } home += dt; const a = windows.geometry.attributes.on; PLACES.forEach(([, , , at], i) => { a.array[i] = S.far >= at - .6 && (y < 14 || a.array[i] > 0) ? still ? 1 : Math.max(a.array[i], sst(home, .4 + i * .55, 2 + i * .55)) : a.array[i] }); a.needsUpdate = true }
    const fallen = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.055, 10).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ color: '#a30f22', emissive: '#7a0616', side: THREE.DoubleSide })); inside.add(m); return m })
  inside.add(rose, dome, halo)
  // the book she holds up when a card's book is opened
  const held = book.clone(), heldGlow = halo.clone(); heldGlow.material = halo.material.clone(); heldGlow.material.color.set('#ffb054'); heldGlow.material.opacity = .22; heldGlow.scale.setScalar(2.6); heldGlow.position.set(0, .1, 0); held.add(heldGlow); held.visible = false; her.add(held)
  { // the two stands at the entrance of the West Wing, like the baked ones: three candles on a turned stand (details.js)
    const paint = (g, f) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getY(i), n.getX(i) * .4 + n.getY(i) * .5 + n.getZ(i) * .5), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
    const m = new THREE.MeshBasicMaterial({ vertexColors: true })
    const wax = paint(new THREE.CylinderGeometry(.034, .036, .22, 8).translate(0, 1.76, 0), y => y > 1.8 ? [1.5, 1.15, .7] : [.8, .6, .36]), flame = paint(new THREE.SphereGeometry(.022, 8, 6).scale(1, 2.2, 1).translate(0, 1.93, 0), () => [5, 3.4, 1.5])
    for (const [x, y] of LAMPS) { const o = new THREE.Group(); o.position.set(x, 16, -y); for (const a of [0, 2, 4]) for (const g of [wax, flame]) { const c = new THREE.Mesh(g, m); c.position.set(Math.cos(a) * .12, 0, -Math.sin(a) * .12); o.add(c) } inside.add(o) } }
  const doors = [createDoor({ half: 2.2, spring: 4.4, z: -247.55, from: 246.95, to: 249.85 }), createDoor({ half: 3, spring: 5, z: -294.45, from: 293.95, to: 295.3, open: true })], glass = createGlass(), sides = createSides(), URNS = [[-5.5, 298.5], [5.5, 298.5], [-5.5, 303], [5.5, 303]]; inside.add(...doors, glass, sides, createTrough([0, -304]), createUrns(URNS))
  const flowers = createFlowers({ list: blooms, material: nature.material, sprig, uTime: U.uTime, glow: nature.glow, climb: nature.climb, lift: (x, y) => y < 300 && y > 296 ? 0 : y < 296 ? .4 : Math.hypot(x, y - 304) > 11.1 && y > 304.6 ? .4 : 0, mobile: MOBILE }), columns = createColumns(marble), lamps = createLamps({ outdoor: LIGHTS, terrace: TERRACE.map(p => Math.hypot(Math.abs(p[0]) - ASIDE[0], p[1] - ASIDE[1]) < .3 ? [Math.sign(p[0]) * ASIDE[2], ASIDE[3]] : p), material: nature.material, due: LAMP }); outside.add(flowers.outside, lamps.outside); inside.add(flowers.inside, columns, lamps.inside)
  const trail = createTrail([0, -300], dots, glowTex, glint()); allPts.push(trail.lamps)
  inside.add(createHills([0, -300], MOODS.at(-1)[2], MOBILE, trail), trail.root)
  const gate = createGate(nature.material, glowTex); outside.add(gate.root); inside.add(gate.beam); scene.add(gate.air)
  const details = createDetails(nature.material); outside.add(details.outside); inside.add(details.inside)
  // the two frames at the end of the West Wing held nothing. Now two old paintings hang in them, of where she set out and of where she is bound: the village at dusk, and the mountain with its lanterns (tools/scenes.mjs)
  // each fills its frame, which is one fine line of gold with a soft glow round it, as round the links at the end; it lies over the baked frame
  for (const s of [-1, 1]) { const near = `vec2(${(-s * 1.7).toFixed(1)},-1.6)`
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 8), new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: scenes } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform sampler2D map;void main(){
      vec2 h=vec2(2.10,3.30),e=h-abs(p),u=clamp(p/(h-.03)*.5+.5,0.,1.);float in1=min(e.x,e.y),lamp=exp(-.13*dot(p-${near},p-${near}));vec3 c=pow(texture2D(map,vec2(clamp(u.x,.004,.996)*.5+${s > 0 ? '.5' : '0.'},u.y)).rgb,vec3(1.3))*vec3(1.,.88,.74)*(.36+.44*lamp)*(.60+.40*smoothstep(0.,.5,in1));
      float px=fwidth(in1),line=smoothstep(.055+px,.055,in1);c=mix(c,vec3(1.,.70,.30)*(.62+.38*lamp),line);c+=vec3(.55,.32,.10)*.30*exp(-max(in1,0.)*9.);
      vec2 o=max(-e,0.);float d=length(o),out1=smoothstep(-px,px,in1);gl_FragColor=mix(vec4(.80,.47,.17,.27*exp(-d*4.2)*smoothstep(.68,.3,d)),vec4(c,1.),out1);}` })); m.position.set(s * 5.6, 20, -246.85); m.renderOrder = -1; inside.add(m) }
  // the doorways have no floor of their own, and the sky would show between two rooms: a sill for the library's, and doors.js for the ballroom's two
  for (const [a, b, wide, color, h] of [[215.8, 217.8, 4.6, '#6f4c33', 15.985], [215.98, 216.08, 4.6, '#a5762c', 15.996], [217.5, 217.6, 4.6, '#a5762c', 15.996]]) { const sill = new THREE.Mesh(new THREE.PlaneGeometry(wide, b - a).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color })); sill.position.set(0, h, -(a + b) / 2); inside.add(sill) }
  // both carpets: a vine of gold thread woven into the pile, faint, and gone where it would be too fine to see
  for (const [from, to, wide, amt] of [[177.3, 214.9, 1.32, .17], [219.2, 245.4, 1.14, .15]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide * 2, to - from).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 p;void main(){p=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;void main(){
      vec2 c=vec2(.66,1.0),q=p/c;float px=max(length(dFdx(p)),length(dFdy(p)));vec2 a=fract(q+.5)-.5,b=fract(q)-.5;vec2 g=dot(a*c,a*c)<dot(b*c,b*c)?a*c:b*c;
      float vine=.78*abs(abs(sin(3.14159*(q.x+q.y)))-abs(sin(3.14159*(q.x-q.y))))*.30,line=smoothstep(.030+px,.012,vine)*.55;
      float w=atan(g.y*.72,g.x),r=length(g*vec2(1.,.72)),petal=.062+.042*abs(cos(w*2.)),bloom=smoothstep(petal+px,petal-px-.01,r)*(.55+.45*smoothstep(.02,.05,r))+.0;
      float thread=.80+.20*sin(p.x*190.)*sin(p.y*190.)*smoothstep(.012,.003,px),edge=smoothstep(${wide.toFixed(2)},${(wide - .1).toFixed(2)},abs(p.x));
      float s=max(line*smoothstep(.10,.16,r),bloom)*thread*edge*mix(1.,.45,smoothstep(.01,.05,px));gl_FragColor=vec4(.40,.225,.075,s*${amt});}` })); m.position.set(0, 16.027, -(from + to) / 2); m.renderOrder = -2; inside.add(m) }
  // the floor of the terrace: smooth pale stone over the big square flags, laid in small curved courses round the place where she stands, their joints only just to be seen. Moonlight runs over it as a cool sheen, and round each lamp lies a pool of its warm light
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(27, 22.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTime: U.uTime }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;uniform float uTime;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec2 p=vec2(w.x,-w.z-304.);float rim=p.y>0.?length(p):abs(p.x);if(rim>13.42)discard;float r=length(p),ring=floor(r/.46),n0=floor(6.2832*(ring+.5)*.46/.72)+1.,u=(atan(p.y,p.x)/6.2832+.5+h(vec2(ring,3.)))*n0;vec2 id=vec2(mod(floor(u),n0),ring);float px=max(length(dFdx(w)),length(dFdy(w))),fine=1.-smoothstep(.03,.16,px),k=mix(.5,h(id),fine),gap=min(min(fract(r/.46),1.-fract(r/.46))*.46,min(fract(u),1.-fract(u))*6.2832*r/n0),joint=(1.-smoothstep(.006,.022+px,gap))*fine;
      vec3 n=normalize(vec3((k-.5)*.02+(ns(p*2.6)-.5)*.10,1.,(k-.5)*.02+(ns(p*2.6+9.)-.5)*.10)),v=normalize(w-cameraPosition),q=reflect(v,n);float s=max(dot(q,normalize(vec3(.34,.36,-.87))),0.);
      vec3 c=vec3(.40,.52,.95)*(.34*pow(s,38.)+.15*pow(s,7.)+.018)*(.9+.2*k)*(.75+.5*ns(p*1.3))+vec3(.078,.092,.190)*(.86+.16*ns(p*.8)+.10*ns(p*5.)+.10*(k-.5));
      for(int i=0;i<8;i++){float a=float(i)*.448799+(i==3?-.0935:i==4?.0935:0.);vec2 d=p-12.9*vec2(-cos(a),sin(a));float l=dot(d,d);c+=vec3(1.,.50,.18)*(.20*exp(-l*.085)+.055*exp(-l*.018))*(.94+.12*k);}
      vec2 pot=vec2(abs(p.x)-5.5,min(abs(p.y+5.5),abs(p.y+1.)));float shade=1.-.55*exp(-dot(pot,pot)*2.2);
      gl_FragColor=vec4(c*(1.-.10*joint)*shade*mix(.62,1.,smoothstep(13.42,12.6,rim)),1.);}` })); m.position.set(0, 16.035, -306.45); inside.add(m) }
  inside.visible = false

  let floor = null, arrived = false
  const forest = beyond.then(g => { tidy(g.scene, oldLamps(LIT.filter(l => l[1] > 76)).concat(CROSS.map(([y, x, mid]) => ({ z: [y - .5, y + .5], piece: p => Math.abs(p.mid[2] + y) < .02 && Math.abs(p.mid[0] - x) < .6 && Math.max(p.size[0], p.size[2]) < .6 && { turn: [mid, -y] } })).concat({ z: [163.4, 171.6], piece: ({ min, max, mid, size }) => BEDS.some(([x, y]) => Math.hypot(mid[0] - x, mid[2] + y) < 1.05) && mid[1] > 16.06 && max[1] < 18.3 && Math.max(...size) < 2 && 'drop' }))); outside.add(settle(g.scene, matB)); arrived = true })
  const ready = interior.then(([g, intData]) => {
    // the stiff curtains at the ballroom's two doors make way for those of doors.js, and the bushes along the balustrade, which stood on the bare floor, are lifted into its trough
    const curtain = (from, to) => ({ min, max, size }) => { const a = Math.min(Math.abs(min[0]), Math.abs(max[0])), b = Math.max(Math.abs(min[0]), Math.abs(max[0])); return min[0] * max[0] > 0 && a > from - .1 && b < to + .1 && (size[1] > 9 || (size[1] < .5 && min[1] > 18.9 && max[1] < 19.8 && size[0] > .4)) && 'drop' }
    // the two thin gold outlines on the wall either side of the way out: bars and the knobs at their corners
    const bare = ({ mid, size }) => { const x = Math.abs(mid[0]), flat = size[1] < .2 && Math.min(Math.abs(mid[1] - 17), Math.abs(mid[1] - 24)) < .1, tall = size[1] > 6.8 && size[1] < 7.3 && size[0] < .2; return x > 5.1 && x < 6.9 && size[0] < 1.8 && size[2] < .2 && (flat || tall) && 'drop' }
    const SPOTS = []
    // the lectern goes as well: it stood where the cards of the library hang
    tidy(g.scene, [...oldLamps(TERRACE.map(([x, y]) => [x, y, 18.62, 1, 1, 1, 1.5])), { z: [198.8, 200.2], piece: ({ min, max, mid, size }) => Math.hypot(mid[0] - 2.5, mid[2] + 199.5) < .2 && min[1] > 15.9 && max[1] < 17.4 && size[0] < 1.1 && size[2] < 1.1 && size[1] > .3 && 'drop' },
      { z: [249.3, 249.79], piece: curtain(1.1, 3.4) }, { z: [293.5, 293.97], piece: curtain(1.9, 4.2) }, { z: [293.8, 294.1], piece: bare },
      // and the rays of gold high over that door
      { z: [293.4, 294.1], piece: ({ mid, size }) => { const r = Math.hypot(mid[0], mid[1] - 28); return r > .8 && r < 2.6 && Math.max(...size) < 1.6 && 'drop' } },
      // the curtains along the sides hung half in the wall, stiff and dull: drape.js hangs new ones
      { z: [250, 293.9], piece: ({ mid, size }) => Math.abs(mid[0]) > 15.5 && Math.abs(mid[0]) < 16.4 && [-17.6, -10.6, -3.5, 3.5, 10.6, 17.6].some(o => [-2.1, 2.1].some(q => Math.abs(-mid[2] - 271.9 - o - q) < 1)) && size[2] < 2 && (size[1] > 7.5 || (Math.max(...size) < .9 && mid[1] > 18.8 && mid[1] < 20)) && 'drop' },
      // the books that lay on the library's floor, two of its chairs, its old tables and curtains (library.js)
      ...clear(SPOTS),
      // the columns of the ballroom and the urns of the terrace make way for finer ones (columns.js, doors.js)
      { z: [249.4, 294.6], piece: ({ min, max, mid, size }) => { const d = Math.abs(Math.abs(mid[0]) - 14.9), y = (-mid[2] - 250.4) / 43 * 7; return d < .12 && Math.abs(y - Math.round(y)) < .02 && Math.max(size[0], size[2]) < 2.1 && min[1] > 15.9 && max[1] < 25.4 && 'drop' } },
      { z: [297.5, 304], piece: ({ min, max, mid, size }) => URNS.some(([x, y]) => Math.hypot(mid[0] - x, mid[2] + y) < .85) && Math.max(...size) > .25 && size[0] < 2 && min[1] > 15.7 && mid[1] < 16.95 && mid[1] > 16.05 && max[1] < 17.4 && 'drop' },
      // two lamps of the terrace stood right behind her wings and her wand: they and their pillars move apart along the balustrade
      { z: [303, 318.5], piece: ({ min, max, mid, size }) => { const s = Math.sign(mid[0]); if (Math.hypot(mid[0] - s * ASIDE[0], mid[2] + ASIDE[1]) < .3 && Math.max(size[0], size[2]) < 1.3 && (size[0] > .7 || min[1] > 17.2)) return [s * (ASIDE[2] - ASIDE[0]), 0, ASIDE[1] - ASIDE[3]]; const d = Math.hypot(mid[0], mid[2] + 304); return min[1] > 15.7 && max[1] > 16.03 && mid[1] < 17.6 && Math.max(...size) < .6 && d > 11.1 && d < 13.38 && mid[2] < -304.6 ? .4 : 0 } },
      // and the bushes of the ballroom into their pots (details.js)
      ...[253, 266, 278, 291].map(y => ({ z: [y + .8, y + 3.1], piece: ({ min, mid, size }) => min[1] > 15.65 && mid[1] < 17.4 && Math.max(...size) < 1.2 && -mid[2] > y + .85 && Math.abs(Math.abs(mid[0]) - 11.8) < 1.5 ? .4 : 0 }))])
    heal(g.scene, SPOTS)
    inside.add(createLibrary(), settle(g.scene, matI), glows([...intData.lights.map(l => Math.hypot(Math.abs(l[0]) - ASIDE[0], l[1] - ASIDE[1]) < .3 ? [Math.sign(l[0]) * ASIDE[2], ASIDE[3], ...l.slice(2)] : l), ...LAMPS.flatMap(([x, y]) => [...[0, 2, 4].map(a => [x + Math.cos(a) * .12, y + Math.sin(a) * .12, 17.937, 1, .58, .22, .55]), [x, y, 18.2, 1, .58, .22, 1.4]])]))
    // polished ballroom floor: the room again, mirrored, under a translucent floor
    const pick = n => g.scene.getObjectByName(n)
    pick('ballfloor').removeFromParent(); floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 45, 12, 18).rotateX(-Math.PI / 2), marbled()); floor.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(floor.geometry.attributes.position.count * 3).fill(.5), 3)); floor.position.set(0, 16, -272.3); floor.renderOrder = 2; inside.add(floor)
    const flip = new THREE.Group(); flip.scale.y = -1; flip.position.y = 32 - .03; const twin = pick('ballroom').clone(); g.scene.updateMatrixWorld(true); twin.matrix.copy(pick('ballroom').matrixWorld); twin.matrixAutoUpdate = false; twin.traverse(o => { if (o.isMesh) o.material = worn(o, matM) }); flip.add(twin, ...[...doors, glass, sides, columns, flowers.hall, ...details.mirrored].map(d => d.clone())); inside.add(flip); floor.userData.flip = flip; floor.userData.ways = [glass, flip]
    size()
  })

  // ---- post
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', samples: 4, resolveDepthBuffer: false })
  const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, cam))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .7, .88); composer.addPass(bloom); composer.addPass(new OutputPass())
  function size() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = w < h ? 62 : 48; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); const px = h * renderer.getPixelRatio() / Math.tan(cam.fov * Math.PI / 360) * .5; for (const p of allPts) p.material.uniforms.uPx.value = px }
  addEventListener('resize', size); size()

  // ---- frame
  const S = { y: 0, target: 0, speed: 0, phase: 0, heading: null, turn: 0, read: 0, reading: 0, glance: 0, look: { x: 0, y: 0 }, ball: 0 }
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), camP = new THREE.Vector3(), camL = new THREE.Vector3(); let first = true
  const mood = y => { let i = MOODS.findIndex(m => m[0] > y); if (i < 0) i = MOODS.length - 1; const a = MOODS[Math.max(0, i - 1)], b = MOODS[i], t = a === b ? 0 : sst(y, a[0], b[0]); const mix = k => v => v.copy(a[k]).lerp(b[k], t); mix(1)(U.uTop.value); mix(2)(U.uHor.value); U.uFog.value = lerp(a[3], b[3], t); key.color.copy(a[5]).lerp(b[5], t); hemi.color.copy(a[6]).lerp(b[6], t).lerp(C('#fff'), .35); renderer.toneMappingExposure = lerp(a[7], b[7], t) }

  // the open hand: her forearm held out to the side and towards us with the palm up. In the model the palm faces her hip, so the whole forearm is aimed.
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), PALM = new THREE.Vector3(.1, -.24, -.085), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3()
  const frameOf = (along, palm, out) => { v3.copy(along).normalize(); v4.copy(palm).addScaledVector(v3, -palm.dot(v3)).normalize(); return out.setFromRotationMatrix(m1.makeBasis(v3, v4, v5.crossVectors(v3, v4))) }
  const REST = frameOf(PALM, new THREE.Vector3(-1, 0, 0), new THREE.Quaternion()).invert(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, -.35)
  // a waving hand: forearm up, swaying, the palm turned to whoever she faces. s is 1 for her right hand, -1 for her left.
  const RESTL = frameOf(new THREE.Vector3(-PALM.x, PALM.y, PALM.z), new THREE.Vector3(1, 0, 0), new THREE.Quaternion()).invert(), ahead = new THREE.Vector3(0, .08, -1)
  const hail = (s, sway) => frameOf(aim.set(s * (.16 + .3 * sway), 1, -.12), ahead, q2).multiply(s > 0 ? REST : RESTL)
  // her right hand with the wand: the forearm points one way (along), the wand another (rod); the palm follows from the two
  const rod = new THREE.Vector3(), palm = new THREE.Vector3(), wield = () => { tip = clamp(Math.asin(clamp(rod.dot(aim) / rod.length() / aim.length(), -1, 1)), -.45, .75); return frameOf(aim, palm.crossVectors(rod, aim), q2).multiply(REST) }; let tip = 0      // tip: how far the wrist lets the wand lean along the forearm
  const carry = sw => { aim.set(.8, -.12 + .03 * sw, -.5); rod.set(.38, 1, 0); return wield() }
  // the one sway of her wand, over time in seconds: held out; lifted in towards her shoulder with the wand tipped back; over the top; then slowly down and out as if through water, a little too far; and up again to rest, lower than it began.
  // along = where the forearm points, rod = where the wand points, lift = the upper arm out from her side, twist = her body turning with it
  const SWEEP = [[0, .84, .1, -.5, .26, 1, -.08, .60, 0], [1.6, .48, .82, -.50, -.24, 1, .16, .84, .08], [2.8, .68, .70, -.46, .10, 1, -.04, .88, .04], [4.7, .90, .30, -.42, .52, .88, -.20, .80, -.03], [6.6, .93, -.08, -.42, .82, .56, -.28, .69, -.08], [8.6, .86, -.42, -.44, .92, .22, -.30, .57, -.09], [10.6, .82, -.40, -.47, .74, .55, -.24, .55, -.04], [13, .84, -.20, -.5, .50, .88, -.16, .58, -.01]]
  const swept = (t, c) => { const K = SWEEP, n = K.length - 1; if (!(t > 0)) return K[0][c]; if (t >= K[n][0]) return K[n][c]; let i = 0; while (t > K[i + 1][0]) i++
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, m = k => k <= 0 || k >= n ? 0 : (K[k + 1][c] - K[k - 1][c]) / (K[k + 1][0] - K[k - 1][0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m(i) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * m(i + 1) }
  // between times she never holds it quite still: the hand floats, and the wrist follows a moment later
  const offer = (time, t) => { const f = Math.sin(time * 1.3), g = Math.sin(time * .83 + 1), l = t - .22; aim.set(swept(t, 1), swept(t, 2) + .035 * f, swept(t, 3) + .03 * g); rod.set(swept(l, 4) + .07 * Math.sin(time * 1.3 - .7), swept(l, 5), swept(l, 6) + .06 * Math.sin(time * .83 + .4)); return wield() }

  const LAND = 7.8      // seconds after the fairy of the opening sets off down here (opening.js)
  // While she glides down in the opening she is not part of the village yet but flies in front of the night. So she is drawn by herself first, `S.solo` (opening.js) copies her off the canvas, and then the village is drawn without her. Once she is down it stops asking, and she stands in the village in the very same picture.
  const alone = (() => {
    let rt = null; const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
      fragmentShader: 'uniform sampler2D map;varying vec2 vUv;void main(){vec4 c=texture2D(map,vUv);gl_FragColor=vec4(c.rgb/max(c.a,.001),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a);}' })
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m), stage = new THREE.Scene(); sheet.frustumCulled = false; stage.add(sheet); m.blending = THREE.NoBlending
    const all = [her, girl.group]      // her body, her dress and wings
    return {
      draw() {
        const s = renderer.getDrawingBufferSize(new THREE.Vector2()); if (!rt || rt.width !== s.x || rt.height !== s.y) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }) }
        const away = scene.children.filter(o => !all.includes(o) && !o.isLight && o.visible), clear = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha()
        away.forEach(o => { o.visible = false }); all.forEach(o => { o.visible = true }); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); m.uniforms.map.value = rt.texture; renderer.clear(); renderer.render(stage, cam); renderer.setClearColor(clear, a); away.forEach(o => { o.visible = true })
      },
      show(on) { all.forEach(o => { o.visible = on }) }, end() { rt?.dispose(); rt = null },
    }
  })()
  function frame(dt, time, still) {
    if (S.arrive < LAND) S.arrive += dt      // before anything is placed: her turn and her height must be of the same moment
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2), was = S.y
    S.y += (S.target - S.y) * k; const y = S.y
    S.far = Math.max(S.far || 0, y); U.uFront.value = S.far
    S.speed = lerp(S.speed, dt > 0 ? (y - was) / dt : 0, still ? 1 : .2); if (still) S.speed = 0
    U.uTime.value = CALM ? 0 : time; mood(y); if (arrived) shown.value = still || CALM ? 1 : Math.min(1, shown.value + dt / 1.6)
    U.uNight.value = sst(y, 60, 130) * .55 + sst(y, 178, 240) * .45

    // body
    const p = at(y, her.position), q = at(y + .6, v1), moving = clamp(Math.abs(S.speed) / 2.2, 0, 1)
    const dir = S.speed < -.5 ? Math.PI : 0, faceUs = still ? 0 : S.turn
    let h = Math.atan2(-(q.x - p.x), -(q.z - p.z)) + dir + (1 - moving) * faceUs
    S.heading ??= h      // from the first picture on she faces the right way
    let dh = ((h - S.heading + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; S.heading += dh * (still ? 1 : 1 - Math.exp(-dt * 6)); her.rotation.y = S.heading - 2 * Math.PI * (1 - sst(S.arrive ?? 8, -1, 7))      // once round, slowly: begun by the fairy of the opening a second before she turns to dust, ended here as she lands
    S.phase += Math.min(Math.abs(S.speed), 7) * dt * 2.35; const a = Math.sin(S.phase), amp = moving * (.42 + .12 * clamp(Math.abs(S.speed) / 7, 0, 1)), br = Math.sin(time * 1.7)
    // she flies: upright and drifting at rest, leaning into it at speed with her legs trailing
    const fly = S.fly = lerp(S.fly || 0, moving, still ? 1 : 1 - Math.exp(-dt * 4)), sw = Math.sin(time * 1.3), hover = .27 + .045 * Math.sin(time * 1.9)
    her.rotation.order = 'YXZ'; her.rotation.x = -.34 * fly; her.rotation.z = .03 * sw * (1 - fly)
    P.legL.rotation.x = .04 + .05 * sw - .12 * fly; P.legR.rotation.x = .16 - .05 * sw - .22 * fly; P.shinL.rotation.x = -.16 - .06 * sw - .16 * fly; P.shinR.rotation.x = -.62 + .10 * sw - .10 * fly
    const wave = S.wave || 0, bye = Math.max(wave, S.bye || 0), show = S.show || 0, sweep = S.sweep || 0   // her left hand waves, first hello and again once the links are up; show: the right one holds the wand out
    const wand = girl.wand, has = y > 267, held1 = (still ? +has : sst(wand.size, 0, .35)) * (1 - S.reading)
    P.armL.rotation.set(-.10 - .45 * fly + bye * .2, 0, (-.24 - .06 * sw - .14 * S.ball) * (1 - bye) - bye * 1.75);
    P.armR.rotation.set(-.10 - .45 * fly + Math.max(show, .5 * held1) * .3, 0, lerp(.24 - .06 * sw + .14 * S.ball, swept(sweep, 7) + .015 * sw, Math.max(show, .7 * held1)))
    P.foreL.rotation.set(.22 * (1 - bye), 0, (-.22 - .05 * sw) * (1 - bye)); P.foreR.rotation.set(.22, 0, .22 - .05 * sw)
    if (held1 > .002) P.foreR.quaternion.slerp(q1.copy(P.armR.quaternion).invert().multiply(carry(sw)), held1); let lean = tip * held1
    if (bye > .002) P.foreL.quaternion.slerp(q1.copy(P.armL.quaternion).invert().multiply(hail(-1, Math.sin(time * 3.3))), bye)
    if (show > .002) { P.foreR.quaternion.slerp(q1.copy(P.armR.quaternion).invert().multiply(offer(time, sweep)), show); lean = lerp(lean, tip, show) }
    // hand the twist about its own length on, a third to each joint down the forearm
    for (const s of 'LR') { const f = P['fore' + s].quaternion, d = P['down' + s], a = 2 * Math.atan2(f.x * d.x + f.y * d.y + f.z * d.z, f.w), turn = Math.atan2(Math.sin(a), Math.cos(a)); f.multiply(q1.setFromAxisAngle(d, -turn)); P['turns' + s].forEach((t, i) => t.quaternion.setFromAxisAngle(d, turn * (i + 1) / 3)) }
    // reading: elbows in, forearms up, the book open between her hands
    const rd = S.reading += (S.read - S.reading) * (still ? 1 : 1 - Math.exp(-dt * 4.5)); S.glance *= Math.exp(-dt * 1.6)
    if (rd > .002) for (const [arm, fore, m] of [[P.armL, P.foreL, 1], [P.armR, P.foreR, -1]]) { arm.rotation.x = lerp(arm.rotation.x, .5, rd); arm.rotation.z = lerp(arm.rotation.z, -.12 * m, rd); fore.rotation.x = lerp(fore.rotation.x, .8, rd); fore.rotation.z = lerp(fore.rotation.z, .5 * m, rd) }
    held.visible = rd > .02; held.scale.setScalar(.62 * rd); held.position.set(0, 1.02 + .06 * rd, -.42); held.rotation.set(.5, Math.PI, 0)
    P.torso.rotation.set(.05 * sw, swept(sweep, 8) * show, 0)
    her.position.y += still ? .27 : hover
    // out of the opening she floats the last little way straight down and comes to rest: already moving when the night thins enough to see her, slower and slower, no lean
    const aloft = S.arrive < LAND ? (1 - S.arrive / LAND) ** 3 : 0; her.position.y += .85 * aloft
    girl.head.rotation.set(-.34 * S.glance - .06 * rd + .02 * br + .22 * fly - .03 * sst(y, 301, 304) + S.look.y * .18 * (1 - moving), -S.look.x * .45 * (1 - moving) * (1 - show * .85) - (S.gaze || 0) * .10 + (show - (S.gaze || 0)) * .1,   // a glance at her hand, then straight at us
      .02 * br)
    // the dress becomes a gown as the ballroom doors open
    const due = sst(y, 250, 256), ball = still || first ? due : S.ball + clamp(due - S.ball, -dt * .75, dt * .75); S.ball = ball; first = false;   // the twirl keeps its own time, however fast she arrives
    if (ball > 0 && ball < 1) her.rotation.y += ball * Math.PI * 2
    // and on her way out to the terrace the petals give way to a smooth gown
    const smooth = sst(y, 289, 299); S.bell = still || S.bell === undefined ? smooth : S.bell + clamp(smooth - S.bell, -dt * .5, dt * .5)
    girl.update(dt, time, { ball, bell: S.bell, along: y, ground: at(y, v2).y + .06, speed: Math.abs(S.speed), still: still || CALM, breeze: y < 150 ? 1 : y > 296 ? .8 : .12, happy: wave > .8 && Math.sin(time * .9) > .35, smile: S.smile || 0 })
    girl.grip(held1)
    shadow.position.copy(p).y = at(y, v2).y + .11; shadow.scale.setScalar(.8 + ball * .5 + .4 * aloft); shadow.material.opacity = .85 * (1 - .7 * aloft)
    const fin = sst(y, 299, 304); key.position.copy(p).add(v2.set(y > 176 ? 2 - fin * .9 : -4, y > 176 ? 4 - fin * 1.6 : 6, 4)); hemi.intensity = 1.5 + fin * 1.3; key.target.position.copy(p); rim.position.copy(p).add(v2.set(2, 4, -5)); rim.target.position.copy(p); rim.color.copy(U.uHor.value).lerp(key.color, .5); rim.intensity = 1.9; key.intensity = 2.4 + .5 * fin; key.color.lerp(WARM, fin)

    // camera trails her along the same path, so it always fits through the doors
    // (a tall screen stands further back, but steps in with her at the library, or it would be left between the doors)
    const nar = cam.aspect < 1, back = (nar ? 7.4 - 2.4 * sst(y, 175, 182) * (1 - sst(y, 183.5, 189)) : 5.2) + sst(y, 252, 260) * .9 - sst(y, 299, 304) * (nar ? 2.6 : 3.1), end = sst(y, 299, 304), hero = 1 - sst(y, 0, 14)
    at(y - back, camP); const gy = at(y, v2).y + .06; camP.y = lerp(camP.y, gy, .6) + 2.05 - end * .45; at(y + 9, camL); camL.y = gy + .75 + hero * 1.15 + sst(y, 252, 262) * .7 - end * .12
    camP.x += S.look.x * .35; camP.y += -S.look.y * .18; camL.x += S.look.x * .9
    if (nar) camL.y -= 4.9 + hero * 1.2 - 2.95 * end      // at the end it looks up, so the mountain and its star stand clear of the heading
    // and comes round close while she holds a book, leaving room for it below her chin
    if (rd > .002) { const d = nar ? 3.5 : 2.7, top = her.position.y + 1.5, f = v1.set(camP.x - p.x, 0, camP.z - p.z).normalize(); v2.copy(p).addScaledVector(f, d).setY(top - .55); camP.lerp(v2, rd); camL.lerp(v2.set(p.x, top - (nar ? 1.05 : .78), p.z), rd) }
    // at Home the view is a touch wider, so the whole castle stands under open sky
    const fov = nar ? 62 : 48 + 3 * hero; if (Math.abs(cam.fov - fov) > .001) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.position.copy(camP); cam.lookAt(camL); sky.position.copy(cam.position)

    // where the links are, out in front of her at the depth of the star, for the dust that goes with them
    if (S.guests && y > 300) { cam.updateMatrixWorld(); wand.tip(v1).project(cam); const z = v1.z; S.guests.forEach(c => (c.p ||= new THREE.Vector3()).set(c.at[0] / innerWidth * 2 - 1, 1 - c.at[1] / innerHeight * 2, z).unproject(cam)) }
    wand.update(dt, { on: has, lean, hide: rd, cast: S.spray || 0, guests: y > 300 ? S.guests : null, still: still || CALM, face: cam.position })
    outside.visible = camP.z > -177.5; inside.visible = y > 148; open.value = +inside.visible; if (floor) { floor.userData.flip.visible = y > 238 && y < 300; if (y > 236) glass.userData.open(y, floor.userData.ways) }
    const w = [1 - sst(y, 58, 84), sst(y, 70, 92) * (1 - .55 * sst(y, 172, 181)) * (1 - Math.max(gate.shut(), sst(y, 188, 196))), sst(y, 168, 183)]      // it snows into the library until the doors have closed
    ;[petals, snow, dust].forEach((s, i) => { s.visible = w[i] > .01; s.material.uniforms.uAmt.value = w[i] * (i ? 1 : .55); s.material.uniforms.uFocus.value.copy(cam.position).add(v2.set(0, 0, -10)) })
    renderer.toneMappingExposure *= 1 + .16 * gate.update(y, U.uTime.value, dt, still || CALM)      // stepping in, the eye is dazzled a little
    swirl.update(dt, y, p, still || CALM)
    trail.update(dt, y, still || CALM, U.uTime.value, S.lamps, S.flare)
    // props
    const pulse = 1 + .08 * Math.sin(time * 1.6); const prize = S.prize = lerp(S.prize ?? 0, clamp((S.far - 218.6) / 7.2, 0, 1), 1 - Math.exp(-dt * 1.6)); halo.scale.setScalar(lerp(2.7, 5.2, prize) * pulse); halo.material.opacity = .50 + .50 * prize; for (const [m, e, c] of petalled) { m.emissiveIntensity = e * (.75 + 1.1 * prize); m.color.copy(c).multiplyScalar(.85 + .45 * prize) } kindle(y, dt, still || CALM); rose.rotation.y = time * .12; rose.position.y = 17.34 + .03 * Math.sin(time)
    fallen.forEach((m, i) => { const t = (time * .07 + i / 5) % 1, an = i * 2.4 + t * 4; m.position.set(2.7 + Math.cos(an) * (.1 + .2 * t), 18.05 - Math.min(1, t * 1.6) * .7, -236 + Math.sin(an) * (.1 + .2 * t)); m.rotation.set(t < .62 ? t * 9 : -1.5, t < .62 ? t * 7 : i, 0) })
if (S.solo) { cam.updateMatrixWorld(); alone.draw(); const on = S.solo(renderer.domElement, figure()); alone.show(on !== true); if (!on) { S.solo = null; alone.end() } } if (S.arrive < 4) shadow.material.opacity *= sst(S.arrive, 1.6, 2.8)
    composer.render(dt)
  }
  // called when frames run long: give up supersampling, never native sharpness
  const ease = () => { const r = renderer.getPixelRatio(), least = Math.min(1, devicePixelRatio); if (r > least) { renderer.setPixelRatio(Math.max(least, r * .87)); size() } }
  // where the held book is on screen, in pixels
  const bookAt = () => { held.getWorldPosition(v1).project(cam); return [(v1.x + 1) / 2 * innerWidth, (1 - v1.y) / 2 * innerHeight] }
  // the star of her wand, or before she has one just above her palm
  const handAt = () => { if (girl.wand.group.visible) girl.wand.tip(v1); else { P.turnsR[2].localToWorld(v1.copy(PALM)); v1.y += .1 } v1.project(cam); return [(v1.x + 1) / 2 * innerWidth, (1 - v1.y) / 2 * innerHeight] }
  // her figure on the screen: x and y of its middle, and the height of the picture of the opening that is just as large (that one has some air round her)
  const figure = () => { v1.copy(her.position).project(cam); const x = (v1.x + 1) / 2 * innerWidth, y = (1 - v1.y) / 2 * innerHeight; v1.copy(her.position).y += 1.75; v1.project(cam); const top = (1 - v1.y) / 2 * innerHeight; return [x, (y + top) / 2, (y - top) * 1.235] }
  // the top of the lantern mountain on the screen, in pixels, or nothing where it is out of view
  const summit = () => { v1.copy(trail.top).project(cam); return v1.z < 1 && Math.abs(v1.x) < .97 && Math.abs(v1.y) < .95 ? [(v1.x + 1) / 2 * innerWidth, (1 - v1.y) / 2 * innerHeight] : null }
  // draw it all once behind the opening, so the page is already there when the night clears: the first drawing takes long and would stop the dust in mid air. What arrives later is made ready the same way while the opening still waits.
  let begun = false
  const warm = async (y = 0) => {
    S.y = S.target = y; const draw = async () => { await renderer.compileAsync(scene, cam).catch(() => {}); if (!begun) { alone.draw(); for (const t of [0, .016]) frame(t, performance.now() / 1000, false) } }
    forest.then(draw).catch(() => {}); ready.then(() => renderer.compileAsync(scene, cam)).catch(() => {}); await draw()
  }
  return { warm, begin: () => { begun = true }, S, bookAt, handAt, figure, summit, at, girl, ease, cam, frame, forest, ready, renderer, composer }
}
