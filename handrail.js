// Handrail beside the plinth steps, in metres.
// The flight runs from the east road (−0.30) to the plinth (0.75): seven
// 300 mm treads. The rail is 0.90 m above the nosing line, on the south side.
// Built once; nothing here runs per frame.

import { GROUND, LEVELS, SITE } from './layout.js';

const WIDTH = 3;
const TREAD = LEVELS.tread;
const RAIL_H = 0.9;
const BAR = 0.04;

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

function addBar(THREE, parent, mat, sx, sy, sz, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildStepRail(THREE) {
  const road = SITE.eastRoad.level;
  const plinth = LEVELS.plinth;
  const rises = Math.round((plinth - road) / GROUND.frontSteps.riser);
  const riser = (plinth - road) / rises;
  const run = rises * TREAD;

  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const xAxis = new THREE.Vector3(edge.dx / edge.len, 0, edge.dz / edge.len);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);

  const rail = new THREE.Group();
  rail.name = 'step-rail';
  rail.position.set(ex, 0, ez);
  rail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));

  const mat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.4, metalness: 0.75 });
  // South of the 3 m flight. +Z is the road; the steps run toward −Z.
  const x = -WIDTH / 2 - 0.08;
  // Nosing line starts one riser above the road. The rail is 0.90 m above that line.
  const y0 = road + riser + RAIL_H;
  const y1 = plinth + riser + RAIL_H;
  const z1 = -run;
  const post = riser + RAIL_H;

  const bottom = addBar(THREE, rail, mat, BAR, post, BAR, x, road + post / 2, 0);
  bottom.name = 'rail-post-bottom';
  const top = addBar(THREE, rail, mat, BAR, post, BAR, x, plinth + post / 2, z1);
  top.name = 'rail-post-top';

  const dy = y1 - y0;
  const dz = z1;
  const len = Math.hypot(dy, dz);
  const hand = addBar(THREE, rail, mat, BAR, BAR, len, x, (y0 + y1) / 2, z1 / 2);
  hand.rotation.x = Math.atan2(-dy, dz);
  hand.name = 'handrail';
  return rail;
}
