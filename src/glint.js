// The glint of her dust, drawn once; the opening, the tour's star and the books all use it.
const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c }
// a glint, by the same formula as her dust in girl.js
const GLINT = (() => { const n = 64, c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n)
  for (let i = 0; i < n * n; i++) { const x = Math.abs((i % n + .5) / n - .5) * 2, y = Math.abs((Math.floor(i / n) + .5) / n - .5) * 2, s = Math.max(0, 1 - Math.hypot(x, y)), v = (.018 / (x * y + .018) * s * s + s ** 3 * .8) * 1.5, rgb = [v, v * .84, v * .48].map(k => Math.min(1, k)), a = Math.max(...rgb); rgb.forEach((k, j) => { d.data[i * 4 + j] = a ? k / a * 255 : 0 }); d.data[i * 4 + 3] = a * 255 }
  g.putImageData(d, 0, 0); return c })()
export const glint = () => { const c = canvas(64); c.getContext('2d').drawImage(GLINT, 0, 0); return c }
