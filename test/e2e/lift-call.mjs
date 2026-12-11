// Lift call with E from many places in front of the door, on every floor, with real key presses.
// Also: E still works after touching a Walking setting (focused slider / checkbox).
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/lift-call.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseD-fix'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)); // forward = (−sin yaw, −cos yaw)

async function tryCall(f, x, z, yaw, pitch, expect, name) {
  await page.evaluate(({ f }) => { const e = window.__kukade.elevator; e.logic.park(f === 2 ? 3 : 2); e.logic.update(10); e.logic.update(10); }, { f });
  await page.evaluate((a) => Object.assign(window.__kukade.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }), { x, z, feet: lv(f), yaw, pitch });
  // wait for a real frame to update the prompt
  await page.waitForFunction((want) => !!window.__kukade.focusTarget() === want, expect, { timeout: 30000, polling: 200 }).catch(() => {});
  const prompt = await page.evaluate(() => (document.getElementById('act').classList.contains('hidden') ? '' : document.getElementById('act').textContent));
  await page.keyboard.press('KeyE');
  const st = await page.evaluate((f) => { const l = window.__kukade.elevator.logic; return { queued: l.queue.has(f) || l.target === f, state: l.state }; }, f);
  // Far away there must be no lift prompt (since Phase E another prompt, such as talking to Mom, may show).
  const ok = expect ? st.queued && /Call the lift/.test(prompt) : !st.queued && !/lift/i.test(prompt);
  await page.evaluate(() => window.__kukade.closeTalk());
  check(ok, `floor ${['G', '1', '2', '3', 'T'][f]}, ${name}: prompt "${prompt}", lift ${st.queued ? 'called' : 'not called'} (expected ${expect ? 'called' : 'nothing'})`);
  return ok;
}

const spots = [
  ['straight in front, 0.7 m away, looking level', 10.25, 6.65, Math.PI, 0],
  ['straight in front, looking at the floor', 10.25, 6.65, Math.PI, -0.9],
  ['1.2 m away, looking up at the display', 10.25, 6.2, Math.PI, 0.4],
  ['to the left (stair side) at an angle', 9.4, 6.5, null, 0],
  ['to the right at an angle', 11.2, 6.7, null, 0],
  ['just off the top stair, turned to the lift', 8.9, 7.1, null, 0],
];
for (const f of [0, 1, 2, 3, 4]) {
  for (const [name, x, z, yaw, pitch] of spots) await tryCall(f, x, z, yaw ?? yawTo(x, z, 10.25, 7.36), pitch, true, name);
}
await tryCall(1, 10.25, 6.65, 0, 0, false, 'standing in front but facing away');
await tryCall(1, 10.25, 3.0, 0, 0, false, 'far away in the flat');

// After touching a setting (keyboard focus on the checkbox / slider), E must still call.
await page.evaluate(() => window.__kukade.showTab('lift'));
await page.click('#liftSound'); await page.click('#liftSound');
await page.evaluate(() => window.__kukade.showTab('walk'));
await page.click('#navSpeed');
await tryCall(1, 10.25, 6.65, Math.PI, 0, true, 'after clicking Walking settings (focus on a slider)');

// Screenshot: the prompt on screen in front of the 1st floor lift.
await page.evaluate(() => Object.assign(window.__kukade.player, { x: 10.25, z: 6.5, feet: 4.05, targetFeet: 4.05, yaw: Math.PI, pitch: 0.05, vx: 0, vz: 0 }));
await page.waitForTimeout(2000);
await page.screenshot({ path: path.join(out, 'prompt_in_front_of_lift_1st_floor.png') });

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, 'lift-call-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
