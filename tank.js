// Overhead water tank on the stair headroom (DRAWINGS_SPEC: X 7.85–12.65, Y 5.95–10.60, top +17.25).
// Static meshes only — nothing here runs per frame.
import * as L from './layout.js';

export function buildTank(THREE) {
  const hr = L.TERRACE.headroom;
  const top = 17.25;
  const cx = (hr.x[0] + hr.x[1]) / 2;
  const cz = (hr.z[0] + hr.z[1]) / 2;
  const w = 2.2, d = 1.6, h = 1.2, lidT = 0.06;
  const grp = new THREE.Group();
  grp.name = 'overhead-tank';

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#d5dde2', roughness: 0.62, metalness: 0.04 });
  const lidMat = new THREE.MeshStandardMaterial({ color: '#c3ccd2', roughness: 0.48, metalness: 0.08 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#8d9499', roughness: 0.4, metalness: 0.55 });

  const bodyH = h - lidT;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), bodyMat);
  body.position.set(cx, top - lidT - bodyH / 2, cz);
  body.castShadow = body.receiveShadow = true;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, lidT, d + 0.08), lidMat);
  lid.position.set(cx, top - lidT / 2, cz);
  lid.castShadow = lid.receiveShadow = true;

  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8), pipeMat);
  vent.position.set(cx + w / 2 - 0.28, top - 0.09, cz - d / 2 + 0.28);
  vent.castShadow = true;

  grp.add(body, lid, vent);
  return grp;
}
