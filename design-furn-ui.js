// Design mode, step 3: the Furniture part of the design panel. Add pieces from the catalogue,
// drag them in 3D (or nudge them a centimetre at a time), turn them, resize them to the exact
// product, type the distance to a wall, and see at once what is wrong: a piece in a wall, over
// another piece, blocking a door, or without the free space it needs in front.

import { CATEGORIES, ITEMS, ITEM_BY_ID, COLORS, DEFAULT_COLOR, footprint, frontZone, problems, wallGaps, snapToWalls, doorSwings } from './design-furniture.js';
import { createPlacer } from './design-placer.js';
import { FLAT_WALLS, FLAT_OPENINGS, CEIL } from './layout.js';
import * as S from './design-state.js';
import { planKitchen, runsOnWall, onWall } from './design-kitchen.js';

const WALLS = FLAT_WALLS.map((w) => [w[0], w[1], w[2], w[3]]);
const SWINGS = [
  ...doorSwings(FLAT_OPENINGS),
  // sliding doors and open doorways: keep 600 mm clear on both sides to walk through
  ...FLAT_OPENINGS.filter((o) => ['slider', 'opening'].includes(o.t)).map((o) => {
    const [x0, x1, z0, z1] = o.r; const thinX = x1 - x0 < z1 - z0;
    return thinX ? { x0: x0 - 0.6, x1: x1 + 0.6, z0, z1, name: `${o.t === 'slider' ? 'Sliding door' : 'Opening'} ${o.tag}` } : { x0, x1, z0: z0 - 0.6, z1: z1 + 0.6, name: `${o.t === 'slider' ? 'Sliding door' : 'Opening'} ${o.tag}` };
  }),
];
const WINDOWS = FLAT_OPENINGS.filter((o) => ['window', 'box', 'vent'].includes(o.t) && !o.bay).map((o) => {
  const [x0, x1, z0, z1] = o.r; const thinX = x1 - x0 < z1 - z0;
  const r = thinX ? { x0: x0 - 0.25, x1: x1 + 0.25, z0, z1 } : { x0, x1, z0: z0 - 0.25, z1: z1 + 0.25 };
  return { ...r, sill: o.sill ?? 0.6, head: o.head ?? 2.4, name: `${o.t === 'vent' ? 'ventilator' : 'window'} ${o.tag}` };
});
const SIDE = { '-x': 'North wall', '+x': 'South wall', '-z': 'Front (east) wall', '+z': 'Back (west) wall' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createFurnitureUI(THREE, { $, deps, floors, getDesign, commit, ui, rooms }) {
  const placer = createPlacer(THREE, { levelY: deps.levelY, levelGroups: deps.levelGroups, floors });
  const fu = { cat: 'living', sel: null, step: 0.05, drag: null };
  const roomOf = (x, z) => rooms.find((r) => x >= r.x[0] - 0.01 && x <= r.x[1] + 0.01 && z >= r.z[0] - 0.01 && z <= r.z[1] + 0.01);
  const list = (fl = ui.floor) => S.items(getDesign(), fl);
  const cur = () => fu.sel && list().find((p) => p.uid === fu.sel);
  const probsOf = (p, fl = ui.floor) => problems(p, { walls: WALLS, others: list(fl).filter((o) => o.uid !== p.uid), swings: SWINGS, windows: WINDOWS, ceiling: CEIL });
  const levelOf = (pr) => (pr.some((x) => x.level === 'error') ? 'error' : pr.length ? 'warn' : null);

  function sync() { placer.sync(getDesign(), S.look(getDesign())); deps.onFurnitureChanged?.(placer.colliders); showSel(); }

  function showSel(p = cur()) {
    if (!p) { placer.select(null); return; }
    const pr = probsOf(p); placer.select(p.uid, levelOf(pr), frontZone(p, ITEM_BY_ID.get(p.type)));
  }

  // ---------- adding: find a spot in the room with no problems ----------
  function spotFor(def, room, base, others = null) {
    const cands = [];
    const p0 = { type: def.id, w: def.w, d: def.d, h: def.h, rot: 0, x: 0, z: 0 };
    const check = (p) => (others ? problems(p, { walls: WALLS, others, swings: SWINGS, windows: WINDOWS, ceiling: CEIL }) : probsOf(p));
    const cx = (room.x[0] + room.x[1]) / 2, cz = (room.z[0] + room.z[1]) / 2;
    for (let rot = 0; rot < 4; rot++) {
      const fp0 = footprint({ ...p0, rot, x: 0, z: 0 }); const hw = (fp0.x1 - fp0.x0) / 2, hd = (fp0.z1 - fp0.z0) / 2;
      for (let x = room.x[0] + hw; x <= room.x[1] - hw + 1e-6; x += 0.05) for (let z = room.z[0] + hd; z <= room.z[1] - hd + 1e-6; z += 0.05) {
        const p = { ...p0, rot, x, z };
        if (def.wall) {
          // back against a wall: the side behind the piece must touch a wall
          const g = wallGaps(p, WALLS); const back = { 0: '-z', 1: '-x', 2: '+z', 3: '+x' }[rot];
          if (g[back] > 0.005) continue;
        }
        cands.push(p);
      }
    }
    let best = null, bestScore = Infinity;
    for (const p of cands) {
      const pr = check(p);
      const score = pr.filter((x) => x.level === 'error').length * 100 + pr.length * 10 + Math.hypot(p.x - (base?.x ?? cx), p.z - (base?.z ?? cz));
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best || { ...p0, x: cx, z: cz };
  }
  function add(type) {
    const def = ITEM_BY_ID.get(type); const room = rooms.find((r) => r.id === ui.room);
    const base = deps.lookPoint?.(ui.floor);
    const spot = spotFor(def, room, base && roomOf(base.x, base.z)?.id === room.id ? base : null);
    const p = { ...spot, color: DEFAULT_COLOR[def.shape] || 'Light oak' };
    const { design, uid } = S.addItem(getDesign(), ui.floor, p);
    fu.sel = uid; commit(design, `${def.name} added to ${room.name}`);
    if (deps.sampleFurniture()) { deps.setSampleFurniture(false); $('dSample').checked = false; deps.toast('Sample furniture hidden so you can see your own. Turn it back on below.'); }
  }
  // ---------- step 4: kitchen and bathroom helpers ----------
  const WET = ['toil1', 'toil2', 'toil3', 'powder'];
  function makeKitchen() {
    const room = rooms.find((r) => r.id === ui.room);
    const sides = [...document.querySelectorAll('#dKSides input:checked')].map((i) => i.value);
    if (!sides.length) { deps.toast('Tick at least one wall for the counter'); return; }
    const plan = planKitchen(room, sides, { fridge: $('dKFridge').checked, wallCabinets: $('dKWall').checked, color: $('dKColor').value });
    let d = getDesign();
    // replace an earlier automatic kitchen in this room
    for (const p of S.items(d, ui.floor)) if (p.auto === 'kitchen' && roomOf(p.x, p.z)?.id === room.id) d = S.removeItem(d, ui.floor, p.uid);
    for (const it of plan.items) d = S.addItem(d, ui.floor, it).design;
    fu.sel = null; fu.kitchenNotes = plan.notes;
    commit(d, `Kitchen planned: ${plan.items.length} pieces`);
    if (deps.sampleFurniture()) { deps.setSampleFurniture(false); $('dSample').checked = false; }
  }
  function fitBathroom() {
    const room = rooms.find((r) => r.id === ui.room);
    const door = room.walls.flatMap((w) => w.openings.filter((o) => /door/i.test(o.type)).map((o) => ({ w, mid: (o.from + o.to) / 2 })))[0];
    const doorPt = door ? (door.w.axis === 'x' ? { x: door.w.c, z: door.mid } : { x: door.mid, z: door.w.c }) : { x: room.x[0], z: room.z[0] };
    const corners = [[room.x[0], room.z[0]], [room.x[0], room.z[1]], [room.x[1], room.z[0]], [room.x[1], room.z[1]]];
    const far = corners.sort((a, b) => Math.hypot(b[0] - doorPt.x, b[1] - doorPt.z) - Math.hypot(a[0] - doorPt.x, a[1] - doorPt.z))[0];
    let d = getDesign(); const placed = [];
    const put = (type, base, extra = {}) => {
      const def = ITEM_BY_ID.get(type); const others = S.items(d, ui.floor);
      const spot = spotFor({ ...def, ...extra }, room, base, others);
      if (!spot) return null;
      const r = S.addItem(d, ui.floor, { ...spot, ...extra, color: DEFAULT_COLOR[def.shape] || 'White', auto: 'bath' }); d = r.design; placed.push(type); return { ...spot, ...extra };
    };
    for (const p of S.items(d, ui.floor)) if (p.auto === 'bath' && roomOf(p.x, p.z)?.id === room.id) d = S.removeItem(d, ui.floor, p.uid);
    const big = room.floorArea >= 2.5;
    const sh = big ? put('shower', { x: far[0], z: far[1] }, { w: 900, d: 900 }) : null;
    put('wc', { x: (room.x[0] + room.x[1]) / 2, z: (room.z[0] + room.z[1]) / 2 });
    const va = put('vanity', doorPt);
    // mirror above the basin; geyser on the wall behind the shower, its bottom at 2.0 m so it clears the 2.0 m glass and the spray
    const back = (p, dmm) => { const q = ((p.rot % 4) + 4) % 4; const off = (p.d - dmm) / 2000; return { x: p.x + [0, -off, 0, off][q], z: p.z + [-off, 0, off, 0][q], rot: p.rot }; };
    if (va) { const m = back(va, 30); d = S.addItem(d, ui.floor, { type: 'mirror', w: Math.min(va.w, 800), d: 30, h: 800, elev: 1100, ...m, color: 'Grey', auto: 'bath' }).design; placed.push('mirror'); }
    if (sh) { const g = back(sh, 350); d = S.addItem(d, ui.floor, { type: 'geyser', w: 350, d: 350, h: 500, elev: 2000, ...g, color: 'White', auto: 'bath' }).design; placed.push('geyser'); }
    fu.sel = null; commit(d, `Bathroom fitted: ${placed.join(', ')}`);
    if (deps.sampleFurniture()) { deps.setSampleFurniture(false); $('dSample').checked = false; }
  }

  function patch(pt, msg) { const p = cur(); if (!p) return; commit(S.updateItem(getDesign(), ui.floor, p.uid, pt), msg); }

  // ---------- panel ----------
  function render() {
    const room = rooms.find((r) => r.id === ui.room);
    $('dCats').innerHTML = CATEGORIES.map(([id, n]) => `<button type="button" data-cat="${id}" class="${id === fu.cat ? 'on' : ''}">${n}</button>`).join('');
    $('dItems').innerHTML = ITEMS.filter((i) => i.cat === fu.cat).map((i) => `<button type="button" class="d-item" data-add="${i.id}"><b>${esc(i.name)}</b><small>${i.w} × ${i.d} × ${i.h} mm</small></button>`).join('');
    const here = list().filter((p) => roomOf(p.x, p.z)?.id === room.id);
    $('dPlaced').innerHTML = here.length ? here.map((p) => { const pr = probsOf(p), lv = levelOf(pr); return `<li><button type="button" data-uid="${p.uid}" class="${p.uid === fu.sel ? 'on' : ''}">${lv === 'error' ? '⛔' : lv === 'warn' ? '⚠' : '✓'} ${esc(ITEM_BY_ID.get(p.type)?.name || p.type)} <small>${p.w} × ${p.d}</small></button></li>`; }).join('') : `<li class="d-note">Nothing placed in ${esc(room.name)} yet.</li>`;
    // kitchen and bathroom helpers
    const isK = room.id === 'kitchen', isB = WET.includes(room.id);
    $('dAuto').classList.toggle('hidden', !(isK || isB));
    $('dKitchen').classList.toggle('hidden', !isK); $('dBath').classList.toggle('hidden', !isB);
    if (isK && !$('dKSides').dataset.room) {
      $('dKSides').innerHTML = room.walls.map((w) => { const len = runsOnWall(w).reduce((a, r) => a + r.to - r.from, 0); return len >= 0.3 ? `<label class="chk"><input type="checkbox" value="${w.id}" ${len >= 1.5 ? 'checked' : ''} /> ${esc(w.name)}: ${len.toFixed(2)} m usable</label>` : ''; }).join('');
      $('dKSides').dataset.room = room.id;
      $('dKColor').innerHTML = Object.keys(COLORS).map((n) => `<option>${esc(n)}</option>`).join(''); $('dKColor').value = 'White';
    }
    $('dKNotes').innerHTML = (fu.kitchenNotes || []).map((n) => `<li>${esc(n)}</li>`).join('');
    const all = list(); const bad = all.filter((p) => levelOf(probsOf(p)) === 'error').length;
    $('dFurnSum').textContent = `${all.length} piece${all.length === 1 ? '' : 's'} on this floor${bad ? `, ${bad} with a problem` : ''}.`;
    const p = cur();
    $('dPiece').classList.toggle('hidden', !p);
    if (!p) return;
    const def = ITEM_BY_ID.get(p.type) || {};
    $('dPName').textContent = def.name || p.type;
    $('dPRoom').textContent = roomOf(p.x, p.z)?.name || 'outside the rooms';
    for (const [k, id] of [['w', 'dPW'], ['d', 'dPD'], ['h', 'dPH']]) { const el = $(id); if (document.activeElement !== el) el.value = p[k]; const r = def.range?.[k]; el.min = r ? r[0] : 10; el.max = r ? r[1] : 5000; el.disabled = def.fixedH && k === 'h'; }
    const el = $('dPE'); if (document.activeElement !== el) el.value = p.elev ?? def.elev ?? 0;
    $('dPEWrap').classList.toggle('hidden', !(def.elev || p.elev));
    $('dPNote').textContent = [def.range && `Size range for this piece: ${Object.entries(def.range).map(([k, r]) => `${{ w: 'width', d: 'depth', h: 'height' }[k]} ${r[0]}–${r[1]}`).join(', ')} mm.`, def.front && `Needs ${def.front} mm free in front (shaded on the floor).`, def.note].filter(Boolean).join(' ');
    const g = wallGaps(p, WALLS, roomOf(p.x, p.z));
    $('dPGaps').innerHTML = Object.entries(g).map(([k, v]) => `<label>${SIDE[k]} <input type="number" step="1" data-gap="${k}" value="${isFinite(v) ? Math.round(v * 100) : ''}" aria-label="Distance to the ${SIDE[k]} in cm" /> cm</label>`).join('');
    $('dPColors').innerHTML = Object.entries(COLORS).map(([n, c]) => `<button type="button" data-col="${esc(n)}" title="${esc(n)}" class="${(p.color || '') === n ? 'on' : ''}" style="background:${c}"></button>`).join('');
    const pr = probsOf(p);
    $('dPProbs').innerHTML = pr.length ? pr.map((x) => `<li class="${x.level}">${x.level === 'error' ? '⛔' : '⚠'} ${esc(x.text)}</li>`).join('') : '<li class="ok">✓ Fits: clear of walls, doors and other pieces.</li>';
  }

  // screen-relative nudges: ↑ moves away from you, → to your right (snapped to the nearest axis)
  function nudge(dx, dy) {
    const p = cur(); if (!p) return;
    const yaw = deps.viewYaw(); // camera yaw: forward = (−sin, −cos)
    const fwd = [-Math.sin(yaw), -Math.cos(yaw)], right = [Math.cos(yaw), -Math.sin(yaw)];
    let mx = right[0] * dx + fwd[0] * dy, mz = right[1] * dx + fwd[1] * dy;
    if (Math.abs(mx) > Math.abs(mz)) { mx = Math.sign(mx); mz = 0; } else { mz = Math.sign(mz); mx = 0; }
    patch({ x: +(p.x + mx * fu.step).toFixed(3), z: +(p.z + mz * fu.step).toFixed(3) });
  }

  $('dKMake').onclick = makeKitchen;
  $('dBMake').onclick = fitBathroom;
  $('dCats').onclick = (e) => { const b = e.target.closest('button'); if (b) { fu.cat = b.dataset.cat; render(); } };
  $('dItems').onclick = (e) => { const b = e.target.closest('[data-add]'); if (b) add(b.dataset.add); };
  $('dPlaced').onclick = (e) => { const b = e.target.closest('[data-uid]'); if (b) { fu.sel = b.dataset.uid; showSel(); render(); } };
  for (const [k, id] of [['w', 'dPW'], ['d', 'dPD'], ['h', 'dPH']]) $(id).onchange = (e) => {
    const p = cur(); const def = ITEM_BY_ID.get(p.type); let v = Math.round(+e.target.value);
    const r = def.range?.[k]; if (r && (v < r[0] || v > r[1])) deps.toast(`Outside the usual ${r[0]}–${r[1]} mm for this piece: check the product size.`);
    if (!(v >= 10 && v <= 5000)) { render(); return; }
    patch({ [k]: v });
  };
  $('dPE').onchange = (e) => { const v = Math.round(+e.target.value); if (v >= 0 && v <= 3000) patch({ elev: v }); };
  $('dPRotL').onclick = () => { const p = cur(); if (p) patch({ rot: (p.rot + 1) % 4 }); };
  $('dPRotR').onclick = () => { const p = cur(); if (p) patch({ rot: (p.rot + 3) % 4 }); };
  $('dPStep').onchange = (e) => (fu.step = +e.target.value);
  $('dNudge').onclick = (e) => { const b = e.target.closest('[data-n]'); if (!b) return; const [dx, dy] = b.dataset.n.split(',').map(Number); nudge(dx, dy); };
  $('dPGaps').onchange = (e) => {
    const inp = e.target.closest('[data-gap]'); if (!inp) return; const p = cur(); const want = +inp.value / 100;
    if (!(want >= 0 && want < 15)) return;
    const g = wallGaps(p, WALLS, roomOf(p.x, p.z))[inp.dataset.gap]; if (!isFinite(g)) return;
    const d = want - g; const k = inp.dataset.gap;
    patch(k === '-x' ? { x: +(p.x + d).toFixed(3) } : k === '+x' ? { x: +(p.x - d).toFixed(3) } : k === '-z' ? { z: +(p.z + d).toFixed(3) } : { z: +(p.z - d).toFixed(3) });
  };
  $('dPColors').onclick = (e) => { const b = e.target.closest('[data-col]'); if (b) patch({ color: b.dataset.col }); };
  $('dPDup').onclick = () => { const p = cur(); if (!p) return; const { uid, ...rest } = p; const def = ITEM_BY_ID.get(p.type); const room = rooms.find((r) => r.id === (roomOf(p.x, p.z)?.id || ui.room)); const spot = spotFor(def, room, { x: p.x + 0.3, z: p.z + 0.3 }); const r = S.addItem(getDesign(), ui.floor, { ...rest, x: spot.x, z: spot.z, rot: spot.rot }); fu.sel = r.uid; commit(r.design, `Copy of ${def.name} added`); };
  $('dPDel').onclick = () => { const p = cur(); if (!p) return; fu.sel = null; commit(S.removeItem(getDesign(), ui.floor, p.uid), 'Removed'); };
  $('dPDone').onclick = () => { fu.sel = null; showSel(); render(); };

  // ---------- 3D: tap to select, drag to move ----------
  function pointerDown(ndc, camera, floor) {
    const hit = placer.pick(ndc, camera, floor); if (!hit) return false;
    const p = list(floor).find((x) => x.uid === hit.uid); if (!p) return false;
    ui.floor = floor; fu.sel = p.uid; showSel(p);
    const fp = placer.floorPoint(ndc, camera, floor);
    fu.drag = fp ? { uid: p.uid, floor, off: { x: p.x - fp.x, z: p.z - fp.z }, start: { x: p.x, z: p.z }, moved: false } : null;
    if (fu.drag) deps.setInputLock(true);
    return true;
  }
  function pointerMove(ndc, camera) {
    const d = fu.drag; if (!d) return false;
    const fp = placer.floorPoint(ndc, camera, d.floor); if (!fp) return true;
    const e = placer.live.get(d.uid); if (!e) return true;
    const p = snapToWalls({ ...e.p, x: fp.x + d.off.x, z: fp.z + d.off.z }, WALLS, 0.06);
    p.x = Math.round(p.x * 100) / 100; p.z = Math.round(p.z * 100) / 100; // 1 cm steps
    if (Math.hypot(p.x - d.start.x, p.z - d.start.z) > 0.01) d.moved = true;
    d.now = p; e.g.position.x = p.x; e.g.position.z = p.z;
    const pr = probsOf(p, d.floor); placer.select(d.uid, levelOf(pr), frontZone(p, ITEM_BY_ID.get(p.type)));
    return true;
  }
  function pointerUp() {
    const d = fu.drag; if (!d) return false; fu.drag = null; deps.setInputLock(false);
    if (d.moved && d.now) commit(S.updateItem(getDesign(), d.floor, d.uid, { x: d.now.x, z: d.now.z }));
    else render();
    return true;
  }
  function deselect() { fu.sel = null; showSel(); }
  return { render, sync, pointerDown, pointerMove, pointerUp, deselect, placer, get selected() { return fu.sel; }, add, fu, probsOf };
}
