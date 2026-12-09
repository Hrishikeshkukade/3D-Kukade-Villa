// Terrace furniture in drawing metres. Floor is levelY(4) = 13.95.
// West of the headroom (x 7.85–12.65, z 5.95–10.60), inside the parapet.
// Built once: no animation and no per-frame callbacks.
const FLOOR_Y = 13.95;

const PLANTERS = [
  [2.2, 4.2],
  [2.2, 11.5],
  [6.2, 12.8],
  [4.0, 3.2],
];

export function buildTerrace(THREE) {
  const group = new THREE.Group();
  group.name = 'terrace-furniture';

  const dummy = new THREE.Object3D();
  const pots = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: '#8c5a3c', roughness: 0.86 }),
    PLANTERS.length,
  );
  const plants = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.26, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.92 }),
    PLANTERS.length,
  );
  PLANTERS.forEach(([x, z], i) => {
    dummy.position.set(x, FLOOR_Y + 0.21, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pots.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, FLOOR_Y + 0.58, z);
    dummy.scale.set(1, 0.85, 1);
    dummy.updateMatrix();
    plants.setMatrixAt(i, dummy.matrix);
  });
  pots.instanceMatrix.needsUpdate = true;
  plants.instanceMatrix.needsUpdate = true;
  pots.castShadow = plants.castShadow = true;
  pots.receiveShadow = true;
  pots.name = 'planters';
  plants.name = 'planter-foliage';
  group.add(pots, plants);

  const seating = new THREE.Group();
  seating.name = 'seating';
  const wood = new THREE.MeshStandardMaterial({ color: '#6e4b32', roughness: 0.62 });
  const cushion = new THREE.MeshStandardMaterial({ color: '#c4b8a8', roughness: 0.9 });
  const seatX = 3.55;
  const seatZ = 8.7;
  const bench = (w, h, d, mat, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, FLOOR_Y + y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  seating.add(bench(0.62, 0.08, 1.7, wood, seatX, 0.45, seatZ));
  seating.add(bench(0.56, 0.06, 1.6, cushion, seatX + 0.02, 0.52, seatZ));
  seating.add(bench(0.08, 0.42, 1.7, wood, seatX - 0.27, 0.7, seatZ));
  seating.add(bench(0.06, 0.4, 0.06, wood, seatX - 0.18, 0.2, seatZ - 0.78));
  seating.add(bench(0.06, 0.4, 0.06, wood, seatX - 0.18, 0.2, seatZ + 0.78));
  seating.add(bench(0.06, 0.4, 0.06, wood, seatX + 0.22, 0.2, seatZ - 0.78));
  seating.add(bench(0.06, 0.4, 0.06, wood, seatX + 0.22, 0.2, seatZ + 0.78));
  seating.add(bench(0.7, 0.04, 0.7, wood, seatX + 1.15, 0.38, seatZ));
  seating.add(bench(0.05, 0.34, 0.05, wood, seatX + 0.88, 0.17, seatZ - 0.28));
  seating.add(bench(0.05, 0.34, 0.05, wood, seatX + 0.88, 0.17, seatZ + 0.28));
  seating.add(bench(0.05, 0.34, 0.05, wood, seatX + 1.42, 0.17, seatZ - 0.28));
  seating.add(bench(0.05, 0.34, 0.05, wood, seatX + 1.42, 0.17, seatZ + 0.28));
  group.add(seating);

  return group;
}
