// Stubbed three.js + canvas so house.js can be imported in node (copied from slab.spec.mjs).
import { registerHooks } from 'node:module';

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

