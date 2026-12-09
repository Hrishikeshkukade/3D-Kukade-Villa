// One lintel band over the flat's main door (FLAT_OPENINGS main: true).
// The soffit is door.head (2.4 m) above the first typical floor. Not repeated on the floors above.

import { FLAT_OPENINGS, LEVELS, levelY } from './layout.js';

let built = null;

export function buildMainLintel(THREE) {
  if (built) return built;
  const door = FLAT_OPENINGS.find((opening) => opening.main);
  const [x0, x1, z0, z1] = door.r;
  const y0 = levelY(LEVELS.flatFloors[0]) + door.head;
  const y1 = y0 + LEVELS.slab;
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.9 }));
  mesh.name = 'main-lintel';
  built = mesh;
  return mesh;
}
