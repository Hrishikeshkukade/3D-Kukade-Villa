import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStepRail } from '../handrail.js';
import { GROUND, LEVELS, SITE } from '../layout.js';

const THREE = {
  Vector3: class {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    crossVectors() { return this; }
  },
  Matrix4: class {
    makeBasis() { return this; }
  },
  Group: class {
    constructor() {
      this.children = [];
      this.position = { set() {} };
      this.quaternion = { setFromRotationMatrix() {} };
    }
    add(child) { this.children.push(child); }
  },
  Mesh: class {
    constructor(geometry) {
      this.geometry = geometry;
      this.name = '';
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
      this.rotation = { x: 0, y: 0, z: 0 };
    }
  },
  BoxGeometry: class {
    constructor(sx, sy, sz) { this.parameters = { sx, sy, sz }; }
  },
  MeshStandardMaterial: class {},
};

test('the handrail is 0.90 m above the stair nosing', () => {
  const rail = buildStepRail(THREE);
  const hand = rail.children.find((child) => child.name === 'handrail');
  const road = SITE.eastRoad.level;
  const plinth = LEVELS.plinth;
  const rises = Math.round((plinth - road) / GROUND.frontSteps.riser);
  const riser = (plinth - road) / rises;
  const nosing0 = road + riser;
  const nosing1 = plinth + riser;
  const y0 = nosing0 + 0.9;
  const y1 = nosing1 + 0.9;
  const dy = y1 - y0;
  const dz = -rises * LEVELS.tread;
  const len = Math.hypot(dy, dz);
  const theta = hand.rotation.x;
  const half = hand.geometry.parameters.sz / 2;

  assert.ok(Math.abs(hand.geometry.parameters.sz - len) < 1e-9);
  assert.ok(Math.abs(theta - Math.atan2(-dy, dz)) < 1e-9);

  for (const [t, nosing] of [[-half, nosing0], [half, nosing1]]) {
    const y = hand.position.y - t * Math.sin(theta);
    assert.ok(Math.abs((y - nosing) - 0.9) < 1e-9, `nosing gap ${y - nosing}`);
  }
});
