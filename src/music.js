// The music of the journey, in D and in three time, synthesised live: no audio files, nothing borrowed.
// One small music box plays one waltz from the first step to the last: the theme, twice eight bars, then a calmer answer of eight. Neither the box nor its pace ever changes. All that grows along the way is a breath of soft chords underneath.
const BEAT = .46, THEME = [[38, 57, 62, 66], [42, 57, 62, 66], [43, 55, 59, 62], [45, 57, 61, 64], [38, 57, 62, 66], [43, 55, 59, 62], [45, 55, 61, 64], [38, 54, 57, 62]], ANSWER = [[43, 55, 59, 62], [42, 57, 62, 66], [45, 57, 61, 64], [38, 57, 62, 66], [43, 55, 59, 62], [42, 57, 62, 66], [45, 55, 61, 64], [38, 54, 57, 62]]
const CHORDS = [...THEME, ...THEME, ...ANSWER]      // a low note and three above it, one row a bar
const TUNE = [[78, 0, 81], [83, 81, 78], [79, 0, 74], [76, 0, 73], [74, 78, 81], [83, 0, 79], [76, 73, 76], [74, 0, 0], [81, 0, 83], [81, 0, 78], [79, 83, 81], [76, 0, 81], [78, 76, 74], [71, 0, 76], [73, 74, 76], [74, 0, 0],
  [79, 0, 83], [81, 78, 74], [76, 0, 79], [78, 0, 0], [83, 0, 79], [81, 0, 78], [76, 78, 76], [74, 0, 0]]
// metres along the path, how loud, and how much of the soft chords
const PLACES = [[0, .32, 0], [60, .30, .15], [84, .25, .3], [150, .25, .5], [226, .24, .6], [246, .26, .8], [258, .33, 1], [288, .33, 1], [304, .28, .8]]
const here = c => { const i = PLACES.findIndex(p => p[0] > along); if (i < 0) return PLACES.at(-1)[c]; const a = PLACES[Math.max(0, i - 1)], b = PLACES[i]; return a === b ? a[c] : a[c] + (b[c] - a[c]) * (along - a[0]) / (b[0] - a[0]) }
let along = 0, bar = 0, ctx, out, air, timer, next = 0
function pluck(note, t, vol, len, to = out) {
  const f = 440 * 2 ** ((note - 69) / 12)
  for (const [m, v] of [[1, 1], [3, .22], [5.4, .07]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m))
    o.connect(g).connect(to); o.start(t); o.stop(t + len)
  }
}
/** the soft chord under a bar: plain round tones that swell and are gone again */
function breathe(note, t, len, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(), end = t + len * 1.3; o.frequency.value = 440 * 2 ** ((note - 69) / 12)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .5); g.gain.linearRampToValueAtTime(0, end); o.connect(g).connect(out); o.start(t); o.stop(end)
}
function ready() {
  if (ctx) return
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; air = ctx.createGain(); air.gain.value = .5
  const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = .31; fb.gain.value = .34; for (const x of [out, air]) { x.connect(ctx.destination); x.connect(d) } d.connect(fb).connect(d); fb.connect(ctx.destination)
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

/** one bar at time t */
function play(i, t) {
  const [low, ...up] = CHORDS[i], more = here(2)
  pluck(low, t, .2, 2.2); for (const b of [1, 2]) for (const n of up) pluck(n, t + b * BEAT, .06, 1.05)
  TUNE[i].forEach((n, k) => n && pluck(n, t + k * BEAT, .2, 2.4))
  if (more > 0) for (const n of up) breathe(n, t, BEAT * 3, .03 * more)
}
/** where she is on the path: the chords under the tune and its loudness follow her */
export function placeMusic(y) { along = y }

export function toggleMusic(on) {
  if (!ctx && !on) return
  ready(); clearInterval(timer); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? here(1) : 0, ctx.currentTime, on ? .6 : .15)
  if (!on) return
  ctx.resume(); next = ctx.currentTime + .1
  timer = setInterval(() => {
    while (next < ctx.currentTime + 1.3) {   // well ahead, background tabs throttle timers to 1s
      out.gain.setTargetAtTime(here(1), next, .8); play(bar, next); bar = (bar + 1) % TUNE.length; next += BEAT * 3
    }
  }, 250)
}
