// node tools/flowers.mjs   After tools/leaves.mjs: takes the roses out of the baked world and notes where each stood, how big it was, its colour in that light and the light on the leaves about it (public/world/flowers.json); src/flowers.js grows new ones there. Files already done are left alone. `dry` only counts.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { gunzipSync, gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), dry = process.argv[2] === 'dry', all = {}, docs = {}
for (const f of ['village', 'beyond', 'int']) {
  const doc = await io.readBinary(gunzipSync(readFileSync(`public/world/${f}.bin`))), buffer = doc.getRoot().listBuffers()[0]
  for (const room of doc.getRoot().listScenes()[0].listChildren()) {
    const M = room.getWorldMatrix(), at = (P, i, v = []) => { P.getElement(i, v); return [v[0] * M[0] + M[12], v[1] * M[5] + M[13], v[2] * M[10] + M[14]] }, green = new Map(), cell = (x, z) => `${Math.floor(x)},${Math.floor(z)}`, found = []
    for (const node of room.listChildren()) for (const prim of node.getMesh()?.listPrimitives() || []) {
      const P = prim.getAttribute('POSITION'), C = prim.getAttribute('COLOR_0'), I = prim.getIndices().getArray(), n = P.getCount()
      if (node.getName().startsWith('leaf_')) { for (let i = 0; i < n; i += 4) { const p = at(P, i), c = C.getElement(i, []), k = cell(p[0], p[2]); (green.get(k) || green.set(k, []).get(k)).push([...p, ...c.slice(0, 3).map(v => v * v * 4)]) } continue }
      // a petal is nine points and eight triangles that touch nothing else; twelve in a row make a rose
      const up = Int32Array.from({ length: n }, (_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
      for (let k = 0; k < I.length; k += 3) { const r = top(I[k]); up[top(I[k + 1])] = r; up[top(I[k + 2])] = r }
      const parts = new Map(); for (let i = 0; i < n; i++) { const r = top(i); (parts.get(r) || parts.set(r, { v: [], t: 0 }).get(r)).v.push(i) } for (let k = 0; k < I.length; k += 3) parts.get(top(I[k])).t++
      const petals = [...parts.values()].filter(p => p.v.length === 9 && p.t === 8).sort((a, b) => a.v[0] - b.v[0]), gone = new Set()
      for (let k = 0; k + 11 < petals.length;) {
        const v = petals.slice(k, k + 12).flatMap(p => p.v), q = v.map(i => at(P, i)), lo = [0, 1, 2].map(c => Math.min(...q.map(p => p[c]))), hi = [0, 1, 2].map(c => Math.max(...q.map(p => p[c])))
        if (v.at(-1) - v[0] !== 107 || hi[0] - lo[0] > .4 || hi[2] - lo[2] > .4) { k++; continue }
        const col = [0, 0, 0], w = []; for (const i of v) { C.getElement(i, w); for (let c = 0; c < 3; c++) col[c] += w[c] * w[c] * 4 / 108 }
        v.forEach(i => gone.add(i)); found.push([(lo[0] + hi[0]) / 2, -(lo[2] + hi[2]) / 2, lo[1], (hi[0] - lo[0] + hi[2] - lo[2]) / 4, ...col]); k += 12
      }
      if (!gone.size || dry) continue
      const keep = []; for (let k = 0; k < I.length; k += 3) if (!gone.has(I[k])) keep.push(I[k], I[k + 1], I[k + 2]); prim.setIndices(doc.createAccessor().setArray(I.constructor.from(keep)).setType('SCALAR').setBuffer(buffer))
      const to = new Map(), src = [...new Set(keep)].sort((a, b) => a - b); src.forEach((i, j) => to.set(i, j)); prim.setIndices(doc.createAccessor().setArray(I.constructor.from(keep, i => to.get(i))).setType('SCALAR').setBuffer(buffer))
      for (const s of prim.listSemantics()) { const a = prim.getAttribute(s), z = a.getElementSize(), A = a.getArray(), o = new A.constructor(src.length * z); src.forEach((i, j) => { for (let c = 0; c < z; c++) o[j * z + c] = A[i * z + c] }); prim.setAttribute(s, doc.createAccessor().setArray(o).setType(a.getType()).setNormalized(a.getNormalized()).setBuffer(buffer)) }
    }
    if (!found.length) continue
    docs[f] = doc
    all[room.getName()] = found.map(([x, y, h, r, ...c]) => {
      // it leans out from the middle of its bush, and its leaves take the light of those already there
      let sx = 0, sy = 0, n = 0; for (const q of found) if (Math.hypot(q[0] - x, q[1] - y) < .85 && Math.abs(q[2] - h) < .9) { sx += q[0]; sy += q[1]; n++ } const g = [0, 0, 0]; let m = 0
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of green.get(cell(x + a, -y + b)) || []) { const d = Math.hypot(l[0] - x, l[1] - h, l[2] + y); if (d < .6) { const w = 1 - d / .6; m += w; for (let c = 0; c < 3; c++) g[c] += l[3 + c] * w } }
      return [x, y, h, r, ...c, x - sx / n, y - sy / n, ...g.map(v => m ? v / m : 0)].map(v => +v.toFixed(3)) })
    console.log(f, room.getName(), found.length)
  }
}
if (dry || !docs.village) process.exit()
writeFileSync('public/world/flowers.json', JSON.stringify(all))
for (const f in docs) { await docs[f].transform(prune({ keepAttributes: true })); const z = gzipSync(await io.writeBinary(docs[f]), { level: 9 }); writeFileSync(`public/world/${f}.bin`, z); console.log(f, (z.length / 1e6).toFixed(2), 'MB') }
