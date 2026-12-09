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

const { buildGateLight } = await import('../gatelight.js');
const { buildGate } = await import('../gate.js');

function makeTHREE() {
  return {
    Vector3: class {
      constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
      crossVectors(a, b) {
        this.x = a.y * b.z - a.z * b.y;
        this.y = a.z * b.x - a.x * b.z;
        this.z = a.x * b.y - a.y * b.x;
        return this;
      }
    },
    Matrix4: class {
      makeBasis(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    },
    BoxGeometry: class {
      constructor(w, h, d) { this.w = w; this.h = h; this.d = d; }
    },
    MeshStandardMaterial: class {},
    Mesh: class {
      constructor(geo, mat) {
        this.geometry = geo;
        this.material = mat;
        this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
        this.castShadow = false;
        this.receiveShadow = false;
        this.name = '';
      }
    },
    Group: class {
      constructor() {
        this.children = [];
        this.name = '';
        this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
        this.quaternion = { setFromRotationMatrix(m) { this.axis = m.x; } };
      }
      add(child) { this.children.push(child); }
    },
  };
}

function topOf(mesh) {
  return mesh.position.y + mesh.geometry.h / 2;
}

test('gate lamp is above the leaf and centered on the opening', () => {
  const THREE = makeTHREE();
  const gate = buildGate(THREE);
  const light = buildGateLight(THREE);
  const lamp = light.children[0];
  const leaf = gate.children.find((child) => child.name === 'gate-leaf');
  const leafTop = Math.max(...leaf.children.map(topOf));
  const lampBottom = lamp.position.y - lamp.geometry.h / 2;
  assert.ok(lampBottom > leafTop, `lamp bottom ${lampBottom} is not above the leaf at ${leafTop}`);

  const axis = gate.quaternion.axis;
  const along = (lamp.position.x - gate.position.x) * axis.x + (lamp.position.z - gate.position.z) * axis.z;
  assert.ok(Math.abs(along) < 1e-6, `lamp is ${along} m off the centre of the opening`);
});
