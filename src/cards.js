// Turns the plain data in content.js into HTML.
import { site, tagIcons } from './content.js'
const ICONS = {
  home: '<path d="M3 20V11l5-5 5 5v9zM13 12l3-3 5 5v6h-8M7 20v-5h2.5v5M6.8 6.8V4"/>',
  about: '<path d="M4 11.5 12 5l8 6.5M6 10v10h12V10M12 17.5c-2.4-1.5-3-2.6-3-3.5a1.5 1.5 0 0 1 3-.6 1.5 1.5 0 0 1 3 .6c0 .9-.6 2-3 3.5z"/>',
  extracurricular: '<path d="M9 3 5 9h2l-3.5 5H7l-3 4h10l-3-4h2.5L11 9h2zM9 18v3M17.5 8 15 12h1.5l-1.5 3M17.5 8 20 12h-1.5l2.5 4h-2l2 3h-5M17.8 19v2"/>',
  projects: '<path d="M4 4h4v16H4zM8 6h4v14H8zM13 6.5l3.8-1 3.7 13.7-3.8 1zM4 8h4M8 10h4M14 10l3.8-1"/>',
  awards: '<path d="M12 21v-8M12 18c-2 0-4-1-4.5-3 2.2-.3 4 .6 4.5 3zM12 13c-4 0-5.5-3-4.5-6.5C9 7.3 10 7 12 5c2 2 3 2.3 4.5 1.5C17.5 10 16 13 12 13zM12 10.5c-1.5-.5-1.8-2-1-3.2"/>',
  experience: '<path d="M12 2v5M12 7c-1 3-7 2-8 6h16c-1-4-7-3-8-6zM12 13v5M5 13v3M19 13v3M12 21v0M9 13v3M15 13v3"/>',
  contact: '<path d="M19.5 14.5A8 8 0 1 1 10 4a6.5 6.5 0 0 0 9.5 10.5zM18 4v4M16 6h4"/>',
  book: '<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14M6 8.5c1.3 0 2.300.2 3.200.5M6 12c1.3 0 2.300.2 3.200.5M18 8.5c-1.3 0-2.300.2-3.200.5M18 12c-1.3 0-2.300.2-3.200.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>', cv: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  github: '<path class="solid" d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.800.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 2.900.9.1-.7.4-1.100.6-1.4-2.2-.2-4.6-1.1-4.6-5 0-1.100.4-2 1-2.7-.1-.2-.4-1.200.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.400.2 2.400.1 2.600.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
  linkedin: '<path class="solid" d="M5 9h3.2v10H5zM6.6 4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM10.5 9h3v1.4c.5-.9 1.6-1.7 3.2-1.7 3.3 0 3.9 2.1 3.9 4.9V19h-3.2v-4.8c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3.3z"/>',
}
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const words = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => a({ label: t, url: u }, '', true))
// our own PDFs download, other sites open beside this one
export const where = u => /^(#|mailto:|tel:)/.test(u) ? '' : /^\/.*\.pdf$/i.test(u) ? 'download' : 'target="_blank" rel="noopener"'
const a = (l, cls = '', done, mark) => `<a ${cls && `class="${cls}"`} href="${done ? l.url : esc(l.url)}" ${where(l.url)}>${mark ? icon(mark) : ''}<span>${done ? l.label : esc(l.label)}</span></a>`
const paras = t => [t || []].flat().map(p => `<p>${words(p)}</p>`).join('')
const markFor = u => /^https:\/\/github\.com\//.test(u) ? 'github' : /linkedin\.com\//.test(u) ? 'linkedin' : /^mailto:/.test(u) ? 'mail' : /\.pdf$/i.test(u) ? 'cv' : ''
const linkList = l => l ? `<ul class="links">${l.map(x => { const m = markFor(x.url); return `<li${m ? ' class="marked"' : ''}>${a(x, '', false, m)}</li>` }).join('')}</ul>` : ''

// one-colour icons (.svg, -mono.png) take the site's gold; anything else is shown as it is
const tagIcon = f => !f ? '' : /(\.svg|-mono\.png)$/.test(f) ? `<i style="--icon:url('/logos/${esc(f)}')"></i>` : `<img loading="lazy" decoding="async" src="/logos/${esc(f)}" alt="">`
const crest = f => `<span class="crest"><img loading="lazy" decoding="async" src="/logos/${esc(f)}" alt=""></span>`
export const books = []
export function cardHTML(c, i, venue) {
  const h = i || venue.heading ? 'h3' : 'h1', hello = c.hello ? `<p class="hello">${words(c.hello)}</p>` : ''
  return `<article class="card glass${i ? '' : ' first'}">
    ${c.portrait ? `<div class="intro"><span class="portrait"><img src="/photos/${esc(c.portrait)}" alt="Portrait of ${esc(site.owner)}"></span>${hello}</div>` : ''}
    <div class="top">${c.logo ? crest(c.logo) : ''}<div>${c.portrait ? '' : hello}<${h}>${words(c.title || '')}</${h}>${c.note ? `<p class="note">${words(c.note)}</p>` : ''}</div>
    ${c.book ? `<button class="tome" data-book="${books.push(c.book) - 1}" aria-label="Open the book: ${esc(c.book.title)}" title="Open the book">${icon('book')}</button>` : ''}</div>
    ${paras(c.text)}
    ${c.list ? `<dl>${c.list.map(x => `<div${x.logo ? ' class="member"' : ''}>${x.logo ? crest(x.logo) : ''}<dt>${words(x.title)}${x.when ? ` <span>${words(x.when)}</span>` : ''}</dt><dd>${words(x.text || '')}</dd>${x.sub ? `<dd class="sub">${x.sub.map(y => `<span><b>${words(y.title)}</b>${y.text ? ': ' + words(y.text) : ''}</span>`).join('')}</dd>` : ''}</div>`).join('')}</dl>` : ''}
    ${c.tags ? `<ul class="tags">${c.tags.map(t => `<li>${tagIcon(tagIcons[t])}${words(t)}</li>`).join('')}</ul>` : ''}
    ${linkList(c.links)}${c.button ? a(c.button, 'btn') : ''}</article>`
}

export const headHTML = h => h ? `<div class="head"><i></i><div class="plaque glass"><h2>${words(h.title)}</h2>${paras(h.text)}<small class="nth" aria-hidden="true"></small></div><i></i></div>` : ''

export const pageHTML = p => `<div class="sheet${p.photo && !p.text && !p.links && !p.title ? ' plate' : ''}">
  ${p.photo ? `<figure><span class="mount"><img src="/photos/${esc(p.photo)}" alt="${esc(p.caption || p.title || '')}" data-name="${esc(p.photo)}" draggable="false"></span>${p.caption ? `<figcaption>${words(p.caption)}</figcaption>` : ''}</figure>` : ''}
  ${p.title ? `<h3>${words(p.title)}</h3>` : ''}${paras(p.text)}${linkList(p.links)}</div>`
export { esc }
