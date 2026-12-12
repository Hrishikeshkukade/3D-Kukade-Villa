// Phase C browser checks: walls and edges stop the walker (no walking through, no falling),
// walking settings change speed and turning and are remembered, the "where am I" label,
// camera reset. W is held with real key presses; the app's updateWalk runs at 60 fps steps.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseC.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseC'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);

// Push W towards a wall for 4 s of game time; return where the walker ended up.
async function push(x, z, feet, yaw, secs = 4) {
  await page.evaluate(({ x, z, feet, yaw }) => Object.assign(window.__kukade.player, { x, z, feet, targetFeet: feet, yaw, pitch: 0, vx: 0, vz: 0 }), { x, z, feet, yaw });
  await page.keyboard.down('KeyW');
  const r = await page.evaluate((secs) => { const k = window.__kukade, p = k.player; let minFeet = p.feet; for (let i = 0; i < secs * 60; i++) { k.updateWalk(1 / 60); minFeet = Math.min(minFeet, p.feet); } return { x: p.x, z: p.z, feet: p.feet, minFeet }; }, secs);
  await page.keyboard.up('KeyW');
  return r;
}
const YAW = { '+x': -Math.PI / 2, '-x': Math.PI / 2, '+z': Math.PI, '-z': 0 };

// 1. Walls, doors, railings, parapets: the walker must stop on this side of the line.
// `stop` is where the body (radius 0.22) must come to rest: right against the surface.
const walls = [
  { name: '1st floor living room → W4 box window glass (north)', at: [1.6, 3.8], f: 1, dir: '-x', axis: 'x', stop: 0.225 + 0.05 + 0.22 },
  { name: '1st floor bedroom 2 → wardrobe (against the passage wall)', at: [5.45, 7.0], f: 1, dir: '+x', axis: 'x', stop: 5.878 - 0.22 },
  { name: '2nd floor master bedroom → west wall', at: [10.3, 14.0], f: 2, dir: '+z', axis: 'z', stop: 14.95 - 0.22 },
  { name: '3rd floor kitchen → front counter', at: [9.5, 3.0], f: 3, dir: '-z', axis: 'z', stop: 2.07 + 0.22 },
  { name: '1st floor front balcony → glass railing (3 floors up)', at: [6.0, 1.3], f: 1, dir: '-z', axis: 'z', stop: 0.27 + 0.05 + 0.22 },
  { name: '2nd floor bedroom-2 balcony → glass railing', at: [1.6, 8.2], f: 2, dir: '-x', axis: 'x', stop: 0.82 + 0.05 + 0.22 },
  { name: 'lobby → closed lift door', at: [10.25, 6.6], f: 2, dir: '+z', axis: 'z', stop: 7.355 - 0.22 },
  { name: 'stairs (flight 1) → lift shaft wall', at: [11.85, 8.2], f: 1, dir: '-x', stair: true, axis: 'x', stop: 11.23 + 0.22 },
  { name: 'terrace → west parapet', at: [6.0, 14.0], f: 4, dir: '+z', axis: 'z', stop: 14.95 - 0.22 },
  { name: 'terrace → north bar railing (13.95 m drop)', at: [3.0, 4.0], f: 4, dir: '-x', axis: 'x', stop: 0.82 + 0.05 + 0.22 },
  { name: 'terrace lobby → new wall beside the lift', at: [11.85, 6.9], f: 4, dir: '+z', axis: 'z', stop: 7.45 - 0.22 },
  { name: 'ground walkway → parking upstand', at: [4.0, 7.0], f: 0, dir: '+z', feet: 0.30, axis: 'z', stop: 7.90 - 0.22 },
  { name: 'ground lobby → shop wall', at: [10.0, 6.9], f: 0, dir: '-z', axis: 'z', stop: 6.10 + 0.22 },
];
// These are wall and furniture checks: since Phase E a family member can stand in the kitchen, so hide the family here.
await page.evaluate(() => { const k = window.__kukade; k.family.setEnabled(false); k.family.colliders.forEach((c) => (c.off = true)); });
for (const w of walls) {
  const feet = w.feet ?? (w.stair ? lv(w.f) + 4 * 0.157 : lv(w.f));
  const r = await push(w.at[0], w.at[1], feet, YAW[w.dir]);
  const noFall = r.minFeet >= feet - 0.2;
  const v = r[w.axis], atWall = Math.abs(v - w.stop) < 0.03;
  let why = '';
  if (!atWall) why = ' ' + JSON.stringify(await page.evaluate(({ r }) => window.__kukade.colliders().filter((c) => !(c.y1 < r.feet + 0.35 || c.y0 > r.feet + 1.75) && (Math.max(c.x0, Math.min(r.x, c.x1)) - r.x) ** 2 + (Math.max(c.z0, Math.min(r.z, c.z1)) - r.z) ** 2 < 0.06), { r }));
  check(atWall && noFall, `${w.name}: walked from ${w[ 'at' ].map((a) => a.toFixed(2))} and stopped at (${r.x.toFixed(2)}, ${r.z.toFixed(2)}), ${w.axis} should be ${w.stop.toFixed(2)}; feet ${r.feet.toFixed(2)}${why}`);
}

// 1b. Started inside furniture (as after a floor jump): the walker can step back out.
{
  const r0 = await page.evaluate(() => { const k = window.__kukade; return k.blocked(7.3, 14.35, 7.35); });
  await page.evaluate(() => Object.assign(window.__kukade.player, { x: 7.3, z: 14.35, feet: 7.35, targetFeet: 7.35, vx: 0, vz: 0 }));
  const r = await push(7.3, 14.35, lv(2), YAW['-z'], 2);
  check(r0 && r.z < 14.0, `started inside the bedside furniture (blocked: ${r0}), walked back out to (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`);
}

// 2. Corner: walking at an angle into the column beside the ground lobby door slides round it.
{
  // Aimed from the lobby across the column's corner (column x 7.77–8.00, z 5.95–6.70; door z 6.70–7.90).
  const r = await push(8.7, 6.6, lv(0), Math.atan2(-(7.3 - 8.7), -(7.0 - 6.6)), 3);
  check(r.x < 7.7, `ground lobby door, walking at an angle into the column corner: slid round it into the doorway and out to (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`);
}

// 3. Walking speed setting: distance covered in 2 s at 1.0× and 2.0×; persistence.
await page.evaluate(() => window.__kukade.family.setEnabled(true));
const dist = async (spd) => {
  await page.evaluate((v) => { const el = document.getElementById('navSpeed'); el.value = v; el.dispatchEvent(new Event('input')); }, spd);
  const r = await push(-5, 30, 0, YAW['+z'], 2);
  return r.z - 30;
};
const d1 = await dist(1), d2 = await dist(2), d05 = await dist(0.5);
check(Math.abs(d2 / d1 - 2) < 0.08 && Math.abs(d05 / d1 - 0.5) < 0.05, `walking speed: 0.5× → ${d05.toFixed(2)} m, 1.0× → ${d1.toFixed(2)} m, 2.0× → ${d2.toFixed(2)} m in 2 s`);
const stored = await page.evaluate(() => localStorage.getItem('kukade.nav.v1'));
check(/"speed":0.5/.test(stored), `speed remembered in the browser: ${stored}`);

// 4. Mouse sensitivity: same mouse movement turns twice as far at 2×.
const turn = async (sens) => page.evaluate((v) => {
  const el = document.getElementById('navSens'); el.value = v; el.dispatchEvent(new Event('input'));
  const k = window.__kukade, y0 = k.player.yaw; k.look(100, 0); return y0 - k.player.yaw;
}, sens);
const t1 = await turn(1), t2 = await turn(2);
check(Math.abs(t2 / t1 - 2) < 1e-6, `mouse sensitivity: 100 px turns ${(t1 * 57.3).toFixed(1)}° at 1×, ${(t2 * 57.3).toFixed(1)}° at 2×`);
await page.evaluate(() => { for (const [id, v] of [['navSpeed', 1], ['navSens', 1]]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); } });

// 5. "Where am I" label on each floor and on the stairs
for (const [x, z, feet, want] of [[3.5, 4.0, lv(1), '1st floor · Living Room + Dining'], [9.5, 3.0, lv(2), '2nd floor · Kitchen'], [8.5, 13.0, lv(3), '3rd floor · Master Bedroom'], [5, 8, lv(4), 'Terrace'], [11.85, 8.2, lv(1) + 4 * 0.157, '1st floor · Staircase'], [4, 7.0, 0.30, 'Stilt (ground) · Entrance Walkway']]) {
  await page.evaluate(({ x, z, feet }) => { Object.assign(window.__kukade.player, { x, z, feet, targetFeet: feet, vx: 0, vz: 0 }); window.__kukade.updateWalk(1 / 60); }, { x, z, feet });
  const txt = await page.evaluate(() => document.getElementById('where').textContent);
  check(txt === want, `where-am-I label: "${txt}"`);
}

// 6. Screenshot of the interface: settings open, label visible (1st floor living room)
await page.evaluate(() => { window.__kukade.showTab('walk'); Object.assign(window.__kukade.player, { x: 6.8, z: 5.2, feet: 4.05, targetFeet: 4.05, yaw: 0.9, pitch: -0.05 }); window.__kukade.updateWalk(1 / 60); });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, 'C1_settings_and_where_label.jpg'), quality: 85 });

// 7. Camera reset button returns the walker to the start
await page.evaluate(() => Object.assign(window.__kukade.player, { x: 9.5, z: 3.0, feet: 7.35, targetFeet: 7.35 }));
await page.click('#btnReset');
const p = await page.evaluate(() => ({ ...window.__kukade.player }));
check(Math.abs(p.x - 6.4) < 0.01 && Math.abs(p.z + 2.2) < 0.01 && Math.abs(p.feet) < 0.01, `camera reset: back at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}), feet ${p.feet.toFixed(2)}`);
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, 'C2_after_camera_reset.jpg'), quality: 85 });

say(`console errors: ${JSON.stringify(errors)}`);
check(errors.every((e) => /Failed to load resource/.test(e)), 'no app errors in the console (the blocked font request is expected offline)');
say(failures ? `PHASE C: FAIL (${failures})` : 'PHASE C: PASS');
fs.writeFileSync(path.join(out, 'phaseC-log.txt'), log.join('\n') + '\n');
await close();
process.exit(failures ? 1 : 0);
