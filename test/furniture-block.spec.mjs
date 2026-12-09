import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { LEVELS } from '../layout.js';

// furniture.js draws procedural maps on a canvas and builds meshes with three.
// The test only needs the collider boxes, so both are stubbed before import.
const ctx = new Proxy({
  getImageData(_x, _y, w, h) {
    return { data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4) };
  },
  createImageData(w, h) {
    return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
  },
  putImageData() {},
}, {
  get(target, key) {
    if (key in target) return target[key];
    return () => {};
  },
  set() {
    return true;
  },
});
globalThis.document = {
  createElement() {
    return { width: 0, height: 0, getContext: () => ctx };
  },
};

const threeSource = `
class Vector2 { constructor(x=0,y=0){ this.x=x; this.y=y; } set(x,y){ this.x=x; this.y=y; return this; } }
class Vector3 { constructor(x=0,y=0,z=0){ this.set(x,y,z); } set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; } copy(v){ return this.set(v.x,v.y,v.z); } }
class Euler { constructor(){ this.x=0; this.y=0; this.z=0; } set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; } }
class Color {
  constructor(hex='#000000') {
    if (hex instanceof Color) { this.r=hex.r; this.g=hex.g; this.b=hex.b; return; }
    const h = String(hex).replace('#','');
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
    this.r = parseInt(n.slice(0,2), 16) / 255;
    this.g = parseInt(n.slice(2,4), 16) / 255;
    this.b = parseInt(n.slice(4,6), 16) / 255;
  }
  lerp(other, t) { this.r += (other.r - this.r) * t; this.g += (other.g - this.g) * t; this.b += (other.b - this.b) * t; return this; }
  getHexString() { const b=(v)=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0'); return b(this.r)+b(this.g)+b(this.b); }
}
class Material { constructor(p={}){ Object.assign(this, p); this.userData = {}; } }
class MeshStandardMaterial extends Material {}
class MeshPhysicalMaterial extends Material {}
class CanvasTexture { constructor(image){ this.image=image; this.repeat={set(){}}; this.offset={set(){}}; this.center={set(){}}; this.rotation=0; } }
class BoxGeometry { constructor(width, height, depth){ this.type='box'; this.parameters={width,height,depth}; } }
class PlaneGeometry extends BoxGeometry { constructor(w,h){ super(w, 0, h); } }
class CylinderGeometry { constructor(){ this.type='other'; this.parameters={}; } }
class SphereGeometry extends CylinderGeometry {}
class Object3D {
  constructor(){ this.position=new Vector3(); this.rotation=new Euler(); this.scale=new Vector3(1,1,1); this.children=[]; this.userData={}; }
  add(child){ child.parent=this; this.children.push(child); return this; }
  updateMatrixWorld() {}
}
class Group extends Object3D {}
class Mesh extends Object3D { constructor(geometry, material){ super(); this.geometry=geometry; this.material=material; this.castShadow=false; this.receiveShadow=false; } }
class Box3 {
  setFromObject(root) {
    let minX=Infinity, minY=Infinity, minZ=Infinity, maxX=-Infinity, maxY=-Infinity, maxZ=-Infinity;
    const walk = (o, px, py, pz, pyaw) => {
      const c = Math.cos(pyaw), s = Math.sin(pyaw);
      const wx = px + o.position.x * c + o.position.z * s;
      const wy = py + o.position.y;
      const wz = pz - o.position.x * s + o.position.z * c;
      const yaw = pyaw + (o.rotation.y || 0);
      const g = o.geometry;
      if (g && g.type === 'box') {
        const { width: w, height: h, depth: d } = g.parameters;
        const c2 = Math.cos(yaw), s2 = Math.sin(yaw);
        for (const sx of [-w/2, w/2]) for (const sy of [-h/2, h/2]) for (const sz of [-d/2, d/2]) {
          const x = wx + sx * c2 + sz * s2;
          const y = wy + sy;
          const z = wz - sx * s2 + sz * c2;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
      }
      for (const child of o.children) walk(child, wx, wy, wz, yaw);
    };
    walk(root, 0, 0, 0, 0);
    this.min = { x: minX, y: minY, z: minZ };
    this.max = { x: maxX, y: maxY, z: maxZ };
    return this;
  }
}
export { Vector2, Vector3, Euler, Color, MeshStandardMaterial, MeshPhysicalMaterial, CanvasTexture, BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, Object3D, Group, Mesh, Box3 };
export const RepeatWrapping = 1000, LinearFilter = 1006, LinearMipmapLinearFilter = 1008, NoColorSpace = '', SRGBColorSpace = 'srgb', DoubleSide = 2;
`;

const roundedSource = `
export class RoundedBoxGeometry {
  constructor(width, height, depth) { this.type = 'box'; this.parameters = { width, height, depth }; }
}
`;

const threeUrl = 'data:text/javascript,' + encodeURIComponent(threeSource);
const roundedUrl = 'data:text/javascript,' + encodeURIComponent(roundedSource);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return { url: threeUrl, shortCircuit: true };
    if (specifier.endsWith('RoundedBoxGeometry.js')) return { url: roundedUrl, shortCircuit: true };
    return next(specifier, context);
  },
});

// A person standing on the shop floor. The walker treats the body as 1.75 m tall.
const STANDING = 1.75;

test('shop shelf boxes start at the plinth and reach standing height', async () => {
  const layout = await import('../layout.js');
  const { buildGround } = await import('../furniture.js');
  const { colliders } = buildGround(null, layout, 'minimal');
  const plinth = LEVELS.plinth;
  const shelves = colliders.filter((c) => c.y0 === plinth && c.x1 - c.x0 > 2);
  assert.equal(shelves.length, layout.GROUND.shops.length);
  for (const shelf of shelves) {
    assert.equal(shelf.y0, plinth);
    assert.ok(shelf.y1 >= plinth + STANDING, `shelf top ${shelf.y1} is below standing height ${plinth + STANDING}`);
  }
});
