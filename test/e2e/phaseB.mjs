// Phase B end-to-end check in the real app (headless Chromium):
//  1. headroom over every stair tread and landing, measured by ray casts against the rendered geometry
//  2. walking up the stairs Stilt → 1 → 2 → 3 → Terrace and back down, with the app's own
//     collision (blocked) and floor-height (groundHeight) functions
//  3. the terrace wall beside the lift blocks the stair well, the terrace lift door is closed
//  4. screenshots and console errors
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseB.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, shot, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseB/after'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const results = {};

// 1. headroom
results.headroom = await page.evaluate(async () => {
  const THREE = await import('three');
  const k = window.__kukade, lv = k.levelY, R = 0.157;
  const meshes = []; k.house.levels.forEach((g) => g.traverse((o) => { if (o.isMesh) meshes.push(o); }));
  const ray = new THREE.Raycaster(); ray.far = 4;
  const pts = [];
  for (let b = 0; b <= 3; b++) {
    const F = lv(b);
    for (let i = 0; i < 6; i++) pts.push([11.85, F + (i + 1) * R, 7.6 + i * 0.3, b, 'flight1']);
    pts.push([11.85, F + 7 * R, 9.85, b, 'landing1']);
    for (let i = 0; i < 6; i++) pts.push([11.0 - i * 0.3, F + (8 + i) * R, 9.85, b, 'flight2']);
    pts.push([8.65, F + 14 * R, 9.85, b, 'landing2']);
    for (let i = 0; i < 6; i++) pts.push([8.65, F + (15 + i) * R, 9.1 - i * 0.3, b, 'flight3']);
  }
  let min = { h: 99 };
  const low = [];
  for (const [x, y, z, b, part] of pts) {
    ray.set(new THREE.Vector3(x, y + 0.02, z), new THREE.Vector3(0, 1, 0));
    const hit = ray.intersectObjects(meshes, false)[0];
    const h = hit ? hit.distance + 0.02 : 99;
    if (h < min.h) min = { h, x, y, z, b, part };
    if (h < 2.1) low.push({ h: +h.toFixed(2), x, z, b, part, hit: hit.object.parent?.name });
  }
  return { checked: pts.length, min: { ...min, h: +min.h.toFixed(2) }, low };
});
console.log('headroom', JSON.stringify(results.headroom));

// 2. walk with the app's collision and floor functions
const walk = (pts, startFeet) => page.evaluate(({ pts, startFeet }) => {
  const k = window.__kukade, p = k.player;
  Object.assign(p, { x: pts[0][0], z: pts[0][1], feet: startFeet, targetFeet: startFeet, vx: 0, vz: 0 });
  const log = [];
  for (let i = 1; i < pts.length; i++) {
    const [tx, tz] = pts[i];
    for (let n = 0; n < 2000; n++) {
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.03) break;
      const s = Math.min(0.04, d);
      const ok = k.tryMove(p.x + (dx / d) * s, p.z + (dz / d) * s);
      if (!ok) {
        const nx = p.x + (dx / d) * s, nz = p.z + (dz / d) * s, h = k.groundHeight(nx, nz, p.feet), f = Math.max(h ?? p.feet, p.feet);
        const hits = k.colliders().filter((c) => !(c.y1 < f + 0.35 || c.y0 > f + 1.75) && (Math.max(c.x0, Math.min(nx, c.x1)) - nx) ** 2 + (Math.max(c.z0, Math.min(nz, c.z1)) - nz) ** 2 < 0.0484);
        return { ok: false, stuckAt: [+p.x.toFixed(2), +p.z.toFixed(2), +p.feet.toFixed(2)], towards: pts[i], nextHeight: h, hits, log };
      }
      p.feet = p.targetFeet;
    }
    log.push([+p.x.toFixed(2), +p.z.toFixed(2), +p.feet.toFixed(3)]);
  }
  return { ok: true, end: [+p.x.toFixed(2), +p.z.toFixed(2), +p.feet.toFixed(3)], log };
}, { pts, startFeet });

const lobby = [10.25, 6.9];
// keep 0.22 m (body radius) clear of the lift shaft corner at x 11.08–11.23, z ≥ 7.30
const up = [lobby, [11.85, 6.9], [11.85, 9.85], [8.65, 9.85], [8.65, 7.0], lobby];
const down = [lobby, [8.65, 7.0], [8.65, 9.85], [11.85, 9.85], [11.85, 6.9], lobby];
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
results.walk = [];
for (let b = 0; b <= 3; b++) {
  const r = await walk(up, lv(b));
  results.walk.push({ trip: `up ${b}→${b + 1}`, ...r, reached: r.ok && Math.abs(r.end[2] - lv(b + 1)) < 0.01 });
}
for (let b = 4; b >= 1; b--) {
  const r = await walk(down, lv(b));
  results.walk.push({ trip: `down ${b}→${b - 1}`, ...r, reached: r.ok && Math.abs(r.end[2] - lv(b - 1)) < 0.01 });
}
for (const w of results.walk) console.log(w.trip, w.reached ? 'OK' : 'FAIL', JSON.stringify(w.stuckAt || w.end), w.hits ? JSON.stringify({ h: w.nextHeight, hits: w.hits }) : '');

// 3. terrace: the well wall and the closed lift door both stop a walker
results.terrace = await page.evaluate(() => {
  const k = window.__kukade, F = k.levelY(4);
  return {
    wellWallBlocks: k.blocked(11.85, 7.52, F),
    liftDoorBlocks: k.blocked(10.25, 7.38, F),
    lobbyFree: !k.blocked(10.25, 6.9, F),
  };
});
console.log('terrace', JSON.stringify(results.terrace));

// 4. screenshots
const S = [
  ['b1_flat1_main_door', { x: 8.6, z: 5.3, feet: 4.05, yaw: Math.PI, pitch: 0 }],
  ['b2_lobby1_stairs', { x: 11.8, z: 6.4, feet: 4.05, yaw: 2.5, pitch: -0.05 }],
  ['b3_lobby3_lift', { x: 10.6, z: 6.3, feet: 10.65, yaw: 2.8, pitch: 0 }],
  ['b4_terrace_lift', { x: 10.25, z: 6.3, feet: 13.95, yaw: Math.PI, pitch: -0.15 }],
  ['b5_terrace_left', { x: 11.8, z: 6.4, feet: 13.95, yaw: Math.PI, pitch: -0.3 }],
  ['b6_stilt_walkway', { x: 2.5, z: 7.0, feet: 0.15, yaw: -Math.PI / 2, pitch: 0 }],
  ['b7_lobby2_way_down', { x: 8.65, z: 6.4, feet: 7.35, yaw: Math.PI, pitch: -0.35 }],
  ['b8_on_stair_landing', { x: 11.85, z: 9.9, feet: 4.05 + 7 * 0.157, yaw: Math.PI / 2, pitch: 0.1 }],
];
for (const [n, p] of S) await shot(page, `${out}/${n}.jpg`, p);
results.errors = errors;
console.log('errors', JSON.stringify(errors));
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
await close();
const pass = results.headroom.low.length === 0 && results.walk.every((w) => w.reached) && results.terrace.wellWallBlocks && results.terrace.liftDoorBlocks && results.terrace.lobbyFree;
console.log(pass ? 'PHASE B: PASS' : 'PHASE B: FAIL');
process.exit(pass ? 0 : 1);
