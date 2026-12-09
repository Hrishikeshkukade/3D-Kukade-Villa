// Drain grate where the east road meets the gate, in drawing metres.
// The gate is at x = 6.4. The road edge toward the plot is z = −3.2, surface y = −0.30.
// One grate, built once: no animation and no per-frame callbacks.
const GATE_X = 6.4;
const ROAD_Y = -0.3;
const EDGE_Z = -3.2;
const LENGTH = 0.9;
const WIDTH = 0.42;
const THICK = 0.02;

export function buildDrainGrate(THREE) {
  const group = new THREE.Group();
  group.name = 'east-drain-grate';
  group.position.set(GATE_X, ROAD_Y - THICK / 2, EDGE_Z);

  const iron = new THREE.MeshStandardMaterial({ color: '#2c3036', roughness: 0.55, metalness: 0.75 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(LENGTH, THICK, WIDTH), iron);
  frame.name = 'grate-frame';
  frame.castShadow = frame.receiveShadow = true;
  group.add(frame);

  const barCount = 5;
  const gap = (LENGTH - 0.08) / (barCount - 1);
  const barGeo = new THREE.BoxGeometry(0.02, THICK + 0.004, WIDTH - 0.06);
  for (let i = 0; i < barCount; i++) {
    const bar = new THREE.Mesh(barGeo, iron);
    bar.position.set(-LENGTH / 2 + 0.04 + i * gap, 0.002, 0);
    bar.castShadow = true;
    bar.name = 'grate-bar';
    group.add(bar);
  }

  return group;
}
