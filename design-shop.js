// Design mode, step 7: the shopping list and budget, worked out from the design. Pure functions
// (no DOM, no Three.js) so they can be tested.
//
// Quantities are for ordering, with the usual extra for cutting and breakage, and every line says
// how it was worked out. Prices are never guessed: you type the price you were quoted per unit, and
// the budget adds up only the lines that have a price.

import { finishById, describeFinish } from './design-catalog.js';
import { ITEM_BY_ID, nameOf } from './design-furniture.js';
import { FITTINGS, CCT, CEILING_TYPES, perimeter } from './design-ceiling.js';

// Paint: Asian Paints' data sheet for Royale Luxury Matt gives a theoretical spread of 14.5 m² per
// litre per coat. Real walls take more, so we add 10%. Two coats on top of primer and putty.
export const PAINT = { spread: 14.5, coats: 2, extra: 0.10, source: 'Asian Paints technical data sheet (Royale Luxury Matt): 14.5 m² per litre per coat in theory; 2 coats; +10% for real walls. Other ranges differ: check the tin.' };
// Extra for cutting and breakage (what Indian tile and flooring shops usually advise).
export const WASTE = { straight: 0.10, pattern: 0.15, stone: 0.15, wallpaper: 0.15 };
export const ROLL_M2 = 0.53 * 10;

const r2 = (v) => Math.round(v * 100) / 100;

// Area of the lower part (0..h m) of a wall, from its solid pieces.
export function lowerArea(wall, h) {
  return wall.pieces.reduce((s, p) => s + (p.to - p.from) * Math.max(0, Math.min(p.y1, h) - Math.max(p.y0, 0)), 0);
}

// Every finished surface with its area: [{ floor, room, surface, finish, area, part }]
export function surfaces(design, rooms, floors = [1, 2, 3]) {
  const lk = design.looks[design.active]; const out = [];
  for (const fl of floors) {
    const F = lk.floors?.[fl] || {}; const SP = lk.splits?.[fl] || {};
    for (const r of rooms) {
      const add = (surface, id, area, part) => { if (id && area > 0) out.push({ floor: fl, room: r.id, roomName: r.name, surface, finish: id, area, part }); };
      add('floor', F[`${r.id}:floor`], r.floorArea, 'floor');
      add('ceiling', F[`${r.id}:ceiling`], r.ceilingArea, 'ceiling');
      for (const w of r.walls) {
        const sp = SP[`${r.id}:${w.id}`];
        if (sp) { const lo = lowerArea(w, sp.h / 1000); add(w.id, sp.low, lo, 'wall-low'); add(w.id, F[`${r.id}:${w.id}`], w.area - lo, 'wall'); }
        else add(w.id, F[`${r.id}:${w.id}`], w.area, 'wall');
      }
    }
  }
  return out;
}

const baseKind = (f) => (f.kind === 'custom' ? f.base || 'other' : f.kind);
const sizeOf = (f) => f.size || f.plank || null;

// The shopping list: [{ key, group, name, detail, qty, unit, where }]
export function shoppingList(design, rooms, { floors = [1, 2, 3] } = {}) {
  const lines = new Map();
  const line = (key, base) => { if (!lines.has(key)) lines.set(key, { key, qty: 0, area: 0, where: new Set(), ...base }); return lines.get(key); };
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const fl = (n) => ['', '1st', '2nd', '3rd'][n];

  // finishes
  for (const s of surfaces(design, rooms, floors)) {
    const f = finishById(s.finish, design.custom); if (!f) continue;
    const L = line(`fin:${f.id}`, { group: groupOf(f), name: describeFinish(f), finish: f });
    L.area += s.area; L.where.add(`${fl(s.floor)} ${s.roomName}`);
    // skirting in the same tile or stone along the walls of a tiled floor
    if (s.part === 'floor' && ['tile', 'stone'].includes(baseKind(f))) {
      const S = line(`skirt:${f.id}`, { group: 'Skirting', name: `Skirting, 100 mm high, cut from: ${describeFinish(f)}`, unit: 'm', finish: f });
      S.qty += roomById.get(s.room).skirting; S.where.add(`${fl(s.floor)} ${s.roomName}`);
    }
  }
  for (const L of lines.values()) {
    if (L.key.startsWith('skirt:')) { L.qty = Math.ceil(L.qty * 1.05); L.detail = `${L.qty} running metres (walls of the tiled rooms, less door openings, +5%)`; continue; }
    const f = L.finish, k = baseKind(f), a = L.area;
    if (k === 'paint') {
      const litres = Math.ceil((a * PAINT.coats / PAINT.spread) * (1 + PAINT.extra));
      Object.assign(L, { qty: litres, unit: 'L', detail: `${r2(a)} m² × ${PAINT.coats} coats ÷ ${PAINT.spread} m²/L + ${PAINT.extra * 100}% = ${litres} L. Plus primer and putty for the same area (ask your painter).` });
    } else if (k === 'wallpaper') {
      const rolls = Math.ceil((a * (1 + WASTE.wallpaper)) / ROLL_M2);
      Object.assign(L, { qty: rolls, unit: 'rolls', detail: `${r2(a)} m² + ${WASTE.wallpaper * 100}% for pattern matching ÷ ${ROLL_M2} m² a roll (0.53 × 10 m) = ${rolls} rolls` });
    } else {
      const w = k === 'stone' ? WASTE.stone : f.herringbone || f.look === 'moroccan' ? WASTE.pattern : WASTE.straight;
      const order = r2(a * (1 + w)); const sz = sizeOf(f);
      const pcs = sz && k !== 'stone' ? Math.ceil(order / ((sz[0] / 1000) * (sz[1] / 1000))) : null;
      Object.assign(L, { qty: order, unit: 'm²', pieces: pcs,
        detail: `${r2(a)} m² + ${w * 100}% for cutting = ${order} m²${pcs ? ` ≈ ${pcs} pieces of ${sz[0]} × ${sz[1]} mm (boxes: pieces per box differ by brand)` : ''}${k === 'stone' ? '. Choose the actual slabs at the yard.' : ''}` });
    }
  }

  // ceilings and lights
  const lk = design.looks[design.active];
  for (const n of floors) {
    for (const [roomId, c] of Object.entries(lk.ceilings?.[n] || {})) {
      const r = roomById.get(roomId); if (!r || !c || c.type === 'none') continue;
      const W = r.x[1] - r.x[0], D = r.z[1] - r.z[0];
      const b = Math.min((c.band ?? 600) / 1000, W / 2.5, D / 2.5);
      const area = c.type === 'flat' ? W * D : W * D - (W - 2 * b) * (D - 2 * b) + 2 * (W - 2 * b + D - 2 * b) * 0.15;
      const L = line(`ceil:${c.type}`, { group: 'False ceiling', name: `${CEILING_TYPES[c.type].name}`, unit: 'm²' });
      L.area += area; L.where.add(`${fl(n)} ${r.name} at ${(c.h / 1000).toFixed(2)} m`);
    }
    for (const [roomId, list] of Object.entries(lk.lights?.[n] || {})) {
      const r = roomById.get(roomId); if (!r) continue;
      for (const l of list) {
        const f = FITTINGS[l.kind]; if (!f) continue;
        const key = `light:${l.kind}:${f.fan ? '' : l.cct || 'warm'}`;
        const L = line(key, { group: f.fan ? 'Fans' : 'Lights', name: `${f.name}${f.fan ? '' : `, ${CCT[l.cct || 'warm'].name}`}`, unit: f.perMetre ? 'm' : 'pcs' });
        L.qty += f.perMetre ? (l.metres || perimeter(r)) : (l.count || 1); L.where.add(`${fl(n)} ${r.name}`);
      }
    }
  }
  for (const L of lines.values()) {
    if (L.key.startsWith('ceil:')) { L.qty = r2(L.area); L.detail = `${L.qty} m² of gypsum board ceiling (band includes its 150 mm upstand). Contractors quote per m² or sq ft.`; }
    if (L.key.startsWith('light:')) { L.qty = r2(L.qty); if (L.unit === 'm') { L.qty = Math.ceil(L.qty); L.detail = `${L.qty} m of strip, plus drivers`; } else L.detail = `${L.qty} pieces`; }
  }

  // furniture: identical pieces (type, size, colour) together
  for (const n of floors) {
    for (const p of lk.items?.[n] || []) {
      const def = ITEM_BY_ID.get(p.type); if (!def) continue;
      const key = `item:${p.type}:${p.w}x${p.d}x${p.h}:${p.color || ''}${p.label ? `:${p.label}:${p.form || ''}` : ''}`;
      const L = line(key, { group: groupOfItem(def), name: nameOf(p), unit: 'pcs', detail: `${p.w} × ${p.d} × ${p.h} mm${p.color ? `, ${p.color}` : ''}${def.wall && p.auto ? ' · made to measure: re-measure on site' : ''}` });
      L.qty += 1; L.where.add(`${fl(n)} ${roomById.get(roomOf(p, rooms))?.name || ''}`.trim());
    }
  }

  const ORDER = ['Paint', 'Tiles', 'Skirting', 'Wood', 'Stone', 'Wallpaper', 'My finishes', 'False ceiling', 'Lights', 'Fans', 'Furniture', 'Kitchen', 'Bathroom', 'Accessories'];
  return [...lines.values()].filter((L) => L.qty > 0)
    .map(({ finish, area, where, ...L }) => ({ ...L, where: [...where].filter(Boolean) }))
    .sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || a.name.localeCompare(b.name));
}

function groupOf(f) {
  const k = f.kind === 'custom' ? 'custom' : f.kind;
  return { paint: 'Paint', tile: 'Tiles', wood: 'Wood', stone: 'Stone', wallpaper: 'Wallpaper', custom: 'My finishes' }[k] || 'Other';
}
function groupOfItem(def) { return def.cat === 'kitchen' ? 'Kitchen' : def.cat === 'bath' ? 'Bathroom' : def.cat === 'acc' ? 'Accessories' : 'Furniture'; }
function roomOf(p, rooms) { const r = rooms.find((r) => p.x >= r.x[0] && p.x <= r.x[1] && p.z >= r.z[0] && p.z <= r.z[1]); return r?.id; }

// Budget: price you typed per unit × quantity. Lines without a price are counted, not guessed.
export function budget(lines, prices = {}) {
  let total = 0, priced = 0; const missing = [];
  for (const L of lines) { const p = prices[L.key]; if (p > 0) { total += p * L.qty; priced++; } else missing.push(L.key); }
  return { total: Math.round(total), priced, missing };
}

export const inr = (v) => '₹' + Math.round(v).toLocaleString('en-IN');

// CSV for a spreadsheet: group, item, quantity, unit, how worked out, where, price per unit, cost.
export function toCSV(lines, prices = {}) {
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['Group', 'Item', 'Quantity', 'Unit', 'How it was worked out', 'Where', 'Price per unit (₹)', 'Cost (₹)']];
  for (const L of lines) { const p = prices[L.key] || ''; rows.push([L.group, L.name, L.qty, L.unit, L.detail, L.where.join('; '), p, p ? Math.round(p * L.qty) : '']); }
  const b = budget(lines, prices);
  rows.push([], ['', 'Total of priced lines', '', '', `${b.priced} of ${lines.length} lines have a price`, '', '', b.total]);
  return rows.map((r) => r.map(q).join(',')).join('\r\n');
}
