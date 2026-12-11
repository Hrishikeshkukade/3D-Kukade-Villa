// Walking settings: speed, mouse sensitivity, head bob and lift sounds, remembered in this browser (localStorage).
// Multipliers on the defaults in app.js (walk 1.4 m/s, Shift 2.8 m/s; look 0.0024 rad per pixel).
export const NAV_DEFAULTS = Object.freeze({ speed: 1, sensitivity: 1, headBob: true, liftSound: true, pad: null, family: true });
export const NAV_LIMITS = Object.freeze({ speed: [0.5, 2], sensitivity: [0.25, 3] });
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
  };
}
export function loadNav(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage?.getItem(KEY) || '{}')); } catch { return sanitize(); }
}
export function saveNav(s, storage = globalThis.localStorage) {
  try { storage?.setItem(KEY, JSON.stringify(sanitize(s))); } catch { /* private mode: keep in memory only */ }
}
