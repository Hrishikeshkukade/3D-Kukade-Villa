// One low wheel stop in each stilt parking bay. Built once. Nothing here runs per frame.
// Bays: x 2.55–7.6 and 7.6–12.65, z 10.6–14.87, deck at +0.45.

export function buildWheelStops(THREE) {
  const level = 0.45;
  const bays = [[2.55, 7.6], [7.6, 12.65]];
  const z1 = 14.87;
  const length = 1.6, depth = 0.18, height = 0.12;
  const z = z1 - 0.9;

  const grp = new THREE.Group();
  grp.name = 'wheel-stops';
  const mat = new THREE.MeshStandardMaterial({ color: '#c4b7a2', roughness: 0.85, metalness: 0 });

  for (const [x0, x1] of bays) {
    const x = (x0 + x1) / 2;
    const stop = new THREE.Mesh(new THREE.BoxGeometry(length, height, depth), mat);
    stop.position.set(x, level + height / 2, z);
    stop.castShadow = stop.receiveShadow = true;
    grp.add(stop);
  }
  return grp;
}
