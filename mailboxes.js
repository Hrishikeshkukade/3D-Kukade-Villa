// Letter boxes beside the east gate, in metres.
// The leaf is hinged on the north pier and parks open along that side, so this
// row sits south of the south pier, inside the plot, outside that swing.
// Slots are 1.1 m above the ground. Built once.
import { SITE } from './layout.js';

const OPENING = 3;
const PIER_W = 0.45;
const GROUND = 0;
const SLOT_Y = 1.1;
const BOX_W = 0.32;
const BOX_H = 0.22;
const BOX_D = 0.16;
const GAP = 0.08;
const INSET = 0.7;

function signedArea(plot) {
  let sum = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    sum += x0 * z1 - x1 * z0;
  }
  return sum / 2;
}

function eastEdge(plot) {
  const clockwise = signedArea(plot) < 0;
  let best = null;
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i];
    const b = plot[(i + 1) % plot.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const facesEast = clockwise ? dx < 0 : dx > 0;
    if (!facesEast) continue;
    if (!best || len > best.len) best = { a, b, dx, dz, len };
  }
  if (!best) throw new Error('SITE.plot has no east edge');
  return best;
}

function entranceOn(plot, edge) {
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < plot.length; i++) {
    const [x0, z0] = plot[i];
    const [x1, z1] = plot[(i + 1) % plot.length];
    const cross = x0 * z1 - x1 * z0;
    area += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }
  area /= 2;
  cx /= 6 * area;
  cz /= 6 * area;
  let t = ((cx - edge.a[0]) * edge.dx + (cz - edge.a[1]) * edge.dz) / (edge.len * edge.len);
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return [edge.a[0] + t * edge.dx, edge.a[1] + t * edge.dz];
}

export function buildMailboxes(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  const ix = tz;
  const iz = -tx;
  const offsets = [-1, 0, 1].map((i) => i * (BOX_W + GAP));
  const span = offsets[offsets.length - 1] - offsets[0];
  const along = OPENING / 2 + PIER_W + 0.35 + span / 2;

  const group = new THREE.Group();
  group.name = 'east-gate-mailboxes';
  group.position.set(ex - tx * along + ix * INSET, GROUND, ez - tz * along + iz * INSET);
  const xAxis = new THREE.Vector3(tx, 0, tz);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const inward = new THREE.Vector3(ix, 0, iz);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, inward));

  const dummy = new THREE.Object3D();
  const steel = new THREE.MeshStandardMaterial({ color: '#3c4148', roughness: 0.42, metalness: 0.65 });
  const slotMat = new THREE.MeshStandardMaterial({ color: '#1a1c1f', roughness: 0.6, metalness: 0.3 });
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(BOX_W, BOX_H, BOX_D), steel, offsets.length);
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(BOX_W * 0.72, 0.025, 0.012), slotMat, offsets.length);

  offsets.forEach((x, i) => {
    dummy.position.set(x, SLOT_Y - 0.02, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, SLOT_Y, -BOX_D / 2 - 0.004);
    dummy.updateMatrix();
    slots.setMatrixAt(i, dummy.matrix);
  });
  bodies.instanceMatrix.needsUpdate = true;
  slots.instanceMatrix.needsUpdate = true;
  bodies.castShadow = slots.castShadow = true;
  bodies.receiveShadow = true;
  bodies.name = 'letter-boxes';
  slots.name = 'letter-slots';

  const rail = new THREE.Mesh(new THREE.BoxGeometry(span + BOX_W + 0.08, 0.04, 0.04), steel);
  rail.position.set(0, SLOT_Y - 0.02 - BOX_H / 2 - 0.02, 0);
  rail.castShadow = true;
  rail.name = 'mailbox-rail';

  const postGeo = new THREE.BoxGeometry(0.04, SLOT_Y - 0.02 - BOX_H / 2, 0.04);
  for (const x of [offsets[0] - BOX_W / 2, offsets[offsets.length - 1] + BOX_W / 2]) {
    const post = new THREE.Mesh(postGeo, steel);
    post.position.set(x, (SLOT_Y - 0.02 - BOX_H / 2) / 2, 0);
    post.castShadow = true;
    group.add(post);
  }

  group.add(bodies, slots, rail);
  return group;
}
