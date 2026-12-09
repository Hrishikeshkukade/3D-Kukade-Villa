import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStreetLamps } from '../lamps.js';

const ROAD_Y = -0.3;

test('street-lamp head is about 6 m above the road', () => {
  const headY = [];
  class Object3D {
    constructor() {
      this.position = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { set() {} };
      this.scale = { set() {} };
    }
    updateMatrix() { this.matrix = { y: this.position.y }; }
  }
  class InstancedMesh {
    constructor(geo) {
      this.geometry = geo;
      this.instanceMatrix = {};
    }
    setMatrixAt(i, matrix) {
      if (this.geometry.kind === 'head') headY.push(matrix.y);
    }
  }
  class CylinderGeometry { constructor() { this.kind = 'pole'; } }
  class BoxGeometry { constructor() { this.kind = 'head'; } }
  class MeshStandardMaterial { constructor() {} }
  class Group {
    constructor() { this.children = []; }
    add(...kids) { this.children.push(...kids); }
  }
  const THREE = { Object3D, InstancedMesh, CylinderGeometry, BoxGeometry, MeshStandardMaterial, Group };
  buildStreetLamps(THREE);
  assert.ok(headY.length > 0);
  for (const y of headY) {
    const above = y - ROAD_Y;
    assert.ok(Math.abs(above - 6) < 0.15, `head is ${above} m above the road`);
  }
});
