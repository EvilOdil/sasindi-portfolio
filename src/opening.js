// The opening. It waits for a click, a tap or Enter, as browsers allow no sound before one; the village loads meanwhile.
// Then the fairy spirals up through the night from the bottom left to the top right, trailing the same glints as on the terrace at the end, only smaller.
// There she stops, and hovers if the village is still loading. Then she turns into a spray of dust that flies across the whole screen, and behind it the night clears and the page is there.
import { wake, twinkle, shower } from './music.js'

const box = document.querySelector('#loader'), fairy = box.querySelector('svg'), [night, air] = box.querySelectorAll('canvas'), N = night.getContext('2d'), A = air.getContext('2d')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a)
const RISE = 3.6, TURNS = 3.5, REST = .3, SPRAY = .55, GONE = .3, CLEAR = 1.5   // seconds: up to the corner (in so many turns), still there, throwing dust, fading out herself, and for the night to clear after that

const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c }
// a glint, by the same formula as her dust in girl.js
const GLINT = (() => { const n = 64, c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n)
  for (let i = 0; i < n * n; i++) { const x = Math.abs((i % n + .5) / n - .5) * 2, y = Math.abs((Math.floor(i / n) + .5) / n - .5) * 2, s = Math.max(0, 1 - Math.hypot(x, y)), v = (.018 / (x * y + .018) * s * s + s ** 3 * .8) * 1.5, rgb = [v, v * .84, v * .48].map(k => Math.min(1, k)), a = Math.max(...rgb); rgb.forEach((k, j) => { d.data[i * 4 + j] = a ? k / a * 255 : 0 }); d.data[i * 4 + 3] = a * 255 }
  g.putImageData(d, 0, 0); return c })()
export const glint = () => { const c = canvas(64); c.getContext('2d').drawImage(GLINT, 0, 0); return c }
const soft = (() => { const c = canvas(128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#000'); r.addColorStop(.45, 'rgb(0 0 0 / .75)'); r.addColorStop(1, 'rgb(0 0 0 / 0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c })()

let w, h, k, begun = false, dust = [], time = 0, bell = .25, burst = -1, last = performance.now(), born = last, pos, was, lean = 0, owed = 0, loaded = false, done, raf
const left = new Promise(r => { done = r })
function size() {
  w = innerWidth; h = innerHeight; k = Math.min(devicePixelRatio || 1, 1.5); air.width = w * k; air.height = h * k; if (burst >= 0) return
  night.width = w / 2; night.height = h / 2; const g = N.createLinearGradient(0, 0, 0, h / 2); g.addColorStop(0, '#131b45'); g.addColorStop(.6, '#25346f'); g.addColorStop(1, '#43528f'); N.fillStyle = g; N.fillRect(0, 0, w / 2, h / 2)
  for (let i = 0; i < w * h / 7000; i++) { N.globalAlpha = rnd(.15, .75); N.fillStyle = '#e8ecff'; const s = rnd(.4, 1.1); N.fillRect(Math.random() * w / 2, Math.random() ** 1.5 * h / 2, s, s) } N.globalAlpha = 1
}
// a corkscrew about the diagonal, seen from the side: nearer and larger on one half of each turn, smaller on the other; it tightens as she slows down
function rise(t) {
  const u = 1 - (1 - clamp(t / RISE)) ** 1.45, A = [-w * .06, h * 1.02], B = [w * .8, h * .25], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ex = (B[0] - A[0]) / L, ey = (B[1] - A[1]) / L
  const a = u * TURNS * Math.PI * 2 + Math.PI, R = Math.min(h * .17, L * .12) * (1 - smooth(clamp((u - .66) / .34))), along = Math.cos(a) * R * 1.35, side = Math.sin(a) * R
  return [A[0] + ex * (L * u + along) + ey * side, A[1] + ey * (L * u + along) - ex * side, .74 + .3 * u + .2 * Math.cos(a) * (1 - u)]
}
const wand = () => { const z = fairy.clientWidth / 190 * pos[2]; return [pos[0] + 37 * z, pos[1] - 40 * z] }
const add = (x, y, vx, vy, s, d, spray) => dust.push({ x, y, vx, vy, s: s * (Math.random() < .12 ? 1.5 : 1), d, spray, r: Math.random(), l: 0 })
function trail(n, dt) {
  for (owed += n * dt; owed >= 1; owed--) { const e = Math.random(), z = fairy.clientWidth / 190 * pos[2], a = Math.random() * 6.283, v = rnd(2, 18); add(was[0] + (pos[0] - was[0]) * e + rnd(-13, 13) * z, was[1] + (pos[1] - was[1]) * e + rnd(-12, 22) * z, Math.cos(a) * v, Math.sin(a) * v, rnd(8, 22), rnd(2, 3.9)) }
}
// each glint of the spray is thrown at a spot of its own somewhere on the screen
function spray(n, dt) {
  const [x, y] = wand(); for (owed += n * dt; owed >= 1; owed--) { const tx = rnd(-.08, 1.08) * w, ty = rnd(-.1, 1) * h, f = rnd(.75, 1.05) * DRAG; add(x + rnd(-14, 14), y + rnd(-14, 14), (tx - x) * f, (ty - y) * f, rnd(9, 34), rnd(1.3, 2.4), true) }
}
const DRAG = 2.6
function frame(now) {
  raf = requestAnimationFrame(frame); if (!begun) { last = now; return }
  const dt = Math.min(burst < 0 ? .05 : .1, (now - last) / 1000); last = now; time += dt
  if (burst < 0 && loaded && (time > RISE + REST || now - born > 9000)) { burst = 0; shower(); box.classList.add('open'); done() }
  if (burst >= 0) burst += dt
  pos = rise(time); was ||= pos
  const vx = (pos[0] - was[0]) / Math.max(dt, .001), out = burst < 0 ? 0 : clamp(burst / GONE), hover = smooth(clamp(time - RISE + 1)) * Math.sin(time * 3.1) * 5
  lean += (clamp(vx / 45, -1, 1) * 13 - lean) * (1 - Math.exp(-dt * 6))
  fairy.style.opacity = 1 - out; fairy.style.transform = `translate(${pos[0].toFixed(1)}px,${(pos[1] + hover).toFixed(1)}px) translate(-50%,-50%) rotate(${lean.toFixed(2)}deg) scale(${(pos[2] * (1 - .35 * out)).toFixed(3)})`
  if (burst < 0 && time > bell) { twinkle(clamp(time / RISE)); bell = time + (time < RISE ? rnd(.07, .17) : rnd(.2, .45)) }
  if (burst < 0) trail(time < RISE ? 210 : 50, dt); else if (burst < SPRAY) spray(w < 700 ? 420 : 720, dt)
  const c = burst - GONE   // she has gone before the page shows, so there is never a second fairy
  if (c > 0) {   // the night clears outwards from where she stood, and in specks under each glint
    const [x, y] = wand(), r = Math.hypot(w, h) * 1.75 * smooth(clamp(c / CLEAR)) + 20; N.globalCompositeOperation = 'destination-out'; N.globalAlpha = Math.min(1, dt * 11); N.drawImage(soft, (x - r) / 2, (y - r) / 2, r, r)
    N.globalAlpha = Math.min(1, dt * 12); for (const p of dust) if (p.spray && p.l < .7) { const q = p.s * 1.7; N.drawImage(soft, (p.x - q) / 2, (p.y - q) / 2, q, q) }
    if (c > CLEAR * .75) night.style.opacity = clamp(1 - (c - CLEAR * .75) / .5)
  }
  A.setTransform(k, 0, 0, k, 0, 0); A.clearRect(0, 0, w, h); A.globalCompositeOperation = 'lighter'
  dust = dust.filter(p => { p.l += dt / p.d; if (p.l >= 1) return false; const drag = Math.exp(-dt * (p.spray ? DRAG : .6)); p.vx *= drag; p.vy = p.vy * drag + dt * (p.spray ? 60 : 13); p.x += p.vx * dt; p.y += p.vy * dt; A.globalAlpha = Math.sin(Math.PI * Math.min(1, p.l * .92 + .08)) * (.6 + .4 * Math.sin(time * 9 + p.r * 40)); A.drawImage(GLINT, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); return true })
  was = pos; if (c > CLEAR + .4 && !dust.length) close()
}
function close() { cancelAnimationFrame(raf); removeEventListener('resize', size); for (const e of TOUCH) removeEventListener(e, wake, true); box.remove() }

size(); addEventListener('resize', size)
const TOUCH = ['pointerup', 'keydown'], enter = box.querySelector('#enter')
function begin() {
  if (begun) return; begun = true; born = last = performance.now(); wake(); removeEventListener('keydown', key); for (const e of TOUCH) addEventListener(e, wake, true)
  const g = enter.querySelector('canvas').getBoundingClientRect(), x = g.width ? g.x + g.width / 2 : w / 2, y = g.width ? g.y + g.height / 2 : h * .42; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = rnd(40, 420); add(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(9, 26), rnd(.9, 1.9)) }
  enter.classList.add('off'); setTimeout(() => enter.remove(), 600)
}
const key = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin() } }
if (!still) { enter.prepend(glint()); Promise.race([document.fonts.load('40px Milonga'), new Promise(r => setTimeout(r, 1500))]).catch(() => 0).then(() => { enter.hidden = false }); box.onclick = begin; addEventListener('keydown', key); fairy.style.opacity = 0 }
if (still) { fairy.style.transform = `translate(${w / 2}px,${h * .45}px) translate(-50%,-50%)` } else raf = requestAnimationFrame(frame)
/** the world is ready; resolves when she turns to dust, which is when the page must be there behind it */
export const setOff = () => { loaded = true; if (still) { fade(); return Promise.resolve() } return left }
export const opening = () => box.isConnected
/** no village to show: just fade away */
export const fade = () => { box.classList.add('open', 'gone'); removeEventListener('keydown', key); setTimeout(close, 700) }
