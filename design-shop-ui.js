// Design mode, steps 6 and 7 in the panel: looks (keep several designs, flip between two to compare
// them) and the shopping list with your own prices.

import * as S from './design-state.js';
import { shoppingList, budget, toCSV, inr, PAINT } from './design-shop.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FLOOR_NAMES = { 1: '1st floor', 2: '2nd floor', 3: '3rd floor' };

export function createLooksAndList({ $, deps, getDesign, commit, ui, rooms, floors, confirmInline }) {
  ui.compareWith = null; ui.listScope = 'all';
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));

  // ---------- looks ----------
  function renderLooks() {
    const d = getDesign(); const ids = Object.keys(d.looks);
    $('dLook').innerHTML = ids.map((id) => `<option value="${id}"${id === d.active ? ' selected' : ''}>${esc(d.looks[id].name)}</option>`).join('');
    if (!ui.compareWith || !d.looks[ui.compareWith] || ui.compareWith === d.active) ui.compareWith = ids.find((x) => x !== d.active) || null;
    $('dLookFlip').disabled = !ui.compareWith;
    $('dLookFlip').textContent = ui.compareWith ? `⇄ ${d.looks[ui.compareWith].name}` : '⇄ Compare';
    $('dLookDel').disabled = ids.length < 2;
    let info = ids.length < 2 ? 'Tap “New look” to try another idea without losing this one.' : '';
    if (ui.compareWith) {
      const df = S.lookDiff(d, d.active, ui.compareWith, ui.floor);
      const parts = df.rooms.map((r) => roomName.get(r) || r);
      if (df.furniture) parts.push('furniture');
      info = parts.length ? `On the ${FLOOR_NAMES[ui.floor]} it differs from “${esc(d.looks[ui.compareWith].name)}” in: ${esc(parts.join(', '))}.` : `Same as “${esc(d.looks[ui.compareWith].name)}” on the ${FLOOR_NAMES[ui.floor]}.`;
    }
    $('dLookInfo').innerHTML = info;
  }
  $('dLook').onchange = (e) => { const prev = getDesign().active; ui.compareWith = prev; commit(S.setActiveLook(getDesign(), e.target.value), `Showing “${getDesign().looks[e.target.value]?.name}”`); };
  $('dLookFlip').onclick = () => {
    const d = getDesign(); const to = ui.compareWith; if (!to) return;
    ui.compareWith = d.active; commit(S.setActiveLook(d, to), `Showing “${d.looks[to].name}”`);
  };
  $('dLookNew').onclick = () => {
    const d = getDesign(); const n = Object.keys(d.looks).length + 1;
    const prev = d.active; const r = S.addLook(d, `Look ${n}`);
    ui.compareWith = prev; commit(r.design, `New look “Look ${n}”: a copy of “${d.looks[prev].name}”. Change it freely, then flip with ⇄ to compare.`);
  };
  $('dLookRename').onclick = () => {
    const box = $('dLookName'); const row = $('dLookRenameRow');
    if (row.classList.contains('hidden')) { row.classList.remove('hidden'); box.value = getDesign().looks[getDesign().active].name; box.focus(); return; }
    const v = box.value.trim(); row.classList.add('hidden'); if (v) commit(S.renameLook(getDesign(), getDesign().active, v), `Renamed to “${v.slice(0, 40)}”`);
  };
  $('dLookName').onkeydown = (e) => { if (e.key === 'Enter') $('dLookRename').click(); };
  $('dLookDel').onclick = (e) => {
    const d = getDesign(); if (Object.keys(d.looks).length < 2) return;
    if (!confirmInline(e.currentTarget, `Delete “${d.looks[d.active].name}”?`)) return;
    commit(S.deleteLook(d, d.active), 'Look deleted (Undo brings it back)');
  };

  // ---------- shopping list ----------
  let lines = [];
  function renderList() {
    const d = getDesign();
    const fl = ui.listScope === 'all' ? floors : [ui.floor];
    lines = shoppingList(d, rooms, { floors: fl });
    $('dListScope').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sc === (ui.listScope === 'all' ? 'all' : 'floor')));
    $('dListScope').querySelector('[data-sc="floor"]').textContent = FLOOR_NAMES[ui.floor];
    const prices = d.prices || {};
    if (!lines.length) { $('dList').innerHTML = '<p class="d-note">Nothing to buy yet. Choose finishes, furniture, ceilings and lights first.</p>'; $('dBudget').textContent = ''; return; }
    let html = '', group = '';
    for (const L of lines) {
      if (L.group !== group) { group = L.group; html += `<h4 class="d-h">${esc(group)}</h4>`; }
      const p = prices[L.key];
      html += `<div class="d-line"><div class="d-lq"><b>${esc(fmtQty(L.qty))} ${esc(L.unit)}</b> ${esc(L.name)}</div>
        <small>${esc(L.detail)}</small><small class="d-where">${esc(L.where.join(' · '))}</small>
        <label class="d-price">₹ per ${esc(unitName(L.unit))} <input type="number" min="0" step="1" inputmode="decimal" data-price="${esc(L.key)}" value="${p ?? ''}" placeholder="price"> ${p ? `= <b>${inr(p * L.qty)}</b>` : ''}</label></div>`;
    }
    $('dList').innerHTML = html;
    const b = budget(lines, prices);
    $('dBudget').innerHTML = `<b>Total so far: ${inr(b.total)}</b> · ${b.priced} of ${lines.length} lines have a price.${b.missing.length ? ' Type the price you are quoted for the rest; nothing is guessed.' : ''} Labour, transport and GST are not included unless you put them in the price.`;
    $('dListNote').textContent = `Paint: ${PAINT.source}`;
  }
  const fmtQty = (q) => (Number.isInteger(q) ? String(q) : q.toFixed(2));
  const unitName = (u) => ({ L: 'litre', 'm²': 'm²', m: 'metre', pcs: 'piece', rolls: 'roll' }[u] || u);
  $('dList').addEventListener('change', (e) => {
    const i = e.target.closest('[data-price]'); if (!i) return;
    const v = parseFloat(i.value);
    if (i.value !== '' && !(v >= 0 && v < 1e8)) { deps.toast('Type a price in rupees'); return; }
    commit(S.setPrice(getDesign(), i.dataset.price, i.value === '' ? 0 : v));
  });
  $('dListScope').onclick = (e) => { const b = e.target.closest('[data-sc]'); if (!b) return; ui.listScope = b.dataset.sc; renderList(); };
  $('dListCSV').onclick = () => {
    const csv = '﻿' + toCSV(lines, getDesign().prices || {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `kukade-shopping-list-${getDesign().looks[getDesign().active].name.replace(/[^a-z0-9]+/gi, '-')}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    deps.toast('Shopping list downloaded (opens in Excel or Google Sheets)');
  };

  return { renderLooks, renderList, lines: () => lines };
}
