// Phases F, G, H and I in the real app:
// F doors open and shut with E, a shut door blocks you, an open one lets you through;
// G a switch beside each room's door opens its light panel, Off / On / brightness / colour
//   change the real lights; H the automatic day cycle runs and wraps; I TV, fridge, wardrobe,
//   curtains and bedside lamp switch with E or the card, sit and lie down, the furniture card.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseFGHI.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseFGHI'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
const place = (x, z, feet, yaw, pitch = 0) => page.evaluate((a) => { const k = window.__kukade; k.standUp(); Object.assign(k.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }); k.updateWalk(1 / 60); }, { x, z, feet, yaw, pitch });
const step = (secs) => page.evaluate((secs) => { const k = window.__kukade; for (let t = 0; t < secs; t += 1 / 60) { k.updateWalk(1 / 60); k.doors.update(1 / 60); k.interiors().update(1 / 60); } }, secs);
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
const focusLabel = () => page.evaluate(() => window.__kukade.focusTarget()?.label || '');
const waitFocus = (re) => page.waitForFunction((src) => new RegExp(src).test(window.__kukade.focusTarget()?.label || ''), re.source, { timeout: 30000, polling: 200 }).catch(() => {});
async function snap(name) { await page.waitForTimeout(1500); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }
const setTime = (t) => page.evaluate((t) => window.__kukade.setTimeOfDay(t), t);

// ---------------- F: doors ----------------
const doorList = await page.evaluate(() => window.__kukade.doors.doors.map((d, i) => ({ i, name: d.name, level: d.level, x: d.x, z: d.z, y: d.y, open: d.open, leaves: d.leaves.length })));
const count = (f) => doorList.filter(f).length;
check(doorList.length >= 20 && doorList.every((d) => d.open), `F: ${doorList.length} doors, all start open (main ${count((d) => d.name === 'main door')}, bedroom ${count((d) => d.name === 'bedroom door')}, bathroom ${count((d) => d.name === 'bathroom door')}, double ${count((d) => d.name === 'double door')})`);
// A bedroom door on the 1st floor: find a free spot 0.9 m in front of it on either side.
const bd = doorList.find((d) => d.level === 1 && d.name === 'bedroom door');
const sides = await page.evaluate(({ i }) => {
  const k = window.__kukade, d = k.doors.doors[i], c = d.leaves[0].collider;
  const alongX = c.x1 - c.x0 > c.z1 - c.z0; // leaf collider when closed lies across the opening
  const res = [];
  for (const s of [-1, 1]) {
    const x = alongX ? d.x : d.x + s * 0.9, z = alongX ? d.z + s * 0.9 : d.z;
    if (!k.blocked(x, z, d.y)) res.push({ x, z, s, alongX });
  }
  return res;
}, { i: bd.i });
check(sides.length === 2, `F: free floor on both sides of the 1st-floor bedroom door (${sides.length})`);
const A = sides[0], B = sides[1];
await place(A.x, A.z, bd.y, yawTo(A.x, A.z, bd.x, bd.z));
await waitFocus(/Close the bedroom door/);
check(/E · Close the bedroom door/.test(await page.evaluate(() => document.getElementById('act').textContent)), `F: facing the bedroom door shows "${await focusLabel()}"`);
await page.keyboard.press('KeyE');
await step(1.0);
let st = await page.evaluate(({ i }) => { const d = window.__kukade.doors.doors[i]; return { open: d.open, t: d.t, off: d.leaves.map((l) => l.collider.off) }; }, { i: bd.i });
check(!st.open && st.t === 0 && st.off.every((o) => !o), `F: E closes it (open ${st.open}, collider on ${st.off.every((o) => !o)})`);
await snap('f_bedroom_door_closed.jpg');
await page.keyboard.down('KeyW'); await step(2.0); await page.keyboard.up('KeyW');
let p = await page.evaluate(() => ({ x: window.__kukade.player.x, z: window.__kukade.player.z }));
const crossed = (p) => (A.alongX ? Math.sign(p.z - bd.z) : Math.sign(p.x - bd.x)) === B.s;
check(!crossed(p), `F: walking into the shut door stops you (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
await place(A.x, A.z, bd.y, yawTo(A.x, A.z, bd.x, bd.z));
await waitFocus(/Open the bedroom door/);
await page.keyboard.press('KeyE');
await step(1.0);
st = await page.evaluate(({ i }) => window.__kukade.doors.doors[i].open, { i: bd.i });
await page.keyboard.down('KeyW'); await step(2.2); await page.keyboard.up('KeyW');
p = await page.evaluate(() => ({ x: window.__kukade.player.x, z: window.__kukade.player.z }));
check(st && crossed(p), `F: E opens it again and you walk through (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
// Standing in the doorway: the door will not shut on you.
await place(bd.x, bd.z, bd.y, yawTo(A.x, A.z, bd.x, bd.z));
const blockedClose = await page.evaluate(({ i }) => { const k = window.__kukade; const d = k.doors.doors[i]; const t = { label: 'x', action: () => {}, door: d }; k.interact({ label: 'Close', door: d, quiet: true, action: () => k.doors.toggle(d, (c) => { const R = 0.22, P = k.player; const nx = Math.max(c.x0, Math.min(P.x, c.x1)), nz = Math.max(c.z0, Math.min(P.z, c.z1)); return (nx - P.x) ** 2 + (nz - P.z) ** 2 < R * R; }) }); return d.open; }, { i: bd.i });
check(blockedClose, 'F: a door does not close on you while you stand in the doorway');
// The main door.
const md = doorList.find((d) => d.name === 'main door');
check(!!md, `F: main door found on floor ${md?.level} at ${md?.x.toFixed(2)}, ${md?.z.toFixed(2)}`);

// ---------------- G: light switches ----------------
const sw = await page.evaluate(() => window.__kukade.lights.switches.map((s) => ({ level: s.level, room: s.room, x: s.x, z: s.z, y: s.y, nx: s.nx, nz: s.nz })));
const rooms1 = sw.filter((s) => s.level === 1).map((s) => s.room);
check(sw.length >= 18 && rooms1.length >= 6, `G: ${sw.length} switches; 1st floor rooms: ${rooms1.join(', ')}`);
const living = sw.find((s) => s.level === 1 && /Living/.test(s.room)) || sw.find((s) => s.level === 1);
const sx = living.x + living.nx * 0.8, sz = living.z + living.nz * 0.8;
await place(sx, sz, lv(1), yawTo(sx, sz, living.x, living.z), -0.1);
await waitFocus(/Control lights/);
check(/Control lights/.test(await focusLabel()), `G: facing the ${living.room} switch: "${await focusLabel()}"`);
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);
const lp = await page.evaluate(() => ({ shown: !document.getElementById('lightPanel').classList.contains('hidden'), room: document.getElementById('lpRoom').textContent }));
check(lp.shown && lp.room === living.room, `G: E opens the light panel for "${lp.room}"`);
// lights in this room in the point-light pool at night
const poolIn = (room, level) => page.evaluate(({ room, level }) => { const k = window.__kukade; k.assignPool(true); return k.pool().filter((p) => p.intensity > 0 && k.roomAt(p.position.x, p.position.z, k.levelY(level)) === room).map((p) => ({ i: +p.intensity.toFixed(2), c: '#' + p.color.getHexString() })); }, { room, level });
await setTime(21);
const autoNight = await poolIn(living.room, 1);
await page.click('#lightPanel [data-mode="off"]');
const offNight = await poolIn(living.room, 1);
check(autoNight.length > 0 && offNight.length === 0, `G: night, Auto: ${autoNight.length} lights lit in ${living.room}; Off: ${offNight.length}`);
await snap('g_living_off_night.jpg');
await page.click('#lightPanel [data-mode="on"]');
await page.evaluate(() => { const r = document.getElementById('lpBright'); r.value = 0.5; r.dispatchEvent(new Event('input')); });
await page.click('#lightPanel [data-color="cool"]');
const dim = await poolIn(living.room, 1);
await page.evaluate(() => { const r = document.getElementById('lpBright'); r.value = 1.5; r.dispatchEvent(new Event('input')); });
const bright = await poolIn(living.room, 1);
check(dim.length > 0 && bright[0].i > dim[0].i * 2.5 && dim[0].c === '#e4eeff', `G: On + 50% cool: ${JSON.stringify(dim[0])}; 150%: ${JSON.stringify(bright[0])}`);
await snap('g_living_on_cool.jpg');
await setTime(12);
const onDay = await poolIn(living.room, 1);
await page.click('#lightPanel [data-mode="auto"]');
const autoDay = await poolIn(living.room, 1);
check(onDay.length > 0 && autoDay.length === 0, `G: midday, On: ${onDay.length} lit; back to Auto: ${autoDay.length}`);
await page.click('#lpClose');
check(await page.evaluate(() => document.getElementById('lightPanel').classList.contains('hidden')), 'G: Close hides the light panel');
await page.evaluate((r) => window.__kukade.lights.set(1, r, { bright: 1, color: 'warm' }), living.room);

// ---------------- H: day / night ----------------
const chips = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].map((b) => b.textContent.trim()));
check(chips.some((c) => /Evening/.test(c)), `H: time chips: ${chips.join(', ')}`);
await setTime(17.0);
const h1 = await page.evaluate(() => { const k = window.__kukade; const c = document.getElementById('dayCycle'); c.checked = true; document.getElementById('dayRate').value = '8'; k.stepDayCycle(1.2); return k.state.time; });
check(Math.abs(h1 - (17 + 1.2 / 8)) < 0.01, `H: day cycle at 8 s per hour: 1.2 s moves 17:00 to ${h1.toFixed(3)} h (label ${await page.evaluate(() => document.getElementById('timeLbl').textContent)})`);
await setTime(21.95);
const h2 = await page.evaluate(() => { window.__kukade.stepDayCycle(1.2); return window.__kukade.state.time; });
check(h2 === 6, `H: after 22:00 the cycle wraps to the morning (${h2})`);
const sunNight = await page.evaluate(() => { const k = window.__kukade; k.setTimeOfDay(21); const n = k.lampsOn(); k.setTimeOfDay(13); return { n, d: k.lampsOn() }; });
check(sunNight.n && !sunNight.d, `H: lamps come on at night (${sunNight.n}) and are off at 13:00 (${sunNight.d})`);
await page.evaluate(() => { const c = document.getElementById('dayCycle'); c.checked = false; });

// ---------------- I: room interactions ----------------
const items = await page.evaluate(() => window.__kukade.interiors().items.filter((it) => it.level === 1).map((it, i) => ({ kind: it.kind, name: it.h.name, room: it.room, cx: it.cx, cz: it.cz, nx: it.h.nx, nz: it.h.nz, x0: it.h.x0, x1: it.h.x1, z0: it.h.z0, z1: it.h.z1, lamp: !!it.lamp })));
const kinds = [...new Set(items.map((i) => i.kind))].sort();
check(['bed', 'curtain', 'fridge', 'side', 'sofa', 'tv', 'wardrobe'].every((k) => kinds.includes(k)), `I: 1st floor has ${items.length} usable pieces: ${kinds.join(', ')}`);
const itemIdx = (pred) => page.evaluate((src) => { const f = new Function('it', 'return ' + src); return window.__kukade.interiors().items.findIndex((it) => it.level === 1 && f(it)); }, pred);
async function stand(kind, extra = 'true') {
  const i = await itemIdx(`it.kind === '${kind}' && (${extra})`);
  const it = await page.evaluate((i) => { const it = window.__kukade.interiors().items[i]; return { cx: it.cx, cz: it.cz, nx: it.h.nx, nz: it.h.nz, x0: it.h.x0, x1: it.h.x1, z0: it.h.z0, z1: it.h.z1, name: it.h.name }; }, i);
  const spot = await page.evaluate(({ it, y }) => {
    const k = window.__kukade;
    for (const d of [1.0, 0.85, 0.7, 0.55, 0.45]) for (const off of [0, 0.3, -0.3, 0.6, -0.6]) {
      const ex = Math.abs(it.nx) > 0.5 ? (it.nx > 0 ? it.x1 : it.x0) : it.cx, ez = Math.abs(it.nz) > 0.5 ? (it.nz > 0 ? it.z1 : it.z0) : it.cz;
      const x = ex + it.nx * d + it.nz * off, z = ez + it.nz * d - it.nx * off;
      if (!k.blocked(x, z, y)) return { x, z };
    }
    return null;
  }, { it, y: lv(1) });
  if (spot) await place(spot.x, spot.z, lv(1), yawTo(spot.x, spot.z, it.cx, it.cz), -0.15);
  return { i, it, spot };
}
const itState = (i) => page.evaluate((i) => { const it = window.__kukade.interiors().items[i]; return { on: it.on, t: it.t, screen: it.screen?.visible, hinge: it.hinge?.rotation.y, leaves: it.leaves?.map((l) => +l.hinge.rotation.y.toFixed(2)), stacks: it.stacks?.map((s) => +(s.scale.x * s.scale.z).toFixed(2)), glow: it.glow?.visible }; }, i);
const panel = () => page.evaluate(() => ({ shown: !document.getElementById('infoPanel').classList.contains('hidden'), name: document.getElementById('infoName').textContent, room: document.getElementById('infoRoom').textContent, size: document.getElementById('infoSize').textContent, mat: document.getElementById('infoMat').textContent, acts: [...document.querySelectorAll('#infoActs button')].map((b) => b.textContent) }));
// TV with a real E press
let s = await stand('tv');
await waitFocus(/TV/);
check(/Turn TV on/.test(await focusLabel()), `I: in front of the TV: "${await focusLabel()}"`);
await page.keyboard.press('KeyE'); await step(0.5);
let r = await itState(s.i); let pc = await panel();
check(r.on && r.screen && pc.shown && /TV/.test(pc.name), `I: E turns the TV on (screen ${r.screen}); card "${pc.name}" · ${pc.room} · ${pc.size} · ${pc.mat}`);
await snap('i_tv_on.jpg');
await page.screenshot({ path: path.join(out, 'i_tv_card.png') });
await page.keyboard.press('KeyE'); await step(0.3);
r = await itState(s.i);
check(!r.on && !r.screen, 'I: E again turns it off');
// Fridge
s = await stand('fridge');
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(1.0);
r = await itState(s.i);
check(r.on && Math.abs(r.hinge) > 1.5, `I: fridge door opens (hinge ${r.hinge.toFixed(2)} rad), lit inside`);
await snap('i_fridge_open.jpg');
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(1.0);
r = await itState(s.i); check(!r.on && Math.abs(r.hinge) < 0.01, 'I: fridge door closes');
// Wardrobe with E
s = await stand('wardrobe');
await waitFocus(/wardrobe/i);
const wl = await focusLabel();
await page.keyboard.press('KeyE'); await step(1.0);
r = await itState(s.i);
check(/Open the wardrobe/.test(wl) && r.on && r.leaves.every((a) => Math.abs(a) > 1.5), `I: "${wl}" → leaves ${r.leaves.join(', ')} rad`);
await snap('i_wardrobe_open.jpg');
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(1.0);
// Curtains
s = await stand('curtain');
const c0 = await itState(s.i);
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(1.0);
r = await itState(s.i);
check(c0.stacks.length === 2 && r.on && r.stacks.every((v, j) => v > c0.stacks[j] * 1.5), `I: curtains close (stack stretch ${c0.stacks.join(',')} → ${r.stacks.join(',')})`);
await snap('i_curtains_closed.jpg');
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(1.0);
r = await itState(s.i); check(r.stacks.every((v, j) => Math.abs(v - c0.stacks[j]) < 0.01), 'I: curtains open again');
// Bedside lamp at daytime: turns on a real light
await setTime(13);
s = await stand('side', 'it.lamp');
const lampBefore = await page.evaluate((i) => { const k = window.__kukade, it = k.interiors().items[i]; k.assignPool(true); return k.pool().some((p) => p.intensity > 0 && Math.hypot(p.position.x - it.lamp.x, p.position.z - it.lamp.z) < 0.05); }, s.i);
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(0.3);
const lampAfter = await page.evaluate((i) => { const k = window.__kukade, it = k.interiors().items[i]; return { glow: it.glow.visible, pool: k.pool().some((p) => p.intensity > 0 && Math.hypot(p.position.x - it.lamp.x, p.position.z - it.lamp.z) < 0.05) }; }, s.i);
check(!lampBefore && lampAfter.glow && lampAfter.pool, `I: bedside lamp on at 13:00: glow ${lampAfter.glow}, real light ${lampAfter.pool}`);
await snap('i_bedside_lamp.jpg');
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'toggle'), s.i); await step(0.3);
// Sit on the sofa, stand up by moving
s = await stand('sofa');
const eye0 = await page.evaluate(() => window.__kukade.camera.position.y);
await page.evaluate((i) => window.__kukade.useItem(window.__kukade.interiors().items[i], 'sit'), s.i); await step(0.2);
const sit = await page.evaluate(() => ({ y: window.__kukade.camera.position.y, pose: window.__kukade.player.pose?.kind }));
check(sit.pose === 'sit' && eye0 - sit.y > 0.35, `I: sit on the sofa: eye ${eye0.toFixed(2)} → ${sit.y.toFixed(2)} m`);
await snap('i_sitting_sofa.jpg');
pc = await panel();
check(pc.acts.includes('Stand up'), `I: card while sitting: ${pc.acts.join(', ')}`);
await page.keyboard.down('KeyW'); await step(0.3); await page.keyboard.up('KeyW');
const up = await page.evaluate(() => ({ pose: window.__kukade.player.pose, y: window.__kukade.camera.position.y }));
check(!up.pose && Math.abs(up.y - eye0) < 0.1, `I: pressing W stands you up (eye ${up.y.toFixed(2)} m)`);
// Lie on the bed
s = await stand('bed');
pc = await (async () => { await page.evaluate((i) => window.__kukade.openInfo(window.__kukade.interiors().items[i]), s.i); return panel(); })();
check(pc.acts.includes('Lie down') && pc.acts.includes('Sit on the bed'), `I: bed card: ${pc.name} · ${pc.size} · actions ${pc.acts.join(', ')}`);
await page.click('#infoActs button:first-child'); await step(0.2);
const lie = await page.evaluate(() => ({ pose: window.__kukade.player.pose?.kind, y: window.__kukade.camera.position.y, pitch: window.__kukade.player.pitch }));
check(lie.pose === 'lie' && lie.pitch > 1, `I: lie down: eye ${lie.y.toFixed(2)} m, looking up`);
await snap('i_lying_bed.jpg');
await page.evaluate(() => window.__kukade.standUp());
// Inspection card for an info-only piece
const info = items.find((i) => i.kind === 'info');
if (info) {
  const { i } = await stand('info');
  await page.evaluate((i) => window.__kukade.openInfo(window.__kukade.interiors().items[i]), i);
  pc = await panel();
  check(pc.shown && pc.size.includes('×') && pc.mat.length > 2, `I: inspect "${pc.name}": ${pc.size}, ${pc.mat}`);
  await page.click('#infoClose');
}
// Other floors and the theme switch rebuild the overlays.
const per = await page.evaluate(() => [1, 2, 3].map((n) => window.__kukade.interiors().items.filter((it) => it.level === n).length));
check(per[0] === per[1] && per[1] === per[2] && per[0] > 10, `I: same pieces in every flat: ${per.join(', ')}`);

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, 'phaseFGHI-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
