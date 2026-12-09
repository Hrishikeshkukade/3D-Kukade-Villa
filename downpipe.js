// One rainwater downpipe on the east face, terrace (+13.95) to ground (0). Built once.
// The pipe sits on the outside of the wall face. It does not enter the wall.
import * as L from './layout.js';

// Smaller z is east. East walls and the front grey frame expose that face at z0.
function outsideEastZ(x) {
  let face = 0;
  for (const [x0, x1, z0, , finish] of L.FLAT_WALLS) {
    if (x < x0 || x > x1) continue;
    if (finish === 'e' || finish === 'greyFrame') face = Math.min(face, z0);
  }
  return face;
}

export function buildDownpipe(THREE) {
  const top = L.LEVELS.terrace;
  const bottom = L.LEVELS.road;
  const h = top - bottom;
  const r = 0.05;
  const x = 1.15;
  const z = outsideEastZ(x) - r;
  const grp = new THREE.Group();
  grp.name = 'downpipe';

  const mat = new THREE.MeshStandardMaterial({ color: '#8e9599', roughness: 0.4, metalness: 0.55 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat);
  pipe.position.set(x, bottom + h / 2, z);
  pipe.castShadow = pipe.receiveShadow = true;
  grp.add(pipe);
  return grp;
}
