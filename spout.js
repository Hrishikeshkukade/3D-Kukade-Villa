// Overflow spout under the hopper outlet, pointing east. Built once.
// The hopper hangs from the gutter soffit (terrace minus 80 mm), is 160 mm tall
// and 180 mm deep, and is centred at x 1.15, z −0.06. Its outlet is that underside.
import * as L from './layout.js';

const OUTLET_X = 1.15;
const OUTLET_Z = -0.06;
const GUTTER_DEPTH = 0.08;
const HOPPER_H = 0.16;
const HOPPER_D = 0.18;

export function buildOverflowSpout(THREE) {
  const underside = L.LEVELS.terrace - GUTTER_DEPTH - HOPPER_H;
  const length = 0.22, r = 0.03;
  const zFace = OUTLET_Z - HOPPER_D / 2;
  const grp = new THREE.Group();
  grp.name = 'overflow-spout';

  const mat = new THREE.MeshStandardMaterial({ color: '#8e9599', roughness: 0.4, metalness: 0.55 });
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 10), mat);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(OUTLET_X, underside - r, zFace - length / 2);
  spout.castShadow = spout.receiveShadow = true;
  grp.add(spout);
  return grp;
}
