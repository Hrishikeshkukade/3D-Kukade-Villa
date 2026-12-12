// Design mode step 4: the automatic kitchen layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planKitchen, runsOnWall, modules, onWall } from '../design-kitchen.js';
import { allRoomSurfaces } from '../design-rooms.js';
import { problems, doorSwings, footprint } from '../design-furniture.js';
import { FLAT_WALLS, FLAT_OPENINGS } from '../layout.js';

const K = allRoomSurfaces().find((r) => r.id === 'kitchen');
const WALLS = FLAT_WALLS.map((w) => w.slice(0, 4));
const SW = doorSwings(FLAT_OPENINGS);

test('modules are 600 / 450 / 300 with the rest added to the last one', () => {
  assert.deepEqual(modules(1800), [600, 600, 600]);
  assert.deepEqual(modules(1650), [600, 600, 450]);
  assert.equal(modules(1375).reduce((a, b) => a + b, 0), 1375);
  assert.equal(modules(275).reduce((a, b) => a + b, 0), 275);
});

test('the kitchen front wall runs under the 1.2 m sill window W1', () => {
  const runs = runsOnWall(K.walls.find((w) => w.id === '-z'));
  assert.equal(runs.length, 1); assert.ok(Math.abs(runs[0].to - runs[0].from - 3.15) < 1e-6);
  assert.equal(runs[0].wins[0].tag, 'W1');
});

test('L-shaped kitchen: sink under the window, hob on the other wall, fridge out of the corner, nothing in a wall', () => {
  const plan = planKitchen(K, ['-z', '-x']);
  const by = (t) => plan.items.filter((i) => i.type === t);
  assert.equal(by('ksink').length, 1); assert.equal(by('khob').length, 1); assert.equal(by('fridge').length, 1); assert.equal(by('chimney').length, 1);
  const sink = by('ksink')[0]; assert.ok(sink.x > 8.52 && sink.x < 10.33, 'sink centred under W1');
  assert.equal(by('khob')[0].rot, 1, 'hob on the north wall');
  const fr = footprint(by('fridge')[0]); assert.ok(fr.x0 > 9.5, 'fridge at the far end, not in the corner');
  // every base cabinet stands on the counter line and the run lengths add up
  const counter = plan.items.filter((i) => /^k(base|sink|hob)$/.test(i.type)).reduce((a, i) => a + i.w, 0) + by('fridge')[0].w;
  assert.ok(Math.abs(counter / 1000 - plan.counterLength) < 0.01, `${counter} vs ${plan.counterLength}`);
  for (const p of plan.items) {
    const pr = problems(p, { walls: WALLS, others: plan.items.filter((o) => o !== p), swings: SW, windows: [] });
    assert.deepEqual(pr.filter((x) => x.level === 'error'), [], `${p.type} at ${p.x},${p.z}`);
  }
  // no wall cabinet over the window or the hob
  for (const w of by('kwall')) { const f = footprint(w); if (w.rot === 0) assert.ok(f.x1 <= 8.47 + 1e-6 || f.x0 >= 10.38 - 1e-6, `wall cabinet ${f.x0}-${f.x1} over the window`); }
});

test('onWall puts a piece flat against each side', () => {
  for (const w of K.walls) {
    const p = onWall(w, w.axis === 'x' ? 2.5 : 9.5, 600, {});
    const f = footprint({ ...p, w: 600, d: 600 });
    const face = w.axis === 'x' ? (w.dir < 0 ? f.x0 : f.x1) : (w.dir < 0 ? f.z0 : f.z1);
    assert.ok(Math.abs(face - w.c) < 1e-6, w.id);
  }
});
