// Floor indicator above the lift door at each lobby landing. Built once.
// Ground lobby reads G. Flats read 1, 2 and 3. Terrace reads T. Opening X 9.80–10.70.
import * as L from './layout.js';

const PLATE_W = 0.36;
const PLATE_H = 0.22;
const PLATE_T = 0.015;

function digitTexture(THREE, label) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#14171a';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#f4f6f7';
  g.font = '700 92px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFloorIndicator(THREE) {
  const door = L.FLAT_OPENINGS.find((o) => o.tag === 'LIFT');
  const x = (door.r[0] + door.r[1]) / 2;
  const zPlate = door.r[2] - PLATE_T / 2 - 0.004;
  const zFace = zPlate - PLATE_T / 2 - 0.001;
  const grp = new THREE.Group();
  grp.name = 'lift-floor-indicator';
  const plateMat = new THREE.MeshStandardMaterial({ color: '#b7bec2', roughness: 0.4, metalness: 0.5 });
  const floors = [[0, 'G'], [1, '1'], [2, '2'], [3, '3'], [4, 'T']];

  for (const [n, label] of floors) {
    const y = L.levelY(n) + door.head + PLATE_H / 2 + 0.06;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(PLATE_W, PLATE_H, PLATE_T), plateMat);
    plate.position.set(x, y, zPlate);
    plate.castShadow = plate.receiveShadow = true;
    plate.name = `lobby-indicator-${n}`;
    plate.userData.floor = label;

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(PLATE_W - 0.04, PLATE_H - 0.04),
      new THREE.MeshStandardMaterial({ map: digitTexture(THREE, label), roughness: 0.45, metalness: 0.15 }),
    );
    face.position.set(x, y, zFace);
    face.rotation.y = Math.PI;
    face.name = 'floor-digit';
    face.userData.floor = label;
    grp.add(plate, face);
  }
  return grp;
}
