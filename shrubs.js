// Compound shrubs. Metres, same frame as layout.js. Matrices are written once here.
// They line the plot side of the north footpath (1.5 m of paving north of the plot edge)
// and stay clear of that paving and of the entrance walkway.

import { GROUND, SITE } from './layout.js';

const PATH_W = 1.5;
const GAP = 0.12;

// z, width, height, yaw. Width and height are metres; the sphere radius is 0.5.
// x is filled in so the shrub's north edge sits GAP south of the footpath.
const RAW = [
  { z: -1.6, w: 0.8, h: 0.55, yaw: 0.4 },
  { z: 0.6, w: 0.9, h: 0.62, yaw: 1.2 },
  { z: 2.8, w: 0.75, h: 0.5, yaw: 0.8 },
  { z: 4.8, w: 1.0, h: 0.68, yaw: 2.1 },
  { z: 9.2, w: 0.86, h: 0.58, yaw: 1.1 },
  { z: 11.4, w: 0.82, h: 0.56, yaw: 0.3 },
  { z: 13.5, w: 0.96, h: 0.66, yaw: 1.8 },
  { z: 15.5, w: 0.78, h: 0.52, yaw: 2.4 },
];

function northEdge() {
  let north = Infinity;
  for (const [x] of SITE.plot) if (x < north) north = x;
  return north;
}

function besideFootpath(s) {
  const half = 0.5 * s.w;
  return { ...s, x: northEdge() + GAP + half };
}

const GREENS = ['#4f7a3a', '#6b9a45', '#3e6a38'];

function insidePlot(x, z) {
  const poly = SITE.plot;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const cross = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (cross) inside = !inside;
  }
  return inside;
}

function clearOfWalkway(s) {
  const wk = GROUND.walkway;
  const halfX = 0.5 * s.w;
  const halfZ = halfX * 0.92;
  const overlapX = s.x + halfX > wk.x[0] && s.x - halfX < wk.x[1];
  const overlapZ = s.z + halfZ > wk.z[0] && s.z - halfZ < wk.z[1];
  return !(overlapX && overlapZ);
}

function onFootpath(s) {
  const north = northEdge();
  const half = 0.5 * s.w;
  const halfZ = half * 0.92;
  const x0 = north - PATH_W;
  const x1 = north;
  return s.x + half > x0 && s.x - half < x1 && s.z + halfZ > -2.62 && s.z - halfZ < 16.6;
}

export function buildShrubs(THREE) {
  const spots = RAW.map(besideFootpath).filter((s) => insidePlot(s.x, s.z) && clearOfWalkway(s) && !onFootpath(s));
  const geo = new THREE.SphereGeometry(0.5, 8, 6);
  const mat = new THREE.MeshStandardMaterial({ color: GREENS[0], roughness: 0.85 });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  mesh.name = 'shrubs';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.noMerge = true;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const colour = new THREE.Color();

  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    position.set(s.x, s.h * 0.5, s.z);
    quaternion.setFromAxisAngle(up, s.yaw);
    scale.set(s.w, s.h, s.w * 0.92);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(i, matrix);
    colour.set(GREENS[i % GREENS.length]);
    mesh.setColorAt(i, colour);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
