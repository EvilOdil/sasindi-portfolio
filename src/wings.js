// Her wings grow up along the way: small, round and nearly clear at Home, long and laced on the terrace. It is one pair throughout; only its size, outline, veins and edge change, a little at each main place.
import * as THREE from 'three'

// ---- the drawing, in layers the shader can bring in one by one. First picture: main veins, cross veins, lace; second: outline, membrane.
const OUTLINE = 'M4 62C30 20 110 2 252 6c-6 18-18 30-34 38 2 12-10 24-26 28-2 12-18 20-36 20-10 10-36 14-60 10C56 104 16 88 4 62z'
const VEINS = [[60, 30, 150, 14, 246, 9], [70, 44, 150, 34, 218, 43], [70, 58, 140, 58, 192, 71], [60, 70, 110, 80, 155, 91], [40, 76, 70, 90, 98, 101]]
const CROSS = 'M70 35q8 8 10 18M100 27q9 8 12 18M130 22q10 9 13 20M165 17q10 10 13 22M198 13q8 11 10 24M80 47q8 6 10 13M112 41q9 8 12 18M146 38q10 11 13 24M178 39q7 13 9 29M75 59q9 7 12 15M108 59q10 8 13 18M140 61q8 11 10 24M60 68q8 6 10 13M90 75q8 8 10 18'
const on = ([a, b, c, d, e, f], t) => { const u = 1 - t, p = 3 * u * u * t, q = 3 * u * t * t, r = t ** 3; return [4 * u ** 3 + a * p + c * q + e * r, 62 * u ** 3 + b * p + d * q + f * r] }
function drawn(paint) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 448; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 448); g.scale(4, 4); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'
  paint(g, (d, color, w, a = 1) => { g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); g.globalAlpha = 1 }); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
const veins = () => drawn((g, line) => {
  VEINS.forEach(([a, b, c, d, e, f]) => line(`M4 62C${a} ${b} ${c} ${d} ${e} ${f}`, '#f00', 1.1, .95)); line(CROSS, '#0f0', .7, .85)
  // lace: a fine vein midway between each two, tied to both by slanting threads
  for (let i = 0; i < VEINS.length - 1; i++) { const at = (k, t) => { const p = on(VEINS[i], t), q = on(VEINS[i + 1], t); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k].map(n => n.toFixed(1)).join(' ') }
    let mid = '', ties = ''; for (let j = 0; j <= 20; j++) { const t = .3 + .68 * j / 20; mid += (j ? 'L' : 'M') + at(.5, t); if (j % 2 && j < 20) ties += `M${at(.02, t - .02)}L${at(.5, t + .012)}M${at(.5, t + .03)}L${at(.98, t + .005)}` } line(mid, '#00f', .6, .9); line(ties, '#00f', .5, .75) }
})
const shape = () => drawn((g, line) => { g.fillStyle = '#0f0'; g.fill(new Path2D(OUTLINE)); line(OUTLINE, '#0f0', 1.7); g.filter = 'blur(6px)'; line(OUTLINE, '#f00', 3, .4); g.filter = 'none'; line(OUTLINE, '#f00', 1.7) })

// ---- the stages. Each change takes place on the way there, between `from` and `to` metres along the path, so she arrives with it done. `light`: a line of light runs once out to the tips.
// long, low = length of the upper and lower pair against the grown size; round = short blunt tips; fine = tapered tips; clear = how solid they look; then the layers, the gold of the edge, and the sheen
const KEYS = ['long', 'low', 'round', 'fine', 'clear', 'main', 'cross', 'lace', 'gold', 'sheen']
const STAGES = [
  { from: -2, to: -1, is: [.60, .50, 1, 0, 1.15, .60, 0, 0, 0, 0] },                        // Home
  { from: 34, to: 45, is: [.67, .57, .80, 0, 1.12, .75, .15, 0, 0, 0] },                    // school
  { from: 51, to: 62, is: [.77, .71, .52, 0, 1.08, .85, .32, 0, 0, .05], light: true },     // university
  { from: 66, to: 76, is: [.79, .74, .48, 0, 1.06, .85, .38, 0, 0, .05] },                  // contests
  { from: 118.5, to: 123, is: [.82, .78, .42, 0, 1.04, .88, .45, 0, 0, .05] },                // events hosted
  { from: 150.5, to: 155.5, is: [.92, .92, .16, 0, 1.02, 1, .85, 0, 0, .12], light: true }, // the last event chaired: fuller, all her veins, the lower pair spread
  { from: 163, to: 171, is: [1.02, 1.03, 0, .22, 1, 1, 1, 0, 0, .2], light: true },        // the last position held: grown, with pointed tips
  { from: 174, to: 181, is: [1.02, 1.03, 0, .22, 1, 1, 1, .3, 0, .3] },                    // projects: the first lace
  { from: 197, to: 206, is: [1.05, 1.07, 0, .32, 1, 1, 1, 1, 0, .75], light: true },       // the last projects: full lace and a pearl sheen
  { from: 208, to: 217.5, is: [1.05, 1.07, 0, .34, 1, 1, 1, 1, 1, .75], light: true },      // awards: the gold edge
  { from: 249, to: 257, is: [1.06, 1.08, 0, .48, 1, 1, 1, 1, 1, .75] },                  // experience, together with the gown
  { from: 261, to: 269, is: [1.10, 1.17, 0, .88, 1, 1, 1, 1, 1, .85], light: true },       // the end of experience: long tips on both pairs
  { from: 286, to: 300, is: [1.12, 1.19, 0, 1, 1, 1, 1, 1, 1, 1], light: true },           // the terrace
]
const smooth = t => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
function due(y, out) {
  let k = 0; while (k < STAGES.length - 1 && y > STAGES[k + 1].from) k++
  const a = STAGES[Math.max(0, k - 1)].is, s = STAGES[k], t = smooth(clamp((y - s.from) / (s.to - s.from))); for (let i = 0; i < KEYS.length; i++) out[i] = a[i] + (s.is[i] - a[i]) * t
  return t === 1 ? k : k - 1
}

/** the four wings, and what moves them. beat = (phase, reach) of the flapping */
export function createWings(clock) {
  const beat = { value: new THREE.Vector2(0, .3) }, form = { value: new THREE.Vector4() }, layers = { value: new THREE.Vector4() }, look = { value: new THREE.Vector4(0, 0, -1) }, map = { value: veins() }, cut = { value: shape() }, now = new Float32Array(KEYS.length), to = new Float32Array(KEYS.length)      // form: long, low, round, fine; layers: main, cross, lace, gold; look: clear, sheen, where the light is
  const wing = (s, lower) => {
    const g = new THREE.PlaneGeometry(1, 1, 18, 10).translate(.5, 0, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { map, cut, uT: clock, uFlap: beat, uForm: form, uLay: layers, uLook: look, uL: { value: lower ? .50 : .74 }, uS: { value: s }, uLow: { value: +!!lower } },
      vertexShader: `uniform float uT,uL,uS,uLow;uniform vec2 uFlap;uniform vec4 uForm;varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;float r=position.x,q=position.y,r3=r*r*r,L=uL*mix(uForm.x,uForm.y,uLow);
        float a=uFlap.y*(sin(uFlap.x-r*1.15-uLow*.7))+.30+.10*r,bend=a+uFlap.y*.45*r*sin(uFlap.x-1.5-r*2.);
        float up=smoothstep(-.1,.5,q),out1=r-uForm.z*.20*r3*up+uForm.w*.13*r3*up;      // round: the tip drawn in and down; fine: drawn out, with a slight upward curve
        float tall=q*(1.+.16*uForm.z*sin(3.1416*min(1.,r*1.05)))*(1.-.10*uForm.w*r)-uForm.z*.20*r3*up+uForm.w*.13*r3*r*up;
        vec3 p=vec3(out1*L*cos(bend)*uS,tall*L*.52,out1*L*sin(bend));vec4 m=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*vec3(-sin(bend)*uS,0.,cos(bend)));vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D map,cut;uniform float uT;uniform vec4 uLay,uLook;varying vec2 vUv;varying vec3 vN,vV;void main(){vec2 c0=texture2D(cut,vUv).rg;if(c0.g<.02)discard;vec3 v=texture2D(map,vUv).rgb;
        float edge=c0.r*mix(.62,1.,uLay.x),ln=clamp(max(edge,max(v.r*uLay.x,max(v.g*uLay.y*.85,v.b*uLay.z*.8))),0.,1.);
        float f=1.-abs(dot(normalize(vN),normalize(vV))),h=f*1.5+vUv.x*1.1+vUv.y*.7+.06*sin(uT);vec3 ir=.79+.05*uLook.y+(.18+.12*uLook.y)*cos(6.283*(h*.8+vec3(.0,.38,.68)));
        vec2 g0=vUv*vec2(70.,40.),c=floor(g0);float k=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5),gl=step(.95,k)*smoothstep(.4,.05,length(fract(g0)-.5))*pow(.5+.5*sin(uT*3.+k*700.),4.)*(.25+.45*uLook.y+uLook.y*c0.r);
        float d=length(vUv-vec2(.0,.45))-uLook.z,lit=exp(-d*d*260.)*step(-.5,uLook.z)*(.22+.78*ln);
        vec3 col=mix(ir*vec3(1.,.93,.82),mix(vec3(1.25,1.12,.78),vec3(.74,.37,.045),uLay.w*c0.r),ln)+gl*vec3(1.,.9,.6)+lit*vec3(.5,.42,.22);
        gl_FragColor=vec4(col,c0.g*(mix(.62,1.,ln)*(.24+.68*ln+.18*f)*uLook.x+.6*gl+.5*lit));}` })
    const w = new THREE.Mesh(g, m); w.frustumCulled = false; w.renderOrder = 3; w.position.set(s * .022, lower ? .115 : .165, .098); w.userData.turn = lower ? -1 : 1; w.userData.s = s; return w
  }
  const meshes = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, l]) => wing(s, l)); let stage = -1, light = 9
  /** y = metres along the path. They follow it at their own calm pace, so even a quick flight shows them growing. */
  function grow(y, dt, speed, still) {
    const k = due(y, to), first = stage < 0, e = first || still ? 1 : 1 - Math.exp(-dt * 2.6); for (let i = 0; i < now.length; i++) now[i] += (to[i] - now[i]) * e
    if (first || still || k < stage) stage = k; else if (k > stage && speed < 2.5) { if (STAGES[k].light) light = -.35; stage = k }      // once she slows down there, not at places she only flies past
    light += dt * .95; look.value.set(now[4], now[9], light < 0 || light > 1.15 ? -1 : light, 0)
    form.value.fromArray(now, 0); layers.value.fromArray(now, 5)
    for (const w of meshes) { const young = now[2]; w.rotation.z = w.userData.s * (w.userData.turn > 0 ? .62 - .04 * now[3] : -.62 + .18 * young) }
  }
  return { meshes, beat, grow, stages: STAGES }
}
