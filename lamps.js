// Street lamps on the east road (front, −z). Road surface is −0.30 m.
// A normal pole reaches about 6 m from the road to the lamp head. Matrices are written once.
const ROAD_Y = -0.3;
const HEAD = 6;
const POLE_H = HEAD - 0.06;

const LAMPS = [
  [1.5, -6.2],
  [5.0, -6.2],
  [8.5, -6.2],
  [12.0, -6.2],
];

export function buildStreetLamps(THREE) {
  const group = new THREE.Group();
  group.name = 'street-lamps';

  const dummy = new THREE.Object3D();
  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.06, 0.08, POLE_H, 8),
    new THREE.MeshStandardMaterial({ color: '#2e2f33', roughness: 0.45, metalness: 0.7 }),
    LAMPS.length,
  );
  const heads = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.12, 0.28),
    new THREE.MeshStandardMaterial({ color: '#ffd9a0', roughness: 0.4, emissive: '#ffd9a0', emissiveIntensity: 0.6 }),
    LAMPS.length,
  );

  LAMPS.forEach(([x, z], i) => {
    dummy.position.set(x, ROAD_Y + POLE_H / 2, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, ROAD_Y + POLE_H + 0.06, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  poles.castShadow = heads.castShadow = true;
  poles.name = 'lamp-poles';
  heads.name = 'lamp-heads';
  group.add(poles, heads);
  return group;
}
