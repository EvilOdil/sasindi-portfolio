// The storybook: the fairy holds it up, it grows out of her hands, and its leaves turn in 3D.
import { icon, pageHTML, esc } from './cards.js'
import { glint as speck } from './opening.js'

const dlg = document.querySelector('#reader'), $ = s => dlg.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms))
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 900px)')
const scroll = '<path d="M8 80C2 52 4 30 14 18 26 5 50 2 80 8 58 8 42 11 33 19c8-3 18-1 20 6 2 8-8 13-13 7 5 1 8-3 5-6-5-4-15 0-19 6-6 7-3 17 1 20 4 1 7-1 6-6 6 5 1 15-7 13-7-2-9-12-6-20C12 48 8 62 8 80z"/>'
const corners = `<svg class="gilt" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true"><rect x="16" y="16" width="268" height="368" rx="5"/><rect x="22" y="22" width="256" height="356" rx="3"/></svg>${[1, 2, 3, 4].map(n => `<svg class="gilt c${n}" viewBox="0 0 84 84" aria-hidden="true">${scroll}</svg>`).join('')}`
// the star on the cover: a glint like her dust, in a ring of smaller ones
const glint = (x, y, r) => `<path class="foil" d="M${x} ${y - r}Q${x + r * .1} ${y - r * .1} ${x + r} ${y}Q${x + r * .1} ${y + r * .1} ${x} ${y + r}Q${x - r * .1} ${y + r * .1} ${x - r} ${y}Q${x - r * .1} ${y - r * .1} ${x} ${y - r}z"/>`
const rose = `<svg class="gilt rose" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle cx="50" cy="50" r="45"/>${glint(50, 50, 34)}<g transform="rotate(45 50 50)">${glint(50, 50, 17)}</g>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6 + Math.PI / 12; return glint(+(50 + Math.sin(a) * 38).toFixed(1), +(50 - Math.cos(a) * 38).toFixed(1), i % 2 ? 3.4 : 5) }).join('')}</svg>`

let book = null, leaves = [], at = 0, from = null, world = null, busy = false, leaf = 0
export const reading = () => !!book

function build() {
  const cover = `<div class="cover">${corners}<h2>${esc(book.title)}</h2>${rose}</div>`
  const pages = book.pages.map((p, i) => pageHTML(p) + `<small class="folio">${i + 1}</small>`)
  const faces = narrow.matches ? [cover, ...pages].flatMap(p => [p, '']) : [cover, `<div class="paper">${pages[0]}</div>`, ...pages.slice(1), ...(pages.length % 2 ? [''] : [])]   // the first page is on the inside of the cover
  leaves = []; for (let i = 0; i < faces.length; i += 2) leaves.push([faces[i], faces[i + 1] || ''])
  $('.book').innerHTML = `<div class="board"></div>` + leaves.map((l, i) => `<div class="leaf${i ? '' : ' first'}" style="--z:${leaves.length - i};--t:${i}"><div class="face front">${l[0]}</div><div class="face back">${l[1]}</div></div>`).join('')
  dlg.querySelectorAll('img').forEach(img => { img.decoding = 'sync'; img.onerror = () => { img.parentNode.innerHTML = rose; if (import.meta.env.DEV) console.warn(`content.json asks for public/photos/${img.dataset.name}, which is not there`) } })
  leaves = [...dlg.querySelectorAll('.leaf')]
}
// a little of her dust shaken from the edge of a page as it turns
const fleck = () => { const c = speck(), g = c.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .8; g.fillStyle = '#d8962a'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(c, 0, 0); return c }   // a deeper gold, to show on ivory
function dust(on) {
  if (calm.matches) return
  const r = $('.board').getBoundingClientRect(), mid = r.x, half = r.width, n = 15
  for (let i = 0; i < n; i++) {
    const c = dlg.appendChild(fleck()), q = (i + Math.random()) / n, a = (on ? q : 1 - q) * Math.PI, x = mid + Math.cos(a) * half * (.9 + Math.random() * .12), y = r.y + (Math.random() < .6 ? Math.random() * .3 : Math.random()) * r.height - Math.sin(a) * r.height * .06, s = .24 + Math.random() * .24, dx = (on ? -1 : 1) * (8 + Math.random() * 26), dy = 26 + Math.random() * 44
    c.className = 'speck'; c.style.left = `${x - 32}px`; c.style.top = `${y - 32}px`
    c.animate([{ opacity: 0, transform: `scale(${s * .4})` }, { opacity: .95, transform: `translate(${dx * .4}px,${dy * .2}px) scale(${s})`, offset: .25 }, { opacity: .5, transform: `translate(${dx * .8}px,${dy * .6}px) scale(${s * .75})`, offset: .6 }, { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${s * .5})` }], { duration: 900 + Math.random() * 600, delay: q * 620, easing: 'ease-out', fill: 'both' }).onfinish = () => c.remove()
  }
}
function turn(to) {
  to = Math.max(1, Math.min(leaves.length - 1, to)); if (world && to !== at) world.S.glance = 1
  if (to !== at) dust(to > at)
  show(to)
  if (document.activeElement === document.body || document.activeElement.disabled) $('.round:not(:disabled)').focus()   // the arrow just used may have switched itself off
}
function show(to) {
  at = to; const one = narrow.matches, n = book.pages.length
  leaves.forEach((l, i) => { l.classList.toggle('turned', i < at); l.firstChild.inert = i !== at; l.lastChild.inert = one || i !== at - 1 })
  $('.book').classList.toggle('shut', !at); $('.prev').disabled = at <= 1; $('.next').disabled = at >= leaves.length - 1
  const a = one ? at : at * 2 - 1, b = Math.min(n, at * 2)
  $('.count').textContent = !at ? '' : one || a >= b ? `Page ${a} of ${n}` : `Pages ${a} and ${b} of ${n}`
}

// opened during the tour, the book turns its own pages, a little under two seconds for photos and longer where there is text, then closes so the tour goes on. Touch it and it is the reader's.
function leafOn() {
  const seen = [leaves[at - 1]?.lastChild, leaves[at]?.firstChild].map(f => f && !f.inert ? [...f.querySelectorAll('.sheet > :not(figure)')].map(x => x.textContent).join(' ') : '').join(' ').trim(), words = seen ? seen.split(/\s+/).length : 0
  leaf = setTimeout(() => { if (!book) return; if (document.hidden || busy) return leafOn(); if (at >= leaves.length - 1) return closeBook(); turn(at + 1); leafOn() }, 1900 + Math.min(4000, words * 130))
}
const mine = () => { clearTimeout(leaf); leaf = 0 }
for (const ev of ['pointerdown', 'keydown', 'wheel']) dlg.addEventListener(ev, mine, { capture: true, passive: true })

// from her hands (or the card, when there is no fairy) to full size
function flight() {
  const r = $('.book').getBoundingClientRect(), c = from.getBoundingClientRect(), [x, y] = world ? world.bookAt() : [c.x + c.width / 2, c.y + c.height / 2]
  return { transform: `translate(${x - r.x - r.width / 2}px,${y - r.y - r.height / 2}px) scale(.16) rotateX(38deg)`, opacity: 0 }
}
export async function openBook(b, button, W, auto) {
  if (book) return
  book = b; from = button; world = W; busy = true; at = 0; dlg.setAttribute('aria-label', b.title)
  dlg.innerHTML = `<div class="stage"><div class="fly"><div class="book"></div></div></div>
    <button class="round prev" aria-label="Previous page">${icon('left')}</button><button class="round next" aria-label="Next page">${icon('right')}</button>
    <button class="round shutbtn" aria-label="Close the book" title="Close the book">${icon('close')}</button><p class="count" role="status"></p>`
  build(); show(0); $('.prev').onclick = () => turn(at - 1); $('.next').onclick = () => turn(at + 1); $('.shutbtn').onclick = closeBook
  $('.fly').style.opacity = 0; dlg.showModal(); document.body.classList.add('reading')
  if (W) { W.S.read = 1; if (!calm.matches) await wait(850) }
  $('.fly').style.opacity = ''
  if (!calm.matches) { $('.fly').animate([{ ...flight(), offset: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }); await wait(480) }
  dust(true); show(1); dlg.classList.add('open'); busy = false; $('.next').disabled ? $('.shutbtn').focus() : $('.next').focus(); if (auto) leafOn()
}
async function closeBook() {
  if (busy) return; mine(); busy = true; dlg.classList.remove('open'); show(0)
  if (!calm.matches) { await wait(420); $('.fly').animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 }, flight()], { duration: 480, easing: 'cubic-bezier(.6,0,.8,.3)', fill: 'forwards' }); await wait(460) }
  if (world) world.S.read = 0
  dlg.close(); document.body.classList.remove('reading'); book = null; busy = false
}

dlg.addEventListener('cancel', e => { e.preventDefault(); closeBook() })
dlg.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); return closeBook() }   // Chrome closes a dialog outright on the second Escape
  const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]
  if (d && !busy) turn(at + d)
  if (d || ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !e.target.closest('button'))) e.preventDefault()
})
// the page behind must not walk on while she reads; a long page may still scroll
const hold = e => { const s = e.target.closest('.sheet'); if (!s || s.scrollHeight <= s.clientHeight + 1) e.preventDefault() }
dlg.addEventListener('wheel', hold, { passive: false }); dlg.addEventListener('touchmove', hold, { passive: false })
// swipe or drag across a page, or tap its outer side, to turn it; tap outside the book to close
let down = null
dlg.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY] })
dlg.addEventListener('pointerup', e => {
  if (!down || busy || e.target.closest('a, button')) return
  const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return turn(at + (dx < 0 ? 1 : -1))
  if (Math.hypot(dx, dy) > 8) return
  const r = $('.board').getBoundingClientRect(), half = narrow.matches ? r.x + r.width / 2 : r.x
  e.target.closest('.leaf') ? turn(at + (e.clientX > half ? 1 : -1)) : closeBook()
})
narrow.addEventListener('change', () => { if (book && !busy) { build(); show(1) } })
