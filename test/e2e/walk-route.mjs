// Walks the villa with real key presses (W + Shift held, keyboard events into the page), through
// the app's own walk loop (updateWalk: collision, floor height, smoothing). Only the facing
// direction is set directly, as mouse-look would.
// Route: road → entrance walkway → ground lobby → stairs up to the terrace → stairs down to the
// ground → walkway → road. Screenshots from the walker's own eye on every floor.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/walk-route.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseB-fix'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 960, height: 540 });
const log = [];
const say = (s) => { console.log(s); log.push(s); };
const pos = () => page.evaluate(() => { const p = window.__kukade.player; return { x: p.x, z: p.z, feet: p.feet }; });
const face = (yaw, pitch = 0) => page.evaluate(({ yaw, pitch }) => { const p = window.__kukade.player; p.yaw = yaw; p.pitch = pitch; }, { yaw, pitch });
const lvl = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
let failures = 0, shots = 0;

async function walkTo(tx, tz, label) {
  await page.keyboard.down('ShiftLeft');
  let last = await pos(), lastT = Date.now();
  const t0 = Date.now();
  for (;;) {
    const p = await pos();
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.18) break;
    await face(Math.atan2(-dx, -dz));
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(120);
    if (Math.hypot(p.x - last.x, p.z - last.z) > 0.03) { last = p; lastT = Date.now(); }
    if (Date.now() - lastT > 8000 || Date.now() - t0 > 240000) {
      await page.keyboard.up('KeyW');
      const why = await page.evaluate(({ tx, tz }) => {
        const k = window.__kukade, p = k.player, d = Math.hypot(tx - p.x, tz - p.z), nx = p.x + (tx - p.x) / d * 0.05, nz = p.z + (tz - p.z) / d * 0.05;
        const h = k.groundHeight(nx, nz, p.feet), f = Math.max(h ?? p.feet, p.feet);
        const hits = k.colliders().filter((c) => !c.off && !(c.y1 < f + 0.35 || c.y0 > f + 1.75) && (Math.max(c.x0, Math.min(nx, c.x1)) - nx) ** 2 + (Math.max(c.z0, Math.min(nz, c.z1)) - nz) ** 2 < 0.0484);
        return { at: [p.x, p.z, p.feet].map((v) => +v.toFixed(2)), nextFloor: h, hits };
      }, { tx, tz });
      say(`STUCK walking to ${label} (${tx}, ${tz}): ${JSON.stringify(why)}`);
      failures++;
      return false;
    }
  }
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  const p = await pos();
  say(`reached ${label}: x ${p.x.toFixed(2)} z ${p.z.toFixed(2)} feet ${p.feet.toFixed(2)} (${await page.evaluate(() => { const p = window.__kukade.player; return window.__kukade.roomAt(p.x, p.z, p.feet); })})`);
  return true;
}
async function route(pts) { for (const [x, z, l] of pts) if (!(await walkTo(x, z, l))) return false; return true; }
async function snap(name, yaw, pitch = 0) {
  await face(yaw, pitch); await page.waitForTimeout(900);
  const url = await page.evaluate(() => window.__kukade.snap());
  fs.writeFileSync(path.join(out, `${String(++shots).padStart(2, '0')}_${name}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
const expectFeet = async (h, label) => { const p = await pos(); const ok = Math.abs(p.feet - h) < 0.02; if (!ok) failures++; say(`${ok ? 'OK' : 'FAIL'} ${label}: feet ${p.feet.toFixed(3)}, expected ${h}`); };

const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2; // facing +z, −z, −x, +x
const UP = [[11.85, 6.9, 'stair foot'], [11.85, 9.85, 'first landing'], [8.65, 9.85, 'second landing'], [8.65, 7.0, 'arrival']];
const DOWN = [[8.65, 7.0, 'top of the way down'], [8.65, 9.85, 'landing'], [11.85, 9.85, 'landing'], [11.85, 6.9, 'stair foot below']];

try {
  // 1. Road → entrance walkway → ground lobby
  say(`version shown on the welcome card: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await snap('road_start', N);
  await route([[-2.0, -1.2, 'north-east corner of the plot'], [-2.0, 7.0, 'north road, at the walkway'], [0.5, 7.0, 'walkway, first tread']]);
  await snap('walkway_from_road', W);
  await route([[3.0, 7.0, 'walkway, middle'], [6.9, 7.0, 'walkway, top']]);
  await snap('walkway_top_door', W);
  await route([[8.4, 7.3, 'lobby door'], [10.25, 6.9, 'ground lobby']]);
  await expectFeet(lvl(0), 'ground lobby level');
  await snap('ground_lobby_lift', N, 0.05);
  // 2. Stairs up, floor by floor, with the view from the flat's main door on each floor
  for (let f = 0; f < 4; f++) {
    await walkTo(11.85, 6.9, `floor ${f} stair foot`);
    await snap(`floor${f}_stair_up`, N, 0.15);
    await route(UP);
    await expectFeet(lvl(f + 1), `arrived on floor ${f + 1}`);
    if (f + 1 <= 3) {
      await walkTo(8.4, 6.6, `floor ${f + 1} beside the main door`);
      await snap(`floor${f + 1}_main_door_view_to_stairs`, N, -0.05);
      await snap(`floor${f + 1}_main_door_view_down`, N, -0.45);
      await walkTo(10.25, 6.9, `floor ${f + 1} lobby`);
      await snap(`floor${f + 1}_lobby_lift_and_stairs`, N - 0.5, 0);
    } else {
      await walkTo(10.25, 6.6, 'terrace lobby');
      await snap('terrace_lift', N, -0.05);
      await snap('terrace_left_wall', N - 0.6, -0.1);
    }
  }
  // 3. Back down to the ground
  for (let f = 4; f > 0; f--) {
    await route(DOWN);
    await expectFeet(lvl(f - 1), `walked down to floor ${f - 1}`);
  }
  // 4. Ground lobby → walkway → road
  await route([[10.25, 6.9, 'ground lobby'], [8.4, 7.3, 'lobby door'], [6.9, 7.0, 'walkway top'], [3.0, 7.0, 'walkway middle'], [0.5, 7.0, 'walkway bottom']]);
  await snap('walkway_going_out', E);
  await route([[-2.0, 7.0, 'north road'], [-2.0, -1.2, 'corner'], [6.4, -2.2, 'back at the start']]);
  // The start point is on the east road edge (−0.30); the app spawns you at 0 there and you settle onto the road.
  await expectFeet(await page.evaluate(() => window.__kukade.groundHeight(6.4, -2.2, 0)), 'back at the start, on the ground');
} finally {
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  say(`console errors: ${JSON.stringify(errors)}`);
  say(failures ? `WALK ROUTE: FAIL (${failures})` : 'WALK ROUTE: PASS');
  fs.writeFileSync(path.join(out, 'walk-log.txt'), log.join('\n') + '\n');
  await close();
}
process.exit(failures ? 1 : 0);
