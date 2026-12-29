// node tools/textures.mjs   Paints the pictures the outdoors is laid with, each joining on to itself: public/world/stones.webp (cobbles 4.5 m across, lit softly from the left; its alpha is how high each point stands) and turf.webp (grass, 3 m; alpha: rough and smooth), bark.webp (furrowed bark, grey; alpha: how high it stands), marble.webp (honey marble, 7 m, pale; world.js gives it its light), and sprig.webp (two leafy sprigs side by side, pale, coloured by the leaf they stand for). Needs `npm i --no-save sharp`.
import sharp from 'sharp'

const hash = (x, y, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }, mod = (a, n) => ((a % n) + n) % n
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const noise = (x, y, n, k) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j), h = (a, b) => hash(mod(a, n), mod(b, n), k); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v }
const fbm = (x, y, n, k, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x * n, y * n, n, k + i); t += a; a *= .5; n *= 2 } return s / t }
const enc = v => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2))

{ const N = 1024, G = 12, h = new Float32Array(N * N), id = new Int32Array(N * N)
  for (let q = 0; q < N * N; q++) {
    const u = q % N / N, v = Math.floor(q / N) / N, x = (u + .016 * (fbm(u, v, 9, 3) - .5)) * G, y = (v + .016 * (fbm(u, v, 9, 7) - .5)) * G, ci = Math.floor(x), cj = Math.floor(y); let a = 9, b = 9, who = 0
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = mod(i, G), r = mod(j, G), dx = i + .5 * (r % 2) + .5 + .5 * (hash(p, r, 1) - .5) - x, dy = j + .5 + .42 * (hash(p, r, 2) - .5) - y, d = Math.hypot(dx * .92, dy * 1.08) - .10 * hash(p, r, 5); if (d < a) { b = a; a = d; who = r * G + p } else if (d < b) b = d }
    id[q] = who; const e = b - a; h[q] = sm(.05, .42, e) ** .62 * (1 - .10 * hash(who, 9)) + .05 * (fbm(u, v, 24, 11) - .5) * sm(.1, .3, e) }
  const out = Buffer.alloc(N * N * 4), L = [-.55, -.42, .72]
  for (let q = 0; q < N * N; q++) {
    const i = q % N, j = Math.floor(q / N), H = (a, b) => h[mod(j + b, N) * N + mod(i + a, N)], nx = (H(-2, 0) - H(2, 0)) * 4.2, ny = (H(0, -2) - H(0, 2)) * 4.2, l = 1 / Math.hypot(nx, ny, 1), lit = .52 + .66 * Math.max(0, (nx * L[0] + ny * L[1] + L[2]) * l), k = id[q], t = hash(k, 3), v = .84 + .30 * hash(k, 4), grain = .9 + .2 * fbm(i / N, j / N, 48, 21, 3)
    const stone = (t < .6 ? [.47, .415, .35] : t < .85 ? [.40, .375, .37] : [.50, .42, .33]).map(c => c * v * lit * grain), m = fbm(i / N, j / N, 16, 31), earth = [.085, .068, .042].map((c, n) => c + ([.052, .082, .022][n] - c) * sm(.38, .62, m)), up = sm(.10, .40, h[q]), moss = .30 * sm(.5, .72, m) * (1 - sm(.4, .95, h[q]))
    for (let c = 0; c < 3; c++) out[q * 4 + c] = enc((earth[c] + (stone[c] - earth[c]) * up) * (1 - moss) + [.075, .11, .028][c] * moss)
    out[q * 4 + 3] = Math.round(255 * Math.min(1, Math.max(.03, h[q]))) }
  await sharp(out, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 78, alphaQuality: 80, effort: 6 }).toFile('public/world/stones.webp') }
{ // turf: thousands of short soft strokes, dark ones first, light ones over them
  const N = 512, col = new Float32Array(N * N * 3), hi = new Float32Array(N * N); for (let q = 0; q < N * N; q++) { const m = fbm(q % N / N, Math.floor(q / N) / N, 6, 41); for (let c = 0; c < 3; c++) col[q * 3 + c] = [.075, .115, .026][c] * (.75 + .5 * m); hi[q] = m }
  for (let s = 0; s < 15000; s++) { const f = s / 15000, x = hash(s, 1) * N, y = hash(s, 2) * N, a = -Math.PI / 2 + (hash(s, 3) - .5) * 2.2, len = 9 + 15 * hash(s, 4), bend = (hash(s, 5) - .5) * .09, k = (.55 + .75 * f) * (.8 + .4 * hash(s, 6)), tone = hash(s, 7), c0 = tone < .75 ? [.155, .225, .052] : tone < .93 ? [.22, .265, .075] : [.27, .25, .10]
    for (let i = 0; i < len; i++) { const b = a + bend * i, X = mod(Math.round(x + Math.cos(b) * i), N), Y = mod(Math.round(y + Math.sin(b) * i), N), t = i / len; for (const [dx, w] of [[0, .85], [1, .45]]) { const q = Y * N + mod(X + dx, N); for (let c = 0; c < 3; c++) col[q * 3 + c] += (c0[c] * k * (.6 + .6 * t) - col[q * 3 + c]) * w; hi[q] += ((.35 + .65 * f * t) - hi[q]) * w * .5 } } }
  const out = Buffer.alloc(N * N * 4); for (let q = 0; q < N * N; q++) { for (let c = 0; c < 3; c++) out[q * 4 + c] = enc(col[q * 3 + c]); out[q * 4 + 3] = Math.round(255 * Math.min(1, Math.max(.03, hi[q]))) }
  await sharp(out, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 70, alphaQuality: 70, effort: 6 }).toFile('public/world/turf.webp') }

{ // bark: long plates between deep winding furrows, cracked across, with a fine grain
  const N = 512, h = new Float32Array(N * N)
  for (let q = 0; q < N * N; q++) { const u = q % N / N, v = Math.floor(q / N) / N; let top = 0
    for (const [n, m, k, w] of [[10, 3, 61, 1], [22, 7, 67, .8]]) { const x = (u + .085 * (fbm(u, v, 4, k + 1) - .5) + .02 * (fbm(u, v, 20, k + 2) - .5)) * n, y = (v + .10 * (fbm(u, v, 6, k + 4) - .5)) * m, ci = Math.floor(x), cj = Math.floor(y); let a = 9, b = 9; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 2; i++) { const P = mod(i, n), Q = mod(j, m), dx = i + .5 + .7 * (hash(P, Q, k) - .5) - x, dy = (j + .5 + .8 * (hash(P, Q, k + 1) - .5) - y) * .62, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d } else if (d < b) b = d }
      const plate = sm(.0, .46, b - a) ** .7; top = k === 61 ? plate : top * (1 - .38 * (1 - plate)) }
    h[q] = top * (.72 + .28 * fbm(u, v, 32, 81, 3)) }
  const out = Buffer.alloc(N * N * 4); for (let q = 0; q < N * N; q++) { const i = q % N, j = Math.floor(q / N), H = (a, b) => h[mod(j + b, N) * N + mod(i + a, N)], slope = (H(2, 0) - H(-2, 0)) * .55 + (H(0, 2) - H(0, -2)) * .25, l = Math.max(.05, (.20 + .52 * h[q]) * (1 + slope)), m = fbm(i / N, j / N, 5, 91); out[q * 4] = enc(l * (.98 + .06 * m)); out[q * 4 + 1] = enc(l); out[q * 4 + 2] = enc(l * (1.03 - .08 * m)); out[q * 4 + 3] = Math.round(255 * Math.min(1, Math.max(.03, h[q]))) }
  await sharp(out, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 72, alphaQuality: 70, effort: 6 }).toFile('public/world/bark.webp') }
{ // sprigs: leaves on a bent twig, each with two halves, a midrib and a few veins; the colour runs out past the edges, so nothing pale rims them from afar
  const S = 256, leaf = (x, y, a, l, w, tone, id) => { const g = k => { const v = Math.round(Math.min(255, 255 * tone * k)); return `rgb(${v},${v},${Math.round(v * .94)})` }, veins = [.25, .42, .58, .74].map(t => [-1, 1].map(s => `M${l * t} 0Q${l * (t + .07)} ${s * w * .22} ${l * (t + .17)} ${s * w * .40 * Math.sin(Math.PI * Math.min(.95, t + .12))}`).join('')).join('')
    return `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C${l * .22} ${-w * .72} ${l * .68} ${-w * .62} ${l} 0Z" fill="${g(1.0)}"/><path d="M0 0C${l * .22} ${w * .72} ${l * .68} ${w * .62} ${l} 0Z" fill="${g(.80)}"/><path d="${veins}" stroke="${g(.70)}" stroke-width="1.1" fill="none" opacity=".7"/><path d="M-4 0L${l * .95} 0" stroke="${g(1.14)}" stroke-width="1.8"/></g>` }
  const sprig = k => { const r = i => hash(i, k, 5), at = t => [16 + 196 * t, 128 + (k ? -1 : 1) * 26 * Math.sin(t * 2.6)], tw = [0, .25, .5, .75, 1].map(t => at(t).join(' ')).join('L'); let s = `<path d="M${tw}" stroke="#8a7c62" stroke-width="3.4" fill="none" stroke-linejoin="round"/>`
    const n = 9, order = Array.from({ length: n }, (_, i) => i).sort((a, b) => r(a + 20) - r(b + 20)); for (const i of order) { const t = .06 + .84 * i / (n - 1), [x, y] = at(t), side = i % 2 ? 1 : -1; s += leaf(x, y, side * (72 - 34 * t + 16 * (r(i) - .5)), (92 - 26 * t) * (.88 + .24 * r(i + 9)), 46 - 10 * t, .74 + .24 * r(i + 40)) }
    const [x, y] = at(.94); return s + leaf(x - 6, y, (r(77) - .5) * 24, 54, 34, .97) }
  const svg = back => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S * 2}" height="${S}">${back ? `<rect width="100%" height="100%" fill="${back}"/>` : ''}<g>${sprig(0)}</g><g transform="translate(${S} 0)">${sprig(1)}</g></svg>`)
  const alpha = await sharp(svg()).ensureAlpha().extractChannel(3).raw().toBuffer(), rgb = await sharp(svg('#c4c4b8')).removeAlpha().raw().toBuffer(), out = Buffer.alloc(S * S * 8); for (let q = 0; q < S * S * 2; q++) { rgb.copy(out, q * 4, q * 3, q * 3 + 3); out[q * 4 + 3] = alpha[q] }
  await sharp(out, { raw: { width: S * 2, height: S, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, exact: true, effort: 6 }).toFile('public/world/sprig.webp') }

{ // marble: slow clouds and a few thin veins that branch and fade
  const N = 512, out = Buffer.alloc(N * N * 3), vein = (u, v, n, k, w) => { const f = fbm(u + .16 * (fbm(u, v, 3, k + 5) - .5), v + .16 * (fbm(u, v, 3, k + 9) - .5), n, k, 5); return Math.max(0, 1 - Math.abs(f - .5) / w) ** 1.6 }
  for (let q = 0; q < N * N; q++) { const u = q % N / N, v = Math.floor(q / N) / N, cloud = fbm(u, v, 3, 101, 5), a = vein(u, v, 3, 111, .020) * sm(.42, .62, fbm(u, v, 4, 117)), b = vein(u, v, 5, 131, .014) * .5 * sm(.45, .62, fbm(u, v, 5, 137)), l = .80 + .26 * (cloud - .5), k = Math.min(1, a + b); [[1, .62], [.965, .50], [.90, .36]].forEach(([c, d], i) => { out[q * 3 + i] = enc(l * c * (1 - k * .55) + k * .55 * d * .8) }) }
  await sharp(out, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile('public/world/marble.webp') }
