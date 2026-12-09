// Meter cabinet on the outside east wall, in drawing metres.
// The shop front faces the front path at z = 1.60. The door is on that face.
// The gate opening is about x 6.1–9.1 and the open leaf lies north of it, so the
// box is on the solid pier at the south end (x 12.20–12.65), clear of both.
// Built once.
const WALL_Z = 1.6;
const X = (12.20 + 12.65) / 2;
const WIDTH = 0.42;
const HEIGHT = 0.58;
const DEPTH = 0.16;
const BOTTOM = 1.35;

export function buildMeterBox(THREE) {
  const group = new THREE.Group();
  group.name = 'east-meter-box';

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#d7d3cc', roughness: 0.55, metalness: 0.25 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#c8c3ba', roughness: 0.48, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.4, metalness: 0.55 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, HEIGHT, DEPTH), bodyMat);
  body.position.set(X, BOTTOM + HEIGHT / 2, WALL_Z - DEPTH / 2);
  body.castShadow = body.receiveShadow = true;
  body.name = 'meter-body';

  const door = new THREE.Mesh(new THREE.BoxGeometry(WIDTH - 0.04, HEIGHT - 0.04, 0.012), doorMat);
  door.position.set(X, BOTTOM + HEIGHT / 2, WALL_Z - DEPTH - 0.004);
  door.name = 'meter-door';
  door.castShadow = true;

  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.02), dark);
  latch.position.set(X + WIDTH / 2 - 0.06, BOTTOM + HEIGHT / 2, WALL_Z - DEPTH - 0.014);
  latch.name = 'meter-latch';

  group.add(body, door, latch);
  return group;
}
