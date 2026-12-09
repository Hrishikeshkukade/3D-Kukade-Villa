import assert from 'node:assert/strict';
import test from 'node:test';
import { FLAT_OPENINGS, ROOMS } from '../layout.js';
import { buildShoeRack } from '../shoes.js';

// house.js: double leaves, 50 mm frame, 72° swing into the lobby (−z).
const FRAME = 0.05;

class BoxGeometry {
  constructor(w, h, d) { this.w = w; this.h = h; this.d = d; }
}
class Mesh {
  constructor(geo) {
    this.geo = geo;
    this.position = { x: 0, y: 0, z: 0, set: (x, y, z) => { this.position.x = x; this.position.y = y; this.position.z = z; } };
  }
}
class Group {
  constructor() { this.children = []; this.position = { x: 0, y: 0, z: 0, set: (x, y, z) => { this.position.x = x; this.position.y = y; this.position.z = z; } }; }
  add(mesh) { this.children.push(mesh); }
}
class Material {}
const THREE = { BoxGeometry, Mesh, Group, MeshStandardMaterial: Material };

function bounds(group) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const mesh of group.children) {
    const x = group.position.x + mesh.position.x;
    const z = group.position.z + mesh.position.z;
    x0 = Math.min(x0, x - mesh.geo.w / 2);
    x1 = Math.max(x1, x + mesh.geo.w / 2);
    z0 = Math.min(z0, z - mesh.geo.d / 2);
    z1 = Math.max(z1, z + mesh.geo.d / 2);
  }
  return { x0, x1, z0, z1 };
}

// South leaf is hinged at the south jamb and reaches only toward −x.
// North leaf stays north of the meeting stile. The sweep is x <= the south hinge.
function southHingeX(door) {
  const [x0, x1] = door.r;
  const alongX = x1 - x0 > door.r[3] - door.r[2];
  assert.ok(alongX && door.swing === '-z' && door.t === 'double');
  return x1 - FRAME;
}

test('shoe rack is inside the lobby and clear of the door swing', () => {
  const lobby = ROOMS.find((room) => room.id === 'entry');
  const door = FLAT_OPENINGS.find((opening) => opening.main);
  const rack = bounds(buildShoeRack(THREE));
  const hinge = southHingeX(door);

  assert.ok(rack.x0 >= lobby.x[0] && rack.x1 <= lobby.x[1], `x ${rack.x0}–${rack.x1} leaves the lobby`);
  assert.ok(rack.z0 >= lobby.z[0] && rack.z1 <= lobby.z[1], `z ${rack.z0}–${rack.z1} leaves the lobby`);
  assert.ok(rack.x0 > hinge, `rack x ${rack.x0} meets the door swing, which stays at x <= ${hinge}`);
});
