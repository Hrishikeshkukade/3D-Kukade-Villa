// Fixed MS ladder from the terrace slab (13.95 m) to the tank lid (17.25 m).
// West of the headroom, on the open terrace: clear of the roof overhang and inside the parapet.
// The top rung is at the lid. Built once: no animation, no per-frame work.
import { LEVELS, TERRACE } from './layout.js';

const Y0 = LEVELS.terrace;
const Y1 = TERRACE.headroom.top;
const RUNG = 0.3;
const STILE = 0.04;
const SPAN = 0.4;
const OVERHANG = 0.05; // headroom roof projects past the west wall
const PARAPET_Z = 14.95; // inner face of the west parapet

export function buildTankLadder(THREE) {
  const group = new THREE.Group();
  group.name = 'tank-ladder';

  const hr = TERRACE.headroom;
  const cx = (hr.x[0] + hr.x[1]) / 2;
  // Just west of the roof overhang, and short of the west parapet, so the stiles stand on the slab.
  const zClear = hr.z[1] + OVERHANG + STILE / 2 + 0.02;
  const zMax = PARAPET_Z - STILE / 2 - 0.02;
  const z = Math.min(zClear, zMax);
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25, metalness: 0.9 });

  const height = Y1 - Y0;
  const stileGeo = new THREE.BoxGeometry(STILE, height, STILE);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(stileGeo, steel);
    rail.position.set(cx + side * (SPAN / 2), Y0 + height / 2, z);
    rail.castShadow = rail.receiveShadow = true;
    group.add(rail);
  }

  const rungGeo = new THREE.CylinderGeometry(0.01, 0.01, SPAN, 8);
  rungGeo.rotateZ(Math.PI / 2);
  const addRung = (y) => {
    const rung = new THREE.Mesh(rungGeo, steel);
    rung.position.set(cx, y, z);
    rung.castShadow = rung.receiveShadow = true;
    group.add(rung);
  };
  for (let y = Y0 + RUNG; y <= Y1 - RUNG * 0.5; y += RUNG) addRung(y);
  addRung(Y1);
  return group;
}
