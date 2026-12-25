// Settings: walking speed, mouse sensitivity, head bob, sounds and volume, family, display, remembered in this browser (localStorage).
// Multipliers on the defaults in app.js (walk 1.4 m/s, Shift 2.8 m/s; look 0.0024 rad per pixel).
export const NAV_DEFAULTS = Object.freeze({ speed: 1, sensitivity: 1, headBob: true, liftSound: true, pad: null, family: true,
  // Phase J and L: sound, family behaviour and display
  volume: 0.6, muted: false, footsteps: true, approach: true, uiScale: 1, reducedMotion: false,
  // Graphics: 'auto' adjusts itself (quality.js); or a fixed 'sharp', 'balanced' or 'smooth'.
  graphics: 'auto' });
export const NAV_LIMITS = Object.freeze({ speed: [0.5, 2], sensitivity: [0.25, 3], volume: [0, 1], uiScale: [0.85, 1.3] });
const bool = (v, d) => (v === undefined ? d : !!v);
const KEY = 'kukade.nav.v1';

const clamp = (v, [a, b], d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export function sanitize(o = {}) {
  return {
    speed: clamp(Number(o.speed), NAV_LIMITS.speed, NAV_DEFAULTS.speed),
    sensitivity: clamp(Number(o.sensitivity), NAV_LIMITS.sensitivity, NAV_DEFAULTS.sensitivity),
    headBob: o.headBob === undefined ? NAV_DEFAULTS.headBob : !!o.headBob,
    liftSound: o.liftSound === undefined ? NAV_DEFAULTS.liftSound : !!o.liftSound,
    // On-screen walking controls: null = automatic (shown on touch screens), true / false = chosen.
    pad: o.pad === true || o.pad === false ? o.pad : null,
    family: o.family === undefined ? NAV_DEFAULTS.family : !!o.family,
    volume: clamp(o.volume === undefined ? NaN : Number(o.volume), NAV_LIMITS.volume, NAV_DEFAULTS.volume),
    muted: bool(o.muted, NAV_DEFAULTS.muted),
    footsteps: bool(o.footsteps, NAV_DEFAULTS.footsteps),
    approach: bool(o.approach, NAV_DEFAULTS.approach),
    uiScale: clamp(o.uiScale === undefined ? NaN : Number(o.uiScale), NAV_LIMITS.uiScale, NAV_DEFAULTS.uiScale),
    reducedMotion: bool(o.reducedMotion, NAV_DEFAULTS.reducedMotion),
    graphics: ['auto', 'sharp', 'balanced', 'smooth'].includes(o.graphics) ? o.graphics : NAV_DEFAULTS.graphics,
  };
}
export function loadNav(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage?.getItem(KEY) || '{}')); } catch { return sanitize(); }
}
export function saveNav(s, storage = globalThis.localStorage) {
  try { storage?.setItem(KEY, JSON.stringify(sanitize(s))); } catch { /* private mode: keep in memory only */ }
}
