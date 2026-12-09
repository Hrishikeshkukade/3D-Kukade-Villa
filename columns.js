// Ground-floor columns from the Columns table in DRAWINGS_SPEC.md.
// Plan metres: x = spec X (north → south), z = spec Y (east → west).
// sizeM is that interval in metres, to the millimetre, so it cannot drift from the span.

const span = (pair) => Math.round((pair[1] - pair[0]) * 1000) / 1000;
const column = (id, x0, x1, z0, z1) => {
  const x = [x0, x1];
  const z = [z0, z1];
  return { id, x, z, sizeM: [span(x), span(z)] };
};

export const COLUMNS = [
  column('C1', 1.95, 2.48, 14.87, 15.10),
  column('C2', 6.50, 7.03, 14.87, 15.10),
  column('C3', 12.12, 12.65, 14.87, 15.10),
  column('C4', 1.95, 2.55, 10.37, 10.60),
  column('C5', 7.77, 8.00, 9.85, 10.60),
  column('C6', 12.42, 12.65, 10.07, 10.60),
  column('C7', 1.95, 2.55, 5.95, 6.18),
  column('C8', 7.77, 8.00, 5.95, 6.70),
  column('C9', 12.42, 12.65, 5.95, 6.48),
  column('C10', 12.42, 12.65, 2.69, 3.21),
  column('C11', 5.30, 5.53, 2.17, 2.77),
  column('C12', 8.82, 9.05, 2.17, 2.77),
  column('C13', 1.95, 2.55, 1.60, 1.90),
];
