// Tüm sesler ve müzik kodla üretilir (Web Audio)
let A, master, mus, sfx, rev, nb; const bufs = {};
export const vol = { m: .55, s: .9 };
export function initAudio() {
  if (A) { A.resume(); return } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; A = new AC(); const c = A.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; master = A.createGain(); master.connect(c); c.connect(A.destination);
  mus = A.createGain(); sfx = A.createGain(); mus.connect(master); sfx.connect(master); setVol(); const L = A.sampleRate; nb = A.createBuffer(1, L * 2, L); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = A.createBuffer(2, L * 1.9, L); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.4) } rev = A.createConvolver(); rev.buffer = ir; const rg = A.createGain(); rg.gain.value = .5; rev.connect(rg); rg.connect(master); A.resume();
}
export function setVol() { if (!A) return; mus.gain.value = vol.m; sfx.gain.value = vol.s }
export const suspend = b => { if (A) b ? A.suspend() : A.resume() };
let slow = 1; export const setSlow = v => slow = v;
function noise(t, dur, type, f0, f1, g, q = 1, out) { const s = A.createBufferSource(); s.buffer = nb; s.playbackRate.value = slow; const f = A.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); const a = A.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * 1.4, dur + .02) }
function tone(t, dur, type, f0, f1, g, out) { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0 * slow, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * slow), t + dur); const a = A.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(a); a.connect(out); o.start(t); o.stop(t + dur + .02) }
function bus(pan = 0, dist = 0, wet = .25) { const g = A.createGain(); g.gain.value = 1 / (1 + dist * dist * .006); const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(900, 18000 - dist * 420); g.connect(lp); let o = lp; if (A.createStereoPanner) { const p = A.createStereoPanner(); p.pan.value = pan * .8; lp.connect(p); o = p } o.connect(sfx); const w = A.createGain(); w.gain.value = wet; o.connect(w); w.connect(rev); return g }
export function sound(n, pan = 0, dist = 0) {
  if (!A || A.state !== 'running') return; const t = A.currentTime, k = slow < 1 ? 1.8 : 1;
  if (n === 'sus') { const b = bus(pan, dist, .12); noise(t, .09 * k, 'bandpass', 2600, 700, .7, .8, b); tone(t, .07 * k, 'triangle', 320, 70, .5, b); noise(t + .03, .03, 'highpass', 4500, 3500, .22, 1, b) }
  if (n === 'tabanca') { const b = bus(pan, dist, .4); noise(t, .2 * k, 'lowpass', 7500, 300, .85, .7, b); tone(t, .12 * k, 'triangle', 240, 45, .8, b) }
  if (n === 'kales') { const b = bus(pan, dist, .42); noise(t, .16 * k, 'lowpass', 6200, 380, 1, .8, b); tone(t, .13 * k, 'sawtooth', 175, 42, .6, b); noise(t, .025, 'highpass', 3200, 2500, .5, 1, b) }
  if (n === 'pompali') { const b = bus(pan, dist, .55); noise(t, .42 * k, 'lowpass', 5200, 130, 1.4, .6, b); tone(t, .3 * k, 'triangle', 130, 30, 1.3, b) }
  if (n === 'boom') { const b = bus(pan, dist * .5, .8); noise(t, 1.5, 'lowpass', 2400, 50, 1.8, .5, b); tone(t, 1, 'sine', 95, 24, 1.8, b) }
  if (n === 'click') { const b = bus(pan, dist, .05); noise(t, .025, 'bandpass', 3200, 2600, .5, 3, b) }
  if (n === 'mout') { const b = bus(0, 0, .08); noise(t, .05, 'bandpass', 1700, 900, .5, 3, b); noise(t + .06, .09, 'bandpass', 900, 500, .25, 2, b) }
  if (n === 'min') { const b = bus(0, 0, .08); noise(t, .04, 'bandpass', 1100, 800, .6, 3, b); tone(t + .01, .05, 'square', 180, 90, .14, b) }
  if (n === 'rack') { const b = bus(0, 0, .1); noise(t, .06, 'bandpass', 2400, 1500, .5, 3, b); noise(t + .11, .06, 'bandpass', 1700, 2600, .6, 3, b) }
  if (n === 'shell') { const b = bus(pan, 2, .1); for (let i = 0; i < 3; i++) tone(t + i * .07 + Math.random() * .03, .06, 'sine', 4200 - i * 500, 3600, .05 / (i + 1), b) }
  if (n === 'step') { const b = bus(pan, dist, .06); noise(t, .07, 'lowpass', 620 + Math.random() * 300, 160, .26, 1, b); noise(t + .02, .03, 'bandpass', 2300, 1600, .05, 1, b) }
  if (n === 'flesh') { const b = bus(pan, dist, .04); noise(t, .08, 'lowpass', 1300, 220, .6, 1, b) }
  if (n === 'head') { const b = bus(pan, dist, .1); noise(t, .1, 'lowpass', 1900, 250, .8, 1, b); tone(t, .13, 'sine', 1300, 900, .16, b) }
  if (n === 'ric') { const b = bus(pan, dist, .2); noise(t, .05, 'bandpass', 3000, 1200, .35, 1, b); if (Math.random() < .35) tone(t, .22, 'sine', 2600 + Math.random() * 1500, 900, .05, b) }
  if (n === 'whiz') { const b = bus(pan, 0, .05); noise(t, .13, 'bandpass', 3800, 900, .3, 4, b) }
  if (n === 'hurt') { const b = bus(0, 0, .06); tone(t, .16, 'triangle', 150, 60, .7, b); noise(t, .11, 'lowpass', 900, 200, .5, 1, b) }
  if (n === 'melee') { const b = bus(0, 0, .1); noise(t, .12, 'bandpass', 700, 1800, .35, 1.5, b); tone(t + .1, .1, 'triangle', 130, 50, .8, b); noise(t + .1, .06, 'lowpass', 900, 300, .6, 1, b) }
  if (n === 'tea') { const b = bus(0, 0, .25); for (const [d, f] of [[0, 2700], [.12, 3150], [.21, 2700]]) tone(t + d, .35, 'sine', f, f * .995, .12, b) }
  if (n === 'pick') { const b = bus(0, 0, .1); noise(t, .04, 'bandpass', 1500, 1100, .4, 3, b); noise(t + .07, .04, 'bandpass', 2200, 1500, .4, 3, b) }
  if (n === 'slow') { const b = bus(0, 0, .8); tone(t, 1.1, 'sawtooth', 190, 38, .26, b); noise(t, .9, 'lowpass', 1800, 90, .5, 2, b) }
  if (n === 'fast') { const b = bus(0, 0, .4); tone(t, .5, 'sawtooth', 45, 190, .16, b) }
  if (n === 'ui') { const b = bus(0, 0, .1); noise(t, .02, 'bandpass', 2600, 2000, .3, 4, b) }
  if (n === 'door') { const b = bus(pan, dist, .5); tone(t, .9, 'sawtooth', 68, 96, .1, b); noise(t, .9, 'bandpass', 420, 260, .3, 6, b); tone(t + .85, .25, 'sine', 75, 34, 1, b) }
  if (n === 'obj') pluckRow([0, 4, 7], .1, .3)
}
/* --- bağlama: Karplus-Strong --- */
function pluck(f, bright = .5) { const k = f.toFixed(1) + bright; if (bufs[k]) return bufs[k]; const R = A.sampleRate, N = Math.round(R / f), len = R * 2.4 | 0, b = A.createBuffer(1, len, R), d = b.getChannelData(0), q = new Float32Array(N); let l = 0; for (let i = 0; i < N; i++) { const n = Math.random() * 2 - 1; l += (n - l) * bright; q[i] = l } for (let i = 0; i < len; i++) { const j = i % N, v = q[j]; d[i] = v; q[j] = (v * .5 + q[(j + 1) % N] * .5) * .9965 } return bufs[k] = b }
const HZ = [0, 1, 5 - 1, 5, 7, 8, 10, 12, 13, 16, 17, 19], ROOT = 146.83, fq = s => ROOT * Math.pow(2, s / 12); // Hicaz: D Eb F# G A Bb C
const deg = i => i < 0 ? HZ[(i % 7 + 7) % 7] - 12 * Math.ceil(-i / 7) : i < 12 ? HZ[i] : HZ[i - 7] + 12;
function pl(t, f, g, br = .5, pan = 0) { for (const [m, a, dt] of [[1, 1, 0], [1.004, .6, .006], [2.002, .28, .011]]) { const s = A.createBufferSource(); s.buffer = pluck(f * m, br); const v = A.createGain(); v.gain.value = g * a; const p = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); if (p.pan) p.pan.value = pan; s.connect(v); v.connect(p); p.connect(mus); const w = A.createGain(); w.gain.value = .3; p.connect(w); w.connect(rev); s.start(t + dt) } }
function pluckRow(a, gap, g) { a.forEach((s, i) => pl(A.currentTime + i * gap, fq(s + 12), g)) }
function kick(t, g, f = 90) { tone(t, .28, 'sine', f, 36, g, mus) } function tek(t, g) { noise(t, .05, 'bandpass', 2700, 1900, g, 2, mus) }
function drone(t, d, g) { for (const [f, a] of [[73.4, 1], [110, .5], [146.8, .3]]) for (const dt of [-.4, .5]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f + dt; const l = A.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(180, t); l.frequency.linearRampToValueAtTime(460, t + d * .5); l.frequency.linearRampToValueAtTime(180, t + d); const v = A.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * a, t + d * .3); v.gain.linearRampToValueAtTime(.0001, t + d * 1.12); o.connect(l); l.connect(v); v.connect(mus); o.start(t); o.stop(t + d * 1.13) } }
// Özgün ezgiler: [derece, süre(8'lik)]
const TH = {
  menu: { bpm: 66, m: [[4, 3], [5, 1], [4, 2], [3, 2], [2, 3], [3, 1], [1, 4], [2, 2], [3, 1], [2, 1], [1, 2], [0, 2], [0, 8], [7, 3], [6, 1], [5, 2], [4, 2], [5, 1], [4, 1], [3, 2], [2, 4], [1, 2], [2, 1], [1, 1], [0, 2], [-1, 2], [0, 8]] },
  liman: { bpm: 80, m: [[0, 2], [0, 1], [1, 1], [2, 4], [1, 2], [0, 2], [-1, 4], [0, 2], [2, 2], [3, 2], [2, 2], [1, 8], [4, 2], [3, 2], [2, 1], [3, 1], [2, 2], [1, 4], [0, 4], [null, 8]] },
  han: { bpm: 74, m: [[2, 1], [3, 1], [4, 4], [3, 2], [4, 1], [5, 1], [4, 2], [3, 2], [2, 4], [1, 2], [2, 2], [3, 2], [1, 2], [0, 8], [null, 8]] },
  yali: { bpm: 70, m: [[7, 4], [6, 2], [5, 2], [4, 6], [5, 1], [4, 1], [3, 4], [2, 2], [1, 2], [2, 8], [4, 2], [3, 2], [2, 2], [1, 2], [0, 6], [1, 1], [0, 1], [-3, 8]] }
};
let cur = null, tm, nt = 0, step = 0, mi = 0, ml = 0, heat = 0, want = 0, bar = 0;
export const setHeat = v => want = v;
export function playMusic(n) { cur = n; if (!A) return; mi = 0; ml = 0; step = 0; nt = A.currentTime + .2; if (!tm) tm = setInterval(tick, 60) }
function tick() {
  if (!A || A.state !== 'running' || !cur) return; const T = TH[cur]; if (nt < A.currentTime - .5) nt = A.currentTime + .05; heat += (want - heat) * .02;
  while (nt < A.currentTime + .25) {
    const s8 = 30 / (T.bpm * (1 + heat * .42)), h = heat, st = step % 16;
    if (ml <= 0) { const [d, l] = T.m[mi++ % T.m.length]; ml = l; if (d !== null) { const f = fq(deg(d) + (h > .5 ? 0 : 12)); pl(nt, f, .34 * (1 - h * .35), .45, -.15); if (l >= 4 && h < .5) { for (let k = 1; k < 4; k++) pl(nt + s8 * (l * .5 + k * .33), f, .1, .3, .2) } if (Math.random() < .25) pl(nt - .0, fq(deg(d + 1) + 12), .07, .4) } } ml--;
    if (st === 0) drone(nt, s8 * 16, .035 + h * .02);
    if (h < .4 && (st === 0 || st === 10)) kick(nt, .22, 70);
    if (h >= .4) { if ([0, 3, 6, 8, 11, 14].includes(st)) kick(nt, .5 * h, 105); if ([2, 4, 7, 10, 12, 13, 15].includes(st)) tek(nt, .2 * h); if (st % 2 === 0) pl(nt, fq([0, 0, 1, 0, 0, 3, 1, 0][st / 2] - 12), .3 * h, .6, .25) }
    nt += s8; step++;
  }
}
let rainN; export function rain(on) { if (!A) return; if (on && !rainN) { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .35; const g = A.createGain(); g.gain.value = .055; s.connect(f); f.connect(g); g.connect(sfx); s.start(); rainN = s } else if (!on && rainN) { rainN.stop(); rainN = null } }
