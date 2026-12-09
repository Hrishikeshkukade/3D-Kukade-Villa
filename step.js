// One step up from the east road toward the plinth, in metres.
// Road −0.30 to plinth +0.75 is 1.05 m, seven rises of the front-step riser.
// This is the first of those. Built once; nothing here runs per frame.

import { GROUND, LEVELS, SITE } from './layout.js';

const WIDTH = 3;
const TREAD = LEVELS.tread;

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

export function buildGateStep(THREE) {
  const road = SITE.eastRoad.level;
  const plinth = LEVELS.plinth;
  const rises = Math.round((plinth - road) / GROUND.frontSteps.riser);
  const riser = (plinth - road) / rises;

  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const xAxis = new THREE.Vector3(edge.dx / edge.len, 0, edge.dz / edge.len);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);

  const step = new THREE.Group();
  step.name = 'gate-step';
  step.position.set(ex, 0, ez);
  step.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));

  const mat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, riser, TREAD), mat);
  // +Z is the road. The tread sits inside the plot, its outer face on the east edge.
  mesh.position.set(0, road + riser / 2, -TREAD / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'gate-step-tread';
  step.add(mesh);
  return step;
}
