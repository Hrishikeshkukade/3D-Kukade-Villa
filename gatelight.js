// One small lamp hung over the east gate opening, built once, in metres.
// The leaf tops out at 1.6 m, so the lamp sits above that, on the road side
// of the boundary, centred on the opening. Nothing here runs per frame.
import { SITE } from './layout.js';
import { lampMat } from './mats.js';

const OPENING = 3;
const LEAF_TOP = 1.6;
const LAMP_H = 0.09;
const CLEAR = 0.12;
const ROAD = 0.2;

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

export function buildGateLight(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  const ox = -tz;
  const oz = tx;
  const x = ex + ROAD * ox;
  const z = ez + ROAD * oz;
  const y = LEAF_TOP + CLEAR + LAMP_H / 2;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, LAMP_H, 0.12), lampMat('#ffd9a0'));
  mesh.name = 'east-gate-light';
  mesh.position.set(x, y, z);
  mesh.castShadow = false;

  const group = new THREE.Group();
  group.name = 'east-gate-light';
  group.add(mesh);
  return group;
}
