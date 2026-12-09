// Internal stair from the working drawings: 21 risers of 157 mm and 300 mm treads
// (layout.js LEVELS.riser / LEVELS.tread; house.js flights step 0.30 m).

export const riser = 0.157;
export const going = 0.3;

// Blondel’s rule, in metres. Closed interval: 550 mm and 700 mm both pass.
export function comfortable(riser, going) {
  const rule = 2 * riser + going;
  return rule >= 0.55 && rule <= 0.7;
}
