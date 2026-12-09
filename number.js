// Small number plate just north of the east front steps (the entrance off the east road).
// The plate faces −z, toward the east road, so the number reads from the street.
// The drawings do not give a house number. The plate shows "1" as a placeholder.
// Built once: a later call returns the same mesh.

import { GROUND, SITE } from './layout.js';

const NUMBER = '1';
const PLATE_W = 0.36;
const PLATE_H = 0.15;
const MOUNT = 1.5;

let built = null;

export function buildHouseNumber(THREE) {
  if (built) return built;
  const steps = GROUND.frontSteps;
  const x = steps.x[0] - PLATE_W / 2;
  const y = SITE.eastRoad.level + MOUNT;
  const z = steps.edges[0];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f7f4ee';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = '#1f1d1a';
  g.lineWidth = 8;
  g.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  g.fillStyle = '#1f1d1a';
  g.font = '600 88px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(NUMBER, canvas.width / 2, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(PLATE_W, PLATE_H);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.FrontSide }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = Math.PI;
  mesh.name = 'house-number';
  mesh.userData.number = NUMBER;
  built = mesh;
  return mesh;
}
