import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDustbin } from '../bin.js';
import { SITE } from '../layout.js';

// The east gate leaf hinges on the north pier and is one opening long.
const OPENING = 3;
const LEAF = OPENING - 0.06;
const BIN_X = 0.5;
const BIN_Z = 0.44;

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

function northHinge() {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  return [ex + (OPENING / 2) * tx, ez + (OPENING / 2) * tz];
}

class Group {
  constructor() {
    this.children = [];
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
  add(child) { this.children.push(child); }
}
class Mesh {
  constructor() {
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.rotation = { z: 0 };
  }
}
const THREE = {
  Group,
  Mesh,
  BoxGeometry: class {},
  CylinderGeometry: class {},
  MeshStandardMaterial: class {},
};

test('dustbin is outside the gate leaf swing', () => {
  const bin = buildDustbin(THREE);
  assert.equal(bin.name, 'dustbin');
  assert.ok(bin.children.length > 0, 'dustbin was not built');
  const [hx, hz] = northHinge();
  const { x, z } = bin.position;
  const corners = [
    [x - BIN_X / 2, z - BIN_Z / 2],
    [x - BIN_X / 2, z + BIN_Z / 2],
    [x + BIN_X / 2, z - BIN_Z / 2],
    [x + BIN_X / 2, z + BIN_Z / 2],
  ];
  for (const [cx, cz] of corners) {
    const dist = Math.hypot(cx - hx, cz - hz);
    assert.ok(dist > LEAF, `corner is ${dist.toFixed(3)} m from the hinge; the leaf is ${LEAF} m`);
  }
});
