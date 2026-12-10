// Phase D browser checks: the working lift in the real app. Real key presses (E, W, G/1/2/3/T),
// real clicks on the on-screen lift panel; the app's own updateWalk + elevator.update are stepped
// at 60 fps inside the page so a 13 m trip does not take minutes of SwiftShader frames.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseD.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseD'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
const YAW = { '+x': -Math.PI / 2, '-x': Math.PI / 2, '+z': Math.PI, '-z': 0 };
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);

const place = (x, z, feet, yaw, pitch = 0) => page.evaluate((a) => Object.assign(window.__kukade.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }), { x, z, feet, yaw, pitch });
const status = () => page.evaluate(() => window.__kukade.elevator.status());
// Step the game: walker + lift, `secs` of game time, optionally until a condition. Records the
// gap between the walker's feet and the car floor while inside, and doors while moving.
async function run(secs, until = null) {
  return page.evaluate(({ secs, until }) => {
    const k = window.__kukade, p = k.player, e = k.elevator, lg = e.logic;
    const stop = until ? new Function('s', 'p', `return ${until}`) : null;
    let gap = 0, doorMoving = 0, passed = [], states = [], t = 0, last = lg.state;
    const off = lg.on((type, d) => { if (type === 'pass') passed.push(d); if (type === 'state') states.push(d.to); });
    for (; t < secs; t += 1 / 60) {
      e.update(1 / 60, p); k.updateWalk(1 / 60);
      if (e.inCar(p.x, p.z, p.feet)) gap = Math.max(gap, Math.abs(p.feet - lg.y));
      if (lg.state === 'MOVING') doorMoving = Math.max(doorMoving, lg.door);
      if (stop && stop(e.status(), p)) break;
    }
    off();
    return { t, gap, doorMoving, passed, states, s: e.status(), p: { x: p.x, z: p.z, feet: p.feet } };
  }, { secs, until });
}
async function snap(name) {
  await page.waitForTimeout(1200); // let real frames draw (doors, panel, prompt)
  const url = await page.evaluate(() => window.__kukade.snap());
  fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
}
const hidden = (id) => page.evaluate((id) => document.getElementById(id).classList.contains('hidden'), id);

// 1. Start: car waits at the Stilt floor, doors shut. Upper lobbies: closed door blocks, shaft is not a floor.
let s = await status();
check(s.state === 'IDLE' && s.floor === 0 && s.door === 0, `start: car at G, doors closed (${s.state}, floor ${s.floor})`);
await place(10.25, 6.6, lv(2), YAW['+z']);
await page.keyboard.down('KeyW'); let r = await run(3); await page.keyboard.up('KeyW');
check(Math.abs(r.p.z - (7.355 - 0.22)) < 0.03 && Math.abs(r.p.feet - lv(2)) < 0.01, `2nd floor lobby, car away: W into the lift door stops at z ${r.p.z.toFixed(3)} (door face 7.355 − body 0.22), feet ${r.p.feet.toFixed(2)}`);
const voidH = await page.evaluate(() => window.__kukade.walkFloor(10.25, 8.2, 7.35));
check(voidH === null, `2nd floor shaft with the car away is not a floor (walkFloor = ${voidH})`);
await place(10.25, 6.4, lv(1), YAW['+z'], 0.05); await snap('d1_lobby1_closed_indicator_G.jpg');

// 2. Ground lobby: look at the call button, real E: doors open (car is here).
await place(10.82, 6.85, lv(0), YAW['+z'], Math.atan2(-0.55, 0.44));
await page.waitForFunction(() => window.__kukade.focusTarget(), null, { timeout: 30000, polling: 200 }).catch(() => {});
await page.waitForTimeout(500);
const f0 = await page.evaluate(() => window.__kukade.focusTarget()?.label);
const prompt = await page.evaluate(() => document.getElementById('act').textContent);
check(f0 === 'Call the lift' && /E · Call the lift/.test(prompt), `ground lobby, looking at the call button: prompt "${prompt}"`);
await snap('d2_ground_call_button_prompt.jpg');
await page.keyboard.press('KeyE');
r = await run(4, "s.state === 'DOORS_OPEN'");
check(r.s.state === 'DOORS_OPEN' && r.s.door === 1, `E on the call button at G: doors opened (${r.s.state}) in ${r.t.toFixed(1)} s`);
await place(10.25, 6.3, lv(0), YAW['+z'], 0.02); await snap('d3_ground_doors_open.jpg');

// 3. Walk in with W, turn round, press 3 (real key). Ride up; doors shut while moving; feet stay on the car floor.
await page.keyboard.down('KeyW'); r = await run(1.6); await page.keyboard.up('KeyW');
const inCar = await page.evaluate(() => { const k = window.__kukade, p = k.player; return k.elevator.inCar(p.x, p.z, p.feet); });
check(inCar && r.p.z > 7.8, `walked into the car: (${r.p.x.toFixed(2)}, ${r.p.z.toFixed(2)}) feet ${r.p.feet.toFixed(2)}`);
await page.evaluate(() => { window.__kukade.player.yaw = 0; });
await page.waitForTimeout(1500);
check(!(await hidden('liftPanel')), 'inside the car the lift button panel is on screen');
await snap('d4_inside_car_panel.jpg');
await page.keyboard.press('Digit3');
r = await run(40, "s.state === 'DOORS_OPEN' && s.floor === 3");
check(r.s.floor === 3 && r.s.state === 'DOORS_OPEN', `pressed 3: arrived at floor 3 with doors open after ${r.t.toFixed(1)} s`);
check(r.doorMoving === 0, `doors stayed shut the whole time the car moved (max door ${r.doorMoving})`);
check(r.gap < 0.005 && Math.abs(r.p.feet - lv(3)) < 0.005, `rode with the car: feet never more than ${(r.gap * 1000).toFixed(1)} mm off the car floor; now ${r.p.feet.toFixed(3)} (3rd floor ${lv(3)})`);
check(JSON.stringify(r.passed) === '[1,2,3]', `display counted the floors on the way: ${JSON.stringify(r.passed)}`);
check(['DOORS_CLOSING', 'MOVING', 'ARRIVED', 'DOORS_OPENING', 'DOORS_OPEN'].every((x) => r.states.includes(x)), `state sequence: ${r.states.join(' → ')}`);
await snap('d5_arrived_3_inside.jpg');

// 4. Walk out on the 3rd floor.
await page.keyboard.down('KeyW'); r = await run(1.6); await page.keyboard.up('KeyW');
await page.waitForTimeout(1200);
const where3 = await page.evaluate(() => document.getElementById('where').textContent);
check(r.p.z < 7.0 && Math.abs(r.p.feet - lv(3)) < 0.01 && /3rd floor/.test(where3), `walked out into the 3rd floor lobby: z ${r.p.z.toFixed(2)}, feet ${r.p.feet.toFixed(2)}, label "${where3}"`);
r = await run(12, "s.state === 'IDLE'");
check(r.s.state === 'IDLE' && r.s.door === 0, `doors closed by themselves after the walker left (${r.s.state})`);

// 5. Terrace: call with E, car comes up from 3, walk in, press G (real key), ride down, walk out.
await place(10.82, 6.85, lv(4), YAW['+z'], Math.atan2(-0.55, 0.44));
// The open terrace view draws slowly in software rendering: wait for a frame to update the prompt.
await page.waitForFunction(() => window.__kukade.focusTarget(), null, { timeout: 30000, polling: 200 }).catch(() => {});
const fT = await page.evaluate(() => window.__kukade.focusTarget()?.label);
await page.keyboard.press('KeyE');
const lit = await page.evaluate(() => window.__kukade.elevator.logic.queue.has(4));
r = await run(30, "s.state === 'DOORS_OPEN' && s.floor === 4");
check(fT === 'Call the lift' && lit && r.s.floor === 4 && r.s.state === 'DOORS_OPEN', `terrace: looking at "${fT}", E (registered: ${lit}); ${r.s.state} at ${r.s.floor}; car came up and opened in ${r.t.toFixed(1)} s`);
await place(10.25, 6.4, lv(4), YAW['+z'], 0.02); await snap('d6_terrace_doors_open.jpg');
await page.keyboard.down('KeyW'); r = await run(1.6); await page.keyboard.up('KeyW');
await page.evaluate(() => { window.__kukade.player.yaw = 0; });
await page.keyboard.press('KeyG');
r = await run(40, "s.state === 'DOORS_OPEN' && s.floor === 0");
check(r.s.floor === 0 && r.gap < 0.005 && r.doorMoving === 0 && JSON.stringify(r.passed) === '[3,2,1,0]', `pressed G at the terrace: rode down to G (passed ${JSON.stringify(r.passed)}), feet gap ${(r.gap * 1000).toFixed(1)} mm`);
await page.keyboard.down('KeyW'); r = await run(1.6); await page.keyboard.up('KeyW');
check(r.p.z < 7.0 && Math.abs(r.p.feet - 0.75) < 0.01, `walked out at the Stilt lobby: z ${r.p.z.toFixed(2)}, feet ${r.p.feet.toFixed(2)}`);

// 6. Safety: somebody standing in the doorway keeps the doors open; they close after they step away.
r = await run(0.1);
await place(10.25, 7.40, lv(0), YAW['+z']);
r = await run(12);
check(r.s.door === 1 && (r.s.state === 'WAITING' || r.s.state === 'DOORS_OPEN'), `standing in the doorway for 12 s: doors still open (${r.s.state})`);
await place(10.25, 6.5, lv(0), YAW['-z']);
r = await run(12, "s.state === 'IDLE'");
check(r.s.state === 'IDLE' && r.s.door === 0, `stepped away: doors closed (${r.s.state}) after ${r.t.toFixed(1)} s`);

// 7. Several calls: inside at G press T, then somebody calls from floor 2: the car stops at 2 on the way up.
await page.keyboard.press('KeyE'); // still facing away from the button: nothing should happen
r = await run(0.2);
check(r.s.state === 'IDLE', `E while not looking at a button does nothing (${r.s.state})`);
await page.evaluate(() => window.__kukade.elevator.call(0));
r = await run(5, "s.state === 'DOORS_OPEN'");
await place(10.25, 8.3, lv(0), 0);
await page.keyboard.press('KeyT');
await page.evaluate(() => window.__kukade.elevator.targets.find((t) => t.where === 2).action());
const stops = [];
r = await run(40, "s.state === 'DOORS_OPEN' && s.floor === 2"); stops.push(r.s.floor);
r = await run(40, "s.state === 'DOORS_OPEN' && s.floor === 4"); stops.push(r.s.floor);
check(JSON.stringify(stops) === '[2,4]', `rider pressed T, landing call from 2: stops ${JSON.stringify(stops)}`);

// 8. On-screen panel (touch / free mouse): click "1" with the real mouse.
await page.waitForTimeout(1200);
await page.click('#liftPanel button[data-f="1"]');
const q = await page.evaluate(() => [...window.__kukade.elevator.logic.queue]);
r = await run(40, "s.state === 'DOORS_OPEN' && s.floor === 1");
check(q.includes(1) && r.s.floor === 1, `clicked panel button 1: registered ${JSON.stringify(q)}, arrived at ${r.s.floor}`);
await page.click('#liftPanel button[data-cmd="close"]');
r = await run(0.2);
check(r.s.state === 'DOORS_CLOSING' || r.s.state === 'IDLE', `clicked close-doors: ${r.s.state}`);
await place(10.25, 6.4, lv(1), YAW['+z'], 0.05); await run(0.1); await snap('d7_lobby1_after_ride.jpg');

// 9. Settings: lift sounds switch is remembered; the tour parks the car.
await page.evaluate(() => { const el = document.getElementById('liftSound'); el.checked = false; el.dispatchEvent(new Event('change')); });
const snd = await page.evaluate(() => ({ on: window.__kukade.elevator.sound, stored: localStorage.getItem('kukade.nav.v1') }));
check(snd.on === false && /"liftSound":false/.test(snd.stored), `lift sounds off: ${snd.stored}`);
await page.evaluate(() => { const el = document.getElementById('liftSound'); el.checked = true; el.dispatchEvent(new Event('change')); });
await page.evaluate(() => window.__kukade.elevator.park(3));
s = await status();
check(s.floor === 3 && s.state === 'DOORS_OPEN', `tour park at floor 3: ${s.state}`);

// 10. Earlier phases still hold: closed lift door blocks on every floor where the car is not.
r = await run(15, "s.state === 'IDLE'");
for (const f of [0, 1, 2, 4]) {
  await place(10.25, 6.6, lv(f), YAW['+z']);
  await page.keyboard.down('KeyW'); r = await run(2.5); await page.keyboard.up('KeyW');
  check(Math.abs(r.p.z - (7.355 - 0.22)) < 0.03, `floor ${['G', '1', '2', '3', 'T'][f]}: car away, lift door stops the walker at z ${r.p.z.toFixed(3)}`);
}

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, 'phaseD-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
