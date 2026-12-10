import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFloorIndicator } from '../indicator.js';

test('lobby indicators show G on the ground, 1, 2, 3 on the flats and T on the terrace', () => {
  globalThis.document = {
    createElement() {
      return { getContext() { return { fillRect() {}, fillText() {} }; } };
    },
  };
  const THREE = {
    SRGBColorSpace: 'srgb',
    CanvasTexture: class {},
    BoxGeometry: class {},
    PlaneGeometry: class {},
    MeshStandardMaterial: class {},
    Group: class {
      constructor() { this.children = []; }
      add(...kids) { this.children.push(...kids); }
    },
    Mesh: class {
      constructor() {
        this.position = { set() {} };
        this.rotation = {};
        this.userData = {};
      }
    },
  };
  const group = buildFloorIndicator(THREE);
  const plates = group.children.filter((child) => String(child.name).startsWith('lobby-indicator-'));
  assert.deepEqual(plates.map((plate) => plate.userData.floor), ['G', '1', '2', '3', 'T']);
});
