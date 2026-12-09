// East compound entrance: two piers and one gate leaf, in metres.
// The leaf is built once and left open. Nothing here runs per frame.

import { SITE } from './layout.js';

const OPENING = 3;
const PIER_W = 0.45;
const PIER_D = 0.45;
const PIER_H = 1.85;
const CAP = 0.08;
const LEAF_H = 1.5;
const LEAF_T = 0.04;

function signedArea(plot) {
  let sum = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    sum += x0 * z1 - x1 * z0;
  }
  return sum / 2;
}

// Longest boundary edge whose outward normal points east (−z). Clockwise rings
// (this plot) face east while travelling toward −x.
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

// Where the plot's centroid meets that edge: the front entrance, not a corner kink.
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
  const denom = edge.len * edge.len;
  let t = ((cx - edge.a[0]) * edge.dx + (cz - edge.a[1]) * edge.dz) / denom;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return [edge.a[0] + t * edge.dx, edge.a[1] + t * edge.dz];
}

function addBox(THREE, parent, material, sx, sy, sz, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildGate(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  const xAxis = new THREE.Vector3(tx, 0, tz);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);

  const gate = new THREE.Group();
  gate.name = 'gate';
  gate.position.set(ex, 0, ez);
  gate.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));

  const pierMat = new THREE.MeshStandardMaterial({ color: 0xc9b79c, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3d3f43, roughness: 0.55, metalness: 0.15 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.4, metalness: 0.75 });

  for (const side of [-1, 1]) {
    const pier = new THREE.Group();
    pier.name = side < 0 ? 'pier-south' : 'pier-north';
    pier.position.set(side * (OPENING / 2 + PIER_W / 2), 0, -(PIER_D + 0.08) / 2);
    addBox(THREE, pier, pierMat, PIER_W, PIER_H, PIER_D, 0, PIER_H / 2, 0);
    addBox(THREE, pier, capMat, PIER_W + 0.08, CAP, PIER_D + 0.08, 0, PIER_H + CAP / 2, 0);
    gate.add(pier);
  }

  const leaf = new THREE.Group();
  leaf.name = 'gate-leaf';
  // Parked open along the frontage, on the plot side of the north pier, so the opening stays clear.
  leaf.position.set(OPENING / 2 + PIER_W + 0.04, 0, -(PIER_D + 0.08) - LEAF_T / 2);
  const leafW = OPENING - 0.06;
  const rail = 0.06;
  const stile = 0.05;
  const y0 = 0.1;
  addBox(THREE, leaf, leafMat, stile, LEAF_H, LEAF_T, stile / 2, y0 + LEAF_H / 2, 0);
  addBox(THREE, leaf, leafMat, stile, LEAF_H, LEAF_T, leafW - stile / 2, y0 + LEAF_H / 2, 0);
  addBox(THREE, leaf, leafMat, leafW, rail, LEAF_T, leafW / 2, y0 + rail / 2, 0);
  addBox(THREE, leaf, leafMat, leafW, rail, LEAF_T, leafW / 2, y0 + LEAF_H - rail / 2, 0);
  const gap = leafW - stile * 2;
  const bars = Math.max(1, Math.round(gap / 0.15));
  const step = gap / bars;
  for (let i = 0; i < bars; i++) {
    const x = stile + step * (i + 0.5);
    addBox(THREE, leaf, leafMat, 0.02, LEAF_H - rail * 2, LEAF_T, x, y0 + LEAF_H / 2, 0);
  }
  gate.add(leaf);
  return gate;
}
