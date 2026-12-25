// Design mode, step 3: the Furniture part of the design panel. Add pieces from the catalogue,
// drag them in 3D (or nudge them a centimetre at a time), turn them, resize them to the exact
// product, type the distance to a wall, and see at once what is wrong: a piece in a wall, over
// another piece, blocking a door, or without the free space it needs in front.
// Drag and drop: press a catalogue piece and drag it onto the 3D view (on a phone: hold it for a
// moment, then drag). Accessories land on whatever is under your finger: a table top, a shelf, a
// bed or the floor; wall accessories (paintings, clocks, mirrors) land on the wall at that height.
// You can also make your own accessory (name, shape, size, colour) and drag it in the same way.

import { CATEGORIES, ITEMS, ITEM_BY_ID, COLORS, DEFAULT_COLOR, footprint, frontZone, problems, wallGaps, snapToWalls, doorSwings, nameOf, hangs, hangOnWall, faceAwayFromNearestWall } from './design-furniture.js';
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
  // Only touch the DOM when the HTML changes: re-rendering a list under a finger breaks the press.
  const setHTML = (id, html) => { const el = $(id); if (el.__html !== html) { el.innerHTML = html; el.__html = html; } };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  // your own accessories (templates) live in the design file, so the family sees them too
  const myAccs = () => getDesign().accs || [];
  const tplPiece = (t) => ({ type: 'myacc', label: t.label, form: t.form, w: t.w, d: t.d, h: t.h, color: t.color, ...(t.form === 'wall' ? { elev: 1200 } : {}) });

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
  // A new piece from the catalogue (type) or from your own accessories (tpl id), before it is placed.
  function newPiece(type, tpl) {
    if (tpl) { const t = myAccs().find((x) => x.id === tpl); return t ? tplPiece(t) : null; }
    const def = ITEM_BY_ID.get(type); if (!def) return null;
    return { type, w: def.w, d: def.d, h: def.h, color: DEFAULT_COLOR[def.shape] || 'Light oak' };
  }
  function hideSample() { if (deps.sampleFurniture()) { deps.setSampleFurniture(false); $('dSample').checked = false; deps.toast('Sample furniture hidden so you can see your own. Turn it back on below.'); } }
  function add(type, tpl) {
    const np = newPiece(type, tpl); if (!np) return;
    const def = { ...ITEM_BY_ID.get(np.type), w: np.w, d: np.d, h: np.h }; if (hangs(np)) def.wall = true;
    const room = rooms.find((r) => r.id === ui.room);
    const base = deps.lookPoint?.(ui.floor);
    const spot = spotFor(def, room, base && roomOf(base.x, base.z)?.id === room.id ? base : null);
    const p = { ...np, x: spot.x, z: spot.z, rot: spot.rot };
    const { design, uid } = S.addItem(getDesign(), ui.floor, p);
    fu.sel = uid; commit(design, `${nameOf(p)} added to ${room.name}`);
    hideSample();
  }

  // ---------- drag and drop: where a piece lands under a screen point ----------
  // Returns { x, z, rot, elev?, on? } or null (pointer not over a floor or wall of this flat).
  function spotAt(piece, ndc, camera, floor, skipUid = null) {
    const def = ITEM_BY_ID.get(piece.type) || {};
    if (hangs(piece, def)) {
      const hit = deps.pickSurface?.(ndc, camera, floor);
      if (hit && /^[+-][xz]$/.test(hit.surface) && hit.point) {
        const h = hangOnWall(piece, hit.point.x, hit.point.z, WALLS, { side: hit.surface, reach: 0.4 });
        const y = hit.point.y - deps.levelY(floor) - piece.h / 2000; // the pointer marks the middle of the piece
        if (h) return { x: r3(h.x), z: r3(h.z), rot: h.rot, elev: Math.max(0, Math.min(Math.round(CEIL * 100 - piece.h / 10), Math.round(y * 100))) * 10, on: undefined };
      }
      const fp = placer.floorPoint(ndc, camera, floor); if (!fp) return null;
      const h = hangOnWall(piece, fp.x, fp.z, WALLS); if (!h) return null;
      return { x: r3(h.x), z: r3(h.z), rot: h.rot, elev: piece.elev ?? def.elev ?? 1200, on: undefined };
    }
    if (def.perch) {
      const s = placer.surfaceAt(ndc, camera, floor, skipUid);
      if (s) return { x: r3(s.x), z: r3(s.z), rot: piece.rot ?? 0, elev: Math.round(s.y * 100) * 10, on: s.uid };
    }
    const fp = placer.floorPoint(ndc, camera, floor); if (!fp) return null;
    let p = { ...piece, x: fp.x, z: fp.z, rot: piece.rot ?? 0 };
    if (def.wall) { p.rot = faceAwayFromNearestWall(p, WALLS); p = snapToWalls(p, WALLS, 0.15); } else p = snapToWalls(p, WALLS, 0.06);
    const out = { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, rot: p.rot };
    if (def.perch) { out.elev = 0; out.on = undefined; }
    return out;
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

  // Accessories standing on a piece move with it.
  function withKids(d, floor, uid, dx, dz) {
    if (!dx && !dz) return d;
    for (const k of S.items(d, floor)) if (k.on === uid) d = S.updateItem(d, floor, k.uid, { x: r3(k.x + dx), z: r3(k.z + dz) });
    return d;
  }
  function patch(pt, msg) { const p = cur(); if (!p) return; commit(withKids(S.updateItem(getDesign(), ui.floor, p.uid, pt), ui.floor, p.uid, pt.x != null ? pt.x - p.x : 0, pt.z != null ? pt.z - p.z : 0), msg); }

  // ---------- panel ----------
  function render() {
    const room = rooms.find((r) => r.id === ui.room);
    setHTML('dCats', CATEGORIES.map(([id, n]) => `<button type="button" data-cat="${id}" class="${id === fu.cat ? 'on' : ''}">${n}</button>`).join(''));
    const mine = fu.cat === 'acc' ? myAccs().map((t) => `<div role="button" tabindex="0" class="d-item d-my" data-tpl="${esc(t.id)}"><b>★ ${esc(t.label)}</b><small>${t.w} × ${t.d} × ${t.h} mm</small><button type="button" class="d-x" data-deltpl="${esc(t.id)}" aria-label="Remove ${esc(t.label)} from my accessories">×</button></div>`).join('') : '';
    setHTML('dItems', mine + ITEMS.filter((i) => i.cat === fu.cat && !i.hidden).map((i) => `<button type="button" class="d-item" data-add="${i.id}"><b>${esc(i.name)}</b><small>${i.w} × ${i.d} × ${i.h} mm</small></button>`).join(''));
    $('dMyAcc').classList.toggle('hidden', fu.cat !== 'acc');
    if (!$('dMAColor').options.length) $('dMAColor').innerHTML = Object.keys(COLORS).map((n) => `<option>${esc(n)}</option>`).join('');
    const here = list().filter((p) => roomOf(p.x, p.z)?.id === room.id);
    setHTML('dPlaced', here.length ? here.map((p) => { const pr = probsOf(p), lv = levelOf(pr); return `<li><button type="button" data-uid="${p.uid}" class="${p.uid === fu.sel ? 'on' : ''}">${lv === 'error' ? '⛔' : lv === 'warn' ? '⚠' : '✓'} ${esc(nameOf(p))} <small>${p.w} × ${p.d}</small></button></li>`; }).join('') : `<li class="d-note">Nothing placed in ${esc(room.name)} yet.</li>`);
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
    $('dPName').textContent = nameOf(p);
    $('dPRoom').textContent = roomOf(p.x, p.z)?.name || 'outside the rooms';
    for (const [k, id] of [['w', 'dPW'], ['d', 'dPD'], ['h', 'dPH']]) { const el = $(id); if (document.activeElement !== el) el.value = p[k]; const r = def.range?.[k]; el.min = r ? r[0] : 10; el.max = r ? r[1] : 5000; el.disabled = def.fixedH && k === 'h'; }
    const el = $('dPE'); if (document.activeElement !== el) el.value = p.elev ?? def.elev ?? 0;
    $('dPEWrap').classList.toggle('hidden', !(def.elev || p.elev || def.perch));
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
  $('dItems').onclick = (e) => {
    if (cd.suppress) { cd.suppress = false; return; } // the click that ends a drag
    const del = e.target.closest('[data-deltpl]');
    if (del) { const d = getDesign(); commit({ ...structuredClone(d), accs: myAccs().filter((t) => t.id !== del.dataset.deltpl), updated: new Date().toISOString() }, 'Removed from my accessories (pieces already placed stay)'); return; }
    const b = e.target.closest('[data-add],[data-tpl]'); if (b) add(b.dataset.add, b.dataset.tpl);
  };
  $('dItems').onkeydown = (e) => { const b = e.target.closest('[data-tpl]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); add(null, b.dataset.tpl); } };
  $('dMAMake').onclick = () => {
    const label = $('dMAName').value.trim().slice(0, 40);
    if (!label) { deps.toast('Give your accessory a name first'); $('dMAName').focus(); return; }
    const form = $('dMAForm').value; const dims = ['dMAW', 'dMAD', 'dMAH'].map((id) => Math.round(+$(id).value));
    if (!dims.every((v) => v >= 10 && v <= 3000)) { deps.toast('Sizes must be between 10 and 3000 mm'); return; }
    const [w, dd, h] = dims; const t = { id: `acc-${Date.now().toString(36)}`, label, form, w, d: form === 'wall' ? Math.min(dd, 100) : dd, h, color: $('dMAColor').value || 'Teal' };
    const d = getDesign(); $('dMAName').value = '';
    commit({ ...structuredClone(d), accs: [...myAccs(), t], updated: new Date().toISOString() }, `“${label}” made. Drag it into a room, or tap it.`);
  };

  // ---------- drag and drop from the catalogue into the 3D view ----------
  // Mouse: press and drag. Touch: hold about a quarter of a second (so the list still scrolls),
  // then drag. The piece shows in 3D where it would land, with its problems in colour.
  const cd = { s: null, suppress: false };
  let chip = null, raf = 0, lastEv = null;
  function cdEnd(drop) {
    const s = cd.s; cd.s = null; clearTimeout(s?.timer); cancelAnimationFrame(raf); raf = 0;
    s?.b.classList.remove('lift'); chip && chip.remove(); chip = null; placer.preview(null);
    document.body.classList.remove('d-dragging');
    if (!s?.active) return;
    cd.suppress = true; setTimeout(() => (cd.suppress = false), 400);
    if (!drop) return;
    if (!s.p || !s.over) { deps.toast(s.over ? 'Drop it on the floor, a table or a wall inside a flat' : 'Drop it on the 3D view to place it'); return; }
    const room = roomOf(s.p.x, s.p.z);
    if (!room) { deps.toast('Drop it inside a room'); return; }
    const p = { ...s.p }; if (p.on === undefined) delete p.on;
    const { design, uid } = S.addItem(getDesign(), s.floor, p);
    if (ui.floor !== s.floor) { ui.floor = s.floor; }
    ui.room = room.id; fu.sel = uid;
    commit(design, `${nameOf(p)} placed in ${room.name}`);
    hideSample();
  }
  function cdFrame() {
    raf = 0; const s = cd.s, e = lastEv; if (!s || !e) return;
    chip.style.transform = `translate(${e.clientX}px, ${e.clientY - (s.touch ? 56 : 0)}px)`;
    const canvas = deps.canvas?.(); const camera = deps.camera?.();
    s.over = !!canvas && document.elementFromPoint(e.clientX, e.clientY) === canvas;
    s.p = null;
    if (s.over && camera) {
      const r = canvas.getBoundingClientRect();
      const ndc = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
      const floor = deps.floorNow?.() || ui.floor; s.floor = floor;
      const spot = spotAt(s.piece, ndc, camera, floor);
      if (spot) s.p = { ...s.piece, ...spot };
    }
    if (s.p) {
      const pr = probsOf(s.p, s.floor); placer.preview(s.p, s.floor, levelOf(pr), frontZone(s.p, ITEM_BY_ID.get(s.p.type)));
      const rm = roomOf(s.p.x, s.p.z);
      chip.querySelector('small').textContent = rm ? `${rm.name}${s.p.on ? ', on a piece' : ''}${pr.length ? ` · ${pr[0].text}` : ''}` : 'Not inside a room';
    } else { placer.preview(null); chip.querySelector('small').textContent = s.over ? 'Point at a floor, table or wall' : 'Drag onto the 3D view'; }
  }
  $('dItems').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-add],[data-tpl]'); if (!b || e.button > 0 || e.target.closest('[data-deltpl]')) return;
    const piece = newPiece(b.dataset.add, b.dataset.tpl); if (!piece) return;
    if (cd.s) cdEnd(false);
    const touch = e.pointerType !== 'mouse';
    cd.s = { b, piece, id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), touch, armed: !touch, active: false };
    if (touch) cd.s.timer = setTimeout(() => { if (cd.s && !cd.s.active) { cd.s.armed = true; b.classList.add('lift'); navigator.vibrate?.(12); } }, 250);
  });
  addEventListener('pointermove', (e) => {
    const s = cd.s; if (!s || e.pointerId !== s.id) return;
    const dist = Math.hypot(e.clientX - s.x0, e.clientY - s.y0);
    // a touch that moves at once is a scroll; one held still for a moment lifts the piece (checked
    // by time here too, as a busy phone can run the timer late)
    if (!s.armed) { if (performance.now() - s.t0 >= 250) { s.armed = true; s.b.classList.add('lift'); } else { if (dist > 10) cdEnd(false); return; } }
    if (!s.active) {
      if (dist < 6) return;
      s.active = true; document.body.classList.add('d-dragging');
      chip = document.createElement('div'); chip.className = 'd-dragchip'; chip.setAttribute('aria-hidden', 'true');
      chip.innerHTML = `<b>${esc(nameOf(s.piece))}</b><small></small>`; document.body.appendChild(chip);
    }
    e.preventDefault(); lastEv = e; if (!raf) raf = requestAnimationFrame(cdFrame);
  }, { passive: false });
  addEventListener('pointerup', (e) => { if (cd.s && e.pointerId === cd.s.id) { lastEv = e; if (cd.s.active) cdFrame(); cdEnd(true); } });
  addEventListener('pointercancel', (e) => { if (cd.s && e.pointerId === cd.s.id) cdEnd(false); });
  // once a held piece is lifted, the list must not scroll under the finger
  $('dItems').addEventListener('touchmove', (e) => { if (cd.s && cd.s.armed) e.preventDefault(); }, { passive: false });
  $('dItems').addEventListener('contextmenu', (e) => { if (e.target.closest('.d-item')) e.preventDefault(); });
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
  $('dPDup').onclick = () => {
    const p = cur(); if (!p) return; const { uid, ...rest } = p; const def = ITEM_BY_ID.get(p.type) || {};
    let at;
    if (hangs(p, def)) { const q = ((p.rot % 4) + 4) % 4, s = p.w / 1000 + 0.1; at = q % 2 ? { z: r3(p.z + s) } : { x: r3(p.x + s) }; } // next to it on the same wall
    else if (def.perch && (p.elev || 0) > 50) at = { x: r3(p.x + Math.min(0.3, p.w / 1000 + 0.05)) }; // beside it on the same table
    else { delete rest.on; const room = rooms.find((r) => r.id === (roomOf(p.x, p.z)?.id || ui.room)); const spot = spotFor({ ...def, w: p.w, d: p.d, h: p.h }, room, { x: p.x + 0.3, z: p.z + 0.3 }); at = { x: spot.x, z: spot.z, rot: spot.rot }; }
    const r = S.addItem(getDesign(), ui.floor, { ...rest, ...at }); fu.sel = r.uid; commit(r.design, `Copy of ${nameOf(p)} added`);
  };
  $('dPDel').onclick = () => { const p = cur(); if (!p) return; fu.sel = null; commit(S.removeItem(getDesign(), ui.floor, p.uid), 'Removed'); };
  $('dPDone').onclick = () => { fu.sel = null; showSel(); render(); };

  // ---------- 3D: tap to select, drag to move ----------
  function pointerDown(ndc, camera, floor) {
    const hit = placer.pick(ndc, camera, floor); if (!hit) return false;
    const p = list(floor).find((x) => x.uid === hit.uid); if (!p) return false;
    ui.floor = floor; fu.sel = p.uid; showSel(p);
    const fp = placer.floorPoint(ndc, camera, floor);
    const def = ITEM_BY_ID.get(p.type) || {};
    fu.drag = fp || def.perch || hangs(p, def) ? { uid: p.uid, floor, off: fp ? { x: p.x - fp.x, z: p.z - fp.z } : { x: 0, z: 0 }, start: { x: p.x, z: p.z }, moved: false, acc: !!(def.perch || hangs(p, def)), kids: list(floor).filter((k) => k.on === p.uid).map((k) => k.uid) } : null;
    if (fu.drag) deps.setInputLock(true);
    return true;
  }
  function pointerMove(ndc, camera) {
    const d = fu.drag; if (!d) return false;
    const e = placer.live.get(d.uid); if (!e) return true;
    let p;
    if (d.acc) { // accessories go wherever the pointer is: on a table, the floor or a wall
      const spot = spotAt(e.p, ndc, camera, d.floor, d.uid); if (!spot) return true;
      p = { ...e.p, ...spot };
    } else {
      const fp = placer.floorPoint(ndc, camera, d.floor); if (!fp) return true;
      p = snapToWalls({ ...e.p, x: fp.x + d.off.x, z: fp.z + d.off.z }, WALLS, 0.06);
      p.x = Math.round(p.x * 100) / 100; p.z = Math.round(p.z * 100) / 100; // 1 cm steps
    }
    if (Math.hypot(p.x - d.start.x, p.z - d.start.z) > 0.01) d.moved = true;
    d.now = p; placer.place({ g: e.g, p });
    for (const k of d.kids) { const ke = placer.live.get(k); if (ke) { ke.g.position.x = ke.p.x + p.x - d.start.x; ke.g.position.z = ke.p.z + p.z - d.start.z; } } // what stands on it moves with it
    const pr = probsOf(p, d.floor); placer.select(d.uid, levelOf(pr), frontZone(p, ITEM_BY_ID.get(p.type)));
    return true;
  }
  function pointerUp() {
    const d = fu.drag; if (!d) return false; fu.drag = null; deps.setInputLock(false);
    if (d.moved && d.now) {
      const pt = { x: d.now.x, z: d.now.z }; if (d.acc) { pt.rot = d.now.rot; pt.elev = d.now.elev; pt.on = d.now.on; }
      commit(withKids(S.updateItem(getDesign(), d.floor, d.uid, pt), d.floor, d.uid, d.now.x - d.start.x, d.now.z - d.start.z));
    }
    else render();
    return true;
  }
  function deselect() { fu.sel = null; showSel(); }
  return { render, sync, pointerDown, pointerMove, pointerUp, deselect, placer, get selected() { return fu.sel; }, add, fu, probsOf };
}
