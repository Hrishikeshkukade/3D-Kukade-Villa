// Design mode (steps 1 and 2): pick any floor, wall or ceiling of a flat, by tapping it in 3D or
// from the lists, and give it a finish. Every room shows its size and whether that size is
// checked. Your design saves in this browser and can be exported to a file and imported again.

import { createSkins, drawFinish } from './design-skins.js';
import { KINDS, PAINT_FAMILIES, finishById, describeFinish, fitWarning } from './design-catalog.js';
import * as S from './design-state.js';
import { sqft, fmtFtIn } from './design-rooms.js';
import { createFurnitureUI } from './design-furn-ui.js';
import { createLightingUI } from './design-light-ui.js';
import { createLooksAndList } from './design-shop-ui.js';
import { buildReport } from './design-report.js';
import { createFamilyUI } from './design-family-ui.js';

const FLOOR_NAMES = { 1: '1st floor', 2: '2nd floor', 3: '3rd floor' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const m2 = (a) => `${a.toFixed(2)} m² (${sqft(a)} sq ft)`;
const mm = (m) => `${m.toFixed(2)} m (${fmtFtIn(m)})`;

export function createDesignMode(THREE, deps) {
  const $ = (id) => document.getElementById(id);
  const floors = [1, 2, 3];
  const skins = createSkins(THREE, { levelY: deps.levelY, floors, levelGroups: deps.levelGroups });
  let design = S.load();
  const undo = [];
  const ui = { floor: 1, room: skins.rooms[0].id, surfaces: ['floor'], kind: 'paint', family: 'White', query: '', open: false, collapsed: false };
  const roomById = new Map(skins.rooms.map((r) => [r.id, r]));
  ui.mode = 'finish';
  let furn = null;
  furn = createFurnitureUI(THREE, { $, deps: { ...deps, pickSurface: (ndc, cam, fl) => skins.pick(ndc, cam, fl) }, floors, getDesign: () => design, commit: (n, m) => commit(n, m), ui, rooms: skins.rooms });
  // false ceilings take the room's ceiling paint (other finishes would stretch on the boxes)
  const ceilingPaint = (fl, room) => { const f = finishById(S.getFinish(design, fl, room, 'ceiling'), design.custom); return f && (f.kind === 'paint' || (f.kind === 'custom' && f.base === 'paint')) ? skins.material(f) : null; };
  const shop = createLooksAndList({ $, deps, getDesign: () => design, commit: (n, m) => commit(n, m), ui, rooms: skins.rooms, floors, confirmInline: (b, t) => confirmInline(b, t) });
  const family = createFamilyUI({ $, deps, getDesign: () => design, commit: (n, m) => commit(n, m), confirmInline: (b, t) => confirmInline(b, t) });
  const light = createLightingUI(THREE, { $, deps, floors, getDesign: () => design, commit: (n, m) => commit(n, m), ui, rooms: skins.rooms, finishMaterial: ceilingPaint });

  // ---------- applying the design to the 3D skins ----------
  const finishFor = (fl, room, surf) => finishById(S.getFinish(design, fl, room, surf), design.custom);
  const splitFor = (fl, room, surf) => { const sp = S.getSplit(design, fl, room, surf); const low = sp && finishById(sp.low, design.custom); return low ? { h: sp.h / 1000, low } : null; };
  function refresh3D() { skins.apply(finishFor, splitFor); furn?.sync(); light?.sync(); deps.onSceneChanged?.(); }
  let saveT = 0;
  function commit(next, msg) {
    undo.push(design); if (undo.length > 60) undo.shift();
    design = next; refresh3D();
    clearTimeout(saveT); saveT = setTimeout(() => { const ok = S.save(design); setSaved(ok); }, 250);
    if (msg) deps.toast(msg);
    render();
  }
  function setSaved(ok) {
    const t = new Date(); const el = $('dSaved');
    if (el) el.textContent = ok ? `Saved in this browser at ${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Could not save in this browser (storage full or private mode). Export a file to keep your design.';
  }

  refresh3D();

  // ---------- picking ----------
  function select(fl, room, surfaces, fromTap) {
    ui.floor = fl; ui.room = room; ui.surfaces = [].concat(surfaces); ui.pendingSplit = 0; ui.target = 'upper';
    skins.highlight(fl, room, ui.surfaces);
    clearTimeout(select.t); select.t = setTimeout(() => skins.highlight(null), 1400);
    if (fromTap && ui.collapsed) setCollapsed(false);
    render();
  }
  function tap(ndc, camera, floor) {
    if (!ui.open || !floors.includes(floor)) return false;
    const hit = skins.pick(ndc, camera, floor);
    if (ui.mode === 'furn') { furn.deselect(); if (hit) { ui.floor = floor; ui.room = hit.room; } render(); return !!hit; }
    if (ui.mode === 'light') { if (hit) { ui.floor = floor; ui.room = hit.room; if (ui.collapsed) setCollapsed(false); } render(); return !!hit; }
    if (!hit) return false;
    select(hit.floor, hit.room, [hit.surface], true);
    return true;
  }
  // Pressing on a piece of furniture selects it (and switches to Furniture); dragging moves it.
  function pointerDown(ndc, camera, floor) {
    if (!ui.open || !floors.includes(floor)) return false;
    if (!furn.pointerDown(ndc, camera, floor)) return false;
    if (ui.mode !== 'furn') setMode('furn'); else render();
    return true;
  }
  function setMode(m) { ui.mode = m; if (m !== 'furn') furn.deselect(); render(); }

  // ---------- panel ----------
  function surfaceList(r) {
    const list = [{ id: 'floor', name: 'Floor', area: r.floorArea }, { id: 'ceiling', name: 'Ceiling', area: r.ceilingArea }];
    for (const w of r.walls) list.push({ id: w.id, name: `${w.name} · ${w.length.toFixed(2)} m`, area: w.area, wall: w });
    if (r.walls.length > 1) list.push({ id: '*walls', name: 'All walls', area: r.wallArea });
    return list;
  }
  function selectedArea(r) {
    let a = 0;
    for (const s of ui.surfaces) a += s === 'floor' ? r.floorArea : s === 'ceiling' ? r.ceilingArea : (r.walls.find((w) => w.id === s)?.area || 0);
    return a;
  }
  function status(r) {
    const site = design.site[r.id];
    if (site) {
      const dw = Math.abs(site.width - r.width), dd = Math.abs(site.depth - r.depth);
      return dw > 0.02 || dd > 0.02 ? { cls: 'warn', icon: '⚠', text: `Measured on site: ${site.width.toFixed(3)} × ${site.depth.toFixed(3)} m. Differs from the drawing by ${Math.round(Math.max(dw, dd) * 1000)} mm.` }
        : { cls: 'ok', icon: '✓', text: `Measured on site: ${site.width.toFixed(3)} × ${site.depth.toFixed(3)} m, matches the drawing.` };
    }
    if (r.note) return { cls: 'warn', icon: '⚠', text: r.note };
    return { cls: 'drawing', icon: '📐', text: 'From the architect\'s drawing (walls checked against the plan to about 5 mm). Not yet measured on site: re-measure after plastering before ordering anything made to size.' };
  }

  function swatchHTML(f) {
    const d = describeFinish(f);
    const sub = f.kind === 'paint' ? f.code : f.size ? `${f.size[0]}×${f.size[1]}` : f.plank ? `${f.plank[0]}×${f.plank[1]}` : f.brand || '';
    const bg = f.kind === 'paint' || (f.kind === 'custom' && f.base === 'paint') ? `background:${f.color}` : '';
    return `<button class="sw" data-fin="${esc(f.id)}" title="${esc(d)}" type="button"><i style="${bg}" data-thumb="${esc(f.id)}"></i><span>${esc(f.name)}</span><small>${esc(sub)}</small></button>`;
  }
  const thumbCache = new Map();
  function fillThumbs(root) {
    root.querySelectorAll('[data-thumb]').forEach((i) => {
      if (i.style.background) return;
      const f = finishById(i.dataset.thumb, design.custom); if (!f) return;
      let url = thumbCache.get(f.id);
      if (!url) {
        const dr = drawFinish(f); if (!dr) { i.style.background = f.color; return; }
        const c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d');
        // show about 1.2 m of the finish so tile and plank sizes read at a glance
        const sw = Math.min(dr.canvas.width, dr.canvas.width * (1.2 / dr.unit[0])), sh = Math.min(dr.canvas.height, dr.canvas.height * (1.2 / dr.unit[1]));
        g.drawImage(dr.canvas, 0, 0, sw, sh, 0, 0, 72, 72); url = c.toDataURL(); thumbCache.set(f.id, url);
      }
      i.style.backgroundImage = `url(${url})`; i.style.backgroundSize = 'cover';
    });
  }

  function finishesForKind() {
    if (ui.kind === 'mine') return design.custom;
    let list = KINDS[ui.kind].list;
    if (ui.kind === 'paint') {
      const q = ui.query.trim().toLowerCase();
      list = q ? list.filter((f) => f.name.toLowerCase().includes(q) || f.code.toLowerCase().includes(q)) : list.filter((f) => f.family === ui.family);
    }
    return list;
  }

  function render() {
    if (!ui.open) return;
    const r = roomById.get(ui.room);
    $('dMode').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === ui.mode));
    $('dFinishSec').classList.toggle('hidden', ui.mode !== 'finish'); $('dFurnSec').classList.toggle('hidden', ui.mode !== 'furn'); $('dLightSec').classList.toggle('hidden', ui.mode !== 'light'); $('dShopSec').classList.toggle('hidden', ui.mode !== 'list');
    $('dRoomBlock').classList.toggle('hidden', ui.mode === 'list');
    shop.renderLooks();
    if (ui.mode === 'list') shop.renderList();
    if (ui.mode === 'furn') furn.render();
    if (ui.mode === 'light') light.render();
    $('dFloors').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.df === ui.floor));
    // room select
    const sel = $('dRoom');
    if (!sel.options.length) sel.innerHTML = skins.rooms.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    sel.value = ui.room;
    const st = status(r);
    $('dRoomSize').innerHTML = `<span class="d-badge ${st.cls}">${st.icon}</span> ${esc(r.width.toFixed(2))} × ${esc(r.depth.toFixed(2))} m · ${sqft(r.floorArea)} sq ft · ceiling ${r.ceilingHeight.toFixed(2)} m`;
    $('dRoomNote').textContent = st.text; $('dRoomNote').className = `d-note ${st.cls}`;
    // surfaces
    const surfs = surfaceList(r);
    const isAll = ui.surfaces.length > 1 && r.walls.every((w) => ui.surfaces.includes(w.id));
    $('dSurf').innerHTML = surfs.map((s) => {
      const on = s.id === '*walls' ? isAll : !isAll && ui.surfaces.length === 1 && ui.surfaces[0] === s.id;
      const f = s.id[0] !== '*' && finishFor(ui.floor, r.id, s.id);
      return `<button type="button" data-s="${s.id}" class="${on ? 'on' : ''}">${esc(s.name)}${f ? ' <em>●</em>' : ''}</button>`;
    }).join('');
    // details of the selection
    const area = selectedArea(r);
    const cur = ui.surfaces.map((s) => finishFor(ui.floor, r.id, s));
    const same = cur.every((f) => f === cur[0]);
    const wall = ui.surfaces.length === 1 ? r.walls.find((w) => w.id === ui.surfaces[0]) : null;
    const ops = wall && wall.openings.length ? `<br>Openings: ${wall.openings.map((o) => `${esc(o.name)} ${(o.to - o.from).toFixed(2)} m${o.sill ? `, sill ${o.sill.toFixed(2)} m` : ''}`).join('; ')} (left out of the area)` : '';
    const label = ui.surfaces.length > 1 ? 'All walls' : surfs.find((s) => s.id === ui.surfaces[0])?.name || '';
    $('dSel').innerHTML = `<b>${esc(label)}</b> · ${m2(area)}${wall ? ` · ${mm(wall.length)} long, ${r.ceilingHeight.toFixed(2)} m high` : ''}${ops}
      <br>Finish: ${same ? (cur[0] ? `<b>${esc(describeFinish(cur[0]))}</b>` : 'none yet (as built)') : 'mixed'}`;
    // lower part (dado / tiles up to a height) for walls
    const wallSel = ui.surfaces.every((x) => x[0] === '-' || x[0] === '+');
    $('dSplit').classList.toggle('hidden', !wallSel);
    if (wallSel) {
      const sps = ui.surfaces.map((x) => S.getSplit(design, ui.floor, r.id, x));
      const sp0 = sps[0]; const sameSp = sps.every((x) => JSON.stringify(x) === JSON.stringify(sp0));
      if (document.activeElement !== $('dSplitH')) $('dSplitH').value = ui.pendingSplit ? String(ui.pendingSplit) : sameSp && sp0 ? String(sp0.h) : '';
      const on = !!(ui.pendingSplit || (sameSp && sp0));
      $('dTarget').classList.toggle('hidden', !on);
      if (!on) ui.target = 'upper';
      $('dTarget').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === ui.target));
      const lowF = sameSp && sp0 && finishById(sp0.low, design.custom);
      $('dSplitInfo').innerHTML = on ? `Lower part, up to ${(sameSp && sp0 ? sp0.h : ui.pendingSplit)} mm: <b>${lowF ? esc(describeFinish(lowF)) : 'choose a finish below'}</b><br>Upper part: <b>${same && cur[0] ? esc(describeFinish(cur[0])) : 'none yet (as built)'}</b>` : '';
    }
    const warn = same && cur[0] ? fitWarning(cur[0], r.id, ui.surfaces.length > 1 ? 'wall' : ui.surfaces[0]) : null;
    $('dWarn').textContent = warn ? `⚠ ${warn}` : ''; $('dWarn').classList.toggle('hidden', !warn);
    // finish picker
    $('dKinds').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === ui.kind));
    $('dPaintTools').classList.toggle('hidden', ui.kind !== 'paint');
    $('dFamilies').innerHTML = PAINT_FAMILIES.map((f) => `<button type="button" data-fam="${f}" class="${f === ui.family && !ui.query ? 'on' : ''}">${f}</button>`).join('');
    const list = finishesForKind();
    $('dGrid').innerHTML = list.length ? list.map(swatchHTML).join('') : `<p class="d-note">${ui.kind === 'mine' ? 'No finishes of your own yet. Add the exact product you choose in the shop below.' : 'Nothing matches.'}</p>`;
    $('dGrid').querySelectorAll('.sw').forEach((b) => b.classList.toggle('on', same && cur[0] && cur[0].id === b.dataset.fin));
    fillThumbs($('dGrid'));
    $('dKindNote').textContent = ui.kind === 'mine' ? 'Your own finishes are saved with the design and exported with it.' : KINDS[ui.kind].note;
    $('dMine').classList.toggle('hidden', ui.kind !== 'mine');
    // copy floor
    $('dCopy').innerHTML = floors.filter((f) => f !== ui.floor).map((f) => `<button type="button" data-copy="${f}">Copy ${FLOOR_NAMES[ui.floor]} design to ${FLOOR_NAMES[f]}</button>`).join('');
    $('dUndo').disabled = !undo.length;
    // site measurements
    const site = design.site[r.id];
    $('dSiteW').value = site ? site.width : ''; $('dSiteD').value = site ? site.depth : '';
    $('dSiteW').placeholder = r.width.toFixed(3); $('dSiteD').placeholder = r.depth.toFixed(3);
    $('dSiteLbl').textContent = `${r.name}: across (north–south) and deep (front–back), in metres`;
    $('dSizes').innerHTML = skins.rooms.map((x) => { const s = status(x); return `<tr data-room="${x.id}"><td>${esc(x.name)}</td><td>${x.width.toFixed(2)} × ${x.depth.toFixed(2)}</td><td>${sqft(x.floorArea)}</td><td class="${s.cls}" title="${esc(s.text)}">${s.icon}</td></tr>`; }).join('');
    const c = S.counts(design), ic = S.itemCounts(design);
    $('dCount').textContent = `${c[ui.floor] || 0} surfaces finished and ${ic[ui.floor] || 0} pieces of furniture on the ${FLOOR_NAMES[ui.floor]}`;
  }

  function setCollapsed(v) { ui.collapsed = v; $('designPanel').classList.toggle('collapsed', v); $('dCollapse').textContent = v ? '▴' : '▾'; $('dCollapse').setAttribute('aria-label', v ? 'Show the design panel' : 'Shrink the design panel'); }

  // ---------- wiring ----------
  $('dMode').onclick = (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  $('dFloors').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ui.floor = +b.dataset.df; deps.showFloor?.(ui.floor); render(); };
  $('dRoom').onchange = (e) => { select(ui.floor, e.target.value, ['floor']); };
  $('dGo').onclick = () => { const r = roomById.get(ui.room); deps.goToRoom(ui.floor, r); };
  $('dSurf').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const r = roomById.get(ui.room);
    select(ui.floor, ui.room, b.dataset.s === '*walls' ? r.walls.map((w) => w.id) : [b.dataset.s]);
  };
  $('dKinds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ui.kind = b.dataset.k; render(); };
  $('dFamilies').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ui.family = b.dataset.fam; ui.query = ''; $('dSearch').value = ''; render(); };
  $('dSearch').oninput = (e) => { ui.query = e.target.value; render(); };
  $('dSplitH').onchange = (e) => {
    const r = roomById.get(ui.room); const v = +e.target.value;
    const sp = S.getSplit(design, ui.floor, r.id, ui.surfaces[0]);
    if (!v) { ui.pendingSplit = 0; ui.target = 'upper'; commit(S.setSplit(design, ui.floor, r.id, ui.surfaces, null), 'One finish from floor to ceiling'); return; }
    if (sp) { commit(S.setSplit(design, ui.floor, r.id, ui.surfaces, { h: v, low: sp.low }), `Lower part now ${v} mm high`); return; }
    ui.pendingSplit = v; ui.target = 'low'; render(); deps.toast('Now choose the finish for the lower part');
  };
  $('dTarget').onclick = (e) => { const b = e.target.closest('button'); if (b) { ui.target = b.dataset.t; render(); } };
  $('dGrid').onclick = (e) => {
    const b = e.target.closest('.sw'); if (!b) return;
    const f = finishById(b.dataset.fin, design.custom); const r = roomById.get(ui.room);
    const wallSel = ui.surfaces.every((x) => x[0] === '-' || x[0] === '+');
    if (wallSel && ui.target === 'low') {
      const h = ui.pendingSplit || S.getSplit(design, ui.floor, r.id, ui.surfaces[0])?.h || 2100; ui.pendingSplit = 0;
      const warnL = fitWarning(f, r.id, 'wall');
      commit(S.setSplit(design, ui.floor, r.id, ui.surfaces, { h, low: f.id }), warnL ? `⚠ ${warnL}` : `${describeFinish(f)} on the lower ${h} mm`);
      ui.target = 'upper'; render(); return;
    }
    const warn = fitWarning(f, r.id, ui.surfaces.length > 1 ? 'wall' : ui.surfaces[0]);
    commit(S.setFinish(design, ui.floor, r.id, ui.surfaces, f.id), warn ? `⚠ ${warn}` : `${describeFinish(f)} on ${r.name}`);
  };
  $('dClear').onclick = () => { const r = roomById.get(ui.room); commit(S.setFinish(design, ui.floor, r.id, ui.surfaces, null), 'Finish removed'); };
  $('dUndo').onclick = () => { if (!undo.length) return; design = undo.pop(); refresh3D(); S.save(design); setSaved(true); render(); deps.toast('Undone'); };
  $('dCopy').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const to = +b.dataset.copy;
    if (!confirmInline(b, `Replace the ${FLOOR_NAMES[to]} design?`)) return;
    commit(S.copyFloor(design, ui.floor, to), `Copied to the ${FLOOR_NAMES[to]}`);
  };
  // Two taps instead of a browser dialog (dialogs block the 3D view on some phones).
  function confirmInline(btn, text) {
    if (btn.dataset.armed) return true;
    const old = btn.textContent; btn.dataset.armed = '1'; btn.textContent = `${text} Tap again to confirm`; btn.classList.add('arm');
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; btn.classList.remove('arm'); }, 6000);
    return false;
  }
  $('dSiteSave').onclick = () => {
    const w = parseFloat($('dSiteW').value), d = parseFloat($('dSiteD').value);
    if (!(w > 0.3 && w < 15 && d > 0.3 && d < 20)) { deps.toast('Enter both sizes in metres, e.g. 4.395'); return; }
    commit(S.setSite(design, ui.room, { width: w, depth: d }), 'Site measurement saved');
  };
  $('dSiteClear').onclick = () => commit(S.setSite(design, ui.room, null), 'Site measurement removed');
  $('dSizes').onclick = (e) => { const tr = e.target.closest('tr'); if (tr) select(ui.floor, tr.dataset.room, ['floor']); };
  $('dAddMine').onclick = () => {
    const name = $('dMyName').value.trim(); if (!name) { deps.toast('Give your finish a name'); return; }
    const base = $('dMyBase').value; const w = parseInt($('dMyW').value, 10), l = parseInt($('dMyL').value, 10);
    const f = { base, name, brand: $('dMyBrand').value.trim(), code: $('dMyCode').value.trim(), color: $('dMyColor').value, uses: ['floor', 'wall', 'ceiling'] };
    if (base === 'tile' || base === 'stone') f.size = [w > 0 ? w : 600, l > 0 ? l : 600];
    if (base === 'wood') f.plank = [w > 0 ? w : 195, l > 0 ? l : 1200];
    const { design: next } = S.addCustom(design, f);
    commit(next, `${name} added to My finishes`);
    ['dMyName', 'dMyBrand', 'dMyCode'].forEach((id) => ($(id).value = ''));
  };
  $('dExport').onclick = () => {
    const blob = new Blob([S.serialize(design)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `kukade-design-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    deps.toast('Design file downloaded');
  };
  $('dImport').onclick = () => $('dImportFile').click();
  $('dImportFile').onchange = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const r = S.parse(await file.text());
    if (r.errors) { $('dImportMsg').textContent = r.errors.join(' '); return; }
    $('dImportMsg').textContent = `Loaded "${file.name}". Undo puts your previous design back.`;
    commit(r.design, 'Design loaded from file');
  };
  // Print / save as PDF: the report goes into #printRoot, which is all the print stylesheet shows.
  function printReport() {
    const root = $('printRoot');
    root.innerHTML = buildReport(design, skins.rooms, { floors: ui.listScope === 'floor' && ui.mode === 'list' ? [ui.floor] : floors });
    document.body.classList.add('printing');
    const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }
  $('dPrint').onclick = printReport; $('dPrint2').onclick = printReport;
  $('dClose').onclick = () => close();
  $('dCollapse').onclick = () => setCollapsed(!ui.collapsed);
  $('dSample').onchange = (e) => deps.setSampleFurniture(e.target.checked);

  function open(ctx = {}) {
    ui.open = true; $('designPanel').classList.remove('hidden'); setCollapsed(false);
    if (ctx.floor && floors.includes(ctx.floor)) ui.floor = ctx.floor;
    if (ctx.room) { const r = skins.rooms.find((x) => x.name === ctx.room); if (r) { ui.room = r.id; ui.surfaces = ['floor']; } }
    $('dSample').checked = deps.sampleFurniture();
    setSaved(true); render();
  }
  function close() { ui.open = false; furn.deselect(); $('designPanel').classList.add('hidden'); skins.highlight(null); deps.onClose?.(); }

  return { open, close, tap, pointerDown, pointerMove: (ndc, cam) => furn.pointerMove(ndc, cam), pointerUp: () => furn.pointerUp(), dragging: () => !!furn.fu.drag, furn, light, shop, family, setMode, isOpen: () => ui.open, get design() { return design; }, skins, ui, render };
}
