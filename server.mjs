// Serves the built site and the editor's API.   npm run password  (once)   npm run build   npm start
// Needs a host that runs Node and keeps its disk: saves go to public/content.json and public/{photos,logos}, older versions to private/history.
import http from 'node:http'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { extname, join, sep } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { promisify } from 'node:util'
import { brotliCompress } from 'node:zlib'
import { check } from './src/check.js'

const HERE = import.meta.dirname, PUB = process.env.CONTENT_DIR || join(HERE, 'public'), PRIV = process.env.PRIVATE_DIR || join(HERE, 'private'), DIST = join(HERE, 'dist')
const DATA = join(PUB, 'content.json'), KEY = join(PRIV, 'admin.json'), HOURS = 12
const hash = promisify(scrypt), squeeze = promisify(brotliCompress)

// ---- password: only its scrypt hash is stored
const key = () => readFile(KEY, 'utf8').then(JSON.parse, () => null)
async function setPassword(pw) {
  if (pw.length < 10) throw new Error('Use at least 10 characters.')
  const salt = randomBytes(16).toString('hex'); await mkdir(PRIV, { recursive: true })
  await writeFile(KEY, JSON.stringify({ salt, hash: (await hash(pw, salt, 64)).toString('hex') }), { mode: 0o600 })
}

// ---- API
const sessions = new Map(), tries = new Map()   // in memory: a restart signs everyone out
const fail = (code, error) => Object.assign(new Error(error), { code })
async function body(req, max) { const parts = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) throw fail(413, 'That is too large.'); parts.push(c) } return Buffer.concat(parts) }
const token = req => /(?:^|; )editor=([\w-]+)/.exec(req.headers.cookie || '')?.[1]
async function signedIn(req) { const s = sessions.get(token(req)); return !!s && s.until > Date.now() && s.key === (await key())?.hash }   // a new password ends old sessions
const rev = text => createHash('sha256').update(text).digest('hex').slice(0, 16)
const cookie = (req, value, age) => `editor=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`
const kindOf = q => { const k = q.get('kind'); if (k !== 'photos' && k !== 'logos') throw fail(400, 'Unknown kind of image.'); return k }
const IMAGE = /\.(png|jpe?g|webp|gif|svg)$/i

function imageType(b) {
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.toString('latin1', 0, 4) === 'GIF8') return 'gif'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  const t = b.toString('utf8'); if (/^\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(t) && /<svg[\s>]/i.test(t)) { if (/<script|<foreignobject|\son\w+\s*=|javascript:/i.test(t)) throw fail(400, 'That SVG contains code, so it was refused.'); return 'svg' }
  throw fail(400, 'Use a PNG, JPG, WebP, GIF or SVG image.')
}

let saving = Promise.resolve()   // one save at a time
async function save({ rev: base, content }) {
  const old = await readFile(DATA, 'utf8')
  if (base !== rev(old)) throw fail(409, 'The site was changed somewhere else since you opened this page. Reload to get that version; copy anything you want to keep first.')
  const bad = check(content, (kind, f) => existsSync(join(PUB, kind, f))); if (bad.length) throw Object.assign(fail(400, 'Not saved.'), { list: bad })
  const history = join(PRIV, 'history'), text = JSON.stringify(content, null, 2) + '\n'; await mkdir(history, { recursive: true })
  await writeFile(join(history, new Date().toISOString().replace(/:/g, '-') + '.json'), old)
  for (const f of (await readdir(history)).sort().slice(0, -100)) await rm(join(history, f))
  await writeFile(DATA + '.tmp', text); await rename(DATA + '.tmp', DATA); return { rev: rev(text) }
}

const routes = {
  'GET /api/me': async req => ({ ready: !!await key(), signedIn: await signedIn(req) }),
  'POST /api/login': async (req, res) => {
    const who = req.socket.remoteAddress, now = Date.now(), t = tries.get(who)?.until > now ? tries.get(who) : { n: 0, until: now + 15 * 60e3 }
    if (t.n >= 10) throw fail(429, 'Too many wrong passwords. Try again in 15 minutes.')
    t.n++; tries.set(who, t)
    const k = await key(), { password } = JSON.parse(await body(req, 2000)); if (!k) throw fail(403, 'No password has been set yet.')
    if (typeof password !== 'string' || !timingSafeEqual(await hash(password, k.salt, 64), Buffer.from(k.hash, 'hex'))) throw fail(401, 'That is not the password.')
    tries.delete(who); for (const [id, s] of sessions) if (s.until < now) sessions.delete(id)
    const id = randomBytes(32).toString('base64url'); sessions.set(id, { until: now + HOURS * 3600e3, key: k.hash }); res.setHeader('Set-Cookie', cookie(req, id, HOURS * 3600)); return {}
  },
  'POST /api/logout': async (req, res) => { sessions.delete(token(req)); res.setHeader('Set-Cookie', cookie(req, '', 0)); return {} },
  'GET /api/content': async () => { const text = await readFile(DATA, 'utf8'); return { rev: rev(text), content: JSON.parse(text) } },
  'PUT /api/content': async req => { const b = JSON.parse(await body(req, 2e6)); return saving = saving.catch(() => {}).then(() => save(b)) },
  'GET /api/images': async (req, res, q) => (await readdir(join(PUB, kindOf(q)))).filter(f => IMAGE.test(f)).sort(),
  'POST /api/images': async (req, res, q) => {
    const kind = kindOf(q), b = await body(req, 8e6), type = imageType(b), mono = q.get('gold') && type !== 'svg' ? '-mono' : ''
    const name = (q.get('name') || '').replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'image'
    for (let i = 1; ; i++) { const f = `${name}${i > 1 ? '-' + i : ''}${mono}.${mono ? 'png' : type}`; if (mono && type !== 'png') throw fail(400, 'A gold icon must be an SVG or a PNG with a clear background.')
      try { await writeFile(join(PUB, kind, f), b, { flag: 'wx' }); return { file: f } } catch (e) { if (e.code !== 'EEXIST') throw e } }
  },
}
const OPEN = ['GET /api/me', 'POST /api/login']

export async function api(req, res) {
  const url = new URL(req.url, 'http://x'); if (!url.pathname.startsWith('/api/')) return false
  const name = `${req.method} ${url.pathname}`; let code = 200, out
  try {
    if (!Object.hasOwn(routes, name)) throw fail(404, 'Not found.')
    if (req.method !== 'GET' && req.headers['x-editor'] !== '1') throw fail(403, 'Refused.')   // other sites cannot send this header
    if (!OPEN.includes(name) && !await signedIn(req)) throw fail(401, 'Please sign in again.')
    out = await routes[name](req, res, url.searchParams)
  } catch (e) { code = Number.isInteger(e.code) ? e.code : e instanceof SyntaxError ? 400 : 500; if (code === 500) console.error(e); out = { error: code === 500 ? 'Something went wrong on the server.' : e.message, list: e.list } }
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(out)); return true
}

// ---- files: public/ first, so saves show at once, then the build
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf', '.bin': 'application/octet-stream' }
const packed = new Map()
async function files(req, res) {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { path = '\0' }
  path = path === '/' ? '/index.html' : /^\/admin\/?$/.test(path) ? '/admin.html' : path
  const ext = extname(path); let file, s
  if (!path.includes('\0') && TYPES[ext] && (req.method === 'GET' || req.method === 'HEAD')) for (const root of [PUB, DIST]) { const f = join(root, path); if (f.startsWith(root + sep) && (s = await stat(f).catch(() => null))?.isFile()) { file = f; break } }
  if (!file) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
  const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`
  const head = { 'Content-Type': TYPES[ext], ETag: tag, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }
  if (ext === '.svg') head['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; img-src data:"
  if (req.headers['if-none-match'] === tag) return res.writeHead(304, head).end()
  if (['.html', '.js', '.css', '.json', '.svg'].includes(ext) && /\bbr\b/.test(req.headers['accept-encoding'] || '')) {
    let hit = packed.get(file); if (hit?.tag !== tag) packed.set(file, hit = { tag, data: await squeeze(await readFile(file)) })
    return res.writeHead(200, { ...head, 'Content-Encoding': 'br', Vary: 'Accept-Encoding', 'Content-Length': hit.data.length }).end(req.method === 'HEAD' ? undefined : hit.data)
  }
  res.writeHead(200, { ...head, 'Content-Length': s.size }); if (req.method === 'HEAD') return res.end()
  createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

if (process.argv[1] === import.meta.filename) {
  if (process.argv[2] === 'password') {
    const rl = createInterface({ input: process.stdin, output: process.stdout }), pw = await rl.question('New password for the editor (at least 10 characters): '); rl.close()
    try { await setPassword(pw); console.log('Saved. Sign in at /admin') } catch (e) { console.error(e.message); process.exitCode = 1 }
  } else {
    const port = +process.env.PORT || 8080
    http.createServer(async (req, res) => { try { await api(req, res) || await files(req, res) } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end() } }).listen(port, () => console.log(`http://localhost:${port}   editor: /admin`))
  }
}
