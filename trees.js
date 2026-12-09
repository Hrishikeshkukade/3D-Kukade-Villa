// Two shade trees in the front court. Metres, same frame as layout.js.
// Trunks sit inside the plot, east of the front steps, and off the carriageways
// in site.js. Canopies may reach toward the road. Built once: no per-frame work.

import { SITE } from './layout.js';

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

function shadeTree(THREE, bark, leaf, leaf2, canopyGeo, trunkGeo) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, bark);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  tree.add(trunk);
  for (let i = 0; i < 4; i++) {
    const crown = new THREE.Mesh(canopyGeo, i % 2 ? leaf : leaf2);
    crown.scale.setScalar(1.3 + (i % 3) * 0.3);
    crown.position.set(Math.sin(i * 2.1) * 0.8, 3 + (i % 2) * 0.8, Math.cos(i * 2.1) * 0.8);
    crown.castShadow = true;
    tree.add(crown);
  }
  return tree;
}

export function buildTrees(THREE) {
  const group = new THREE.Group();
  group.name = 'trees';
  const bark = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.8 });
  const leaf2 = new THREE.MeshStandardMaterial({ color: '#6b9a45', roughness: 0.8 });
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.4, 8);

  for (const spot of TREES) {
    if (!insidePlot(spot.x, spot.z) || onRoad(spot.x, spot.z, spot.s)) continue;
    const tree = shadeTree(THREE, bark, leaf, leaf2, canopyGeo, trunkGeo);
    tree.position.set(spot.x, 0, spot.z);
    tree.scale.setScalar(spot.s);
    group.add(tree);
  }
  return group;
}
