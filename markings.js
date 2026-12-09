// Dashed centre lines for the carriageways. Metres, same frame as layout.js.
// East main road = −z at SITE.eastRoad.level; north side road = −x at SITE.northRoad.level.
// Rectangles are the carriageways site.js paints, not the larger asphalt slabs in house.js.
// Every dash, including its stripe width, stays inside that rectangle.
//
//   import { buildRoadMarkings } from './markings.js';
//   scene.add(buildRoadMarkings(THREE));
import * as L from './layout.js';
import { M } from './mats.js';

const EAST = L.SITE.eastRoad.level; // −0.30
const NORTH = L.SITE.northRoad.level; // 0

// site.js: near lanes are z −14…−3.2; the far carriageway is floorPlane(-34, 32, -23.6, -15.2).
const EAST_X0 = -34;
const EAST_X1 = 32;
const NEAR_EAST_Z = { z0: -14, z1: -3.2 };
const FAR_EAST_Z = { z0: -23.6, z1: -15.2 };
// site.js edge lines: x −13.86…−13.72 and −3.28…−3.14, running z 0.4…32.
const NORTH_ROAD = { x0: -13.86, x1: -3.14, z0: 0.4, z1: 32 };

const DASH = 2; // painted length along the road, metres
const GAP = 2;
const STRIPE = 0.15; // across the carriageway
const LIFT = 0.02; // above the asphalt so the paint clears the road plane

// Centre of the carriageway, clamped so a stripe of STRIPE stays on the road.
function laneCenter(cross0, cross1) {
  const lo = Math.min(cross0, cross1) + STRIPE / 2;
  const hi = Math.max(cross0, cross1) - STRIPE / 2;
  return Math.min(hi, Math.max(lo, (cross0 + cross1) / 2));
}

function dashCenters(a0, a1) {
  const out = [];
  for (let c = a0 + DASH / 2; c + DASH / 2 <= a1 + 1e-9; c += DASH + GAP) out.push(c);
  return out;
}

export function buildRoadMarkings(THREE) {
  const grp = new THREE.Group();
  grp.name = 'road-markings';

  const places = [];
  for (const band of [NEAR_EAST_Z, FAR_EAST_Z]) {
    const z = laneCenter(band.z0, band.z1);
    for (const x of dashCenters(EAST_X0, EAST_X1)) places.push({ x, y: EAST + LIFT, z, yaw: 0 });
  }
  const northX = laneCenter(NORTH_ROAD.x0, NORTH_ROAD.x1);
  for (const z of dashCenters(NORTH_ROAD.z0, NORTH_ROAD.z1)) {
    places.push({ x: northX, y: NORTH + LIFT, z, yaw: Math.PI / 2 });
  }

  const geo = new THREE.BoxGeometry(DASH, 0.008, STRIPE);
  const mesh = new THREE.InstancedMesh(geo, M.white(), places.length);
  mesh.userData.noMerge = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  mesh.computeBoundingSphere();
  grp.add(mesh);
  return grp;
}
