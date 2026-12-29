// The tour: left alone, the fairy flies on by herself, waiting at each stop, a second and a half at a short card and up to four and a half at a long one.
// At Home she stays far longer, so there is time to read and to press the button; after a while the star flies to that button too.
// Scrolling, touching or reading a book holds her back; the button in the header stops her altogether.
// At a card with a book a star flies from her hand to the book's button, which bursts into glints and glows for as long as she is there.
import { icon } from './cards.js'
import { glint } from './glint.js'
import { opening } from './opening.js'

const $ = s => document.querySelector(s), clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const HOME = 15, HINT = 4      // seconds: before she leaves Home by herself, and before the star points out the button there
const LOST = 1.5, WAIT = .1, FLY = .75, BURST = .6   // seconds: before she goes on when left between two stops; then the star's start, flight and burst

export function createTour({ cardAt, linger, count, go, reading, handAt, still }) {
  const btn = $('#tour'), star = $('#star'), glints = Array.from({ length: 18 }, () => star.appendChild(glint()))
  let on = !still, waited = 0, lastY = scrollY, lastStop = 0, lit = null, since = 0, from = [0, 0], shown = -1, home = 0
  const start = $('#home .btn'), need = i => { if (i === 0) return HOME; const c = cardAt(i); return c ? clamp(1.6 + (c.textContent.trim().split(/\s+/).length - 12) * .07, 1.6, 4.5) + linger(i) + (c.querySelector('.tome[data-book="0"]') ? 2 : 0) : LOST }      // two seconds more at the very first book, to read its tag
  const label = () => { const t = on ? 'Pause the journey' : 'Play the journey'; btn.innerHTML = `<svg class="ring" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="19.5" pathLength="1"/></svg>${icon(on ? 'pause' : 'play')}`; btn.title = t; btn.setAttribute('aria-label', t) }
  const set = v => { on = v; shown = -1; label() }
  btn.hidden = false; label()
  btn.onclick = () => { set(!on); if (on) { if (lastStop === count - 1) { waited = 0; go(0) } else waited = 99 } }
  // a hand on the page starts the wait afresh; a mouse moving over a card asks for a few seconds more
  const fresh = () => { waited = 0 }, more = n => { waited = Math.min(waited, Math.max(0, need(lastStop) - n)) }
  for (const ev of ['wheel', 'touchstart', 'touchmove']) addEventListener(ev, e => { if (!btn.contains(e.target)) fresh() }, { passive: true })
  addEventListener('keydown', e => { if (!btn.contains(e.target)) more(8) })
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && e.target.closest?.('.card')) more(4) }, { passive: true })

  // the first glint leads, the next ones trail behind it; all of them burst out of the button as it lands
  const place = (g, x, y, size, a) => { g.style.opacity = a.toFixed(2); g.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${(size / 64).toFixed(3)})` }
  function light(tome, sec) {
    if (tome !== lit) { lit?.classList.remove('lit'); lit = tome; since = 0; star.classList.remove('on') }
    if (!lit) return
    since += sec; const t = since - WAIT; if (still || t >= FLY) lit.classList.add('lit')
    if (t <= 0) { from = handAt(); return }
    const on = !still && t < FLY + BURST; star.classList.toggle('on', on); if (!on) return
    const r = lit.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, b = (t - FLY) / BURST, seed = j => Math.sin(j * 12.9) * .5 + .5
    glints.forEach((g, j) => {
      if (b >= 0) { const a = j / glints.length * 6.283 + seed(j), d = (1 - (1 - b) ** 3) * (34 + 46 * seed(j + 3)); return place(g, x + Math.cos(a) * d, y + Math.sin(a) * d + 14 * b * b, 20 + 22 * seed(j + 7), 1 - b * b) }
      const k = clamp(t / FLY - j * .022, 0, 1), e = 1 - (1 - k) ** 2, off = j ? j * .9 : 0
      place(g, from[0] + (x - from[0]) * e + Math.sin(j * 7.1) * off, from[1] + (y - from[1]) * e - Math.sin(Math.PI * e) * 100 + Math.cos(j * 5.3) * off + j * .8, j ? 34 - j * 1.1 : 84, k > 0 ? (j ? 1 - j / glints.length * .8 : 1) : 0)
    })
  }

  return {
    playing: () => on,
    play() { if (!still) set(true) },
    // once a frame: `stop` is the one she is at (-1 between two), `busy` while she is on her way to one
    step(sec, stop, busy) {
      if (opening()) return
      if (stop >= 0) { if (stop !== lastStop) waited = 0; lastStop = stop }
      if (Math.abs(scrollY - lastY) > 1) waited = 0   // on her way, or the visitor is scrolling
      lastY = scrollY
      home = stop === 0 && !busy ? home + sec : 0
      light(busy || stop < 0 || reading() ? null : stop === 0 ? (home > HINT ? start : null) : cardAt(stop)?.querySelector('.tome') || null, sec)
      if (on && !busy && stop === count - 1) set(false)   // the end: from here the button starts it over
      const n = need(stop)
      if (reading()) waited = Math.min(waited, Math.max(0, n - 4))
      else if (on && !busy && getSelection().isCollapsed) waited += sec
      const p = on && !busy ? Math.round(clamp(waited / n, 0, 1) * 200) / 200 : 0
      if (p !== shown) { shown = p; btn.style.setProperty('--p', p) }
      if (on && !busy && waited >= n) { waited = 0; go(stop < 0 ? -1 : stop + 1) }
    },
  }
}
