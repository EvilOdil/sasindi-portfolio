// What content.json may hold. The server refuses to save anything that fails; tests/content.mjs runs it too.
const IDS = ['home', 'about', 'university', 'extracurricular', 'projects', 'awards', 'experience', 'parttime', 'contact']
const link = { label: 's!', page: 's', url: 'url!' }, book = { title: 's!', pages: [{ photo: 'photos', caption: 's', title: 's', text: 'text', links: [link] }] }
const card = { side: 's!', portrait: 'photos', hello: 's', group: 's', title: 's!', short: 's', note: 's', text: 'text', logo: 'logos', list: [{ logo: 'logos', title: 's!', when: 's', text: 's', sub: [{ title: 's!', text: 's' }] }], tags: ['s!'], button: link, links: [link], book }
const SHAPE = { site: { name: 's!', owner: 's!', github: 'url', linkedin: 'url', email: 's', cv: 'url' }, tagIcons: null, venues: [{ id: 's!', menu: 's!', place: 's!', heading: { title: 's!', page: 's', text: 'text' }, cards: [card] }] }
const obj = v => v && typeof v === 'object' && !Array.isArray(v), str = v => typeof v === 'string'

// exists(kind, file): is public/<kind>/<file> there
export function check(content, exists) {
  const bad = []
  const walk = (v, spec, at) => {
    if (Array.isArray(spec)) return Array.isArray(v) ? v.forEach((x, i) => walk(x, spec[0], `${at} ${x?.title || x?.label || x?.menu || i + 1}`)) : bad.push(`${at}: should be a list`)
    if (obj(spec)) {
      if (!obj(v)) return bad.push(`${at}: is missing`)
      for (const k in v) if (!Object.hasOwn(spec, k)) bad.push(`${at}: “${k}” is not something the site knows`)
      for (const k in spec) if (v[k] !== undefined) walk(v[k], spec[k], `${at} › ${k}`); else if (str(spec[k]) && spec[k].endsWith('!')) bad.push(`${at}: ${k} is empty`)
      return
    }
    if (spec === 'text' && Array.isArray(v) && v.every(str)) return
    if (!str(v)) return bad.push(`${at}: should be text`)
    if (spec.endsWith('!') && !v.trim()) bad.push(`${at}: is empty`)
    if (spec.startsWith('url') && v && !/^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i.test(v)) bad.push(`${at}: a link starts with https://, mailto:, tel:, / or #`)
    if (spec === 'photos' || spec === 'logos') file(spec, v, at)
  }
  const file = (kind, f, at) => { if (!/^[\w-][\w.-]*$/.test(f) || !exists(kind, f)) bad.push(`${at}: the image ${f} is missing`) }
  if (!obj(content) || !obj(content.tagIcons) || !Array.isArray(content.venues)) return ['This is not the site’s content']
  walk({ ...content, tagIcons: undefined }, SHAPE, 'Site')
  for (const [t, f] of Object.entries(content.tagIcons)) str(f) ? file('logos', f, `Icon for ${t}`) : bad.push(`Icon for ${t}: should be text`)
  if (content.venues.map(v => v?.id).join() !== IDS.join()) bad.push(`The places must stay ${IDS.join(', ')}`)
  if (bad.length) return bad
  for (const v of content.venues) {
    if (v.id !== 'home' && !v.heading) bad.push(`${v.menu}: needs a heading`)
    if (!v.cards?.length) bad.push(`${v.menu}: needs at least one card`)
    for (const c of v.cards || []) {
      if (!['left', 'right'].includes(c.side)) bad.push(`${v.menu} › ${c.title}: side must be left or right`)
      if (c.book && !c.book.pages?.length) bad.push(`${v.menu} › ${c.title}: the book has no pages`)
      c.book?.pages?.forEach((p, i) => { if (!Object.values(p).some(x => x?.length)) bad.push(`${v.menu} › ${c.title}: page ${i + 1} of the book is empty`) })
    }
  }
  return bad
}
