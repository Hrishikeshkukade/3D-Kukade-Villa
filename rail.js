// Steel rail around the tank lid on the terrace. The lid is the headroom top at 17.25 m.
// The terrace rail is 1.10 m high. Built once: posts and two bars. No per-frame work.
import { LEVELS, TERRACE } from './layout.js';

const Y = LEVELS.headroomTop;
const H = 1.10;
const POST = 0.04;
const BAR = 0.025;
const INSET = 0.08;

export function buildTankRail(THREE) {
  const group = new THREE.Group();
  group.name = 'tank-rail';

  const hr = TERRACE.headroom;
  const x0 = hr.x[0] + INSET;
  const x1 = hr.x[1] - INSET;
  const z0 = hr.z[0] + INSET;
  const z1 = hr.z[1] - INSET;
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25, metalness: 0.9 });

  const postGeo = new THREE.BoxGeometry(POST, H, POST);
  const addPost = (x, z) => {
    const m = new THREE.Mesh(postGeo, steel);
    m.position.set(x, Y + H / 2, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  for (const x of [x0, x1]) for (const z of [z0, z1]) addPost(x, z);
  const between = (length, place) => {
    const n = Math.max(0, Math.round(length / 1.2) - 1);
    for (let i = 1; i <= n; i++) place((length * i) / (n + 1));
  };
  between(x1 - x0, (t) => { addPost(x0 + t, z0); addPost(x0 + t, z1); });
  between(z1 - z0, (t) => { addPost(x0, z0 + t); addPost(x1, z0 + t); });

  const wx = x1 - x0;
  const wz = z1 - z0;
  const alongX = new THREE.BoxGeometry(wx, BAR, BAR);
  const alongZ = new THREE.BoxGeometry(BAR, BAR, wz);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const addBar = (geo, x, y, z) => {
    const m = new THREE.Mesh(geo, steel);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  for (const y of [Y + H / 2, Y + H - BAR / 2]) {
    addBar(alongX, cx, y, z0);
    addBar(alongX, cx, y, z1);
    addBar(alongZ, x0, y, cz);
    addBar(alongZ, x1, y, cz);
  }
  return group;
}
