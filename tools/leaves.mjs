// node tools/leaves.mjs   After tools/ground.mjs: goes through the baked world once more and redraws what grows. Each flat leaf becomes a sprig (a picture, public/world/sprig.webp) in the same place and light, each rose gets curled petals, and the trunks, boughs and roots are taken out; src/nature.js draws them anew from where they stood (land.json). Files already done are left alone. `dry` only counts.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { gunzipSync, gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { px, gz } from '../src/land.js'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), dry = process.argv[2] === 'dry'
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), mid = l => [0, 1, 2].map(c => l.reduce((s, p) => s + p[c], 0) / l.length)
const TREES = [[-7, -5, 1.15, 1], [8.5, -4, 1.2, 0], [-14.5, 0, 1.3, 0], [16, 1, 1.4, 1], [-15, 26, 1.2, 1], [16, 36, 1.2, 0], [-8, 42, 1.15, 0], [-12, 50, 1.3, 1], [9, 43.5, 1, 1], [-7.5, 58, 1.2, 0], [19, 52, 1.4, 0], [18, 63, 1.4, 1], [-13, 65, 1.3, 0], [8, 70, 1.1, 1], [-7, 71, 1.1, 1], [-24, 38, 1.7, 0], [27, 33, 1.7, 1], [27, 17, 1.7, 0], [-28, 10, 1.7, 1]].map(([x, y, k]) => ({ x, y, k, crowns: [] }))      // blender/world.py, village
const dead = [], hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }, docs = {}; let leaves = 0, roses = 0
// a rose of twelve petals: five outside, four, three; each a little bowl with a curled lip
const petals = (() => { const out = []; [[5, 1, .80, 1], [4, .70, .98, .9], [3, .40, 1.08, .78]].forEach(([n, R, H, k], layer) => { for (let i = 0; i < n; i++) { const v = [], a0 = i / n * 6.283 + layer * .55, half = 3.6 / n; for (const [t, r, h, c] of [[0, .30, 0, .50], [.55, .93, .50, .84], [1, 1.10, 1, 1.22]]) for (const s of [-1, 0, 1]) { const a = a0 + s * half * (t > .9 ? .74 : 1), q = R * r * (1 - .05 * s * s); v.push([Math.cos(a) * q, H * (h - (t > .9 ? .20 * s * s : 0)), Math.sin(a) * q, c * k * (s ? .92 : 1.05)]) } out.push(v) } }); return out })()

for (const f of ['village', 'beyond', 'int']) {
  const doc = docs[f] = await io.readBinary(gunzipSync(readFileSync(`public/world/${f}.bin`))), buffer = doc.getRoot().listBuffers()[0]
  if (doc.getRoot().listNodes().some(n => n.getName().startsWith('leaf_'))) { console.log(f, 'is done already'); delete docs[f]; continue }
  for (const room of doc.getRoot().listScenes()[0].listChildren()) {
    const M = room.getWorldMatrix(), tiles = [], ids = new Map(), up = [], P3 = []
    for (const node of room.listChildren()) for (const prim of node.getMesh()?.listPrimitives() || []) {
      const P = prim.getAttribute('POSITION'), C = prim.getAttribute('COLOR_0'), A = P.getArray(), z = P.getElementSize(), n = P.getCount(), at = new Int32Array(n), v = [], own = []
      for (let i = 0; i < n; i++) { const k = `${A[i * z]},${A[i * z + 1]},${A[i * z + 2]}`; let id = ids.get(k); if (id === undefined) { P.getElement(i, v); id = up.length; ids.set(k, id); up.push(id); P3.push([v[0] * M[0] + M[12], v[1] * M[5] + M[13], v[2] * M[10] + M[14]]) } at[i] = id; C.getElement(i, v); own.push(v.slice(0, 3)) }
      tiles.push({ node, prim, at, own, I: prim.getIndices().getArray(), P, C })
    }
    const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (const t of tiles) for (let k = 0; k < t.I.length; k += 3) { const r = top(t.at[t.I[k]]); up[top(t.at[t.I[k + 1]])] = r; up[top(t.at[t.I[k + 2]])] = r }
    const parts = new Map()
    for (const t of tiles) for (let k = 0; k < t.I.length; k += 3) { const r = top(t.at[t.I[k]]); let p = parts.get(r); if (!p) parts.set(r, p = { t, n: 0, ids: new Set(), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], lit: [0, 0, 0] }); p.n++; for (let q = 0; q < 3; q++) { const i = t.at[t.I[k + q]], w = P3[i]; p.ids.add(i); for (let c = 0; c < 3; c++) { p.lo[c] = Math.min(p.lo[c], w[c]); p.hi[c] = Math.max(p.hi[c], w[c]); p.lit[c] += t.own[t.I[k + q]][c] ** 2 / 3 } } }
    const rings = [], count = {}
    for (const p of parts.values()) {
      const s = sub(p.hi, p.lo), m = p.hi.map((v, c) => (v + p.lo[c]) / 2), y = -m[2], wide = Math.max(s[0], s[2]); p.lit = p.lit.map(v => v / p.n)
      if (p.n === 2 && p.ids.size === 4 && Math.max(...s) < .9) { const q = [...p.ids].map(i => P3[i]), c = mid(q), r = q.map(v => sub(v, c)); let j = 1; for (const k of [2, 3]) if (len(r[0].map((v, n) => v + r[k][n])) < len(r[0].map((v, n) => v + r[j][n]))) j = k
        const [a, b] = [1, 2, 3].filter(k => k !== j), d1 = sub(r[0], r[j]).map(v => v / 2), d2 = sub(r[a], r[b]).map(v => v / 2), [u, w] = len(d1) > len(d2) ? [d1, d2] : [d2, d1], k = len(u) / len(w); if (k > 1.6 && k < 2.5 && Math.abs(dot(u, w)) / len(u) / len(w) < .22) { p.kind = 'leaf'; p.leaf = [c, u, w]; (p.t.leaves ||= []).push(p) } }
      else if ((p.n === 28 || p.n === 24 || p.n === 12 || p.n === 14 || p.n === 6 || p.n === 7) && wide < .34 && s[1] < .36) rings.push([p, m, wide])
      else if (p.n === 80 && room.getName() === 'village' && wide > 1.2) { const t = TREES.map(t => [Math.hypot(t.x - m[0], t.y - y), t]).sort((a, b) => a[0] - b[0])[0]; if (t[0] < 3.2 * t[1].k) { t[1].crowns.push([...m.map((v, c) => +(c === 2 ? -v : v).toFixed(2)), +(wide / 2 / .72).toFixed(2)]); t[1].lit = p.lit } }
      else if ((p.n === 48 || p.n === 20) && room.getName() === 'village' && TREES.some(t => Math.hypot(t.x - m[0], t.y - y) < 1.5 * t.k && s[1] > (p.n === 48 ? 3 : .8) * t.k)) p.kind = 'trunk'
      else if (room.getName() === 'forest' && p.n === 112 && s[1] > 3) { p.kind = 'dead'; const low = [...p.ids].map(i => P3[i]).sort((a, b) => a[1] - b[1]).slice(0, 7), b = mid(low); dead.push([b[0], -b[2], p.lit]) }
    }
    // the parts of a rose stand one in the other
    const grid = new Map(), key = (x, z) => `${Math.round(x * 12)},${Math.round(z * 12)}`; for (const r of rings) { const k = key(r[1][0], r[1][2]); grid.has(k) ? grid.get(k).push(r) : grid.set(k, [r]) }
    for (const r of rings.filter(r => r[0].n >= 24).sort((a, b) => b[2] - a[2])) { const [p, m, wide] = r; if (p.kind) continue; const near = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get(`${Math.round(m[0] * 12) + a},${Math.round(m[2] * 12) + b}`) || []) if (q !== r && !q[0].kind && q[2] < wide * .86 && Math.hypot(q[1][0] - m[0], q[1][2] - m[2]) < wide * .10 && Math.abs(q[1][1] - m[1]) < wide * .55) near.push(q)
      if (near.filter(q => q[0].n >= 24).length < 2) continue; p.kind = 'rose'; for (const q of near) q[0].kind = 'heart'; (p.t.roses ||= []).push([p, m[0], p.lo[1], m[2], wide / 2]) }
    // boughs and roots of the bare trees: thin tubes of their colour within reach of one
    if (room.getName() === 'forest') for (const p of parts.values()) if (!p.kind) { const m = p.hi.map((v, c) => (v + p.lo[c]) / 2), s = sub(p.hi, p.lo), y = -m[2], d = Math.min(...dead.map(d => Math.hypot(d[0] - m[0], d[1] - y))), h = p.lo[1] - gz(m[0], y); if ((p.n === 20 && h < .35 && d < 1.8) || ([48, 40, 32, 24, 56, 16].includes(p.n) && d < 9 && h > 1.2 && Math.max(...s) > .5)) p.kind = 'bough' }
    for (const p of parts.values()) if (p.kind) count[p.kind] = (count[p.kind] || 0) + 1; console.log(room.getName(), count); leaves += count.leaf || 0; roses += count.rose || 0
    if (dry) continue
    const inv = p => [0, 1, 2].map(c => Math.max(-32767, Math.min(32767, Math.round((p[c] - M[12 + c]) / M[c * 5] * 32767)))), acc = (a, t, n = true) => doc.createAccessor().setArray(a).setType(t).setNormalized(n).setBuffer(buffer)
    for (const t of tiles) {
      const keep = []; for (let k = 0; k < t.I.length; k += 3) if (!parts.get(top(t.at[t.I[k]])).kind) keep.push(t.I[k], t.I[k + 1], t.I[k + 2])
      const pos = [], col = [], idx = [], full = t.C.getComponentType() === 5121 ? 255 : 65535, to = new Map(), pa = t.P.getArray(), pz = t.P.getElementSize(), ca = t.C.getArray(), cz = t.C.getElementSize()
      for (const i of keep) { if (!to.has(i)) { to.set(i, to.size); pos.push(pa[i * pz], pa[i * pz + 1], pa[i * pz + 2]); for (let c = 0; c < cz; c++) col.push(ca[i * cz + c]) } idx.push(to.get(i)) }
      const enc = (l, k) => { const o = l.map(v => Math.round(Math.sqrt(Math.min(1, Math.max(0, v * k))) * full)); return cz === 4 ? [...o, full] : o }
      for (const [p, x, y, z, r] of t.roses || []) { const turn = hash(x * 3 + z) * 6.283, c = Math.cos(turn), s = Math.sin(turn), big = r * 1.12; for (const v of petals) { const n = pos.length / 3; for (const [a, h, b, k] of v) { pos.push(...inv([x + (a * c - b * s) * big, y + h * r * 1.05, z + (a * s + b * c) * big])); col.push(...enc(p.lit, k * 1.12)) } for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = n + j * 3 + i; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3) } } }
      if (!idx.length) t.node.dispose()
      else { const big = pos.length / 3 > 65535; t.prim.setIndices(acc(big ? Uint32Array.from(idx) : Uint16Array.from(idx), 'SCALAR', false)); t.prim.setAttribute('POSITION', acc(Int16Array.from(pos), 'VEC3')); t.prim.setAttribute('COLOR_0', acc(full === 255 ? Uint8Array.from(col) : Uint16Array.from(col), cz === 4 ? 'VEC4' : 'VEC3')) }
      if (t.leaves) { const lp = [], lc = [], lu = [], li = []; t.leaves.forEach((p, k) => { const [c, u, w] = p.leaf, n = k * 4, flip = hash(c[0] * 7 + c[2] * 3) < .5 ? 0 : 65535, half = hash(c[1] * 11 + c[0]) < .5 ? 0 : 32768; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { lp.push(...inv(c.map((v, i) => v + u[i] * a * 1.38 + w[i] * b * 2.5))); lc.push(...enc(p.lit, 1)); lu.push(half + (a > 0 ? 32767 : 0), b > 0 ? 65535 - flip : flip) } li.push(n, n + 1, n + 2, n, n + 2, n + 3) })
        const prim = doc.createPrimitive().setIndices(acc(lp.length / 3 > 65535 ? Uint32Array.from(li) : Uint16Array.from(li), 'SCALAR', false)).setAttribute('POSITION', acc(Int16Array.from(lp), 'VEC3')).setAttribute('COLOR_0', acc(full === 255 ? Uint8Array.from(lc) : Uint16Array.from(lc), cz === 4 ? 'VEC4' : 'VEC3')).setAttribute('TEXCOORD_0', acc(Uint16Array.from(lu), 'VEC2')), name = 'leaf_' + room.getName() + tiles.indexOf(t); room.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim))) }
    }
  }
}
console.log({ leaves, roses, trees: TREES.map(t => t.crowns.length).join(), dead: dead.map(d => d.slice(0, 2).map(v => +v.toFixed(1)).join(' ')) }); if (dry || !docs.village) process.exit()
const land = JSON.parse(readFileSync('public/world/land.json')), r3 = v => +v.toFixed(3); land.trees = TREES.map(t => [t.x, t.y, t.k, t.crowns]); land.dead = dead.map(([x, y]) => [r3(x), r3(y)]); writeFileSync('public/world/land.json', JSON.stringify(land))
for (const f in docs) { await docs[f].transform(prune({ keepAttributes: true })); const z = gzipSync(await io.writeBinary(docs[f]), { level: 9 }); writeFileSync(`public/world/${f}.bin`, z); console.log(f, (z.length / 1e6).toFixed(2), 'MB') }
