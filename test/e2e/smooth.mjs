// Smoothness: graphics presets, the Graphics setting, the automatic quality controller and the
// day cycle no longer re-drawing the sky and shadows every second.
// Software graphics here, so frame times are relative: compare presets with each other.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/smooth.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const dir = path.join(root, 'docs/screenshots/smooth'); fs.mkdirSync(dir, { recursive: true });

const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const q = () => page.evaluate(() => { const k = window.__kukade; return { choice: k.gfx.choice, level: k.gfx.level, scale: k.gfx.scale, pr: k.renderer.getPixelRatio(), ao: k.gtao.enabled, bloom: k.bloom.enabled, shadow: k.scene.children.find((o) => o.isDirectionalLight).shadow.mapSize.x, aa: k.renderer.getContextAttributes().antialias, note: document.getElementById('gfxNow').textContent }; });
say(`GPU reported: ${await page.evaluate(() => window.__kukade.gpuName)}`);
let s = await q();
check(s.choice === 'auto' && s.level === 'balanced' && !s.ao && s.bloom && s.pr <= 1.25 && s.shadow === 2048, `built-in/software graphics start at Auto → Balanced: ${JSON.stringify(s)}`);
check(s.aa === false, 'screen itself is not multisampled (SMAA pass smooths edges)');

// Time one frame at each preset, standing on the road looking at the villa and in the living room.
const spots = { road: [3.0, -3.5, 0, Math.PI * 0.85, 0.1], living: [6.8, 5.2, 4.05, 0.9, -0.05] };
const times = {};
for (const lvl of ['sharp', 'balanced', 'smooth']) {
  await page.evaluate((l) => window.__kukade.setGraphics(l), lvl);
  for (const [name, [x, z, feet, yaw, pitch]] of Object.entries(spots)) {
    const ms = await page.evaluate(({ x, z, feet, yaw, pitch }) => {
      const k = window.__kukade; k.standUp?.();
      Object.assign(k.player, { x, z, feet, targetFeet: feet, yaw, pitch, vx: 0, vz: 0 });
      if (feet === 0) k.player.feet = k.player.targetFeet = k.groundHeight(x, z, 0.5) ?? 0;
      k.updateWalk(1 / 60); k.snap();
      const t0 = performance.now(); for (let i = 0; i < 3; i++) k.snap(); return Math.round((performance.now() - t0) / 3);
    }, { x, z, feet, yaw, pitch });
    times[`${lvl}/${name}`] = ms;
    if (name === 'living') { const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(dir, `living_${lvl}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
  }
}
for (const name of Object.keys(spots)) say(`${name}: one frame in software: Sharp ${times[`sharp/${name}`]} ms, Balanced ${times[`balanced/${name}`]} ms, Smooth ${times[`smooth/${name}`]} ms`);
for (const name of Object.keys(spots)) check(times[`balanced/${name}`] < times[`sharp/${name}`] && times[`smooth/${name}`] <= times[`balanced/${name}`] * 1.2, `${name}: Balanced is quicker than Sharp; Smooth no slower than Balanced (software timing varies ±15%)`);

// The Graphics buttons in Sound & view.
await page.evaluate(() => { window.__kukade.showSettings(true); window.__kukade.showTab('sound'); });
await page.click('#gfxSeg button[data-gfx="smooth"]');
s = await q();
check(s.choice === 'smooth' && !s.bloom && s.pr === 1 && /Fixed at Smooth/.test(s.note), `Smooth button: ${JSON.stringify(s)}`);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kukade.nav.v1') || '{}').graphics);
check(saved === 'smooth', `choice remembered in this browser (${saved})`);
await page.click('#gfxSeg button[data-gfx="auto"]');
s = await q();
check(s.choice === 'auto' && s.level === 'balanced' && /Now: Balanced/.test(s.note), `Auto button goes back to the device's preset: ${s.note}`);

// Automatic: feed 25 fps frames, as a struggling laptop would see.
const steps = await page.evaluate(() => { const k = window.__kukade, seen = []; for (let i = 0; i < 600; i++) { k.trackQuality(40); const t = `${k.gfx.level}@${k.gfx.scale}`; if (seen[seen.length - 1] !== t) seen.push(t); } return seen; });
s = await q();
check(steps.join(' → ').startsWith('balanced@1 → balanced@0.85 → balanced@0.7 → smooth@1') && s.pr < 1, `slow frames step down: ${steps.join(' → ')} (pixel ratio now ${s.pr})`);
check(/% resolution/.test(s.note), `settings show what Auto picked: "${s.note}"`);
const up = await page.evaluate(() => { const k = window.__kukade; for (let i = 0; i < 60 * 90; i++) k.trackQuality(16.7); return `${k.gfx.level}@${k.gfx.scale}`; });
check(up === 'balanced@1', `fast frames climb back, no higher than the start preset (${up})`);
const hitch = await page.evaluate(() => { const k = window.__kukade; const a = `${k.gfx.level}@${k.gfx.scale}`; k.trackQuality(3000); k.trackQuality(900); return a === `${k.gfx.level}@${k.gfx.scale}`; });
check(hitch, 'a single long pause (tab switch, loading) changes nothing');

// Plan view goes through the same chain and still draws.
await page.evaluate(() => window.__kukade.setView('plan'));
const planUrl = await page.evaluate(() => window.__kukade.snap());
fs.writeFileSync(path.join(dir, 'plan_view.jpg'), Buffer.from(planUrl.split(',')[1], 'base64'));
check(planUrl.length > 20000, `plan view renders (${Math.round(planUrl.length / 1024)} KB picture)`);
await page.evaluate(() => window.__kukade.setView('walk'));

// Day cycle: 20 s of real time at the default 30 s per game hour.
const cyc = await page.evaluate(() => {
  const k = window.__kukade; document.getElementById('dayCycle').checked = true; k.setTimeOfDay(9);
  let env = 0, shadows = 0, last = k.scene.environment;
  const sm = k.renderer.shadowMap; let nu = false;
  Object.defineProperty(sm, 'needsUpdate', { configurable: true, get: () => nu, set: (v) => { if (v) shadows++; nu = v; } });
  for (let i = 0; i < 20 * 60; i++) { k.stepDayCycle(1 / 60); if (k.scene.environment !== last) { env++; last = k.scene.environment; } }
  delete sm.needsUpdate; sm.needsUpdate = true; document.getElementById('dayCycle').checked = false;
  return { env, shadows, time: k.state.time };
});
check(cyc.env <= 3 && cyc.shadows <= 7, `day cycle, 20 s: sky lighting redrawn ${cyc.env}×, shadows ${cyc.shadows}× (was 20× each); clock 9:00 → ${cyc.time.toFixed(2)}`);

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors: ${errs.length ? errs.join(' | ') : 'none'}`);
await close();
fs.writeFileSync(path.join(dir, 'smooth-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
