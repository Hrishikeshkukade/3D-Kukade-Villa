// Minimap rectangles for the typical flats. ROOMS in layout.js is one plan;
// floors 1, 2 and 3 share it. x/z are the north-east corner, w along x, d along z.
import { ROOMS, LEVELS } from './layout.js';

const metres = (a, b) => Math.round((b - a) * 1000) / 1000;

export const rooms = LEVELS.flatFloors.flatMap((floor) => ROOMS.map((r) => ({
  name: r.name,
  floor,
  x: r.x[0],
  z: r.z[0],
  w: metres(r.x[0], r.x[1]),
  d: metres(r.z[0], r.z[1]),
})));
