import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { FLAT_SLAB, LEVELS, levelY } from '../layout.js';

// house.js draws the slab with three and canvas textures. The test only needs
// the collider boxes, so both are stubbed before import.
globalThis.document = {
  createElement() {
    return {
      width: 0,
      height: 0,
      getContext() {
        return new Proxy({}, {
          get(_target, key) {
            if (key === 'getImageData') return () => ({ data: new Uint8ClampedArray(0) });
            if (key === 'createImageData') return () => ({ data: new Uint8ClampedArray(0) });
            return () => {};
          },
        });
      },
    };
  },
};

const threeSource = `
function geom() {
  const g = {
    attributes: { position: { count: 0, getX() { return 0; }, getZ() { return 0; } }, uv: { setXY() {} } },
    rotateX() { return g; },
    translate() { return g; },
    setAttribute() { return g; },
    computeVertexNormals() {},
    applyMatrix4() { return g; },
    applyQuaternion() { return g; },
    clone() { return geom(); },
  };
  return g;
}
class Color {
  constructor(hex = '#000000') {
    if (hex instanceof Color) { this.r = hex.r; this.g = hex.g; this.b = hex.b; return; }
    const h = String(hex).replace('#', '');
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
    this.r = parseInt(n.slice(0, 2), 16) / 255;
    this.g = parseInt(n.slice(2, 4), 16) / 255;
    this.b = parseInt(n.slice(4, 6), 16) / 255;
  }
  lerp(other, t) {
    this.r += (other.r - this.r) * t; this.g += (other.g - this.g) * t; this.b += (other.b - this.b) * t;
    return this;
  }
  getHexString() {
    const b = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
    return b(this.r) + b(this.g) + b(this.b);
  }
}
class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } set(x, y) { this.x = x; this.y = y; return this; } }
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
}
class Quaternion { setFromUnitVectors() { return this; } }
class Matrix4 { copy() { return this; } invert() { return this; } multiplyMatrices() { return this; } }
class Material { constructor(p = {}) { Object.assign(this, p); this.userData = {}; this.uuid = 'mat'; } }
class MeshStandardMaterial extends Material {}
class MeshPhysicalMaterial extends Material {}
class CanvasTexture {
  constructor() {
    this.repeat = { set() {} };
    this.offset = { set() {} };
    this.center = { set() {} };
  }
}
class BoxGeometry { constructor() { return geom(); } }
class PlaneGeometry { constructor() { return geom(); } }
class CylinderGeometry { constructor() { return geom(); } }
class IcosahedronGeometry { constructor() { return geom(); } }
class BufferGeometry { constructor() { return geom(); } }
class Shape { constructor() {} }
class ShapeGeometry { constructor() { return geom(); } }
class Float32BufferAttribute { constructor() {} }
class Group {
  constructor() {
    this.children = [];
    this.userData = {};
    this.position = { set() {} };
    this.rotation = {};
    this.scale = { set() {}, setScalar() {} };
    this.matrixWorld = {};
  }
  add() { return this; }
  traverse() {}
  updateMatrixWorld() {}
}
class Mesh extends Group {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = true; }
}
const MathUtils = { degToRad(d) { return d * Math.PI / 180; } };
const RepeatWrapping = 1000, LinearFilter = 1006, LinearMipmapLinearFilter = 1008;
const NoColorSpace = '', SRGBColorSpace = 'srgb', DoubleSide = 2;
export {
  Vector2, Vector3, Quaternion, Matrix4, Color, MeshStandardMaterial, MeshPhysicalMaterial, CanvasTexture,
  BoxGeometry, PlaneGeometry, CylinderGeometry, IcosahedronGeometry, BufferGeometry,
  Shape, ShapeGeometry, Float32BufferAttribute, Group, Mesh, MathUtils,
  RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, DoubleSide,
};
`;

const threeUrl = 'data:text/javascript,' + encodeURIComponent(threeSource);
const mergeUrl = 'data:text/javascript,' + encodeURIComponent('export function mergeGeometries() { return null; }');
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return { url: threeUrl, shortCircuit: true };
    if (specifier.endsWith('BufferGeometryUtils.js')) return { url: mergeUrl, shortCircuit: true };
    return next(specifier, context);
  },
});

// Walker body: 0.35 m to 1.75 m above the feet (app.js blocked()).
function blocked(colliders, x, z, feet) {
  const ya = feet + 0.35, yb = feet + 1.75, r = 0.22;
  return colliders.some((c) => {
    if (c.y1 < ya || c.y0 > yb) return false;
    const nx = Math.max(c.x0, Math.min(x, c.x1));
    const nz = Math.max(c.z0, Math.min(z, c.z1));
    return (nx - x) ** 2 + (nz - z) ** 2 < r * r;
  });
}

const SOFFIT = levelY(1) - LEVELS.slab;
const FLOOR = levelY(1);

test('a collider covers the stilt slab so a body cannot pass under it', async () => {
  const { buildHouse } = await import('../house.js');
  const { colliders } = buildHouse();
  const slab = colliders.filter((c) => c.y0 === SOFFIT && c.y1 === FLOOR);
  assert.ok(slab.length > 0, 'stilt slab has no collider');
  for (const [x0, x1, z0, z1] of FLAT_SLAB) {
    assert.ok(slab.some((c) => c.x0 === x0 && c.x1 === x1 && c.z0 === z0 && c.z1 === z1), `missing slab ${x0},${z0}`);
  }
  // Parking under the plate. A body whose head enters the soffit is stopped.
  const under = SOFFIT - 1.75 + 0.05;
  assert.equal(blocked(colliders, 4, 12, LEVELS.parking), false);
  assert.equal(blocked(colliders, 4, 12, under), true);
  // The stair well is open in the slab, so the same body is not stopped there.
  assert.equal(blocked(colliders, 8.4, 10.2, under), false);
});
