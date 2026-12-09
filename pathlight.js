// Low bollards along the footpaths from site.js. Metres, same frame as layout.js.
// Each light sits on the centre of a paver strip, clear of both carriageways.
// Built once. No per-frame work.
//
//   import { buildPathLight } from './pathlight.js';
//   scene.add(buildPathLight(THREE));

const EAST = -0.30;
const NORTH = 0;
const UP = 0.12; // footpath lip in site.js
const frontInner = (x) => -2.80 + 0.1557 * x;

// Carriageways: house.js near east z −14…−3.2; site.js far east z −23.6…−15.2, x −34…32;
// north asphalt x −14…−3, z −3.2…40.
function onRoad(x, z) {
  if (x >= -40 && x <= 40 && z >= -14 && z <= -3.2) return true;
  if (x >= -34 && x <= 32 && z >= -23.6 && z <= -15.2) return true;
  if (x >= -14 && x <= -3 && z >= -3.2 && z <= 40) return true;
  return false;
}

// Footpath rectangles and the slanted front strip. Centres only.
function footpathSpots() {
  const spots = [];
  const step = (a0, a1, every) => {
    const out = [];
    for (let a = a0 + every / 2; a <= a1 - every / 2 + 1e-6; a += every) out.push(a);
    return out;
  };
  // Front strip: x 0.2…15.8, road edge z −3.24, plot edge frontInner(x).
  for (const x of step(0.2, 15.8, 4)) {
    const zIn = frontInner(x);
    spots.push({ x, z: (-3.24 + zIn) / 2, y: EAST + UP });
  }
  // Far east footpath, past the far carriageway: x −30…28, z −25.7…−23.7.
  for (const x of step(-30, 28, 8)) spots.push({ x, z: (-25.7 + -23.7) / 2, y: EAST + UP });
  // North footpath on the plot side of the edge line: x −3.18…−1.42, z 0.5…16.55.
  for (const z of step(0.5, 16.55, 4)) spots.push({ x: (-3.18 + -1.42) / 2, z, y: NORTH + UP });
  // Far north footpath, outside the side road: x −16.7…−14.08, z 0.2…34.
  for (const z of step(0.2, 34, 8)) spots.push({ x: (-16.7 + -14.08) / 2, z, y: NORTH + UP });
  return spots.filter((p) => !onRoad(p.x, p.z));
}

const POST_H = 0.42;

export function buildPathLight(THREE) {
  const group = new THREE.Group();
  group.name = 'pathlight';

  const metal = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.55, metalness: 0.45 });
  const glow = new THREE.MeshStandardMaterial({
    color: '#ffd9a0', emissive: '#ffd9a0', emissiveIntensity: 0.05, roughness: 0.4,
  });
  glow.userData.isLamp = true;
  const postGeo = new THREE.CylinderGeometry(0.035, 0.045, POST_H, 8);
  const headGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 12);

  for (const spot of footpathSpots()) {
    const bollard = new THREE.Group();
    bollard.position.set(spot.x, spot.y, spot.z);
    const post = new THREE.Mesh(postGeo, metal);
    post.position.y = POST_H / 2;
    post.castShadow = true;
    bollard.add(post);
    const head = new THREE.Mesh(headGeo, glow);
    head.position.y = POST_H + 0.03;
    bollard.add(head);
    group.add(bollard);
  }
  return group;
}
