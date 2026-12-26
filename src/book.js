// The storybook: the fairy holds it up, it grows out of her hands, and its leaves turn in 3D.
import { site } from './content.js'
import { icon, pageHTML, esc } from './cards.js'

const dlg = document.querySelector('#reader'), $ = s => dlg.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms))
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 900px)')
const scroll = '<path d="M8 80C2 52 4 30 14 18 26 5 50 2 80 8 58 8 42 11 33 19c8-3 18-1 20 6 2 8-8 13-13 7 5 1 8-3 5-6-5-4-15 0-19 6-6 7-3 17 1 20 4 1 7-1 6-6 6 5 1 15-7 13-7-2-9-12-6-20C12 48 8 62 8 80z"/>'
const corners = `<svg class="gilt" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true"><rect x="16" y="16" width="268" height="368" rx="5"/><rect x="22" y="22" width="256" height="356" rx="3"/></svg>${[1, 2, 3, 4].map(n => `<svg class="gilt c${n}" viewBox="0 0 84 84" aria-hidden="true">${scroll}</svg>`).join('')}`
const ring = (n, r, x, y, d = 0) => Array.from({ length: n }, (_, i) => `<ellipse cx="50" cy="${50 - r}" rx="${x}" ry="${y}" transform="rotate(${i * 360 / n + d} 50 50)"/>`).join('')
const rose = `<svg class="gilt rose" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle cx="50" cy="50" r="45"/>${Array.from({ length: 5 }, (_, i) => `<path d="M50 9q6 7 0 17q-6-10 0-17" transform="rotate(${i * 72 + 36} 50 50)"/>`).join('')}${ring(5, 19, 12.5, 11)}${ring(5, 9.5, 7, 6.5, 36)}<circle cx="50" cy="50" r="4.5"/></svg>`

let book = null, leaves = [], at = 0, from = null, world = null, busy = false
export const reading = () => !!book

function build() {
  const cover = `<div class="cover">${corners}<h2>${esc(book.title)}</h2>${rose}</div>`
  const plate = `<div class="sheet ex">${rose}<p>This book belongs to</p><h3>${esc(site.owner)}</h3></div>`
  const pages = book.pages.map((p, i) => pageHTML(p) + `<small class="folio">${i + 1}</small>`), end = `<div class="sheet ex">${rose}<h3>The end</h3></div>`
  const faces = narrow.matches ? [cover, ...pages].flatMap(p => [p, '']) : [cover, plate, ...pages, ...(pages.length % 2 ? [] : [end])]
  leaves = []; for (let i = 0; i < faces.length; i += 2) leaves.push([faces[i], faces[i + 1] || ''])
  $('.book').innerHTML = `<div class="board"></div>` + leaves.map((l, i) => `<div class="leaf${i ? '' : ' first'}" style="--z:${leaves.length - i};--t:${i}"><div class="face front">${l[0]}</div><div class="face back">${l[1]}</div></div>`).join('')
  dlg.querySelectorAll('img').forEach(img => { img.onerror = () => { img.parentNode.innerHTML = rose; if (import.meta.env.DEV) console.warn(`content.json asks for public/photos/${img.dataset.name}, which is not there`) } })
  leaves = [...dlg.querySelectorAll('.leaf')]
}
function turn(to) {
  to = Math.max(1, Math.min(leaves.length - 1, to)); if (world && to !== at) world.S.glance = 1
  show(to)
  if (document.activeElement === document.body || document.activeElement.disabled) $('.round:not(:disabled)').focus()   // the arrow just used may have switched itself off
}
function show(to) {
  at = to; const one = narrow.matches, n = book.pages.length
  leaves.forEach((l, i) => { l.classList.toggle('turned', i < at); l.firstChild.inert = i !== at; l.lastChild.inert = one || i !== at - 1 })
  $('.book').classList.toggle('shut', !at); $('.prev').disabled = at <= 1; $('.next').disabled = at >= leaves.length - 1
  const a = one ? at : at * 2 - 2, b = Math.min(n, at * 2 - 1)
  $('.count').textContent = !at ? '' : one || a === b || !a ? `Page ${one ? at : b} of ${n}` : `Pages ${a} and ${b} of ${n}`
}

// from her hands (or the card, when there is no fairy) to full size
function flight() {
  const r = $('.book').getBoundingClientRect(), c = from.getBoundingClientRect(), [x, y] = world ? world.bookAt() : [c.x + c.width / 2, c.y + c.height / 2]
  return { transform: `translate(${x - r.x - r.width / 2}px,${y - r.y - r.height / 2}px) scale(.16) rotateX(38deg)`, opacity: 0 }
}
export async function openBook(b, button, W) {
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
  show(1); dlg.classList.add('open'); busy = false; $('.next').disabled ? $('.shutbtn').focus() : $('.next').focus()
}
async function closeBook() {
  if (busy) return; busy = true; dlg.classList.remove('open'); show(0)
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
