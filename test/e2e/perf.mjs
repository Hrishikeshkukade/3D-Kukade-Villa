// Phase M: draw calls, triangles, geometries and textures at typical spots, desktop and LITE
// (phone) graphics, and a check that switching interior style many times does not leak.
// Software graphics here, so frame times are not your laptop's; the counts are what matter.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/perf.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const SPOTS = [
  ['Road, looking at the villa', 3.0, -3.5, 0.0, Math.PI * 0.85, 0.1],
  ['1st floor living room', 6.8, 5.2, 4.05, 0.9, -0.05],
  ['2nd floor with 4 family members', 6.8, 5.2, 7.35, 0.9, -0.05],
  ['Inside the lift (mirror on)', 10.25, 7.9, 4.05, Math.PI, 0],
];
for (const mode of ['desktop', 'lite']) {
  const { page, errors, close } = await openApp({ width: 1280, height: 720, query: mode === 'lite' ? '?lite' : '?full' });
  say(`--- ${mode} (${await page.evaluate(() => (window.__kukade.LITE ? 'LITE' : 'full'))} graphics) ---`);
  for (const [name, x, z, feet, yaw, pitch] of SPOTS) {
    if (name.startsWith('Inside the lift')) await page.evaluate(() => window.__kukade.elevator.park(1));
    const r = await page.evaluate(({ x, z, feet, yaw, pitch }) => {
      const k = window.__kukade; k.standUp?.();
      Object.assign(k.player, { x, z, feet, targetFeet: feet, yaw, pitch, vx: 0, vz: 0 });
      if (feet === 0) k.player.feet = k.player.targetFeet = k.groundHeight(x, z, 0.5) ?? 0;
      k.updateWalk(1 / 60); k.familyTick?.(1 / 60);
      if (k.liftMirror) k.liftMirror.visible = k.elevator.inCar(x, z, k.player.feet);
      k.renderer.info.autoReset = false; k.renderer.info.reset();
      const t0 = performance.now(); k.snap(); const ms = performance.now() - t0;
      const i = k.renderer.info; const res = { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, ms: Math.round(ms) };
      k.renderer.info.autoReset = true; return res;
    }, { x, z, feet, yaw, pitch });
    say(`${name}: ${r.calls} draw calls, ${(r.tris / 1000).toFixed(0)}k triangles, ${r.geos} geometries, ${r.tex} textures (one frame ${r.ms} ms in software)`);
    check(r.calls < 1500, `${name}: draw calls under 1,500 (${r.calls})`);
  }
  if (mode === 'desktop') {
    // style switching: geometry count must come back to the same number
    const before = await page.evaluate(() => window.__kukade.renderer.info.memory.geometries);
    for (const th of ['scandi', 'luxury', 'japandi', 'minimal']) {
      await page.click(`#themeSeg button[data-theme="${th}"]`).catch(async () => { await page.evaluate(() => window.__kukade.showSettings(true)); await page.click(`#themeSeg button[data-theme="${th}"]`); });
      await page.waitForFunction((th) => window.__kukade.FURN().groups[0]?.name === 'furniture-' + th, th, { timeout: 120000, polling: 500 });
    }
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__kukade.snap());
    const after = await page.evaluate(() => ({ g: window.__kukade.renderer.info.memory.geometries, items: window.__kukade.interiors?.().items.length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }));
    check(after.g <= before * 1.1 + 20, `switching style 4 times: geometries ${before} → ${after.g} (no build-up), ${after.items} room items rebuilt, JS heap ${after.heap} MB`);
  }
  const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
  check(errs.length === 0, `${mode}: console errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  await close();
}
fs.mkdirSync(path.join(root, 'docs/screenshots/phaseM'), { recursive: true });
fs.writeFileSync(process.argv[2] || path.join(root, 'docs/screenshots/phaseM/perf-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
process.exit(failures ? 1 : 0);
