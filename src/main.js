import { site, venues } from './content.js'
import { icon, books, cardHTML, headHTML, esc, where } from './cards.js'
import { openBook, reading } from './book.js'
import { toggleMusic, placeMusic } from './music.js'
import { createTour } from './tour.js'
import { beat, setOff, fade, opening, since, carry } from './opening.js'
import { glint } from './glint.js'

// where along the path (metres) each venue sits, and where its signpost floats. Seen from Home the signposts wind up and away in the order of the walk: Education near and low, each next one farther, smaller and a wider step higher, Contact the farthest. One that is `part` of another shares its place in the menu and has no signpost.
const WHERE = {
  home: { y: 0 }, about: { y: 47.5, pin: [14.6, 4.5, 55] }, university: { y: 64, part: 'about', }, extracurricular: { at: [77.2, 85.2, 93.2, 101.2, 109.2, 117.2, 125.2, 134.2, 137, 139.4, 146.6, 149.2, 156.2, 158.8, 161.9, 164.4], pin: [-16.3, 12.2, 105] }, projects: { y: [182, 211.4], room: 7, pin: [35, 25.9, 150] },
  awards: { y: [220.3, 226], together: true, pin: [-33.5, 48.3, 210] }, experience: { y: 260, pin: [43.5, 81.2, 280] }, parttime: { y: 270, part: 'experience' }, contact: { y: 304, pin: [-7.8, 127.5, 360] },
}
// a place with a stretch of path instead of a point shows its cards one after another along it, each at a stop of its own. `room` keeps places for that many cards, so one added later takes the free place at the end and the rest stay put. `at` lists the stops one by one: each contest and each event hosted or chaired has a lamp post of its own, on the side of its card (the lamps stand at 79, 87, 95 ... 127 and 136 m, left and right in turn, then in pairs on the bridge, the right one of each first). Inside the gate the lamps of the court are for the positions held alone, the right ones for the first, the left ones for the second; both have come before she passes the first pair, so she never leaves a dark lamp behind.
// Cards of one group share a panel and a heading: each stop adds its card to those already up, so the last one shows them all (`host` is the panel, `step` the card). `together` does the same for all cards of a place
const stops = venues.flatMap(v => {
  const w = WHERE[v.id]; if (!w.at && !Array.isArray(w.y)) return { ...v, ...w }
  const [a, b] = w.y || [w.at[0], w.at.at(-1)], n = Math.max(v.cards.length, w.room || 0)
  return v.cards.map((c, i) => { const all = c.group ? v.cards.filter(x => x.group === c.group) : w.together ? v.cards : [c], step = all.indexOf(c), id = k => k ? `${v.id}-${k + 1}` : v.id; return { ...v, ...(i ? { id: id(i), part: v.id } : w), y: w.at?.[i] ?? (n > 1 ? a + (b - a) * i / (n - 1) : (a + b) / 2), name: c.short || c.title, cards: all, step, host: id(i - step), last: step === all.length - 1,
    ...(c.group && { heading: { title: c.group }, lead: true, only: all.length === 1 }) } })
})
// a place in two parts, such as school and university, works as a group too: the first card stays up beside the second. `tag` is what the bar at the bottom calls each part, as the heading already names the place
stops.forEach((s, i) => { const a = stops[i - 1]; if (s.part && s.part === a?.id && !a.host && !s.host) { const cards = [...a.cards, ...s.cards]; Object.assign(a, { cards, step: 0, host: a.id }); Object.assign(s, { cards, step: 1, host: a.id }) } })
// a refresh starts over from the opening and Home; a link to a place, such as /#projects, still opens there
history.scrollRestoration = 'manual'
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && location.hash) history.replaceState(null, '', location.pathname + location.search)
const $ = (s, r = document) => r.querySelector(s), body = document.body
$('.logo').textContent = site.name;
$('nav').innerHTML = stops.filter(s => !s.part).map(s => `<a href="#${s.id}">${icon(s.id)}<span>${esc(s.menu)}</span></a>`).join('') + '<i class="petal" aria-hidden="true"></i>'
$('#links').innerHTML = [['cv', 'Download CV', site.cv], ['linkedin', 'LinkedIn', site.linkedin], ['github', 'GitHub', site.github], ['mail', 'Email', site.email && 'mailto:' + site.email]]
  .filter(l => l[2]).map(([i, t, u]) => `<a class="round" href="${esc(u)}" ${where(u)} aria-label="${t}" title="${t}">${icon(i)}</a>`).join('')
// the projects come down the page like steps: the first card stands at the top, each next one lower, the last at the bottom. A step stays free for each card still to come (`room`)
const ladder = stops.filter(s => (s.part || s.id) === 'projects'), climb = s => { const i = ladder.indexOf(s); return i < 0 ? '' : ` data-climb style="--up:${(1 - i / Math.max(1, ladder.length - 1, (WHERE.projects.room || 0) - 1)).toFixed(3)}"` }
$('#sections').innerHTML = stops.filter(s => !s.step).map(s => `<section id="${s.id}"${climb(s)} tabindex="-1" aria-label="${esc(s.menu)}"${s.heading ? ` class="hung${s.cards.length < 2 && s.id !== 'contact' ? ' solo' : ''}${s.part && !s.lead ? ' part' : ''}${s.only ? ' only' : ''}${s.heading.title === (stops.find(t => t.id === s.part) || s).menu ? ' named' : ''}${s.step === 0 && s.cards.length > 1 ? ' steps' : ''}"` : ''}>${headHTML(s.heading)}<div class="cols">${['left', 'right'].map(side => `<div class="col ${side}">${s.cards.map((c, i) => (c.side === 'right' ? 'right' : 'left') === side ? cardHTML(c, i, s) : '').join('')}</div>`).join('')}</div></section>`).join('')
// beside "Follow my journey", in words, the way to everything on one page
{ const go = $('#home .btn'), row = document.createElement('div'); if (go) { row.className = 'ways'; go.replaceWith(row); row.append(go); go.insertAdjacentHTML('afterbegin', icon('wand')); row.insertAdjacentHTML('beforeend', `<button type="button" id="quick">${icon('page')}Quick view</button>`)
  row.insertAdjacentHTML('afterend', `<div class="reach">${$('#links').innerHTML}</div>`) } }      // on wide screens the four links stand in a row under them, and the top bar's come up later, with the menu
const sections = stops.map(s => $('#' + (s.host || s.id))), panels = [...new Set(sections)], links = stops.map(s => $(`nav a[href="#${s.part || s.id}"]`))
let world = null
// cards arrive one by one, a row at a time: left, right, left, right
panels.forEach(s => s.querySelectorAll('.col').forEach((c, side) => [...c.children].forEach((card, row) => card.style.setProperty('--i', row * 2 + side))))
// in a group they arrive in the order of the walk
stops.forEach((s, i) => { if (s.host && s.cards.length > 1) (s.card = sections[i].querySelectorAll(`.col.${s.cards[s.step].side === 'right' ? 'right' : 'left'} .card`)[s.cards.slice(0, s.step).filter(c => (c.side === 'right') === (s.cards[s.step].side === 'right')).length]).style.setProperty('--i', s.step) })
// on phones the cards are swiped sideways; the plaque says which one this is
for (const s of panels) { const row = $('.cols', s), n = s.querySelectorAll('.card').length, el = $('.nth', s); if (el && n > 1) (row.onscroll = row.onscrollend = () => { const c = [...row.querySelectorAll('.card')].filter(x => x.offsetWidth).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left), m = row.getBoundingClientRect().left + row.clientWidth / 2, off = x => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - m) }; el.textContent = `${Math.max(1, c.indexOf(c.toSorted((a, b) => off(a) - off(b))[0]) + 1)} of ${n}` })() }
document.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => { if (!plain) trip = null; openBook(books[b.dataset.book], b, plain ? null : world, !plain && tour?.playing()) } })      // if she had just set off, she stops for the book

// fetch and unpack the books' photos in the background, one at a time, so none is still arriving when its page turns
const ready = []; setTimeout(async () => { for (const f of new Set(books.flatMap(b => b.pages.map(p => p.photo)).filter(Boolean))) { const i = new Image(); i.src = '/photos/' + f; ready.push(i); await i.decode().catch(() => {}) } }, 1500)

// ---- the waltz starts with "Follow my journey", or when the fairy sets off by herself, unless the visitor turned music off before; the button in the header works at any time
const music = $('#music'), kept = v => { try { return v ? localStorage.setItem('music', v) : localStorage.getItem('music') } catch { return null } }
// Home and Contact have no controls until there has been music to stop; then one small button in the corner, the twin of the one below
const hush = music.cloneNode(true); hush.id = 'hush'; $('#dock').after(hush); hush.onclick = () => music.click()
const setMusic = on => { for (const b of [music, hush]) { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Stop music' : 'Play music') } if (on) body.classList.add('heard'); toggleMusic(on) }
music.onclick = () => { const on = music.getAttribute('aria-pressed') !== 'true'; kept(on ? 'on' : 'off'); setMusic(on) }
const waltz = () => { if (kept() !== 'off' && music.getAttribute('aria-pressed') !== 'true') setMusic(true) }
$('#home .btn')?.addEventListener('click', () => { if (!plain || world) waltz() })

// ---- scroll <-> path. Each stop gets a plateau, so a panel holds still while it is read; a finished group holds a little longer.
const DWELL = .8, keys = []; { let s = 0; stops.forEach((p, i) => { if (i) s += (p.name && p.part ? .15 : .5) + (p.y - stops[i - 1].y) * .034; keys.push([s, p.y]); s += DWELL + (p.last && p.step ? .5 : 0); keys.push([s, p.y]) }) }
const LEN = keys.at(-1)[0]
$('#spacer').style.height = `${(LEN + 1) * 100}vh`
const yAt = s => { const i = keys.findIndex(k => k[0] >= s); if (i <= 0) return i ? keys.at(-1)[1] : 0; const [a, ya] = keys[i - 1], [b, yb] = keys[i]; return ya + (yb - ya) * (s - a) / (b - a) }
let tour = null, active = 0, trip = null, plain = false, wantFocus = false
// on tour (`own`) she takes her time over a long stretch, and leaves the focus alone
const travel = (i, own) => {
  if (plain) return sections[i].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  const to = (keys[i * 2][0] + DWELL / 2) * innerHeight, from = scrollY, gap = Math.abs(stops[i].y - yAt(from / innerHeight)); if (!own) wantFocus = true
  trip = { i, from, to, own, t: 0, d: own ? Math.min(6, 1 + gap / 9) : Math.min(6, 1 + Math.abs(to - from) / innerHeight * .75) }
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const i = stops.findIndex(s => s.id === a.hash.slice(1)); if (i >= 0) travel(i) })
// a little gold dust round a contact link when it is clicked. It only moves while the page is in view, so a visitor sent to another tab still sees it on coming back
function puff(el, done) {
  const bits = Array.from({ length: 16 }, (_, i) => { const g = glint(), a = i / 16 * 6.283 + Math.random() * .4; g.className = 'puff'; document.body.append(g); return { g, a, d: 26 + Math.random() * 34, s: .28 + Math.random() * .34, w: Math.random() * .18 } }); let t = 0, last = performance.now()
  requestAnimationFrame(function step(now) {
    t += Math.min(.05, Math.max(0, now - last) / 1000) / 1.3; last = now; const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2
    for (const b of bits) { const k = Math.max(0, Math.min(1, (t - b.w) / (1 - b.w))), far = r.width * .42 + b.d * (1 - (1 - k) ** 3); b.g.style.opacity = k > 0 ? Math.min(1, k * 8) * (1 - k * k) : 0; b.g.style.transform = `translate(${(x + Math.cos(b.a) * far).toFixed(1)}px,${(y + Math.sin(b.a) * far + 16 * k * k).toFixed(1)}px) translate(-50%,-50%) scale(${b.s.toFixed(2)})` }
    if (t < 1) requestAnimationFrame(step); else { bits.forEach(b => b.g.remove()); done() }
  })
}
// an icon turns gold when clicked and stays so for a moment; if the click opened another tab, until just after the visitor is back
document.addEventListener('click', e => {
  const b = e.target.closest('.round, .card .marked a'); if (!b) return; b.classList.add('lit'); clearTimeout(b.unlit)
  if (!b.matches('.round') && !matchMedia('(prefers-reduced-motion: reduce)').matches) return puff(b.querySelector('svg'), () => { clearTimeout(b.unlit); b.unlit = setTimeout(() => b.classList.remove('lit'), 700) })      // gold for as long as the dust, and a little after
  const off = () => { if (document.hidden) document.addEventListener('visibilitychange', () => { b.unlit = setTimeout(off, 900) }, { once: true }); else b.classList.remove('lit') }; b.unlit = setTimeout(off, 900)
})
// a wheel tick right after the click is leftover momentum, not a change of mind
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { if (ev !== 'wheel' || trip?.own || trip?.t * trip?.d > .6) trip = null }, { passive: true })

$('#plain').innerHTML = `${icon('page')}<span class="sr">Quick view</span>`; $('#plain').title = 'Quick view'
// at the end of the journey its twin waits in the corner, beside the music's, and opens the page from the top
const skim = $('#plain').cloneNode(true); skim.id = 'skim'; $('#dock').after(skim)

// on a wide screen the cards of a group stand in the scene, placed from where she is on the path: the next one is far ahead and grows as she nears it; one she has passed eases back to the side of the path and is left there
const deep = () => !plain && innerWidth > 900 && !matchMedia('(prefers-reduced-motion: reduce)').matches
// Before she leaves a group, all its cards come forward together: LAST seconds after she stops at the last one, or as soon as she moves on from it. The tour stays ALL seconds longer there.
const LAST = 1.6, ALL = 3.6, ends = i => !!stops[i]?.card && stops[i + 1]?.host !== stops[i].host, face = { sec: null, t: 0, open: 0, at: 0 }
function stand(sec, y) {
  const now = performance.now(), dt = Math.min(.1, (now - face.at) / 1000), end = stops[sections.lastIndexOf(sec)].y; face.at = now; if (face.sec !== sec) Object.assign(face, { sec, t: 0, open: 0 })
  face.t = y > end - .6 ? face.t + dt : 0; face.open += (+(face.t > LAST || y > end + .3) - face.open) * (1 - Math.exp(-dt * 2.4))
  const on = deep(), lim = x => Math.max(0, Math.min(1, x)); sec.classList.toggle('deep', on); if (!on) return
  stops.forEach((s, i) => {
    if (sections[i] !== sec || !s.card) return
    const prev = s.step ? s.y - stops[i - 1].y : 0, next = s.last || stops[i + 1]?.host !== s.host ? 0 : stops[i + 1].y - s.y, near = s.step ? lim(1 - (s.y - y - .3) / (Math.min(prev * .85, 11) - .3)) : 1, t = next ? lim((y - s.y - next * .08) / (next * .84)) : 0, st = s.card.style
    s.card.classList.toggle('up', near > 0); s.card.classList.toggle('past', t > .01)
    st.setProperty('--far', (1 / (1 + (1 - near) * 7)).toFixed(4)); st.setProperty('--seen', lim(near * 3).toFixed(3)); st.setProperty('--by', (t * t * (3 - 2 * t) * (1 - face.open)).toFixed(4))
  })
}
// a column that has room for all its cards need not scroll, so a card can fly in from outside it
const fit = s => s.querySelectorAll('.col').forEach(c => c.classList.toggle('fits', [...c.children].reduce((h, x) => h + x.offsetHeight + parseFloat(getComputedStyle(x).marginTop), parseFloat(getComputedStyle(c).rowGap) * (c.children.length - 1) || 0) <= c.clientHeight - 58))
addEventListener('resize', () => { if (active >= 0 && stops[active].card) fit(sections[active]) })
function setActive(i) {
  active = i; body.dataset.stop = i < 0 ? '' : stops[i].id
  panels.forEach(s => { s.inert = !plain && s !== sections[i] })
  // a group's cards stay up behind her; the newest is brought into view where they don't all fit
  if (i >= 0 && stops[i].card) {
    if (!deep()) stops.forEach((s, j) => { if (s.card && sections[j] === sections[i]) { s.card.classList.toggle('up', s.step <= stops[i].step); s.card.classList.toggle('past', s.step < stops[i].step) } }); fit(sections[i])
    const { card } = stops[i], row = $('.cols', sections[i]), col = card.parentElement
    if (!plain) { if (innerWidth < 901) { row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' }); row.onscroll?.() } else col.scrollTo({ top: card.offsetTop + card.offsetHeight + 30 - col.clientHeight, behavior: 'smooth' }) }
  }
  links.forEach(l => l === links[i] ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current'))
  if (wantFocus && i >= 0 && !trip) { wantFocus = false; sections[i].focus({ preventScroll: true }) }
}
// quick view: the menu follows the section under the header, and the last one counts once the end is reached
const rowOf = s => $('.card', s).getBoundingClientRect().top, firstInRow = s => s && panels.find(o => Math.abs(rowOf(o) - rowOf(s)) < 3)      // two single cards share a row
// Contact holds the same four links as the top bar, so those dissolve little by little on the way there, and come back the same way. k: 0 = there, 1 = gone
const melt = (k, el = $('#links')) => { k = Math.max(0, Math.min(1, k)); const o = (1 - k * k * (3 - 2 * k)).toFixed(3), st = el.style; if (st.opacity !== o) { st.opacity = o; st.visibility = +o < .02 ? 'hidden' : ''; if (el.localName === 'nav') { el.parentNode.style.setProperty('--pane', o); const d = $('#dock').style; d.setProperty('--pane', o); d.pointerEvents = +o < .02 ? 'none' : '' } } }      // the bar's glass, and the buttons below, come and go with the menu
const onPage = () => { if (!plain) return; melt(0, $('nav')); melt(0, $('.logo')); melt((innerHeight * .95 - sections.at(-1).getBoundingClientRect().top) / (innerHeight * .4)); const end = scrollY + innerHeight > document.documentElement.scrollHeight - 60, i = end ? stops.length - 1 : Math.max(0, sections.indexOf(firstInRow(panels.findLast(s => s.getBoundingClientRect().top < innerHeight * .4)))); if (i !== active) setActive(i) }
addEventListener('scroll', onPage, { passive: true })

// quick view is only a page to scroll: no music and no controls. "Follow my journey" at its top leads back into the story
function setPlain(on) {
  plain = on; trip = null; body.classList.toggle('plain', on); if (on && music.getAttribute('aria-pressed') === 'true') setMusic(false)
  panels.forEach(s => { s.inert = !on && s !== sections[active] })
  if (on) { sections[Math.max(0, active)].scrollIntoView(); onPage() } else {   // back in the story she already stands where the visitor was reading, with the card up: the page was shorter than the path, so flying there would start from a wrong place
    const i = Math.max(0, active); scrollTo({ top: (keys[i * 2][0] + DWELL / 2) * innerHeight, behavior: 'instant' }); if (world) { world.S.y = world.S.target = stops[i].y; world.S.speed = 0 } wantFocus = true; setActive(i)
  }
}

function start(W) {
  const { S, at, cam, frame } = W; world = W
  for (const b of [$('#plain'), $('#quick')]) b?.addEventListener('click', () => { setPlain(true); sections[Math.max(0, active)].focus({ preventScroll: true }) })
  skim.onclick = () => { setPlain(true); scrollTo({ top: 0, behavior: 'instant' }); setActive(0); sections[0].focus({ preventScroll: true }) }
  $('#pins').innerHTML = stops.map((s, i) => s.pin && `<button data-i="${i}"><span class="glass">${icon(s.id)}<b>${esc(s.menu)}</b></span></button>`).filter(Boolean).join('')
  const pins = [...document.querySelectorAll('#pins button')]; pins.forEach(p => { p.onclick = () => travel(+p.dataset.i) })
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { S.look.tx = e.clientX / innerWidth * 2 - 1; S.look.ty = e.clientY / innerHeight * 2 - 1 } })
  const v = cam.position.clone(), still = matchMedia('(prefers-reduced-motion: reduce)').matches

  function place() {
  }
  function hud() {
    // coming closer puts up the plaque; arriving draws the line and hangs the cards. Venues she only flies past stay closed.
    const by = stops.map(s => Math.abs(S.y - s.y)), next = by.indexOf(Math.min(...by))
    // between two stops of one group its panel stays: the cards already up wait there while she flies on to the next
    const from = stops.findIndex((s, i) => s.host && stops[i + 1]?.host === s.host && S.y >= s.y && S.y <= stops[i + 1].y), held = from >= 0 && $(".card.up", sections[from]) ? sections[from] : null
    panels.forEach(s => { const here = !trip || sections[trip.i] === s; s.classList.toggle('near', here && (s === held || (trip || s === sections[next]) && by[trip ? trip.i : next] < 12)); s.classList.toggle('on', here && (s === sections[active] || s === held)) })
    const near = by[next] < (stops[next].id === 'home' ? 3.5 : 5) ? next : -1;   // she need not stand still for a card to open
    if (near !== active || (wantFocus && !trip && near >= 0)) setActive(near)
    { const s = held || (active >= 0 && stops[active].card ? sections[active] : null); if (s) stand(s, S.y) }
    // at Home the signposts name the same places as the menu, so on wide screens, where they stand, the menu only comes up once they have faded (at 13 m, see pins below)
    { const early = innerWidth > 900 ? 1 - (S.y - 15) / 16 : 0, end = stops.at(-1).y, way = end - stops.at(-2).y; melt(early, $('nav')); melt(early, $('.logo')); melt(Math.max(early, (S.y - end + way * .8) / (way * .65))) }
    // the petal walks along the menu as she walks along the path
    const mid = l => l.offsetLeft + l.offsetWidth / 2, k = Math.max(1, stops.findIndex(s => s.y >= S.y)), f = Math.max(0, Math.min(1, (S.y - stops[k - 1].y) / (stops[k].y - stops[k - 1].y)))
    $('.petal').style.translate = `${mid(links[k - 1]) + (mid(links[k]) - mid(links[k - 1])) * f}px`
    pins.forEach(p => {
      const i = +p.dataset.i, s = stops[i]; v.set(s.pin[0], s.pin[1], -s.pin[2]); const d = v.distanceTo(cam.position); v.project(cam)
      const seen = Math.max(0, Math.min(1, (13 - S.y) / 10)), ok = seen > 0 && v.z < 1 && Math.abs(v.x) < .93 && v.y < .9 && d > 12
      p.style.opacity = ok ? seen.toFixed(3) : 0; p.style.visibility = ok ? '' : 'hidden'; if (ok) p.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%) scale(${Math.max(.8, Math.min(1.12, 1.17 - d / 900)).toFixed(3)})`
    })
    place()
  }

  // at the end she waves hello with her left hand and holds her wand out with the right. She lifts it once and lets it sway slowly down; dust trickles from its star all the way, and one after another the links come out of it, each drawing its own sprinkles along. Each sets off the way her arm points just then and bends on down with the sway, so they open like a fan: the first up, the next ones outwards, the last low and then slowly up. All end in the sky, where they drift with the stars, far enough apart never to touch, and shed a few sprinkles of their own. Once they are up her left hand waves again, and keeps waving.
  const HELLO = 2.6, FIRST = 2.9, SWING = 2.7, EACH = 2.3, FLY = 5.4, BYE = 2.6, ring = $('#contact .card'), icons = [...ring.querySelectorAll('.links li')].map(li => ({ li, t: 0, from: [0, 0], by: [0, 0], to: [0, 0], at: [0, 0], dust: 0 })); let met = 0, drift = 0, mid = [0, 0]
  function lay() {
    const r = ring.getBoundingClientRect(), w = innerWidth, h = innerHeight; mid = [r.x + r.width / 2, r.y + r.height / 2]
    // the fan, on a wide screen measured from her in the middle, on a phone below her
    const fan = w < 901 && h > w ? (h < 720 ? [[.845, .54], [.69, .752], [.31, .76], [.155, .55]] : [[.845, .575], [.69, .765], [.31, .775], [.155, .585]]).map(([x, y]) => [x * w, y * h]) : w < 901 ? [[.79, .455], [.68, .665], [.32, .675], [.19, .465]].map(([x, y]) => [x * w, y * h]) : [[.42, .235], [.68, .22], [.575, .43], [.38, .475]].map(([x, y], k) => [Math.max(66, w / 2 - (k ? x * h : Math.max(x * h, 262))), Math.max(132, y * h)])
    icons.forEach((c, k) => { c.to = fan[k % 4] })
  }
  addEventListener('resize', () => { if (met) requestAnimationFrame(lay) })
  // a link's way: from the star, out along her arm (from her shoulder through the star), then over to its place. The second keeps low until it is past the first; on a phone the first goes wide and the others straight down.
  const aimed = c => {
    const [x, y] = c.from = W.handAt(), [X, Y] = c.to, k = icons.indexOf(c); if (innerWidth < 901) { c.by = k ? [x + (X - x) * .1, y + (Y - y) * .95] : [x + (X - x) * .8, y + (Y - y) * .2]; return }
    const dx = x - innerWidth / 2 + .05 * innerHeight, dy = k === 1 ? -.35 * dx : y - innerHeight * .54, l = Math.hypot(dx, dy) || 1, far = (k ? .55 : .3) * Math.hypot(X - x, Y - y); c.by = [x + dx / l * far, y + dy / l * far]
  }
  // then the heading points the way: now and then a few grains of dust leave the end of "Be a part of my journey", drift over in one loose curve and are taken in by the star on the mountain
  const motes = Array.from({ length: 11 }, () => { const g = glint(); g.className = 'puff'; document.body.append(g); return g }); let call = 0
  function beckon(on, sec) {
    const LOOP = 11, LONG = 4.6, top = on && W.summit(), ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
    if (!top) { if (call) { call = 0; for (const g of motes) g.style.opacity = 0 } return }
    call += sec; const t = call % LOOP, r = $('#contact .plaque').getBoundingClientRect(), x = r.right - 16, y = r.top + r.height * .55, [X, Y] = top, bx = x + (X - x) * .45, by = Math.max(r.bottom + 26, y + (Y - y) * .5 + 60)
    motes.forEach((g, j) => { const f = (t - j * .19) / LONG, e = ease(f), a = Math.sin(j * 7.3 + call * .9) * (4 + j * .9) * Math.sin(Math.PI * e), q = 1 - e; g.style.opacity = f <= 0 || f >= 1 ? 0 : (Math.min(1, f * 6, (1 - f) * 5) * (.80 - .045 * j)).toFixed(3)
      g.style.transform = `translate(${(q * q * x + 2 * q * e * bx + e * e * X + a).toFixed(1)}px,${(q * q * y + 2 * q * e * by + e * e * Y + a * .7).toFixed(1)}px) translate(-50%,-50%) scale(${((j ? .15 + .09 * (j * 5 % 3) : .42) * (1 - .35 * e)).toFixed(3)})` })
    S.flare = ease((t - LONG * .82) / 1) * (1 - ease((t - LONG - 1.6) / 2.6))
  }
  function greet(close, sec) {
    met = close ? met + sec : 0; const eye = +(close && !still && met >= HELLO && icons.at(-1).t < 1.8); S.gaze = (S.gaze || 0) + (eye - (S.gaze || 0)) * (1 - Math.exp(-sec * 3)); S.smile = Math.min(1, Math.max(0, (S.smile || 0) + (icons[0].t > 1 && close && !still ? sec / 1.8 : -sec))); const out = !close ? 0 : still ? icons.length : Math.floor((met - HELLO - FIRST) / EACH) + 1, s = sections.at(-1)
    // the one sway of her wand (world.js) runs on in seconds from its lift; the first link leaves as it starts down, SWING seconds in. Each link's own dust starts a little before it does and thins out on the way (wand.js).
    const live = close && !still, ago = met - HELLO - FIRST + SWING, sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }; if (live && ago > 0) S.sweep = ago; else if (!(S.show > .02)) S.sweep = 0
    S.spray = live ? .16 * sm((ago - 1.2) / 1.6) * (1 - sm((ago - SWING - EACH * 3 - 1.2) / 2)) : 0; S.guests = icons; icons.forEach((c, k) => { const t = ago - SWING - EACH * k + .5; c.dust = live ? sm(t / .8) * (1 - sm((t - 1.4) / 2)) + .07 * sm((c.t - 4) / 2) : 0; c.near = c.t > 4; if (live && c.t < .1) c.at = W.handAt() })
    // with every link that sets off, a quarter of the lanterns on the mountain come alight, from the valley upwards, and the star on its top grows with them (trail.js)
    S.lamps = close ? icons.reduce((n, c, k) => n + (k < out ? still ? 1 : sm((c.t - .2) / 2.1) : 0), 0) / icons.length : 0; beckon(live && icons.at(-1).t > FLY + .6 && !reading(), sec)
    if (out > 0 && !s.classList.contains('cast')) lay()
    s.classList.toggle('cast', out > 0); if (out <= 0) { icons.forEach(c => { c.t = 0; c.li.style.opacity = 0 }); return }
    if (!still && !ring.matches(':hover, :focus-within')) drift += sec
    icons.forEach((c, k) => {
      if (k >= out) return; if (c.t < .1 && !still) aimed(c); c.t += still ? 9 : sec
      const x = c.to[0] + Math.min(13, innerWidth / 105) * Math.sin(drift * .26 + k * 1.7), y = c.to[1] + 9 * Math.sin(drift * .34 + k * 2.6)
      const f = Math.min(1, Math.max(0, (c.t - .05) / FLY)), e = sm(1 - (1 - f) ** 1.7), g = sm(c.t / 2.6)      // it leaves softly and arrives softly
      const p = (1 - e) ** 2, q = 2 * e * (1 - e), X = p * c.from[0] + q * c.by[0] + e * e * x, Y = p * c.from[1] + q * c.by[1] + e * e * y; c.at = [X, Y]
      c.li.style.opacity = still ? 1 : sm(c.t / .9); c.li.style.setProperty('--name', still ? 1 : sm((c.t - 2.6) / 1.2)); c.li.style.zIndex = 9 + k
      c.li.style.transform = `translate(${(X - mid[0]).toFixed(1)}px,${(Y - mid[1]).toFixed(1)}px) scale(${((.12 + .96 * g) * (1 - .1 * e)).toFixed(3)})`      // tiny in the dust, full size once apart, and a touch smaller again as it goes
    })
  }

  // the card a stop has just put up
  const cardAt = i => i < 0 ? null : stops[i].card || $('.card', sections[i])
  tour = createTour({ cardAt, linger: i => ends(i) && deep() ? ALL : 0, count: stops.length, reading, handAt: W.handAt, still, go: i => { waltz(); travel(i >= 0 ? i : Math.max(0, stops.findIndex(s => s.y > S.y)), true) } })
  $('#home .btn')?.addEventListener('click', () => { if (plain) { active = 0; setPlain(false) } tour.play() })      // from quick view too: back to Home in the village, and off she flies
  let last = performance.now(), slow = 0, n = 0; if (!still && !plain && !(stops.findIndex(s => '#' + s.id === location.hash) > 0)) { S.arrive = 0; S.solo = carry }      // she lands at Home
  const i0 = stops.findIndex(s => '#' + s.id === location.hash); if (i0 > 0) { scrollTo(0, (keys[i0 * 2][0] + DWELL / 2) * innerHeight); S.y = stops[i0].y } else scrollTo(0, 0)
  function tick(now) {
    requestAnimationFrame(tick); const sec = (now - last) / 1000, dt = Math.min(.05, sec); slow += now - last; last = now; if (opening()) beat(now); if (plain) return
    if (opening() || S.arrive < 8) n = slow = 0      // never while she comes down: a change of sharpness would show as a jump
    else if (++n === 40) { if (slow / n > 24 && slow / n < 400) W.ease(); n = slow = 0 }
    if (trip) { trip.t += dt / trip.d; const t = Math.min(1, trip.t), e = still ? 1 : t * t * (3 - 2 * t); scrollTo(0, trip.from + (trip.to - trip.from) * e); if (t >= 1 || still) trip = null }
    S.target = yAt(scrollY / innerHeight); if (opening() && since() >= 0 && S.arrive < 8) S.arrive = since() - dt      // both fairies keep the very same time (the frame adds dt again): a clock of her own would run unevenly beside it, and she would tremble
    const l = S.look; l.x += ((l.tx || 0) - l.x) * .05; l.y += ((l.ty || 0) - l.y) * .05
    const close = stops.at(-1).y - S.y < 1.5, ease = 1 - Math.exp(-dt * 3)
    S.turn += ((close || reading() ? Math.PI - .1 : ({ experience: .5, parttime: -.6 }[stops[active]?.id] || 0)) - S.turn) * ease; const hi = close && !still, aim = (k, on) => { S[k] = (S[k] || 0) + (on - (S[k] || 0)) * ease }; aim('wave', +(hi && met < HELLO)); aim('bye', +(hi && icons.at(-1).t > BYE)); S.show = (S.show || 0) + (+(hi && met >= HELLO) - (S.show || 0)) * (1 - Math.exp(-dt * 2.4))
    frame(dt, now / 1000, still); placeMusic(S.y); hud(); tour.step(Math.min(.25, sec), active, !!trip); greet(close, Math.min(.1, sec))
  }
  { const k = innerWidth > 900 && i0 <= 0 ? 1 : 0; melt(k, $('nav')); melt(k, $('.logo')); melt(k) } setActive(i0 > 0 ? i0 : 0); requestAnimationFrame(tick); body.classList.remove('loading')
  if (import.meta.env.DEV) window.W = W
}

// ---- the opening plays while the village loads; the village comes up out of the night while she glides down to it
import('./world.js').then(({ createWorld }) => createWorld($('#world'), () => {}))
  .then(async W => { const y = stops.find(s => '#' + s.id === location.hash)?.y; if (y > 50) await (y > 100 ? W.ready : W.forest); await W.warm(y); await setOff(); W.begin(); start(W) })
  .catch(err => { console.error(err); fade(); body.classList.remove('loading'); setPlain(true); $('#plain').hidden = true })
