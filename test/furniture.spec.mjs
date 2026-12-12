// Design mode step 3: furniture sizes, clearances and placement checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, ITEM_BY_ID, footprint, frontZone, problems, wallGaps, snapToWalls, doorSwings, overlapArea } from '../design-furniture.js';
import { FLAT_WALLS, FLAT_OPENINGS } from '../layout.js';
import * as S from '../design-state.js';

const WALLS = FLAT_WALLS.map((w) => w.slice(0, 4));
const SWINGS = doorSwings(FLAT_OPENINGS);
const P = (type, x, z, rot = 0, extra = {}) => { const d = ITEM_BY_ID.get(type); return { type, x, z, rot, w: d.w, d: d.d, h: d.h, ...extra }; };
const check = (p, others = []) => problems(p, { walls: WALLS, others, swings: SWINGS, windows: [] });

test('catalogue: unique ids, sizes inside their own ranges', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (const i of ITEMS) for (const [k, r] of Object.entries(i.range || {})) assert.ok(i[k] >= r[0] && i[k] <= r[1], `${i.id} ${k}`);
  // standard mattress sizes are inside the bed frames
  assert.ok(ITEM_BY_ID.get('bedking').w >= 1800 + 100 && ITEM_BY_ID.get('bedqueen').w >= 1500 + 100);
});

test('footprint turns with the piece', () => {
  const p = P('sofa3', 3, 4);
  assert.deepEqual(footprint(p), { x0: 1.95, x1: 4.05, z0: 3.55, z1: 4.45 });
  const q = footprint({ ...p, rot: 1 }); assert.ok(Math.abs(q.x1 - q.x0 - 0.9) < 1e-9 && Math.abs(q.z1 - q.z0 - 2.1) < 1e-9);
  // the free zone is on the front side
  const fz = frontZone({ ...p, rot: 2 }, ITEM_BY_ID.get('sofa3')); assert.ok(Math.abs(fz.z1 - 3.55) < 1e-9 && Math.abs(fz.z0 - 3.10) < 1e-9);
});

test('a king bed fits in the master bedroom against the north wall, clear of the doors', () => {
  // master bedroom x 6.65–10.70, z 10.60–14.95. Headboard on the north wall (x 6.65), bed facing south (+x = rot 1)
  const bed = P('bedking', 6.65 + 2.15 / 2, 12.6, 1);
  assert.deepEqual(check(bed).filter((x) => x.level === 'error'), []);
  assert.ok(wallGaps(bed, WALLS)['-x'] < 0.001, 'headboard against the wall');
});

test('a piece in a wall, over another piece or in a door swing is an error', () => {
  const inWall = P('sofa3', 6.6, 12.6, 1);
  assert.ok(check(inWall).some((x) => /wall/.test(x.text) && x.level === 'error'));
  const a = P('sofa3', 3.5, 7.5), b = P('armchair', 3.6, 7.6);
  assert.ok(check(b, [a]).some((x) => /Overlaps/.test(x.text)));
  // Bedroom 2 door D1 at x 6.50–6.65, z 8.10–9.10, swings −x into the room
  const sw = SWINGS.find((s) => s.name === 'Door D1' && s.x1 === 6.5 && s.z0 === 8.1);
  assert.ok(sw && Math.abs(sw.x0 - 5.5) < 1e-9, 'door swing square is 1.0 m');
  const blocker = P('bedside', 6.2, 8.6);
  assert.ok(check(blocker).some((x) => /Blocks the Door D1/.test(x.text)));
});

test('a loft above a wardrobe and a TV above a TV unit do not count as overlapping', () => {
  const ward = P('wardrobe3', 3.0, 14.65, 2), loft = P('loft', 3.0, 14.65, 2);
  assert.ok(!check(loft, [ward]).some((x) => /Overlaps/.test(x.text)));
  const unit = P('tvunit', 3.0, 6.3, 0), tv = P('tv55', 3.0, 6.13, 0);
  assert.ok(!check(tv, [unit]).some((x) => /Overlaps/.test(x.text)));
});

test('front clearance: a wardrobe needs space to open its doors', () => {
  const ward = P('wardrobe2', 1.6, 14.65, 2); // back on the west wall of bedroom 3, doors toward −z
  const bed = P('bedqueen', 1.6, 14.0 - 0.3 - 1.075, 0);
  const near = { ...bed, z: 14.35 - 0.3 - 1.075 }; // bed 300 mm from the wardrobe front
  assert.ok(check(ward, [near]).some((x) => /Needs 600 mm free in front/.test(x.text)));
});

test('too tall pieces and the beam warning', () => {
  assert.ok(check(P('wardrobe2', 3, 7.5, 0, { h: 3200 })).some((x) => /Too tall/.test(x.text)));
  assert.ok(check(P('wardrobe2', 3, 7.5, 0, { h: 2700 })).some((x) => /beam/.test(x.text)));
});

test('snapping and distances to walls', () => {
  // bedroom 2 is x 2.10–6.50, z 6.10–9.10; east wall face z = 6.10
  const p = P('desk', 4.0, 6.10 + 0.3 + 0.04, 0);
  assert.ok(Math.abs(wallGaps(p, WALLS)['-z'] - 0.04) < 1e-9);
  const s = snapToWalls(p, WALLS); assert.ok(Math.abs(wallGaps(s, WALLS)['-z']) < 1e-9);
  assert.ok(overlapArea(footprint(s), { x0: 0, x1: 99, z0: 0, z1: 6.1 }) < 1e-9);
});

test('design file keeps furniture per floor, copies it and checks it on import', () => {
  let d = S.newDesign();
  const r = S.addItem(d, 1, P('sofa3', 3, 4)); d = r.design;
  d = S.updateItem(d, 1, r.uid, { rot: 2 });
  assert.equal(S.items(d, 1)[0].rot, 2);
  d = S.copyFloor(d, 1, 2); assert.equal(S.items(d, 2).length, 1); assert.notEqual(S.items(d, 2)[0].uid, r.uid);
  d = S.removeItem(d, 1, r.uid); assert.equal(S.items(d, 1).length, 0);
  assert.deepEqual(S.itemCounts(d), { 1: 0, 2: 1, 3: 0 });
  assert.ok(S.parse(S.serialize(d)).design);
  const bad = JSON.parse(S.serialize(d)); bad.looks.look1.items[2][0].x = 'far';
  assert.ok(S.parse(JSON.stringify(bad)).errors.some((e) => /furniture/.test(e)));
});
