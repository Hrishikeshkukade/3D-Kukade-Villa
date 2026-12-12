// Phases J, K and L in the real app:
// J conversations with choices (click and keys), family members walking up to you on their own
//   (straight, never through furniture), going back home, a seated person calling out,
//   footsteps, volume and mute;
// K rain and clouds, rain hidden indoors, the lift mirror (only inside the car), screenshot mode
//   (P, presets, Save picture downloads a PNG, Esc leaves);
// L control panel tabs: Lift call buttons, Family list with Go to, Rooms lights and doors,
//   Sound & view (volume, interface size, reduced motion).
// Usage: CHROME_PATH=/opt/pw-browsers/chromium node test/e2e/phaseJKL.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { openApp, root } from './harness.mjs';

const out = path.resolve(process.argv[2] || path.join(root, 'docs/screenshots/phaseJKL'));
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openApp({ width: 1280, height: 720, familyLife: true });
const log = []; const say = (s) => { console.log(s); log.push(s); };
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; say(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const lv = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
say(`version: ${await page.evaluate(() => document.getElementById('build').textContent)}`);
const place = (x, z, feet, yaw, pitch = 0) => page.evaluate((a) => { const k = window.__kukade; k.standUp(); Object.assign(k.player, { x: a.x, z: a.z, feet: a.feet, targetFeet: a.feet, yaw: a.yaw, pitch: a.pitch, vx: 0, vz: 0 }); k.updateWalk(1 / 60); }, { x, z, feet, yaw, pitch });
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function snap(name) { await page.waitForTimeout(1500); const url = await page.evaluate(() => window.__kukade.snap()); fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64')); }
const talkUI = () => page.evaluate(() => ({ shown: !document.getElementById('talkPanel').classList.contains('hidden'), came: document.getElementById('talkPanel').classList.contains('came'), role: document.getElementById('talkRole').textContent, line: document.getElementById('talkLine').textContent, you: document.getElementById('talkYou').textContent, choices: [...document.querySelectorAll('#talkChoices button')].map((b) => b.textContent) }));
// step the walker and the family together; returns the path of one person
const tick = (secs, id) => page.evaluate(({ secs, id }) => {
  const k = window.__kukade, P = id && k.family.people.find((p) => p.id === id), track = [];
  for (let t = 0; t < secs; t += 1 / 30) { k.updateWalk(1 / 30); k.familyTick(1 / 30); if (P) { const [x, z] = k.family.where(P); track.push({ x, z, mode: P.mode, hit: k.blocked(x, z, P.y, true, 0.2) }); } }
  return track;
}, { secs, id });

// ---------------- J ----------------
await page.evaluate(() => window.__kukade.family.setApproach(false));
const mom = await page.evaluate(() => { const p = window.__kukade.family.people.find((p) => p.id === 'mom1'); return { at: p.at, y: p.y }; });
await place(mom.at[0] + 0.3, mom.at[1] + 1.3, lv(1), yawTo(mom.at[0] + 0.3, mom.at[1] + 1.3, mom.at[0], mom.at[1]));
await page.waitForFunction(() => window.__kukade.focusTarget()?.person, null, { timeout: 30000, polling: 200 }).catch(() => {});
await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
let t = await talkUI();
check(t.shown && t.choices.length === 3, `J: Mom: "${t.line}" · choices: ${t.choices.join(' | ')}`);
await page.click('#talkChoices button:nth-child(1)'); await page.waitForTimeout(200);
t = await talkUI();
check(/Ginger tea/i.test(t.line) && /You: Yes please/.test(t.you), `J: choice 1 → ${t.you} → ${t.line}`);
await page.keyboard.press('Digit3'); await page.waitForTimeout(200);
t = await talkUI();
check(/Dal, rice/i.test(t.line), `J: key 3 → ${t.line}`);
await page.screenshot({ path: path.join(out, 'j_talk_choices.png') });
await page.click('#talkClose');
// Every member has three choices with answers
const allChats = await page.evaluate(() => { const k = window.__kukade; return k.family.people.filter((p) => !p.self).map((p) => { const r = k.family.talk(p, null, { initiated: true }); const a = [0, 1, 2].map((i) => k.family.reply(p, i)?.line || ''); k.family.endTalk(p); return { role: p.role, hello: r.line, n: r.choices.length, ok: a.every((l) => l.length > 10) }; }); });
check(allChats.every((c) => c.n === 3 && c.ok && c.hello.length > 10), `J: all ${allChats.length} members have 3 choices with answers (${allChats.map((c) => c.role).join(', ')})`);
await page.evaluate(() => window.__kukade.family.reset());

// Brother (2nd floor) walks up to you
await page.evaluate(() => window.__kukade.family.setApproach(true));
const br = await page.evaluate(() => { const p = window.__kukade.family.people.find((p) => p.id === 'brother2'); return { at: p.at, y: p.y }; });
// a free spot about 3.5 m away with a clear straight line
const spot = await page.evaluate(({ br }) => {
  const k = window.__kukade;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) for (const d of [3.5, 3.0, 4.0, 2.6]) {
    const x = br.at[0] + Math.cos(a) * d, z = br.at[1] + Math.sin(a) * d;
    if (k.blocked(x, z, br.y) || Math.abs((k.groundHeight(x, z, br.y) ?? -9) - br.y) > 0.05) continue;
    let ok = true; for (let i = 1; i < 20; i++) { const u = i / 20; if (k.blocked(br.at[0] + (x - br.at[0]) * u, br.at[1] + (z - br.at[1]) * u, br.y, true, 0.25)) { ok = false; break; } }
    if (ok) return { x, z, d };
  }
  return null;
}, { br });
check(!!spot, `J: test spot ${spot ? spot.d + ' m from Brother' : 'not found'}`);
await place(spot.x, spot.z, lv(2), yawTo(spot.x, spot.z, br.at[0], br.at[1]) + 1.2);
let track = await tick(12, 'brother2');
const cameAt = track.findIndex((s) => s.mode === 'came');
const endPos = track[track.length - 1];
const dist = Math.hypot(endPos.x - spot.x, endPos.z - spot.z);
t = await talkUI();
check(track.some((s) => s.mode === 'toYou') && cameAt > 0 && dist < 1.5, `J: Brother walked up to you on his own (${(cameAt / 30).toFixed(1)} s, stopped ${dist.toFixed(2)} m away)`);
check(track.every((s) => !s.hit), `J: his path never went through furniture or walls (${track.length} steps checked)`);
check(t.shown && t.came && t.role === 'Brother' && /find you/.test(t.line), `J: he starts the conversation: "${t.line}"`);
await page.evaluate(() => { const k = window.__kukade, p = k.family.people.find((p) => p.id === 'brother2'); const [x, z] = k.family.where(p); k.player.yaw = Math.atan2(-(x - k.player.x), -(z - k.player.z)); k.player.pitch = -0.1; k.updateWalk(1 / 60); });
await snap('j_brother_came.jpg');
const greets = await page.evaluate(() => window.__kukade.sfx.stats.greets);
check(greets >= 1, `J: a soft "hey" sound plays when someone comes to you (${greets})`);
// walk away: conversation ends, he goes home
await place(spot.x + (spot.x - br.at[0]) * 0.0, spot.z, lv(2), 0);
await page.evaluate(() => window.__kukade.closeTalk());
track = await tick(14, 'brother2');
const back = await page.evaluate(() => { const k = window.__kukade, p = k.family.people.find((p) => p.id === 'brother2'); const [x, z] = k.family.where(p); return { d: Math.hypot(x - p.at[0], z - p.at[1]), mode: p.mode }; });
check(back.d < 0.05 && back.mode === 'home', `J: after the chat he walks back to his spot (${back.d.toFixed(3)} m, ${back.mode})`);
// cooldown: he does not come again straight away
track = await tick(6, 'brother2');
check(!track.some((s) => s.mode === 'toYou'), 'J: he does not come again straight away (cool-down)');
// Dad (seated) calls out when you come near
await page.evaluate(() => window.__kukade.closeTalk());
const dad = await page.evaluate(() => { const p = window.__kukade.family.people.find((p) => p.id === 'dad1'); return { at: p.at }; });
await place(dad.at[0] + 0.6, dad.at[1] + 2.3, lv(1), yawTo(dad.at[0] + 0.6, dad.at[1] + 2.3, dad.at[0], dad.at[1]));
await tick(7);
t = await talkUI();
check(t.shown && t.came && t.role === 'Dad', `J: seated Dad calls you over: "${t.line}"`);
await page.evaluate(() => window.__kukade.closeTalk());
// Footsteps while you walk
const s0 = await page.evaluate(() => window.__kukade.sfx.stats.steps);
await place(6.8, 5.2, lv(1), 0.9);
await page.evaluate(() => window.__kukade.family.setApproach(false));
await page.keyboard.down('KeyW'); await tick(2.0); await page.keyboard.up('KeyW');
const s1 = await page.evaluate(() => window.__kukade.sfx.stats.steps);
check(s1 - s0 >= 2, `J: footsteps while walking (${s1 - s0} in 2 s)`);

// ---------------- L (control panel) ----------------
await page.evaluate(() => window.__kukade.showSettings(true));
const tabs = await page.evaluate(() => [...document.querySelectorAll('#ptabs button')].map((b) => b.dataset.tab));
const tabCheck = [];
for (const tb of tabs) {
  await page.click(`#ptabs button[data-tab="${tb}"]`);
  tabCheck.push(await page.evaluate((tb) => [...document.querySelectorAll('#panel .ptab')].every((s) => (s.dataset.tab === tb) === !s.classList.contains('hidden')), tb));
  await page.screenshot({ path: path.join(out, `l_tab_${tb}.png`), clip: { x: 0, y: 0, width: 360, height: 720 } });
}
check(tabs.length === 6 && tabCheck.every(Boolean), `L: ${tabs.length} tabs, each shows only its own section: ${tabs.join(', ')}`);
// Lift tab
await page.click('#ptabs button[data-tab="lift"]');
await page.click('#liftCallChips button[data-call="3"]');
const lq = await page.evaluate(() => { const s = window.__kukade.elevator.status(); return { q: s.queue, target: s.target }; });
check(lq.target === 3 || lq.q.includes(3), `L: Lift tab "3" calls the lift to the 3rd floor (target ${lq.target}, queue ${lq.q})`);
await page.evaluate(() => { const k = window.__kukade; for (let i = 0; i < 60 * 40 && k.elevator.status().floor !== 3; i++) k.elevator.update(1 / 60, null); });
await page.waitForTimeout(800);
const ls = await page.evaluate(() => document.getElementById('liftStat').textContent);
check(/^3 /.test(ls), `L: lift status shows "${ls}"`);
// Family tab: Go to
await page.click('#ptabs button[data-tab="family"]');
const rows = await page.evaluate(() => [...document.querySelectorAll('#familyList li')].map((l) => l.textContent));
check(rows.length === 9, `L: family list has ${rows.length} people`);
await page.click('#familyList li:nth-child(1) button');
await page.waitForFunction(() => window.__kukade.focusTarget()?.person?.id === 'mom1', null, { timeout: 30000, polling: 200 }).catch(() => {});
const ft = await page.evaluate(() => window.__kukade.focusTarget()?.label || '');
check(/Talk to Mom/.test(ft), `L: "Go to" Mom puts you in front of her: "${ft}"`);
// Rooms tab
await page.click('#ptabs button[data-tab="rooms"]');
const rl = await page.evaluate(() => [...document.querySelectorAll('#roomList li span')].map((s) => s.textContent));
check(rl.length >= 6, `L: rooms on the 1st floor: ${rl.join(', ')}`);
await page.selectOption('#roomList li:nth-child(1) select', 'off');
const m1 = await page.evaluate((r) => window.__kukade.lights.get(1, r).mode, rl[0]);
await page.click('#allOff');
const allOff = await page.evaluate((rs) => rs.every((r) => window.__kukade.lights.get(1, r).mode === 'off'), rl);
await page.click('#allAuto');
check(m1 === 'off' && allOff, `L: ${rl[0]} set to Off from the list; All off turns off ${rl.length} rooms`);
await place(6.8, 5.2, lv(1), 0.9);
await page.click('#doorsClose');
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__kukade.doors.update(1 / 60); });
const dc = await page.evaluate(() => window.__kukade.doors.doors.filter((d) => !d.open).length);
await page.click('#doorsOpen');
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__kukade.doors.update(1 / 60); });
const dopen = await page.evaluate(() => window.__kukade.doors.doors.every((d) => d.open));
check(dc > 20 && dopen, `L: Close all doors closed ${dc}; Open all doors opened them again`);
// Sound & view
await page.click('#ptabs button[data-tab="sound"]');
await page.evaluate(() => { const v = document.getElementById('volume'); v.value = 0.3; v.dispatchEvent(new Event('input')); const u = document.getElementById('uiScale'); u.value = 1.2; u.dispatchEvent(new Event('input')); });
await page.click('#muted');
await page.click('#reducedMotion');
const sv = await page.evaluate(() => ({ a: window.__kukade.sfx.getAudioSettings(), ui: getComputedStyle(document.documentElement).getPropertyValue('--ui').trim(), red: document.body.classList.contains('reduced'), saved: JSON.parse(localStorage.getItem('kukade.nav.v1')) }));
check(sv.a.volume === 0.3 && sv.a.muted && sv.saved.volume === 0.3 && sv.saved.muted, `L: volume 30% and mute applied and remembered (${JSON.stringify(sv.a)})`);
check(sv.ui === '1.2' && sv.red && sv.saved.uiScale === 1.2, `L: interface size ${sv.ui}, reduced motion ${sv.red}`);
await page.screenshot({ path: path.join(out, 'l_ui_120.png') });
await page.click('#muted'); await page.click('#reducedMotion');
await page.evaluate(() => { const v = document.getElementById('volume'); v.value = 0.6; v.dispatchEvent(new Event('input')); const u = document.getElementById('uiScale'); u.value = 1; u.dispatchEvent(new Event('input')); });

// ---------------- K ----------------
await page.evaluate(() => window.__kukade.showSettings(false));
await page.evaluate(() => window.__kukade.setTimeOfDay(11));
const sunClear = await page.evaluate(() => window.__kukade.scene.children.find((o) => o.isDirectionalLight).intensity);
await page.evaluate(() => window.__kukade.setWeather('cloudy'));
const sunCloud = await page.evaluate(() => window.__kukade.scene.children.find((o) => o.isDirectionalLight).intensity);
await page.evaluate(() => window.__kukade.setWeather('rain'));
const sunRain = await page.evaluate(() => window.__kukade.scene.children.find((o) => o.isDirectionalLight).intensity);
check(sunCloud < sunClear * 0.5 && sunRain < sunCloud, `K: sun at 11:00: clear ${sunClear.toFixed(2)}, cloudy ${sunCloud.toFixed(2)}, rain ${sunRain.toFixed(2)}`);
// outdoors: on the stilt floor driveway; indoors: the living room
await place(3.0, -3.5, 0.0, Math.PI * 0.85, 0.1);
await page.evaluate(() => { const k = window.__kukade; k.player.feet = k.player.targetFeet = k.groundHeight(k.player.x, k.player.z, 0.5) ?? 0; k.updateWalk(1 / 60); });
await page.waitForTimeout(1200);
const rOut = await page.evaluate(() => window.__kukade.rain.visible);
await snap('k_rain_outside.jpg');
await place(6.8, 5.2, lv(1), 0.9);
await page.waitForTimeout(1200);
const rIn = await page.evaluate(() => window.__kukade.rain.visible);
check(rOut && !rIn, `K: rain falls outside (${rOut}) and is hidden indoors (${!rIn})`);
await page.evaluate(() => window.__kukade.setWeather('cloudy'));
await page.evaluate(() => { window.__kukade.setView('doll'); });
await page.waitForTimeout(1500);
await snap('k_cloudy_dollhouse.jpg');
await page.evaluate(() => { window.__kukade.setWeather('clear'); window.__kukade.setView('walk'); });
// lift mirror
await page.evaluate(() => { const k = window.__kukade; k.elevator.park(1); });
await place(10.25, 7.9, lv(1), Math.PI, 0.0);
await page.waitForTimeout(1500);
const mIn = await page.evaluate(() => window.__kukade.liftMirror?.visible);
await snap('k_lift_mirror.jpg');
await place(10.25, 6.4, lv(1), 0);
await page.waitForTimeout(1200);
const mOut = await page.evaluate(() => window.__kukade.liftMirror?.visible);
check(mIn === true && mOut === false, `K: lift mirror reflects only while you are in the car (inside ${mIn}, outside ${mOut})`);
// screenshot mode
await page.keyboard.press('KeyP');
await page.waitForTimeout(300);
const sm = await page.evaluate(() => ({ on: window.__kukade.shotOn(), bar: !document.getElementById('shotBar').classList.contains('hidden'), topbar: getComputedStyle(document.getElementById('topbar')).display }));
check(sm.on && sm.bar && sm.topbar === 'none', `K: P enters screenshot mode, interface hidden (${JSON.stringify(sm)})`);
await page.click('#shotBar [data-shot="corner"]');
await page.waitForTimeout(1500);
const dl = page.waitForEvent('download', { timeout: 60000 });
await page.click('#shotSave');
const d = await dl;
const file = path.join(out, 'k_saved_' + d.suggestedFilename());
await d.saveAs(file);
const size = fs.statSync(file).size;
check(/\.png$/.test(file) && size > 50000, `K: Save picture downloads ${path.basename(file)} (${Math.round(size / 1024)} KB)`);
await page.screenshot({ path: path.join(out, 'k_screenshot_mode.png') });
await page.click('#shotBar [data-shot="terrace"]');
await page.waitForTimeout(1500);
const tv = await page.evaluate(() => ({ view: window.__kukade.state.view, feet: window.__kukade.player.feet }));
check(tv.view === 'walk' && Math.abs(tv.feet - lv(4)) < 0.01, `K: Terrace preset puts you on the terrace (${tv.view}, ${tv.feet})`);
await snap('k_preset_terrace.jpg');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
const sm2 = await page.evaluate(() => ({ on: window.__kukade.shotOn(), topbar: getComputedStyle(document.getElementById('topbar')).display }));
check(!sm2.on && sm2.topbar !== 'none', 'K: Esc leaves screenshot mode, interface back');

const errs = errors.filter((e) => !/ERR_FAILED/.test(e));
check(errs.length === 0, `console errors (other than blocked web fonts): ${errs.length ? errs.join(' | ') : 'none'}`);
fs.writeFileSync(path.join(out, 'phaseJKL-log.txt'), log.join('\n') + '\n');
say(failures ? `${failures} FAILED` : 'ALL PASSED');
await close();
process.exit(failures ? 1 : 0);
