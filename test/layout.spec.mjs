import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CORE, GROUND, LEVELS, ROOMS, SITE, TERRACE, levelY } from '../layout.js';

const span = (pair) => Math.round((pair[1] - pair[0]) * 1000) / 1000;
const plan = (room) => [span(room.x), span(room.z)];
const byId = Object.fromEntries(ROOMS.map((room) => [room.id, room]));

describe('layout', () => {
  test('level heights', () => {
    assert.equal(LEVELS.parking, 0.45);
    assert.equal(GROUND.parking.level, 0.45);
    assert.equal(LEVELS.plinth, 0.75);
    assert.equal(levelY(0), 0.75);
    assert.deepEqual(LEVELS.flats, [4.05, 7.35, 10.65]);
    assert.equal(levelY(1), 4.05);
    assert.equal(levelY(2), 7.35);
    // spec +10.65, which LEVELS.flats stores. levelY adds 3.3 twice and lands one ulp low.
    assert.equal(levelY(3), 10.649999999999999);
    assert.equal(LEVELS.terrace, 13.95);
    assert.equal(levelY(4), 13.95);
    assert.equal(LEVELS.headroomTop, 17.25);
    assert.equal(TERRACE.headroom.top, 17.25);
  });

  test('floors 1–3 match', () => {
    assert.deepEqual(LEVELS.flatFloors, [1, 2, 3]);
    assert.equal(LEVELS.floorToFloor, 3.3);
    const plans = LEVELS.flatFloors.map((n) => ({
      y: levelY(n),
      rooms: ROOMS.map((room) => [room.id, ...room.x, ...room.z]),
    }));
    // Third-floor spec height is +10.65. The 2→3 rise is one ulp under the 3.30 m floor-to-floor.
    assert.deepEqual(plans.map((floor) => floor.y), [4.05, 7.35, 10.649999999999999]);
    assert.equal(plans[1].y - plans[0].y, LEVELS.floorToFloor);
    assert.equal(plans[2].y - plans[1].y, 3.299999999999999);
    assert.deepEqual(plans[0].rooms, plans[1].rooms);
    assert.deepEqual(plans[1].rooms, plans[2].rooms);
  });

  test('plot bounds', () => {
    const xs = SITE.plot.map((point) => point[0]);
    const ys = SITE.plot.map((point) => point[1]);
    assert.equal(Math.min(...xs), -1.3);
    assert.equal(Math.max(...xs), 14.1);
    assert.equal(Math.max(...ys), 16.6);
    // DRAWINGS_SPEC east edge runs from (−1.3, −2.62) to (14.1, −0.22). The easternmost vertex is Y −2.62.
    assert.equal(Math.min(...ys), -2.62);
    assert.deepEqual(SITE.plot, [
      [-1.3, 16.6], [14.1, 16.6], [14.1, -0.22], [-1.3, -2.62], [-1.15, -2.2], [-1.3, -1.5],
    ]);
  });

  test('room sizes', () => {
    // Plan width × depth from each room rectangle. A comment is the DRAWINGS_SPEC size when it differs.
    const rectangles = {
      living: [6.95, 4.05],
      devghar: [2.2, 1.52], // spec 2.1 × 1.6
      balcony: [4.6, 1.45],
      kitchen: [3.15, 3.14], // spec 3.15 × 3.15
      store: [1.2, 2.25],
      utility: [1.5, 2.1], // spec 1.5 × 2.11
      entry: [3.15, 1.21], // spec 3.0 × 1.2
      passage: [1.2, 4.35],
      passage2: [1.8, 1.2],
      bed2: [4.4, 3],
      bal2: [1.05, 3],
      toil2: [2.4, 1.2], // spec 2.55 × 1.2
      powder: [1.25, 1.2],
      bed3: [3.8, 4.35],
      walk3: [1.65, 1.8],
      toil3: [1.65, 2.4],
      bed1: [4.05, 4.35],
      bay1: [2.39, 0.6], // spec 2.4 × 0.6
      walk1: [1.65, 1.8],
      toil1: [1.65, 2.4],
    };
    assert.deepEqual(Object.keys(rectangles).sort(), ROOMS.map((room) => room.id).sort());
    for (const [id, size] of Object.entries(rectangles)) {
      assert.deepEqual(plan(byId[id]), size, id);
    }

    const callouts = {
      entry: '3.000 × 1.200 m',
      living: '6.950 × 4.050 m',
      devghar: '2.100 × 1.600 m',
      balcony: '4.600 × 1.450 m',
      kitchen: '3.150 × 3.150 m',
      store: '1.200 × 2.250 m',
      utility: '1.500 × 2.110 m',
      passage: '1.200 m wide',
      passage2: '1.200 m wide',
      bed2: '4.400 × 3.000 m',
      bal2: '1.050 × 3.000 m',
      toil2: '2.550 × 1.200 m',
      powder: '1.250 × 1.200 m',
      bed3: '3.800 × 4.350 m',
      walk3: '1.650 × 1.800 m',
      toil3: '1.650 × 2.400 m',
      bed1: '4.050 × 4.350 m',
      bay1: '2.400 × 0.600 m',
      walk1: '1.650 × 1.800 m',
      toil1: '1.650 × 2.400 m',
    };
    for (const [id, dims] of Object.entries(callouts)) {
      assert.equal(byId[id].dims, dims, id);
    }

    for (const shop of GROUND.shops) {
      assert.deepEqual(plan(shop), [3.45, 4.2], shop.name);
    }
    assert.deepEqual(GROUND.shops.map((shop) => shop.name), ['Shop 1', 'Shop 2', 'Shop 3']);

    // spec 1.65 × 1.65 clear inside the shaft
    assert.deepEqual(plan(CORE.lift), [1.95, 1.95]);
    // spec 4.5 × 1.2
    assert.deepEqual(plan(CORE.lobby), [4.5, 1.35]);
    assert.deepEqual(CORE.lobby, GROUND.lobby);
  });
});
