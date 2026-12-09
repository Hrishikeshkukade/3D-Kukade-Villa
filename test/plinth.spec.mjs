import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, SITE } from '../layout.js';
import { buildPlinthSteps } from '../steps.js';

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  crossVectors() { return this; }
}
class Matrix4 {
  makeBasis() { return this; }
}
class Group {
  constructor() {
    this.children = [];
    this.position = { set() {} };
    this.quaternion = { setFromRotationMatrix() {} };
  }
  add(child) { this.children.push(child); }
}
class BoxGeometry {
  constructor(_w, height) { this.height = height; }
}
class Mesh {
  constructor(geometry) {
    this.geometry = geometry;
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
}
const THREE = {
  Vector3,
  Matrix4,
  Group,
  Mesh,
  BoxGeometry,
  MeshStandardMaterial: class {},
};

test('six 157 mm rises land on the 0.75 m plinth', () => {
  assert.equal(LEVELS.riser, 0.157);
  assert.equal(LEVELS.plinth, 0.75);
  const rises = Math.floor((LEVELS.plinth - SITE.eastRoad.level) / LEVELS.riser + 1e-9);
  assert.equal(rises, 6);

  const flight = buildPlinthSteps(THREE);
  const tops = flight.children
    .map((mesh) => mesh.position.y + mesh.geometry.height / 2)
    .sort((a, b) => a - b);

  // Rise 1 is the gate step. Rises 2–6 are this flight, and rise 6 is the plinth.
  assert.equal(tops.length, rises - 1);
  assert.equal(tops.at(-1), 0.75);
  for (let i = 1; i < tops.length; i++) {
    assert.ok(Math.abs(tops[i] - tops[i - 1] - 0.157) < 1e-12, `${tops[i]} is not 157 mm above ${tops[i - 1]}`);
  }
  const firstTread = tops[0] - 0.157;
  assert.ok(Math.abs(0.75 - firstTread - 5 * 0.157) < 1e-12);
});
