// Design mode: room surfaces, the design file, and the finish catalogue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { allRoomSurfaces, roomSurfaces, DESIGN_ROOMS, DRAWING_NOTES, sqft, fmtFtIn } from '../design-rooms.js';
import * as S from '../design-state.js';
import { ALL_FINISHES, PAINTS, finishById, fitWarning, describeFinish } from '../design-catalog.js';
import { ROOMS, CEIL } from '../layout.js';

const R = Object.fromEntries(allRoomSurfaces().map((r) => [r.id, r]));
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('every room keeps the size of its rectangle in layout.js', () => {
  for (const r of DESIGN_ROOMS) {
    const s = R[r.id];
    assert.ok(near(s.width, r.x[1] - r.x[0], 1e-3) && near(s.depth, r.z[1] - r.z[0], 1e-3), r.id);
    assert.ok(s.floorArea > 0.5 && s.ceilingHeight === CEIL, r.id);
  }
});

test('architect labels that match the drawn walls are kept exactly', () => {
  // these were read off the 1st floor plan and the walls were checked against the drawing
  const want = { living: [6.95, 4.05], bed2: [4.4, 3.0], bed3: [3.8, 4.35], bed1: [4.05, 4.35], kitchen: [3.15, 3.14], toil1: [1.65, 2.4], toil3: [1.65, 2.4], walk1: [1.65, 1.8], walk3: [1.65, 1.8], powder: [1.25, 1.2], store: [1.2, 2.25], balcony: [4.6, 1.45], bal2: [1.05, 3.0] };
  for (const [id, [w, d]] of Object.entries(want)) assert.ok(near(R[id].width, w, 0.011) && near(R[id].depth, d, 0.011), `${id} ${R[id].width} × ${R[id].depth}`);
});

test('rooms whose drawing label disagrees with the drawn walls are flagged, not hidden', () => {
  for (const id of ['devghar', 'toil2', 'entry']) { assert.equal(R[id].status, 'check'); assert.ok(R[id].note.length > 20); }
  assert.deepEqual(Object.keys(DRAWING_NOTES).sort(), ['devghar', 'entry', 'toil2']);
  assert.equal(R.bed2.status, 'drawing');
});

test('rooms do not overlap each other', () => {
  const list = DESIGN_ROOMS;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const ox = Math.min(a.x[1], b.x[1]) - Math.max(a.x[0], b.x[0]), oz = Math.min(a.z[1], b.z[1]) - Math.max(a.z[0], b.z[0]);
    assert.ok(!(ox > 0.01 && oz > 0.01), `${a.id} overlaps ${b.id}`);
  }
});

test('wall area leaves out doors and windows', () => {
  // Bedroom 2 north wall: 3.0 m long, 2.4 m sliding door (sill 0, head 2.4): 0.6 m of full wall + 0.75 m above the door
  const w = R.bed2.walls.find((x) => x.id === '-x');
  assert.ok(near(w.length, 3.0, 1e-3));
  assert.equal(w.openings.length, 1); assert.equal(w.openings[0].tag, 'SD');
  assert.ok(near(w.area, 0.6 * CEIL + 2.4 * (CEIL - 2.4), 1e-3), String(w.area));
  // Bedroom 2 east wall has no openings: full height
  const e = R.bed2.walls.find((x) => x.id === '-z');
  assert.ok(near(e.area, 4.4 * CEIL, 1e-3));
  // a window keeps the wall under its sill: bedroom 3 west wall, two W3 windows 0.6 m, sill 0.6, head 2.4
  const ww = R.bed3.walls.find((x) => x.id === '+z');
  assert.ok(near(ww.area, (3.8 - 1.2) * CEIL + 1.2 * 0.6 + 1.2 * (CEIL - 2.4), 1e-3), String(ww.area));
});

test('open-plan sides are not walls (living opens to the entrance lobby)', () => {
  assert.ok(R.bal2.openSides.includes('-x'), 'balcony railing side');
  assert.ok(R.utility.openSides.includes('+x'));
  for (const r of Object.values(R)) for (const w of r.walls) assert.ok(w.area > 0, `${r.id} ${w.id}`);
});

test('unit helpers', () => {
  assert.equal(sqft(1), 11);
  assert.equal(fmtFtIn(3.0), '9′ 10″');
});

test('design file: set, undo by keeping the old object, copy floor', () => {
  const d0 = S.newDesign();
  const d1 = S.setFinish(d0, 1, 'bed2', ['floor'], 'wood-oak-light');
  assert.equal(S.getFinish(d0, 1, 'bed2', 'floor'), null, 'old design unchanged');
  assert.equal(S.getFinish(d1, 1, 'bed2', 'floor'), 'wood-oak-light');
  const d2 = S.setFinish(d1, 1, 'bed2', ['-x', '+x'], 'ap-l104');
  assert.equal(S.getFinish(d2, 1, 'bed2', '+x'), 'ap-l104');
  const d3 = S.copyFloor(d2, 1, 3);
  assert.equal(S.getFinish(d3, 3, 'bed2', '-x'), 'ap-l104');
  const d4 = S.setFinish(d3, 3, 'bed2', '-x', null);
  assert.equal(S.getFinish(d4, 3, 'bed2', '-x'), null);
  assert.equal(S.getFinish(d4, 1, 'bed2', '-x'), 'ap-l104', 'copy is independent');
  assert.deepEqual(S.counts(d4), { 1: 3, 2: 0, 3: 2 });
});

test('design file: export, import and damaged files', () => {
  let d = S.setFinish(S.newDesign(), 2, 'kitchen', 'floor', 'tile-ivory-plain-600x600');
  const { design: d2, id } = S.addCustom(d, { base: 'tile', name: 'Statuario Grande', brand: 'Kajaria', code: 'X1', color: '#eeeeee', size: [800, 1600] });
  d = S.setFinish(d2, 2, 'kitchen', '-z', id);
  d = S.setSite(d, 'kitchen', { width: 3.14, depth: 3.15 });
  const back = S.parse(S.serialize(d));
  assert.ok(back.design, back.errors?.join(' '));
  assert.equal(S.getFinish(back.design, 2, 'kitchen', '-z'), id);
  assert.equal(back.design.site.kitchen.width, 3.14);
  assert.ok(S.parse('not json').errors.length);
  assert.ok(S.parse('{"format":"other"}').errors.length);
  const bad = JSON.parse(S.serialize(d)); bad.looks.look1.floors[2]['kitchen:sideways'] = 'x';
  assert.ok(S.parse(JSON.stringify(bad)).errors.some((e) => /damaged/.test(e)));
  const newer = JSON.parse(S.serialize(d)); newer.version = 99;
  assert.ok(S.parse(JSON.stringify(newer)).errors.some((e) => /newer/.test(e)));
});

test('design file: browser storage, including a broken saved copy', () => {
  const mem = new Map(); const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(S.counts(S.load(store))[1], 0, 'empty storage gives a new design');
  const d = S.setFinish(S.newDesign(), 1, 'living', 'floor', 'tile-statuario-800x1600');
  assert.ok(S.save(d, store));
  assert.equal(S.getFinish(S.load(store), 1, 'living', 'floor'), 'tile-statuario-800x1600');
  mem.set(S.STORAGE_KEY, '{broken');
  assert.equal(S.counts(S.load(store))[1], 0);
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
  assert.equal(S.save(d, full), false);
});

test('catalogue: unique ids, valid colours, real paint codes', () => {
  const ids = ALL_FINISHES.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const f of ALL_FINISHES) for (const c of [f.color, ...(f.colors || [])].filter(Boolean)) assert.match(c, /^#[0-9a-f]{6}$/i, f.id);
  assert.ok(PAINTS.length >= 80);
  assert.equal(finishById('ap-l104').name, 'Cotton Wool');
  assert.equal(describeFinish(finishById('ap-l104')), 'Asian Paints Cotton Wool (L104)');
  for (const f of ALL_FINISHES.filter((x) => x.kind === 'tile')) assert.ok(f.size[0] >= 50 && f.size[1] >= 50, f.id);
});

test('catalogue: warnings for poor choices', () => {
  assert.match(fitWarning(finishById('wood-oak-light'), 'toil1', 'floor'), /bathroom/);
  assert.match(fitWarning(finishById('tile-statuario-800x1600'), 'toil2', 'floor'), /slippery/);
  assert.equal(fitWarning(finishById('tile-anti-skid-grey-300x300'), 'toil2', 'floor'), null);
  assert.match(fitWarning(finishById('wp-leaf-green'), 'bal2', '-x'), /Balconies/);
  assert.match(fitWarning(finishById('tile-subway-white-75x300'), 'kitchen', 'floor'), /not meant for floors/);
  assert.equal(fitWarning(finishById('ap-l104'), 'bed1', 'ceiling'), null);
});
