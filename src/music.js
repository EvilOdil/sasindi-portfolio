// An original little music-box waltz in D, synthesised live: no audio files, nothing borrowed.
const BASS = [[38, 57, 62, 66], [35, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64], [38, 57, 62, 66], [40, 55, 59, 64], [45, 55, 61, 64], [38, 54, 57, 62]]
const TUNE = [[78, 0, 81], [83, 81, 78], [79, 0, 74], [76, 0, 73], [74, 78, 81], [83, 0, 79], [76, 73, 76], [74, 0, 0], [86, 0, 85], [83, 0, 78], [79, 83, 81], [76, 0, 81], [78, 76, 74], [71, 0, 76], [73, 74, 76], [74, 0, 0]]
// each place has its own quiet: [metres along the path, how loud]. Softer among the trees and in the library, a little fuller in the ballroom. Never loud.
const PLACE = [[0, .34], [60, .32], [84, .24], [150, .25], [226, .25], [246, .27], [258, .38], [288, .38], [304, .28]]
let mood = PLACE[0], playing = false, heard = -1e9
let ctx, out, air, timer, next = 0, beat = 0
function pluck(note, t, vol, len, to = out) {
  const f = 440 * 2 ** ((note - 69) / 12)
  for (const [m, v] of [[1, 1], [3, .22], [5.4, .07]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m))
    o.connect(g).connect(to); o.start(t); o.stop(t + len)
  }
}
function ready() {
  if (ctx) return
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; air = ctx.createGain(); air.gain.value = .5
  const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = .31; fb.gain.value = .34; for (const g of [out, air]) { g.connect(ctx.destination); g.connect(d) } d.connect(fb).connect(d); fb.connect(ctx.destination)
}

// ---- the sound of her dust in the opening: tiny bells, climbing as she does, then a shower of them. In the waltz's key, so one leads into the other.
// A browser that wants a click or a tap first keeps this silent; `wake` is for a click or tap during the opening.
const BELLS = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98, 100, 102], off = () => { try { return localStorage.getItem('music') === 'off' } catch { return false } }
export const wake = () => { if (off()) return; ready(); ctx.resume() }
const audible = () => ctx?.state === 'running' && !off()
/** one glint; u 0..1 is how far up she is */
export const twinkle = u => { if (audible()) pluck(BELLS[Math.min(12, Math.floor(u * 8 + Math.random() * 4.5))], ctx.currentTime + .01, .05 + Math.random() * .05, 1 + Math.random() * .6, air) }
/** the spray: a run up the bells, a breath of air, and glints falling after it */
export function shower() {
  if (!audible()) return
  const t = ctx.currentTime + .02; BELLS.forEach((n, i) => pluck(n, t + i * .032, .1, 1.5, air)); for (let i = 0; i < 40; i++) { const q = Math.random(); pluck(BELLS[12 - Math.floor(q * 9 + Math.random() * 3)], t + .4 + q * 3.4, .075 * (1 - q * .7), 1.3, air) }
  const n = ctx.createBufferSource(), b = n.buffer = ctx.createBuffer(1, ctx.sampleRate * 1.6, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1
  const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(8500, t + 1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .18); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5); n.connect(f).connect(g).connect(air); n.start(t)
}

/** where she is on the path; the music follows slowly */
export function placeMusic(y) {
  if (!ctx || Math.abs(y - heard) < .5) return
  heard = y; const i = PLACE.findIndex(p => p[0] > y), b = PLACE.at(i < 0 ? -1 : i), a = PLACE[Math.max(0, (i < 0 ? PLACE.length : i) - 1)], t = b === a ? 0 : (y - a[0]) / (b[0] - a[0]); mood = a.map((v, k) => v + (b[k] - v) * t)
  if (playing) out.gain.setTargetAtTime(mood[1], ctx.currentTime, 1.6)
}

export function toggleMusic(on) {
  if (!ctx && !on) return
  ready()
  playing = on; clearInterval(timer); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? mood[1] : 0, ctx.currentTime, on ? .6 : .15)
  if (!on) return
  ctx.resume(); next = ctx.currentTime + .1
  timer = setInterval(() => {
    while (next < ctx.currentTime + 1.5) {   // well ahead, background tabs throttle timers to 1s
      const bar = Math.floor(beat / 3), b = beat % 3, ch = BASS[bar % 8], n = TUNE[bar % 16][b]
      if (!b) pluck(ch[0], next, .2, 2.2); else { pluck(ch[1], next, .06, 1); pluck(ch[1 + b], next, .07, 1.1) }
      if (n) pluck(n, next, .2, 2.4)
      next += b === 2 ? .47 : .44; beat++
    }
  }, 250)
}
