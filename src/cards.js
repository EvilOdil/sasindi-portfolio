// Turns the plain data in content.js into HTML.
import { site, tagIcons } from './content.js'
const ICONS = {
  home: '<path d="M3 20V11l5-5 5 5v9zM13 12l3-3 5 5v6h-8M7 20v-5h2.5v5M6.8 6.8V4"/>',
  about: '<path d="M12 5 2.5 9.5 12 14l9.5-4.5zM6.5 11.5V16c1.500 1.500 3.500 2 5.500 2s4-.5 5.500-2v-4.500M21.500 9.500V15"/>',
  university: '<path d="M12 5 2.5 9.5 12 14l9.5-4.5zM6.5 11.5V16c1.500 1.500 3.500 2 5.500 2s4-.5 5.500-2v-4.500M21.500 9.500V15"/>',
  extracurricular: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  projects: '<path d="M9.5 18.5h5M10.5 21.5h3M12 2.800a6.300 6.300 0 0 0-3.900 11.250c.9.7 1.400 1.300 1.400 2.200h5c0-.9.5-1.500 1.400-2.200A6.300 6.300 0 0 0 12 2.800zM12 6.200a2.900 2.900 0 0 0-2.900 2.900"/>',
  awards: '<path d="M7 3.5h10v5.500a5 5 0 0 1-10 0zM7 5.300H3.700c0 3.200 1.300 5 3.700 5.200M17 5.300h3.300c0 3.200-1.300 5-3.700 5.200M12 14v3.500M8 20.500h8M9.500 20.500c0-1.800 1-3 2.500-3s2.500 1.200 2.500 3"/>',
  experience: '<rect x="3" y="7.500" width="18" height="12.500" rx="2"/><path d="M8.800 7.500V4.500h6.400v3M3 13h18M12 11.800v2.600"/>',
  parttime: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 11.500v3"/>',
  contact: '<path d="M5.500 4.500h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H12l-4.500 4v-4h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path class="solid" d="M12 6.500Q12.500 10 16 10.500Q12.500 11 12 14.500Q11.500 11 8 10.500Q11.500 10 12 6.500z"/>',
  page: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>',
  pause: '<path d="M9 6.500v11M15 6.500v11"/>', play: '<path class="solid" d="M9 6.200v11.600a.6.6 0 0 0 .9.5l9-5.800a.6.6 0 0 0 0-1l-9-5.800a.6.6 0 0 0-.9.5z"/>',
  castle: '<path d="M4 20V10l3-5 3 5v2h4v-2l3-5 3 5v10zM4 10h6M14 10h6M10 20v-3a2 2 0 0 1 4 0v3"/>',
  book: '<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14M6 8.5c1.3 0 2.300.2 3.200.5M6 12c1.3 0 2.300.2 3.200.5M18 8.5c-1.3 0-2.300.2-3.200.5M18 12c-1.3 0-2.300.2-3.200.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>', cv: '<path d="M13.500 2.800H7a1.500 1.500 0 0 0-1.500 1.500v15.400A1.500 1.500 0 0 0 7 21.200h10a1.500 1.500 0 0 0 1.500-1.500V7.800zM13.500 2.800v5h5M12 11v6.500M9.200 14.800l2.800 2.800 2.800-2.800"/>',
  // slim curved arrows with a glint behind them, and a cross of two slivers of light
  left: '<g transform="matrix(-1 0 0 1 24 0)"><path class="solid" d="M9.5 3.2Q14.500 7.500 19 12Q14.500 16.500 9.500 20.800Q13.800 15.600 14.300 12Q13.800 8.400 9.500 3.200zM6.6 8.4Q7.03 11.57 10.2 12Q7.03 12.43 6.6 15.6Q6.17 12.43 3 12Q6.17 11.57 6.6 8.4z"/></g>',
  right: '<path class="solid" d="M9.5 3.2Q14.500 7.500 19 12Q14.500 16.500 9.500 20.800Q13.800 15.600 14.300 12Q13.800 8.400 9.500 3.200zM6.6 8.4Q7.03 11.57 10.2 12Q7.03 12.43 6.6 15.6Q6.17 12.43 3 12Q6.17 11.57 6.6 8.4z"/>',
  close: '<path class="solid" transform="rotate(45 12 12)" d="M12 .8Q14 12 12 23.2Q10 12 12 .8z"/><path class="solid" transform="rotate(-45 12 12)" d="M12 .8Q14 12 12 23.2Q10 12 12 .8z"/><path class="solid" d="M12 0.7999999999999998Q12 3.4 14.6 3.4Q12 3.4 12 6.0Q12 3.4 9.4 3.4Q12 3.4 12 0.7999999999999998zM20.6 10Q20.6 12 22.6 12Q20.6 12 20.6 14Q20.6 12 18.6 12Q20.6 12 20.6 10zM12 18.0Q12 20.6 14.6 20.6Q12 20.6 12 23.200000000000003Q12 20.6 9.4 20.6Q12 20.6 12 18.0zM3.4 10Q3.4 12 5.4 12Q3.4 12 3.4 14Q3.4 12 1.4 12Q3.4 12 3.4 10z"/>',
  // a wand, its star just lit
  wand: '<path stroke-width="2.2" d="M3.500 20.500L11.500 12.500"/><path class="solid" d="M15 2Q15.900 8.100 22 9Q15.900 9.900 15 16Q14.100 9.900 8 9Q14.100 8.100 15 2zM5.500 4Q5.900 6.600 8.500 7Q5.900 7.400 5.500 10Q5.100 7.400 2.500 7Q5.100 6.600 5.500 4zM19 16Q19.300 18.200 21.500 18.500Q19.300 18.800 19 21Q18.700 18.800 16.500 18.500Q18.700 18.200 19 16z"/>',
  github: '<path class="solid" d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.800.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 2.900.9.1-.7.4-1.100.6-1.4-2.2-.2-4.6-1.1-4.6-5 0-1.100.4-2 1-2.7-.1-.2-.4-1.200.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.400.2 2.400.1 2.600.6.7 1 1.6 1 2.7 0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
  linkedin: '<path class="solid" d="M5 9h3.2v10H5zM6.6 4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM10.5 9h3v1.4c.5-.9 1.6-1.7 3.2-1.7 3.3 0 3.9 2.1 3.9 4.9V19h-3.2v-4.8c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3.3z"/>',
}
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const words = s => esc(s).replace(/\b[A-Z]-[A-Za-z]+/g, '<span class="whole">$&</span>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => a({ label: t, url: u }, '', true))
// our own PDFs download, other sites open beside this one
export const where = u => /^(#|mailto:|tel:)/.test(u) ? '' : /^\/.*\.pdf$/i.test(u) ? 'download' : 'target="_blank" rel="noopener"'
const a = (l, cls = '', done, mark) => `<a ${cls && `class="${cls}"`} href="${done ? l.url : esc(l.url)}" ${where(l.url)}>${mark ? icon(mark) : ''}<span>${done ? l.label : l.page ? `<span class="walk">${esc(l.label)}</span><span class="page">${esc(l.page)}</span>` : esc(l.label)}</span></a>`
const paras = t => [t || []].flat().map(p => `<p>${words(p)}</p>`).join('')
const markFor = u => /^https:\/\/github\.com\//.test(u) ? 'github' : /linkedin\.com\//.test(u) ? 'linkedin' : /^mailto:/.test(u) ? 'mail' : /\.pdf$/i.test(u) ? 'cv' : ''
const linkList = l => l ? `<ul class="links">${l.map(x => { const m = markFor(x.url); return `<li${m ? ' class="marked"' : ''}>${a(x, '', false, m)}</li>` }).join('')}</ul>` : ''

// one-colour icons (.svg, -mono.png) take the site's gold; anything else is shown as it is
const tagIcon = f => !f ? '' : /(\.svg|-mono\.png)$/.test(f) ? `<i style="--icon:url('/logos/${esc(f)}')"></i>` : `<img loading="lazy" decoding="async" src="/logos/${esc(f)}" alt="">`
const crest = f => `<span class="crest"><img loading="lazy" decoding="async" src="/logos/${esc(f)}" alt=""></span>`
// a place or a role and its dates, "TeaAI, Dec 2025 to Jul 2026": one line in the story, the dates on the right in quick view
const noteHTML = n => { const m = /^(.+), ((?:[A-Z][a-z]{2} )?\d{4}\b.*)$/.exec(n); return m ? `<p class="note dated"><span>${words(m[1])}<i>, </i></span><span>${words(m[2])}</span></p>` : `<p class="note">${words(n)}</p>` }
export const books = []
export function cardHTML(c, i, venue) {
  const h = i || venue.heading ? 'h3' : 'h1', hello = c.hello ? `<p class="hello">${words(c.hello)}</p>` : ''
  return `<article class="card glass${i ? '' : ' first'}">
    ${c.portrait ? `<div class="intro"><span class="portrait"><img src="/photos/${esc(c.portrait)}" alt="Portrait of ${esc(site.owner)}"></span>${hello}</div>` : ''}
    <div class="top">${c.logo ? crest(c.logo) : ''}<div>${c.portrait ? '' : hello}<${h}>${words(c.title || '')}</${h}>${c.note ? noteHTML(c.note) : ''}</div>
    ${c.book ? `<button class="tome" data-book="${books.push(c.book) - 1}" aria-label="Open the book: ${esc(c.book.title)}" title="Open the book">${icon('book')}</button>` : ''}</div>
    ${paras(c.text)}
    ${c.list ? `<dl>${c.list.map(x => `<div${x.logo ? ' class="member"' : ''}>${x.logo ? crest(x.logo) : ''}<dt>${words(x.title)}${x.when ? ` <span>${words(x.when)}</span>` : ''}</dt><dd>${words(x.text || '')}</dd>${x.sub ? `<dd class="sub">${x.sub.map(y => `<span><b>${words(y.title)}</b>${y.text ? ': ' + words(y.text) : ''}</span>`).join('')}</dd>` : ''}</div>`).join('')}</dl>` : ''}
    ${c.tags ? `<ul class="tags">${c.tags.map(t => `<li>${tagIcon(tagIcons[t])}${words(t)}</li>`).join('')}</ul>` : ''}
    ${linkList(c.links)}${c.button ? a(c.button, 'btn') : ''}</article>`
}

export const headHTML = h => h ? `<div class="head"><i></i><div class="plaque glass"><h2>${h.page ? `<span class="walk">${words(h.title)}</span><span class="page">${words(h.page)}</span>` : words(h.title)}</h2>${paras(h.text)}<small class="nth" aria-hidden="true"></small></div><i></i></div>` : ''

// a photo's caption is not printed; screen readers get it as the photo's description
export const pageHTML = p => `<div class="sheet${p.photo && !p.text && !p.links && !p.title ? ' plate' : ''}">
  ${p.photo ? `<figure><span class="mount"><img src="/photos/${esc(p.photo)}" alt="${esc(p.caption || p.title || '')}" data-name="${esc(p.photo)}" draggable="false"></span></figure>` : ''}
  ${p.title ? `<h3>${words(p.title)}</h3>` : ''}${paras(p.text)}${linkList(p.links)}</div>`
export { esc }
