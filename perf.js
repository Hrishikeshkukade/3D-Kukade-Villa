// Frame-time window for the walkthrough. No DOM.
// The ring is allocated once. tick(now) only writes into it, including after the first second.
// dropped is how many 60Hz refreshes the frames still in the window missed.

const WINDOW = 120;
const BUDGET = 1000 / 60;

export function createFrameMonitor() {
  const frameMs = new Float64Array(WINDOW);
  const missed = new Uint32Array(WINDOW);
  const ranked = new Float64Array(WINDOW);

  let count = 0;
  let head = 0;
  let last = 0;
  let primed = false;

  function tick(now) {
    if (!primed) {
      last = now;
      primed = true;
      return;
    }
    const dt = now - last;
    last = now;
    if (!(dt > 0)) return;
    const spans = Math.round(dt / BUDGET);
    frameMs[head] = dt;
    missed[head] = spans > 1 ? spans - 1 : 0;
    head += 1;
    if (head === WINDOW) head = 0;
    if (count < WINDOW) count += 1;
  }

  function rankAt(p) {
    const idx = (count - 1) * p;
    const lo = Math.floor(idx);
    const hi = lo + 1 < count ? lo + 1 : lo;
    const frac = idx - lo;
    return ranked[lo] * (1 - frac) + ranked[hi] * frac;
  }

  function snapshot() {
    if (count === 0) return { fps: 0, frameMsP50: 0, frameMsP95: 0, dropped: 0 };
    let sum = 0;
    let dropped = 0;
    for (let i = 0; i < count; i++) {
      ranked[i] = frameMs[i];
      sum += frameMs[i];
      dropped += missed[i];
    }
    ranked.subarray(0, count).sort();
    return {
      fps: (count * 1000) / sum,
      frameMsP50: rankAt(0.5),
      frameMsP95: rankAt(0.95),
      dropped,
    };
  }

  function reset() {
    count = 0;
    head = 0;
    last = 0;
    primed = false;
    frameMs.fill(0);
    missed.fill(0);
  }

  return { tick, snapshot, reset };
}
