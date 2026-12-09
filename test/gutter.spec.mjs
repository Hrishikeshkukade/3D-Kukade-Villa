import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGutter } from '../gutter.js';
import { buildHopper } from '../hopper.js';

const THREE = {
  Group: class {
    constructor() { this.children = []; this.name = ''; }
    add(child) { this.children.push(child); }
  },
  Mesh: class {
    constructor(geometry, material) {
      this.geometry = geometry;
      this.material = material;
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0 };
      this.castShadow = false;
      this.receiveShadow = false;
    }
  },
  BoxGeometry: class {
    constructor(width, height, depth) { this.parameters = { width, height, depth }; }
  },
  MeshStandardMaterial: class {
    constructor() { this.userData = {}; }
  },
};

function ends(run) {
  const length = run.geometry.parameters.width;
  const theta = run.rotation.z;
  const end = (lx) => ({
    x: run.position.x + lx * Math.cos(theta),
    y: run.position.y + lx * Math.sin(theta),
  });
  return [end(-length / 2), end(length / 2)];
}

test('both gutter runs fall toward the hopper', () => {
  const gutter = buildGutter(THREE);
  const hopper = buildHopper(THREE);
  const hopperX = hopper.children[0].position.x;
  assert.equal(gutter.children.length, 2);
  for (const run of gutter.children) {
    const [a, b] = ends(run);
    const near = Math.abs(a.x - hopperX) < Math.abs(b.x - hopperX) ? a : b;
    const far = near === a ? b : a;
    assert.ok(near.y < far.y, `run centred at x ${run.position.x} does not fall toward the hopper`);
    assert.ok(Math.abs(near.x - hopperX) < 1e-3, 'the low end is the hopper');
  }
});
