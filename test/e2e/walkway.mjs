// Entrance walkway, tested hard: ordinary walking speed (no Shift), the app's walk step run at a
// 60 fps frame time, W held with real key presses, three lanes across the walkway, in and out,
// plus the approach from the start point. Reports the exact spot and cause of any stop.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/walkway.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/walkway'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 960, height: 540 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);

// Walk to (tx,tz) by holding W (real key event) and stepping the app's updateWalk at dt = 1/60.
async function go(tx, tz, label, fps = 60) {
  await page.keyboard.down('KeyW');
  const r = await page.evaluate(({ tx, tz, fps }) => {
    const k = window.__kukade, p = k.player; let still = 0, lx = p.x, lz = p.z;
    for (let i = 0; i < fps * 90; i++) {
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.15) return { ok: true, at: [p.x, p.z, p.feet] };
      p.yaw = Math.atan2(-dx, -dz);
      k.updateWalk(1 / fps);
      if (Math.hypot(p.x - lx, p.z - lz) < 1e-4) still++; else still = 0;
      lx = p.x; lz = p.z;
      if (still > fps) {
        const nx = p.x + dx / d * 0.03, nz = p.z + dz / d * 0.03, h = k.groundHeight(nx, nz, p.feet), f = Math.max(h ?? p.feet, p.feet);
        const hits = k.colliders().filter((c) => !(c.y1 < f + 0.35 || c.y0 > f + 1.75) && (Math.max(c.x0, Math.min(nx, c.x1)) - nx) ** 2 + (Math.max(c.z0, Math.min(nz, c.z1)) - nz) ** 2 < 0.0484);
        return { ok: false, at: [p.x, p.z, p.feet], nextFloor: h, hits };
      }
    }
    return { ok: false, at: [p.x, p.z, p.feet], timeout: true };
  }, { tx, tz, fps });
  await page.keyboard.up('KeyW');
  const at = r.at.map((v) => +v.toFixed(2));
  if (r.ok) say(`OK   ${label} → (${at})`); else { failures++; say(`STOP ${label} at (${at}) ${JSON.stringify({ nextFloor: r.nextFloor, hits: r.hits, timeout: r.timeout })}`); }
  return r.ok;
}
const place = (x, z, feet, yaw) => page.evaluate(({ x, z, feet, yaw }) => Object.assign(window.__kukade.player, { x, z, feet, targetFeet: feet, yaw, pitch: 0, vx: 0, vz: 0 }), { x, z, feet, yaw });
async function snap(name, yaw, pitch = 0) {
  await page.evaluate(({ yaw, pitch }) => { const p = window.__kukade.player; p.yaw = yaw; p.pitch = pitch; window.__kukade.updateWalk(0.016); }, { yaw, pitch });
  const url = await page.evaluate(() => window.__kukade.snap());
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}

try {
  // A. From the start point, the way a visitor would go: along the road, round the north corner, up the walkway, through the door.
  await page.evaluate(() => window.__kukade.state.started || document.getElementById('btnStart').click());
  await go(-2.0, -1.2, 'start → north-east corner');
  await go(-2.0, 7.0, 'north road, in front of the walkway');
  await snap('A1_at_walkway_foot', -Math.PI / 2);
  await go(0.6, 7.0, 'onto the walkway (your screenshot spot)');
  await snap('A2_your_screenshot_spot', -Math.PI / 2);
  await go(2.4, 7.0, 'step 1 (x 1.95)');
  await go(4.3, 7.0, 'steps 2–3');
  await snap('A3_walkway_middle', -Math.PI / 2);
  await go(7.3, 7.0, 'top of the walkway');
  await go(8.6, 7.2, 'through the door');
  await go(10.25, 6.9, 'ground lobby');
  await snap('A4_inside_lobby_looking_back', Math.PI / 2 + 0.25);
  // B. Three lanes across the walkway, both directions (z 6.45 near the shop wall, 7.0 middle, 7.55 near the parking upstand).
  for (const z of [6.45, 7.0, 7.55]) {
    await place(-1.5, z, 0, -Math.PI / 2);
    await go(7.3, z, `lane z ${z}: road → top of walkway`);
    await go(8.6, Math.min(Math.max(z, 6.95), 7.65), `lane z ${z}: through the door`);
    await go(10.25, 6.9, `lane z ${z}: lobby`);
    await go(8.6, Math.min(Math.max(z, 6.95), 7.65), `lane z ${z}: back to the door`);
    await go(7.3, z, `lane z ${z}: top of walkway`);
    await go(-1.5, z, `lane z ${z}: down the walkway to the road`);
  }
  await snap('B1_back_on_the_road', Math.PI / 2);
  // C. Same at 20 fps (a slow laptop): bigger steps per frame.
  await place(-1.5, 7.0, 0, -Math.PI / 2);
  await go(7.3, 7.0, '20 fps: up the walkway', 20);
  await go(10.25, 6.9, '20 fps: into the lobby', 20);
  await go(7.3, 7.0, '20 fps: back out', 20);
  await go(-1.5, 7.0, '20 fps: down to the road', 20);
} finally {
  say(`console errors: ${JSON.stringify(errors)}`);
  say(failures ? `WALKWAY: FAIL (${failures})` : 'WALKWAY: PASS');
  fs.writeFileSync(path.join(out, 'walkway-log.txt'), log.join('\n') + '\n');
  await close();
}
process.exit(failures ? 1 : 0);
