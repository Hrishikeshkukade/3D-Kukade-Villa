// Kerb along the road edge of the front footpath. Metres, same frame as layout.js.
// site.js paves that strip from x 0.2…15.8, with its road edge at z −3.24.
// The near carriageway ends at z −3.2, so the kerb sits on the paving, clear of the asphalt.
// Built once.
const ROAD_Z = -3.2;
const PATH_X0 = 0.2;
const PATH_X1 = 15.8;
const HEIGHT = 0.12;
const DEPTH = 0.15;
const CLEAR = 0.01; // gap so the kerb does not touch the carriageway

export function buildEastKerb(THREE) {
  const length = PATH_X1 - PATH_X0;
  const kerb = new THREE.Mesh(
    new THREE.BoxGeometry(length, HEIGHT, DEPTH),
    new THREE.MeshStandardMaterial({ color: '#c5bfb4', roughness: 0.9 }),
  );
  kerb.position.set((PATH_X0 + PATH_X1) / 2, -0.3 + HEIGHT / 2, ROAD_Z + CLEAR + DEPTH / 2);
  kerb.castShadow = kerb.receiveShadow = true;
  kerb.name = 'east-kerb';

  const group = new THREE.Group();
  group.name = 'east-road-kerb';
  group.add(kerb);
  return group;
}
