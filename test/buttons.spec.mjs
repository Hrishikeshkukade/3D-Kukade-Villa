import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCallButtons } from '../buttons.js';
import { LEVELS, levelY } from '../layout.js';

const THREE = {
  Group: class {
    constructor() { this.children = []; }
    add(child) { this.children.push(child); }
  },
  Mesh: class {
    constructor() {
      this.name = '';
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
      this.rotation = { x: 0, y: 0, z: 0 };
    }
  },
  BoxGeometry: class {},
  CylinderGeometry: class {},
  MeshStandardMaterial: class {},
};

test('one call button at each lift landing', () => {
  const group = buildCallButtons(THREE);
  const buttons = group.children.filter((child) => child.name.startsWith('call-button-'));
  const landings = [0, ...LEVELS.flatFloors, 4];
  assert.deepEqual(
    buttons.map((button) => button.name).sort(),
    landings.map((n) => `call-button-${n}`).sort(),
  );
  for (const n of landings) {
    const atLanding = buttons.filter((button) => button.position.y === levelY(n) + 1.05);
    assert.equal(atLanding.length, 1, `landing ${n}`);
  }
});
