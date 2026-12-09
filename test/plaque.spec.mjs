import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlaque } from '../plaque.js';

// PlaneGeometry faces local +z. The plaque group aims that axis at the east road.
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
}
class Matrix4 {
  makeBasis(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
}
class Group {
  constructor() {
    this.children = [];
    this.position = { set() {} };
    this.quaternion = { setFromRotationMatrix(m) { this.zAxis = m.z; return this; } };
  }
  add(...children) { this.children.push(...children); }
}
class Mesh {
  constructor() {
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  }
}
class CanvasTexture { constructor(image) { this.image = image; } }
const THREE = {
  Vector3,
  Matrix4,
  Group,
  Mesh,
  BoxGeometry: class {},
  PlaneGeometry: class {},
  MeshStandardMaterial: class { constructor(props) { Object.assign(this, props); } },
  CanvasTexture,
};

function installCanvas() {
  globalThis.document = {
    createElement() {
      return {
        getContext() {
          return new Proxy({}, { get: () => () => {}, set: () => true });
        },
      };
    },
  };
}

test('name plaque lettering faces the east road', () => {
  installCanvas();
  const plaque = buildPlaque(THREE);
  const face = plaque.children.find((child) => child.name === 'Kukade Residency');
  assert.ok(face, 'lettering mesh is missing');
  assert.ok(face.position.z > 0, 'lettering sits on the road side of the board');

  const normal = plaque.quaternion.zAxis;
  assert.ok(normal, 'plaque has no facing');
  assert.ok(normal.z < 0, `lettering normal z is ${normal.z}, expected east (−z)`);
  assert.ok(Math.abs(normal.z) > Math.abs(normal.x), 'lettering should face east more than north or south');
  assert.equal(normal.y, 0);
});
