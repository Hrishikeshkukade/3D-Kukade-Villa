// Phase E browser checks: the family in the real app. Placement (free floor, right floor),
// who is visible where, your own character only outside first person, talking with a real E
// press (they turn, panel with their role and line), walking away ends it, collision,
// the "Show family members" switch. Screenshots of every person.
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseE.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseE'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720 });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
const place = (x, z, feet, yaw, pitch = 0) => page.evaluate((a) => Object.assign(window.__kukade.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }), { x, z, feet, yaw, pitch });
const step = (secs) => page.evaluate((secs) => { const k = window.__kukade; for (let t = 0; t < secs; t += 1 / 60) { k.updateWalk(1 / 60); k.family.update(1 / 60, { viewer: k.camera.position, mode: 'walk', floor: Math.round((k.player.feet - 4.05) / 3.3) + 1 }); } }, secs);
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
const visibleIds = () => page.evaluate(() => window.__kukade.family.people.filter((p) => { let o = p.rig.root; while (o) { if (!o.visible) return false; o = o.parent; } return true; }).map((p) => p.id));
async function snap(name) { await page.waitForTimeout(1500); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }

const members = await page.evaluate(() => window.__kukade.family.people.map((p) => ({ id: p.id, role: p.role, floor: p.floor, at: p.at, pose: p.pose, self: !!p.self, face: p.face })));
check(members.filter((m) => !m.self).length === 9, `9 family members: ${members.filter((m) => !m.self).map((m) => `${m.role} (${m.floor})`).join(', ')}`);
const byFloor = (f) => members.filter((m) => m.floor === f && !m.self).map((m) => m.role).sort().join(', ');
check(byFloor(1) === 'Dad, Mom', `1st floor: ${byFloor(1)}`);
check(byFloor(2) === 'Aunty, Brother, Sister, Uncle', `2nd floor: ${byFloor(2)}`);
check(byFloor(3) === 'Aunty, Little Sister, Uncle', `3rd floor: ${byFloor(3)}`);

// Placement: standing people on free floor (no furniture or wall inside them), on their floor level.
for (const m of members.filter((m) => m.pose === 'stand')) {
  const r = await page.evaluate(({ m, y }) => { const k = window.__kukade; const cs = k.colliders().filter((c) => !c.family && !c.off && !(c.y1 < y + 0.35 || c.y0 > y + 1.75) && (Math.max(c.x0, Math.min(m.at[0], c.x1)) - m.at[0]) ** 2 + (Math.max(c.z0, Math.min(m.at[1], c.z1)) - m.at[1]) ** 2 < 0.2 * 0.2); return { hits: cs.length, floor: k.groundHeight(m.at[0], m.at[1], y) }; }, { m, y: lv(m.floor) });
  check(r.hits === 0 && Math.abs(r.floor - lv(m.floor)) < 0.01, `${m.role} (${m.floor}) stands on clear floor at ${m.at.join(', ')} (floor ${r.floor?.toFixed(2)}, overlaps ${r.hits})`);
}

// Visibility: walking on a floor shows only that floor's family; your own character is hidden.
for (const f of [1, 2, 3]) {
  await place(10.25, 6.6, lv(f), 0);
  await page.waitForTimeout(1500);
  const v = await visibleIds();
  const want = members.filter((m) => m.floor === f && !m.self).map((m) => m.id).sort();
  check(JSON.stringify(v.sort()) === JSON.stringify(want), `walking on floor ${f}: visible ${v.join(', ')}`);
}

// Screenshots of each person from 1.6 m in front of them.
for (const m of members.filter((m) => !m.self)) {
  const d = 1.7, fx = m.face[0] / Math.hypot(...m.face), fz = m.face[1] / Math.hypot(...m.face);
  let x = m.at[0] + fx * d, z = m.at[1] + fz * d;
  const ok = await page.evaluate(({ x, z, y }) => !window.__kukade.blocked(x, z, y), { x, z, y: lv(m.floor) });
  if (!ok) { x = m.at[0] + fx * 1.1; z = m.at[1] + fz * 1.1; }
  await place(x, z, lv(m.floor), yawTo(x, z, m.at[0], m.at[1]), m.pose === 'sit' ? -0.25 : -0.12);
  await snap(`e_${m.id}.jpg`);
}

// Talk to Mom with a real E press: prompt, panel, she turns to you; walk away ends it.
const mom = members.find((m) => m.id === 'mom1');
await place(mom.at[0] + 0.3, mom.at[1] + 1.3, lv(1), yawTo(mom.at[0] + 0.3, mom.at[1] + 1.3, mom.at[0], mom.at[1]));
await page.waitForFunction(() => window.__kukade.focusTarget()?.person, null, { timeout: 30000, polling: 200 }).catch(() => {});
const prompt = await page.evaluate(() => document.getElementById('act').textContent);
check(/E · Talk to Mom/.test(prompt), `in front of Mom: prompt "${prompt}"`);
const yaw0 = await page.evaluate(() => window.__kukade.family.people.find((p) => p.id === 'mom1').rig.root.rotation.y);
await page.keyboard.press('KeyE');
await step(1.5);
await page.waitForTimeout(1200);
const panel = await page.evaluate(() => ({ shown: !document.getElementById('talkPanel').classList.contains('hidden'), role: document.getElementById('talkRole').textContent, where: document.getElementById('talkWhere').textContent, line: document.getElementById('talkLine').textContent }));
const yaw1 = await page.evaluate(() => window.__kukade.family.people.find((p) => p.id === 'mom1').rig.root.rotation.y);
check(panel.shown && panel.role === 'Mom' && /tea/i.test(panel.line), `E: talk panel "${panel.role} · ${panel.where}: ${panel.line}"`);
check(Math.abs(yaw1 - yaw0) > 0.5, `Mom turned to face you (${yaw0.toFixed(2)} → ${yaw1.toFixed(2)} rad)`);
await snap('e_talk_mom.jpg');
await page.screenshot({ path: path.join(out, 'e_talk_mom_panel.png') });
await place(mom.at[0] - 1.5, mom.at[1] + 3.5, lv(1), 0);
await page.waitForTimeout(1500);
check(await page.evaluate(() => document.getElementById('talkPanel').classList.contains('hidden')), 'walked away: the conversation ends');

// Talk to every other member (prompt names the role, panel opens with a line).
for (const m of members.filter((m) => !m.self && m.id !== 'mom1')) {
  const fx = m.face[0] / Math.hypot(...m.face), fz = m.face[1] / Math.hypot(...m.face);
  let x = m.at[0] + fx * 1.2, z = m.at[1] + fz * 1.2;
  if (await page.evaluate(({ x, z, y }) => window.__kukade.blocked(x, z, y), { x, z, y: lv(m.floor) })) { x = m.at[0] + fx * 0.9; z = m.at[1] + fz * 0.9; }
  await place(x, z, lv(m.floor), yawTo(x, z, m.at[0], m.at[1]));
  await page.waitForFunction((id) => window.__kukade.focusTarget()?.person?.id === id, m.id, { timeout: 30000, polling: 200 }).catch(() => {});
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  const p = await page.evaluate(() => ({ shown: !document.getElementById('talkPanel').classList.contains('hidden'), role: document.getElementById('talkRole').textContent, line: document.getElementById('talkLine').textContent }));
  check(p.shown && p.role === m.role && p.line.length > 10, `${m.role} (floor ${m.floor}): ${p.line}`);
  await page.click('#talkClose');
}

// Collision: walking into standing Mom stops you.
await place(mom.at[0], mom.at[1] + 1.2, lv(1), 0);
await page.keyboard.down('KeyW'); await step(2.5); await page.keyboard.up('KeyW');
const pm = await page.evaluate(() => ({ x: window.__kukade.player.x, z: window.__kukade.player.z }));
check(pm.z - mom.at[1] > 0.4, `walked straight at Mom: stopped ${(pm.z - mom.at[1]).toFixed(2)} m from her`);

// Your own character: hidden while you walk, shown on the 1st floor in the Dollhouse.
await page.evaluate(() => window.__kukade.setView('doll'));
await page.waitForTimeout(2500);
let v = await visibleIds();
check(v.includes('me1'), `Dollhouse view: your character is shown on the 1st floor (${v.join(', ')})`);
await page.evaluate(() => { window.__kukade.state.debugCam = { pos: [6.0, 8.2, -1.5], tgt: [4.0, 4.6, 3.8] }; });
await snap('e_dollhouse_with_you.jpg');
await page.evaluate(() => { window.__kukade.state.debugCam = null; window.__kukade.setView('walk'); });
await place(4.05, 5.6, lv(1), 0);
await page.waitForTimeout(1500);
v = await visibleIds();
check(!v.includes('me1'), 'back in Walk view: your character is hidden (you are the camera)');

// Settings switch.
await page.evaluate(() => { const el = document.getElementById('showFamily'); el.checked = false; el.dispatchEvent(new Event('change')); });
await page.waitForTimeout(1500);
v = await visibleIds();
const offC = await page.evaluate(() => window.__kukade.family.colliders.every((c) => c.off));
check(v.length === 0 && offC, `Show family members off: nobody shown, no collision (${v.length})`);
await page.evaluate(() => { const el = document.getElementById('showFamily'); el.checked = true; el.dispatchEvent(new Event('change')); });

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, 'phaseE-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
