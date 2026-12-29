// The lie of the land outdoors, as blender/world.py made it: where the path runs, how high the ground is, how wide the stones lie. y is metres along the path (world -z). Shared with tools/ground.mjs.
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const px = y => 3.4 * Math.sin((y - 4) / 19) * ss(4, 26, y) * (1 - ss(118, 142, y))
export const noise = (x, y) => Math.sin(x * .31 + 1.3) * Math.cos(y * .27) + .5 * Math.sin(x * .83 + y * .61) + .25 * Math.sin(x * 1.9 - y * 1.7)
export const gz = (x, y) => {
  const d = Math.abs(x - px(y)), wide = y < 72 ? 7 : 3.4; if (y > 160) return 16 + Math.max(0, Math.abs(x) - 40) * .3
  let z = 16 * ss(58, 142, y) + ss(wide, wide + 16, d) * (1.1 + noise(x, y) * .8) + Math.max(0, d - 20) ** 1.25 * .16 * (1 + .25 * noise(x * .3, y * .3))
  if (y > 140 && y < 160) z -= 22 * ss(140, 144, y) * (1 - ss(156, 160, y))      // the chasm under the bridge
  return z
}
export const half = y => y > 62 ? (y > 77 ? 1.55 : 1.7) : 2.1 + 3.6 * ss(6, 10, y) * (1 - ss(26, 31, y))
// the grid the light on the ground is kept on: metres across from the path, and along it
const span = (a, b) => { const n = Math.floor((b - a) / .8 + 1e-9) + 1; return Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)) }
export const OFF = [...new Set([...Array.from({ length: 21 }, (_, i) => +(-6 + i * .6).toFixed(4)), ...Array.from({ length: 53 }, (_, i) => i - 26).filter(Boolean).map(i => +(Math.sign(i) * (6 + Math.abs(i) ** 1.42 * .85)).toFixed(4))])].sort((a, b) => a - b)
export const ROWS = [...span(-26, 76), ...span(76, 140).slice(1), ...span(140, 176).slice(1)]
