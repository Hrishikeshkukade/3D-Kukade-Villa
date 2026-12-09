// Low compound wall on the south and west plot edges, in metres.
// East and north stay open to the roads. Built once; nothing here runs per frame.

import { SITE } from './layout.js';

const HEIGHT = 1.5;
const THICK = 0.2;
const CAP_H = 0.04;
const CAP_LIP = 0.02;

function signedArea(plot) {
  let sum = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    sum += x0 * z1 - x1 * z0;
  }
  return sum / 2;
}

function samePoint(p, q) {
  return Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
}

// South is +x, west is +z. Keep an edge when its outward normal faces one of those.
function boundaryEdges(plot) {
  const clockwise = signedArea(plot) < 0;
  const edges = [];
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i];
    const b = plot[(i + 1) % plot.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ox = (clockwise ? -dz : dz) / len;
    const oz = (clockwise ? dx : -dx) / len;
    let side = null;
    if (ox > 0.5 && Math.abs(ox) >= Math.abs(oz)) side = 'south';
    else if (oz > 0.5 && Math.abs(oz) > Math.abs(ox)) side = 'west';
    if (side) edges.push({ a, b, ox, oz, side });
  }
  if (!edges.some((e) => e.side === 'south') || !edges.some((e) => e.side === 'west')) {
    throw new Error('SITE.plot is missing a south or west edge');
  }
  return edges;
}

// The south run reaches the outer face of the west wall so the corner is solid.
function runEnds(edge, edges) {
  const a = edge.a.slice();
  const b = edge.b.slice();
  if (edge.side !== 'south') return [a, b];
  for (const other of edges) {
    if (other.side !== 'west') continue;
    if (samePoint(edge.a, other.a) || samePoint(edge.a, other.b)) {
      a[0] += other.ox * THICK;
      a[1] += other.oz * THICK;
    }
    if (samePoint(edge.b, other.a) || samePoint(edge.b, other.b)) {
      b[0] += other.ox * THICK;
      b[1] += other.oz * THICK;
    }
  }
  return [a, b];
}

function addRun(THREE, parent, a, b, ox, oz, name, wallMat, capMat) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const xAxis = new THREE.Vector3(dx / len, 0, dz / len);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
  if (zAxis.x * ox + zAxis.z * oz < 0) {
    xAxis.multiplyScalar(-1);
    zAxis.crossVectors(xAxis, yAxis);
  }
  const run = new THREE.Group();
  run.name = name;
  run.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  run.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));

  const body = new THREE.Mesh(new THREE.BoxGeometry(len, HEIGHT, THICK), wallMat);
  body.position.set(0, HEIGHT / 2, THICK / 2);
  body.castShadow = true;
  body.receiveShadow = true;
  run.add(body);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(len, CAP_H, THICK + CAP_LIP * 2), capMat);
  cap.position.set(0, HEIGHT + CAP_H / 2, THICK / 2);
  cap.castShadow = true;
  cap.receiveShadow = true;
  run.add(cap);

  parent.add(run);
}

export function buildCompoundWall(THREE) {
  const edges = boundaryEdges(SITE.plot);
  const wall = new THREE.Group();
  wall.name = 'compound-wall';
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc9b79c, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3d3f43, roughness: 0.55, metalness: 0.15 });
  for (const edge of edges) {
    const [a, b] = runEnds(edge, edges);
    addRun(THREE, wall, a, b, edge.ox, edge.oz, 'wall-' + edge.side, wallMat, capMat);
  }
  return wall;
}
