// One garden tap on the outside north wall of the shops, built once, in metres.
// The face is the north side of that wall (−x). The spout stays south of the
// north footpath (site.js, x −3.18…−1.42) and clear of the stepped walkway
// (z 6.10–7.90) and the front landing (z ≤ 1.60). Nothing here runs per frame.
import { GROUND, levelY } from './layout.js';
import { M } from './mats.js';

const SPOUT = 0.09;

export function buildGardenTap(THREE) {
  const wall = GROUND.walls.find((w) => w[4] === 'n' && w[3] - w[2] > 2);
  const face = wall[0];
  const walk = GROUND.walkway;
  const zLo = wall[2] + 0.4;
  const zHi = Math.min(wall[3], walk.z[0]) - 0.4;
  const z = (zLo + zHi) / 2;
  const y = levelY(0) + 0.45;

  const brass = M.brass();
  const group = new THREE.Group();
  group.name = 'garden-tap';

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, SPOUT, 10), brass);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(face - SPOUT / 2, y, z);
  barrel.castShadow = true;
  group.add(barrel);

  const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), brass);
  drop.position.set(face - SPOUT, y - 0.04, z);
  drop.castShadow = true;
  group.add(drop);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.055), brass);
  handle.position.set(face - SPOUT / 2, y + 0.028, z);
  group.add(handle);

  return group;
}
