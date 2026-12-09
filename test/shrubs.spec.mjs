import assert from 'node:assert/strict';
import test from 'node:test';
import { SITE } from '../layout.js';
import { buildShrubs } from '../shrubs.js';

const PATH_W = 1.5;

function footpath() {
  let north = Infinity;
  for (const [x] of SITE.plot) if (x < north) north = x;
  const zs = [];
  for (const [x, z] of SITE.plot) if (Math.abs(x - north) < 1e-6) zs.push(z);
  return { x0: north - PATH_W, x1: north, z0: Math.min(...zs), z1: Math.max(...zs) };
}

test('shrub crowns do not meet the footpath', () => {
  const placed = [];
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  class Quaternion {
    setFromAxisAngle(axis, angle) { this.angle = angle; }
  }
  class Matrix4 {
    compose(position, quaternion, scale) {
      this.record = {
        x: position.x,
        z: position.z,
        sx: scale.x,
        sz: scale.z,
        yaw: quaternion.angle,
      };
    }
  }
  class InstancedMesh {
    constructor(geo, mat, count) {
      this.count = count;
      this.instanceMatrix = {};
      this.instanceColor = {};
      this.userData = {};
    }
    setMatrixAt(i, matrix) { placed.push(matrix.record); }
    setColorAt() {}
  }
  const THREE = {
    SphereGeometry: class {},
    MeshStandardMaterial: class {},
    InstancedMesh,
    Matrix4,
    Vector3,
    Quaternion,
    Color: class { set() {} },
  };
  const mesh = buildShrubs(THREE);
  const path = footpath();
  assert.equal(mesh.name, 'shrubs');
  assert.ok(placed.length > 0);
  for (const shrub of placed) {
    const a = 0.5 * shrub.sx;
    const c = 0.5 * shrub.sz;
    const reach = Math.hypot(a * Math.cos(shrub.yaw), c * Math.sin(shrub.yaw));
    const crownNorth = shrub.x - reach;
    const crownZ0 = shrub.z - c;
    const crownZ1 = shrub.z + c;
    const sharesZ = crownZ1 > path.z0 && crownZ0 < path.z1;
    assert.ok(!sharesZ || crownNorth > path.x1, `crown reaches x ${crownNorth}, footpath ends at ${path.x1}`);
  }
});
