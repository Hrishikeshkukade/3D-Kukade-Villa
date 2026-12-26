// Drag-and-drop accessories: standing on furniture, hanging on walls, your own accessories.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, ITEM_BY_ID, problems, doorSwings, hangOnWall, supportUnder, nameOf, hangs, wallGaps, footprint } from '../design-furniture.js';
import { FLAT_WALLS, FLAT_OPENINGS } from '../layout.js';
import { shoppingList } from '../design-shop.js';
import * as S from '../design-state.js';
import { allRoomSurfaces } from '../design-rooms.js';
const ROOMS = allRoomSurfaces();

const WALLS = FLAT_WALLS.map((w) => w.slice(0, 4));
const SWINGS = doorSwings(FLAT_OPENINGS);
const P = (type, x, z, rot = 0, extra = {}) => { const d = ITEM_BY_ID.get(type); return { uid: `${type}-${x}-${z}`, type, x, z, rot, w: d.w, d: d.d, h: d.h, ...extra }; };
const check = (p, others = []) => problems(p, { walls: WALLS, others, swings: SWINGS, windows: [] });

test('accessories catalogue: every accessory either stands on something or hangs on a wall', () => {
  const acc = ITEMS.filter((i) => i.cat === 'acc' && !i.hidden);
  assert.ok(acc.length >= 15, `${acc.length} accessories`);
  for (const i of acc) assert.ok(!!i.perch !== !!i.hang, i.id);
  for (const i of acc.filter((x) => x.hang)) assert.ok(i.wall && i.elev > 0, `${i.id} hangs at a height`);
});

test('a vase standing on a coffee table is not an overlap, and moves are checked against its support', () => {
  const table = P('coffee', 8.5, 12.5);
  const vase = P('vase', 8.5, 12.5, 0, { elev: 420, on: table.uid });
  assert.deepEqual(check(vase, [table]), []);
  assert.ok(!check(table, [vase]).some((x) => /Overlaps/.test(x.text)), 'the table does not complain about the vase either');
  assert.equal(supportUnder(vase, [table])?.uid, table.uid);
  // the same vase without the link, at floor level inside the table, does overlap
  assert.ok(check({ ...vase, on: undefined, elev: 0 }, [table]).some((x) => /Overlaps the Coffee table/.test(x.text)));
});

test('an accessory left floating (its table moved away) gets a warning', () => {
  const vase = P('vase', 8.5, 12.5, 0, { elev: 420 });
  assert.ok(check(vase, []).some((x) => x.level === 'warn' && /Nothing under it/.test(x.text)));
  assert.ok(!check({ ...vase, elev: 0 }, []).some((x) => /Nothing under it/.test(x.text)), 'on the floor is fine');
  assert.ok(!check(P('art', 6.665, 12.5, 1, { elev: 1300 }), []).some((x) => /Nothing under it/.test(x.text)), 'wall pieces hang, they do not need support');
});

test('hanging on a wall: back flat against the nearest wall, facing into the room', () => {
  // master bedroom north wall face at x = 6.65
  const art = ITEM_BY_ID.get('art');
  const h = hangOnWall({ d: art.d }, 7.2, 12.5, WALLS);
  assert.equal(h.rot, 1); // faces +x, into the room
  const g = wallGaps({ x: h.x, z: h.z, w: art.w, d: art.d, rot: h.rot }, WALLS);
  assert.ok(g['-x'] < 0.001, `back against the wall (gap ${g['-x']})`);
  assert.deepEqual(check({ ...P('art', h.x, h.z, h.rot), elev: 1300 }).filter((x) => x.level === 'error'), []);
  // a named side wins over the nearest one
  const h2 = hangOnWall({ d: 30 }, 7.2, 12.5, WALLS, { side: '+z', reach: 3 });
  assert.equal(h2.rot, 2);
  // too far from any wall
  assert.equal(hangOnWall({ d: 30 }, 8.7, 12.8, WALLS, { reach: 0.3 }), null);
});

test('your own accessory: its name everywhere, hangs when flat, kept in the design file and shopping list', () => {
  const mine = { uid: 'm1', type: 'myacc', label: 'Brass elephant', form: 'round', x: 8.5, z: 12.5, rot: 0, w: 250, d: 150, h: 300, color: 'Brass' };
  assert.equal(nameOf(mine), 'Brass elephant');
  assert.equal(nameOf(P('vase', 1, 1)), 'Vase with flowers');
  assert.ok(!hangs(mine) && hangs({ ...mine, form: 'wall' }));
  let d = S.newDesign();
  d = { ...d, accs: [{ id: 'acc-1', label: 'Brass elephant', form: 'round', w: 250, d: 150, h: 300, color: 'Brass' }] };
  d = S.addItem(d, 1, mine).design;
  d = S.addItem(d, 1, P('vase', 9, 12.5)).design;
  const back = S.parse(S.serialize(d));
  assert.deepEqual(back.errors, undefined);
  assert.equal(back.design.accs[0].label, 'Brass elephant');
  assert.deepEqual(S.parse(JSON.stringify({ ...d, accs: [{ label: 3 }] })).errors, ['The file\'s "My accessories" list is damaged.']);
  const lines = shoppingList(back.design, ROOMS).filter((L) => L.group === 'Accessories');
  assert.deepEqual(lines.map((L) => L.name).sort(), ['Brass elephant', 'Vase with flowers']);
});

test('footprint of a wall clock is thin against the wall', () => {
  const c = P('clock', 6.67, 12, 1); const f = footprint(c);
  assert.ok(Math.abs(f.x1 - f.x0 - 0.04) < 1e-9);
});

test('a point on the wall face itself (where a tap lands) still hangs on that wall', () => {
  // living room rear wall face at z = 5.95; the wall skin sits 4 mm in front of it
  const h = hangOnWall({ d: 30 }, 3.5, 5.946, WALLS, { side: '+z', reach: 0.4 });
  assert.ok(h && h.rot === 2 && Math.abs(h.z - (5.95 - 0.015)) < 1e-6, JSON.stringify(h));
});
