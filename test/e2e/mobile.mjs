// Phone checks: the walkthrough on an emulated phone (touch screen), upright and sideways.
// Real taps and touch drags: settings open / close, joystick walking, ◀ ▶ ▲ ▼ buttons, Run,
// lift prompt tap, lift panel taps, riding the lift. Screenshots of each screen.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/mobile.mjs portrait|landscape [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const mode = process.argv[2] || 'portrait';
const [W, H] = mode === 'landscape' ? [844, 390] : [390, 844];
const out = path.resolve(process.argv[3] || path.join(root, 'docs/screenshots/mobile'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: W, height: H, mobile: true, scale: 1, startWalk: false });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} [${mode}] ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, `${mode}_${name}.png`) }); };
const vis = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; }, sel);
const box = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
const inside = (b) => b.x >= -1 && b.y >= -1 && b.r <= W + 1 && b.b <= H + 1;
const overlap = (a, b) => !(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y);
// Hold a touch on (x, y), optionally dragging to (x2, y2), for `ms`, using real touch events (CDP).
const cdp = await page.context().newCDPSession(page);
async function touchHold(x, y, x2, y2, ms) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  const steps = 8;
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((x2 - x) * i) / steps, y: y + ((y2 - y) * i) / steps, id: 1 }] });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const P = () => page.evaluate(() => { const p = window.__kukade.player; return { x: p.x, z: p.z, feet: p.feet, yaw: p.yaw, pitch: p.pitch }; });
const place = (x, z, feet, yaw, pitch = 0) => page.evaluate((a) => Object.assign(window.__kukade.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }), { x, z, feet, yaw, pitch });
// Step the game while a control is held (real frames in software graphics are too slow to wait for).
const step = (secs, until = null) => page.evaluate(({ secs, until }) => { const k = window.__kukade; const stop = until && new Function('s', `return ${until}`); for (let t = 0; t < secs; t += 1 / 60) { k.elevator.update(1 / 60, k.player); k.updateWalk(1 / 60); if (stop && stop(k.elevator.status())) break; } }, { secs, until });

say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
const q = await page.evaluate(() => ({ lite: window.__kukade.LITE, ao: window.__kukade.gtao.enabled, pr: window.__kukade.renderer.getPixelRatio(), shadow: window.__kukade.scene.children.find((o) => o.isDirectionalLight)?.shadow.mapSize.x }));
check(q.lite && !q.ao && q.pr <= 1.5 && q.shadow === 2048, `lighter graphics on a phone: ${JSON.stringify(q)}`);
check(inside(await box('.wl-card')), 'welcome card fits on screen');
await shot('1_welcome');
await page.tap('#btnStart', { timeout: 120000 });
await page.waitForTimeout(2500);

// Layout: everything on screen, nothing important on top of each other, settings closed.
check(!(await vis('#panel')), 'settings start closed on a phone');
for (const sel of ['#topbar', '#joy', '#touchCtl', '#minimap', '#where', '#btnPanel']) check((await vis(sel)) && inside(await box(sel)), `${sel} is visible and inside the screen`);
check(!overlap(await box('#joy'), await box('#touchCtl')), 'joystick and turn buttons do not overlap');
check(!overlap(await box('#topbar'), await box('#minimap')), 'top bar and map do not overlap');
await shot('2_walk_settings_closed');

// Settings open / close with real taps.
await page.tap('#btnPanel', { timeout: 60000 });
const pOpen = await vis('#panel'), pb = await box('#panel');
check(pOpen && inside(pb), `☰ opens settings, fully on screen (${Math.round(pb.w)}×${Math.round(pb.h)})`);
await page.evaluate(() => { document.getElementById('walkSet').open = true; });
await shot('3_settings_open');
await page.tap('#panelClose', { timeout: 60000 });
check(!(await vis('#panel')), '✕ closes settings');
await page.tap('#btnPanel', { timeout: 60000 }); await page.tap('#btnPanel', { timeout: 60000 });
check(!(await vis('#panel')), '☰ again closes settings');

// Joystick: drag the knob up → walk forward.
await place(-5, 30, 0, Math.PI);
const j = await box('#joy');
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2, id: 1 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2 - 50, id: 1 }] });
await step(2);
let p = await P();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
check(p.z - 30 > 2.0, `joystick pushed up for 2 s: walked ${(p.z - 30).toFixed(2)} m forward`);
await step(0.5); const pStop = await P(); await step(1); const pStop2 = await P();
check(Math.abs(pStop2.z - pStop.z) < 0.01, 'let go of the joystick: walker stops');

// Run button doubles the speed.
await page.tap('#btnRun', { timeout: 60000 });
await place(-5, 30, 0, Math.PI);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2, id: 1 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2 - 50, id: 1 }] });
await step(2); const pr = await P();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
check((pr.z - 30) / (p.z - 30) > 1.8, `Run on: ${(pr.z - 30).toFixed(2)} m in 2 s (walk ${(p.z - 30).toFixed(2)} m)`);
await page.tap('#btnRun', { timeout: 60000 });

// Turn and look buttons, held with a real touch.
for (const [k, field, sign] of [['turnL', 'yaw', 1], ['turnR', 'yaw', -1], ['lookU', 'pitch', 1], ['lookD', 'pitch', -1]]) {
  await place(-5, 30, 0, Math.PI, 0);
  const b = await box(`#touchCtl [data-hold="${k}"]`);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.w / 2, y: b.y + b.h / 2, id: 2 }] });
  const held = await page.evaluate((k) => window.__kukade.hold[k], k);
  await step(0.5);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const after = await P(); const d = after[field] - (field === 'yaw' ? Math.PI : 0);
  const released = !(await page.evaluate((k) => window.__kukade.hold[k], k));
  check(held && released && d * sign > 0.3, `hold ${k}: ${field} changed ${d.toFixed(2)} rad, released on lift-off`);
}

// Drag on the screen to look around (one finger, middle of the screen).
await place(-5, 30, 0, Math.PI, 0);
await touchHold(W * 0.6, H * 0.45, W * 0.6 - 80, H * 0.45, 100);
p = await P();
check(Math.abs(p.yaw - Math.PI) > 0.1, `drag on the screen turns the view (${(p.yaw - Math.PI).toFixed(2)} rad)`);

// Lift: stand in front of the lift, tap the prompt, walk in with the joystick, tap 2 on the panel, ride, walk out.
await place(10.25, 6.6, lv(0), Math.PI, 0);
await page.evaluate(() => { const e = window.__kukade.elevator; e.logic.park(2); e.logic.update(10); e.logic.update(10); });
await page.waitForFunction(() => window.__kukade.focusTarget(), null, { timeout: 60000, polling: 300 }).catch(() => {});
const actTxt = await page.evaluate(() => document.getElementById('act').textContent);
check((await vis('#act')) && inside(await box('#act')) && /Tap · Call the lift/.test(actTxt), `lift prompt on screen: "${actTxt}"`);
await shot('4_lift_prompt');
await page.tap('#act', { timeout: 60000 });
const called = await page.evaluate(() => window.__kukade.elevator.logic.queue.has(0) || window.__kukade.elevator.logic.target === 0);
check(called, 'tapping the prompt called the lift');
await step(30, "s.state === 'DOORS_OPEN' && s.floor === 0");
let st = await page.evaluate(() => window.__kukade.elevator.status());
check(st.floor === 0 && st.door === 1, `lift arrived at G with doors open (${st.state})`);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2, id: 1 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: j.x + j.w / 2, y: j.y + j.h / 2 - 50, id: 1 }] });
await step(1.4);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await page.evaluate(() => { window.__kukade.player.yaw = 0; });
await step(0.3);
p = await P();
check(await page.evaluate(() => { const k = window.__kukade, p = k.player; return k.elevator.inCar(p.x, p.z, p.feet); }), `walked into the car with the joystick (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
await page.waitForFunction(() => !document.getElementById('liftPanel').classList.contains('hidden'), null, { timeout: 60000, polling: 300 }).catch(() => {});
const lp = await box('#liftPanel');
check((await vis('#liftPanel')) && inside(lp) && !overlap(lp, await box('#touchCtl')) && !overlap(lp, await box('#joy')), `lift buttons on screen, clear of the walking controls (${Math.round(lp.w)}×${Math.round(lp.h)} at ${Math.round(lp.x)},${Math.round(lp.y)})`);
await shot('5_inside_lift_panel');
await page.tap('#liftPanel button[data-f="2"]', { timeout: 60000 });
await step(30, "s.state === 'DOORS_OPEN' && s.floor === 2");
st = await page.evaluate(() => window.__kukade.elevator.status()); p = await P();
check(st.floor === 2 && Math.abs(p.feet - lv(2)) < 0.01, `tapped 2: rode to the 2nd floor (feet ${p.feet.toFixed(2)})`);
await shot('6_arrived_2nd_floor');

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, `${mode}-log.txt`), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
