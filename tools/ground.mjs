// node tools/ground.mjs   Takes the coarse outdoor pieces out of the baked world (blender/build.sh): the ground with its stones and blades of grass, the pines and the rocks. src/nature.js draws finer ones in their place.
// What it keeps of them is where they stood and the light that fell on them: public/world/land.json and public/world/light.bin. Run once after each new bake; files already done are left alone.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { gunzipSync, gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { px, gz, OFF, ROWS, half, noise, ss } from '../src/land.js'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), dry = process.argv[2] === 'dry'
const near = (list, v) => { let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; list[m] <= v ? lo = m : hi = m } return Math.abs(list[lo] - v) < Math.abs(list[hi] - v) ? lo : hi }
const W = OFF.length, sum = new Float64Array(ROWS.length * W * 4), SNOW = [.86, .9, .97], pines = [], rocks = [], caps = []
const snowOf = (x, y, up, path) => { let k = Math.min(1, Math.max(0, (y - 74 + 5 * Math.sin(x * .9 + y * .4)) / 22)) * Math.min(1, Math.max(0, (Math.abs(up) - .3) / .4)) * .88; return k * (path ? .55 : 1) }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

const docs = {}
for (const f of ['village', 'beyond']) {
  const doc = docs[f] = await io.readBinary(gunzipSync(readFileSync(`public/world/${f}.bin`)))
  for (const room of doc.getRoot().listScenes()[0].listChildren()) {
    const M = room.getWorldMatrix(), tiles = [], ids = new Map(), up = [], P3 = []
    for (const node of room.listChildren()) for (const prim of node.getMesh().listPrimitives()) {
      const P = prim.getAttribute('POSITION'), C = prim.getAttribute('COLOR_0'), A = P.getArray(), n = P.getCount(), at = new Int32Array(n), v = [], light = []
      for (let i = 0; i < n; i++) { const k = `${A[i * P.getElementSize()]},${A[i * P.getElementSize() + 1]},${A[i * P.getElementSize() + 2]}`; let id = ids.get(k); if (id === undefined) { P.getElement(i, v); id = up.length; ids.set(k, id); up.push(id); P3.push([v[0] * M[0] + M[12], v[1] * M[5] + M[13], v[2] * M[10] + M[14]]) } at[i] = id; C.getElement(i, v); light.push(v.slice(0, 3).map(c => c * c * 4)) }
      tiles.push({ prim, at, light, I: prim.getIndices().getArray() })
    }
    const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    // the ground: every corner on the grid it was made of
    const grid = P3.map(([x, h, z]) => { const y = -z; if (y < -26.1 || y > 176.1) return -1; const o = x - px(y), i = near(OFF, o), j = near(ROWS, y); return Math.abs(OFF[i] - o) < .02 && Math.abs(ROWS[j] - y) < .02 && Math.abs(gz(px(ROWS[j]) + OFF[i], ROWS[j]) - (Math.abs(OFF[i]) < 2 ? .05 : 0) - h) < .03 ? j * W + i : -1 })
    for (const t of tiles) { t.ground = new Uint8Array(t.I.length / 3); for (let k = 0; k < t.I.length; k += 3) { const a = t.at[t.I[k]], b = t.at[t.I[k + 1]], c = t.at[t.I[k + 2]]; if (grid[a] >= 0 && grid[b] >= 0 && grid[c] >= 0) { t.ground[k / 3] = 1; continue } const r = top(a); up[top(b)] = r; up[top(c)] = r } }
    const parts = new Map()
    for (const t of tiles) for (let k = 0; k < t.I.length; k += 3) { if (t.ground[k / 3]) continue; const r = top(t.at[t.I[k]]); let p = parts.get(r); if (!p) parts.set(r, p = { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], lit: [0, 0, 0] }); p.n++; for (let q = 0; q < 3; q++) { const w = P3[t.at[t.I[k + q]]]; for (let c = 0; c < 3; c++) { p.lo[c] = Math.min(p.lo[c], w[c]); p.hi[c] = Math.max(p.hi[c], w[c]); p.lit[c] += t.light[t.I[k + q]][c] / 3 } } }
    const count = {}
    for (const p of parts.values()) {
      const s = p.hi.map((v, c) => v - p.lo[c]), x = (p.lo[0] + p.hi[0]) / 2, y = -(p.lo[2] + p.hi[2]) / 2, o = Math.abs(x - px(y)), h = p.lo[1] - gz(x, y), wide = Math.max(s[0], s[2]), lit = p.lit.map(v => v / p.n)
      if (p.n === 45 && wide < .75 && s[1] < .5 && o < half(y) + .8) { p.kind = 'stone'; caps.push([x, y, p]) }
      else if (p.n === 1 && y < 101 && s[1] < .5 && h > -.35 && h < .3) p.kind = 'blade'
      else if (y > 75 && y < 144.5 && p.n === 144 && wide > .4) { p.kind = 'bough'; pines.push([x, y, p.hi[1], wide / 2, lit, p.lo[1]]) }
      else if (y > 75 && y < 144.5 && p.n === 12 && s[1] > 2.5 && wide < 1) p.kind = 'trunk'
      else if (y > 75 && y < 140 && p.n === 42 && wide > .25 && Math.abs(h) < .9 && o > 1.5) { p.kind = 'rock'; rocks.push([x, y, wide / 2, lit]) }
      if (p.kind) count[p.kind] = (count[p.kind] || 0) + 1
    }
    let ground = 0
    for (const t of tiles) {
      const keep = []
      for (let k = 0; k < t.I.length; k += 3) {
        const a = [0, 1, 2].map(q => t.at[t.I[k + q]])
        if (t.ground[k / 3]) { ground++      // its own colour is known exactly (blender/world.py, terrain): what is left is the light
          const g = a.map(i => grid[i]), i0 = Math.min(...g.map(v => v % W)), j0 = Math.min(...g.map(v => Math.floor(v / W))), o = (OFF[i0] + OFF[i0 + 1]) / 2, y = ROWS[j0], kk = .5 + .3 * noise(o * 1.3, y), rk = ss(84, 104, y), gr = [.16, .215, .06].map((v, c) => (v * (.88 + .24 * kk) + [.07, .04, 0][c] * Math.max(0, kk - .4)) * (1 - rk) + [.27, .27, .31][c] * rk), m = 1 - ss(2.1, y > 60 || y < -4 ? 3.6 : 7, Math.abs(o) + .5 * noise(o * 3, y * 2) * .5)
          const x0 = px(y) + OFF[i0], base = mix(mix(gr, [.26, .19, .12], m), SNOW, snowOf(x0, y, 1, Math.abs(OFF[i0]) < 1.7 && y < 176))
          if (Math.abs(o) > half(y) - .2 || y > 140) for (let q = 0; q < 3; q++) { const l = t.light[t.I[k + q]], s = g[q] * 4; for (let c = 0; c < 3; c++) sum[s + c] += l[c] / base[c]; sum[s + 3]++ }
        } else { const p = parts.get(top(a[0])); if (p.kind === 'stone' && a.every(i => P3[i][1] > p.hi[1] - .035)) { p.cap ??= [0, 0, 0, 0]; for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) p.cap[c] += t.light[t.I[k + q]][c] / 3; p.cap[3]++ } if (!p.kind) keep.push(t.I[k], t.I[k + 1], t.I[k + 2]) }
      }
      if (keep.length === t.I.length || dry) continue
      if (!keep.length) { t.prim.dispose(); continue }
      const to = new Map(), idx = keep.map(i => { if (!to.has(i)) to.set(i, to.size); return to.get(i) })
      for (const s of t.prim.listSemantics()) { const a = t.prim.getAttribute(s), n = a.getElementSize(), A = a.getArray(), out = new A.constructor(to.size * n); for (const [i, j] of to) for (let c = 0; c < n; c++) out[j * n + c] = A[i * n + c]; a.setArray(out) }
      t.prim.getIndices().setArray(Uint16Array.from(idx))
    }
    console.log(room.getName(), { ground, ...count })
  }
}
if (!pines.length) { console.log('nothing to do: these files are done already'); process.exit() }
// under the stones the ground was dark: there the light is that on top of them
const cell = new Map(); for (const [x, y, p] of caps) if (p.cap) { const k = `${Math.round(x)},${Math.round(y)}`; cell.has(k) ? cell.get(k).push([x, y, p]) : cell.set(k, [[x, y, p]]) }
const grown = new Float32Array(ROWS.length * W * 3)
for (let j = 0; j < ROWS.length; j++) for (let i = 0; i < W; i++) { const y = ROWS[j], x = px(y) + OFF[i], s = [0, 0, 0, 0], q = (j * W + i) * 4
  if (y < 140 && Math.abs(OFF[i]) < half(y) + .3) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [u, v, p] of cell.get(`${Math.round(x) + a},${Math.round(y) + b}`) || []) { const w = Math.exp(-((u - x) ** 2 + (v - y) ** 2) * 1.4), base = mix([.452, .404, .354], SNOW, snowOf(u, v, 1, Math.abs(u - px(v)) < 1.7)); for (let c = 0; c < 3; c++) s[c] += w * p.cap[c] / p.cap[3] / base[c]; s[3] += w }
  const use = s[3] > .2 ? s : sum.slice(q, q + 4); for (let c = 0; c < 3; c++) grown[(j * W + i) * 3 + c] = use[3] ? use[c] / use[3] : -1 }
for (let n = 0; n < 40; n++) for (let j = 0; j < ROWS.length; j++) for (let i = 0; i < W; i++) { const q = (j * W + i) * 3; if (grown[q] >= 0) continue; const s = [0, 0, 0]; let m = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = i + a, f = j + b; if (e < 0 || f < 0 || e >= W || f >= ROWS.length) continue; const r = (f * W + e) * 3; if (grown[r] < 0) continue; for (let c = 0; c < 3; c++) s[c] += grown[r + c]; m++ } if (m) for (let c = 0; c < 3; c++) grown[q + c] = s[c] / m }
// the tiers of one pine stand over each other
const trees = []; for (const [x, y, hi, r, lit, lo] of pines.sort((a, b) => a[5] - b[5])) { const t = trees.find(t => Math.hypot(t.x - x, t.y - y) < .12); if (t) { t.n++; t.hi = Math.max(t.hi, hi); t.r = Math.max(t.r, r); t.lit = t.lit.map((v, c) => v + lit[c]) } else trees.push({ x, y, hi, r, n: 1, lit: [...lit] }) }
console.log('pines', trees.length, 'of', pines.length / 8, 'tiers', [...new Set(trees.map(t => t.n))], 'rocks', rocks.length); const q99 = [...grown].sort((a, b) => a - b); console.log('light', [0, .05, .5, .95, .999].map(t => +q99[Math.floor(t * (q99.length - 1))].toFixed(2)), 'pine lit', trees.slice(0, 4).map(t => t.lit.map(v => +(v / t.n).toFixed(3))))
if (dry) process.exit()
const r2 = v => +v.toFixed(2)
writeFileSync('public/world/land.json', JSON.stringify({ pines: trees.map(t => [r2(t.x), r2(t.y), r2(t.hi - gz(t.x, t.y)), r2(t.r), ...t.lit.map(v => +(v / t.n).toFixed(3))]), rocks: rocks.map(([x, y, r, l]) => [r2(x), r2(y), r2(r), ...l.map(v => +v.toFixed(3))]) }))
writeFileSync('public/world/light.bin', gzipSync(Uint8Array.from(grown, v => Math.round(Math.sqrt(Math.min(4, Math.max(0, v)) / 4) * 255)), { level: 9 }))
for (const f in docs) { for (const n of docs[f].getRoot().listNodes()) if (n.getMesh() && !n.getMesh().listPrimitives().length) n.dispose(); await docs[f].transform(prune()); const z = gzipSync(await io.writeBinary(docs[f]), { level: 9 }); writeFileSync(`public/world/${f}.bin`, z); console.log(f, (z.length / 1e6).toFixed(2), 'MB') }
