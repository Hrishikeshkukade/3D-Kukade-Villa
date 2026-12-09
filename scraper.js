// Small steel boot scraper outside the main lobby door, clear of the leaf swing.
// The door is x 8.00–9.20, wall z 5.95–6.10, and it opens into the entrance lobby (−z).
// The scraper is on the stair-lobby side of that wall, beside the opening rather than
// in front of it, so a leaf cannot reach it. Plan metres, y = 0 at the finished floor.
// Built once.
import { FLAT_OPENINGS } from './layout.js';

const WIDTH = 0.46;
const DEPTH = 0.12;
const BAR = 0.008;
const HEIGHT = 0.018;
const GAP = 0.04;

let scraper;

export function buildBootScraper(THREE) {
  if (scraper) return scraper;
  const door = FLAT_OPENINGS.find((o) => o.main);
  const [, x1, , z1] = door.r;
  // Outside the lobby (opposite the −z swing) and past the jamb, clear of the arc.
  const cx = x1 + GAP + WIDTH / 2;
  const z = z1 + GAP + DEPTH / 2;
  const steel = new THREE.MeshStandardMaterial({ color: '#8d9196', roughness: 0.45, metalness: 0.75 });
  const group = new THREE.Group();
  group.name = 'boot-scraper';
  const add = (w, h, d, x, y, zz) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel);
    mesh.position.set(x, y, zz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const y = HEIGHT / 2;
  add(WIDTH, HEIGHT, BAR, cx, y, z - DEPTH / 2 + BAR / 2);
  add(WIDTH, HEIGHT, BAR, cx, y, z + DEPTH / 2 - BAR / 2);
  add(BAR, HEIGHT, DEPTH, cx - WIDTH / 2 + BAR / 2, y, z);
  add(BAR, HEIGHT, DEPTH, cx + WIDTH / 2 - BAR / 2, y, z);
  const blades = 4;
  const inner = DEPTH - 2 * BAR;
  for (let i = 1; i <= blades; i++) {
    add(WIDTH - 2 * BAR, HEIGHT, BAR, cx, y, z - DEPTH / 2 + BAR + (inner * i) / (blades + 1));
  }
  scraper = group;
  return scraper;
}
