// node blender/tiles.mjs   Cuts the baked worlds (build/ext.min.glb, build/int.min.glb) into tiles, so the browser only draws what is
// in view. Nothing is altered: every point keeps its exact stored numbers. Writes public/world/{village,beyond,int}.bin (gzipped glb).
import { NodeIO, Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const MAXTRI = 16000, MAXSIZE = 30   // metres

function split(tris) {   // halve along the longest side until small enough
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const t of tris) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], t.c[k]); hi[k] = Math.max(hi[k], t.c[k]) }
  const size = hi.map((h, k) => h - lo[k]), ax = size.indexOf(Math.max(...size))
  if (tris.length <= 1000 || (tris.length <= MAXTRI && size[ax] <= MAXSIZE)) return [tris]
  tris.sort((a, b) => a.c[ax] - b.c[ax]); const m = tris.length >> 1
  return [...split(tris.slice(0, m)), ...split(tris.slice(m))]
}

async function build(name, fileOf) {
  const src = await io.read(`build/${name}.min.glb`), files = {}; let was = 0, now = 0, tiles = 0
  for (const node of src.getRoot().listNodes()) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    const room = node.getName(), doc = files[fileOf(room)] ??= (() => { const d = new Document(); d.createBuffer(); d.createScene()
      d.createExtension(KHRMeshQuantization).setRequired(true); d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); return d })()
    const group = doc.createNode(room).setMatrix(node.getWorldMatrix()); doc.getRoot().listScenes()[0].addChild(group)
    const I = prim.getIndices().getArray(), P = prim.getAttribute('POSITION'), W = node.getWorldMatrix(), v = [], tris = []
    const at = Array.from({ length: P.getCount() }, (_, i) => { P.getElement(i, v); return v.map((x, k) => x * W[k * 5]) })
    for (let t = 0; t < I.length; t += 3) tris.push({ t, c: [0, 1, 2].map(k => (at[I[t]][k] + at[I[t + 1]][k] + at[I[t + 2]][k]) / 3) })
    was += tris.length
    for (const part of room === 'ballfloor' ? [tris] : split(tris)) {
      part.sort((a, b) => a.t - b.t)   // back in the order they were made: neighbours compress together
      const to = new Map(), idx = part.flatMap(({ t }) => [0, 1, 2].map(k => { const i = I[t + k]; if (!to.has(i)) to.set(i, to.size); return to.get(i) }))
      assert(to.size < 65536)
      const p = doc.createPrimitive().setIndices(doc.createAccessor().setArray(Uint16Array.from(idx)).setType('SCALAR').setBuffer(doc.getRoot().listBuffers()[0]))
      for (const s of prim.listSemantics()) {
        const a = prim.getAttribute(s), n = a.getElementSize(), A = a.getArray(), out = new A.constructor(to.size * n)
        for (const [i, j] of to) for (let k = 0; k < n; k++) out[j * n + k] = A[i * n + k]
        p.setAttribute(s, doc.createAccessor().setArray(out).setType(a.getType()).setNormalized(a.getNormalized()).setBuffer(doc.getRoot().listBuffers()[0]))
      }
      const mesh = `${room}_${tiles++}`; now += part.length; group.addChild(doc.createNode(mesh).setMesh(doc.createMesh(mesh).addPrimitive(p)))
    }
  }
  assert.equal(now, was)
  for (const [f, doc] of Object.entries(files)) { const z = gzipSync(await io.writeBinary(doc), { level: 9 }); writeFileSync(`public/world/${f}.bin`, z); console.log(f, tiles, 'tiles', (z.length / 1e6).toFixed(2), 'MB') }
}
await Promise.all([build('ext', r => r === 'village' ? 'village' : 'beyond'), build('int', () => 'int')])
