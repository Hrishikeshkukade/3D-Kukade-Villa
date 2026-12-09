// One bench beside the east gate, built once, in metres.
// Same entrance as the gate: the plot centroid dropped onto the long east edge.
// The seat stays at 0.45 m. The bench sits south of the opening, inside the plot.
// Nothing here runs per frame.

import { SITE } from './layout.js';
import { M } from './mats.js';

const OPENING = 3;
const PIER = 0.45;
const LENGTH = 1.2;
const DEPTH = 0.42;
const SEAT = 0.45;

function signedArea(plot) {
  let sum = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    sum += x0 * z1 - x1 * z0;
  }
  return sum / 2;
}

function eastEdge(plot) {
  const clockwise = signedArea(plot) < 0;
  let best = null;
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i];
    const b = plot[(i + 1) % plot.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const facesEast = clockwise ? dx < 0 : dx > 0;
    if (!facesEast) continue;
    if (!best || len > best.len) best = { a, b, dx, dz, len };
  }
  return best;
}

function entranceOn(plot, edge) {
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    const cross = x0 * z1 - x1 * z0;
    area += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }
  area /= 2;
  cx /= 6 * area;
  cz /= 6 * area;
  let t = ((cx - edge.a[0]) * edge.dx + (cz - edge.a[1]) * edge.dz) / (edge.len * edge.len);
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return [edge.a[0] + t * edge.dx, edge.a[1] + t * edge.dz];
}

export function buildGateBench(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  // Inward is to the right of this clockwise east edge.
  const ix = tz;
  const iz = -tx;
  const along = OPENING / 2 + PIER + 0.25 + LENGTH / 2;
  const inset = 0.95;
  const group = new THREE.Group();
  group.name = 'east-gate-bench';
  group.position.set(ex - tx * along + ix * inset, 0, ez - tz * along + iz * inset);
  const xAxis = new THREE.Vector3(tx, 0, tz);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const inward = new THREE.Vector3(ix, 0, iz);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, inward));

  const wood = M.teak();
  const metal = M.black();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(LENGTH, 0.04, DEPTH), wood);
  seat.position.y = SEAT;
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(LENGTH, 0.38, 0.04), wood);
  back.position.set(0, SEAT + 0.22, -DEPTH / 2 + 0.02);
  back.castShadow = true;
  group.add(back);

  const legGeo = new THREE.BoxGeometry(0.05, SEAT - 0.02, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, metal);
    leg.position.set(sx * (LENGTH / 2 - 0.08), (SEAT - 0.02) / 2, sz * (DEPTH / 2 - 0.08));
    leg.castShadow = true;
    group.add(leg);
  }
  return group;
}
