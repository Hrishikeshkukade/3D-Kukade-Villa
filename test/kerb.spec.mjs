import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildEastKerb } from '../kerb.js';

// house.js paints the near east carriageway as z −14…−3.2.
// site.js paves the front footpath from its road edge at z −3.24 toward the plot.
const CARRIAGEWAY_Z = -3.2;
const PATH_EDGE_Z = -3.24;
const PATH_X0 = 0.2;
const PATH_X1 = 15.8;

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

test('kerb sits on the footpath edge, not on the carriageway', () => {
  const kerb = buildEastKerb(THREE).children.find((child) => child.name === 'east-kerb');
  const halfD = kerb.geometry.d / 2;
  const zMin = kerb.position.z - halfD;
  const zMax = kerb.position.z + halfD;
  const halfL = kerb.geometry.w / 2;
  const xMin = kerb.position.x - halfL;
  const xMax = kerb.position.x + halfL;

  assert.ok(zMin > CARRIAGEWAY_Z, 'kerb overlaps the asphalt');
  assert.ok(zMin - CARRIAGEWAY_Z < 0.05, 'kerb is not on the road edge of the footpath');
  assert.ok(zMin >= PATH_EDGE_Z, 'kerb is off the paving');
  assert.ok(zMax < -2.7, 'kerb leaves the footpath strip');
  assert.ok(Math.abs(xMin - PATH_X0) < 1e-9);
  assert.ok(Math.abs(xMax - PATH_X1) < 1e-9);
});
