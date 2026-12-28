import { site, venues } from './content.js'
import { icon, books, cardHTML, headHTML, esc, where } from './cards.js'
import { openBook, reading } from './book.js'
import { toggleMusic } from './music.js'

// where along the path (metres) each venue sits, and where its signpost floats
const WHERE = {
  home: { y: 0 }, about: { y: 47.5, pin: [13, 4.5, 55] }, extracurricular: { y: 98, pin: [-3, 10, 98] }, projects: { y: 194.5, pin: [-42, 28, 180] },
  awards: { y: 230.5, pin: [42, 28, 180] }, experience: { y: 266, pin: [-40, 43, 190] }, contact: { y: 304, pin: [40, 43, 190] },
}
const stops = venues.map(v => ({ ...v, ...WHERE[v.id] }))
const $ = (s, r = document) => r.querySelector(s), body = document.body
$('.logo').textContent = site.name; $('#talk').textContent = site.talk.label; $('#talk').href = site.talk.url
$('nav').innerHTML = stops.map(s => `<a href="#${s.id}">${icon(s.id)}<span>${esc(s.menu)}</span></a>`).join('') + '<i class="petal" aria-hidden="true"></i>'
$('#links').innerHTML = [['github', 'GitHub', site.github], ['linkedin', 'LinkedIn', site.linkedin], ['mail', 'Email', site.email && 'mailto:' + site.email], ['cv', 'Download CV', site.cv]]
  .filter(l => l[2]).map(([i, t, u]) => `<a class="round" href="${esc(u)}" ${where(u)} aria-label="${t}" title="${t}">${icon(i)}</a>`).join('')
$('#sections').innerHTML = stops.map(s => `<section id="${s.id}" tabindex="-1" aria-label="${esc(s.menu)}"${s.heading ? ' class="hung"' : ''}>${headHTML(s.heading)}<div class="cols">${['left', 'right'].map(side => `<div class="col ${side}">${s.cards.map((c, i) => (c.side === 'right' ? 'right' : 'left') === side ? cardHTML(c, i, s) : '').join('')}</div>`).join('')}</div></section>`).join('')
const sections = stops.map(s => $('#' + s.id)), links = [...document.querySelectorAll('nav a')]
let world = null
// cards arrive one by one, a row at a time: left, right, left, right
sections.forEach(s => s.querySelectorAll('.col').forEach((c, side) => [...c.children].forEach((card, row) => card.style.setProperty('--i', row * 2 + side))))
// on phones the cards are swiped sideways; the plaque says which one this is
for (const s of sections) { const row = $('.cols', s), n = s.querySelectorAll('.card').length, el = $('.nth', s); if (el) (row.onscroll = () => { el.textContent = `${Math.round(row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth) * (n - 1)) + 1} of ${n}` })() }
document.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => openBook(books[b.dataset.book], b, plain ? null : world) })

// ---- music is on unless the visitor turned it off before. Browsers keep a page silent until the first click, tap or key, so it starts then, or at once where that is allowed.
const music = $('#music'), GESTURES = ['pointerup', 'keydown'], kept = v => { try { return v ? localStorage.setItem('music', v) : localStorage.getItem('music') } catch { return null } }
const setMusic = on => { GESTURES.forEach(g => removeEventListener(g, firstTouch, true)); music.setAttribute('aria-pressed', on); music.setAttribute('aria-label', on ? 'Stop music' : 'Play music'); toggleMusic(on) }
const firstTouch = e => { if (!music.contains(e.target) && navigator.userActivation?.isActive !== false) setMusic(true) }   // the button speaks for itself
music.onclick = () => { const on = music.getAttribute('aria-pressed') !== 'true'; kept(on ? 'on' : 'off'); setMusic(on) }
if (kept() !== 'off') {
  GESTURES.forEach(g => addEventListener(g, firstTouch, true))
  const probe = new AudioContext(); probe.onstatechange = () => { if (probe.state !== 'running') return; probe.onstatechange = null; probe.close(); if (music.getAttribute('aria-pressed') !== 'true' && kept() !== 'off') setMusic(true) }
}

// ---- scroll <-> path. Each stop gets a plateau, so a panel holds still while it is read.
const DWELL = .55, keys = []; { let s = 0; stops.forEach((p, i) => { if (i) s += .5 + (p.y - stops[i - 1].y) * .034; keys.push([s, p.y]); s += DWELL; keys.push([s, p.y]) }) }
const LEN = keys.at(-1)[0]
$('#spacer').style.height = `${(LEN + 1) * 100}vh`
const yAt = s => { const i = keys.findIndex(k => k[0] >= s); if (i <= 0) return i ? keys.at(-1)[1] : 0; const [a, ya] = keys[i - 1], [b, yb] = keys[i]; return ya + (yb - ya) * (s - a) / (b - a) }
let active = 0, trip = null, plain = false, wantFocus = false
const travel = i => {
  history.replaceState(null, '', '#' + stops[i].id)
  if (plain) return sections[i].scrollIntoView()
  const to = (keys[i * 2][0] + DWELL / 2) * innerHeight, from = scrollY; wantFocus = true
  trip = { i, from, to, t: 0, d: Math.min(6, 1 + Math.abs(to - from) / innerHeight * .75) }
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); travel(stops.findIndex(s => s.id === a.hash.slice(1))) })
// a wheel tick right after the click is leftover momentum, not a change of mind
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { if (ev !== 'wheel' || trip?.t * trip?.d > .6) trip = null }, { passive: true })

const label = () => { const t = plain ? 'Enter the story' : 'Read as page'; $('#plain span').textContent = $('#plain').title = t }; label()

function setPlain(on) {
  plain = on; trip = null; body.classList.toggle('plain', on); label()
  sections.forEach((s, i) => { s.inert = !on && i !== active })
  if (on) sections[Math.max(0, active)].scrollIntoView(); else travel(Math.max(0, active))
}

function start(W) {
  const { S, at, cam, frame } = W; world = W
  $('#plain').onclick = () => setPlain(!plain)
  $('#pins').innerHTML = stops.slice(1).map((s, i) => `<button data-i="${i + 1}"><span class="glass">${icon(s.id)}<b>${esc(s.menu)}</b></span></button>`).join('')
  const pins = [...document.querySelectorAll('#pins button')]; pins.forEach(p => { p.onclick = () => travel(+p.dataset.i) })
  $('#onward').onclick = () => travel(Math.min(stops.length - 1, (active < 0 ? stops.findIndex(s => s.y > S.y) : active + 1)))
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { S.look.tx = e.clientX / innerWidth * 2 - 1; S.look.ty = e.clientY / innerHeight * 2 - 1 } })
  const v = cam.position.clone(), still = matchMedia('(prefers-reduced-motion: reduce)').matches

  function setActive(i) {
    active = i; body.dataset.stop = i < 0 ? '' : stops[i].id
    sections.forEach((s, j) => { s.inert = !plain && i !== j })
    links.forEach((l, j) => i === j ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current'))
    if (wantFocus && i >= 0 && !trip) { wantFocus = false; sections[i].focus({ preventScroll: true }) }
  }
  function place() {
    const n = stops.find(s => s.y > S.y + 1)
    say($('#onward b'), active >= 0 ? stops[active].menu : 'On the way'); say($('#onward small'), S.y < 2 ? 'Scroll to walk' : n ? 'Next: ' + n.menu : 'Journey’s end')
  }
  const say = (el, t) => { if (el.textContent !== t) el.textContent = t }
  function hud() {
    // coming closer puts up the plaque; arriving draws the line and hangs the cards. Venues she only flies past stay closed.
    sections.forEach((s, j) => { const here = !trip || trip.i === j; s.classList.toggle('near', here && Math.abs(S.y - stops[j].y) < 12); s.classList.toggle('on', here && j === active) })
    const near = stops.findIndex(s => Math.abs(S.y - s.y) < (s.id === 'home' ? 3.5 : 3)); if (near !== active || (wantFocus && !trip && near >= 0)) setActive(near)
    // the petal walks along the menu as she walks along the path
    const mid = l => l.offsetLeft + l.offsetWidth / 2, k = Math.max(1, stops.findIndex(s => s.y >= S.y)), f = Math.max(0, Math.min(1, (S.y - stops[k - 1].y) / (stops[k].y - stops[k - 1].y)))
    $('.petal').style.translate = `${mid(links[k - 1]) + (mid(links[k]) - mid(links[k - 1])) * f}px`
    pins.forEach((p, i) => {
      const s = stops[i + 1]; v.set(s.pin[0], s.pin[1], -s.pin[2]); const d = v.distanceTo(cam.position); v.project(cam)
      const ok = S.y < Math.min(s.y - 5, 140) && (S.y < 32 || (active < 0 && i + 1 === stops.findIndex(q => q.y - 5 > S.y))) && v.z < 1 && Math.abs(v.x) < .93 && v.y < .72 && d > 12
      p.style.opacity = +ok; p.style.visibility = ok ? '' : 'hidden'; if (ok) p.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`
    })
    place()
  }

  let last = performance.now(), slow = 0, n = 0
  const i0 = stops.findIndex(s => '#' + s.id === location.hash); if (i0 > 0) { scrollTo(0, (keys[i0 * 2][0] + DWELL / 2) * innerHeight); S.y = stops[i0].y }
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); slow += now - last; last = now; if (plain) return
    if (++n === 40) { if (slow / n > 24 && slow / n < 400) W.ease(); n = slow = 0 }
    if (trip) { trip.t += dt / trip.d; const t = Math.min(1, trip.t), e = still ? 1 : t * t * (3 - 2 * t); scrollTo(0, trip.from + (trip.to - trip.from) * e); if (t >= 1 || still) trip = null }
    S.target = yAt(scrollY / innerHeight)
    const l = S.look; l.x += ((l.tx || 0) - l.x) * .05; l.y += ((l.ty || 0) - l.y) * .05
    const close = stops.at(-1).y - S.y < 1.5, ease = 1 - Math.exp(-dt * 3)
    S.turn += ((close || reading() ? Math.PI - .1 : stops[active]?.id === 'experience' ? .5 : 0) - S.turn) * ease; S.wave = (S.wave || 0) + ((close && !still ? 1 : 0) - (S.wave || 0)) * ease
    frame(dt, now / 1000, still); hud()
  }
  history.scrollRestoration = 'manual'; setActive(i0 > 0 ? i0 : 0); requestAnimationFrame(tick); body.classList.remove('loading')
  if (import.meta.env.DEV) window.W = W
}

// ---- loading screen, about five seconds: the fairy loops across (longer if the village is still on its way), then sprays stars from her wand
const FLIGHT = 2900, SPRAY = 1900, art = $('#loader svg'); let loaded = 0, flown = 0, before = performance.now(), flight
const sprayed = new Promise(done => { flight = setInterval(() => {
  const now = performance.now(); flown = Math.min(1, loaded, flown + Math.min(200, now - before) / FLIGHT); before = now; art.style.setProperty('--p', flown)
  if (flown === 1) { clearInterval(flight); setTimeout(() => { spray(); setTimeout(done, SPRAY) }, 150) }
}, 50) })
function spray() {
  const r = (a, b) => a + Math.random() * (b - a), star = 'M0-6q.8 5.200 6 6q-5.200.8-6 6q-.8-5.200-6-6q5.200-.8 6-6z'
  $('.hover', art).insertAdjacentHTML('beforeend', `<g transform="translate(39 -41)">${Array.from({ length: 54 }, (_, i) => { const a = r(-2.95, -.35), d = r(45, 135); return `<path class="spark" d="${star}" fill="${['#ffe3a0', '#fff6da', '#ffc65c', '#ffc4e6'][i % 4]}" style="--x:${(Math.cos(a) * d).toFixed()}px;--y:${(Math.sin(a) * d).toFixed()}px;--s:${r(.45, 1.5).toFixed(2)};--d:${(i / 54 * .75).toFixed(2)}s"/>` }).join('')}</g>`)
  art.classList.add('cast')
}
import('./world.js').then(({ createWorld }) => createWorld($('#world'), p => { loaded = p || 0 }))
  .then(async W => { const i = stops.findIndex(s => '#' + s.id === location.hash); if (i > 1) await (i > 2 ? W.ready : W.forest); loaded = 1; await sprayed; start(W) })
  .catch(err => { console.error(err); clearInterval(flight); body.classList.remove('loading'); setPlain(true); $('#plain').hidden = true })
