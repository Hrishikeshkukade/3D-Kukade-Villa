// Design mode steps 6 and 7 in the real app: a second look copied from the first, changing it,
// flipping between the two (the 3D view follows), the differences listed, renaming and deleting,
// then the shopping list (paint litres, tiles, furniture), prices and total, and the CSV download.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/looks.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/design2'));
fs.mkdirSync(out, { recursive: true });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const D = (page, fn, arg) => page.evaluate(fn, arg);
const press = (page, sel) => page.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); e.click(); });
const pick = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const active = (page) => D(page, () => { const d = window.__kukade.design().design; return { id: d.active, name: d.looks[d.active].name, n: Object.keys(d.looks).length }; });
const floorFin = (page) => D(page, () => { const d = window.__kukade.design().design; return d.looks[d.active].floors[1]['living:floor'] || null; });
// the colour actually drawn on the living floor skin
const drawn = (page) => D(page, () => { window.__kukade.design().skins.highlight(null); const m = window.__kukade.design().skins.all.find((o) => o.userData.design?.floor === 1 && o.userData.design.room === 'living' && o.userData.design.surface === 'floor'); return m && m.visible ? m.material.userData.designFinish : null; });

{
  const { page, errors, close } = await openApp({ width: 1280, height: 720 });
  say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
  await page.evaluate(() => localStorage.removeItem('kukade-design-v1'));
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  // look 1: marble floor, cotton wool walls in the living room
  await pick(page, '#dRoom', 'living');
  await press(page, '#dSurf [data-s="floor"]'); await press(page, '#dKinds [data-k="tile"]'); await press(page, '#dGrid [data-fin="tile-statuario-800x1600"]');
  await press(page, '#dSurf [data-s="*walls"]'); await press(page, '#dKinds [data-k="paint"]');
  await page.$eval('#dSearch', (e) => { e.value = 'L104'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await press(page, '#dGrid [data-fin="ap-l104"]');
  const m1 = await drawn(page);
  check((await page.$$eval('#dLook option', (o) => o.length)) === 1, 'one look to start with');
  await press(page, '#dLookNew');
  let a = await active(page);
  check(a.n === 2 && a.name === 'Look 2' && (await floorFin(page)) === 'tile-statuario-800x1600', `“New look” copies the current one (${a.name})`);
  await press(page, '#dSurf [data-s="floor"]'); await press(page, '#dKinds [data-k="wood"]'); await press(page, '#dGrid [data-fin="wood-teak"]');
  const m2 = await drawn(page);
  check((await floorFin(page)) === 'wood-teak' && m2 !== m1, 'changing look 2 changes the 3D floor');
  check(/Living Room/.test(await page.textContent('#dLookInfo')), `differences listed: ${await page.textContent('#dLookInfo')}`);
  await press(page, '#dLookFlip');
  a = await active(page);
  check(a.name === 'My design' && (await floorFin(page)) === 'tile-statuario-800x1600' && (await drawn(page)) === m1, '⇄ flips back to the first look, and the 3D view follows');
  await press(page, '#dLookFlip');
  check((await active(page)).name === 'Look 2' && (await floorFin(page)) === 'wood-teak', '⇄ again shows look 2');
  await press(page, '#dLookRename'); await page.$eval('#dLookName', (e) => { e.value = 'Teak living'; }); await press(page, '#dLookRename');
  check((await active(page)).name === 'Teak living', 'look renamed');

  // shopping list for the teak look: add a 2nd bedroom paint and a sofa
  await pick(page, '#dRoom', 'bed2');
  await press(page, '#dSurf [data-s="*walls"]'); await press(page, '#dKinds [data-k="paint"]');
  await page.$eval('#dSearch', (e) => { e.value = '7306'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await press(page, '#dGrid [data-fin="ap-7306"]');
  await press(page, '#dMode [data-m="furn"]'); await pick(page, '#dRoom', 'living');
  await press(page, '#dCats [data-cat="living"]'); await press(page, '#dItems [data-add="sofa3"]'); await page.waitForTimeout(200);
  await press(page, '#dMode [data-m="list"]');
  check(await page.isVisible('#dShopSec') && !(await page.isVisible('#dRoom')), 'Shopping list tab opens');
  const lines = await D(page, () => window.__kukade.design().shop.lines());
  const get = (k) => lines.find((l) => l.key === k);
  const L104 = get('fin:ap-l104'), teak = get('fin:wood-teak'), sofa = lines.find((l) => l.key.startsWith('item:sofa3'));
  check(L104 && L104.unit === 'L' && L104.qty >= 3 && L104.qty <= 6, `paint for the living walls: ${L104?.qty} L (${L104?.detail})`);
  check(teak && Math.abs(teak.qty - 6.95 * 4.05 * 1.1) < 0.05, `teak floor: ${teak?.qty} m² (${teak?.detail})`);
  check(!get('fin:tile-statuario-800x1600'), 'the marble of the other look is not on this list');
  check(sofa && sofa.qty === 1, `sofa listed: ${sofa?.detail}`);
  // prices
  await page.$eval('#dList [data-price="fin:ap-l104"]', (e) => { e.value = '520'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.$eval(`#dList [data-price="${sofa.key}"]`, (e) => { e.value = '45000'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  const want = 520 * L104.qty + 45000;
  const bt = await page.textContent('#dBudget');
  check(bt.replace(/[^\d]/g, '').startsWith(String(want)) && /2 of \d+ lines/.test(bt), `total of the priced lines: ${bt.slice(0, 80)}`);
  // CSV
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), press(page, '#dListCSV')]);
  const f = path.join(out, 'shopping-list.csv'); await dl.saveAs(f);
  const csv = fs.readFileSync(f, 'utf8');
  check(/Total of priced lines/.test(csv) && csv.includes('"520"') && /Teak/.test(csv), `CSV downloaded (${csv.split('\n').length} rows)`);
  await page.screenshot({ path: path.join(out, 'k1_shopping_list.png') });
  // print / save as PDF: the report is built into #printRoot and the print screen opens
  await D(page, () => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await press(page, '#dPrint2'); await page.waitForFunction(() => window.__printed > 0, null, { timeout: 30000 }).catch(() => {});
  const rep = await D(page, () => ({ n: window.__printed, cls: document.body.classList.contains('printing'), html: document.getElementById('printRoot').innerHTML }));
  check(rep.n === 1 && rep.cls && /Living Room/.test(rep.html) && /<svg/.test(rep.html) && /Shopping list/.test(rep.html) && /Teak/.test(rep.html), `Print / save as PDF builds the report (${Math.round(rep.html.length / 1024)} kB: room plans, finishes, list)`);
  await page.emulateMedia({ media: 'print' }); await page.screenshot({ path: path.join(out, 'k3_print_preview.png'), fullPage: false }); await page.emulateMedia({ media: 'screen' });
  await D(page, () => window.dispatchEvent(new Event('afterprint')));
  check(!(await D(page, () => document.body.classList.contains('printing'))), 'the page goes back to normal after printing');
  // delete look 2 with two taps
  await page.$eval('#dLookDel', (e) => { e.click(); e.click(); });
  a = await active(page);
  check(a.n === 1 && a.name === 'My design', 'look deleted with two taps');
  await press(page, '#dUndo');
  check((await active(page)).n === 2, 'Undo brings the deleted look back');
  await page.waitForTimeout(600);
  const saved = await D(page, () => { const d = JSON.parse(localStorage.getItem('kukade-design-v1')); return { n: Object.keys(d.looks).length, p: d.prices?.['fin:ap-l104'] }; });
  check(saved.n === 2 && saved.p === 520, 'looks and prices are saved in this browser');
  check(errors.length === 0, `no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
{
  const { page, errors, close } = await openApp({ width: 390, height: 844, mobile: true, scale: 2 });
  await press(page, '#btnDesign');
  await page.waitForFunction(() => window.__kukade.design()?.isOpen(), null, { timeout: 120000 });
  await press(page, '#dMode [data-m="list"]');
  const fits = await page.$eval('#designPanel', (e) => e.querySelector('.d-body').scrollWidth <= e.clientWidth + 1);
  const tabs = await page.$$eval('#dMode button', (b) => b.map((x) => x.getBoundingClientRect().height));
  check(fits && Math.max(...tabs) < 60, `phone: tabs and list fit the screen (tab height ${Math.round(Math.max(...tabs))} px)`);
  await page.screenshot({ path: path.join(out, 'k2_phone_list.png') });
  check(errors.length === 0, `phone: no page errors (${errors.length}) ${errors.slice(0, 3).join(' | ')}`);
  await close();
}
fs.writeFileSync(path.join(out, 'looks-e2e.log'), log.join('\n') + '\n');
say(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
