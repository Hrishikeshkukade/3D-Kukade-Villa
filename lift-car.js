// Lift cabin inside the shaft. Clear size is the 1.65 m inside the 0.15 m walls.
// One static car at each lobby landing (ground, flats 1–3 and the terrace). The floor's top
// face is levelY(n), so it is flush with that landing. The door lines up with
// the lobby opening (tag LIFT, head 2.1 m).
import * as L from './layout.js';

const FLOOR = 0.04;

export function buildLiftCar(THREE) {
  const shaft = L.CORE.lift;
  const door = L.FLAT_OPENINGS.find((o) => o.tag === 'LIFT');
  const gap = 0.04;
  const x0 = shaft.x[0] + 0.15 + gap;
  const x1 = shaft.x[1] - 0.15 - gap;
  const z0 = shaft.z[0] + 0.15 + gap;
  const z1 = shaft.z[1] - 0.15 - gap;
  const head = door.head;
  const shell = 0.04;
  const landings = [0, ...L.LEVELS.flatFloors, 4]; // stilt, flats 1–3, terrace

  const grp = new THREE.Group();
  grp.name = 'lift-car';
  const skin = new THREE.MeshStandardMaterial({ color: '#c5cdd2', roughness: 0.45, metalness: 0.35 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#9aa3a8', roughness: 0.35, metalness: 0.55 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#6e7478', roughness: 0.7, metalness: 0.1 });

  const addBox = (parent, xA, xB, yA, yB, zA, zB, material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(xB - xA, yB - yA, zB - zA), material);
    m.position.set((xA + xB) / 2, (yA + yB) / 2, (zA + zB) / 2);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  for (const n of landings) {
    const y0 = L.levelY(n);
    const y1 = y0 + head + 0.16;
    const car = new THREE.Group();
    car.name = `lift-car-${n}`;
    const floor = addBox(car, x0, x1, y0 - FLOOR, y0, z0, z1, floorMat);
    floor.name = 'lift-floor';
    floor.userData.landing = y0;
    addBox(car, x0, x1, y1 - shell, y1, z0, z1, skin);
    addBox(car, x0, x0 + shell, y0, y1, z0, z1, skin);
    addBox(car, x1 - shell, x1, y0, y1, z0, z1, skin);
    addBox(car, x0, x1, y0, y1, z1 - shell, z1, skin);
    const [dx0, dx1] = [door.r[0], door.r[1]];
    addBox(car, dx0, dx1, y0, y0 + head, z0, z0 + 0.02, doorMat);
    grp.add(car);
  }
  return grp;
}
