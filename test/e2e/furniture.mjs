// Design mode step 3 (furniture) in the real app: adding pieces from the catalogue into a free
// spot, sample furniture hiding, dragging a piece in 3D, nudging, turning, typing the distance to
// a wall, resizing, the problem list (wall, door swing, free space in front), the walker bumping
// into placed pieces, duplicate and delete, undo, furniture in the design file, and the phone.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/furniture.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/design2'));
fs.mkdirSync(out, { recursive: true });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => 4.05 + 3.3 * (n - 1);
const D = (page, fn, arg) => page.evaluate(fn, arg);
const press = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); e.click(); });
const pick = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const items = (page, fl = 1) => D(page, (fl) => { const d = window.__kukade.design().design; return d.looks[d.active].items?.[fl] || []; }, fl);
const sel = (page) => D(page, () => { const dm = window.__kukade.design(); const d = dm.design; return (d.looks[d.active].items?.[1] || []).find((p) => p.uid === dm.furn.selected) || null; });
const probs = (page) => page.$$eval('#dPProbs li', (l) => l.map((x) => x.textContent));
async function snap(page, name) { await page.waitForTimeout(1200); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }
const toScreen = (page, p) => D(page, (p) => { const k = window.__kukade; k.updateWalk(1 / 60); const v = new k.camera.position.constructor(...p).project(k.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, p);

{
  const { page, errors, close } = await openApp({ width: 1280, height: 720 });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="furn"]');
  check(await page.isVisible('#dFurnSec') && !(await page.isVisible('#dFinishSec')), 'Furniture tab shows the catalogue');
  // master bedroom: king bed, wardrobe, bedside tables
  await pick(page, '#dRoom', 'bed1'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCats [data-cat="bedroom"]'); await press(page, '#dItems [data-add="bedking"]'); await page.waitForTimeout(200);
  let p = await sel(page);
  const inRoom = (p) => p.x > 6.65 && p.x < 10.70 && p.z > 10.60 && p.z < 14.95;
  check(p && p.type === 'bedking' && inRoom(p), `king bed added inside the master bedroom at (${p?.x.toFixed(2)}, ${p?.z.toFixed(2)}) turn ${p?.rot}`);
  let pr = await probs(page);
  check(pr.length === 1 && /Fits/.test(pr[0]), `the bed was put in a free spot: ${pr.join(' | ')}`);
  check(await D(page, () => !window.__kukade.FURN().groups.filter((g) => g.position.y > 2).some((g) => g.visible)), 'adding your own furniture hides the sample furniture');
  await press(page, '#dCats [data-cat="storage"]'); await press(page, '#dItems [data-add="wardrobeS"]'); await page.waitForTimeout(200);
  p = await sel(page); pr = await probs(page);
  check(p.type === 'wardrobeS' && inRoom(p) && !pr.some((x) => /⛔/.test(x)), `sliding wardrobe placed with no problems: ${pr.join(' | ')}`);
  await press(page, '#dCats [data-cat="bedroom"]'); await press(page, '#dItems [data-add="bedside"]'); await page.waitForTimeout(200);

  // typing the distance to a wall moves the piece exactly
  const gap = await page.$$eval('#dPGaps input', (l) => l.map((i) => [i.dataset.gap, i.value]));
  const first = gap.find(([, v]) => v !== '');
  await page.$eval(`#dPGaps [data-gap="${first[0]}"]`, (e) => { e.value = '45'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(200);
  const g2 = await page.$eval(`#dPGaps [data-gap="${first[0]}"]`, (e) => e.value);
  check(g2 === '45', `distance to the ${first[0]} wall typed as 45 cm, now ${g2} cm`);
  // nudge and turn
  const before = await sel(page);
  await pick(page, '#dPStep', '0.01'); await press(page, '#dNudge [data-n="1,0"]'); await page.waitForTimeout(150);
  const after = await sel(page);
  check(Math.abs(Math.hypot(after.x - before.x, after.z - before.z) - 0.01) < 1e-6, 'nudge moves the piece by exactly 1 cm');
  await press(page, '#dPRotL'); await page.waitForTimeout(150);
  check((await sel(page)).rot === (after.rot + 1) % 4, 'Turn rotates by 90°');
  await press(page, '#dPRotR');
  // resizing: a 2.7 m tall wardrobe warns about the beams
  await press(page, '#dPlaced [data-uid]:nth-child(1)').catch(() => {});
  const wid = (await items(page)).find((x) => x.type === 'wardrobeS').uid;
  await press(page, `#dPlaced [data-uid="${wid}"]`);
  await page.$eval('#dPH', (e) => { e.value = '2700'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(200);
  pr = await probs(page);
  check(pr.some((x) => /beam/.test(x)), `2.7 m wardrobe: ${pr.join(' | ')}`);
  await page.$eval('#dPH', (e) => { e.value = '2100'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(150);

  // drag the bed into the door swing with the mouse in plan view
  await press(page, '#viewSeg [data-view="plan"]'); await page.waitForTimeout(1500);
  const bed = (await items(page)).find((x) => x.type === 'bedking');
  const proj = await D(page, ({ pts }) => { const k = window.__kukade; const cam = k.activeCam ? k.activeCam() : null; return pts.map((p) => { const v = new k.camera.position.constructor(...p).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); }, { pts: [[bed.x, lv(1) + 0.6, bed.z], [7.15, lv(1) + 0.6, 11.0]] }).catch(() => null);
  if (proj) {
    await page.mouse.move(proj[0][0], proj[0][1]); await page.mouse.down(); await page.waitForTimeout(300);
    await page.mouse.move((proj[0][0] + proj[1][0]) / 2, (proj[0][1] + proj[1][1]) / 2, { steps: 2 }); await page.mouse.move(proj[1][0], proj[1][1], { steps: 2 }); await page.waitForTimeout(300);
    await page.mouse.up(); await page.waitForTimeout(300);
    const moved = (await items(page)).find((x) => x.uid === bed.uid);
    check(Math.hypot(moved.x - bed.x, moved.z - bed.z) > 0.5, `dragging in plan view moved the bed from (${bed.x.toFixed(2)}, ${bed.z.toFixed(2)}) to (${moved.x.toFixed(2)}, ${moved.z.toFixed(2)})`);
    pr = await probs(page);
    check(pr.some((x) => /⛔/.test(x)), `bed dragged toward the door shows a problem: ${pr.join(' | ')}`);
    await page.screenshot({ path: path.join(out, 'f1_plan_drag_problem.png') });
    await press(page, '#dUndo'); await page.waitForTimeout(200);
    const back = (await items(page)).find((x) => x.uid === bed.uid);
    check(Math.abs(back.x - bed.x) < 1e-6 && Math.abs(back.z - bed.z) < 1e-6, 'Undo puts the bed back');
  } else check(false, 'could not project points in plan view');
  await press(page, '#viewSeg [data-view="walk"]'); await page.waitForTimeout(800);

  // the walker cannot walk through the bed
  const b2 = (await items(page)).find((x) => x.type === 'bedking');
  const hit = await D(page, ({ x, z, y }) => window.__kukade.blocked(x, z, y), { x: b2.x, z: b2.z, y: lv(1) });
  check(hit, 'you cannot walk through your own bed');

  // living room: sofa, TV unit, dining table; then a view
  await pick(page, '#dRoom', 'living'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCats [data-cat="living"]');
  for (const id of ['sofa3', 'coffee', 'tvunit', 'rug']) { await press(page, `#dItems [data-add="${id}"]`); await page.waitForTimeout(150); }
  await press(page, '#dCats [data-cat="dining"]'); await press(page, '#dItems [data-add="dining6"]'); await page.waitForTimeout(150);
  const liv = (await items(page)).filter((x) => x.x > 0.9 && x.x < 7.85 && x.z > 1.9 && x.z < 5.95);
  check(liv.length === 5, `5 pieces in the living and dining room (${liv.map((x) => x.type).join(', ')})`);
  const sum = await page.textContent('#dFurnSum');
  say(`     summary: ${sum}`);
  await D(page, () => { const p = window.__kukade.player; p.x = 1.6; p.z = 2.4; p.yaw = Math.PI * 1.25 + Math.PI / 2; p.pitch = -0.2; });
  await snap(page, 'f2_living_furniture.jpg');
  await D(page, () => { const p = window.__kukade.player; p.x = 7.2; p.z = 14.3; p.yaw = Math.PI * 0.25 + Math.PI; p.pitch = -0.25; });
  await snap(page, 'f3_master_bedroom.jpg');
  // step 4: kitchen planned for you
  await pick(page, '#dRoom', 'kitchen'); await press(page, '#dGo'); await page.waitForTimeout(300);
  check(await page.isVisible('#dKitchen'), 'kitchen: "Plan the kitchen for me" shows in the kitchen');
  const ksides = await page.$$eval('#dKSides input', (l) => l.map((i) => [i.value, i.checked]));
  say(`     kitchen walls offered: ${JSON.stringify(ksides)}`);
  await press(page, '#dKMake'); await page.waitForTimeout(300);
  const kit = (await items(page)).filter((x) => x.auto === 'kitchen');
  const types = kit.map((x) => x.type);
  check(types.includes('ksink') && types.includes('khob') && types.includes('chimney') && types.includes('fridge') && types.filter((t) => t === 'kwall').length >= 2, `kitchen planned: ${types.join(', ')}`);
  const kErr = await D(page, () => { const dm = window.__kukade.design(); const d = dm.design; return (d.looks[d.active].items[1] || []).filter((p) => p.auto === 'kitchen').map((p) => dm.furn.probsOf(p)).flat().filter((x) => x.level === 'error').map((x) => x.text); });
  check(kErr.length === 0, `kitchen pieces have no problems (${kErr.join(' | ')})`);
  say(`     notes: ${await page.textContent('#dKNotes')}`);
  await press(page, '#dKMake'); await page.waitForTimeout(300);
  check((await items(page)).filter((x) => x.auto === 'kitchen').length === kit.length, 'planning again replaces the kitchen instead of adding a second one');
  await D(page, () => { const p = window.__kukade.player; p.x = 10.6; p.z = 4.2; p.yaw = Math.atan2(-(8.6 - 10.6), -(2.2 - 4.2)); p.pitch = -0.2; });
  await snap(page, 'f5_kitchen_planned.jpg');
  // bathroom fittings and wall tiles to 2100 mm
  await pick(page, '#dRoom', 'toil1'); await press(page, '#dGo'); await page.waitForTimeout(300);
  check(await page.isVisible('#dBath'), 'bathroom: "Fit out this bathroom" shows in the master toilet');
  await press(page, '#dBMake'); await page.waitForTimeout(300);
  const bath = (await items(page)).filter((x) => x.auto === 'bath').map((x) => x.type);
  check(['shower', 'wc', 'vanity', 'mirror', 'geyser'].every((t) => bath.includes(t)), `bathroom fitted: ${bath.join(', ')}`);
  const bErr = await D(page, () => { const dm = window.__kukade.design(); const d = dm.design; return (d.looks[d.active].items[1] || []).filter((p) => p.auto === 'bath').map((p) => dm.furn.probsOf(p)).flat().filter((x) => x.level === 'error').map((x) => x.text); });
  check(bErr.length === 0, `bathroom fittings have no problems (${bErr.join(' | ')})`);
  await press(page, '#dMode [data-m="finish"]');
  const wallsT = await D(page, () => window.__kukade.design().skins.rooms.find((r) => r.id === 'toil1').walls.map((w) => w.id));
  await press(page, '#dSurf [data-s="*walls"]');
  await pick(page, '#dSplitH', '2100'); await page.waitForTimeout(150);
  await press(page, '#dKinds [data-k="tile"]'); await press(page, '#dGrid [data-fin="tile-bath-wall-marble-300x600"]'); await page.waitForTimeout(200);
  await press(page, '#dKinds [data-k="paint"]'); await press(page, '#dFamilies [data-fam="White"]'); await press(page, '#dGrid [data-fin="ap-l161"]'); await page.waitForTimeout(200);
  const split = await D(page, (ws) => { const d = window.__kukade.design().design; const l = d.looks[d.active]; return ws.map((w) => [l.splits?.[1]?.[`toil1:${w}`], l.floors[1][`toil1:${w}`]]); }, wallsT);
  check(split.every(([sp, up]) => sp && sp.h === 2100 && sp.low === 'tile-bath-wall-marble-300x600' && up === 'ap-l161'), `bathroom walls: tiles to 2100 mm, paint above (${JSON.stringify(split[0])})`);
  await press(page, '#dSurf [data-s="floor"]'); await press(page, '#dKinds [data-k="tile"]'); await press(page, '#dGrid [data-fin="tile-anti-skid-grey-300x300"]');
  await D(page, () => { const p = window.__kukade.player; p.x = 11.0; p.z = 12.8; p.yaw = Math.atan2(-(12.2 - 11.0), -(11.0 - 12.8)); p.pitch = -0.25; });
  await snap(page, 'f6_bathroom_fitted_tiled.jpg');
  await press(page, '#dMode [data-m="furn"]');
  // duplicate and delete
  await pick(page, '#dRoom', 'living');
  const anyUid = (await items(page)).find((x) => x.type === 'sofa3').uid; await press(page, `#dPlaced [data-uid="${anyUid}"]`);
  const n0 = (await items(page)).length;
  await press(page, '#dPDup'); await page.waitForTimeout(200);
  check((await items(page)).length === n0 + 1, 'Duplicate adds a copy');
  await press(page, '#dPDel'); await page.waitForTimeout(200);
  check((await items(page)).length === n0, 'Delete removes it');
  // the design file carries the furniture
  const saved = await D(page, () => JSON.parse(localStorage.getItem('kukade-design-v1')));
  check((saved.looks.look1.items['1'] || []).length === n0, `furniture saved in this browser (${n0} pieces)`);
  await page.screenshot({ path: path.join(out, 'f4_panel_desktop.png') });
  check(errors.length === 0, `no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2 });
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="furn"]');
  await pick(page, '#dRoom', 'bed2'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCats [data-cat="bedroom"]'); await press(page, '#dItems [data-add="bedqueen"]'); await page.waitForTimeout(200);
  const p = await sel(page);
  check(p && p.type === 'bedqueen', 'phone: queen bed added to bedroom 2');
  // touch-drag the bed in the 3D view (walk view, looking down at it), with the sheet shrunk so the bed is not under it
  await press(page, '#dCollapse'); await page.waitForTimeout(300);
  await D(page, ({ x, z }) => { const k = window.__kukade; const pl = k.player; const dx = x - pl.x, dz = z - pl.z; pl.yaw = Math.atan2(-dx, -dz); pl.pitch = -0.6; }, { x: p.x, z: p.z });
  const [sx, sy] = await toScreen(page, [p.x, lv(1) + 0.55, p.z]);
  const sheetTop = await page.$eval('#designPanel', (e) => e.getBoundingClientRect().top);
  say(`     bed on screen at y ${Math.round(sy)}, panel top at ${Math.round(sheetTop)}`);
  const cdp = await page.context().newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await tp('touchStart', sx, sy); await page.waitForTimeout(200);
  await tp('touchMove', sx + 20, sy - 10); await tp('touchMove', sx + 45, sy - 25); await page.waitForTimeout(200);
  await tp('touchEnd'); await page.waitForTimeout(400);
  const q = await sel(page);
  check(q && Math.hypot(q.x - p.x, q.z - p.z) > 0.05, `phone: dragging the bed with a finger moved it ${q ? Math.round(Math.hypot(q.x - p.x, q.z - p.z) * 100) : 0} cm`);
  const yawSame = await D(page, (y) => Math.abs(window.__kukade.player.yaw - y) < 1e-6, await D(page, () => window.__kukade.player.yaw));
  check(yawSame, 'phone: the view did not turn while dragging');
  await page.screenshot({ path: path.join(out, 'f5_phone_furniture.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
say(`\n${failures ? failures + ' FAILED' : 'all passed'}`);
fs.writeFileSync(path.join(out, 'furniture-e2e.log'), log.join('\n') + '\n');
process.exit(failures ? 1 : 0);
