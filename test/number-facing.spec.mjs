import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHouseNumber } from '../number.js';

// East road is −z. A plane's front normal starts at +z; Y rotation turns it.
const ctx = new Proxy({}, { get: () => () => {} });
globalThis.document = {
  createElement() {
    return { width: 0, height: 0, getContext: () => ctx };
  },
};

class PlaneGeometry {
  constructor() {
    this.normal = { x: 0, y: 0, z: 1 };
  }
  rotateY(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const { x, z } = this.normal;
    this.normal.x = x * c + z * s;
    this.normal.z = -x * s + z * c;
    return this;
  }
  translate() {
    return this;
  }
}

class Mesh {
  constructor(geometry) {
    this.geometry = geometry;
    this.rotation = { x: 0, y: 0, z: 0 };
    this.position = { set() {} };
    this.userData = {};
  }
}

const THREE = {
  PlaneGeometry,
  Mesh,
  CanvasTexture: class {},
  MeshStandardMaterial: class {},
  SRGBColorSpace: 'srgb',
};

function plateNormal(mesh) {
  const angle = mesh.rotation.y;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const { x, y, z } = mesh.geometry.normal;
  return { x: x * c + z * s, y, z: -x * s + z * c };
}

test('house-number plate normal points toward the east road', () => {
  const plate = buildHouseNumber(THREE);
  assert.equal(plate.name, 'house-number');
  const normal = plateNormal(plate);
  assert.ok(Math.abs(normal.x) < 1e-6, `normal.x ${normal.x}`);
  assert.ok(Math.abs(normal.y) < 1e-6, `normal.y ${normal.y}`);
  assert.ok(normal.z < -0.9, `normal should point toward −z, got ${normal.z}`);
});
