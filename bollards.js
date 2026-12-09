// Two short posts flanking the east gate, built once, in metres.
// The leaf hinges on the north pier and is one opening long, so a post inside
// that circle is in the swing. These stand on the road, outside that circle.
// Nothing here runs per frame.
import { SITE } from './layout.js';
import { M } from './mats.js';

const OPENING = 3;
const PIER_W = 0.45;
const LEAF_W = OPENING - 0.06;
const HEIGHT = 0.75;
const RADIUS = 0.07;
const CLEAR = 0.2;
const ROAD = 0.35;
const SWING = LEAF_W + RADIUS + CLEAR;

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

export function buildBollards(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  const ox = -tz;
  const oz = tx;
  const world = (lx, lz) => [ex + lx * tx + lz * ox, ez + lx * tz + lz * oz];
  const hingeX = OPENING / 2;
  const northX = hingeX + Math.sqrt(SWING * SWING - ROAD * ROAD);
  const southX = -(OPENING / 2 + PIER_W + RADIUS + CLEAR);
  const y = SITE.eastRoad.level + HEIGHT / 2;

  const group = new THREE.Group();
  group.name = 'east-bollards';
  const geo = new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, 12);
  for (const [name, lx] of [['bollard-south', southX], ['bollard-north', northX]]) {
    const [x, z] = world(lx, ROAD);
    const mesh = new THREE.Mesh(geo, M.black());
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
