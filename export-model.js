import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { attachExtras } from './extras.js';

/**
 * Binary glTF (.glb) of a scene-graph root. Returns a Blob (`model/gltf-binary`).
 *
 * Room labels (`CSS2DObject`, `isCSS2DObject`) and the sky dome are omitted.
 * The sky is the unnamed back-face shader sphere (`SphereGeometry` radius 500,
 * `renderOrder === -1`) added in app.js. Named groups from the extras are
 * included; a name already in the graph is not added twice. The live graph is
 * not modified, and floors hidden by the dollhouse chips stay in the file.
 *
 * One call, from the dollhouse view or the photo view. Both views render
 * `window.__kukade.scene`:
 *   const blob = await (await import('./export-model.js')).exportHouseGLTF(window.__kukade.scene);
 */
export async function exportHouseGLTF(rootObject) {
  if (!rootObject || !rootObject.isObject3D) {
    throw new TypeError('exportHouseGLTF expects a THREE.Object3D root');
  }
  const exporter = new GLTFExporter();
  const root = omitSkipped(rootObject) ? new THREE.Scene() : cloneExportable(rootObject);
  await includeNamedExtras(root);
  standardiseMaterials(root);
  const glb = await exporter.parseAsync(root, { binary: true, onlyVisible: false });
  return new Blob([glb], { type: 'model/gltf-binary' });
}

// CSS2D labels carry DOM nodes and are not glTF meshes. The sky is a custom
// shader the exporter cannot represent (it would warn and emit an empty material).
function omitSkipped(object) {
  return object.isCSS2DObject === true || isSky(object);
}

function isSky(object) {
  if (!object.isMesh || object.renderOrder !== -1) return false;
  const geo = object.geometry;
  const mat = object.material;
  return !!(
    geo && geo.type === 'SphereGeometry' && geo.parameters && geo.parameters.radius >= 100 &&
    mat && mat.isShaderMaterial
  );
}

// Extras are optional modules. If the live scene never received one, still put
// its named group in the glb. Names already cloned from the scene are left as they are.
async function includeNamedExtras(root) {
  const present = new Set();
  root.traverse((object) => { if (object.name) present.add(object.name); });
  const holder = new THREE.Group();
  await attachExtras(THREE, holder);
  for (const child of holder.children) {
    if (!child.name || present.has(child.name)) continue;
    root.add(cloneExportable(child));
    present.add(child.name);
  }
}

// mats.js bakes albedo canvases to *linear* bytes and tags them NoColorSpace (a workaround for the
// in-browser path tracer). glTF requires baseColor/emissive images to be sRGB, so Blender would
// read those bytes as sRGB and every textured surface would come out too dark. Re-encode them.
const linearToSrgbByte = (b) => {
  const c = b / 255;
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
};
const LUT = Uint8Array.from({ length: 256 }, (_, i) => linearToSrgbByte(i));
const srgbTexCache = new Map();
function srgbCopy(tex) {
  if (srgbTexCache.has(tex)) return srgbTexCache.get(tex);
  const src = tex.image;
  const canvas = document.createElement('canvas');
  canvas.width = src.width; canvas.height = src.height;
  const g = canvas.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = LUT[d[i]]; d[i + 1] = LUT[d[i + 1]]; d[i + 2] = LUT[d[i + 2]]; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset);
  t.flipY = tex.flipY; t.name = tex.name;
  srgbTexCache.set(tex, t);
  return t;
}
function standardiseMaterials(root) {
  const swapped = new Map();
  const fix = (m) => {
    if (!m || !m.isMaterial) return m;
    if (swapped.has(m)) return swapped.get(m);
    let out = m;
    for (const k of ['map', 'emissiveMap']) {
      const t = m[k];
      if (t && t.isTexture && t.userData && t.userData.linearBaked && t.image && typeof t.image.getContext === 'function') {
        if (out === m) out = m.clone();
        out[k] = srgbCopy(t);
      }
    }
    // lamp materials toggle emissiveIntensity at runtime; export them lit for Blender
    if (m.userData && m.userData.isLamp) { if (out === m) out = m.clone(); out.emissiveIntensity = Math.max(out.emissiveIntensity, 3); }
    out.name = out.name || m.name || (m.userData && m.userData.key) || m.type + '_' + m.uuid.slice(0, 6);
    swapped.set(m, out);
    return out;
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
  });
}

function cloneExportable(source) {
  const clone = source.isScene ? new THREE.Scene() : source.clone(false);
  if (source.isScene) clone.name = source.name || 'Kukade Residency';
  // DirectionalLight.copy ignores recursive=false and clones its children.
  for (let i = clone.children.length - 1; i >= 0; i--) clone.remove(clone.children[i]);
  for (let i = 0; i < source.children.length; i++) {
    const child = source.children[i];
    if (omitSkipped(child)) continue;
    clone.add(cloneExportable(child));
  }
  return clone;
}
