// One dustbin beside the east gate. Metres, same frame as layout.js.
// The leaf hinges on the north pier and is as long as the opening, so the bin
// stands on the road south of the south pier, outside that swing and off the
// north footpath. Built once.

import { SITE } from './layout.js';

const OPENING = 3;
const PIER_W = 0.45;
const BIN_X = 0.5;
const ROAD = 0.45;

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
  if (!best) throw new Error('SITE.plot has no east edge');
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

export function buildDustbin(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  const ox = -tz;
  const oz = tx;
  const lx = -(OPENING / 2 + PIER_W + BIN_X / 2 + 0.15);
  const x = ex + lx * tx + ROAD * ox;
  const z = ez + lx * tz + ROAD * oz;

  const group = new THREE.Group();
  group.name = 'dustbin';
  group.position.set(x, SITE.eastRoad.level, z);

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2c4a38', roughness: 0.7 });
  const lidMat = new THREE.MeshStandardMaterial({ color: '#243f30', roughness: 0.55 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.4), bodyMat);
  body.position.y = 0.43;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.44), lidMat);
  lid.position.y = 0.85;
  lid.castShadow = true;
  group.add(lid);

  const wheelGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10);
  for (const x of [-0.16, 0.16]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.06, 0.16);
    group.add(wheel);
  }

  return group;
}
