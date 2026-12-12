// Daytime exterior ambience: soft wind, distant traffic, birds.
// Synthesized in the Web Audio API. No audio files.
// Nothing runs on import and nothing runs per frame.
// Call startAmbience() from a user gesture — the Start Exploring click.

let ctx = null;
let cached = null;
let session = null;

function ensureContext() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  if (ctx && ctx.state !== 'closed') return ctx;
  try { ctx = new AC({ latencyHint: 'playback' }); }
  catch { return null; }
  cached = null;
  return ctx;
}

function hourNow() {
  const el = globalThis.document?.getElementById('time');
  const h = el ? parseFloat(el.value) : 10;
  return Number.isFinite(h) ? h : 10;
}

// Full birds through the day, fading at dawn and dusk. Off at night.
function birdLevel(hour) {
  if (hour >= 7 && hour < 17.5) return 1;
  if (hour >= 6.2 && hour < 7) return (hour - 6.2) / 0.8;
  if (hour >= 17.5 && hour < 19.1) return (19.1 - hour) / 1.6;
  return 0;
}

function removeDc(data) {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i];
  const mean = sum / data.length;
  for (let i = 0; i < data.length; i++) data[i] -= mean;
}

function normalize(data, peak) {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
  if (max < 1e-5) return;
  const scale = peak / max;
  for (let i = 0; i < data.length; i++) data[i] *= scale;
}

function makeBuffer(seconds, fill, peak) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const fade = Math.floor(rate * 0.04);
  const longer = new Float32Array(len + fade);
  fill(longer, rate);
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    longer[i] = longer[i] * k + longer[len + i] * (1 - k);
  }
  const data = longer.subarray(0, len);
  removeDc(data);
  normalize(data, peak);
  const buf = ctx.createBuffer(1, len, rate);
  buf.copyToChannel(data, 0);
  return buf;
}

function fillWind(data) {
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = brown;
  }
}

function fillTraffic(data, rate) {
  let b0 = 0, b1 = 0, b2 = 0, low = 0;
  const centers = [3.2, 9.4, 15.8];
  const widths = [1.5, 2.1, 1.3];
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.0990460;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    const pink = b0 + b1 + b2 + white * 0.1848;
    low = low * 0.985 + pink * 0.015;
    const t = i / rate;
    let env = 0.22;
    for (let c = 0; c < centers.length; c++) {
      const x = (t - centers[c]) / widths[c];
      env += Math.exp(-x * x);
    }
    data[i] = low * env;
  }
}

function addChirp(data, rate, t0, f0, f1, dur, amp, vib) {
  const i0 = Math.floor(t0 * rate);
  const n = Math.floor(dur * rate);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const idx = i0 + i;
    if (idx < 0 || idx >= data.length) continue;
    const u = i / n;
    const env = Math.sin(Math.PI * u) ** 0.85;
    const f = f0 + (f1 - f0) * u + Math.sin(u * Math.PI * 10) * vib;
    data[idx] += Math.sin(phase) * env * amp;
    phase += (2 * Math.PI * f) / rate;
  }
}

function fillBirds(data, rate) {
  const calls = [
    [0.7, 2300, 3100, 0.12, 0.8, 0],
    [0.88, 3000, 2500, 0.08, 0.45, 0],
    [3.4, 1850, 2450, 0.15, 0.6, 50],
    [6.1, 3300, 2800, 0.07, 0.4, 0],
    [6.24, 2700, 3600, 0.06, 0.32, 0],
    [9.5, 2000, 2500, 0.16, 0.55, 90],
    [12.4, 2600, 3200, 0.1, 0.5, 0],
    [15.2, 1750, 2200, 0.13, 0.42, 30],
    [15.4, 2300, 2750, 0.07, 0.28, 0],
  ];
  for (const c of calls) addChirp(data, rate, c[0], c[1], c[2], c[3], c[4], c[5]);
}

function banks() {
  if (cached && cached.rate === ctx.sampleRate) return cached;
  cached = {
    rate: ctx.sampleRate,
    wind: makeBuffer(4, fillWind, 0.9),
    traffic: makeBuffer(20, fillTraffic, 0.9),
    birds: makeBuffer(18, fillBirds, 0.8),
  };
  return cached;
}

function keep(node) {
  session.nodes.push(node);
  return node;
}

function loop(buffer) {
  const src = keep(ctx.createBufferSource());
  src.buffer = buffer;
  src.loop = true;
  src.start();
  return src;
}

function lfo(freq, depth, param, center) {
  param.setValueAtTime(center, ctx.currentTime);
  const osc = keep(ctx.createOscillator());
  const depthGain = keep(ctx.createGain());
  osc.frequency.value = freq;
  osc.type = 'sine';
  depthGain.gain.value = depth;
  osc.connect(depthGain);
  depthGain.connect(param);
  osc.start();
  return osc;
}

function biquad(type, freq) {
  const filter = keep(ctx.createBiquadFilter());
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = 0.7;
  return filter;
}

function toMaster(node, pan) {
  if (pan && typeof ctx.createStereoPanner === 'function') {
    const panner = keep(ctx.createStereoPanner());
    panner.pan.value = pan;
    node.connect(panner);
    panner.connect(session.master);
    return;
  }
  node.connect(session.master);
}

function applyBirds() {
  if (!session) return;
  const now = ctx.currentTime;
  const target = 0.28 * birdLevel(hourNow());
  const gain = session.birdGain.gain;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(target, now + 0.6);
}

function wireTime() {
  const input = globalThis.document?.getElementById('time') || null;
  const chips = globalThis.document?.getElementById('timeChips') || null;
  const onTime = () => applyBirds();
  input?.addEventListener('input', onTime);
  chips?.addEventListener('click', onTime);
  session.unbindTime = () => {
    input?.removeEventListener('input', onTime);
    chips?.removeEventListener('click', onTime);
  };
}

// Master volume for the ambience (Phase J): 0..1, and mute. Applied live.
let ambVol = 1;
export function setAmbienceVolume(v) {
  ambVol = Math.max(0, Math.min(1, v));
  const m = session?.master; if (!m || !ctx) return;
  const now = ctx.currentTime; m.gain.cancelScheduledValues(now); m.gain.setValueAtTime(m.gain.value, now); m.gain.linearRampToValueAtTime(0.85 * ambVol, now + 0.2);
}
function buildGraph() {
  const now = ctx.currentTime;
  const master = keep(ctx.createGain());
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(0.85 * ambVol, now + 1.1);
  master.connect(ctx.destination);
  session.master = master;

  const { wind, traffic, birds } = banks();

  const windGain = keep(ctx.createGain());
  const windHigh = biquad('highpass', 140);
  const windLow = biquad('lowpass', 1100);
  loop(wind).connect(windGain);
  windGain.connect(windHigh);
  windHigh.connect(windLow);
  toMaster(windLow, -0.15);
  lfo(0.07, 0.045, windGain.gain, 0.2);
  lfo(0.11, 220, windLow.frequency, 1100);

  const trafficGain = keep(ctx.createGain());
  trafficGain.gain.value = 0.09;
  const trafficLow = biquad('lowpass', 360);
  loop(traffic).connect(trafficGain);
  trafficGain.connect(trafficLow);
  toMaster(trafficLow, 0.35);

  const engine = keep(ctx.createOscillator());
  const engineGain = keep(ctx.createGain());
  engine.type = 'sine';
  engine.frequency.value = 78;
  engine.connect(engineGain);
  engineGain.connect(trafficLow);
  engine.start();
  lfo(0.17, 0.008, engineGain.gain, 0.018);

  const birdGain = keep(ctx.createGain());
  birdGain.gain.setValueAtTime(0, now);
  session.birdGain = birdGain;
  const birdHigh = biquad('highpass', 1400);
  loop(birds).connect(birdGain);
  birdGain.connect(birdHigh);
  toMaster(birdHigh, -0.4);
  applyBirds();
  wireTime();
}

export function startAmbience() {
  const ac = ensureContext();
  if (!ac) return;
  ac.resume()?.catch(() => {});
  if (session) return;
  session = { nodes: [], master: null, birdGain: null, unbindTime: null };
  try { buildGraph(); }
  catch (err) {
    const failed = session;
    session = null;
    failed.unbindTime?.();
    for (const node of failed.nodes) {
      try { if (typeof node.stop === 'function') node.stop(); } catch { /* not started */ }
      try { node.disconnect(); } catch { /* not connected */ }
    }
    throw err;
  }
}

export function stopAmbience() {
  const current = session;
  if (!current || !ctx) return;
  session = null;
  current.unbindTime?.();
  const now = ctx.currentTime;
  const master = current.master;
  if (master) {
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.35);
  }
  const when = now + 0.4;
  for (const node of current.nodes) {
    if (typeof node.stop === 'function') {
      try { node.stop(when); } catch { /* already stopped */ }
    }
  }
  setTimeout(() => {
    for (const node of current.nodes) {
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
  }, 550);
}
