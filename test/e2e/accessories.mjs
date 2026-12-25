// Drag-and-drop accessories in the real app: dragging pieces from the catalogue onto the 3D view
// with a mouse and with a finger (hold, then drag), a vase landing on a coffee table and moving
// with it, a painting landing on a wall at the pointed height, your own accessory, and a drop
// outside the 3D view doing nothing.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/accessories.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/accessories'));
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
const proj = (page, p) => D(page, (p) => { const k = window.__kukade; k.updateWalk(1 / 60); const cam = k.activeCam(); cam.updateMatrixWorld(); const v = new k.camera.position.constructor(...p).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, p);
const centreOf = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
async function mouseDrag(page, from, to) {
  await page.mouse.move(...from); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await page.waitForTimeout(30); }
  await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(300);
}
async function snap(page, name) { await page.waitForTimeout(800); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }

{
  const { page, errors, close } = await openApp({ width: 1280, height: 720 });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="furn"]');
  await pick(page, '#dRoom', 'living'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCats [data-cat="living"]'); await press(page, '#dItems [data-add="coffee"]'); await page.waitForTimeout(200);
  const table = await sel(page);
  check(table?.type === 'coffee', `coffee table added at (${table?.x.toFixed(2)}, ${table?.z.toFixed(2)})`);
  await press(page, '#dCats [data-cat="acc"]');
  const nAcc = await page.$$eval('#dItems [data-add]', (l) => l.length);
  check(nAcc >= 15, `Accessories tab lists ${nAcc} accessories`);
  check(await page.isVisible('#dMyAcc'), '"Make your own accessory" shows under Accessories');

  // 1. mouse: drag the vase onto the coffee table, seen from above
  await press(page, '#viewSeg [data-view="plan"]'); await page.waitForTimeout(1500);
  let n0 = (await items(page)).length;
  const tScr = await proj(page, [table.x + 0.2, lv(1) + 0.42, table.z]);
  await mouseDrag(page, await centreOf(page, '#dItems [data-add="vase"]'), tScr);
  let its = await items(page); const vase = its.find((x) => x.type === 'vase');
  check(its.length === n0 + 1 && vase, 'mouse: dropping the vase on the 3D view adds it');
  check(vase && vase.on === table.uid && Math.abs(vase.elev - 420) <= 20, `the vase stands on the coffee table (on ${vase?.on === table.uid}, ${vase?.elev} mm up)`);
  check(vase && Math.abs(vase.x - (table.x + 0.2)) < 0.08 && Math.abs(vase.z - table.z) < 0.08, `…where it was dropped (${vase?.x.toFixed(2)}, ${vase?.z.toFixed(2)})`);
  let pr = await probs(page);
  check(pr.length === 1 && /Fits/.test(pr[0]), `vase on the table has no problems: ${pr.join(' | ')}`);
  await page.screenshot({ path: path.join(out, 'a1_plan_vase_on_table.png') });

  // 2. drag the table in 3D: the vase goes with it
  const t0 = await proj(page, [table.x - 0.35, lv(1) + 0.42, table.z]);
  const t1 = await proj(page, [table.x - 0.35, lv(1) + 0.42, table.z - 0.5]);
  await mouseDrag(page, t0, t1);
  its = await items(page);
  const t2 = its.find((x) => x.uid === table.uid), v2 = its.find((x) => x.uid === vase.uid);
  const dz = t2.z - table.z;
  check(Math.abs(dz) > 0.3, `table dragged ${Math.round(dz * 100)} cm`);
  check(Math.abs(v2.z - vase.z - dz) < 0.011 && Math.abs(v2.x - vase.x - (t2.x - table.x)) < 0.011, 'the vase moved with the table');
  // 3. drag the vase off the table onto the floor
  const vs = await proj(page, [v2.x, lv(1) + 0.6, v2.z]);
  const fl = await proj(page, [t2.x, lv(1), t2.z + 1.0]);
  await mouseDrag(page, vs, fl);
  const v3 = (await items(page)).find((x) => x.uid === vase.uid);
  check(v3 && !v3.on && (v3.elev || 0) === 0 && Math.hypot(v3.x - t2.x, v3.z - (t2.z + 1)) < 0.15, `vase dragged off the table onto the floor (elev ${v3?.elev}, on ${v3?.on ?? 'nothing'})`);
  await press(page, '#dUndo'); await page.waitForTimeout(200);
  check((await items(page)).find((x) => x.uid === vase.uid).on === table.uid, 'Undo puts the vase back on the table');

  // 4. dropping on the panel (not the 3D view) adds nothing
  n0 = (await items(page)).length;
  const c = await centreOf(page, '#dItems [data-add="books"]');
  await mouseDrag(page, c, [c[0], c[1] + 120]);
  check((await items(page)).length === n0, 'a drop outside the 3D view adds nothing');

  // 5. walk view: a painting dropped on a wall lands on the wall at the pointed height
  await press(page, '#viewSeg [data-view="walk"]'); await page.waitForTimeout(800);
  const aim = await D(page, () => {
    const k = window.__kukade, dm = k.design(), pl = k.player;
    // facing the solid rear (+z) wall of the living room (the front side is mostly balcony doors)
    Object.assign(pl, { x: 3.5, z: 3.6, pitch: 0, vx: 0, vz: 0 });
    for (let i = 0; i < 1; i++) {
      pl.yaw = Math.PI; k.updateWalk(1 / 60); k.camera.updateMatrixWorld();
      const h = dm.skins.pick({ x: 0, y: 0.15 }, k.camera, 1);
      if (h && /^[+-][xz]$/.test(h.surface) && h.room === 'living') return { yaw: pl.yaw, surface: h.surface, p: [h.point.x, h.point.y, h.point.z] };
    }
    return null;
  });
  if (aim) {
    await D(page, (y) => { window.__kukade.player.yaw = y; }, aim.yaw); await page.waitForTimeout(300);
    const target = [640, (1 - 0.15) / 2 * 720];
    await mouseDrag(page, await centreOf(page, '#dItems [data-add="art"]'), target);
    const art = (await items(page)).find((x) => x.type === 'art');
    const want = Math.round((aim.p[1] - lv(1) - 0.3) * 100) * 10;
    check(art && { '-z': 0, '-x': 1, '+z': 2, '+x': 3 }[aim.surface] === art.rot, `painting faces into the room from the ${aim.surface} wall (turn ${art?.rot})`);
    check(art && Math.abs(art.elev - want) <= 60, `painting hangs where pointed: bottom at ${art?.elev} mm (pointer at ${want + 300} mm)`);
    pr = await probs(page);
    check(!pr.some((x) => /⛔/.test(x)), `painting has no errors: ${pr.join(' | ')}`);
    await snap(page, 'a2_walk_painting_on_wall.jpg');
  } else check(false, 'could not find a living room wall to aim at');

  // 6. make your own accessory and drag it in
  await page.$eval('#dMyAcc', (e) => { e.open = true; });
  await page.fill('#dMAName', 'Brass elephant'); await pick(page, '#dMAForm', 'round'); await pick(page, '#dMAColor', 'Brass');
  await page.fill('#dMAW', '250'); await page.fill('#dMAD', '200'); await page.fill('#dMAH', '320');
  await press(page, '#dMAMake'); await page.waitForTimeout(300);
  const tpl = await page.$('#dItems [data-tpl]');
  check(!!tpl && /Brass elephant/.test(await tpl.textContent()), 'your own accessory shows in the list');
  await press(page, '#viewSeg [data-view="plan"]'); await page.waitForTimeout(1500);
  const tb = (await items(page)).find((x) => x.uid === table.uid);
  await mouseDrag(page, await centreOf(page, '#dItems [data-tpl]'), await proj(page, [tb.x - 0.3, lv(1) + 0.42, tb.z]));
  const mine = (await items(page)).find((x) => x.type === 'myacc');
  check(mine && mine.label === 'Brass elephant' && mine.on === table.uid && mine.w === 250 && mine.h === 320, `Brass elephant placed on the table (${mine?.w} × ${mine?.d} × ${mine?.h} mm)`);
  check(/Brass elephant/.test(await page.textContent('#dPlaced')) && (await page.textContent('#dPName')) === 'Brass elephant', 'its own name shows in the placed list and the piece panel');
  await page.screenshot({ path: path.join(out, 'a3_plan_own_accessory.png') });
  const saved = await D(page, () => JSON.parse(localStorage.getItem('kukade-design-v1')));
  check(saved.accs?.[0]?.label === 'Brass elephant', 'your own accessory is saved in the design file');
  await press(page, '#viewSeg [data-view="walk"]'); await page.waitForTimeout(500);
  await D(page, ({ x, z }) => { const pl = window.__kukade.player; Object.assign(pl, { x: x + 1.6, z: z + 1.2, pitch: -0.45 }); pl.yaw = Math.atan2(-(x - pl.x), -(z - pl.z)); }, tb);
  await snap(page, 'a4_walk_table_accessories.jpg');
  check(errors.length === 0, `no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2 });
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="furn"]');
  await pick(page, '#dRoom', 'living'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dCats [data-cat="acc"]');
  await D(page, () => { const pl = window.__kukade.player; pl.pitch = -0.7; });
  await page.waitForTimeout(300);
  const cdp = await page.context().newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const top = await page.$eval('#designPanel', (e) => e.getBoundingClientRect().top);
  const n0 = (await items(page)).length;
  // a quick swipe on the list scrolls it and adds nothing
  let [cx, cy] = await centreOf(page, '#dItems [data-add="fvase"]');
  await tp('touchStart', cx, cy); await tp('touchMove', cx, cy - 30); await tp('touchMove', cx, cy - 300); await tp('touchEnd'); await page.waitForTimeout(400);
  check((await items(page)).length === n0, 'phone: a quick swipe on the list does not drag anything');
  // hold, then drag onto the floor above the panel
  [cx, cy] = await centreOf(page, '#dItems [data-add="fvase"]');
  const dropY = Math.max(140, top - 120);
  await tp('touchStart', cx, cy); await page.waitForTimeout(400);
  for (let i = 1; i <= 8; i++) { await tp('touchMove', cx + (195 - cx) * i / 8, cy + (dropY - cy) * i / 8); await page.waitForTimeout(40); }
  await page.waitForTimeout(200);
  const chip = await page.isVisible('.d-dragchip');
  await page.screenshot({ path: path.join(out, 'a5_phone_dragging.png') });
  await tp('touchEnd'); await page.waitForTimeout(400);
  const its = await items(page);
  const fv = its.find((x) => x.type === 'fvase');
  check(chip, 'phone: a label follows the finger while dragging');
  check(its.length === n0 + 1 && fv, `phone: hold and drag drops the floor vase in the room${fv ? ` at (${fv.x.toFixed(2)}, ${fv.z.toFixed(2)})` : ''}`);
  check(!(await page.isVisible('.d-dragchip')), 'phone: the label goes away after the drop');
  await page.screenshot({ path: path.join(out, 'a6_phone_dropped.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
say(`\n${failures ? failures + ' FAILED' : 'all passed'}`);
fs.writeFileSync(path.join(out, 'accessories-e2e.log'), log.join('\n') + '\n');
process.exit(failures ? 1 : 0);
