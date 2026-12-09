// Street landscape around the corner plot. Metres, same frame as layout.js:
// x = north → south, z = east → west. East main road = −z, north side road = −x.
// Sits beside the site mesh in house.js (plot paving, near carriageway, plot wall)
// and does not reuse those coplanar surfaces.
//
//   import { buildSite } from './site.js';
//   buildSite(THREE, scene);   // before collectLampMats(scene), so street lamps join the pool
import * as L from './layout.js';
import { M, lampMat, floorPlane } from './mats.js';

const EAST = L.SITE.eastRoad.level; // −0.30, main road
const NORTH = L.SITE.northRoad.level; // 0, side road
const UP = 0.12; // footpath / median lip above the carriageway it borders
const WALL_H = 1.55;
const WALL_Y = -0.32;

// Road, median, and neighbour walls. Same boxes the meshes use. Trees and cars
// are added in buildSite and are not part of this list.
export const colliders = [
  { x0: -34, x1: 32, y0: EAST - 0.05, y1: EAST + 0.02, z0: -23.6, z1: -15.2 },
  { x0: -32, x1: -15.6, y0: EAST - 0.02, y1: EAST + UP + 0.02, z0: -15.28, z1: -13.96 },
  { x0: -6.2, x1: 30, y0: EAST - 0.02, y1: EAST + UP + 0.02, z0: -15.28, z1: -13.96 },
  { x0: -22, x1: -1.15, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: -26.85, z1: -26.68 },
  { x0: 2.35, x1: 30, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: -26.85, z1: -26.68 },
  { x0: 15.4, x1: 27.2, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: 0.16, z1: 0.32 },
  { x0: 27.05, x1: 27.22, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: 0.16, z1: 14 },
  { x0: -17.15, x1: -16.98, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: 0.4, z1: 9.4 },
  { x0: -17.15, x1: -16.98, y0: WALL_Y, y1: WALL_Y + WALL_H, z0: 13.2, z1: 33 },
];

// Walkable height in house.js is −0.30 outside the line z = −2.617 + 0.1557·x.
// The front footpath stays on that side of the line so it meets the road, not the plot.
const frontInner = (x) => -2.80 + 0.1557 * x;

export function buildSite(THREE, scene) {
  const grp = new THREE.Group();
  grp.name = 'street';
  const blocks = [...colliders];
  const lamps = [];
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const axle = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const qYaw = new THREE.Quaternion();

  function add(mesh, shadow = false) {
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  }
  function box(x0, x1, y0, y1, z0, z1, material, shadow = false, solid = false) {
    const g = new THREE.BoxGeometry(Math.max(x1 - x0, 0.001), Math.max(y1 - y0, 0.001), Math.max(z1 - z0, 0.001));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const mesh = add(new THREE.Mesh(g, material), shadow);
    if (solid) blocks.push({ x0, x1, y0, y1, z0, z1 });
    return mesh;
  }
  function pave(pts, y, material) {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
    const mesh = add(new THREE.Mesh(g, material));
    mesh.position.y = y;
    mesh.userData.noMerge = true;
    return mesh;
  }
  function instanced(geo, material, places, shadow = true) {
    const mesh = new THREE.InstancedMesh(geo, material, places.length);
    mesh.userData.noMerge = true;
    places.forEach((fn, i) => {
      dummy.position.set(0, 0, 0);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      fn(dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.computeBoundingSphere();
    return add(mesh, shadow);
  }

  // ---------- east main road: far carriageway + median (near lanes live in house.js) ----------
  // Near asphalt in house.js is z −14…−3.2. This is the opposite two lanes, past a low median.
  add(floorPlane(-34, 32, -23.6, -15.2, EAST, M.asphalt(), 6));
  const medY = EAST + UP;
  add(floorPlane(-32, -15.6, -15.22, -14.02, medY, M.concrete(), 4));
  add(floorPlane(-6.2, 30, -15.22, -14.02, medY, M.concrete(), 4));
  box(-32, -15.6, EAST - 0.02, medY + 0.02, -15.28, -15.16, M.concrete());
  box(-32, -15.6, EAST - 0.02, medY + 0.02, -14.08, -13.96, M.concrete());
  box(-6.2, 30, EAST - 0.02, medY + 0.02, -15.28, -15.16, M.concrete());
  box(-6.2, 30, EAST - 0.02, medY + 0.02, -14.08, -13.96, M.concrete());
  // painted edges and a centre line on the new carriageway only
  box(-30, 28, EAST + 0.008, EAST + 0.016, -23.42, -23.28, M.white());
  box(-30, 28, EAST + 0.008, EAST + 0.016, -15.62, -15.48, M.white());
  box(-30, 28, EAST + 0.008, EAST + 0.016, -13.86, -13.72, M.white());
  const dashX = [];
  for (let x = -28; x <= 26; x += 4) dashX.push(x + 0.9);
  instanced(new THREE.BoxGeometry(1.8, 0.012, 0.15), M.white(), dashX.map((x) => (o) => o.position.set(x, EAST + 0.01, -19.4)), false);

  // zebra in front of the shops, on the near carriageway (a few millimetres above the asphalt)
  const zebra = [];
  for (let x = 3.4; x <= 9.4; x += 1) zebra.push(x);
  instanced(new THREE.BoxGeometry(0.48, 0.01, 8.4), M.white(), zebra.map((x) => (o) => o.position.set(x, EAST + 0.012, -8.15)), false);

  // ---------- north side road: edge lines + a crossing (carriageway itself is in house.js) ----------
  box(-13.86, -13.72, NORTH + 0.006, NORTH + 0.014, 0.4, 32, M.white());
  box(-3.28, -3.14, NORTH + 0.006, NORTH + 0.014, 0.4, 32, M.white());
  const cross = [];
  for (let z = 1.3; z <= 4.3; z += 1) cross.push(z);
  instanced(new THREE.BoxGeometry(8.6, 0.01, 0.48), M.white(), cross.map((z) => (o) => o.position.set(-8.4, NORTH + 0.012, z)), false);

  // ---------- footpaths ----------
  const xL = 0.2, xR = 15.8;
  pave([[xL, -3.24], [xR, -3.24], [xR, frontInner(xR)], [xL, frontInner(xL)]], EAST + UP, M.paver());
  box(xL, xR, EAST - 0.02, EAST + UP + 0.02, -3.4, -3.22, M.concrete());
  add(floorPlane(-30, 28, -25.7, -23.7, EAST + UP, M.paver(), 2.4));
  box(-30, 28, EAST - 0.02, EAST + UP + 0.02, -23.78, -23.58, M.concrete());
  add(floorPlane(-3.18, -1.42, 0.5, 16.55, NORTH + UP, M.paver(), 2.4));
  box(-3.24, -3.06, NORTH - 0.02, NORTH + UP + 0.02, 0.5, 16.55, M.concrete());
  add(floorPlane(-16.7, -14.08, 0.2, 34, NORTH + UP, M.paver(), 2.4));
  box(-14.16, -13.98, NORTH - 0.02, NORTH + UP + 0.02, 0.2, 34, M.concrete());

  // ---------- trees (one trunk mesh, two canopy meshes) ----------
  // [x, z, scale, ground]
  const trees = [
    [-20, -24.9, 1.15, EAST + UP], [-8, -25.0, 1.0, EAST + UP], [3, -24.85, 1.2, EAST + UP],
    [16, -24.95, 0.95, EAST + UP], [26, -24.85, 1.1, EAST + UP],
    [-22, -14.62, 0.7, medY], [8, -14.6, 0.78, medY], [20, -14.64, 0.68, medY],
    [0.7, -2.97, 0.78, EAST + UP], [14.5, -1.89, 0.88, EAST + UP],
    [-15.35, 4.2, 1.0, NORTH + UP], [-15.4, 16.2, 1.1, NORTH + UP], [-15.25, 28.5, 0.92, NORTH + UP],
    [1.1, 19.6, 1.15, -0.32], [10.6, 21.2, 1.0, -0.32],
  ];
  const trunkH = 2.15;
  instanced(new THREE.CylinderGeometry(0.1, 0.16, 1, 6), M.bark(), trees.map(([x, z, s, gnd]) => (o) => {
    o.position.set(x, gnd + (trunkH * s) / 2, z);
    o.scale.set(s, trunkH * s, s);
  }));
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const puff = (mat, dy, rad) => instanced(canopyGeo, mat, trees.map(([x, z, s, gnd]) => (o) => {
    o.position.set(x, gnd + (trunkH * s) * 0.92 + dy * s, z);
    o.scale.setScalar(rad * s);
  }));
  puff(M.leaf(), 0.15, 1.25);
  puff(M.leaf2(), 0.85, 0.95);
  for (const [x, z, s, gnd] of trees) {
    const r = 0.22 * s;
    blocks.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: gnd, y1: gnd + trunkH * s });
  }

  // ---------- compound-wall context (neighbours; the plot's own wall is in house.js) ----------
  const wallH = WALL_H;
  function runX(x0, x1, z0, z1, y0) {
    box(x0, x1, y0, y0 + wallH, z0, z1, M.beige(), true, false);
    box(x0, x1, y0 + wallH, y0 + wallH + 0.06, z0 - 0.02, z1 + 0.02, M.alu(), true);
  }
  function runZ(z0, z1, x0, x1, y0) {
    box(x0, x1, y0, y0 + wallH, z0, z1, M.beige(), true, false);
    box(x0 - 0.02, x1 + 0.02, y0 + wallH, y0 + wallH + 0.06, z0, z1, M.alu(), true);
  }
  // opposite the main road, with a gate opposite the building
  runX(-22, -1.15, -26.85, -26.68, -0.32);
  runX(2.35, 30, -26.85, -26.68, -0.32);
  // south neighbour, behind the front footpath (plot nose is z ≈ −2, frontage near z = 0)
  runX(15.4, 27.2, 0.16, 0.32, -0.32);
  runZ(0.16, 14, 27.05, 27.22, -0.32);
  // opposite the side road
  runZ(0.4, 9.4, -17.15, -16.98, -0.32);
  runZ(13.2, 33, -17.15, -16.98, -0.32);

  const piers = [];
  const pushPier = (x, z, y0) => piers.push([x, y0 + (wallH + 0.28) / 2, z]);
  for (let x = -22; x <= 30.2; x += 2.75) if (x < -1.3 || x > 2.5) pushPier(x, -26.48, -0.32);
  for (let x = 15.4; x <= 27; x += 2.75) pushPier(x, -0.02, -0.32);
  for (let z = 0.4; z <= 14; z += 2.75) pushPier(27.32, z, -0.32);
  for (let z = 0.4; z <= 33; z += 2.75) if (z < 9.2 || z > 13.4) pushPier(-16.78, z, -0.32);
  instanced(new THREE.BoxGeometry(0.34, 1, 0.36), M.beige(), piers.map(([x, y, z]) => (o) => {
    o.position.set(x, y, z);
    o.scale.set(1, wallH + 0.28, 1);
  }));
  // gate bars across the two openings
  const bars = [];
  for (let i = 0; i < 7; i++) bars.push([-1.15 + ((2.35 + 1.15) * (i + 0.5)) / 7, -26.76, -0.32]);
  for (let i = 0; i < 6; i++) bars.push([-17.06, 9.4 + ((13.2 - 9.4) * (i + 0.5)) / 6, -0.32]);
  instanced(new THREE.BoxGeometry(0.045, 1.28, 0.045), M.alu(), bars.map(([x, z, y0]) => (o) => {
    o.position.set(x, y0 + 0.64, z);
  }), false);
  box(-1.15, 2.35, 0.92, 0.98, -26.8, -26.72, M.alu());
  box(-17.2, -16.94, 0.92, 0.98, 9.4, 13.2, M.alu());

  // ---------- two parked cars (shared parts, instanced wheels and lamps) ----------
  const glass = new THREE.MeshStandardMaterial({ color: '#1a242c', roughness: 0.08, metalness: 0.55 });
  const bodyGeo = new THREE.BoxGeometry(4.05, 0.5, 1.68);
  const cabGeo = new THREE.BoxGeometry(1.9, 0.46, 1.5);
  const winGeo = new THREE.BoxGeometry(1.72, 0.34, 1.32);
  const cars = [
    { x: -10.4, z: -4.55, yaw: 0, y: EAST, color: '#9e2b2b' },
    { x: 14.8, z: -21.6, yaw: Math.PI, y: EAST, color: '#1d2a3a' },
  ];
  const toW = (ox, oy, oz, car) => {
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    return [car.x + ox * c - oz * s, car.y + oy, car.z + ox * s + oz * c];
  };
  for (const car of cars) {
    const body = add(new THREE.Mesh(bodyGeo, M.carPaint(car.color)), true);
    body.position.set(car.x, car.y + 0.48, car.z);
    body.rotation.y = car.yaw;
    const cab = add(new THREE.Mesh(cabGeo, M.carPaint(car.color)), true);
    const [cx, cy, cz] = toW(-0.18, 0.93, 0, car);
    cab.position.set(cx, cy, cz);
    cab.rotation.y = car.yaw;
    const win = add(new THREE.Mesh(winGeo, glass), false);
    const [wx, wy, wz] = toW(-0.18, 0.97, 0, car);
    win.position.set(wx, wy, wz);
    win.rotation.y = car.yaw;
    const hx = Math.abs(Math.cos(car.yaw)) > 0.7 ? 2.05 : 0.9;
    const hz = Math.abs(Math.cos(car.yaw)) > 0.7 ? 0.9 : 2.05;
    blocks.push({
      x0: car.x - hx, x1: car.x + hx, z0: car.z - hz, z1: car.z + hz,
      y0: car.y, y1: car.y + 1.25,
    });
  }
  const wheelAt = [];
  for (const car of cars) for (const ox of [-1.28, 1.28]) for (const oz of [-0.74, 0.74]) {
    wheelAt.push({ car, at: toW(ox, 0.31, oz, car) });
  }
  instanced(new THREE.CylinderGeometry(0.31, 0.31, 0.18, 10), M.tyre(), wheelAt.map(({ car, at }) => (o) => {
    o.position.set(at[0], at[1], at[2]);
    o.quaternion.copy(qYaw.setFromAxisAngle(up, car.yaw)).multiply(axle);
  }));
  instanced(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 8), M.steel(), wheelAt.map(({ car, at }) => (o) => {
    o.position.set(at[0], at[1], at[2]);
    o.quaternion.copy(qYaw.setFromAxisAngle(up, car.yaw)).multiply(axle);
  }), false);
  const heads = [], tails = [];
  for (const car of cars) for (const oz of [-0.55, 0.55]) {
    heads.push({ car, at: toW(2.02, 0.52, oz, car) });
    tails.push({ car, at: toW(-2.02, 0.52, oz, car) });
  }
  const lampBox = new THREE.BoxGeometry(0.07, 0.1, 0.24);
  const aimLamp = (o, { car, at }) => {
    o.position.set(at[0], at[1], at[2]);
    o.rotation.y = car.yaw;
  };
  instanced(lampBox, lampMat('#fff6df'), heads.map((p) => (o) => aimLamp(o, p)), false);
  instanced(lampBox, lampMat('#d23a32'), tails.map((p) => (o) => aimLamp(o, p)), false);

  // ---------- street lamps along the far footpaths (arm reaches toward the carriageway) ----------
  const poles = [
    { x: -14, z: -24.15, g: EAST + UP, ax: 0, az: 0.32 },
    { x: -1, z: -24.15, g: EAST + UP, ax: 0, az: 0.32 },
    { x: 9, z: -24.15, g: EAST + UP, ax: 0, az: 0.32 },
    { x: 21, z: -24.15, g: EAST + UP, ax: 0, az: 0.32 },
    { x: -15.55, z: 7.5, g: NORTH + UP, ax: 0.32, az: 0 },
    { x: -15.55, z: 22, g: NORTH + UP, ax: 0.32, az: 0 },
  ];
  const poleH = 6.1;
  instanced(new THREE.CylinderGeometry(0.07, 0.09, 1, 6), M.alu(), poles.map(({ x, z, g }) => (o) => {
    o.position.set(x, g + poleH / 2, z);
    o.scale.set(1, poleH, 1);
  }));
  instanced(new THREE.BoxGeometry(0.55, 0.05, 0.55), M.alu(), poles.map(({ x, z, g, ax, az }) => (o) => {
    o.position.set(x + ax, g + poleH, z + az);
    o.scale.set(ax === 0 ? 0.14 : 1, 1, az === 0 ? 0.14 : 1);
  }), false);
  instanced(new THREE.BoxGeometry(0.28, 0.06, 0.16), lampMat('#fff1d4'), poles.map(({ x, z, g, ax, az }) => (o) => {
    o.position.set(x + ax * 1.7, g + poleH - 0.04, z + az * 1.7);
    if (ax !== 0) o.rotation.y = Math.PI / 2;
  }), false);
  for (const { x, z, g } of poles) lamps.push({ x, y: g + poleH - 0.1, z, type: 'lamp', color: '#fff1d4' });

  scene.add(grp);
  return { group: grp, colliders: blocks, lamps };
}
