// Short interface and building sounds, synthesised with the Web Audio API (no audio files).
// Nothing plays until unlock() is called from a user gesture. One master gain carries the
// volume and mute settings.

let ctx = null, master = null, hum = null;
const settings = { volume: 0.6, muted: false };

export function unlock() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return false;
  if (!ctx) {
    try { ctx = new AC(); } catch { return false; }
    master = ctx.createGain(); master.connect(ctx.destination); applyVolume();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}
function applyVolume() { if (master) master.gain.value = settings.muted ? 0 : settings.volume * 0.5; }
export function setVolume(v) { settings.volume = Math.max(0, Math.min(1, v)); applyVolume(); }
export function setMuted(m) { settings.muted = !!m; applyVolume(); }
export function getAudioSettings() { return { ...settings }; }
const ready = () => ctx && master && ctx.state !== 'closed';

function tone(freq, start, dur, gain = 0.25, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master); o.start(start); o.stop(start + dur + 0.05);
}
function noise(dur, { gain = 0.08, freq = 900, q = 0.7, attack = 0.05 } = {}) {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(), t = ctx.currentTime;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setValueAtTime(gain, t + dur - 0.12); g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(f).connect(g).connect(master); s.start(); s.stop(t + dur + 0.05);
}

// Two-note arrival chime.
export function chime() { if (!ready()) return; const t = ctx.currentTime; tone(784, t, 0.9, 0.18); tone(587, t + 0.32, 1.1, 0.18); }
// Short button beep / switch click.
export function beep() { if (!ready()) return; tone(1320, ctx.currentTime, 0.09, 0.08, 'square'); }
export function click() { if (!ready()) return; noise(0.05, { gain: 0.25, freq: 2400, q: 1.5, attack: 0.002 }); }
// Door motor sweep.
export function doorMotor(dur = 1.5) { if (!ready()) return; noise(dur, { gain: 0.05, freq: 520, q: 1.2, attack: 0.15 }); }
// Low hum while the car travels. on(true) starts it, on(false) fades it out.
export function liftHum(on) {
  if (!ready()) return;
  const t = ctx.currentTime;
  if (on && !hum) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 62; o2.frequency.value = 124; o2.type = 'triangle';
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.8);
    o.connect(g); o2.connect(g); g.connect(master); o.start(); o2.start();
    hum = { o, o2, g };
  } else if (!on && hum) {
    const h = hum; hum = null;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + 0.6);
    h.o.stop(t + 0.7); h.o2.stop(t + 0.7);
  }
}
// Door: latch click and a short wooden creak (opening) or thud (closing).
export function doorSwing(opening = true) {
  if (!ready()) return;
  const t = ctx.currentTime;
  if (opening) { noise(0.06, { gain: 0.2, freq: 1800, q: 2, attack: 0.002 }); tone(180, t + 0.05, 0.5, 0.03, 'sawtooth'); }
  else { tone(90, t + 0.55, 0.25, 0.2, 'sine'); noise(0.08, { gain: 0.25, freq: 600, q: 1, attack: 0.002 }); }
}

// Footstep on a tiled floor: a short soft thump plus a little grit.
export const stats = { steps: 0, greets: 0 };
export function footstep(level = 1) {
  stats.steps++;
  if (!ready()) return;
  const t = ctx.currentTime, v = 0.5 + Math.random() * 0.3;
  tone(70 + Math.random() * 20, t, 0.09, 0.09 * level * v, 'sine');
  noise(0.05, { gain: 0.05 * level * v, freq: 1400 + Math.random() * 600, q: 0.8, attack: 0.003 });
}
// "Hey" cue when a family member comes to talk to you: two soft rising notes.
export function greet() { stats.greets++; if (!ready()) return; const t = ctx.currentTime; tone(523, t, 0.25, 0.07); tone(659, t + 0.12, 0.35, 0.07); }

// Rain: a looped band of noise; quieter and duller indoors. rain(false) fades it out.
let rainNode = null;
export function rain(on, indoors = false) {
  if (!ready()) return;
  const t = ctx.currentTime;
  if (on && !rainNode) {
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3000;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(master); s.start();
    rainNode = { s, f, g, indoors: null };
  }
  if (!rainNode) return;
  if (!on) { const r = rainNode; rainNode = null; r.g.gain.cancelScheduledValues(t); r.g.gain.setValueAtTime(r.g.gain.value, t); r.g.gain.linearRampToValueAtTime(0, t + 0.8); r.s.stop(t + 0.9); return; }
  if (rainNode.indoors === indoors) return;
  rainNode.indoors = indoors;
  rainNode.g.gain.cancelScheduledValues(t); rainNode.g.gain.setValueAtTime(rainNode.g.gain.value, t); rainNode.g.gain.linearRampToValueAtTime(indoors ? 0.05 : 0.14, t + 1);
  rainNode.f.frequency.setTargetAtTime(indoors ? 700 : 3000, t, 0.3);
}
