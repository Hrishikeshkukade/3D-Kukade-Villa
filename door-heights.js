// Opening heights for the door marks, taken from schedule.js.
// Doors have no sill, so heightM is the 2.4 m lintel for D, D1, D2, and SD.
import { doors } from './schedule.js';

const byType = Object.fromEntries(doors.map((door) => [door.type, door.heightM]));

export const heightM = {
  D: byType.D,
  D1: byType.D1,
  D2: byType.D2,
  SD: byType.SD,
};
