import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildConduit } from '../conduit.js';
import { GROUND } from '../layout.js';

class Mesh {
  constructor(geometry) {
    this.geometry = geometry;
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.name = '';
  }
}

class Group {
  constructor() { this.children = []; this.name = ''; }
  add(child) { this.children.push(child); }
}

const THREE = {
  Mesh,
  Group,
  BoxGeometry: class { constructor(w, h, d) { this.w = w; this.h = h; this.d = d; } },
  MeshStandardMaterial: class {},
};

test('conduit is on the outside face of the wall', () => {
  const cover = buildConduit(THREE).children.find((child) => child.name === 'meter-conduit');
  const pier = GROUND.walls.filter((wall) => wall[4] === 'e').sort((a, b) => b[0] - a[0])[0];
  const face = pier[2];
  const halfD = cover.geometry.d / 2;
  const zMin = cover.position.z - halfD;
  const zMax = cover.position.z + halfD;
  // East is −z. The cover's inner face sits on the pier; the rest is outside the wall.
  assert.ok(Math.abs(zMax - face) < 1e-9);
  assert.ok(zMin < face);

  const halfW = cover.geometry.w / 2;
  assert.ok(cover.position.x - halfW >= pier[0]);
  assert.ok(cover.position.x + halfW <= pier[1]);
  const inShutter = GROUND.shutters.some(([a, b]) => cover.position.x > a && cover.position.x < b);
  assert.equal(inShutter, false);
});
