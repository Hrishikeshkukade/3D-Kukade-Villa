// Design mode step 5 (ceilings and lights) in the real app: beams below the slab, false ceiling
// types and height, the beam warning, the cove light, suggested lights reaching the target light
// level, the night preview lighting the room with your own fittings, saving, and the phone.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/lighting.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/design3'));
fs.mkdirSync(out, { recursive: true });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const D = (page, fn, arg) => page.evaluate(fn, arg);
const press = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); e.click(); });
const pick = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const type = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, String(v));
const ceil = (page, fl, room) => D(page, ({ fl, room }) => { const d = window.__kukade.design().design; return d.looks[d.active].ceilings?.[fl]?.[room] || null; }, { fl, room });
const lightsOf = (page, fl, room) => D(page, ({ fl, room }) => { const d = window.__kukade.design().design; return d.looks[d.active].lights?.[fl]?.[room] || []; }, { fl, room });
const probs = (page) => page.$$eval('#dLProbs li', (l) => l.map((x) => x.textContent));
async function snap(page, name) { await page.waitForTimeout(1500); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }

{
  const { page, errors, close } = await openApp({ width: 1280, height: 720 });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  const beams = await D(page, () => { let n = 0; window.__kukade.scene.traverse((o) => { if (o.userData.beam) n++; }); return n; });
  check(beams === 15, `beams that show below the ceiling are built on the 3 floors (${beams})`);
  await press(page, '#dMode [data-m="light"]');
  check(await page.isVisible('#dLightSec') && !(await page.isVisible('#dFinishSec')), 'Ceiling & lights tab opens');

  // devghar: beam B19 across its opening
  await pick(page, '#dRoom', 'devghar'); await press(page, '#dGo'); await page.waitForTimeout(300);
  check(/B19/.test(await page.textContent('#dBeams')), `the beam in the devghar is named: ${(await page.textContent('#dBeams')).slice(0, 90)}`);
  await press(page, '#dCType [data-ct="flat"]');
  let c = await ceil(page, 1, 'devghar');
  check(c && c.type === 'flat' && c.h === 2650, `a false ceiling under a beam starts just below it (${c?.h} mm)`);
  check(!(await probs(page)).some((t) => /Beam/.test(t)), 'no beam warning at 2650 mm');
  await type(page, '#dCH', 2850);
  check((await probs(page)).some((t) => /Beam B19/.test(t)), `raising it to 2850 mm warns that the beam shows: ${(await probs(page)).join(' | ').slice(0, 120)}`);
  await type(page, '#dCH', 3120);
  check((await ceil(page, 1, 'devghar')).h === 2850, 'a height too close to the slab is refused');

  // master bedroom: cove ceiling, suggested lights, night preview
  await pick(page, '#dRoom', 'bed1'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCType [data-ct="cove"]');
  c = await ceil(page, 1, 'bed1'); let L = await lightsOf(page, 1, 'bed1');
  check(c?.type === 'cove' && L.some((l) => l.kind === 'cove'), `cove ceiling adds its LED strip (${L.map((l) => l.kind).join(', ')})`);
  await press(page, '#dLSuggest');
  L = await lightsOf(page, 1, 'bed1');
  const lux = await page.textContent('#dLux');
  const n = +(lux.match(/About (\d+) lux/) || [])[1];
  check(L.some((l) => l.kind === 'cove') && L.some((l) => l.kind === 'fan') && n >= 100 && n <= 300, `suggested lights: ${L.map((l) => `${l.count || l.metres} ${l.kind}`).join(', ')}; ${lux.slice(0, 70)}`);
  check(!(await probs(page)).some((t) => /⚠/.test(t) && !/Fan|Check/.test(t)), `no problems with the suggestion: ${(await probs(page)).join(' | ').slice(0, 120)}`);
  const pieces = await D(page, () => window.__kukade.design().light.ceil.groups[1].children.length);
  check(pieces > 10, `ceiling, strip, downlights and fan are drawn (${pieces} parts)`);
  await pick(page, '#dLList select[data-li="0"]', 'neutral');
  check((await lightsOf(page, 1, 'bed1'))[0].cct === 'neutral', 'light colour can be changed');
  await page.$eval('#dLList input[data-f="count"]', (e) => { e.value = '0'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  check((await lightsOf(page, 1, 'bed1')).every((l) => !(l.count === 0)), 'a count of 0 is refused');
  // night preview
  await D(page, () => { const p = window.__kukade.player; p.yaw = Math.PI; p.pitch = 0.35; });
  await press(page, '#dLPreview [data-t="21.5"]'); await page.waitForTimeout(400);
  const night = await D(page, () => { const k = window.__kukade; const pool = k.pool().filter((p) => p.intensity > 0).map((p) => [p.position.x, p.position.z]); const r = { x: [6.65, 10.70], z: [10.60, 14.95] }; return { t: k.state.time, inRoom: pool.filter(([x, z]) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]).length }; });
  check(night.t === 21.5 && night.inRoom >= 2, `night preview lights the room with your fittings (${night.inRoom} lights in the room)`);
  await snap(page, 'l1_master_bedroom_cove_night.jpg');
  await press(page, '#dLPreview [data-t="12"]'); await page.waitForTimeout(400);
  await snap(page, 'l2_master_bedroom_cove_day.jpg');
  // adding a downlight with no false ceiling
  await pick(page, '#dRoom', 'bed2');
  await pick(page, '#dLAddKind', 'down'); await press(page, '#dLAddBtn');
  check((await probs(page)).some((t) => /needs a false ceiling/.test(t)), 'downlights without a false ceiling are flagged');
  await press(page, '#dLList [data-ldel="0"]');
  check((await lightsOf(page, 1, 'bed2')).length === 0, 'a light can be removed');
  await page.waitForTimeout(800);
  const saved = await D(page, () => JSON.parse(localStorage.getItem('kukade-design-v1') || '{}').looks?.look1?.ceilings?.[1]?.bed1?.type);
  check(saved === 'cove', 'ceilings and lights are saved in this browser');
  await page.screenshot({ path: path.join(out, 'l3_panel_desktop.png') });
  check(errors.length === 0, `no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}

{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2 });
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="light"]');
  await pick(page, '#dRoom', 'living');
  await press(page, '#dCType [data-ct="border"]');
  const w = await page.$eval('#dLightSec', (e) => e.scrollWidth <= e.clientWidth + 1);
  check((await ceil(page, 1, 'living'))?.type === 'border' && w, 'phone: ceiling tab works and fits the screen width');
  await page.screenshot({ path: path.join(out, 'l4_phone_panel.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}

fs.writeFileSync(path.join(out, 'lighting-e2e.log'), log.join('\n') + '\n');
say(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
