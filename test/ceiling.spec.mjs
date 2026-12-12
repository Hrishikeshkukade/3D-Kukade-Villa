// Design mode step 5: beams, false ceilings, light levels and their checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAMS, BEAM_BOTTOM, beamsIn, luxOf, watts, suggestLights, ceilingProblems, downlightGrid, targetLux, perimeter } from '../design-ceiling.js';
import { allRoomSurfaces } from '../design-rooms.js';
import { FLAT_WALLS } from '../layout.js';
import * as S from '../design-state.js';

const R = Object.fromEntries(allRoomSurfaces().map((r) => [r.id, r]));

test('beams sit below a 3.15 m ceiling and inside the flat', () => {
  assert.equal(BEAM_BOTTOM, 2.7);
  for (const b of BEAMS) {
    assert.ok(b.r[1] > b.r[0] && b.r[3] > b.r[2], b.id);
    assert.ok(Math.min(b.r[1] - b.r[0], b.r[3] - b.r[2]) < 0.25, `${b.id} is a 230 mm beam`);
    assert.ok(b.r[0] >= 0 && b.r[1] <= 16 && b.r[2] >= 0 && b.r[3] <= 16, b.id);
  }
});

test('beams are found in the rooms they cross', () => {
  assert.ok(beamsIn(R.devghar).some((b) => b.id === 'B19'));
  assert.ok(beamsIn(R.living).some((b) => b.id === 'B37'));
  assert.equal(beamsIn(R.bed1).length, 0);
});

test('visible beams do not sit on a wall (else they would be hidden)', () => {
  // FLAT_WALLS rows are [x0, x1, z0, z1, …]: a wall that covers the whole beam would hide it
  for (const b of BEAMS) {
    const hidden = FLAT_WALLS.some(([x0, x1, z0, z1]) => x0 <= b.r[0] + 0.05 && x1 >= b.r[1] - 0.05 && z0 <= b.r[2] + 0.05 && z1 >= b.r[3] - 0.05);
    assert.ok(!hidden, `${b.id} is over an open span`);
  }
});

test('light level: lumens × 0.4 ÷ floor area', () => {
  const r = R.bed1; const area = r.floorArea;
  const lux = luxOf(r, [{ kind: 'down', count: 6 }]);
  assert.equal(lux, Math.round((6 * 1100 * 0.4) / ((r.x[1] - r.x[0]) * (r.z[1] - r.z[0]))));
  assert.ok(Math.abs(area - (r.x[1] - r.x[0]) * (r.z[1] - r.z[0])) < 0.5);
  assert.equal(watts(r, [{ kind: 'down', count: 6 }, { kind: 'fan', count: 1 }]), 6 * 12 + 50);
  assert.equal(watts(r, [{ kind: 'cove', metres: 10 }]), 100);
  assert.ok(Math.abs(perimeter(r) - 2 * (4.05 + 4.35)) < 0.01);
});

test('suggested lights reach the target for every room', () => {
  for (const r of Object.values(R)) {
    for (const type of ['flat', 'cove']) {
      const L = suggestLights(r, type); const [lo] = targetLux(r.id);
      assert.ok(luxOf(r, L) >= lo, `${r.id} ${type}: ${luxOf(r, L)} lux < ${lo}`);
      assert.ok(!ceilingProblems(r, { type, h: 2650 }, L).some((p) => p.level === 'error'), `${r.id} ${type}`);
    }
  }
});

test('ceiling checks: beam showing, too low, no gap to the slab, downlights need a false ceiling, fan height', () => {
  const t = (r, c, L = []) => ceilingProblems(r, c, L).map((p) => p.text).join(' | ');
  assert.match(t(R.devghar, { type: 'flat', h: 2850 }), /Beam B19/);
  assert.doesNotMatch(t(R.devghar, { type: 'flat', h: 2650 }), /Beam/);
  assert.match(t(R.bed1, { type: 'flat', h: 2400 }), /low/);
  assert.match(t(R.bed1, { type: 'flat', h: 3100 }), /100 mm/);
  assert.match(t(R.bed1, null, [{ kind: 'down', count: 4 }]), /needs a false ceiling/);
  assert.match(t(R.bed1, { type: 'flat', h: 2700 }, [{ kind: 'fan', count: 1 }]), /Fan blades/);
  assert.doesNotMatch(t(R.bed1, null, [{ kind: 'fan', count: 1 }]), /Fan blades/);
  assert.match(t(R.bed1, null, [{ kind: 'surface', count: 1 }]), /dim/);
  assert.match(t(R.kitchen, null, [{ kind: 'batten', count: 3 }]), /under the wall cabinets/);
  assert.deepEqual(suggestLights(R.bed1, 'none').find((l) => l.kind !== 'fan'), { kind: 'batten', count: 3 });
});

test('downlight grid stays inside the room, away from the walls', () => {
  for (const n of [1, 4, 6, 9]) {
    const pts = downlightGrid(R.living, n);
    assert.equal(pts.length, n);
    for (const [x, z] of pts) assert.ok(x > R.living.x[0] + 0.3 && x < R.living.x[1] - 0.3 && z > R.living.z[0] + 0.3 && z < R.living.z[1] - 0.3, `${n}: ${x},${z}`);
  }
});

test('ceilings and lights are saved, copied to another floor, and checked on import', () => {
  let d = S.newDesign();
  d = S.setCeiling(d, 1, 'bed1', { type: 'cove', h: 2700, band: 600 });
  d = S.setLights(d, 1, 'bed1', [{ kind: 'cove', metres: 16.8, cct: 'warm' }, { kind: 'fan', count: 1 }]);
  assert.equal(S.getCeiling(d, 1, 'bed1').type, 'cove');
  assert.equal(S.getLights(d, 1, 'bed1').length, 2);
  const c = S.copyFloor(d, 1, 2);
  assert.equal(S.getCeiling(c, 2, 'bed1').h, 2700);
  const back = S.parse(S.serialize(d));
  assert.ok(back.design, String(back.errors));
  assert.equal(S.getLights(back.design, 1, 'bed1')[1].kind, 'fan');
  const bad = JSON.parse(S.serialize(d)); bad.looks.look1.ceilings[1].bed1.h = 5000;
  assert.ok(S.parse(JSON.stringify(bad)).errors?.length);
  assert.equal(S.getCeiling(S.setCeiling(d, 1, 'bed1', null), 1, 'bed1'), null);
});
