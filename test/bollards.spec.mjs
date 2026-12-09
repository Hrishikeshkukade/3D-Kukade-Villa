import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { SITE } from '../layout.js';

// mats.js loads three when bollards.js is imported. The posts only need a material.
const threeSource = `
export class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }
export class MeshStandardMaterial { constructor(props) { Object.assign(this, props || {}); } }
`;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') {
      return { url: `data:text/javascript,${encodeURIComponent(threeSource)}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

// The east gate leaf hinges on the north side of the opening and is one leaf long.
const opening = Number(readFileSync(new URL('../gate.js', import.meta.url), 'utf8').match(/const OPENING = ([\d.]+)/)[1]);
const LEAF = opening - 0.06;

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
  return [ex + (opening / 2) * tx, ez + (opening / 2) * tz];
}

class CylinderGeometry {
  constructor(radiusTop) { this.radiusTop = radiusTop; }
}
class Mesh {
  constructor(geometry) {
    this.geometry = geometry;
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
}
class Group {
  constructor() { this.children = []; }
  add(child) { this.children.push(child); }
}
const THREE = { CylinderGeometry, Mesh, Group };

test('both bollard posts are outside the gate leaf circle', async () => {
  const { buildBollards } = await import('../bollards.js');
  const group = buildBollards(THREE);
  const posts = group.children.filter((child) => String(child.name).startsWith('bollard-'));
  assert.deepEqual(posts.map((post) => post.name).sort(), ['bollard-north', 'bollard-south']);
  const [hx, hz] = northHinge();
  for (const post of posts) {
    const radius = post.geometry.radiusTop;
    const dist = Math.hypot(post.position.x - hx, post.position.z - hz);
    assert.ok(
      dist - radius > LEAF,
      `${post.name} comes within ${(dist - radius).toFixed(3)} m of the hinge; the leaf circle is ${LEAF} m`,
    );
  }
});
