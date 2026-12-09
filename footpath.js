// Paved strip along the north plot edge, on the side road (SITE.northRoad).
// Built once, in metres. Nothing here runs per frame.
import { SITE } from './layout.js';
import { M } from './mats.js';

const WIDTH = 1.5;
const THICK = 0.06;

export function buildNorthFootpath(THREE) {
  const plot = SITE.plot;
  let north = Infinity;
  for (const [x] of plot) if (x < north) north = x;
  const zs = [];
  for (const [x, z] of plot) if (Math.abs(x - north) < 1e-6) zs.push(z);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const y = SITE.northRoad.level;

  const geo = new THREE.BoxGeometry(WIDTH, THICK, z1 - z0);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const ox = north - WIDTH / 2;
  const oz = (z0 + z1) / 2;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ox) / 2.4, (pos.getZ(i) + oz) / 2.4);

  const mesh = new THREE.Mesh(geo, M.paver());
  mesh.name = 'north-footpath';
  mesh.position.set(ox, y + THICK / 2, oz);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const group = new THREE.Group();
  group.name = 'north-footpath';
  group.add(mesh);
  return group;
}
