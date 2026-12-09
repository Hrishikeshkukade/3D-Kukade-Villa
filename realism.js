// Scene-level realism passes that run after the optional extras have loaded.
import * as THREE from 'three';
import { M } from './mats.js';
import { shrubGeometry } from './foliage.js';

// shrubs.js places plain spheres (kept: its tests and colliders rely on them). Dress every
// instance with alpha-cut leaf cards using the same matrices, and darken the sphere so it
// reads as the shaded interior of the bush.
export function dressShrubs(root) {
  const base = root.getObjectByName('shrubs');
  if (!base || !base.isInstancedMesh || base.userData.dressed) return null;
  const leaves = new THREE.InstancedMesh(shrubGeometry(), M.leafCard(), base.count);
  leaves.name = 'shrubLeaves';
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < base.count; i++) {
    base.getMatrixAt(i, m4);
    leaves.setMatrixAt(i, m4);
  }
  leaves.instanceMatrix.needsUpdate = true;
  leaves.castShadow = true; leaves.receiveShadow = true;
  leaves.frustumCulled = false;
  leaves.userData.noMerge = true;
  base.material = M.leafCore();
  if (base.instanceColor) { base.instanceColor = null; }
  base.userData.dressed = true;
  base.parent.add(leaves);
  return leaves;
}
