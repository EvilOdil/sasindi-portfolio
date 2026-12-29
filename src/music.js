// The music of the journey, in D and in three time, synthesised live: no audio files, nothing borrowed.
// One theme is told all the way, each place in its own voice: a music box at Home, single bells over the snow, harp and rising steps on the bridge, a running harp among the books,
// a low quiet song by the rose, the whole waltz in the ballroom, and wide and slow under the stars. She takes it with her: a new place comes in with the next bar, on a soft run of the harp.
const D = [38, 57, 62, 66], F = [42, 57, 62, 66], G = [43, 55, 59, 62], M = [43, 59, 62, 66], A = [45, 57, 61, 64], S = [45, 57, 62, 64], E = [40, 55, 59, 64], B = [47, 59, 62, 66], K = [45, 55, 61, 64]      // a low note and three above it
// from: metres along the path; beat: seconds; loud: never much, about the same everywhere. A bar is its chord and the tune: note, then the beat it falls on (0 .. 2.5)
const SCORE = [
  { from: 0, beat: .43, loud: .40, voice: 'box', under: 'waltz', bars: [
    [D, 69, 0, 74, 1, 73, 2], [G, 71, 0, 69, 2], [D, 66, 0, 69, 1, 74, 2], [A, 76, 0], [G, 79, 0, 78, 1, 76, 2], [F, 78, 0, 74, 2], [K, 76, 0, 73, 1, 71, 2], [D, 74, 0],
    [M, 71, 0, 74, 1, 78, 2], [A, 76, 0, 73, 2], [D, 74, 0, 78, 1, 81, 2], [B, 78, 0], [G, 79, 0, 78, 1, 74, 2], [E, 76, 0, 79, 2], [K, 78, 0, 76, 1, 73, 2], [D, 74, 0]] },
  { from: 70, beat: .52, loud: .38, voice: 'bell', under: 'air', bars: [
    [M, 78, 0, 74, 2], [D, 69, 1], [M, 81, 0, 78, 1.5, 74, 2], [A, 76, 1], [G, 74, 0, 79, 1], [F, 78, 0], [G, 71, 0, 74, 1, 79, 2], [S, 76, 0],
    [D, 69, 0, 74, 1.5], [M, 78, 1], [E, 79, 0, 76, 2], [A, 73, 1], [M, 74, 0, 78, 1, 81, 1.5], [D, 78, 1], [S, 76, 0, 74, 2], [A, 73, 0]] },
  { from: 136, beat: .46, loud: .36, voice: 'song', under: 'steps', bars: [
    [D, 69, 0, 74, 1.5], [F, 74, 0, 76, 2], [G, 78, 0, 74, 2], [A, 76, 0], [D, 69, 0, 74, 1, 78, 2], [G, 79, 0, 78, 2], [S, 76, 0, 74, 1.5], [A, 76, 0]] },
  { from: 176, beat: .42, loud: .38, voice: 'box', under: 'brook', bars: [
    [G, 74, 0, 71, 1.5, 74, 2], [F, 78, 0, 74, 2], [A, 76, 0, 73, 1.5, 76, 2], [D, 74, 0], [G, 79, 0, 76, 1.5, 74, 2], [D, 78, 0, 81, 2], [K, 79, 0, 76, 1, 73, 2], [D, 74, 0],
    [M, 71, 0, 74, 1, 78, 2], [G, 79, 0, 74, 2], [F, 78, 0, 74, 1.5, 69, 2], [A, 73, 0], [G, 71, 0, 74, 1, 76, 2], [D, 78, 0], [S, 76, 0, 74, 2], [A, 73, 0, 76, 2]] },
  { from: 216, beat: .56, loud: .36, voice: 'low', under: 'air', bars: [
    [D, 57, 0, 62, 1, 61, 2], [M, 59, 0, 57, 2], [D, 54, 0, 57, 1, 62, 2], [A, 64, 0], [G, 67, 0, 66, 1, 64, 2], [F, 66, 0, 62, 2], [K, 64, 0, 61, 1, 59, 2], [D, 62, 0]] },
  { from: 248, beat: .385, loud: .36, voice: 'ball', under: 'ball', bars: [
    [D, 69, 0, 74, 1, 73, 2, 74, 2.5], [G, 71, 0, 74, 1, 69, 2], [D, 66, 0, 69, 1, 74, 2], [A, 76, 0, 78, 1, 76, 2], [G, 79, 0, 78, 1, 76, 2, 78, 2.5], [F, 81, 0, 78, 1, 74, 2], [K, 76, 0, 73, 1, 76, 2], [D, 74, 0, 78, 1, 81, 2],
    [G, 83, 0, 79, 2], [D, 81, 0, 78, 2], [A, 79, 0, 76, 1, 78, 2, 79, 2.5], [D, 78, 0, 74, 2], [G, 79, 0, 78, 1, 76, 2], [F, 74, 0, 78, 1, 81, 2], [K, 79, 0, 76, 1, 73, 2], [D, 74, 0]] },
  { from: 299, beat: .54, loud: .42, voice: 'stars', under: 'wide', bars: [
    [D, 69, 0, 74, 1, 73, 2], [M, 71, 0, 69, 2], [D, 66, 0, 69, 1, 74, 2], [A, 76, 0], [G, 79, 0, 78, 1, 76, 2], [F, 78, 0, 81, 2], [K, 79, 0, 76, 1, 73, 2], [D, 74, 0],
    [M, 78, 0, 74, 2], [G, 79, 0], [D, 81, 0, 78, 1.5], [B, 74, 0], [G, 71, 0, 74, 1, 79, 2], [D, 78, 0], [S, 76, 0, 74, 2], [D, 74, 0]] },
]
let along = 0, part = SCORE[0], bar = 0, ctx, out, hall, air, timer, next = 0
const hz = n => 440 * 2 ** ((n - 69) / 12)
function pluck(note, t, vol, len, to = out) {
  const f = 440 * 2 ** ((note - 69) / 12)
  for (const [m, v] of [[1, 1], [3, .22], [5.4, .07]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m))
    o.connect(g).connect(to); o.start(t); o.stop(t + len)
  }
}
/** a held tone that swells and goes: strings (dark, two of them a hair apart) or, with `song`, a soft flute that trembles a little */
function hold(note, t, len, vol, song) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), up = song ? .11 : len * .35; f.type = 'lowpass'; f.frequency.value = song ? 1500 : 720; f.Q.value = .2
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.setValueAtTime(vol, t + Math.max(up, len * .6)); g.gain.linearRampToValueAtTime(0, t + len * 1.12 + .08); f.connect(g).connect(out)
  const end = t + len * 1.12 + .1, voices = song ? [['sine', 1, 1], ['triangle', 1, .35]] : [['sawtooth', .9985, .5], ['sawtooth', 1.0015, .5]]
  for (const [type, m, v] of voices) { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = hz(note) * m; a.gain.value = v; o.connect(a).connect(f); o.start(t); o.stop(end)
    if (song) { const w = ctx.createOscillator(), d = ctx.createGain(); w.frequency.value = 4.6; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(note) * .0035, t + Math.min(len, .7)); w.connect(d).connect(o.frequency); w.start(t); w.stop(end) } }
}
/** a string of the harp: round, no metal in it */
function harp(note, t, vol, len = 1.7) {
  for (const [m, v] of [[1, 1], [2, .28], [3, .07]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(note) * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len / m); o.connect(g).connect(out); o.start(t); o.stop(t + len / m) }
}
function ready() {
  if (ctx) return
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; air = ctx.createGain(); air.gain.value = .5
  const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = .31; fb.gain.value = .34; air.connect(ctx.destination); air.connect(d); d.connect(fb).connect(d); fb.connect(ctx.destination)
  // the music stands in a hall: a soft tail of two and a half seconds
  hall = ctx.createConvolver(); const n = ctx.sampleRate * 2.5 | 0, room = ctx.createBuffer(2, n, ctx.sampleRate), wet = ctx.createGain(), mild = ctx.createBiquadFilter(); for (let c = 0; c < 2; c++) { const x = room.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const k = i / n; l += (Math.random() * 2 - 1 - l) * (.5 - .42 * k); x[i] = l * (1 - k) ** 3.2 * Math.min(1, i / 500) } }
  hall.buffer = room; wet.gain.value = .55; mild.type = 'lowpass'; mild.frequency.value = 4200; mild.Q.value = .2; out.connect(mild).connect(ctx.destination); mild.connect(hall).connect(wet).connect(ctx.destination)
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

/** one bar at time t. `turn` counts how often this place has been round: the second time the tune is told a little differently */
function play({ beat: q, voice, under, bars }, i, t) {
  const [ch, ...tune] = bars[i % bars.length], turn = Math.floor(i / bars.length) % 2, [low, ...up] = ch, long = q * 3, notes = []; for (let k = 0; k < tune.length; k += 2) notes.push([tune[k], tune[k + 1], (tune[k + 3] ?? 3) - tune[k + 1]])
  const strings = (v, oct = 0) => { for (const n of up) hold(n + oct, t, long, v) }
  // what carries it
  if (under === 'waltz') { harp(low, t, .15); for (const b of [1, 2]) for (const n of up) harp(n, t + b * q, .032, .7); if (turn) strings(.006) }
  if (under === 'air') { strings(.013); hold(low, t, long, .02); if (i % 2) [0, 1, 2].forEach(k => harp(up[k], t + (1 + k * .5) * q, .03, 2.4)) }
  if (under === 'steps') { harp(low, t, .14); [...up, up[1] + 12, up[2], up[1]].forEach((n, k) => harp(n, t + k * q / 2, .035 + .004 * k)); strings(.007 + .0012 * (i % 8)) }
  if (under === 'brook') { harp(low, t, .12); [up[0], up[1], up[2], up[0] + 12, up[2], up[1]].forEach((n, k) => harp(n, t + k * q / 2, k % 2 ? .034 : .046, 1.2)); if (turn) strings(.006) }
  if (under === 'ball') { harp(low, t, .19); hold(low, t, long, .016); for (const b of [1, 2]) for (const n of up) harp(n, t + b * q, .042, .6); strings(.011) }
  if (under === 'wide') { hold(low, t, long, .022); strings(.012); [low + 12, up[0], up[1], up[2], up[0] + 12, up[1] + 12].forEach((n, k) => harp(n, t + k * q / 2, .042 - .002 * k, 2.4)) }
  // who sings it
  const third = n => up.flatMap(c => [c, c + 12]).filter(c => c < n - 2 && c > n - 10).sort((a, b) => b - a)[0]
  notes.forEach(([n, b, len], k) => { const at = t + b * q, s = len * q
    if (voice === 'box') { pluck(n, at, .13, 1.9); if (turn && len >= 2 && k === notes.length - 1) pluck(third(n) ?? n - 12, at + q, .06, 1.7) }
    if (voice === 'bell') { pluck(n, at, .11, 3); if (turn) pluck(n - 12, at + q * 1.5, .035, 2.4) }
    if (voice === 'song') { hold(n, at, s, .062, true); if (turn) pluck(n, at, .045, 1.8) }
    if (voice === 'low') { hold(n, at, s, .085, true); if (turn && !k) pluck(n + 12, at + q, .04, 2.6) }
    if (voice === 'ball') { pluck(n, at, .11, 1.6); hold(n, at, s, .036, true); const c = third(n); if (c && len >= 1) turn ? hold(c, at, s, .028, true) : pluck(c, at, .045, 1.4) }
    if (voice === 'stars') { hold(n, at, s, .058, true); if (turn || i % 4 === 3) pluck(n, at + q * .5, .04, 3) } })
  // dust: a few glints where the tune rests
  if (voice !== 'low' && notes.length === 1 && i % 4 === 3) up.forEach((n, k) => pluck(n + 12, t + (1.5 + k * .28) * q, .028, 1.6))
}
/** where she is on the path: the music goes with her, at the next bar */
export function placeMusic(y) { along = y }

export function toggleMusic(on) {
  if (!ctx && !on) return
  ready(); clearInterval(timer); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? part.loud : 0, ctx.currentTime, on ? .6 : .15)
  if (!on) return
  ctx.resume(); next = ctx.currentTime + .1
  timer = setInterval(() => {
    while (next < ctx.currentTime + 1.3) {   // well ahead, background tabs throttle timers to 1s
      const here = SCORE.findLast(p => along >= p.from - 1) || SCORE[0]
      if (here !== part) { part = here; bar = 0; out.gain.setTargetAtTime(part.loud, next, 1.4); const c = part.bars[0][0].slice(1); [...c, ...c.map(n => n + 12)].forEach((n, k) => harp(n, next + k * .075, .03 + .003 * k, 2.2)) }
      play(part, bar++, next); next += part.beat * 3
    }
  }, 250)
}
