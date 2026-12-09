// Two shade trees in the front court. Metres, same frame as layout.js.
// Trunks sit inside the plot, east of the front steps, and off the carriageways
// in site.js. Canopies may reach toward the road. Built once: no per-frame work.

import { SITE } from './layout.js';
import { makeTree } from './foliage.js';

// North end of the court has the deeper setback; the second tree stands further south.
const TREES = [
  { x: 2.6, z: -0.85, s: 0.82 },
  { x: 6.5, z: -0.62, s: 0.7 },
];

// Bottom radius of the unscaled trunk (CylinderGeometry 0.18).
const TRUNK_R = 0.18;

// Road rectangles from site.js: far east asphalt, both median strips, the near
// east lanes (z −14…−3.2), and the north side road between its edge lines.
const ROADS = [
  { x0: -34, x1: 32, z0: -23.6, z1: -15.2 },
  { x0: -32, x1: -15.6, z0: -15.28, z1: -13.96 },
  { x0: -6.2, x1: 30, z0: -15.28, z1: -13.96 },
  { x0: -40, x1: 40, z0: -14, z1: -3.2 },
  { x0: -13.86, x1: -3.14, z0: -3.2, z1: 40 },
];

function onRoad(x, z, scale) {
  const r = TRUNK_R * scale;
  return ROADS.some((road) => x + r > road.x0 && x - r < road.x1 && z + r > road.z0 && z - r < road.z1);
}

function insidePlot(x, z) {
  const poly = SITE.plot;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const cross = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (cross) inside = !inside;
  }
  return inside;
}

export function buildTrees(THREE) {
  const group = new THREE.Group();
  group.name = 'trees';
  TREES.forEach((spot, i) => {
    if (!insidePlot(spot.x, spot.z) || onRoad(spot.x, spot.z, spot.s)) return;
    group.add(makeTree(spot.x, 0, spot.z, spot.s, 'shade', 41 + i));
  });
  return group;
}
