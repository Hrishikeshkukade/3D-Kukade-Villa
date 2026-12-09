// East terrace gutter. Both runs fall 1:100 toward the hopper at x 1.15, z −0.06.
// The outlet sits at the terrace soffit; the far ends are higher. Built once.
import * as L from './layout.js';

const HOPPER_X = 1.15;
const FALL = 1 / 100;

export function buildGutter(THREE) {
  const y = L.LEVELS.terrace;
  const x0 = 0.15, x1 = 12.65;
  const depth = 0.12, height = 0.08;
  const z = -0.06;
  const outlet = y - height / 2;
  const grp = new THREE.Group();
  grp.name = 'gutter';

  const mat = new THREE.MeshStandardMaterial({ color: '#8e9599', roughness: 0.4, metalness: 0.55 });

  // xFar is the high end. The hopper end is the low end.
  function run(xFar) {
    const length = Math.abs(xFar - HOPPER_X);
    const drop = length * FALL;
    const angle = Math.atan2(drop, length);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, height, depth), mat);
    const sign = xFar > HOPPER_X ? 1 : -1;
    mesh.rotation.z = sign * angle;
    mesh.position.set((xFar + HOPPER_X) / 2, outlet + (length / 2) * Math.sin(angle), z);
    mesh.castShadow = mesh.receiveShadow = true;
    grp.add(mesh);
  }

  run(x0);
  run(x1);
  return grp;
}
