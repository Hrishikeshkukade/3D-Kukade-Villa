// Stilt parking stalls. Plan metres: x north → south, z east → west.
// Level is the slab in layout.js (GROUND.parking.level, +0.45). Rectangles are [x0, x1, z0, z1].
// Two stalls in the column-clear band: z from the west face of C4/C5/C6 (10.60)
// to the east face of C1/C2/C3 (14.87), x clear of C4 (2.55) to the slab edge (12.65), split at 7.60.
import { GROUND } from './layout.js';

const park = GROUND.parking;
const C = GROUND.columns;

export const PARKING_LEVEL = park.level;

const x0 = C.C4[1];
const x1 = park.x[1];
const z0 = C.C5[3];
const z1 = C.C2[2];
const mid = (x0 + x1) / 2;

export const BAYS = [
  [x0, mid, z0, z1],
  [mid, x1, z0, z1],
];

export const BAY_COUNT = BAYS.length;
