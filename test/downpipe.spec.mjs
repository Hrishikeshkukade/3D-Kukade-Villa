import assert from 'node:assert/strict';
import test from 'node:test';
import { FLAT_WALLS } from '../layout.js';
import { buildDownpipe } from '../downpipe.js';

// Smaller z is east. The outside face is the smallest z0 of an east or grey-frame wall at x.
function wallFaceZ(x) {
  let face = Infinity;
  for (const [x0, x1, z0, , finish] of FLAT_WALLS) {
    if (x < x0 || x > x1) continue;
    if (finish !== 'e' && finish !== 'greyFrame') continue;
    face = Math.min(face, z0);
  }
  assert.ok(Number.isFinite(face), `no east wall face at x ${x}`);
  return face;
}

class CylinderGeometry {
  constructor(r) { this.r = r; }
}
class Mesh {
  constructor(geo) {
    this.geo = geo;
    this.position = { x: 0, y: 0, z: 0, set: (x, y, z) => { this.position.x = x; this.position.y = y; this.position.z = z; } };
  }
}
class Group {
  constructor() { this.children = []; }
  add(mesh) { this.children.push(mesh); }
}
const THREE = { CylinderGeometry, Mesh, Group, MeshStandardMaterial: class {} };

test('downpipe centre is outside the wall face', () => {
  const pipe = buildDownpipe(THREE).children[0];
  const face = wallFaceZ(pipe.position.x);
  assert.ok(pipe.position.z < face, `centre z ${pipe.position.z} is not east of wall face ${face}`);
});
