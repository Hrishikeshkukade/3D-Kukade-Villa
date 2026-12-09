import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDoorbell } from '../bell.js';
import { levelY } from '../layout.js';

test('doorbell is about 1.2 m above the lobby floor', () => {
  let mounted;
  const THREE = {
    CylinderGeometry: class {
      rotateZ() { return this; }
      translate(x, y, z) { mounted = { x, y, z }; return this; }
    },
    MeshStandardMaterial: class {},
    Mesh: class {
      constructor(geometry, material) {
        this.geometry = geometry;
        this.material = material;
        this.name = '';
      }
    },
  };
  const bell = buildDoorbell(THREE);
  const above = mounted.y - levelY(0);
  assert.equal(bell.name, 'doorbell');
  assert.ok(Math.abs(above - 1.2) < 0.02, `doorbell center is ${above} m above the lobby floor`);
});
