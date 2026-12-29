// The editor: who gets in, what may be saved, and one real editing session. Works on a copy; needs `npm run build` first.
import { spawn, execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { chromium } from 'playwright'
const dir = mkdtempSync(join(tmpdir(), 'editor-')), PORT = 5196, U = `http://localhost:${PORT}`, pw = randomBytes(9).toString('hex')
const env = { ...process.env, PORT, CONTENT_DIR: join(dir, 'public'), PRIVATE_DIR: join(dir, 'private') }
cpSync('public', env.CONTENT_DIR, { recursive: true, filter: f => !f.includes('world') })
execFileSync('node', ['server.mjs', 'password'], { env, input: pw + '\n' })
const srv = spawn('node', ['server.mjs'], { env, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r))
let bad = 0; const ok = (n, t, x = '') => { console.log(t ? 'PASS' : 'FAIL', n, t ? '' : x); bad += !t }
const json = () => JSON.parse(readFileSync(join(env.CONTENT_DIR, 'content.json')))
let cookie = ''; const call = async (m, p, body, head = { 'X-Editor': '1' }) => { const r = await fetch(U + p, { method: m, body: body && (typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)), headers: { ...head, cookie } }); return { s: r.status, h: r.headers, b: await r.json().catch(() => null) } }
let b
try {
  for (const [m, p] of [['GET', '/api/content'], ['PUT', '/api/content'], ['GET', '/api/images?kind=logos'], ['POST', '/api/images?kind=logos']]) ok(`${m} ${p} needs sign-in`, (await call(m, p, m === 'GET' ? undefined : '{}')).s === 401)
  ok('wrong password refused', (await call('POST', '/api/login', { password: 'nope' })).s === 401)
  ok('other sites cannot post', (await call('POST', '/api/login', { password: pw }, {})).s === 403)
  const l = await call('POST', '/api/login', { password: pw }), set = l.h.get('set-cookie'); ok('right password', l.s === 200 && /HttpOnly; SameSite=Strict/.test(set)); cookie = set.split(';')[0]
  const { rev, content } = (await call('GET', '/api/content')).b, broken = structuredClone(content); broken.venues[0].cards[0].button.url = 'javascript:alert(1)'; broken.venues[1].cards[0].logo = '../../server.mjs'
  const r = await call('PUT', '/api/content', { rev, content: broken }); ok('bad link and image refused', r.s === 400 && r.b.list.length === 2, JSON.stringify(r.b))
  ok('nonsense refused', (await call('PUT', '/api/content', { rev, content: { venues: [] } })).s === 400)
  ok('stale edit refused', (await call('PUT', '/api/content', { rev: 'old', content })).s === 409)
  ok('svg with code refused', (await call('POST', '/api/images?kind=logos&name=x', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')).s === 400)
  ok('not an image refused', (await call('POST', '/api/images?kind=logos&name=x', '<html></html>')).s === 400)
  const up = await call('POST', '/api/images?kind=logos&name=../../evil.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'); ok('file name made safe', up.b.file === 'evil.svg' && existsSync(join(env.CONTENT_DIR, 'logos/evil.svg')), JSON.stringify(up.b))
  for (const p of ['/private/admin.json', '/..%2fprivate%2fadmin.json', '/%2e%2e/private/admin.json', '/server.mjs', '/%00']) ok(`hidden ${p}`, (await fetch(U + p)).status === 404)

  b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('pageerror', e => errs.push(String(e))); p.setDefaultTimeout(5000)
  await p.goto(U + '/admin'); await p.fill('#pw', pw); await p.click('.door .btn'); await p.waitForSelector('.sides')
  await p.click('nav button:has-text("Extracurricular")'); await p.click('[aria-label="Edit Enliven"]')
  await p.getByLabel('Title', { exact: true }).first().fill('My clubs'); ok('preview follows typing', await p.locator('.picked h3').textContent() === 'My clubs')
  await p.click('text=Add a pill'); await p.keyboard.press('Control+a'); await p.locator('.rows:has(legend:text-is("Pills")) .row input').fill('Chess')
  await p.click('text=Add a book'); await p.click('text=Add a page'); await p.locator('.rows .row').last().getByLabel('Text').fill('First.\n\nSecond.')
  await p.locator('.rows .pick.photos').first().click(); await p.setInputFiles('#file', 'public/photos/village.jpg'); await p.waitForSelector('#picker:not([open])', { state: 'attached' })
  await p.click('text=Open the book'); await p.waitForSelector('#reader.open'); await p.keyboard.press('Escape'); await p.waitForSelector('#reader:not([open])', { state: 'attached' })
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '_edit.png' })
  await p.click('text=Add a card on the right'); await p.keyboard.type('Extra'); await p.click('[aria-label="Delete Extra"]'); ok('card added and deleted', !await p.locator('[aria-label="Edit Extra"]').count())
  await p.click('#undo'); ok('undo brings it back', await p.locator('[aria-label="Edit Extra"]').count() === 1)
  await p.click('#save'); await p.waitForFunction(() => document.querySelector('#state').textContent === 'Everything is saved')
  const c = json().venues[3].cards, k = c.find(x => x.title === 'My clubs'); ok('all of it saved', k?.tags?.[0] === 'Chess' && k.book.pages.length === 2 && k.book.pages[1].text.length === 2 && existsSync(join(env.CONTENT_DIR, 'photos', k.book.pages[0].photo)) && c.at(-1).title === 'Extra', JSON.stringify(k))
  ok('older version kept', readdirSync(join(env.PRIVATE_DIR, 'history')).length === 1)
  await p.getByLabel('Name in the menu').fill(''); await p.click('#save'); await p.waitForSelector('.problems'); ok('says what is wrong', /menu/.test(await p.locator('.problems').textContent()))
  await p.setViewportSize({ width: 390, height: 844 }); ok('laptop only', await p.locator('#small').isVisible() && !await p.locator('#app').isVisible())
  ok('no page errors', !errs.length, errs.join())
  for (let i = 0; i < 10; i++) await call('POST', '/api/login', { password: 'nope' }); ok('guessing is stopped', (await call('POST', '/api/login', { password: pw })).s === 429)
} catch (e) { ok('ran to the end', false, String(e).slice(0, 600)) }
await b?.close(); srv.kill(); rmSync(dir, { recursive: true }); process.exitCode = +!!bad
