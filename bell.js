// Doorbell on the outside of the ground-floor lobby door. Built once.
// The double door (tag D) is the wall at x 7.85–8.00, opening z 6.70–7.90, and it swings +x
// into the lobby. The button is on the walkway face, just east of the jamb, 1.2 m above the plinth,
// so the leaves never cross it.
import { GROUND, levelY } from './layout.js';

const MOUNT = 1.2;
const BUTTON_D = 0.04;
const BUTTON_T = 0.012;
const GAP = 0.04;

let built = null;

export function buildDoorbell(THREE) {
  if (built) return built;
  const door = GROUND.openings.find((opening) => opening.t === 'double' && opening.tag === 'D');
  const [x0, , z0] = door.r;
  const x = x0 - BUTTON_T / 2;
  const y = levelY(0) + MOUNT;
  const z = z0 - GAP - BUTTON_D / 2;
  const geo = new THREE.CylinderGeometry(BUTTON_D / 2, BUTTON_D / 2, BUTTON_T, 24);
  geo.rotateZ(Math.PI / 2);
  geo.translate(x, y, z);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#c9a14a', metalness: 0.7, roughness: 0.35 }));
  mesh.name = 'doorbell';
  built = mesh;
  return mesh;
}
