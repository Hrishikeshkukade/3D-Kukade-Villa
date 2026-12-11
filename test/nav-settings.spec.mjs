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
  assert.deepEqual(sanitize({ speed: 9, sensitivity: -1, headBob: 0 }), { speed: 2, sensitivity: 0.25, headBob: false, liftSound: true, pad: null, family: true });
  assert.deepEqual(sanitize({ speed: 'x' }), { ...NAV_DEFAULTS });
});
test('saved settings come back', () => {
  const s = mem();
  saveNav({ speed: 1.5, sensitivity: 0.5, headBob: false, liftSound: false }, s);
  assert.deepEqual(loadNav(s), { speed: 1.5, sensitivity: 0.5, headBob: false, liftSound: false, pad: null, family: true });
});
