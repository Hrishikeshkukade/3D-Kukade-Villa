// Design mode (step 1 and 2) in the real app:
// opening it, room sizes and checks, tapping a floor and a wall in 3D, putting tiles, paint,
// wood and wallpaper on surfaces, the bathroom warning, undo, copy to another floor, sample
// furniture on/off, export and import of the design file, the design surviving a reload, and the
// phone layout (bottom sheet, shrink to walk).
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/design.mjs [outdir] [--phone-only]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(root, 'docs/screenshots/design1'));
fs.mkdirSync(out, { recursive: true });
const phoneOnly = process.argv.includes('--phone-only');
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => 4.05 + 3.3 * (n - 1);

async function snap(page, name) { await page.waitForTimeout(1200); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }
const D = (page, fn, arg) => page.evaluate(fn, arg);
// Buttons are pressed through the page (software WebGL takes ~3 s a frame, and Playwright's
// mouse clicks wait for the busy page). 3D taps still use real mouse and touch input.
const press = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); e.click(); });
const pick = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const type = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const finishOf = (page, fl, room, s) => D(page, ({ fl, room, s }) => { const d = window.__kukade.design().design; return d.looks[d.active].floors[fl][`${room}:${s}`] || null; }, { fl, room, s });
// screen position of a world point
const toScreen = (page, p) => D(page, (p) => { const k = window.__kukade; k.updateWalk(1 / 60); const v = new k.camera.position.constructor(...p).project(k.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; }, p);
async function clickSwatch(page, kind, id, mobile) {
  const k = `#dKinds [data-k="${kind}"]`; await press(page, k);
  const s = `#dGrid [data-fin="${id}"]`; await page.waitForSelector(s);
  await press(page, s); await page.waitForTimeout(150);
}

if (!phoneOnly) {
  const { page, errors, close } = await openApp({ width: 1280, height: 720 });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 60000 });
  check(await page.isVisible('#designPanel'), 'Design button opens the design panel');
  const skins = await D(page, () => { const s = window.__kukade.design().skins; return { meshes: s.all.length, rooms: s.rooms.length }; });
  check(skins.rooms === 19 && skins.meshes > 300, `surfaces built for 3 flats: ${skins.rooms} rooms, ${skins.meshes} surface pieces`);

  // go to the living room, tap the floor in 3D
  await pick(page, '#dRoom', 'living'); await press(page, '#dGo'); await page.waitForTimeout(500);
  const pl = await D(page, () => { const p = window.__kukade.player; return { x: p.x, z: p.z, feet: p.feet, room: window.__kukade.roomAt(p.x, p.z, p.feet) }; });
  check(pl.room === 'Living Room + Dining' && Math.abs(pl.feet - lv(1)) < 0.01, `Go there: standing in ${pl.room}`);
  const size = await page.textContent('#dRoomSize');
  check(/6\.95 × 4\.05 m/.test(size) && /303 sq ft/.test(size), `living room size shown: ${size.trim()}`);
  check(/drawing/i.test(await page.textContent('#dRoomNote')), 'size marked as from the drawing, not measured on site');
  // look down at the floor and tap the middle of the screen
  await D(page, () => { const p = window.__kukade.player; p.pitch = -0.9; });
  let sx, sy;
  await page.mouse.click(640, 560); await page.waitForTimeout(200);
  let ui = await D(page, () => ({ room: window.__kukade.design().ui.room, s: window.__kukade.design().ui.surfaces.join() }));
  check(ui.room === 'living' && ui.s === 'floor', `tap on the floor picks it: ${ui.room} ${ui.s}`);
  await clickSwatch(page, 'tile', 'tile-statuario-800x1600');
  check(await finishOf(page, 1, 'living', 'floor') === 'tile-statuario-800x1600', 'Statuario 800 × 1600 tiles on the living floor');
  // tap the west wall (dining side, +z): look at it
  await D(page, () => { const p = window.__kukade.player; p.yaw = Math.PI; p.pitch = 0; });
  [sx, sy] = await toScreen(page, [pl.x, lv(1) + 1.5, 5.95]);
  await page.mouse.click(sx, sy); await page.waitForTimeout(200);
  ui = await D(page, () => ({ room: window.__kukade.design().ui.room, s: window.__kukade.design().ui.surfaces.join() }));
  check(ui.room === 'living' && ui.s === '+z', `tap on a wall picks it: ${ui.room} ${ui.s}`);
  const sel = await page.textContent('#dSel');
  check(/Double door D/.test(sel) && /m²/.test(sel), `wall details list its openings and net area: ${sel.replace(/\s+/g, ' ').slice(0, 140)}`);
  // all walls: paint by searching a shade code
  await press(page, '#dSurf [data-s="*walls"]');
  await press(page, '#dKinds [data-k="paint"]'); await type(page, '#dSearch', 'L104'); await page.waitForTimeout(100);
  await press(page, '#dGrid [data-fin="ap-l104"]'); await page.waitForTimeout(150);
  const walls = await D(page, () => window.__kukade.design().skins.rooms.find((r) => r.id === 'living').walls.map((w) => w.id));
  const painted = await Promise.all(walls.map((w) => finishOf(page, 1, 'living', w)));
  check(painted.every((f) => f === 'ap-l104'), `search "L104" and paint all ${walls.length} living walls Cotton Wool`);
  await type(page, '#dSearch', '');
  // accent wall
  await press(page, '#dSurf [data-s="+z"]'); await clickSwatch(page, 'wood', 'wood-slat-panel-walnut');
  await D(page, () => { const p = window.__kukade.player; p.yaw = Math.PI * 0.85; p.pitch = -0.12; });
  await snap(page, 'd1_living_tiles_paint_panel.jpg');
  const visible = await D(page, () => window.__kukade.design().skins.all.filter((m) => m.visible).length);
  check(visible >= 6, `finished surfaces are drawn (${visible} pieces visible)`);

  // bedroom 2: wood floor, wallpaper, sample furniture off
  await pick(page, '#dRoom', 'bed2'); await press(page, '#dGo'); await page.waitForTimeout(400);
  await press(page, '#dSurf [data-s="floor"]'); await clickSwatch(page, 'wood', 'wood-oak-natural');
  await press(page, '#dSurf [data-s="-z"]'); await clickSwatch(page, 'wallpaper', 'wp-leaf-green');
  await press(page, '#dSurf [data-s="ceiling"]'); await clickSwatch(page, 'paint', 'ap-l161');
  await page.$eval('#dSample', (e) => { e.checked = false; e.dispatchEvent(new Event('change')); }); await page.waitForTimeout(200);
  const furn = await D(page, () => window.__kukade.FURN().groups.filter((g) => g.position.y > 2).every((g) => !g.visible));
  check(furn, 'sample furniture can be hidden to see the bare room');
  await D(page, () => { const p = window.__kukade.player; p.x = 5.9; p.z = 8.6; p.yaw = Math.PI * 0.25 + Math.PI; p.pitch = -0.15; });
  await snap(page, 'd2_bedroom2_wood_wallpaper_empty.jpg');
  await page.$eval('#dSample', (e) => { e.checked = true; e.dispatchEvent(new Event('change')); });

  // bathroom: a glossy tile on the floor warns
  await pick(page, '#dRoom', 'toil1'); await press(page, '#dSurf [data-s="floor"]');
  await clickSwatch(page, 'tile', 'tile-carrara-600x1200');
  const warn = await page.textContent('#dWarn');
  check(/slippery/.test(warn) && await page.isVisible('#dWarn'), `bathroom floor warning: ${warn}`);
  await press(page, '#dUndo'); await page.waitForTimeout(150);
  check(await finishOf(page, 1, 'toil1', 'floor') === null, 'Undo takes the tile off again');
  await clickSwatch(page, 'tile', 'tile-anti-skid-grey-300x300');
  check(!(await page.isVisible('#dWarn')), 'anti-skid tile: no warning');

  // my own finish
  await press(page, '#dKinds [data-k="mine"]');
  await pick(page, '#dMyBase', 'tile'); await page.$eval('#dMyName', (e, v) => (e.value = v), 'Test Onyx'); await page.$eval('#dMyBrand', (e, v) => (e.value = v), 'Somany'); await page.$eval('#dMyCode', (e, v) => (e.value = v), 'ON-12');
  await page.$eval('#dMyW', (e, v) => (e.value = v), '600'); await page.$eval('#dMyL', (e, v) => (e.value = v), '600'); await press(page, '#dAddMine'); await page.waitForTimeout(150);
  const mine = await D(page, () => window.__kukade.design().design.custom);
  check(mine.length === 1 && mine[0].brand === 'Somany', 'own finish added from the shop (brand, code, size)');

  // copy floor 1 to 2 (two taps)
  await press(page, '.d-more:has(#dCopy) summary');
  await page.$eval('#dCopy [data-copy="2"]', (b) => { b.click(); b.click(); }); await page.waitForTimeout(150);
  check(await finishOf(page, 2, 'living', 'floor') === 'tile-statuario-800x1600', 'design copied to the 2nd floor');

  // site measurement
  await pick(page, '#dRoom', 'bed2');
  await press(page, '.d-more:has(#dSizes) summary');
  await page.$eval('#dSiteW', (e, v) => (e.value = v), '4.37'); await page.$eval('#dSiteD', (e, v) => (e.value = v), '3.0'); await press(page, '#dSiteSave'); await page.waitForTimeout(150);
  const note = await page.textContent('#dRoomNote');
  check(/Differs from the drawing by 30 mm/.test(note), `site measurement compared with the drawing: ${note}`);
  const rows = await page.$$eval('#dSizes tr', (r) => r.length);
  check(rows === 19, `room size table lists ${rows} rooms`);
  await page.screenshot({ path: path.join(out, 'd3_panel_desktop.png') });

  // export and import
  await press(page, '.d-more:has(#dExport) summary');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), press(page, '#dExport')]);
  const file = path.join(out, 'exported-design.json'); await dl.saveAs(file);
  const exp = JSON.parse(fs.readFileSync(file, 'utf8'));
  check(exp.format === 'kukade-design' && exp.looks.look1.floors['1']['bed2:floor'] === 'wood-oak-natural', 'Export downloads the design file');
  exp.looks.look1.floors['1']['bed2:floor'] = 'wood-walnut'; const f2 = path.join(out, 'imported-design.json'); fs.writeFileSync(f2, JSON.stringify(exp));
  await page.setInputFiles('#dImportFile', f2);
  await page.waitForFunction(() => /Loaded/.test(document.getElementById('dImportMsg').textContent), null, { timeout: 60000 }).catch(() => {});
  check(await finishOf(page, 1, 'bed2', 'floor') === 'wood-walnut', 'Import loads a design file');
  fs.writeFileSync(f2, '{"hello":1}'); await page.setInputFiles('#dImportFile', f2);
  await page.waitForFunction(() => /not a Kukade/.test(document.getElementById('dImportMsg').textContent), null, { timeout: 60000 }).catch(() => {});
  check(/not a Kukade design file/.test(await page.textContent('#dImportMsg')) && await finishOf(page, 1, 'bed2', 'floor') === 'wood-walnut', 'a wrong file is refused and the design is kept');
  fs.unlinkSync(f2);

  // dollhouse and plan: tap picks the floor of a room from above
  await press(page, '#viewSeg [data-view="plan"]'); await page.waitForTimeout(800);
  await press(page, '#viewSeg [data-view="doll"]'); await page.waitForTimeout(800);
  await snap(page, 'd4_dollhouse_first_floor.jpg');
  await press(page, '#viewSeg [data-view="walk"]');

  // reload: the design is still there
  await page.reload();
  await page.waitForFunction(() => window.__kukade && !document.getElementById('btnStart').disabled, null, { timeout: 600000, polling: 1000 });
  await press(page, '#btnStart');
  // a saved design is drawn without opening the Design panel
  await page.waitForFunction(() => !!window.__kukade.design(), null, { timeout: 120000 }).catch(() => {});
  const shown = await D(page, () => { const dm = window.__kukade.design(); return dm ? { open: dm.isOpen(), vis: dm.skins.all.filter((m) => m.visible).length } : null; });
  check(shown && !shown.open && shown.vis >= 6, `saved finishes show after reloading, without opening Design (${shown?.vis} pieces)`);
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 60000 });
  check(await finishOf(page, 1, 'bed2', 'floor') === 'wood-walnut' && await finishOf(page, 1, 'living', 'floor') === 'tile-statuario-800x1600', 'design is still there after reloading the page');
  check(/Saved in this browser/.test(await page.textContent('#dSaved')), 'panel says the design is saved in this browser');
  check(errors.length === 0, `no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}

// ---------- phone ----------
{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2 });
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 60000 });
  const box = await page.$eval('#designPanel', (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, w: r.width }; });
  check(box.bottom >= 843 && box.h <= 844 * 0.56 && box.w >= 389, `phone: design panel is a bottom sheet (${Math.round(box.h)} px high)`);
  check(!(await page.isVisible('#joy')), 'phone: walking stick hidden while the panel is open');
  await pick(page, '#dRoom', 'bed1'); await press(page, '#dGo'); await page.waitForTimeout(300);
  await press(page, '#dSurf [data-s="floor"]'); await clickSwatch(page, 'wood', 'wood-herringbone-oak', true);
  check(await finishOf(page, 1, 'bed1', 'floor') === 'wood-herringbone-oak', 'phone: tap a swatch puts it on the floor');
  // tap a wall in the 3D view above the sheet
  await D(page, () => { const p = window.__kukade.player; p.yaw = 0; p.pitch = 0.1; });
  const pl = await D(page, () => ({ x: window.__kukade.player.x, z: window.__kukade.player.z }));
  // the sheet covers the lower half of the screen, so aim high on the wall, above the sheet
  let sx, sy;
  for (const h of [2.2, 2.5, 2.8, 3.0]) { [sx, sy] = await toScreen(page, [pl.x, lv(1) + h, 10.60]); if (sy < box.top - 30) break; }
  await page.touchscreen.tap(sx, sy); await page.waitForTimeout(250);
  const ui = await D(page, () => ({ room: window.__kukade.design().ui.room, s: window.__kukade.design().ui.surfaces.join() }));
  check(ui.room === 'bed1' && ui.s === '-z', `phone: tapping a wall in 3D picks it (${ui.room} ${ui.s})`);
  await clickSwatch(page, 'paint', 'ap-7306', true).catch(async () => { await press(page, '#dFamilies [data-fam="Blue"]'); await press(page, '#dGrid [data-fin="ap-7306"]'); });
  await page.screenshot({ path: path.join(out, 'd5_phone_sheet.png') });
  await press(page, '#dCollapse'); await page.waitForTimeout(200);
  const h = await page.$eval('#designPanel', (e) => e.getBoundingClientRect().height);
  check(h < 80 && await page.isVisible('#joy'), `phone: ▾ shrinks the panel to its top bar (${Math.round(h)} px) and the walking stick comes back`);
  await page.screenshot({ path: path.join(out, 'd6_phone_collapsed.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
say(`\n${failures ? failures + ' FAILED' : 'all passed'}`);
fs.writeFileSync(path.join(out, 'design-e2e.log'), log.join('\n') + '\n');
process.exit(failures ? 1 : 0);
