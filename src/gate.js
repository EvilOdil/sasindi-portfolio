// The way from the snow into the library: two tall doors of oak in the arch of the castle. They swing inward as she comes near, candlelight falls out over the snow, and on the threshold it wraps her for a moment, so the cold blue turns to gold bit by bit. Once she is in they close behind her, slowly: the moonlight they let in lies on the boards before her and narrows to a line, and the last snow blows in with it.
import * as THREE from 'three'

const FLOOR = 16, WIDE = 2.32, SPRING = 4.6, AT = 175.55, { smoothstep: sst } = THREE.MathUtils
/** material: how things outdoors are drawn (nature.js); map: a soft round glow */
export function createGate(material, map) {
  const root = new THREE.Group(), leaves = [], uWarm = { value: 0 }
  // one leaf, 2.32 by 6.92 m, its hinge at the left: upright boards, a frame, three panels, straps of iron and a ring
  const face = document.createElement('canvas'); face.width = 384; face.height = 1144; { const g = face.getContext('2d'), W = 384, H = 1144, k = W / WIDE, y = m => H - m * k
    for (let i = 0; i < 8; i++) { const t = .86 + .26 * ((Math.sin(i * 91.7) * 43758.5 % 1 + 1) % 1); g.fillStyle = `rgb(${96 * t},${60 * t},${35 * t})`; g.fillRect(i * W / 8, 0, W / 8 + 1, H); g.fillStyle = 'rgba(24,12,6,.75)'; g.fillRect(i * W / 8 - 1.5, 0, 3, H) }
    g.globalAlpha = .16; for (let i = 0; i < 420; i++) { const x = (i * 61.8) % W, a = (i * 197.3) % H; g.strokeStyle = i % 3 ? '#1d0f07' : '#c9905a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, a); g.bezierCurveTo(x + 3, a + 30, x - 3, a + 60, x + 1, a + 60 + i % 70); g.stroke() } g.globalAlpha = 1
    const panel = (a, b) => { g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12; g.strokeStyle = '#3b2212'; g.lineWidth = 16; g.strokeRect(54, y(b), W - 108, y(a) - y(b)); g.restore(); g.strokeStyle = '#b98a42'; g.lineWidth = 3; g.strokeRect(66, y(b) + 12, W - 132, y(a) - y(b) - 24) }
    panel(.45, 2.0); panel(2.75, 4.25)
    for (const m of [.24, 2.38, 4.52]) { g.fillStyle = '#1b1714'; g.fillRect(0, y(m) - 13, W * .80, 26); g.beginPath(); g.moveTo(W * .78, y(m) - 25); g.lineTo(W * .93, y(m)); g.lineTo(W * .78, y(m) + 25); g.fill(); g.fillStyle = '#8f713f'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(26 + i * 48, y(m), 5.5, 0, 7); g.fill() } }
    g.strokeStyle = '#d0a050'; g.lineWidth = 8; g.beginPath(); g.arc(W * .885, y(2.0), 21, 0, 7); g.stroke(); g.fillStyle = '#d0a050'; g.beginPath(); g.arc(W * .885, y(2.0) - 23, 9, 0, 7); g.fill(); g.fillStyle = '#6d4a2a'; g.fillRect(W - 9, 0, 9, H) }
  const tex = new THREE.CanvasTexture(face); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const oak = material('w=(modelMatrix*vec4(position,1.)).xyz;vUv=uv;vec3 n=normalize(mat3(modelMatrix)*normal);float in1=smoothstep(-175.2,-177.4,w.z);vCol=mix(vec3(.72,.76,.92)*(.55+.35*abs(n.z)),vec3(1.5,1.02,.62),max(in1*uWarm,.30*uWarm));', 'lit*=texture2D(map,vUv).rgb;', { both: true, head: 'varying vec2 vUv;uniform sampler2D map;uniform float uWarm;', more: { map: { value: tex }, uWarm } })
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(WIDE, 0); shape.lineTo(WIDE, SPRING + WIDE); shape.absarc(WIDE, SPRING, WIDE, Math.PI / 2, Math.PI); shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false, curveSegments: 20 }), P = geo.attributes.position, UV = geo.attributes.uv; for (let i = 0; i < P.count; i++) UV.setXY(i, P.getX(i) / WIDE, P.getY(i) / (SPRING + WIDE))
  for (const s of [-1, 1]) { const hinge = new THREE.Group(); hinge.position.set(s * -WIDE, FLOOR, -AT); hinge.scale.x = s; const m = new THREE.Mesh(geo, oak); m.renderOrder = 1.17; hinge.add(m); root.add(hinge); leaves.push([hinge, s]) }
  // a doorstep, where the sky showed through; gold at either edge
  for (const [a, b, c, h] of [[174.9, 176.75, '#6f4c33', .012], [175.02, 175.1, '#a5762c', .02], [176.5, 176.58, '#a5762c', .02]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(WIDE * 2 - .02, b - a).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, FLOOR + h, -(a + b) / 2); root.add(m) }
  // the light on the snow, wider the farther it falls
  const pc = document.createElement('canvas'); pc.width = pc.height = 256; { const g = pc.getContext('2d'); g.filter = 'blur(9px)'; const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(.45, 'rgba(255,255,255,.42)'); f.addColorStop(.95, 'rgba(255,255,255,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(98, -20); g.lineTo(158, -20); g.lineTo(236, 256); g.lineTo(20, 256); g.fill() }
  const add = (color, tex) => new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), add('#ff9a45', new THREE.CanvasTexture(pc))); pool.position.set(0, FLOOR + .06, -(AT - .5 - 7)); pool.renderOrder = 3; root.add(pool)
  const halo = new THREE.Sprite(add('#ffae5c', map)); halo.position.set(0, FLOOR + 3.4, -AT + .3); halo.scale.set(11, 13, 1); halo.renderOrder = 10; root.add(halo)
  // close about the eye on the threshold: warm air, nothing to see but its colour
  const air = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { a: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 p;uniform float a;void main(){float r=length(p*vec2(.8,.9)-vec2(0.,.15));gl_FragColor=vec4(vec3(1.,.60,.28)*a*(.35+.65*exp(-r*r*1.6)),1.);}' })); air.frustumCulled = false; air.renderOrder = 20
  // the moonlight that falls in past her, between the shadows of the two leaves
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(14, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { gap: { value: 1 }, amt: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p;void main(){p=vec2(position.x,12.-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float gap,amt;void main(){float w=(2.1+p.y*.085)*gap,soft=.05+p.y*.022,l=smoothstep(w+soft,w-soft,abs(p.x))*smoothstep(0.,.10,gap)*smoothstep(24.,5.,p.y)*smoothstep(0.,1.,p.y);gl_FragColor=vec4(vec3(.32,.42,.66)*l*amt,1.);}` })); beam.position.set(0, FLOOR + .05, -188.2); beam.renderOrder = 3
  let shut = 0
  return { root, air, beam, shut: () => shut, update(y, time, dt, still) {
    const to = +(y > 181); shut = still ? to : Math.min(1, Math.max(0, shut + Math.sign(to - shut) * dt / 3.6)); const ajar = 1 - shut * shut * (3 - 2 * shut); beam.material.uniforms.gap.value = ajar; beam.material.uniforms.amt.value = .15 * sst(y, 173, 179); beam.visible = y > 172 && y < 212 && ajar > .002
    const open = sst(y, 162.6, 171.2), e = open * (1.06 - .06 * open) * ajar, near = Math.exp(-(((y - 177.4) / 2.3) ** 2)), breath = 1 + .03 * Math.sin(time * 2.1) + .02 * Math.sin(time * 5.3); uWarm.value = open
    for (const [h, s] of leaves) h.rotation.y = s * e * 1.66
    pool.material.opacity = (.05 + .50 * open) * breath; halo.material.opacity = (.10 + .20 * open) * breath * (1 - sst(y, 174, 179)); air.material.uniforms.a.value = .24 * near; air.visible = near > .01; root.visible = y > 90 && y < 186
    return near } }
}
