// An original little music-box waltz in D, synthesised live: no audio files, nothing borrowed.
const BASS = [[38, 57, 62, 66], [35, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64], [38, 57, 62, 66], [40, 55, 59, 64], [45, 55, 61, 64], [38, 54, 57, 62]]
const TUNE = [[78, 0, 81], [83, 81, 78], [79, 0, 74], [76, 0, 73], [74, 78, 81], [83, 0, 79], [76, 73, 76], [74, 0, 0], [86, 0, 85], [83, 0, 78], [79, 83, 81], [76, 0, 81], [78, 76, 74], [71, 0, 76], [73, 74, 76], [74, 0, 0]]
let ctx, out, timer, next = 0, beat = 0
function pluck(note, t, vol, len) {
  const f = 440 * 2 ** ((note - 69) / 12)
  for (const [m, v] of [[1, 1], [3, .22], [5.4, .07]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m))
    o.connect(g).connect(out); o.start(t); o.stop(t + len)
  }
}
export function toggleMusic(on) {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination)
    const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = .31; fb.gain.value = .34; out.connect(d); d.connect(fb).connect(d); fb.connect(ctx.destination)
  }
  clearInterval(timer); out.gain.setTargetAtTime(on ? .5 : 0, ctx.currentTime, .15)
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
