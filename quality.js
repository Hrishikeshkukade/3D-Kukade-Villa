// Graphics quality: three presets, a first guess from the device, and an automatic controller
// that lowers the render resolution (then the preset) when frames get slow, and raises it again
// when there is room. No DOM and no three.js here, so it is unit tested in node.

// Highest first. maxPixelRatio caps the screen's pixel density; scale then shrinks it further.
export const PRESETS = Object.freeze({
  sharp: Object.freeze({ label: 'Sharp', maxPixelRatio: 2, ao: true, bloom: true, shadow: 4096 }),
  balanced: Object.freeze({ label: 'Balanced', maxPixelRatio: 1.25, ao: false, bloom: true, shadow: 2048 }),
  smooth: Object.freeze({ label: 'Smooth', maxPixelRatio: 1, ao: false, bloom: false, shadow: 2048 }),
});
export const LEVELS = Object.freeze(['smooth', 'balanced', 'sharp']);
export const CHOICES = Object.freeze(['auto', ...LEVELS.slice().reverse()]);
// Resolution steps inside one preset, tried before dropping to the next preset down.
export const SCALES = Object.freeze([1, 0.85, 0.7]);

// Integrated and phone graphics: Intel UHD / Iris / HD, AMD APUs ("Radeon(TM) Graphics" with no
// model number), phone GPUs, Apple's shared-memory chips, and software renderers.
const WEAK_GPU = /intel|\buhd\b|iris|hd graphics|mali|adreno|powervr|apple gpu|videocore|swiftshader|llvmpipe|software|basic render|radeon\(tm\) graphics|vega \d graphics/i;

// First preset for this device. touch = phone or tablet; gpu = the WebGL renderer string ('' if hidden).
export function pickStartLevel({ touch = false, gpu = '', memory = 8, cores = 8 } = {}) {
  if (touch) return 'balanced';
  if (WEAK_GPU.test(gpu || '')) return 'balanced';
  if ((memory && memory <= 4) || (cores && cores <= 4)) return 'balanced';
  return 'sharp';
}

export function sanitizeChoice(v) { return CHOICES.includes(v) ? v : 'auto'; }

// Pixel ratio to render at for a preset, a resolution step and the screen's devicePixelRatio.
export function pixelRatioFor(level, scale, dpr) {
  const p = PRESETS[level] || PRESETS.balanced;
  return Math.max(0.5, Math.round(Math.min(dpr || 1, p.maxPixelRatio) * scale * 100) / 100);
}

// Automatic controller. Feed it the time between frames (ms); it returns a change or null.
// Slow: half the frames in a 1.5 s window take longer than SLOW_MS (under ~40 fps).
// Fast: for 6 s, nine frames in ten finish inside FAST_MS (a 60 Hz screen keeps up). It never goes
// above the start preset (its ceiling), which the device check or your Graphics choice sets.
// After stepping up, a slow window steps back down and makes that the ceiling, so it never
// bounces between two settings.
export const SLOW_MS = 25;
export const FAST_MS = 18.5;
const WINDOW_MS = 1500, UP_AFTER_MS = 6000, SETTLE_MS = 1200, PAUSE_MS = 250;

// One ladder, lowest first: every preset at every resolution step.
export const LADDER = Object.freeze(LEVELS.flatMap((level) => SCALES.slice().reverse().map((scale) => Object.freeze({ level, scale }))));
const rungOf = (level, scale = 1) => Math.max(0, LADDER.findIndex((r) => r.level === level && r.scale === scale));

export function createAutoQuality({ start = 'balanced', ceiling = start } = {}) {
  let at = rungOf(LEVELS.includes(start) ? start : 'balanced');
  let top = Math.max(at, rungOf(LEVELS.includes(ceiling) ? ceiling : start));
  let settle = SETTLE_MS, winMs = 0, winN = 0, winSlow = 0, fastMs = 0, fastN = 0, fastOk = 0, steppedUp = false;
  const resetWindows = () => { winMs = winN = winSlow = 0; fastMs = fastN = fastOk = 0; };
  const state = () => ({ ...LADDER[at], ceiling: LADDER[top].level });

  // dt: ms since the last frame. Returns the new { level, scale } when it changes.
  function sample(dt) {
    if (!(dt > 0) || dt > PAUSE_MS) { resetWindows(); return null; } // tab switched, loading, a one-off hitch
    if (settle > 0) { settle -= dt; return null; }
    winMs += dt; winN++; if (dt > SLOW_MS) winSlow++;
    fastMs += dt; fastN++; if (dt < FAST_MS) fastOk++;
    if (winMs >= WINDOW_MS) {
      const slow = winSlow * 2 > winN;
      winMs = winN = winSlow = 0;
      if (slow && at > 0) {
        at--;
        if (steppedUp) { top = at; steppedUp = false; } // it was smooth one step lower: stay there
        settle = SETTLE_MS; resetWindows();
        return state();
      }
    }
    if (fastMs >= UP_AFTER_MS) {
      const fast = fastOk >= fastN * 0.9;
      fastMs = fastN = fastOk = 0;
      if (fast && at < top) { at++; steppedUp = true; settle = SETTLE_MS; resetWindows(); return state(); }
      if (!fast) steppedUp = false;
    }
    return null;
  }
  return { sample, state, reset: () => { resetWindows(); settle = SETTLE_MS; } };
}
