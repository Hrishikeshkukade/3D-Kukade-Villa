import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';
import { SITE } from '../layout.js';

// site.js pulls in three through mats.js. Stub those so the collider export can load.
const stub = 'data:text/javascript,' + encodeURIComponent(`
  export function lampMat() { return {}; }
  export function floorPlane() { return {}; }
  export const M = new Proxy({}, { get() { return () => ({}); } });
`);
register('data:text/javascript,' + encodeURIComponent(`
  export async function resolve(specifier, context, nextResolve) {
    if (specifier === 'three' || specifier.endsWith('/mats.js')) {
      return { url: ${JSON.stringify(stub)}, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  }
`), { parentURL: import.meta.url });

const { colliders } = await import('../site.js');

const EAST = SITE.eastRoad.level;
const UP = 0.12;

function hits(x, y, z) {
  return colliders.some((box) => x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1 && z >= box.z0 && z <= box.z1);
}

test('site colliders include the road', () => {
  assert.ok(Array.isArray(colliders));
  assert.ok(hits(0, EAST, -19), 'far carriageway');
});

test('site colliders include the median', () => {
  const y = EAST + UP / 2;
  assert.ok(hits(-20, y, -14.6), 'median north of the crossing');
  assert.ok(hits(10, y, -14.6), 'median south of the crossing');
});

test('site colliders include the neighbour walls', () => {
  const y = 0.4;
  assert.ok(hits(-10, y, -26.76), 'wall opposite the main road');
  assert.ok(hits(20, y, 0.24), 'south neighbour wall');
  assert.ok(hits(-17.06, y, 5), 'wall opposite the side road');
});
