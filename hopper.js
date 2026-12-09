// Rainwater hopper under the east gutter outlet. Built once.
// The gutter is 80 mm deep along z −0.06 and meets the downpipe at x 1.15.
// The hopper top is that soffit, not the terrace surface.
import * as L from './layout.js';

const OUTLET_X = 1.15;
const OUTLET_Z = -0.06;
const GUTTER_DEPTH = 0.08;

export function buildHopper(THREE) {
  const soffit = L.LEVELS.terrace - GUTTER_DEPTH;
  const w = 0.22, d = 0.18, h = 0.16;
  const grp = new THREE.Group();
  grp.name = 'hopper';

  const mat = new THREE.MeshStandardMaterial({ color: '#8e9599', roughness: 0.4, metalness: 0.55 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  box.position.set(OUTLET_X, soffit - h / 2, OUTLET_Z);
  box.castShadow = box.receiveShadow = true;
  grp.add(box);
  return grp;
}
