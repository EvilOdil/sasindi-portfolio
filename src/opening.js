// The opening. The fairy is the one of the village, filmed on her way up (tools/fairy.mjs), and the sky is the one of quick view. It waits for a click, a tap or Enter, as browsers allow no sound before one; the village loads meanwhile.
// Then the fairy spirals up through the night from the bottom left to the top right, trailing the same glints as on the terrace at the end, only smaller.
// There she stops, and hovers if the village is still loading. Then she throws a spray of dust across the whole screen and glides down to the very spot where she lands at Home. The night thins evenly from the start of that glide, like daybreak, so the village comes up out of it, at first only a blur, while she comes down into it; the cards and signposts wait until she is there (.dawn); it is the fairy of the village herself who comes down: she takes over from the film up there, in the first flash of the dust, and stands in the village the moment she is down (`carry`). The dust goes with it.
import { wake, twinkle, shower } from './music.js'
import { glint } from './glint.js'

const box = document.querySelector('#loader'), fairy = box.querySelector('i'), [night, air] = box.querySelectorAll('canvas'), N = night.getContext('2d'), A = air.getContext('2d')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a)
const RISE = 4.6, TURNS = 3, REST = .2, SPRAY = 3, GONE = 3.1, GLIDE = 2.75, DAWN = .1, CLEAR = 3.4   // seconds: up to the corner (in so many turns), still there, throwing dust, gliding down; and when the night begins to thin and how long it takes

const GLINT = glint()
let w, h, k, begun = false, dust = [], time = 0, bell = .25, burst = -1, last = performance.now(), born = last, pos, was, lean = 0, owed = 0, loaded = false, done, raf
const world = document.querySelector('#world'); let dawn = !still; if (dawn) document.body.classList.add('dawn')
const left = new Promise(r => { done = r })
function size() {
  w = innerWidth; h = innerHeight; k = Math.min(devicePixelRatio || 1, 1.5); air.width = w * k; air.height = h * k; if (burst >= 0) return
  night.width = w / 2; night.height = h / 2; const g = N.createLinearGradient(0, 0, 0, h / 2); g.addColorStop(0, '#2c4474'); g.addColorStop(.7, '#1a2547'); N.fillStyle = g; N.fillRect(0, 0, w / 2, h / 2)
  N.save(); N.translate(w * .41, h * .03); N.scale(w * .3, h * .23); const m = N.createRadialGradient(0, 0, 0, 0, 0, 1); m.addColorStop(0, 'rgb(255 226 170 / .13)'); m.addColorStop(1, 'rgb(255 226 170 / 0)'); N.fillStyle = m; N.fillRect(-1, -1, 2, 2); N.restore()
  for (let i = 0; i < w * h / 7000; i++) { N.globalAlpha = rnd(.15, .75); N.fillStyle = Math.random() < .3 ? '#ffecc8' : '#e8ecff'; const s = rnd(.4, 1.1); N.fillRect(Math.random() * w / 2, Math.random() ** 1.5 * h / 2, s, s) } N.globalAlpha = 1
}
// a corkscrew about the diagonal, seen from the side: a touch larger on the near half of each turn; the loops are over well before the top, and the rest is one long glide. She never quite stops: at the end she floats on upwards
function rise(t) {
  const u = 1 - (1 - clamp(t / RISE)) ** 1.9, f = Math.max(0, t - RISE * .7), on = f * f / (1 + f), A = [-w * .06, h * 1.02], B = [w * .8, h * .25], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ex = (B[0] - A[0]) / L, ey = (B[1] - A[1]) / L
  const a = u * TURNS * Math.PI * 2 + Math.PI, R = Math.min(h * .17, L * .12) * (1 - smooth(clamp((u - .62) / .24))), along = Math.cos(a) * R * 1.35, side = Math.sin(a) * R
  return [A[0] + ex * (L * u + along) + ey * side + w * .007 * on, A[1] + ey * (L * u + along) - ex * side - h * .026 * on, .84 + .16 * u + .05 * Math.cos(a) * (1 - u)]
}
// where the fairy of the village is on the screen as she comes down, and how large; a fair guess until the village has said so
let meet = null, fig = null, side = 0, bob = 0
const spot = () => meet ? [meet[0], meet[1], meet[2] / fairy.clientHeight] : guess(), guess = () => w < h ? [w * .49, h * .25, h * .289 / fairy.clientHeight] : [w * .495, h * .61, h * .466 / fairy.clientHeight]
// her raised hand, which throws the dust
const wand = () => { const z = fairy.clientHeight * pos[2]; return [pos[0] + .22 * z, pos[1] - .05 * z] }
// 224 pictures, 16 across, 28 a second. If the village is still loading at the top, she hovers: the last bit of the flight, softly to and fro. `gone`: seconds since she began to turn to dust. A second before that she begins to turn round, and the fairy who lands at Home goes on with the same turn (world.js)
let behind = 0      // how far back in the film the hovering had her: she goes on from there, without a jump
const FILM = RISE + REST, HOVER = .7, film = (t, gone) => { if (gone >= 0) t = FILM + gone - behind * (1 - smooth(clamp(gone / .8))); else if (t > FILM) { behind = HOVER * (1 - Math.cos((t - FILM) * 1.9)) / 2; t = FILM - behind } const i = Math.min(223, Math.floor(t * 28)); fairy.style.backgroundPosition = `${i % 16 / 15 * 100}% ${Math.floor(i / 16) / 13 * 100}%` }
const add = (x, y, vx, vy, s, d, spray) => dust.push({ x, y, vx, vy, s: s * (Math.random() < .12 ? 1.5 : 1), d, spray, r: Math.random(), l: 0 })
function trail(n, dt) {
  for (owed += n * dt; owed >= 1; owed--) { const e = Math.random(), z = fairy.clientHeight / 190 * pos[2], a = Math.random() * 6.283, v = rnd(2, 18); add(was[0] + (pos[0] - was[0]) * e + rnd(-13, 13) * z, was[1] + (pos[1] - was[1]) * e + rnd(-12, 22) * z, Math.cos(a) * v, Math.sin(a) * v, rnd(8, 22), rnd(2, 3.9)) }
}
// mostly specks, some glints, and now and then a large star
const grain = () => { const u = Math.random(); return u < .55 ? rnd(4, 10) : u < .9 ? rnd(12, 26) : rnd(34, 62) }
// each glint of the spray is thrown at a spot of its own somewhere on the screen
function spray(n, dt) {
  const [x, y] = wand(); for (owed += n * dt; owed >= 1; owed--) { const tx = rnd(-.08, 1.08) * w, ty = rnd(-.1, 1) * h, f = rnd(.75, 1.05) * DRAG; add(x + rnd(-14, 14), y + rnd(-14, 14), (tx - x) * f, (ty - y) * f, grain(), rnd(1.7, 3.1), true) }
}
const DRAG = 1.2
function frame(now) { raf = requestAnimationFrame(frame); beat(now) }
/** one picture further. The village calls this before it draws its own, so that both show her at the very same moment; a second call for the same picture does nothing */
export function beat(now) {
  if (!begun) { last = now; return } if (now <= last) return
  const dt = Math.min(burst < 0 ? .05 : .1, (now - last) / 1000); last = now; time += dt
  if (burst < 0 && loaded && (time > RISE + REST || now - born > 9000)) { burst = 0; shower(); box.classList.add('open'); done() }
  if (burst >= 0) burst += dt
  pos = rise(time); if (burst >= 0) { const e = smooth(clamp(burst / GLIDE)), to = spot(), dip = Math.sin(Math.PI * e) * h * .05; pos = [pos[0] + (to[0] - pos[0]) * e, pos[1] + (to[1] - pos[1]) * e ** 1.25 - dip, pos[2] + (to[2] - pos[2]) * e] } was ||= pos
  const vx = (pos[0] - was[0]) / Math.max(dt, .001), out = burst < 0 ? 0 : clamp(burst / GONE), hover = smooth(clamp((time - RISE + 2) / 2.4)) * Math.sin((time - RISE) * 1.7) * 6; bob = hover
  lean += (clamp(vx / 420, -1, 1) * 11 * (1 - smooth(out)) - lean) * (1 - Math.exp(-dt * 5))
  // on a link to a later place she does not land, only fades
  film(time, burst); fairy.style.opacity = fig ? 1 - smooth(clamp((burst - .38) / .5)) : 1 - smooth(clamp((out - .4) / .5)); fairy.style.transform = `translate(${pos[0].toFixed(1)}px,${(pos[1] + hover).toFixed(1)}px) translate(-50%,-50%) rotate(${lean.toFixed(2)}deg) scale(${pos[2].toFixed(3)})`
  if (burst < 0 && time > bell) { twinkle(clamp(time / RISE)); bell = time + (time < RISE ? rnd(.07, .17) : rnd(.2, .45)) }
  if (burst < 0) trail(time < RISE ? 210 : 50, dt); else if (burst < SPRAY) spray((w < 700 ? 560 : 1030) * smooth(clamp(burst / .7)) * (1 - burst / SPRAY), dt)      // a few grains first, then more and more
  const c = burst - DAWN
  if (c > 0) night.style.opacity = 1 - smooth(clamp(c / CLEAR))      // all of the sky at once: no edge, no shape
  if (burst >= 0 && dawn) { const f = 1 - smooth(clamp((burst - DAWN) / 2.6)); world.style.filter = f > .003 ? `blur(${(f * 16).toFixed(2)}px)` : ''; world.style.scale = f > .0005 ? 1 + .05 * f : ''; if (burst > (w < h ? DAWN + CLEAR + .7 : GONE)) wide() }      // on an upright screen the card covers her, so it waits until she is no longer drawn in front      // a little larger while blurred, so its soft edge stays out of sight
  A.setTransform(k, 0, 0, k, 0, 0); A.clearRect(0, 0, w, h); A.globalCompositeOperation = 'lighter'
  dust = dust.filter(p => { p.l += dt / p.d; if (p.l >= 1) return false; const drag = Math.exp(-dt * (p.spray ? DRAG : .6)); p.vx *= drag; p.vy = p.vy * drag + dt * (p.spray ? 26 : 13); p.x += p.vx * dt; p.y += p.vy * dt
    // the spray sways a little as it sinks, each grain slowly smaller and fainter, and is gone with the night
    if (p.spray) p.x += Math.sin(time * 1.3 + p.r * 30) * 11 * dt * Math.min(1, p.l * 3)
    const s = p.s * (p.spray ? 1 - .6 * p.l : 1); A.globalAlpha = p.spray ? Math.min(1, .3 + p.l * 9) * (1 - smooth(p.l)) * (.68 + .32 * Math.sin(time * 3.4 + p.r * 40)) : Math.sin(Math.PI * Math.min(1, p.l * .92 + .08)) * (.6 + .4 * Math.sin(time * 9 + p.r * 40)); A.drawImage(GLINT, p.x - s / 2, p.y - s / 2, s, s); return true })
  was = pos; if (c > CLEAR + .4 && !dust.length) close()
}
// the picture is clear and the words may come
function wide() { if (!dawn) return; dawn = false; document.body.classList.add('woke'); setTimeout(() => document.body.classList.remove('woke'), 1100); world.style.filter = world.style.scale = ''; document.body.classList.remove('dawn') }
function close() { wide(); cancelAnimationFrame(raf); removeEventListener('resize', size); for (const e of TOUCH) removeEventListener(e, wake, true); box.remove() }

size(); addEventListener('resize', size)
const TOUCH = ['pointerup', 'keydown'], enter = box.querySelector('#enter')
function begin() {
  if (begun) return; begun = true; born = last = performance.now(); wake(); removeEventListener('keydown', key); for (const e of TOUCH) addEventListener(e, wake, true)
  const g = enter.querySelector('canvas').getBoundingClientRect(), x = g.width ? g.x + g.width / 2 : w / 2, y = g.width ? g.y + g.height / 2 : h * .42; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = rnd(40, 420); add(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(9, 26), rnd(.9, 1.9)) }
  enter.classList.add('off'); setTimeout(() => enter.remove(), 600)
}
const key = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin() } }
if (!still) { enter.prepend(glint()); const her = new Image(); her.src = '/fairy.webp'; Promise.race([Promise.all([document.fonts.load('40px Milonga'), her.decode()]), new Promise(r => setTimeout(r, 1500))]).catch(() => 0).then(() => { enter.hidden = false }); box.onclick = begin; addEventListener('keydown', key) }
if (still) { fairy.style.opacity = 1; fairy.style.transform = `translate(${w / 2}px,${h * .45}px) translate(-50%,-50%)` } else raf = requestAnimationFrame(frame)
/** the world is ready; resolves when she turns to dust, which is when the page must be there behind it */
export const setOff = () => { loaded = true; if (still) { fade(); return Promise.resolve() } return left }
export const opening = () => box.isConnected
/** the village shows its fairy, drawn alone on `canvas`, with the middle of her picture and its height in pixels: she is copied to where the glide has got to. False once she is down and the last of the night is gone: until then she stays in front of it, or she would turn paler as she lands. Then for a moment 'both': she stands in the village already while the copy before her fades, as her clear wings look a little different there */
export const carry = (canvas, at) => {
  meet = at; const down = clamp((burst - Math.max(GLIDE, DAWN + CLEAR)) / .7); if (down >= 1 || !box.isConnected || !pos) { fig?.remove(); return false }
  const r = canvas.width / w; if (!fig) { fig = document.createElement('canvas'); fig.className = 'fig'; side = Math.ceil(at[2] * 1.7); fig.style.width = fig.style.height = side + 'px'; fairy.before(fig) }
  { const n = Math.ceil(side * r); if (fig.width !== n) { fig.width = fig.height = n; fig.style.width = fig.style.height = n / r + 'px' } }
  const c = fig.getContext('2d'), n = fig.width, X = Math.round(at[0] * r - n / 2), Y = Math.round(at[1] * r - n / 2); c.clearRect(0, 0, n, n); c.drawImage(canvas, X, Y, n, n, 0, 0, n, n)
  const ox = (X + n / 2) / r - at[0], oy = (Y + n / 2) / r - at[1], home = burst >= GLIDE, px = home ? at[0] : pos[0], py = home ? at[1] : pos[1]      // she is cut out on whole pixels: put her back exactly as much as that was off, or she trembles as she slows down
  fig.style.opacity = down > 0 ? 1 - smooth(down) : smooth(clamp((burst - .06) / .36)); const e = smooth(clamp(burst / GLIDE)), k = home ? 1 : pos[2] * fairy.clientHeight / at[2]; fig.style.transform = `translate(${(px + ox - (w < h ? .004 : .029) * pos[2] * fairy.clientHeight * (1 - e)).toFixed(3)}px,${(py + oy + bob * (1 - e)).toFixed(3)}px) translate(-50%,-50%) rotate(${(lean * (1 - e)).toFixed(2)}deg) scale(${(k + (1 - k) * e ** 4).toFixed(4)})`; return down > 0 ? 'both' : true
}
/** seconds since she set off down to Home, or -1 */
export const since = () => burst
/** no village to show: just fade away */
export const fade = () => { box.classList.add('open', 'gone'); removeEventListener('keydown', key); setTimeout(close, 700) }
