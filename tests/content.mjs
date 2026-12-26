// Runs the editor's own checks over public/content.json, for when it was changed by hand.
import { existsSync, readFileSync } from 'node:fs'
import { check } from '../src/check.js'
const pub = new URL('../public/', import.meta.url), content = JSON.parse(readFileSync(new URL('content.json', pub))), bad = check(content, (kind, f) => existsSync(new URL(`${kind}/${f}`, pub)))
const books = content.venues.flatMap(v => v.cards).filter(c => c.book)
console.log(bad.length ? 'FAIL\n' + bad.join('\n') : `PASS content: ${books.length} books, ${books.flatMap(c => c.book.pages).length} pages, every photo found`); process.exitCode = +!!bad.length
