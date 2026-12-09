import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDoormat } from '../doormat.js';
import { FLAT_OPENINGS, ROOMS } from '../layout.js';

const FRAME = 0.05;

const THREE = {
  Mesh: class {
    constructor(geometry) {
      this.geometry = geometry;
      this.name = '';
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
    }
  },
  BoxGeometry: class {
    constructor(width, height, depth) { this.parameters = { width, height, depth }; }
  },
  MeshStandardMaterial: class {},
};

test('the mat is inside the lobby and clear of the door swing', () => {
  const mat = buildDoormat(THREE);
  const door = FLAT_OPENINGS.find((opening) => opening.main);
  const lobby = ROOMS.find((room) => room.id === 'entry');
  const [x0, x1, z0, z1] = door.r;
  const leaf = (x1 - x0 - 2 * FRAME) / 2 - 0.01;
  const hingeZ = (z0 + z1) / 2;
  const hinges = [x0 + FRAME, x1 - FRAME];
  const { width, depth } = mat.geometry.parameters;
  const corners = [
    [mat.position.x - width / 2, mat.position.z - depth / 2],
    [mat.position.x - width / 2, mat.position.z + depth / 2],
    [mat.position.x + width / 2, mat.position.z - depth / 2],
    [mat.position.x + width / 2, mat.position.z + depth / 2],
  ];

  for (const [x, z] of corners) {
    assert.ok(x >= lobby.x[0] && x <= lobby.x[1] && z >= lobby.z[0] && z <= lobby.z[1], `corner (${x}, ${z}) is outside the lobby`);
    for (const hingeX of hinges) {
      const dist = Math.hypot(x - hingeX, z - hingeZ);
      assert.ok(dist > leaf, `corner is ${dist.toFixed(3)} m from the hinge; the leaf is ${leaf.toFixed(3)} m`);
    }
  }
});
