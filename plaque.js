// Name board at the east gate, in metres.
// The leaf hinges on the north pier and parks open on that side. This board
// stands south of the south pier, on the road side of the boundary, so the
// swing does not cross it. The lettering faces the east road (−z).
// Built once: no animation and no per-frame callbacks.
import { SITE } from './layout.js';

const TEXT = 'Kukade Residency';
const OPENING = 3;
const PIER_W = 0.45;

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

function lettering(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const g = canvas.getContext('2d');
  g.fillStyle = '#1c1a17';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#c9a14a';
  g.font = '600 52px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(TEXT, canvas.width / 2, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function buildPlaque(THREE) {
  const edge = eastEdge(SITE.plot);
  const [ex, ez] = entranceOn(SITE.plot, edge);
  const tx = edge.dx / edge.len;
  const tz = edge.dz / edge.len;
  // Gate local +z points at the east road. Local +x runs toward the north pier.
  const roadX = -tz;
  const roadZ = tx;
  const boardW = 1.2;
  const along = OPENING / 2 + PIER_W + 0.55 + boardW / 2;

  const group = new THREE.Group();
  group.name = 'east-gate-plaque';
  group.position.set(ex - tx * along + roadX * 0.55, 0, ez - tz * along + roadZ * 0.55);
  const xAxis = new THREE.Vector3(tx, 0, tz);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const towardRoad = new THREE.Vector3(roadX, 0, roadZ);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, towardRoad));

  const frameMat = new THREE.MeshStandardMaterial({ color: '#2a241c', roughness: 0.55, metalness: 0.35 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#3a332c', roughness: 0.7, metalness: 0.2 });
  const faceMat = new THREE.MeshStandardMaterial({ map: lettering(THREE), roughness: 0.45, metalness: 0.15 });

  const boardH = 0.36;
  const boardY = 1.28;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.06, boardH + 0.06, 0.04), frameMat);
  frame.position.set(0, boardY, 0);
  frame.castShadow = frame.receiveShadow = true;
  frame.name = 'plaque-frame';

  // PlaneGeometry faces local +z, which this group aims at the east road.
  const face = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), faceMat);
  face.position.set(0, boardY, 0.022);
  face.name = TEXT;
  face.userData = { text: TEXT };

  const postGeo = new THREE.BoxGeometry(0.06, boardY - boardH / 2, 0.06);
  for (const x of [-0.48, 0.48]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, (boardY - boardH / 2) / 2, 0);
    post.castShadow = true;
    group.add(post);
  }

  group.add(frame, face);
  return group;
}
