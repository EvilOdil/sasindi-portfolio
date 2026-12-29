import { site, venues } from './content.js'
import { icon, books, cardHTML, headHTML, esc, where } from './cards.js'
import { openBook, reading } from './book.js'
import { toggleMusic } from './music.js'
import { createTour } from './tour.js'
import { setOff, fade } from './opening.js'

// where along the path (metres) each venue sits, and where its signpost floats. Seen from Home the signposts climb in the order of the walk, left, right, left, right, the nearest lowest and largest. One that is `part` of another shares its place in the menu and has no signpost.
const WHERE = {
  home: { y: 0 }, about: { y: 47.5, pin: [-10.8, 4.5, 55] }, university: { y: 64, part: 'about' }, extracurricular: { y: [78, 168], last: 172, pin: [20.5, 10.2, 98] }, projects: { y: [182, 211.4], room: 7, pin: [-33.5, 23.7, 180] },
  awards: { y: [223, 235], pin: [31, 31.1, 180] }, experience: { y: 260, pin: [-26, 40.5, 190] }, parttime: { y: 270, part: 'experience' }, contact: { y: 304, pin: [24.5, 48.3, 190] },
}
// a place with a stretch of path instead of a point shows its cards one after another along it, each at a stop of its own. `room` keeps places for that many cards, so one added later takes the free place at the end and the rest stay put. `last` sets the last one further off.
// Cards of one group share a panel and a heading: each stop adds its card to those already up, so the last one shows them all (`host` is the panel, `step` the card)
const stops = venues.flatMap(v => {
  const w = WHERE[v.id]; if (!Array.isArray(w.y)) return { ...v, ...w }
  const [a, b] = w.y, n = Math.max(v.cards.length, w.room || 0)
  return v.cards.map((c, i) => { const all = c.group ? v.cards.filter(x => x.group === c.group) : [c], step = all.indexOf(c), id = k => k ? `${v.id}-${k + 1}` : v.id; return { ...v, ...(i ? { id: id(i), part: v.id } : w), y: w.last && i === n - 1 ? w.last : n > 1 ? a + (b - a) * i / (n - 1) : (a + b) / 2, name: c.short || c.title, cards: all, step, host: id(i - step), last: step === all.length - 1,
    ...(c.group && { heading: { title: c.group }, lead: true, only: all.length === 1 }) } })
})
// a refresh starts over from the opening and Home; a link to a place, such as /#projects, still opens there
history.scrollRestoration = 'manual'
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && location.hash) history.replaceState(null, '', location.pathname + location.search)
const $ = (s, r = document) => r.querySelector(s), body = document.body
$('.logo').textContent = site.name;
$('nav').innerHTML = stops.filter(s => !s.part).map(s => `<a href="#${s.id}">${icon(s.id)}<span>${esc(s.menu)}</span></a>`).join('') + '<i class="petal" aria-hidden="true"></i>'
$('#links').innerHTML = [['cv', 'Download CV', site.cv], ['linkedin', 'LinkedIn', site.linkedin], ['github', 'GitHub', site.github], ['mail', 'Email', site.email && 'mailto:' + site.email]]
  .filter(l => l[2]).map(([i, t, u]) => `<a class="round" href="${esc(u)}" ${where(u)} aria-label="${t}" title="${t}">${icon(i)}</a>`).join('')
$('#sections').innerHTML = stops.filter(s => !s.step).map(s => `<section id="${s.id}" tabindex="-1" aria-label="${esc(s.menu)}"${s.heading ? ` class="hung${s.cards.length < 2 && s.id !== 'contact' ? ' solo' : ''}${s.part && !s.lead ? ' part' : ''}${s.only ? ' only' : ''}${s.step === 0 && s.cards.length > 1 ? ' steps' : ''}"` : ''}>${headHTML(s.heading)}<div class="cols">${['left', 'right'].map(side => `<div class="col ${side}">${s.cards.map((c, i) => (c.side === 'right' ? 'right' : 'left') === side ? cardHTML(c, i, s) : '').join('')}</div>`).join('')}</div></section>`).join('')
// beside "Follow my journey", in words, the way to everything on one page
{ const go = $('#home .btn'), row = document.createElement('div'); if (go) { row.className = 'ways'; go.replaceWith(row); row.append(go); go.insertAdjacentHTML('afterbegin', icon('wand')); row.insertAdjacentHTML('beforeend', `<button type="button" id="quick">${icon('cards')}Quick view</button>`) } }
const sections = stops.map(s => $('#' + (s.host || s.id))), panels = [...new Set(sections)], links = stops.map(s => $(`nav a[href="#${s.part || s.id}"]`))
let world = null
// cards arrive one by one, a row at a time: left, right, left, right
panels.forEach(s => s.querySelectorAll('.col').forEach((c, side) => [...c.children].forEach((card, row) => card.style.setProperty('--i', row * 2 + side))))
// in a group they arrive in the order of the walk
stops.forEach((s, i) => { if (s.host && s.cards.length > 1) (s.card = sections[i].querySelectorAll(`.col.${s.cards[s.step].side === 'right' ? 'right' : 'left'} .card`)[s.cards.slice(0, s.step).filter(c => (c.side === 'right') === (s.cards[s.step].side === 'right')).length]).style.setProperty('--i', s.step) })
// on phones the cards are swiped sideways; the plaque says which one this is
for (const s of panels) { const row = $('.cols', s), n = s.querySelectorAll('.card').length, el = $('.nth', s); if (el && n > 1) (row.onscroll = row.onscrollend = () => { const c = [...row.querySelectorAll('.card')].filter(x => x.offsetWidth).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left), m = row.getBoundingClientRect().left + row.clientWidth / 2, off = x => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - m) }; el.textContent = `${Math.max(1, c.indexOf(c.toSorted((a, b) => off(a) - off(b))[0]) + 1)} of ${n}` })() }
document.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => openBook(books[b.dataset.book], b, plain ? null : world, !plain && tour?.playing()) })

// fetch and unpack the books' photos in the background, one at a time, so none is still arriving when its page turns
const ready = []; setTimeout(async () => { for (const f of new Set(books.flatMap(b => b.pages.map(p => p.photo)).filter(Boolean))) { const i = new Image(); i.src = '/photos/' + f; ready.push(i); await i.decode().catch(() => {}) } }, 1500)

// ---- the waltz starts with "Follow my journey", or when the fairy sets off by herself, unless the visitor turned music off before; the button in the header works at any time
const music = $('#music'), kept = v => { try { return v ? localStorage.setItem('music', v) : localStorage.getItem('music') } catch { return null } }
const setMusic = on => { music.setAttribute('aria-pressed', on); music.setAttribute('aria-label', on ? 'Stop music' : 'Play music'); toggleMusic(on) }
music.onclick = () => { const on = music.getAttribute('aria-pressed') !== 'true'; kept(on ? 'on' : 'off'); setMusic(on) }
const waltz = () => { if (kept() !== 'off' && music.getAttribute('aria-pressed') !== 'true') setMusic(true) }
$('#home .btn')?.addEventListener('click', waltz)

// ---- scroll <-> path. Each stop gets a plateau, so a panel holds still while it is read; a finished group holds a little longer.
const DWELL = .8, keys = []; { let s = 0; stops.forEach((p, i) => { if (i) s += (p.name && p.part ? .15 : .5) + (p.y - stops[i - 1].y) * .034; keys.push([s, p.y]); s += DWELL + (p.last && p.step ? .5 : 0); keys.push([s, p.y]) }) }
const LEN = keys.at(-1)[0]
$('#spacer').style.height = `${(LEN + 1) * 100}vh`
const yAt = s => { const i = keys.findIndex(k => k[0] >= s); if (i <= 0) return i ? keys.at(-1)[1] : 0; const [a, ya] = keys[i - 1], [b, yb] = keys[i]; return ya + (yb - ya) * (s - a) / (b - a) }
let tour = null, active = 0, trip = null, plain = false, wantFocus = false
// on tour (`own`) she takes her time over a long stretch, and leaves the focus alone
const travel = (i, own) => {
  if (plain) return sections[i].scrollIntoView()
  const to = (keys[i * 2][0] + DWELL / 2) * innerHeight, from = scrollY, gap = Math.abs(stops[i].y - yAt(from / innerHeight)); if (!own) wantFocus = true
  trip = { i, from, to, own, t: 0, d: own ? Math.min(6, 1 + gap / 9) : Math.min(6, 1 + Math.abs(to - from) / innerHeight * .75) }
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); travel(stops.findIndex(s => s.id === a.hash.slice(1))) })
// a wheel tick right after the click is leftover momentum, not a change of mind
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { if (ev !== 'wheel' || trip?.own || trip?.t * trip?.d > .6) trip = null }, { passive: true })

const label = () => { const t = plain ? 'Back to the journey' : 'Quick view'; $('#plain').innerHTML = `${icon(plain ? 'castle' : 'cards')}<span class="sr">${t}</span>`; $('#plain').title = t }; label()

function setActive(i) {
  active = i; body.dataset.stop = i < 0 ? '' : stops[i].id
  panels.forEach(s => { s.inert = !plain && s !== sections[i] })
  // a group's cards stay up behind her; the newest is brought into view where they don't all fit
  if (i >= 0 && stops[i].card) {
    stops.forEach((s, j) => { if (s.card && sections[j] === sections[i]) s.card.classList.toggle('up', s.step <= stops[i].step) })
    const { card } = stops[i], row = $('.cols', sections[i]), col = card.parentElement
    if (!plain) { if (innerWidth < 901) { row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' }); row.onscroll?.() } else col.scrollTo({ top: card.offsetTop + card.offsetHeight + 30 - col.clientHeight, behavior: 'smooth' }) }
  }
  links.forEach(l => l === links[i] ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current'))
  if (wantFocus && i >= 0 && !trip) { wantFocus = false; sections[i].focus({ preventScroll: true }) }
}
// quick view: the menu follows the section under the header, and the last one counts once the end is reached
const rowOf = s => $('.card', s).getBoundingClientRect().top, firstInRow = s => s && panels.find(o => Math.abs(rowOf(o) - rowOf(s)) < 3)      // two single cards share a row
const onPage = () => { if (!plain) return; const end = scrollY + innerHeight > document.documentElement.scrollHeight - 60, i = end ? stops.length - 1 : Math.max(0, sections.indexOf(firstInRow(panels.findLast(s => s.getBoundingClientRect().top < innerHeight * .4)))); if (i !== active) setActive(i) }
addEventListener('scroll', onPage, { passive: true })

function setPlain(on) {
  plain = on; trip = null; body.classList.toggle('plain', on); label()
  panels.forEach(s => { s.inert = !on && s !== sections[active] })
  if (on) { sections[Math.max(0, active)].scrollIntoView(); onPage() } else {   // back in the story she already stands where the visitor was reading, with the card up: the page was shorter than the path, so flying there would start from a wrong place
    const i = Math.max(0, active); scrollTo({ top: (keys[i * 2][0] + DWELL / 2) * innerHeight, behavior: 'instant' }); if (world) { world.S.y = world.S.target = stops[i].y; world.S.speed = 0 } wantFocus = true; setActive(i)
  }
}

function start(W) {
  const { S, at, cam, frame } = W; world = W
  $('#plain').onclick = () => setPlain(!plain); $('#quick')?.addEventListener('click', () => { setPlain(true); $('#plain').focus({ preventScroll: true }) })
  $('#pins').innerHTML = stops.map((s, i) => s.pin && `<button data-i="${i}"><span class="glass">${icon(s.id)}<b>${esc(s.menu)}</b></span></button>`).filter(Boolean).join('')
  const pins = [...document.querySelectorAll('#pins button')]; pins.forEach(p => { p.onclick = () => travel(+p.dataset.i) })
  $('#onward').onclick = () => travel(Math.min(stops.length - 1, (active < 0 ? stops.findIndex(s => s.y > S.y) : active + 1)))
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { S.look.tx = e.clientX / innerWidth * 2 - 1; S.look.ty = e.clientY / innerHeight * 2 - 1 } })
  const v = cam.position.clone(), still = matchMedia('(prefers-reduced-motion: reduce)').matches

  function place() {
    const n = active >= 0 ? stops[active + 1] : stops.find(s => s.y > S.y), name = s => s.name || s.menu
    say($('#onward b'), active >= 0 ? name(stops[active]) : 'On the way'); say($('#onward small'), S.y < 2 ? 'Scroll, or let the fairy lead' : n && !n.part ? 'Next: ' + n.menu : ''); if (n) $('#onward').title = 'Go to ' + (n.part ? name(n) : n.menu)
  }
  const say = (el, t) => { if (el.textContent !== t) el.textContent = t }
  function hud() {
    // coming closer puts up the plaque; arriving draws the line and hangs the cards. Venues she only flies past stay closed.
    const by = stops.map(s => Math.abs(S.y - s.y)), next = by.indexOf(Math.min(...by))
    panels.forEach(s => { const here = !trip || sections[trip.i] === s; s.classList.toggle('near', here && (trip || s === sections[next]) && by[trip ? trip.i : next] < 12); s.classList.toggle('on', here && s === sections[active]) })
    const near = by[next] < (stops[next].id === 'home' ? 3.5 : 5) ? next : -1;   // she need not stand still for a card to open
    if (near !== active || (wantFocus && !trip && near >= 0)) setActive(near)
    // the petal walks along the menu as she walks along the path
    const mid = l => l.offsetLeft + l.offsetWidth / 2, k = Math.max(1, stops.findIndex(s => s.y >= S.y)), f = Math.max(0, Math.min(1, (S.y - stops[k - 1].y) / (stops[k].y - stops[k - 1].y)))
    $('.petal').style.translate = `${mid(links[k - 1]) + (mid(links[k]) - mid(links[k - 1])) * f}px`
    pins.forEach(p => {
      const i = +p.dataset.i, s = stops[i]; v.set(s.pin[0], s.pin[1], -s.pin[2]); const d = v.distanceTo(cam.position); v.project(cam)
      const ok = S.y < Math.min(s.y - 5, 140) && (S.y < 32 || (active < 0 && S.y > stops[i - 1].y)) && v.z < 1 && Math.abs(v.x) < .93 && v.y < .72 && d > 12
      p.style.opacity = +ok; p.style.visibility = ok ? '' : 'hidden'; if (ok) p.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%) scale(${Math.max(.86, Math.min(1.1, 1.2 - d / 550)).toFixed(3)})`
    })
    place()
  }

  // at the end she waves hello, then opens that hand to one side. One by one the links pop up on her palm, float off and wander among the stars, each a little out of step with the others. The next one waits until the palm is clear; the first takes the far side of the sky and the last the near side, so none crosses another. Once they are up her other hand waves, and keeps waving.
  const HELLO = 2.6, FIRST = 1, EACH = 1.8, FLY = 2.2, SLOT = innerWidth < 901 ? [0, 1, 3, 2] : [2, 3, 1, 0], BYE = 1.6, ring = $('#contact .card'), icons = [...ring.querySelectorAll('.links li')].map(li => ({ li, t: 0, from: [0, 0] })); let met = 0, drift = 0, mid = [0, 0], sky = [0, 0], wide = 105, tall = 74
  function lay() {
    const r = ring.getBoundingClientRect(), [x, y] = W.handAt(); mid = sky = [r.x + r.width / 2, r.y + r.height / 2]; if (innerWidth < 901) { wide = 105; tall = Math.min(104, innerHeight * .15); return }
    wide = Math.min(150, innerWidth * .13); tall = 102; sky = still ? [wide + 80, innerHeight * .42] : [Math.max(wide * 1.16 + 60, x - wide - 65), Math.max(tall * 1.12 + 165, y - 115)]
  }
  addEventListener('resize', () => { if (met) requestAnimationFrame(lay) })
  function greet(close, sec) {
    met = close ? met + sec : 0; const eye = +(close && !still && met >= HELLO && icons[0].t < .6); S.gaze = (S.gaze || 0) + (eye - (S.gaze || 0)) * (1 - Math.exp(-sec * 3)); S.smile = Math.min(1, Math.max(0, (S.smile || 0) + (icons[0].t > 1 && close && !still ? sec / 1.8 : -sec))); const out = !close ? 0 : still ? icons.length : Math.floor((met - HELLO - FIRST) / EACH) + 1, s = sections.at(-1)
    if (out > 0 && !s.classList.contains('cast')) lay()
    s.classList.toggle('cast', out > 0); if (out <= 0) { icons.forEach(c => { c.t = 0; c.li.style.opacity = 0 }); return }
    if (!still && !ring.matches(':hover, :focus-within')) drift += sec
    icons.forEach((c, k) => {
      if (k >= out) return; c.t += still ? 9 : sec; if (c.t < .35 && !still) c.from = W.handAt()
      const a = drift * .06 + SLOT[k] * Math.PI / 2 + .08 * Math.sin(drift * .13 + k * 2.1), far = Math.sin(a)
      const x = sky[0] + wide * (Math.cos(a) + .1 * Math.cos(2 * a + 1)) + 6 * Math.sin(drift * .27 + k * 1.7), y = sky[1] + tall * (far + .08 * Math.sin(2 * a + .6)) + 5 * Math.sin(drift * .36 + k * 2.6)
      const f = Math.min(1, Math.max(0, (c.t - .35) / FLY)), e = f * f * f * (f * (f * 6 - 15) + 10), q = Math.min(1, c.t / .45) - 1, pop = 1 + 2.7 * q ** 3 + 1.7 * q * q
      c.li.style.opacity = Math.min(1, c.t * 6); c.li.style.zIndex = Math.round(far * 9) + 9
      c.li.style.transform = `translate(${(c.from[0] + (x - c.from[0]) * e - mid[0]).toFixed(1)}px,${(c.from[1] - 34 + (y - c.from[1] + 34) * e - 22 * Math.sin(Math.PI * e) - mid[1]).toFixed(1)}px) scale(${(pop * (1 + (.12 * far - .03) * e)).toFixed(3)})`
    })
  }

  // the card a stop has just put up
  const cardAt = i => i < 0 ? null : stops[i].card || $('.card', sections[i])
  tour = createTour({ cardAt, count: stops.length, reading, handAt: W.handAt, still, go: i => { waltz(); travel(i >= 0 ? i : Math.max(0, stops.findIndex(s => s.y > S.y)), true) } })
  $('#home .btn')?.addEventListener('click', () => { if (!plain) tour.play() })
  let last = performance.now(), slow = 0, n = 0
  const i0 = stops.findIndex(s => '#' + s.id === location.hash); if (i0 > 0) { scrollTo(0, (keys[i0 * 2][0] + DWELL / 2) * innerHeight); S.y = stops[i0].y } else scrollTo(0, 0)
  function tick(now) {
    requestAnimationFrame(tick); const sec = (now - last) / 1000, dt = Math.min(.05, sec); slow += now - last; last = now; if (plain) return
    if (++n === 40) { if (slow / n > 24 && slow / n < 400) W.ease(); n = slow = 0 }
    if (trip) { trip.t += dt / trip.d; const t = Math.min(1, trip.t), e = still ? 1 : t * t * (3 - 2 * t); scrollTo(0, trip.from + (trip.to - trip.from) * e); if (t >= 1 || still) trip = null }
    S.target = yAt(scrollY / innerHeight)
    const l = S.look; l.x += ((l.tx || 0) - l.x) * .05; l.y += ((l.ty || 0) - l.y) * .05
    const close = stops.at(-1).y - S.y < 1.5, ease = 1 - Math.exp(-dt * 3)
    S.turn += ((close || reading() ? Math.PI - .1 : ['experience', 'parttime'].includes(stops[active]?.id) ? .5 : 0) - S.turn) * ease; const hi = close && !still, aim = (k, on) => { S[k] = (S[k] || 0) + (on - (S[k] || 0)) * ease }; aim('wave', +(hi && met < HELLO)); aim('bye', +(hi && icons.at(-1).t > BYE)); S.show = (S.show || 0) + (+(hi && met >= HELLO) - (S.show || 0)) * (1 - Math.exp(-dt * 2.4))
    frame(dt, now / 1000, still); hud(); tour.step(Math.min(.25, sec), active, !!trip); greet(close, Math.min(.1, sec))
  }
  setActive(i0 > 0 ? i0 : 0); requestAnimationFrame(tick); body.classList.remove('loading')
  if (import.meta.env.DEV) window.W = W
}

// ---- the opening plays while the village loads; the page starts behind the dust as she turns into it
import('./world.js').then(({ createWorld }) => createWorld($('#world'), () => {}))
  .then(async W => { const y = stops.find(s => '#' + s.id === location.hash)?.y; if (y > 50) await (y > 100 ? W.ready : W.forest); await setOff(); start(W) })
  .catch(err => { console.error(err); fade(); body.classList.remove('loading'); setPlain(true); $('#plain').hidden = true })
