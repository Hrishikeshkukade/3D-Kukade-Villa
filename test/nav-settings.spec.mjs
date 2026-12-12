import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitize, loadNav, saveNav, NAV_DEFAULTS } from '../nav-settings.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('defaults when nothing is stored or the store is broken', () => {
  assert.deepEqual(loadNav(mem()), { ...NAV_DEFAULTS });
  assert.deepEqual(loadNav({ getItem: () => '{oops' }), { ...NAV_DEFAULTS });
  assert.deepEqual(loadNav(undefined), { ...NAV_DEFAULTS });
});
test('values are clamped to safe ranges', () => {
  assert.deepEqual(sanitize({ speed: 9, sensitivity: -1, headBob: 0 }), { ...NAV_DEFAULTS, speed: 2, sensitivity: 0.25, headBob: false });
  assert.deepEqual(sanitize({ speed: 'x' }), { ...NAV_DEFAULTS });
});
test('saved settings come back', () => {
  const s = mem();
  saveNav({ speed: 1.5, sensitivity: 0.5, headBob: false, liftSound: false }, s);
  assert.deepEqual(loadNav(s), { ...NAV_DEFAULTS, speed: 1.5, sensitivity: 0.5, headBob: false, liftSound: false });
});

test('sound, family and display settings', () => {
  assert.deepEqual(sanitize({ volume: 3, uiScale: 0.2, muted: 1, footsteps: 0, approach: false, reducedMotion: 'yes' }),
    { ...NAV_DEFAULTS, volume: 1, uiScale: 0.85, muted: true, footsteps: false, approach: false, reducedMotion: true });
  assert.equal(sanitize({ volume: 0 }).volume, 0);
});
