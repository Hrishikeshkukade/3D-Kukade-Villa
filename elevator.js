// The working lift: one cabin that travels the shaft between the five landings
// (Stilt G, flats 1–3, Terrace T). The rules (queue, doors, collective control,
// safety reopen, faults) live in elevator-logic.js. This file draws it, moves it and
// gives the walker its floor, door colliders and buttons.
//
// Shaft clear inside: x 9.43–11.08, z 7.45–9.10. Landing door: the LIFT opening,
// x 9.80–10.70 in the shaft front wall z 7.30–7.45, head 2.1 m. The lobby is on the −z side.
import * as L from './layout.js';
import { LiftLogic, STATES } from './elevator-logic.js';
import * as sfx from './sfx.js';

// Everything a person might want to tune. Override with createElevator(..., { config }).
export const LIFT_CONFIG = Object.freeze({
  speed: 1.0,       // m/s
  accel: 0.6,       // m/s²
  doorTime: 1.6,    // s to open or close
  dwell: 4.0,       // s doors stay open
  startFloor: 0,    // car waits at the Stilt floor
  sound: true,
});
export const LIFT_LABELS = ['G', '1', '2', '3', 'T'];
export const SHAFT = Object.freeze({ x0: 9.43, x1: 11.08, z0: 7.45, z1: 9.10 });
const DOOR = L.FLAT_OPENINGS.find((o) => o.tag === 'LIFT');
const DX0 = DOOR.r[0], DX1 = DOOR.r[1], WALL_Z0 = DOOR.r[2], WALL_Z1 = DOOR.r[3], HEAD = DOOR.head;
const MID = (DX0 + DX1) / 2, HALF = (DX1 - DX0) / 2;
// Car shell (inside the shaft with 40 mm running clearance).
const CX0 = SHAFT.x0 + 0.04, CX1 = SHAFT.x1 - 0.04, CZ0 = SHAFT.z0 + 0.05, CZ1 = SHAFT.z1 - 0.04;
const CAR_H = 2.32;
// Doorway zone watched by the light curtain: anybody here keeps the doors open.
const CURTAIN = { x0: DX0 - 0.02, x1: DX1 + 0.02, z0: WALL_Z0 - 0.12, z1: CZ0 + 0.06 };

export function inShaft(x, z) { return x >= SHAFT.x0 && x <= SHAFT.x1 && z > SHAFT.z0 - 1e-6 && z <= SHAFT.z1; }

function indicatorCanvas() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  return c;
}
function drawIndicator(g, label, dir) {
  g.fillStyle = '#0d1013'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ff9d3a'; g.font = '700 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, 80, 35);
  if (dir) {
    g.beginPath();
    if (dir > 0) { g.moveTo(16, 42); g.lineTo(36, 42); g.lineTo(26, 20); } else { g.moveTo(16, 22); g.lineTo(36, 22); g.lineTo(26, 44); }
    g.closePath(); g.fill();
  }
}
function labelTexture(THREE, text, bg = '#d9dde0', fg = '#20262b') {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill();
  g.fillStyle = fg; g.font = `700 ${text.length > 1 ? 24 : 34}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 32, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createElevator(THREE, { levelY, config = {} } = {}) {
  const cfg = { ...LIFT_CONFIG, ...config };
  const heights = LIFT_LABELS.map((_, i) => levelY(i));
  const logic = new LiftLogic(heights, { speed: cfg.speed, accel: cfg.accel, doorTime: cfg.doorTime, dwell: cfg.dwell, startFloor: cfg.startFloor });
  let soundOn = cfg.sound;
  const play = (fn, ...a) => { if (soundOn) fn(...a); };

  const root = new THREE.Group(); root.name = 'elevator';
  const steel = new THREE.MeshStandardMaterial({ color: '#b9c1c6', roughness: 0.3, metalness: 0.75 });
  const doorSteel = new THREE.MeshStandardMaterial({ color: '#a7b0b5', roughness: 0.28, metalness: 0.8 });
  const groove = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.6 });
  // The shaft is closed, so no daylight reaches the car: a soft self-glow stands in for its
  // ceiling light (cheaper than another point light on integrated graphics).
  const wall = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.55, metalness: 0.1, emissive: '#5a554d', emissiveIntensity: 0.55 });
  const floorM = new THREE.MeshStandardMaterial({ color: '#4c4f52', roughness: 0.75, emissive: '#1c1d1e', emissiveIntensity: 0.5 });
  const lightM = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 1.6 });
  lightM.userData.isLamp = true;
  const box = (parent, x0, x1, y0, y1, z0, z1, m, name) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (name) mesh.name = name;
    parent.add(mesh); return mesh;
  };

  // ---- shared floor display (all landings and the car show the same thing)
  const indC = indicatorCanvas(), indG = indC.getContext('2d');
  const indTex = new THREE.CanvasTexture(indC); indTex.colorSpace = THREE.SRGBColorSpace;
  const indM = new THREE.MeshBasicMaterial({ map: indTex, toneMapped: false });
  let shown = '';
  const refreshIndicator = () => {
    const key = `${logic.displayFloor}|${logic.moving ? logic.dir : 0}`;
    if (key === shown) return; shown = key;
    drawIndicator(indG, LIFT_LABELS[logic.displayFloor], logic.moving ? logic.dir : 0); indTex.needsUpdate = true;
  };

  // ---- car
  const car = new THREE.Group(); car.name = 'lift-car';
  box(car, CX0, CX1, -0.08, 0.006, CZ0, CZ1, floorM, 'lift-floor');
  box(car, CX0, CX1, CAR_H, CAR_H + 0.06, CZ0, CZ1, wall);
  box(car, 9.90, 10.62, CAR_H - 0.012, CAR_H, 7.95, 8.70, lightM);
  box(car, CX0, CX1, 0, CAR_H, CZ1 - 0.03, CZ1, wall);
  box(car, CX0, CX0 + 0.03, 0, CAR_H, CZ0, CZ1, wall);
  box(car, CX1 - 0.03, CX1, 0, CAR_H, CZ0, CZ1, wall);
  box(car, CX0, DX0, 0, CAR_H, CZ0, CZ0 + 0.04, steel);
  box(car, DX1, CX1, 0, CAR_H, CZ0, CZ0 + 0.04, steel);
  box(car, DX0, DX1, HEAD, CAR_H, CZ0, CZ0 + 0.04, steel);
  box(car, CX0 + 0.03, CX1 - 0.03, 0.9, 0.93, CZ1 - 0.09, CZ1 - 0.05, steel); // handrail on the back wall
  box(car, CX0 + 0.04, CX1 - 0.04, 1.0, 2.0, CZ1 - 0.035, CZ1 - 0.03, new THREE.MeshStandardMaterial({ color: '#cfd8dc', roughness: 0.05, metalness: 0.9 })); // mirror
  const carInd = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), indM);
  carInd.position.set(MID, HEAD + 0.1, CZ0 + 0.045); car.add(carInd); // faces +z, into the car
  const carDoors = [box(car, DX0 - 0.01, MID + 0.005, 0.006, HEAD, CZ0 + 0.045, CZ0 + 0.07, doorSteel, 'car-door-l'),
    box(car, MID - 0.005, DX1 + 0.01, 0.006, HEAD, CZ0 + 0.045, CZ0 + 0.07, doorSteel, 'car-door-r')];
  const carDoorX = carDoors.map((d) => d.position.x);

  // Car operating panel on the side wall at x = CX1 (inside face), beside the door.
  const targets = [];
  const panelX = CX1 - 0.035, pz0 = 7.72, pz1 = 7.92;
  box(car, panelX - 0.012, panelX, 0.85, 1.6, pz0, pz1, steel, 'car-panel');
  const btnGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.012, 20); btnGeo.rotateZ(Math.PI / 2);
  const carBtns = [];
  const addBtn = (text, y, z, action) => {
    const m = new THREE.Mesh(btnGeo, new THREE.MeshStandardMaterial({ map: labelTexture(THREE, text), roughness: 0.35, emissive: '#000000' }));
    // the label texture sits on the cylinder caps; turn it to face −x (into the car)
    m.position.set(panelX - 0.018, y, z); car.add(m);
    const t = { mesh: m, action, label: text === '◀▶' ? 'Open doors' : text === '▶◀' ? 'Close doors' : `Go to ${text === 'G' ? 'Stilt floor (G)' : text === 'T' ? 'Terrace (T)' : `floor ${text}`}`, where: 'car' };
    targets.push(t); carBtns.push({ m, text, action }); return m;
  };
  LIFT_LABELS.forEach((lab, i) => addBtn(lab, 1.0 + i * 0.09, (pz0 + pz1) / 2, () => press(i)));
  addBtn('◀▶', 0.93, pz0 + 0.05, () => openDoors());
  addBtn('▶◀', 0.93, pz1 - 0.05, () => closeDoors());
  root.add(car);

  // ---- landings: sliding doors, call button, display
  const landings = heights.map((y, f) => {
    const g = new THREE.Group(); g.name = `lift-landing-${f}`;
    const zc = (WALL_Z0 + WALL_Z1) / 2;
    const doors = [box(g, DX0 - 0.01, MID + 0.005, y + 0.005, y + HEAD - 0.05, zc - 0.02, zc + 0.02, doorSteel, 'landing-door-l'),
      box(g, MID - 0.005, DX1 + 0.01, y + 0.005, y + HEAD - 0.05, zc - 0.02, zc + 0.02, doorSteel, 'landing-door-r')];
    const doorX = doors.map((d) => d.position.x);
    const seam = box(g, MID - 0.004, MID + 0.004, y + 0.005, y + HEAD - 0.05, zc - 0.022, zc + 0.022, groove);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), indM);
    disp.position.set(MID, y + HEAD + 0.14, WALL_Z0 - 0.006); disp.rotation.y = Math.PI; g.add(disp);
    box(g, MID - 0.14, MID + 0.14, y + HEAD + 0.07, y + HEAD + 0.21, WALL_Z0 - 0.005, WALL_Z0, groove);
    // call button plate on the lobby face just past the door's +x jamb
    const bx = DX1 + 0.12, by = y + 1.05;
    box(g, bx - 0.045, bx + 0.045, by - 0.07, by + 0.07, WALL_Z0 - 0.012, WALL_Z0, steel, `call-plate-${f}`);
    const cm = new THREE.MeshStandardMaterial({ color: '#e8ecf0', roughness: 0.35, metalness: 0.2, emissive: '#ff8a1e', emissiveIntensity: 0 });
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 20), cm);
    cb.rotation.x = Math.PI / 2; cb.position.set(bx, by, WALL_Z0 - 0.018); cb.name = `call-button-${f}`; g.add(cb);
    targets.push({ mesh: cb, action: () => call(f), label: 'Call the lift', where: f });
    return { g, y, doors, doorX, seam, cm, collider: { x0: DX0, x1: DX1, z0: zc - 0.02, z1: WALL_Z1, y0: y, y1: y + HEAD, lift: `landing-${f}` } };
  });

  // Colliders: closed landing doors, the car door, and the car front returns. Kept in this
  // array (the same objects); update() moves them and switches them off when the way is open.
  const carDoorC = { x0: DX0, x1: DX1, z0: CZ0, z1: CZ0 + 0.08, y0: 0, y1: 0, lift: 'car-door' };
  const colliders = [...landings.map((l) => l.collider), carDoorC,
    { x0: SHAFT.x0, x1: DX0, z0: SHAFT.z0, z1: CZ0 + 0.04, y0: 0, y1: 0, lift: 'car-front' },
    { x0: DX1, x1: SHAFT.x1, z0: SHAFT.z0, z1: CZ0 + 0.04, y0: 0, y1: 0, lift: 'car-front' }];

  // ---- actions
  function call(f) { play(sfx.beep); return logic.request(f); }
  function press(f) { play(sfx.beep); return logic.request(f); }
  function openDoors() { play(sfx.beep); return logic.openDoors(); }
  function closeDoors() { play(sfx.beep); return logic.closeDoors(); }

  logic.on((type, d) => {
    if (type === 'arrive') play(sfx.chime);
    if (type === 'state') {
      if (d.to === STATES.MOVING) play(sfx.liftHum, true);
      if (d.from === STATES.MOVING) play(sfx.liftHum, false);
      if (d.to === STATES.DOORS_OPENING || d.to === STATES.DOORS_CLOSING) play(sfx.doorMotor, logic.o.doorTime);
    }
  });

  // ---- walker support
  const atCar = (y) => Math.abs(y - logic.y) < 0.6;
  // Floor height for a point in the shaft: the car floor, if the walker is level with it.
  // undefined = not the lift's business (use the house).
  function floorAt(x, z, y) {
    if (!inShaft(x, z)) return undefined;
    return atCar(y) ? logic.y : null;
  }
  function inCar(x, z, y) { return inShaft(x, z) && atCar(y); }
  function inDoorway(p) {
    return p && p.x >= CURTAIN.x0 - 0.22 && p.x <= CURTAIN.x1 + 0.22 && p.z >= CURTAIN.z0 && p.z <= CURTAIN.z1 + 0.22 && atCar(p.feet)
      && logic.state !== STATES.MOVING;
  }

  let lastDoor = -1;
  function update(dt, walker) {
    logic.update(dt, { obstructed: inDoorway(walker) });
    car.position.y = logic.y;
    const at = logic.state === STATES.MOVING ? -1 : logic.floor;
    const open = logic.door;
    if (open !== lastDoor) {
      lastDoor = open;
      const s = open * (HALF - 0.02);
      carDoors[0].position.x = carDoorX[0] - s; carDoors[1].position.x = carDoorX[1] + s;
    }
    landings.forEach((l, f) => {
      const o = f === at ? open : 0;
      const s = o * (HALF - 0.02);
      l.doors[0].position.x = l.doorX[0] - s; l.doors[1].position.x = l.doorX[1] + s;
      l.seam.visible = o < 0.01;
      l.collider.off = o > 0.85;
      const lit = logic.queue.has(f) || (logic.state === STATES.MOVING && logic.target === f);
      l.cm.emissiveIntensity = lit ? 1.4 : 0;
    });
    carDoorC.off = open > 0.85;
    for (const c of colliders) if (c.lift === 'car-door' || c.lift === 'car-front') { c.y0 = logic.y; c.y1 = logic.y + HEAD; }
    for (const b of carBtns) {
      const i = LIFT_LABELS.indexOf(b.text);
      b.m.material.emissive.set(i >= 0 && (logic.queue.has(i) || logic.target === i) ? '#ff8a1e' : '#000000');
    }
    refreshIndicator();
  }
  function park(f) { const ok = logic.park(f); update(0.0001, null); return ok; }
  update(0.0001, null);

  return {
    group: root, car, mirror: { x0: CX0 + 0.04, x1: CX1 - 0.04, y0: 1.0, y1: 2.0, z: CZ1 - 0.035 }, landingGroups: landings.map((l) => l.g), logic, colliders, targets, floorAt, inCar, inDoorway, update, park,
    call, press, openDoors, closeDoors, labels: LIFT_LABELS,
    setSound(on) { soundOn = !!on; if (!on) sfx.liftHum(false); },
    get sound() { return soundOn; },
    unlockAudio: () => sfx.unlock(),
    status() {
      return { state: logic.state, floor: logic.floor, shown: LIFT_LABELS[logic.displayFloor], y: logic.y, door: logic.door, queue: [...logic.queue], target: logic.target, dir: logic.dir };
    },
  };
}
