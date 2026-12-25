import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, LEVELS, LADDER, pickStartLevel, pixelRatioFor, createAutoQuality, SLOW_MS } from '../quality.js';
import { sanitize } from '../nav-settings.js';

test('laptops with built-in graphics and phones start at Balanced, others at Sharp', () => {
  assert.equal(pickStartLevel({ gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)' }), 'balanced');
  assert.equal(pickStartLevel({ gpu: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)' }), 'balanced');
  assert.equal(pickStartLevel({ gpu: 'Adreno (TM) 650' }), 'balanced');
  assert.equal(pickStartLevel({ touch: true, gpu: 'Apple GPU' }), 'balanced');
  assert.equal(pickStartLevel({ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)' }), 'sharp');
  assert.equal(pickStartLevel({ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)', cores: 4 }), 'balanced');
  assert.equal(pickStartLevel({}), 'sharp');
});

test('presets get lighter going down, and pixel ratio respects the screen and the cap', () => {
  assert.deepEqual(LEVELS, ['smooth', 'balanced', 'sharp']);
  assert.ok(PRESETS.sharp.ao && !PRESETS.balanced.ao && !PRESETS.smooth.ao);
  assert.ok(PRESETS.balanced.bloom && !PRESETS.smooth.bloom);
  assert.equal(pixelRatioFor('sharp', 1, 3), 2);
  assert.equal(pixelRatioFor('balanced', 1, 3), 1.25);
  assert.equal(pixelRatioFor('balanced', 1, 1), 1);
  assert.equal(pixelRatioFor('smooth', 0.7, 1), 0.7);
  assert.equal(pixelRatioFor('smooth', 0.7, 0.5), 0.5); // never below half
  assert.equal(LADDER.length, 9);
  assert.deepEqual(LADDER[0], { level: 'smooth', scale: 0.7 });
  assert.deepEqual(LADDER[8], { level: 'sharp', scale: 1 });
});

const run = (q, ms, secs) => { const out = []; for (let t = 0; t < secs * 1000; t += ms) { const r = q.sample(ms); if (r) out.push(r); } return out; };

test('slow frames lower the resolution first, then the preset', () => {
  const q = createAutoQuality({ start: 'balanced' });
  const steps = run(q, 40, 30); // 25 fps
  assert.deepEqual(steps.slice(0, 3).map((s) => [s.level, s.scale]), [['balanced', 0.85], ['balanced', 0.7], ['smooth', 1]]);
  assert.deepEqual(q.state().level, 'smooth');
  assert.equal(q.state().scale, 0.7); // bottom of the ladder after long enough
  assert.equal(q.sample(40), null);
});

test('smooth 60 fps never changes anything, and never climbs above the start preset', () => {
  const q = createAutoQuality({ start: 'balanced' });
  assert.deepEqual(run(q, 16.7, 30), []);
  assert.deepEqual(q.state(), { level: 'balanced', scale: 1, ceiling: 'balanced' });
});

test('one long hitch (tab switch, loading) does not count; it climbs back when fast again', () => {
  const q = createAutoQuality({ start: 'sharp' });
  assert.equal(q.sample(5000), null);
  run(q, SLOW_MS + 15, 4); // a slow patch: at least one step down
  const low = q.state(); assert.notDeepEqual([low.level, low.scale], ['sharp', 1]);
  run(q, 16.7, 60);
  assert.deepEqual([q.state().level, q.state().scale], ['sharp', 1]);
});

test('on a device that only keeps up below some setting, it settles there and stops changing', () => {
  // This device is smooth at Balanced 100% and below, stutters at any Sharp setting.
  const q = createAutoQuality({ start: 'sharp' });
  const frameMs = () => (q.state().level === 'sharp' ? 34 : 16.7);
  const changes = [];
  for (let t = 0; t < 180000; t += frameMs()) { const r = q.sample(frameMs()); if (r) changes.push({ t, ...r }); }
  assert.deepEqual([q.state().level, q.state().scale], ['balanced', 1]);
  const late = changes.filter((c) => c.t > 60000);
  assert.equal(late.length, 0, JSON.stringify(changes));
});

test('the Graphics setting is remembered and bad values fall back to Auto', () => {
  assert.equal(sanitize({}).graphics, 'auto');
  assert.equal(sanitize({ graphics: 'smooth' }).graphics, 'smooth');
  assert.equal(sanitize({ graphics: 'ultra' }).graphics, 'auto');
});
