import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SITE } from '../layout.js';
import { buildMeterBox } from '../meter.js';

// Same east entrance as gate.js: longest east-facing plot edge, opening centred
// on the centroid's meeting point. Local +x runs along that edge.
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
    if (!best || len > best.len) best = { a, dx, dz, len };
  }
  return best;
}

function entranceX(plot, edge) {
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
  t = Math.min(1, Math.max(0, t));
  return edge.a[0] + t * edge.dx;
}

const opening = Number(readFileSync(new URL('../gate.js', import.meta.url), 'utf8').match(/const OPENING = ([\d.]+)/)[1]);

class BoxGeometry {
  constructor(w) { this.w = w; }
}
class Mesh {
  constructor(geo) {
    this.geo = geo;
    this.position = { x: 0, y: 0, z: 0, set: (x, y, z) => { this.position.x = x; this.position.y = y; this.position.z = z; } };
  }
}
class Group {
  constructor() { this.children = []; }
  add(...meshes) { this.children.push(...meshes); }
}
const THREE = { BoxGeometry, Mesh, Group, MeshStandardMaterial: class {} };

test('meter box is outside the gate opening', () => {
  const edge = eastEdge(SITE.plot);
  const ex = entranceX(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const openingXs = [ex + (opening / 2) * tx, ex - (opening / 2) * tx];
  const openLo = Math.min(...openingXs);
  const openHi = Math.max(...openingXs);

  const group = buildMeterBox(THREE);
  const body = group.children.find((mesh) => mesh.name === 'meter-body');
  const half = body.geo.w / 2;
  const x0 = body.position.x - half;
  const x1 = body.position.x + half;
  assert.ok(x1 < openLo || x0 > openHi, `meter x ${x0.toFixed(3)}–${x1.toFixed(3)} overlaps gate opening ${openLo.toFixed(3)}–${openHi.toFixed(3)}`);
});
