// Design mode, step 8: a printable report of the design (save it as a PDF from the print screen)
// for the family, the carpenter, the tiler, the electrician and the painter. Pure HTML strings, so
// it can be tested without a browser.
//
// For each room: its size and whether it was measured on site, a plan with north up (walls,
// doors and windows, furniture with sizes), the finish on every surface with codes, the false
// ceiling, lights and fan. Then the shopping list with your prices.

import { finishById, describeFinish } from './design-catalog.js';
import { ITEM_BY_ID, footprint } from './design-furniture.js';
import { FITTINGS, CCT, CEILING_TYPES, beamsIn, luxOf, targetLux } from './design-ceiling.js';
import { shoppingList, budget, inr } from './design-shop.js';
import { sqft, fmtFtIn } from './design-rooms.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FLOOR_NAMES = { 1: '1st floor', 2: '2nd floor', 3: '3rd floor' };
const SURF_NAMES = { floor: 'Floor', ceiling: 'Ceiling', '-x': 'North wall', '+x': 'South wall', '-z': 'East wall (front)', '+z': 'West wall (rear)' };

// Plan of one room, north up and east on the right (x runs north to south, z east to west).
export function roomPlanSVG(room, items = []) {
  const pad = 0.45, W = room.z[1] - room.z[0], H = room.x[1] - room.x[0];
  const s = 260 / Math.max(W, H, 2.5);
  const X = (z) => (pad + (room.z[1] - z)) * s, Y = (x) => (pad + (x - room.x[0])) * s;
  const w = (W + 2 * pad) * s, h = (H + 2 * pad) * s;
  let g = `<rect x="${X(room.z[1])}" y="${Y(room.x[0])}" width="${W * s}" height="${H * s}" fill="#fbfaf7" stroke="#222" stroke-width="3"/>`;
  // doors and windows: white gaps in the wall with their tag
  for (const wall of room.walls) for (const o of wall.openings) {
    const vert = wall.axis === 'z';
    const [x1, y1, x2, y2] = vert ? [X(wall.c), Y(o.from), X(wall.c), Y(o.to)] : [X(o.to), Y(wall.c), X(o.from), Y(wall.c)];
    const col = ['window', 'vent', 'box'].includes(o.type) ? '#5b9bd5' : '#fff';
    g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="5"/>`;
    g += `<text x="${(x1 + x2) / 2 + (vert ? (wall.dir < 0 ? 6 : -6) : 0)}" y="${(y1 + y2) / 2 + (vert ? 3 : wall.dir < 0 ? 12 : -5)}" font-size="9" text-anchor="${vert ? (wall.dir < 0 ? 'end' : 'start') : 'middle'}" fill="#555">${esc(o.tag || '')}</text>`;
  }
  // furniture
  for (const p of items) {
    const f = footprint(p); const def = ITEM_BY_ID.get(p.type);
    const x = X(f.z1), y = Y(f.x0), ww = (f.z1 - f.z0) * s, hh = (f.x1 - f.x0) * s;
    g += `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="#e9dfcf" stroke="#8a6b45" stroke-width="1"/>`;
    if (ww > 26 && hh > 12) g += `<text x="${x + ww / 2}" y="${y + hh / 2 + 3}" font-size="8" text-anchor="middle" fill="#3b2a17">${esc((def?.name || p.type).split(/[,(]/)[0].trim().slice(0, Math.floor(ww / 4.5)))}</text>`;
  }
  // overall sizes and the north arrow
  g += `<text x="${X(room.z[1]) + (W * s) / 2}" y="${Y(room.x[0]) - 8}" font-size="10" text-anchor="middle">${W.toFixed(2)} m</text>`;
  g += `<text x="${X(room.z[0]) + 8}" y="${Y(room.x[0]) + (H * s) / 2}" font-size="10" transform="rotate(90 ${X(room.z[0]) + 8} ${Y(room.x[0]) + (H * s) / 2})" text-anchor="middle">${H.toFixed(2)} m</text>`;
  g += `<text x="${w - 14}" y="14" font-size="10" text-anchor="middle">N</text><path d="M${w - 14} 17 l-4 10 h8 z" fill="#222"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" class="r-plan" role="img" aria-label="Plan of ${esc(room.name)}">${g}</svg>`;
}

const inRoom = (p, r) => p.x >= r.x[0] && p.x <= r.x[1] && p.z >= r.z[0] && p.z <= r.z[1];

function siteText(design, r) {
  const s = design.site?.[r.id];
  if (s) return `Measured on site: ${s.width.toFixed(3)} × ${s.depth.toFixed(3)} m`;
  return r.note ? `⚠ ${r.note}` : 'From the architect\'s drawing, not yet measured on site. Re-measure after plastering before ordering anything made to size.';
}

export function buildReport(design, rooms, { floors = [1, 2, 3], title = 'Kukade Residency: interior design', date = new Date() } = {}) {
  const lk = design.looks[design.active];
  let html = `<header class="r-head"><h1>${esc(title)}</h1><p>Look: <b>${esc(lk.name)}</b> · ${esc(date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }))}</p>
    <p class="r-small">Sizes come from the architect's drawings (walls checked to about 5 mm) unless a room says it was measured on site. Paint colours on screen are approximate: check the shade card. Quantities include the usual extra for cutting.</p></header>`;
  for (const fl of floors) {
    const F = lk.floors?.[fl] || {}, SP = lk.splits?.[fl] || {}, C = lk.ceilings?.[fl] || {}, LT = lk.lights?.[fl] || {}, IT = lk.items?.[fl] || [];
    const used = rooms.filter((r) => Object.keys(F).some((k) => k.startsWith(r.id + ':')) || Object.keys(SP).some((k) => k.startsWith(r.id + ':')) || C[r.id] || LT[r.id]?.length || IT.some((p) => inRoom(p, r)));
    if (!used.length) continue;
    html += `<h2 class="r-floor">${FLOOR_NAMES[fl]}</h2>`;
    for (const r of used) {
      const items = IT.filter((p) => inRoom(p, r));
      const rows = [];
      for (const surf of ['floor', 'ceiling', ...r.walls.map((w) => w.id)]) {
        const f = finishById(F[`${r.id}:${surf}`], design.custom); const sp = SP[`${r.id}:${surf}`];
        const low = sp && finishById(sp.low, design.custom);
        if (!f && !low) continue;
        const wall = r.walls.find((w) => w.id === surf);
        const area = surf === 'floor' ? r.floorArea : surf === 'ceiling' ? r.ceilingArea : wall?.area || 0;
        rows.push(`<tr><td>${esc(SURF_NAMES[surf] || surf)}${wall ? ` (${wall.length.toFixed(2)} m)` : ''}</td><td>${low ? `Up to ${sp.h} mm: <b>${esc(describeFinish(low))}</b><br>Above: ` : ''}${f ? `<b>${esc(describeFinish(f))}</b>` : 'as built'}</td><td>${area.toFixed(2)} m²</td></tr>`);
      }
      const c = C[r.id], L = LT[r.id] || [];
      let ceil = '';
      if (c && c.type !== 'none') ceil += `<p><b>False ceiling:</b> ${esc(CEILING_TYPES[c.type].name)} at ${(c.h / 1000).toFixed(2)} m${c.band && c.type !== 'flat' ? `, band ${c.band} mm` : ''}.</p>`;
      const beams = beamsIn(r);
      if (beams.length) ceil += `<p class="r-small">Beam${beams.length > 1 ? 's' : ''} ${esc(beams.map((b) => b.id).join(', '))}: bottom at 2.70 m. Check on site.</p>`;
      if (L.length) {
        const [lo, hi] = targetLux(r.id);
        ceil += `<p><b>Lights:</b> ${L.map((l) => { const f = FITTINGS[l.kind]; return esc(`${f.perMetre ? `${l.metres} m` : `${l.count || 1} ×`} ${f.name}${f.fan ? '' : `, ${CCT[l.cct || 'warm'].name}`}`); }).join('; ')}. About ${luxOf(r, L)} lux (aim ${lo}–${hi}).</p>`;
      }
      const fur = items.length ? `<table class="r-t"><tr><th>Furniture</th><th>Size W × D × H (mm)</th><th>Colour</th></tr>${items.map((p) => `<tr><td>${esc(ITEM_BY_ID.get(p.type)?.name || p.type)}</td><td>${p.w} × ${p.d} × ${p.h}${p.elev ? ` (from ${p.elev} mm up)` : ''}</td><td>${esc(p.color || '')}</td></tr>`).join('')}</table>` : '';
      html += `<section class="r-room"><h3>${esc(r.name)} <span>${r.width.toFixed(2)} × ${r.depth.toFixed(2)} m · ${sqft(r.floorArea)} sq ft · ${esc(fmtFtIn(r.width))} × ${esc(fmtFtIn(r.depth))}</span></h3>
        <p class="r-small">${esc(siteText(design, r))}</p>
        <div class="r-cols"><div>${roomPlanSVG(r, items)}</div><div>${rows.length ? `<table class="r-t"><tr><th>Surface</th><th>Finish</th><th>Area</th></tr>${rows.join('')}</table>` : ''}${ceil}</div></div>${fur}</section>`;
    }
  }
  const lines = shoppingList(design, rooms, { floors });
  if (lines.length) {
    const prices = design.prices || {}; const b = budget(lines, prices);
    html += `<section class="r-list"><h2>Shopping list</h2><table class="r-t"><tr><th>Item</th><th>Qty</th><th>How worked out · where</th><th>₹ / unit</th><th>Cost</th></tr>${lines.map((L) => `<tr><td>${esc(L.name)}</td><td>${L.qty} ${esc(L.unit)}</td><td class="r-small">${esc(L.detail)}<br>${esc(L.where.join(' · '))}</td><td>${prices[L.key] ? inr(prices[L.key]) : ''}</td><td>${prices[L.key] ? inr(prices[L.key] * L.qty) : ''}</td></tr>`).join('')}
      <tr><td colspan="4"><b>Total of priced lines</b> (${b.priced} of ${lines.length})</td><td><b>${inr(b.total)}</b></td></tr></table></section>`;
  }
  return html;
}
