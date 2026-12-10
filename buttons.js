// One call button beside the lift door at every landing the car serves.
// The door is the lobby opening (tag LIFT, X 9.80–10.70). The plate sits on the
// lobby face, just past the south jamb. Ground, flats 1–3 and the terrace. Built once.
import * as L from './layout.js';

export function buildCallButtons(THREE) {
  const door = L.FLAT_OPENINGS.find((o) => o.tag === 'LIFT');
  const plateW = 0.08;
  const plateH = 0.08;
  const plateT = 0.015;
  const x = door.r[1] + 0.08;
  const z = door.r[2] - plateT / 2 - 0.004;
  const landings = [0, ...L.LEVELS.flatFloors, 4]; // stilt, flats 1–3, terrace

  const grp = new THREE.Group();
  grp.name = 'lift-call-buttons';
  const plateMat = new THREE.MeshStandardMaterial({ color: '#c8cdd0', roughness: 0.4, metalness: 0.45 });
  const buttonMat = new THREE.MeshStandardMaterial({ color: '#e8ecf0', roughness: 0.35, metalness: 0.2 });

  for (const n of landings) {
    const y = L.levelY(n) + 1.05;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateT), plateMat);
    plate.name = `call-plate-${n}`;
    plate.position.set(x, y, z);
    plate.castShadow = plate.receiveShadow = true;
    grp.add(plate);

    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), buttonMat);
    button.name = `call-button-${n}`;
    button.rotation.x = Math.PI / 2;
    button.position.set(x, y, z - plateT / 2 - 0.003);
    button.castShadow = true;
    grp.add(button);
  }
  return grp;
}
