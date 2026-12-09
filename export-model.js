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
