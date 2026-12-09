import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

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

const { buildGardenTap } = await import('../tap.js');
const { buildNorthFootpath } = await import('../footpath.js');

function makeTHREE() {
  return {
    CylinderGeometry: class {
      constructor(rt, rb, h) { this.rt = rt; this.h = h; this.kind = 'cyl'; }
    },
    BoxGeometry: class {
      constructor(w, h, d) {
        this.w = w; this.h = h; this.d = d; this.kind = 'box';
        this.attributes = {
          position: { count: 1, getX: () => 0, getZ: () => 0 },
          uv: { setXY() {} },
        };
      }
    },
    Mesh: class {
      constructor(geo, mat) {
        this.geometry = geo;
        this.material = mat;
        this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
        this.rotation = { z: 0 };
        this.castShadow = false;
        this.receiveShadow = false;
        this.name = '';
      }
    },
    Group: class {
      constructor() { this.children = []; this.name = ''; }
      add(mesh) { this.children.push(mesh); }
    },
  };
}

function bounds(mesh) {
  const g = mesh.geometry;
  const p = mesh.position;
  if (g.kind === 'box') {
    return { x0: p.x - g.w / 2, x1: p.x + g.w / 2, z0: p.z - g.d / 2, z1: p.z + g.d / 2 };
  }
  const alongX = Math.abs(mesh.rotation.z) > 0.1;
  const hx = alongX ? g.h / 2 : g.rt;
  return { x0: p.x - hx, x1: p.x + hx, z0: p.z - g.rt, z1: p.z + g.rt };
}

function separated(a, b) {
  return a.x1 < b.x0 || a.x0 > b.x1 || a.z1 < b.z0 || a.z0 > b.z1;
}

test('garden tap is clear of the footpath', () => {
  const THREE = makeTHREE();
  const tap = buildGardenTap(THREE);
  const path = buildNorthFootpath(THREE);
  const foot = bounds(path.children[0]);
  assert.ok(tap.children.length > 0);
  for (const part of tap.children) {
    const box = bounds(part);
    assert.ok(separated(box, foot), `tap x ${box.x0}–${box.x1} meets the footpath x ${foot.x0}–${foot.x1}`);
  }
});
