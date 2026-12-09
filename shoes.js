// Low shoe rack in the entrance lobby, south of the main door.
// That door is the double leaf marked main (x 8.00–9.20, z 5.95–6.10). Each
// leaf swings 72° into the lobby (−z) from its hinge, the same way house.js
// builds it, so the sweep stays on the door side of the south hinge (x 9.15).
// The rack is against the inner face and entirely south of that hinge.
// Plan metres, y = 0 at the finished floor. Built once.
import { FLAT_OPENINGS, ROOMS } from './layout.js';

const WIDTH = 0.78;
const DEPTH = 0.32;
const HEIGHT = 0.34;
const BOARD = 0.018;
const FRAME = 0.05;
const SWING_GAP = 0.06;
const WALL_GAP = 0.04;

let rack;

export function buildShoeRack(THREE) {
  if (rack) return rack;
  const door = FLAT_OPENINGS.find((o) => o.main);
  const lobby = ROOMS.find((r) => r.id === 'entry');
  const [, x1, zInside] = door.r;
  const southHinge = x1 - FRAME;
  let north = southHinge + SWING_GAP;
  let south = north + WIDTH;
  const limit = lobby.x[1] - WALL_GAP;
  if (south > limit) {
    south = limit;
    north = south - WIDTH;
  }
  const zFar = zInside - WALL_GAP;
  const zNear = Math.max(lobby.z[0] + WALL_GAP, zFar - DEPTH);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.72 });
  const group = new THREE.Group();
  group.name = 'shoe-rack';
  const add = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(WIDTH, BOARD, DEPTH, 0, 0.006 + BOARD / 2, 0);
  add(WIDTH, BOARD, DEPTH, 0, 0.006 + HEIGHT - BOARD / 2, 0);
  for (const x of [-WIDTH / 2 + BOARD / 2, WIDTH / 2 - BOARD / 2]) {
    add(BOARD, HEIGHT, DEPTH, x, 0.006 + HEIGHT / 2, 0);
  }
  group.position.set((north + south) / 2, 0, (zNear + zFar) / 2);
  rack = group;
  return rack;
}
