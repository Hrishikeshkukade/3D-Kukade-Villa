// Design mode steps 6 and 7: looks (save several designs and compare) and the shopping list.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../design-state.js';
import { shoppingList, budget, toCSV, surfaces, lowerArea, PAINT } from '../design-shop.js';
import { allRoomSurfaces } from '../design-rooms.js';

const ROOMS = allRoomSurfaces();
const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
const line = (L, key) => L.find((l) => l.key === key);

test('looks: copy, rename, switch, compare, delete', () => {
  let d = S.setFinish(S.newDesign(), 1, 'living', 'floor', 'tile-statuario-800x1600');
  const a = d.active;
  const r = S.addLook(d, 'Warm wood'); d = r.design;
  assert.equal(d.active, r.id); assert.equal(Object.keys(d.looks).length, 2);
  assert.equal(S.getFinish(d, 1, 'living', 'floor'), 'tile-statuario-800x1600', 'a new look starts as a copy');
  d = S.setFinish(d, 1, 'living', 'floor', 'wood-teak');
  assert.equal(S.setActiveLook(d, a).looks[a].floors[1]['living:floor'], 'tile-statuario-800x1600', 'the first look is unchanged');
  const diff = S.lookDiff(d, a, r.id, 1);
  assert.deepEqual(diff.rooms, ['living']); assert.equal(diff.furniture, false);
  assert.deepEqual(S.lookDiff(d, a, r.id, 2).rooms, []);
  d = S.renameLook(d, r.id, '  Teak floor  '); assert.equal(d.looks[r.id].name, 'Teak floor');
  const empty = S.addLook(d, 'Blank', { copy: false }).design; assert.equal(S.getFinish(empty, 1, 'living', 'floor'), null);
  d = S.deleteLook(d, r.id); assert.equal(d.active, a); assert.equal(Object.keys(d.looks).length, 1);
  assert.equal(S.deleteLook(d, a), d, 'the last look cannot be deleted');
  assert.ok(S.parse(S.serialize(S.addLook(d, 'x').design)).design);
});

test('prices are saved and checked', () => {
  let d = S.setPrice(S.newDesign(), 'fin:ap-l104', 450);
  assert.equal(d.prices['fin:ap-l104'], 450);
  d = S.setPrice(d, 'fin:ap-l104', 0); assert.equal(d.prices['fin:ap-l104'], undefined);
  const bad = JSON.parse(S.serialize(S.setPrice(d, 'x', 5))); bad.prices.x = 'five';
  assert.ok(S.parse(JSON.stringify(bad)).errors?.length);
});

test('lower part of a wall: area under the split height', () => {
  const w = R.living.walls.find((x) => x.id === '+z');
  assert.ok(Math.abs(lowerArea(w, 3.15) - w.area) < 0.01);
  assert.ok(lowerArea(w, 1.0) < w.area && lowerArea(w, 1.0) > 0);
});

test('paint litres: area × 2 coats ÷ 14.5 m²/L + 10%, walls net of doors and windows', () => {
  let d = S.newDesign();
  d = S.setFinish(d, 1, 'bed1', ['-x', '+x', '-z', '+z'], 'ap-l104');
  const L = shoppingList(d, ROOMS);
  const p = line(L, 'fin:ap-l104');
  const area = R.bed1.wallArea;
  assert.equal(p.unit, 'L');
  assert.equal(p.qty, Math.ceil((area * 2 / PAINT.spread) * 1.1));
  assert.match(p.detail, /2 coats/);
  assert.deepEqual(p.where, ['1st Master Bedroom']);
});

test('tiles: +10% straight, +15% herringbone, pieces, skirting; wall tiles to a height', () => {
  let d = S.newDesign();
  d = S.setFinish(d, 1, 'living', 'floor', 'tile-ivory-plain-600x600');
  d = S.setFinish(d, 2, 'living', 'floor', 'tile-ivory-plain-600x600');
  d = S.setFinish(d, 1, 'bed1', 'floor', 'wood-herringbone-oak');
  d = S.setSplit(d, 1, 'toil1', ['-x', '+x', '-z', '+z'], { h: 2100, low: 'tile-bath-wall-white-300x600' });
  const L = shoppingList(d, ROOMS);
  const t = line(L, 'fin:tile-ivory-plain-600x600');
  const a = R.living.floorArea * 2;
  assert.ok(Math.abs(t.qty - a * 1.1) < 0.02, `${t.qty} vs ${a * 1.1}`);
  assert.equal(t.pieces, Math.ceil(t.qty / 0.36));
  assert.equal(t.where.length, 2);
  const w = line(L, 'fin:wood-herringbone-oak');
  assert.ok(Math.abs(w.qty - R.bed1.floorArea * 1.15) < 0.02);
  const sk = line(L, 'skirt:tile-ivory-plain-600x600');
  assert.equal(sk.unit, 'm'); assert.ok(sk.qty >= R.living.skirting * 2);
  const bt = line(L, 'fin:tile-bath-wall-white-300x600');
  const low = R.toil1.walls.reduce((s, w) => s + lowerArea(w, 2.1), 0);
  assert.ok(Math.abs(bt.qty - low * 1.1) < 0.05);
  assert.ok(!line(L, 'skirt:wood-herringbone-oak'), 'no tile skirting for a wooden floor');
});

test('ceilings, lights, fans and furniture are listed; budget adds only priced lines', () => {
  let d = S.newDesign();
  d = S.setCeiling(d, 1, 'bed1', { type: 'flat', h: 2700 });
  d = S.setLights(d, 1, 'bed1', [{ kind: 'down', count: 6, cct: 'warm' }, { kind: 'fan', count: 1 }]);
  d = S.setLights(d, 2, 'bed1', [{ kind: 'down', count: 4, cct: 'warm' }]);
  d = S.addItem(d, 1, { type: 'bedking', x: 8.6, z: 12, w: 1950, d: 2100, h: 1000, rot: 0, color: 'Walnut' }).design;
  d = S.addItem(d, 2, { type: 'bedking', x: 8.6, z: 12, w: 1950, d: 2100, h: 1000, rot: 0, color: 'Walnut' }).design;
  const L = shoppingList(d, ROOMS);
  assert.ok(Math.abs(line(L, 'ceil:flat').qty - R.bed1.floorArea) < 0.02);
  assert.equal(line(L, 'light:down:warm').qty, 10);
  assert.equal(line(L, 'light:fan:').qty, 1);
  const bed = L.find((l) => l.key.startsWith('item:bedking'));
  assert.equal(bed.qty, 2); assert.match(bed.detail, /1950 × 2100 × 1000 mm, Walnut/);
  const b = budget(L, { 'light:down:warm': 350, [bed.key]: 40000 });
  assert.equal(b.total, 10 * 350 + 2 * 40000); assert.equal(b.priced, 2); assert.equal(b.missing.length, L.length - 2);
  const csv = toCSV(L, { 'light:down:warm': 350 });
  assert.match(csv, /"Downlight \(recessed, 12 W\), Warm white 3000 K","10","pcs"/);
  assert.match(csv, /"Total of priced lines"/);
});

test('only the chosen floors are listed', () => {
  let d = S.setFinish(S.newDesign(), 2, 'living', 'floor', 'tile-ivory-plain-600x600');
  assert.equal(shoppingList(d, ROOMS, { floors: [1] }).length, 0);
  assert.equal(surfaces(d, ROOMS, [2]).length, 1);
});
