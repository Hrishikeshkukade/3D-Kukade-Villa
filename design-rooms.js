// Design mode (step 1 and 2): the surfaces of every room of a flat, worked out from the walls in
// layout.js, which were checked against the architect's plans (see docs/MEASUREMENTS.md).
// No Three.js and no DOM, so the sizes can be tested on their own.
//
// Frame: x = plan X (north 0 → south), z = plan Y (east/front 0 → west/rear), metres, flat-local
// (y = 0 is the finished floor of the flat). Each wall face is the face of the wall that looks into
// the room. A gap in that face is a door or window (from FLAT_OPENINGS) or the room is open there.

import { ROOMS, FLAT_WALLS, FLAT_OPENINGS, CEIL } from './layout.js';

const EPS = 0.02;
const r3 = (n) => Math.round(n * 1000) / 1000;

// Plain-language side names. North is −x, south +x, east (front road) −z, west (rear) +z.
export const SIDE_NAMES = { '-x': 'North wall', '+x': 'South wall', '-z': 'East wall (front)', '+z': 'West wall (rear)' };

// Rooms where the architect's written size does not match the walls drawn around it. The walls
// are what gets built, so the model follows the walls, and the app says "check on site".
// Found 2026-12-12 by laying the model's walls over the 1st floor plan (KUKADE WD SET, sheet 3).
export const DRAWING_NOTES = {
  devghar: 'Drawing label says 2.100 × 1.600 m. The walls drawn around it measure about 2.20 × 1.52 m. Measure on site.',
  toil2: 'Drawing label says 2.550 m long. The walls drawn around it measure 2.40 m (the label seems to include the wall). Measure on site.',
  entry: 'Drawing label says 3.000 × 1.200 m. The lobby is open to the kitchen and dining, so its edges are not walls. Measure on site.',
};

// Opening heights from the door and window schedule (layout.js FLAT_OPENINGS).
function openingAt(axis, c, from, to) {
  // An opening lies in the wall plane: its thin side is across the wall.
  const out = [];
  for (const o of FLAT_OPENINGS) {
    const [x0, x1, z0, z1] = o.r;
    const thinX = x1 - x0 < z1 - z0;
    if (axis === 'x' && thinX && (Math.abs(x0 - c) < EPS || Math.abs(x1 - c) < EPS)) {
      const a = Math.max(from, z0), b = Math.min(to, z1);
      if (b - a > EPS) out.push({ from: a, to: b, o });
    }
    if (axis === 'z' && !thinX && (Math.abs(z0 - c) < EPS || Math.abs(z1 - c) < EPS)) {
      const a = Math.max(from, x0), b = Math.min(to, x1);
      if (b - a > EPS) out.push({ from: a, to: b, o });
    }
  }
  return out;
}

// Wall rectangles whose face sits on the line axis = c and faces the room on side `dir`.
function wallCover(axis, c, from, to, dir) {
  const cov = [];
  for (const w of FLAT_WALLS) {
    const [x0, x1, z0, z1] = w;
    if (axis === 'x') {
      const face = dir < 0 ? x1 : x0; // a wall on the low side of the room touches it with its high face
      if (Math.abs(face - c) > EPS) continue;
      const a = Math.max(from, z0), b = Math.min(to, z1);
      if (b - a > EPS) cov.push([a, b]);
    } else {
      const face = dir < 0 ? z1 : z0;
      if (Math.abs(face - c) > EPS) continue;
      const a = Math.max(from, x0), b = Math.min(to, x1);
      if (b - a > EPS) cov.push([a, b]);
    }
  }
  cov.sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const s of cov) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1] + EPS) last[1] = Math.max(last[1], s[1]); else merged.push([...s]);
  }
  return merged;
}

const TYPE_NAMES = { door: 'Door', double: 'Double door', slider: 'Sliding door', window: 'Window', vent: 'Ventilator', box: 'Box window', opening: 'Opening', lift: 'Lift door' };

// One wall face of a room: pieces of solid wall (full height or above/below an opening).
function face(room, side) {
  const [X0, X1] = room.x, [Z0, Z1] = room.z;
  const axis = side[1];
  const dir = side[0] === '-' ? -1 : 1; // which side of the room
  const c = axis === 'x' ? (dir < 0 ? X0 : X1) : (dir < 0 ? Z0 : Z1);
  const [from, to] = axis === 'x' ? [Z0, Z1] : [X0, X1];
  // the wall sits just beyond the room edge on that side
  const solid = wallCover(axis, c, from, to, dir);
  const openings = openingAt(axis, c, from, to).map(({ from: a, to: b, o }) => ({
    from: r3(a), to: r3(b), sill: o.sill ?? 0, head: o.head ?? 2.4, tag: o.tag, type: o.t, name: `${TYPE_NAMES[o.t] || 'Opening'} ${o.tag}`,
  }));
  // pieces: solid runs at full height, plus wall above each opening head and below each sill
  const pieces = solid.map(([a, b]) => ({ from: r3(a), to: r3(b), y0: 0, y1: CEIL }));
  for (const op of openings) {
    if (op.head < CEIL - EPS) pieces.push({ from: op.from, to: op.to, y0: op.head, y1: CEIL });
    if (op.sill > EPS) pieces.push({ from: op.from, to: op.to, y0: 0, y1: op.sill });
  }
  const length = r3(to - from);
  const solidLen = solid.reduce((s, [a, b]) => s + (b - a), 0);
  const openLen = openings.reduce((s, op) => s + (op.to - op.from), 0);
  const area = pieces.reduce((s, p) => s + (p.to - p.from) * (p.y1 - p.y0), 0);
  const skirting = r3(solid.reduce((s, [a, b]) => s + (b - a), 0) + openings.filter((o) => o.sill > EPS).reduce((s, o) => s + (o.to - o.from), 0));
  // a side with no wall and no opening (open plan) is not a wall face at all
  const isWall = solidLen + openLen > 0.3 * length || pieces.length > 0 && solidLen > 0.25;
  return {
    id: side, name: SIDE_NAMES[side], axis, c, dir, from: r3(from), to: r3(to), length,
    pieces, openings, area: r3(area), skirting, solidLength: r3(solidLen), isWall, openLength: r3(length - solidLen - openLen),
  };
}

export function roomSurfaces(room) {
  const sides = ['-x', '+x', '-z', '+z'].map((s) => face(room, s));
  const w = r3(room.x[1] - room.x[0]), d = r3(room.z[1] - room.z[0]);
  const walls = sides.filter((s) => s.isWall);
  return {
    id: room.id, name: room.name, floorKey: room.floor,
    x: room.x, z: room.z, width: w, depth: d,
    floorArea: r3(w * d), ceilingArea: r3(w * d), ceilingHeight: CEIL,
    walls, openSides: sides.filter((s) => !s.isWall).map((s) => s.id),
    wallArea: r3(walls.reduce((s, f) => s + f.area, 0)),
    skirting: r3(walls.reduce((s, f) => s + f.skirting, 0)),
    drawingSize: room.dims, note: DRAWING_NOTES[room.id] || null,
    status: DRAWING_NOTES[room.id] ? 'check' : 'drawing',
  };
}

// Every room a family member would design (the hidden passage pieces are merged under "Passage").
export const DESIGN_ROOMS = ROOMS.filter((r) => r.id !== 'bay1').map((r) => (r.id === 'passage' ? { ...r, name: 'Passage', dims: '1.200 m wide' } : r.id === 'passage2' ? { ...r, name: 'Passage (bedrooms)', dims: '1.200 m wide' } : r));

export function allRoomSurfaces() { return DESIGN_ROOMS.map(roomSurfaces); }

export const sqft = (m2) => Math.round(m2 * 10.7639);
export const fmtM = (m) => `${(Math.round(m * 100) / 100).toFixed(2)} m`;
export const fmtFtIn = (m) => { const inches = Math.round(m / 0.0254); return `${Math.floor(inches / 12)}′ ${inches % 12}″`; };
