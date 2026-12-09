// One flat mat inside the entrance lobby, clear of the main door's swing.
// The leaf is the double door marked main: x 8.00–9.20, wall z 5.95–6.10.
// It opens 72° into the lobby (−z), the same arc as house.js leaf(). The mat
// sits past that arc, still inside the lobby (z 4.74–5.95). Plan metres,
// y = 0 at the finished floor. Built once; the upper flats share the plan.
import { FLAT_OPENINGS } from './layout.js';

const WIDTH = 0.9;
const DEPTH = 0.55;
const THICK = 0.012;
const FRAME = 0.05;
const OPEN = 72 * Math.PI / 180;
const CLEAR = 0.02;

let mat;

export function buildDoormat(THREE) {
  if (mat) return mat;
  const door = FLAT_OPENINGS.find((o) => o.main);
  const [x0, x1, z0, z1] = door.r;
  const leaf = (x1 - x0 - 2 * FRAME) / 2 - 0.01;
  const sign = door.swing[0] === '+' ? 1 : -1;
  const hinge = (z0 + z1) / 2;
  // Tip of an open leaf, plus half the 40 mm leaf thickness.
  const tip = hinge + sign * (leaf * Math.sin(OPEN) + 0.02);
  const z = tip + sign * (CLEAR + DEPTH / 2);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(WIDTH, THICK, DEPTH),
    new THREE.MeshStandardMaterial({ color: '#7a6552', roughness: 1 }),
  );
  mesh.name = 'doormat';
  mesh.position.set((x0 + x1) / 2, 0.006 + THICK / 2, z);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mat = mesh;
  return mat;
}
