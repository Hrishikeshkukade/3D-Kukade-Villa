// Design mode, step 3: the furniture you place, in 3D. Keeps one model per placed piece, picks a
// piece under a tap, drags it across the floor (or a table top, for accessories), and gives the walker colliders so you cannot walk
// through your own furniture.

import { createPieceBuilder } from './design-pieces.js';
import { footprint, ITEM_BY_ID } from './design-furniture.js';

const ROTY = [0, Math.PI / 2, Math.PI, -Math.PI / 2]; // rot 0 faces +z, 1 faces +x, 2 −z, 3 −x

export function createPlacer(THREE, { levelY, levelGroups, floors }) {
  const builder = createPieceBuilder(THREE);
  const groups = {}; const live = new Map(); // uid → { g, key, floor, p }
  for (const fl of floors) { const g = new THREE.Group(); g.name = `design-furniture-${fl}`; g.position.y = levelY(fl); levelGroups[fl].add(g); groups[fl] = g; }
  const colliders = [];

  const sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new THREE.LineBasicMaterial({ color: '#ff8a3d', depthTest: false, transparent: true }));
  sel.renderOrder = 10; sel.visible = false; sel.raycast = () => {};
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: 0.18, depthWrite: false }));
  zone.visible = false; zone.raycast = () => {};

  function place(entry) {
    const { g, p } = entry; const def = ITEM_BY_ID.get(p.type) || {};
    g.position.set(p.x, (p.elev ?? def.elev ?? 0) / 1000, p.z); g.rotation.y = ROTY[((p.rot % 4) + 4) % 4];
  }
  function sync(design, look) {
    const seen = new Set();
    colliders.length = 0;
    for (const fl of floors) {
      for (const p of look.items?.[fl] || []) {
        const key = `${p.type}|${p.w}|${p.d}|${p.h}|${p.color || ''}|${p.form || ''}`;
        let e = live.get(p.uid);
        if (e && (e.key !== key || e.floor !== fl)) { e.g.parent && e.g.parent.remove(e.g); live.delete(p.uid); e = null; }
        if (!e) { const g = builder.build(p); g.userData.uid = p.uid; g.userData.floor = fl; groups[fl].add(g); e = { g, key, floor: fl, p }; live.set(p.uid, e); }
        e.p = p; place(e); seen.add(p.uid);
        const def = ITEM_BY_ID.get(p.type) || {}; const elev = (p.elev ?? def.elev ?? 0) / 1000;
        // walkers bump into pieces that stand on the floor (rugs and wall-hung things excepted)
        if (!def.floor && !def.walk && elev < 0.5) { const f = footprint(p); colliders.push({ ...f, y0: levelY(fl) + elev, y1: levelY(fl) + elev + p.h / 1000, design: true }); }
      }
    }
    for (const [uid, e] of live) if (!seen.has(uid)) { e.g.parent && e.g.parent.remove(e.g); live.delete(uid); }
    if (selUid && !live.has(selUid)) showSelection(null);
    else if (selUid) showSelection(selUid, selLevel, selZone);
  }

  // Selection box: blue when fine, amber with a warning, red with a problem. The shaded patch on
  // the floor is the free space the piece needs in front of it.
  let selUid = null, selLevel = null, selZone = null;
  function showSelection(uid, level = null, zoneRect = null) {
    selUid = uid; selLevel = level; selZone = zoneRect;
    const e = uid && live.get(uid);
    if (!e) { sel.visible = false; zone.visible = false; return; }
    const { p, floor } = e; const def = ITEM_BY_ID.get(p.type) || {}; const f = footprint(p);
    const elev = (p.elev ?? def.elev ?? 0) / 1000;
    const color = level === 'error' ? '#e0352b' : level === 'warn' ? '#f0a500' : '#2f8fdf';
    groups[floor].add(sel); sel.visible = true; sel.material.color.set(color);
    sel.position.set((f.x0 + f.x1) / 2, elev, (f.z0 + f.z1) / 2); sel.scale.set(f.x1 - f.x0 + 0.02, p.h / 1000 + 0.02, f.z1 - f.z0 + 0.02);
    zone.visible = !!zoneRect;
    if (zoneRect) { groups[floor].add(zone); zone.material.color.set(color); zone.position.set((zoneRect.x0 + zoneRect.x1) / 2, 0.012, (zoneRect.z0 + zoneRect.z1) / 2); zone.scale.set(zoneRect.x1 - zoneRect.x0, 1, zoneRect.z1 - zoneRect.z0); }
  }

  const ray = new THREE.Raycaster();
  function pick(ndc, camera, floor) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(groups[floor]?.children.filter((c) => c.userData.uid) || [], true)[0];
    if (!hit) return null;
    let o = hit.object; while (o && !o.userData.uid) o = o.parent;
    return o ? { uid: o.userData.uid, point: hit.point, distance: hit.distance } : null;
  }
  // Where a screen point meets the floor of a flat (flat-local x, z).
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
  function floorPoint(ndc, camera, floor) {
    ray.setFromCamera(ndc, camera); plane.constant = -levelY(floor);
    return ray.ray.intersectPlane(plane, v) ? { x: v.x, z: v.z } : null;
  }
  // The top surface of a placed piece under a screen point (for standing an accessory on it).
  const nrm = new THREE.Vector3();
  function surfaceAt(ndc, camera, floor, skipUid = null) {
    ray.setFromCamera(ndc, camera);
    const objs = groups[floor]?.children.filter((c) => c.userData.uid && c.userData.uid !== skipUid) || [];
    for (const hit of ray.intersectObjects(objs, true)) {
      if (!hit.face) continue;
      nrm.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      let o = hit.object; while (o && !o.userData.uid) o = o.parent;
      if (nrm.y > 0.7) return { uid: o.userData.uid, x: hit.point.x, z: hit.point.z, y: hit.point.y - levelY(floor) };
      return null; // the first thing under the pointer is the side of a piece: not a surface to stand on
    }
    return null;
  }

  // A piece being dragged in from the catalogue: drawn where it would land, with the selection box
  // coloured by its problems. Rebuilt only when its type or size changes.
  let ghost = null, ghostKey = '';
  function preview(p, floor, level = null, zoneRect = null) {
    const key = p ? `${p.type}|${p.w}|${p.d}|${p.h}|${p.color || ''}|${p.form || ''}|${floor}` : '';
    if (ghost && key !== ghostKey) { ghost.parent && ghost.parent.remove(ghost); ghost = null; }
    ghostKey = key;
    if (!p) { if (!selUid) { sel.visible = false; zone.visible = false; } else showSelection(selUid, selLevel, selZone); return; }
    if (!ghost) { ghost = builder.build(p); ghost.raycast = () => {}; ghost.traverse((o) => { o.raycast = () => {}; }); groups[floor].add(ghost); }
    place({ g: ghost, p });
    const def = ITEM_BY_ID.get(p.type) || {}; const f = footprint(p); const elev = (p.elev ?? def.elev ?? 0) / 1000;
    const color = level === 'error' ? '#e0352b' : level === 'warn' ? '#f0a500' : '#2f8fdf';
    groups[floor].add(sel); sel.visible = true; sel.material.color.set(color);
    sel.position.set((f.x0 + f.x1) / 2, elev, (f.z0 + f.z1) / 2); sel.scale.set(f.x1 - f.x0 + 0.02, p.h / 1000 + 0.02, f.z1 - f.z0 + 0.02);
    zone.visible = !!zoneRect;
    if (zoneRect) { groups[floor].add(zone); zone.material.color.set(color); zone.position.set((zoneRect.x0 + zoneRect.x1) / 2, 0.012, (zoneRect.z0 + zoneRect.z1) / 2); zone.scale.set(zoneRect.x1 - zoneRect.x0, 1, zoneRect.z1 - zoneRect.z0); }
  }
  function setVisible(fl, on) { if (groups[fl]) groups[fl].visible = on; }
  function dispose() { for (const g of Object.values(groups)) g.parent && g.parent.remove(g); builder.dispose(); }
  return { sync, pick, floorPoint, surfaceAt, preview, place, select: showSelection, colliders, groups, live, setVisible, dispose };
}
