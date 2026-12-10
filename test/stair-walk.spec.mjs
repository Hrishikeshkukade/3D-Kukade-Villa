import assert from 'node:assert/strict';
import { test } from 'node:test';
import './helpers/house-stub.mjs';
import { levelY } from '../layout.js';

const { groundHeight } = await import('../house.js');

// Walk a polyline with the app's floor-height rule (tryMove in app.js: no step up > 0.5 m,
// no drop > 1.2 m, nowhere without a floor).
function walk(pts, feet, step) {
  let x = pts[0][0], z = pts[0][1];
  for (const [tx, tz] of pts.slice(1)) {
    for (let n = 0; n < 5000; n++) {
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
      if (d < 0.02) break;
      const s = Math.min(step, d), nx = x + (dx / d) * s, nz = z + (dz / d) * s;
      const h = groundHeight(nx, nz, feet);
      if (h == null || h - feet > 0.5 || feet - h > 1.2) return { ok: false, at: [x, z, feet], next: [nx, nz, h] };
      x = nx; z = nz; feet = h;
    }
  }
  return { ok: true, feet };
}
const lobby = [10.25, 6.9];
const up = [lobby, [11.85, 6.9], [11.85, 9.85], [8.65, 9.85], [8.65, 7.0], lobby];
const down = [...up].reverse();

for (const step of [0.04, 0.05, 0.073, 0.11]) {
  test(`stairs go up from every floor to the next (step ${step} m)`, () => {
    for (let b = 0; b <= 3; b++) {
      const r = walk(up, levelY(b), step);
      assert.ok(r.ok, `stuck going up from ${b}: ${JSON.stringify(r)}`);
      assert.equal(r.feet, levelY(b + 1));
    }
  });
  test(`stairs go down from every floor to the one below (step ${step} m)`, () => {
    for (let b = 4; b >= 1; b--) {
      const r = walk(down, levelY(b), step);
      assert.ok(r.ok, `stuck going down from ${b}: ${JSON.stringify(r)}`);
      assert.equal(r.feet, levelY(b - 1));
    }
  });
}

test('entrance walkway: road → walkway → ground lobby and back has a floor all the way', () => {
  const route = [[-2.0, 7.0], [0.5, 7.0], [3.0, 7.0], [6.9, 7.0], [8.4, 7.3], [10.25, 6.9]];
  const inR = walk(route, 0, 0.05);
  assert.ok(inR.ok, JSON.stringify(inR));
  assert.equal(inR.feet, levelY(0));
  const outR = walk([...route].reverse(), levelY(0), 0.05);
  assert.ok(outR.ok, JSON.stringify(outR));
  assert.equal(outR.feet, 0);
});
