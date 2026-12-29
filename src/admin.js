// The editor at /admin. Shows the real cards; whatever is picked opens in the panel beside them.
import { tagIcons as live } from './content.js'
import { cardHTML, headHTML, icon } from './cards.js'
import { openBook } from './book.js'

const $ = (s, r = document) => r.querySelector(s), app = $('#app')
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(k => k || k === 0)); return e }
const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', onclick, className: cls, ...props }, label)
const mark = (n, label, onclick, props = {}) => h('button', { type: 'button', className: 'mini', title: label, 'aria-label': label, innerHTML: ICON[n], onclick, ...props })
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
const ICON = { up: svg('<path d="m6 14 6-6 6 6"/>'), down: svg('<path d="m6 10 6 6 6-6"/>'), side: svg('<path d="M4 9h15l-4-4M20 15H5l4 4"/>'), del: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>') }

async function call(method, path, data) {
  const file = data instanceof Blob, r = await fetch('/api/' + path, { method, headers: { 'X-Editor': '1' }, body: data && (file ? data : JSON.stringify(data)) }).catch(() => { throw new Error('Cannot reach the server. Check the connection and try again.') })
  const out = await r.json().catch(() => ({ error: 'This server cannot save. Start the site with “npm start”.' }))
  if (!r.ok || out.error) throw Object.assign(new Error(out.error), { code: r.status, list: out.list }); return out
}
let hide; const toast = (t, bad) => { const el = $('#toast'); el.textContent = t; el.className = bad ? 'show bad' : 'show'; clearTimeout(hide); hide = setTimeout(() => { el.className = '' }, bad ? 9000 : 3500) }

// ---- state
let C, rev, saved = '', at = 0, open = -1, past = [], problems = []   // at: which place, or 'site'
const now = () => JSON.stringify(C), dirty = () => now() !== saved
const remember = () => { const s = { c: now(), at, open }; if (past.at(-1)?.c !== s.c) past.push(s); if (past.length > 80) past.shift() }
function change(fn) { remember(); fn(); render() }
function undo() { const s = past.pop(); if (!s) return; C = JSON.parse(s.c); at = s.at; open = s.open; render() }
const put = (o, k, v) => { if (v === undefined || v === '' || v?.length === 0) delete o[k]; else o[k] = v }

// ---- fields. Typing changes the data at once and refreshes only the preview, so the cursor stays put.
let ids = 0
function field(o, k, label, { area, hint, need, onset } = {}) {
  const id = 'f' + ids++, v = o[k], input = h(area ? 'textarea' : 'input', { id, value: [v ?? ''].flat().join('\n\n'), ...(area ? { rows: 3 } : {}) }); let before = null
  input.onfocus = () => { before = { c: now(), at, open } }
  input.oninput = () => { if (before) { past.push(before); before = null } const t = input.value, parts = t.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean); need ? o[k] = t : put(o, k, area && parts.length > 1 ? parts : t.trim() && t); refresh() }
  if (onset) input.onchange = onset
  return h('div', { className: 'field' }, h('label', { htmlFor: id }, label), input, hint && h('small', {}, hint))
}
const goldish = f => /(\.svg|-mono\.png)$/.test(f)
const thumb = (f, kind, gold) => gold && goldish(f) ? h('i', { style: `--icon:url('/${kind}/${f}')` }) : h('img', { src: `/${kind}/${f}`, alt: '', loading: 'lazy' })
const imageButton = (f, kind, label, set, gold) => h('button', { type: 'button', className: `pick ${kind}${gold ? ' gold' : ''}`, 'aria-label': label + (f ? ', change' : ', choose'), title: label, onclick: () => pick(kind, label, f, set, gold) }, f ? thumb(f, kind, gold) : '+')
const image = (o, k, kind, label) => h('div', { className: 'field' }, h('span', { className: 'label' }, label), imageButton(o[k], kind, label, f => change(() => put(o, k, f))))
const move = (a, i, d) => change(() => { [a[i], a[i + d]] = [a[i + d], a[i]] })
function rows(o, k, { title, add, fresh, row, last }) {
  const a = o[k] || [], one = add.replace(/^Add (an? )?/, '')
  return h('fieldset', { className: 'rows' }, h('legend', {}, title), a.map((x, i) => h('div', { className: 'row' }, h('div', { className: 'in' }, row(x, i, a)),
    h('div', { className: 'acts' }, mark('up', `Move ${one} ${i + 1} up`, () => move(a, i, -1), { disabled: !i }), mark('down', `Move ${one} ${i + 1} down`, () => move(a, i, 1), { disabled: i === a.length - 1 }), mark('del', `Delete ${one} ${i + 1}`, () => change(() => { a.splice(i, 1); if (!a.length && !last) delete o[k] }))))),
  btn(add, e => { const spot = [...document.querySelectorAll('.rows > button')].indexOf(e.currentTarget); change(() => (o[k] ??= []).push(fresh())); const f = document.querySelectorAll('.rows > button')[spot]?.previousElementSibling; f?.scrollIntoView({ block: 'nearest' }); $('input, textarea, .pick', f)?.focus() }, 'quiet'))
}
const linkRow = x => [field(x, 'label', 'Words', { need: true }), field(x, 'page', 'Words in the quick view, if different'), field(x, 'url', 'Goes to', { need: true, hint: '' })]

function cardForm(c) {
  return [
    h('div', { className: 'two' }, image(c, 'logo', 'logos', 'Logo'), image(c, 'portrait', 'photos', 'Portrait'), h('div', { className: 'field' }, h('span', { className: 'label' }, 'Side of the screen'), h('div', { className: 'seg' }, ['left', 'right'].map(s => btn(s === 'left' ? 'Left' : 'Right', () => change(() => { c.side = s }), '', { 'aria-pressed': String(c.side === s) }))))),
    field(c, 'title', 'Title', { need: true }), field(c, 'short', 'Short name for the bottom bar'), field(c, 'group', 'Heading above it, if not the page’s own'), field(c, 'hello', 'Small line above the title'), field(c, 'note', 'Gold line under the title'),
    field(c, 'text', 'Text', { area: true, hint: 'Leave an empty line to start a new paragraph. **bold** and [a link](https://…) work anywhere.' }),
    rows(c, 'list', { title: 'List', add: 'Add a list line', fresh: () => ({ title: 'New line' }), row: x => [h('div', { className: 'with' }, imageButton(x.logo, 'logos', 'Logo', f => change(() => put(x, 'logo', f))), field(x, 'title', 'Title', { need: true })), field(x, 'when', 'When'), field(x, 'text', 'Text'), rows(x, 'sub', { title: 'Details under this line', add: 'Add a detail', fresh: () => ({ title: 'New detail' }), row: y => [field(y, 'title', 'Title', { need: true }), field(y, 'text', 'Text')] })] }),
    rows(c, 'tags', { title: 'Pills', add: 'Add a pill', fresh: () => 'New', row: (t, i, a) => h('div', { className: 'with' }, imageButton(C.tagIcons[t], 'logos', `Icon for ${t}`, f => change(() => put(C.tagIcons, a[i], f)), true), field(a, i, 'Words', { need: true, onset: () => { const n = a[i]; if (n !== t && C.tagIcons[t] && !C.tagIcons[n]) { C.tagIcons[n] = C.tagIcons[t]; render() } } })) }),
    rows(c, 'links', { title: 'Links', add: 'Add a link', fresh: () => ({ label: 'New link', url: 'https://' }), row: linkRow }),
    h('fieldset', { className: 'rows' }, h('legend', {}, 'Red button'), c.button ? h('div', { className: 'row' }, h('div', { className: 'in' }, linkRow(c.button)), h('div', { className: 'acts' }, mark('del', 'Delete the button', () => change(() => { delete c.button })))) : btn('Add a red button', () => change(() => { c.button = { label: 'Read more', url: 'https://' } }), 'quiet')),
    h('fieldset', { className: 'rows' }, h('legend', {}, 'Book'), c.book ? [
      field(c.book, 'title', 'Title on the cover', { need: true }),
      rows(c.book, 'pages', { title: 'Pages', add: 'Add a page', last: true, fresh: () => ({ title: 'New page' }), row: (p, i) => [h('b', {}, `Page ${i + 1}`), image(p, 'photo', 'photos', 'Picture'), field(p, 'caption', 'What the picture shows (not printed, read out by screen readers)'), field(p, 'title', 'Title'), field(p, 'text', 'Text', { area: true }), rows(p, 'links', { title: 'Links on this page', add: 'Add a link', fresh: () => ({ label: 'View on GitHub', url: 'https://github.com/' }), row: linkRow })] }),
      h('div', { className: 'pair' }, btn('Open the book', e => openBook(c.book, e.currentTarget, null), 'quiet', { disabled: !c.book.pages.length }), btn('Delete the book', () => change(() => { delete c.book }), 'quiet danger')),
    ] : btn('Add a book', () => change(() => { c.book = { title: c.title, pages: [{ title: 'New page' }] } }), 'quiet')),
  ]
}

// ---- the page
function holder(c, i) {
  const v = C.venues[at], same = v.cards.map((x, j) => j).filter(j => v.cards[j].side === c.side), k = same.indexOf(i), swap = d => change(() => { const j = same[k + d]; [v.cards[i], v.cards[j]] = [v.cards[j], v.cards[i]]; if (open === i) open = j; else if (open === j) open = i })
  const el = h('div', { className: 'holder' + (open === i ? ' picked' : ''), 'data-i': i }, h('div', { className: 'shown', innerHTML: cardHTML(c, i, v) }), h('div', { className: 'acts' }, btn('Edit', () => { open = i; render(); const f = $('.panel input, .panel button'); $('.panel').scrollTop = 0; f?.focus({ preventScroll: false }) }, 'quiet', { 'aria-label': `Edit ${c.title}` }),
      mark('up', `Move ${c.title} up`, () => swap(-1), { disabled: !k }), mark('down', `Move ${c.title} down`, () => swap(1), { disabled: k === same.length - 1 }), mark('side', `Move ${c.title} to the other side`, () => change(() => { c.side = c.side === 'left' ? 'right' : 'left' })),
      mark('del', `Delete ${c.title}`, () => { change(() => { v.cards.splice(i, 1); open = open === i ? -1 : open > i ? open - 1 : open }); toast('Card deleted. Undo brings it back.') }, { disabled: v.cards.length < 2 })))
  const b = $('.tome', el); if (b) b.onclick = () => openBook(c.book, b, null)
  return el
}
function canvas() {
  if (at === 'site') return h('div', { className: 'form glass' }, h('h2', {}, 'Name and links'), field(C.site, 'name', 'Name in the menu bar', { need: true }), field(C.site, 'owner', 'Full name, written inside every book', { need: true }), field(C.site, 'github', 'GitHub address'), field(C.site, 'linkedin', 'LinkedIn address'), field(C.site, 'email', 'Email'), field(C.site, 'cv', 'CV address'))
  const v = C.venues[at]
  return h('div', {}, h('div', { className: 'form glass place' }, h('div', { className: 'pair' }, field(v, 'menu', 'Name in the menu', { need: true }), field(v, 'place', 'Name of the place (not shown on the site)', { need: true })), v.heading && h('div', { className: 'pair' }, field(v.heading, 'title', 'Heading', { need: true }), field(v.heading, 'text', 'Line under the heading'))),
    h('div', { className: 'heading', innerHTML: headHTML(v.heading) }),
    h('div', { className: 'sides' }, ['left', 'right'].map(side => h('div', { className: 'side' }, v.cards.map((c, i) => c.side === side && holder(c, i)), btn(`Add a card on the ${side}`, () => { change(() => { open = v.cards.push({ side, title: 'New card' }) - 1 }); const t = $('.panel .field input'); t.focus(); t.select() }, 'quiet add')))))
}
function render() {
  Object.keys(live).forEach(k => delete live[k]); Object.assign(live, C.tagIcons)
  const y = scrollY, py = $('.panel')?.scrollTop, was = $('.panel')?.dataset.key, card = at !== 'site' && C.venues[at].cards[open], key = `${at}-${open}`
  const tab = (id, label, ic) => h('button', { type: 'button', 'aria-current': String(at === id), onclick: () => { at = id; open = -1; render(); scrollTo(0, 0) }, innerHTML: ic ? icon(ic) : '' }, h('span', {}, label))
  app.replaceChildren(
    h('header', { className: 'bar-top glass' }, h('b', { className: 'logo' }, C.site.name), h('nav', { 'aria-label': 'Places' }, C.venues.map((v, i) => tab(i, v.menu || v.id, v.id)), tab('site', 'Name and links')),
      h('div', { className: 'tools' }, h('span', { id: 'state' }), btn('Undo', undo, 'quiet', { id: 'undo' }), btn('Save', save, 'btn small', { id: 'save' }), h('a', { className: 'quiet', href: '/', target: '_blank' }, 'View site'), btn('Sign out', leave, 'quiet'))),
    h('main', { className: card ? 'with-panel' : '' }, problems.length > 0 && h('div', { className: 'problems glass', role: 'alert' }, h('b', {}, 'Not saved. Please fix:'), h('ul', {}, problems.map(p => h('li', {}, p)))), canvas()),
    card ? h('aside', { className: 'panel glass', 'data-key': key, 'aria-label': 'Edit the card' }, h('div', { className: 'panel-top' }, h('h2', {}, 'Edit the card'), btn('Done', () => { open = -1; render() }, 'quiet')), cardForm(card)) : '')
  if (was === key) $('.panel').scrollTop = py; scrollTo(0, y); status()
}
function refresh() {
  if (at !== 'site') { const v = C.venues[at]; Object.assign(live, C.tagIcons); $('.heading').innerHTML = headHTML(v.heading); const c = v.cards[open]; if (c) $(`.holder[data-i="${open}"]`).replaceWith(holder(c, open)) }
  status()
}
function status() { const d = dirty(); $('#state').textContent = d ? 'Not saved yet' : 'Everything is saved'; $('#save').disabled = !d; $('#undo').disabled = !past.length }
app.addEventListener('click', e => { if (e.target.closest('.shown a')) e.preventDefault() }, true)   // the cards here are for looking at

async function save() {
  const sent = now(), b = $('#save'); if (sent === saved || b.disabled) return; b.disabled = true; b.textContent = 'Saving'
  try { rev = (await call('PUT', 'content', { rev, content: JSON.parse(sent) })).rev; saved = sent; problems = []; toast('Saved. The site shows it now.') }
  catch (e) { problems = e.list || []; if (e.code === 401) return again(); toast(e.message, true) }
  render(); if (problems.length) scrollTo(0, 0)
}
const leave = async () => { if (dirty() && !confirm('Leave without saving your changes?')) return; await call('POST', 'logout').catch(() => {}); saved = now(); location.reload() }
addEventListener('beforeunload', e => { if (C && dirty()) e.preventDefault() })
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's' && C) { e.preventDefault(); save() } })

// ---- images
const load = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file is not an image this browser can read.')); i.src = URL.createObjectURL(f) })
async function shrink(f, most, png) {   // phone photos are huge; the book shows them small
  if (/svg|gif/.test(f.type)) return f
  const i = await load(f), k = Math.min(1, most / Math.max(i.naturalWidth, i.naturalHeight)), c = h('canvas', { width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k) }); URL.revokeObjectURL(i.src)
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height)
  const out = await new Promise(r => c.toBlob(r, png ? 'image/png' : 'image/webp', .86)); return png || k < 1 || out.size < f.size ? out : f
}
async function pick(kind, label, current, set, gold) {
  const d = $('#picker'), done = f => { d.close(); set(f) }, file = h('input', { type: 'file', accept: 'image/*', id: 'file', className: 'sr' })
  let all; try { all = await call('GET', `images?kind=${kind}`) } catch (e) { return e.code === 401 ? again() : toast(e.message, true) }
  const tint = gold && h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: true }), 'Turn it gold to match the others (needs a clear background)')
  file.onchange = async () => { const f = file.files[0]; if (!f) return; const t = tint && $('input', tint).checked
    try { const q = new URLSearchParams({ kind, name: f.name, ...(t ? { gold: 1 } : {}) }); done((await call('POST', `images?${q}`, await shrink(f, kind === 'photos' ? 1600 : 320, t))).file) } catch (e) { file.value = ''; toast(e.message, true); $('.note', d).textContent = e.message } }
  d.replaceChildren(h('div', { className: 'panel-top' }, h('h2', { id: 'picker-title' }, label), btn('Close', () => d.close(), 'quiet')), h('div', { className: 'pair' }, h('label', { htmlFor: 'file', className: 'btn small' }, 'Upload an image'), file, current && btn('Use no image', () => done(''), 'quiet')), tint, h('p', { className: 'note', role: 'status' }), h('div', { className: `grid ${kind}${gold ? ' gold' : ''}` }, all.map(f => h('button', { type: 'button', title: f, 'aria-label': f, 'aria-pressed': String(f === current), onclick: () => done(f) }, thumb(f, kind, gold)))))
  d.showModal()
}

// ---- signing in
function signIn(ready, then) {
  const pw = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password', required: true }), msg = h('p', { className: 'note', role: 'alert' })
  const form = h('form', { className: 'door glass' }, h('h1', {}, 'Edit the site'), ready ? [h('label', { htmlFor: 'pw' }, 'Password'), pw, msg, h('button', { className: 'btn' }, 'Open the editor')] : h('p', {}, 'No password has been set. In the project folder run “npm run password”, then reload this page.'))
  form.onsubmit = async e => { e.preventDefault(); try { await call('POST', 'login', { password: pw.value }); then() } catch (x) { msg.textContent = x.message; pw.select() } }
  return form
}
// signed out while editing: sign in on top, nothing typed is lost
function again() { const d = $('#picker'); d.replaceChildren(signIn(true, () => { d.close(); render(); toast('Signed in again. Press Save.') })); if (!d.open) d.showModal(); $('#pw').focus() }
async function enter() { const r = await call('GET', 'content'); C = r.content; rev = r.rev; saved = now(); render() }
try { const me = await call('GET', 'me'); if (me.signedIn) await enter(); else { app.replaceChildren(signIn(me.ready, enter)); $('#pw')?.focus() } }
catch (e) { app.replaceChildren(h('div', { className: 'door glass' }, h('h1', {}, 'Edit the site'), h('p', {}, e.message))) }
