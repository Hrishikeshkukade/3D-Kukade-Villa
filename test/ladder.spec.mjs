import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRACE } from '../layout.js';
import { buildTankLadder } from '../ladder.js';
import { buildTank } from '../tank.js';

function mockThree() {
  class BoxGeometry {
    constructor(width, height, depth) { this.parameters = { width, height, depth }; }
  }
  class CylinderGeometry {
    constructor(radiusTop, radiusBottom, height) { this.parameters = { height }; }
    rotateZ() {}
  }
  class MeshStandardMaterial {
    constructor() { this.userData = {}; }
  }
  class Mesh {
    constructor(geometry, material) {
      this.geometry = geometry;
      this.material = material;
      this.position = {
        x: 0, y: 0, z: 0,
        set(x, y, z) { this.x = x; this.y = y; this.z = z; },
      };
      this.castShadow = false;
      this.receiveShadow = false;
    }
  }
  class Group {
    constructor() { this.children = []; this.name = ''; }
    add(...items) { this.children.push(...items); }
  }
  return { BoxGeometry, CylinderGeometry, MeshStandardMaterial, Mesh, Group };
}

function boxTop(mesh) {
  return mesh.position.y + mesh.geometry.parameters.height / 2;
}

test('ladder top meets the tank lid', () => {
  const THREE = mockThree();
  const ladder = buildTankLadder(THREE);
  const tank = buildTank(THREE);
  const stiles = ladder.children.filter((mesh) => mesh.geometry.parameters.depth != null && mesh.geometry.parameters.height > 1);
  const ladderTop = Math.max(...stiles.map(boxTop));
  const lid = tank.children.find((mesh) => mesh.geometry.parameters.height === 0.06);
  const lidTop = boxTop(lid);
  const topRung = ladder.children.find((mesh) => mesh.geometry.parameters.depth == null && mesh.position.y === lidTop);
  assert.equal(lidTop, TERRACE.headroom.top);
  assert.equal(ladderTop, lidTop);
  assert.ok(topRung, 'a rung is at the lid');
});
