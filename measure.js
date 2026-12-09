// Room sizes for the plan labels. Reads layout.js only: no Three.js, no DOM.
// Width is the plan X span (north → south) and depth is the plan Z span (east → west), in metres.
// A drawing callout that already gives both spans (ROOMS[].dims) is that room's size.
// Otherwise the size is the rectangle in layout.js. Floors: 0 ground, 1–3 flats (identical), 4 terrace.
// Forecourt and Main Road are open ground in roomAt, not rectangles, so they have no size.

import { ROOMS, GROUND, CORE, TERRACE, FLAT_SLAB } from './layout.js';

const FT = 0.3048;
const WALL = 0.15; // CORE.lift is the outside of the shaft; the car is inside both walls
const FLATS = [1, 2, 3];
const LOBBY_FLOORS = [0, 1, 2, 3];

const round3 = (n) => Math.round(n * 1000) / 1000;
const span = (pair) => round3(pair[1] - pair[0]);

function drawingSize(dims) {
  const m = String(dims || '').match(/([\d.]+)\s*×\s*([\d.]+)/);
  if (!m) return null;
  return { width: Number(m[1]), depth: Number(m[2]) };
}

function measured(x, z) {
  return { width: span(x), depth: span(z) };
}

function entry(id, name, size, floors) {
  return { id, name, width: round3(size.width), depth: round3(size.depth), floors };
}

function slabBounds() {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of FLAT_SLAB) {
    x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[1]);
    z0 = Math.min(z0, r[2]); z1 = Math.max(z1, r[3]);
  }
  return { width: round3(x1 - x0), depth: round3(z1 - z0) };
}

const CATALOG = [
  ...ROOMS.map((r) => entry(r.id, r.name, drawingSize(r.dims) || measured(r.x, r.z), FLATS)),
  ...GROUND.shops.map((s) => entry(s.name.toLowerCase().replace(/\s+/g, '-'), s.name, measured(s.x, s.z), [0])),
  entry('core', 'Lift & Stair Lobby', measured(CORE.x, CORE.z), LOBBY_FLOORS),
  entry('lift', 'Lift', { width: span(CORE.lift.x) - 2 * WALL, depth: span(CORE.lift.z) - 2 * WALL }, LOBBY_FLOORS),
  entry('stair-lobby', 'Stair Lobby', measured(CORE.lobby.x, CORE.lobby.z), LOBBY_FLOORS),
  entry('walkway', 'Entrance Walkway', measured(GROUND.walkway.x, GROUND.walkway.z), [0]),
  entry('parking', 'Stilt Parking', measured(GROUND.parking.x, GROUND.parking.z), [0]),
  entry('terrace', 'Terrace', slabBounds(), [4]),
  entry('headroom', 'Headroom', measured(TERRACE.headroom.x, TERRACE.headroom.z), [4]),
];

function floorIndex(floor) {
  const n = typeof floor === 'string' && floor.trim() !== '' ? Number(floor) : floor;
  return n === 0 || n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

function pack(room) {
  return { id: room.id, name: room.name, width: room.width, depth: room.depth };
}

export function roomSize(floor, roomName) {
  const level = floorIndex(floor);
  if (level == null || typeof roomName !== 'string') return null;
  const hits = CATALOG.filter((r) => r.floors.includes(level) && (r.name === roomName || r.id === roomName));
  if (!hits.length) return null;
  if (hits.length === 1) return pack(hits[0]);
  return hits.map(pack);
}

function pair(metres) {
  if (Array.isArray(metres) && metres.length === 2 && metres.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    return { width: metres[0], depth: metres[1] };
  }
  if (metres && typeof metres === 'object' && !Array.isArray(metres)
      && Number.isFinite(metres.width) && Number.isFinite(metres.depth)) {
    return metres;
  }
  return null;
}

function formatPair(width, depth) {
  const m = (n) => n.toFixed(3);
  const ft = (n) => (n / FT).toFixed(2);
  const sqm = width * depth;
  const sqft = sqm / (FT * FT);
  return `${m(width)} × ${m(depth)} m (${ft(width)} × ${ft(depth)} ft) · ${m(sqm)} m² (${sqft.toFixed(2)} sq ft)`;
}

export function formatLabel(metres) {
  if (Array.isArray(metres) && pair(metres) == null) return metres.map(formatLabel).join(' · ');
  const size = pair(metres);
  if (!size) throw new TypeError('formatLabel expects width and depth in metres');
  return formatPair(size.width, size.depth);
}
