// Conduit cover under the east-wall meter box, in drawing metres.
// The meter sits on the solid south pier (x 12.20–12.65), not in a shutter opening.
// The shop front's outside face is z = 1.60; the cover is entirely on that face,
// from the meter's underside (1.35) down to the ground. Built once.
import { GROUND } from './layout.js';

const BOTTOM = 1.35;
const WIDTH = 0.07;
const DEPTH = 0.04;

export function buildConduit(THREE) {
  const pier = GROUND.walls.filter((w) => w[4] === 'e').sort((a, b) => b[0] - a[0])[0];
  const x = (pier[0] + pier[1]) / 2;
  const face = pier[2];
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(WIDTH, BOTTOM, DEPTH),
    new THREE.MeshStandardMaterial({ color: '#b7b2a8', roughness: 0.62, metalness: 0.2 }),
  );
  cover.position.set(x, BOTTOM / 2, face - DEPTH / 2);
  cover.castShadow = cover.receiveShadow = true;
  cover.name = 'meter-conduit';

  const group = new THREE.Group();
  group.name = 'meter-conduit-cover';
  group.add(cover);
  return group;
}
