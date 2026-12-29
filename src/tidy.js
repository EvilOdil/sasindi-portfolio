// Small changes to the baked rooms, made once as they load: whole pieces (triangles that hang together) are taken out or lifted. Only the tiles that reach into a named box are looked at.
import * as THREE from 'three'

/** rules: [{ z: [from, to] along the path, piece: ({ min, max, mid, size }) => 'drop' | metres to lift | [x, y, z] to move | { turn: [x, z] } to turn half round that upright line | nothing }]; boxes in world metres */
export function tidy(root, rules) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), back = new THREE.Matrix4(), box = new THREE.Box3()
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.index) return; const g = o.geometry, P = g.attributes.position; if (!g.boundingBox) g.computeBoundingBox(); box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
    const due = rules.filter(r => -box.max.z < r.z[1] && -box.min.z > r.z[0]); if (!due.length) return
    const n = P.count, at = new Float32Array(n * 3), up = new Int32Array(n), seen = new Map(), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(at, i * 3); up[i] = i; if (!due.some(r => -v.z > r.z[0] && -v.z < r.z[1])) continue; const k = `${Math.round(v.x * 200)},${Math.round(v.y * 200)},${Math.round(v.z * 200)}`; seen.has(k) ? up[i] = top(seen.get(k)) : seen.set(k, i) }
    const I = g.index.array; for (let t = 0; t < I.length; t += 3) { const a = top(I[t]), b = top(I[t + 1]); up[b] = a; up[top(I[t + 2])] = top(a) }
    const parts = new Map(); for (let i = 0; i < n; i++) { const k = top(i); let p = parts.get(k); if (!p) parts.set(k, p = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }); for (let c = 0; c < 3; c++) { const x = at[i * 3 + c]; if (x < p.min[c]) p.min[c] = x; if (x > p.max[c]) p.max[c] = x } }
    let drops = false, lifts = false; for (const p of parts.values()) { p.mid = p.min.map((x, c) => (x + p.max[c]) / 2); p.size = p.max.map((x, c) => x - p.min[c]); let a; for (const r of due) if (-p.max[2] > r.z[0] && -p.min[2] < r.z[1] && (a = r.piece(p))) break; if (a === 'drop') p.drop = drops = true; else if (a) { p.lift = a.length || a.turn ? a : [0, a, 0]; lifts = true } }
    if (lifts) { back.copy(o.matrixWorld).invert(); for (let i = 0; i < n; i++) { const l = parts.get(top(i)).lift; if (l) { v.fromArray(at, i * 3); if (l.turn) { v.x = 2 * l.turn[0] - v.x; v.z = 2 * l.turn[1] - v.z } else { v.x += l[0]; v.y += l[1]; v.z += l[2] } v.applyMatrix4(back); P.setXYZ(i, v.x, v.y, v.z) } } P.needsUpdate = true }
    if (drops) { const keep = []; for (let t = 0; t < I.length; t += 3) if (!parts.get(top(I[t])).drop) keep.push(I[t], I[t + 1], I[t + 2]); g.setIndex(keep) }
    if (lifts) { g.boundingBox = null; g.computeBoundingBox() }
  })
}
