// Plan areas for one typical flat, in square metres. Reads layout.js only.
// floor is the finish on each room: tile, wood, bath, balcony, stone.
// Hidden rooms (passages and the bay seat) are left out. TOTAL is one flat, not all three.

import { ROOMS } from './layout.js';

const round4 = (n) => Math.round(n * 10000) / 10000;

function area(room) {
  return (room.x[1] - room.x[0]) * (room.z[1] - room.z[0]);
}

const visible = ROOMS.filter((room) => !room.hidden);

export function floorArea(floor) {
  let sum = 0;
  for (const room of visible) if (room.floor === floor) sum += area(room);
  return round4(sum);
}

export const TOTAL = round4(visible.reduce((sum, room) => sum + area(room), 0));
