// Design mode, step 5 panel: false ceiling and lights for the selected room, with the beams that
// show below the ceiling, an estimate of the light level, problems, and a day / evening / night
// preview. The 3D part is design-ceiling-3d.js.

import * as S from './design-state.js';
import { beamsIn, BEAM_BOTTOM, BEAM_SOURCE, CEILING_TYPES, FITTINGS, CCT, luxOf, watts, targetLux, suggestLights, ceilingProblems, perimeter } from './design-ceiling.js';
import { createCeilings } from './design-ceiling-3d.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createLightingUI(THREE, { $, deps, floors, getDesign, commit, ui, rooms, finishMaterial }) {
  const ceil = createCeilings(THREE, { levelY: deps.levelY, levelGroups: deps.levelGroups, floors, rooms });
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const look = () => { const d = getDesign(); return d.looks[d.active]; };

  function sync() {
    const lamps = ceil.sync(look(), finishMaterial);
    deps.onLampsChanged?.(lamps, Object.values(ceil.groups), ceil.litRooms);
  }

  const room = () => roomById.get(ui.room);
  const getC = () => S.getCeiling(getDesign(), ui.floor, ui.room);
  const getL = () => S.getLights(getDesign(), ui.floor, ui.room);
  const setC = (c, msg) => commit(S.setCeiling(getDesign(), ui.floor, ui.room, c), msg);
  const setL = (list, msg) => commit(S.setLights(getDesign(), ui.floor, ui.room, list), msg);

  function render() {
    const r = room(); if (!r) return;
    const c = getC(), L = getL(), type = c?.type || 'none';
    const beams = beamsIn(r);
    $('dBeams').innerHTML = beams.length
      ? `<b>Beam${beams.length > 1 ? 's' : ''} in this room:</b> ${beams.map((b) => `${esc(b.id)} (${esc(b.where)})`).join('; ')}. Bottom at ${BEAM_BOTTOM.toFixed(2)} m, 230 mm wide. <span class="d-src">${esc(BEAM_SOURCE)}</span>`
      : `No beam crosses this room below the ceiling (beams sit on the walls). <span class="d-src">${esc(BEAM_SOURCE)}</span>`;
    $('dCType').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.ct === type));
    $('dCTypeNote').textContent = CEILING_TYPES[type].note;
    $('dCDims').classList.toggle('hidden', type === 'none');
    $('dCBandRow').classList.toggle('hidden', !(type === 'border' || type === 'cove'));
    if (document.activeElement !== $('dCH')) $('dCH').value = c?.h ?? 2850;
    if (document.activeElement !== $('dCBand')) $('dCBand').value = c?.band ?? 600;
    // lights
    $('dLList').innerHTML = L.length ? L.map((l, i) => {
      const f = FITTINGS[l.kind] || { name: l.kind };
      const qty = f.perMetre ? `<input type="number" step="0.1" min="0.5" max="60" data-li="${i}" data-f="metres" value="${l.metres ?? perimeter(r).toFixed(2)}" aria-label="Metres"> m`
        : `<input type="number" step="1" min="1" max="40" data-li="${i}" data-f="count" value="${l.count ?? 1}" aria-label="How many"> ×`;
      const cct = f.fan ? '' : `<select data-li="${i}" data-f="cct" aria-label="Light colour">${Object.entries(CCT).map(([k, v]) => `<option value="${k}"${(l.cct || 'warm') === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`;
      return `<li>${qty} <span>${esc(f.name)}</span> ${cct}<button class="icon sm" data-ldel="${i}" type="button" aria-label="Remove">✕</button></li>`;
    }).join('') : '<li class="d-empty">No lights yet. Add fittings or tap “Suggest lights”.</li>';
    const [lo, hi] = targetLux(r.id); const lux = luxOf(r, L); const w = watts(r, L);
    const lit = L.some((l) => !FITTINGS[l.kind]?.fan);
    $('dLux').innerHTML = lit ? `About <b>${lux} lux</b> on average (aim for ${lo}–${hi} lux in this room) · ${w} W in all. <span class="d-src">Estimate from typical LED lumens; the real level depends on the fittings you buy.</span>`
      : `Aim for ${lo}–${hi} lux in this room.`;
    const probs = ceilingProblems(r, c, L);
    $('dLProbs').innerHTML = probs.length ? probs.map((p) => `<li class="${p.level}">${p.level === 'info' ? 'ℹ' : '⚠'} ${esc(p.text)}</li>`).join('') : '<li class="ok">✓ No problems found.</li>';
    $('dLPreview').querySelectorAll('button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.t - (deps.timeOfDay?.() ?? -1)) < 0.01));
  }

  function setType(t) {
    const c = getC();
    if (t === 'none') { setC(null, 'No false ceiling'); return; }
    const L = getL();
    // a ceiling under a beam starts just below it, otherwise at 2.85 m
    const h = c?.h ?? (beamsIn(room()).length ? Math.round((BEAM_BOTTOM - 0.05) * 1000) : 2850);
    setC({ type: t, h, band: c?.band ?? 600 }, CEILING_TYPES[t].name);
    if (t === 'cove' && !L.some((l) => l.kind === 'cove')) setL([...L, { kind: 'cove', metres: +perimeter(room()).toFixed(2), cct: 'warm' }]);
  }

  // events
  $('dCType').addEventListener('click', (e) => { const b = e.target.closest('[data-ct]'); if (b) setType(b.dataset.ct); });
  $('dCH').addEventListener('change', () => {
    const v = Math.round(+$('dCH').value); const c = getC(); if (!c) return;
    if (!(v >= 2100 && v <= 3050)) { deps.toast('Ceiling height: 2100 to 3050 mm'); render(); return; }
    setC({ ...c, h: v });
  });
  $('dCBand').addEventListener('change', () => {
    const v = Math.round(+$('dCBand').value); const c = getC(); if (!c) return;
    if (!(v >= 300 && v <= 1500)) { deps.toast('Band width: 300 to 1500 mm'); render(); return; }
    setC({ ...c, band: v });
  });
  $('dLAddBtn').addEventListener('click', () => {
    const k = $('dLAddKind').value; const f = FITTINGS[k]; if (!f) return;
    const item = f.perMetre ? { kind: k, metres: +perimeter(room()).toFixed(2), cct: 'warm' } : f.fan ? { kind: k, count: 1 } : { kind: k, count: k === 'down' ? 4 : 1, cct: 'warm' };
    setL([...getL(), item], `Added: ${f.name}`);
  });
  $('dLSuggest').addEventListener('click', () => { const c = getC(); setL(suggestLights(room(), c?.type || 'none').map((l) => (FITTINGS[l.kind].fan ? l : { ...l, cct: 'warm' })), 'Suggested lights for this room'); });
  $('dLList').addEventListener('change', (e) => {
    const el = e.target.closest('[data-li]'); if (!el) return;
    const L = structuredClone(getL()); const l = L[+el.dataset.li]; if (!l) return;
    if (el.dataset.f === 'cct') l.cct = el.value;
    else { const v = +el.value; if (!(v > 0 && v <= 60)) { render(); return; } l[el.dataset.f] = el.dataset.f === 'count' ? Math.round(v) : +v.toFixed(2); }
    setL(L);
  });
  $('dLList').addEventListener('click', (e) => { const b = e.target.closest('[data-ldel]'); if (!b) return; const L = getL().filter((_, i) => i !== +b.dataset.ldel); setL(L, 'Light removed'); });
  $('dLPreview').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; deps.setTimeOfDay?.(+b.dataset.t); render(); });
  $('dLAddKind').innerHTML = Object.entries(FITTINGS).map(([k, f]) => `<option value="${k}">${esc(f.name)}</option>`).join('');

  return { sync, render, ceil };
}
