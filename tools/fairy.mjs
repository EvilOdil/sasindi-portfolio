// Films the fairy of the village for the opening (public/fairy.webp): her whole flight up, 224 pictures, 16 across, 28 a second. Her back is to us, as at Home; in the last four seconds, before and as she turns to dust, she begins the slow turn that she ends there (world.js). Run it again after changing her looks: npm run dev -- --port 5173, then node tools/fairy.mjs (needs sharp: npm i --no-save sharp)
import { chromium } from 'playwright'
import sharp from 'sharp'
const W = 240, H = 300, N = 224, ACROSS = 16, FPS = 28, RISE = 4.6, BIG = 2, SITE = process.env.SITE || 'http://localhost:5173/'
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 480 } })
p.on('pageerror', e => console.log(String(e)))
await p.goto(SITE); await p.waitForSelector('#enter:not([hidden])', { timeout: 60000 }); await p.mouse.click(320, 440); await p.waitForFunction(() => window.W, null, { timeout: 80000 })
await p.evaluate(({ W: w, H: h, N, BIG, FPS, RISE }) => {
  const { S, girl, frame, renderer, composer, cam } = window.W; window.requestAnimationFrame = () => 0; composer.render = () => {}
  let her = girl.head; while (her.parent.type !== 'Scene') her = her.parent; const scene = her.parent
  S.arrive = 99; S.smile = 1; S.y = S.target = 0; S.look.x = S.look.y = S.look.tx = S.look.ty = 0
  // seen from behind she turns a little into every curve of the spiral (rise in opening.js) and leans into the flight, upright at the end. The dress and the hair swing along by themselves
  const SUB = 3, T0 = 40, WARM = 1.2; let n = 0; const now = () => n / SUB / FPS - WARM, sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }
  const next = () => { for (let i = 0; i < SUB; i++) { n++; const t = now(); const u = 1 - (1 - Math.max(0, Math.min(1, t / RISE))) ** 1.9, end = 1 - sm((u - .55) / .45); S.turn = (-.22 + .42 * Math.sin(u * 3 * Math.PI * 2 + Math.PI)) * end + 2 * Math.PI * sm((t + .17 - RISE + .8) / 8); S.fly = .62 * (1 - sm((t - RISE * .4) / (RISE * .65))); frame(1 / FPS / SUB, T0 + t, false) } }
  const eye = cam.clone(); eye.aspect = w / h; eye.fov = 20; eye.updateProjectionMatrix()
  const rt = composer.renderTarget1.clone(); rt.texture.format = 1023; rt.texture.internalFormat = null; rt.setSize(w * BIG, h * BIG)
  const aces = c => { const [r, g, b] = c.map(v => v / .6), a = [.59719 * r + .35458 * g + .04823 * b, .076 * r + .90834 * g + .01566 * b, .0284 * r + .13383 * g + .83777 * b].map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081)); return [1.60475 * a[0] - .53108 * a[1] - .07367 * a[2], -.10208 * a[0] + 1.10813 * a[1] - .00605 * a[2], -.00327 * a[0] - .07276 * a[1] + 1.07602 * a[2]].map(v => { v = Math.max(0, Math.min(1, v)); return v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055 }) }
  const half = v => { const e = v >> 10 & 31, m = v & 1023; return (v >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * m / 1024) }
  window.shoot = () => {
    next(); const y = her.position.y - (.27 + .045 * Math.sin((T0 + now()) * 1.9)), seen = scene.children.map(o => [o, o.visible]); for (const o of scene.children) o.visible = o === her || o === girl.group || !!o.isLight
    eye.position.set(her.position.x, y + 1.25, her.position.z + 6.2); eye.lookAt(her.position.x, y + 1.12, her.position.z); eye.updateMatrixWorld()
    const c = renderer.getClearColor(eye.userData.c ||= her.children.find(o => o.material?.color)?.material.color.clone() || scene.children.find(o => o.color).color.clone()).clone(), al = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, eye)
    const w2 = rt.width, h2 = rt.height, q16 = new Uint16Array(w2 * h2 * 4); renderer.readRenderTargetPixels(rt, 0, 0, w2, h2, q16); const f = Float32Array.from(q16, half); renderer.setRenderTarget(null); renderer.setClearColor(c, al); seen.forEach(([o, v]) => { o.visible = v })
    const out = new Uint8Array(f.length); for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) { const s = ((h2 - 1 - j) * w2 + i) * 4, d = (j * w2 + i) * 4, a = Math.min(1, f[s + 3]); if (a < .004) continue; const q = aces([f[s] / a, f[s + 1] / a, f[s + 2] / a]); out[d] = q[0] * 255; out[d + 1] = q[1] * 255; out[d + 2] = q[2] * 255; out[d + 3] = a * 255 }
    let t = ''; for (let i = 0; i < out.length; i += 8192) t += String.fromCharCode(...out.subarray(i, i + 8192)); return btoa(t)
  }
}, { W, H, N, BIG, FPS, RISE })
// the dress only settles once she is drawn, so the first pictures are thrown away
for (let i = 0; i < 1.2 * FPS - 1; i++) await p.evaluate(() => { window.shoot() })
const shots = []; for (let i = 0; i < N; i++) shots.push({ input: await sharp(Buffer.from(await p.evaluate(() => window.shoot()), 'base64'), { raw: { width: W * BIG, height: H * BIG, channels: 4 } }).resize(W, H).png().toBuffer(), left: i % ACROSS * W, top: Math.floor(i / ACROSS) * H })
const r = await sharp({ create: { width: W * ACROSS, height: H * Math.ceil(N / ACROSS), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(shots).webp({ quality: 70, alphaQuality: 70, effort: 5 }).toFile(new URL('../public/fairy.webp', import.meta.url).pathname)
console.log('public/fairy.webp', Math.round(r.size / 1024) + ' KB'); await b.close()
