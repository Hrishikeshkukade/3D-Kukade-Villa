// Design mode, step 5 in 3D: the beams that show below the ceiling, false ceilings (flat, band,
// band with cove light), and light fittings (downlights, panels, cove strip, pendant, wall light,
// fan). Fittings also become lamps for the room-light system, so the night preview really lights
// the room with your fittings and your chosen colour.

import { BEAMS, BEAM_BOTTOM, CCT, downlightGrid, perimeter } from './design-ceiling.js';
import { CEIL } from './layout.js';

export function createCeilings(THREE, { levelY, levelGroups, floors, rooms }) {
  const groups = {};
  const white = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.9 });
  const beamMat = new THREE.MeshStandardMaterial({ color: '#efede8', roughness: 0.95 });
  const glow = {}; for (const [k, v] of Object.entries(CCT)) { glow[k] = new THREE.MeshStandardMaterial({ color: v.color, emissive: v.color, emissiveIntensity: 0, roughness: 0.5 }); glow[k].userData.isLamp = true; glow[k].userData.designGlow = true; }
  const metal = new THREE.MeshStandardMaterial({ color: '#d9d9d6', roughness: 0.35, metalness: 0.6 });
  const blade = new THREE.MeshStandardMaterial({ color: '#6b5440', roughness: 0.6 });
  const box = (g, x0, x1, y0, y1, z0, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };

  // beams are part of the building: always there
  for (const fl of floors) {
    const g = new THREE.Group(); g.name = `design-beams-${fl}`; g.position.y = levelY(fl); levelGroups[fl].add(g);
    for (const b of BEAMS) { const m = box(g, b.r[0], b.r[1], BEAM_BOTTOM, CEIL, b.r[2], b.r[3], beamMat); m.userData.beam = b.id; }
    const c = new THREE.Group(); c.name = `design-ceilings-${fl}`; c.position.y = levelY(fl); levelGroups[fl].add(c);
    groups[fl] = c;
  }

  let lamps = [], litRooms = [];
  // ceilings[fl][room] and lights[fl][room] from the design; ceilingFinish(fl, room) → material or null
  function sync(look, ceilingFinish = () => null) {
    lamps = []; litRooms = [];
    for (const fl of floors) {
      const g = groups[fl];
      for (const o of [...g.children]) { g.remove(o); o.traverse((x) => x.geometry && x.geometry.dispose()); }
      for (const r of rooms) {
        const c = look.ceilings?.[fl]?.[r.id]; const L = look.lights?.[fl]?.[r.id] || [];
        if (!c && !L.length) continue;
        if ((c && c.type !== 'none') || L.some((l) => l.kind !== 'fan')) litRooms.push({ level: fl, x: r.x, z: r.z });
        const [x0, x1] = r.x, [z0, z1] = r.z;
        const h = c && c.type !== 'none' ? (c.h ?? 2850) / 1000 : CEIL;
        const fm = ceilingFinish(fl, r.id) || white;
        if (c && c.type === 'flat') { box(g, x0, x1, h, h + 0.012, z0, z1, fm); }
        if (c && (c.type === 'border' || c.type === 'cove')) {
          const b = Math.min((c.band ?? 600) / 1000, (x1 - x0) / 2.5, (z1 - z0) / 2.5);
          box(g, x0, x1, h, h + 0.012, z0, z0 + b, fm); box(g, x0, x1, h, h + 0.012, z1 - b, z1, fm);
          box(g, x0, x0 + b, h, h + 0.012, z0 + b, z1 - b, fm); box(g, x1 - b, x1, h, h + 0.012, z0 + b, z1 - b, fm);
          // inner edge: a 150 mm upstand with the cove light behind it
          const t = 0.012, up = 0.15;
          box(g, x0 + b - t, x1 - b + t, h, h + up, z0 + b - t, z0 + b, fm); box(g, x0 + b - t, x1 - b + t, h, h + up, z1 - b, z1 - b + t, fm);
          box(g, x0 + b - t, x0 + b, h, h + up, z0 + b, z1 - b, fm); box(g, x1 - b, x1 - b + t, h, h + up, z0 + b, z1 - b, fm);
          if (c.type === 'cove') {
            const cct = (L.find((l) => l.kind === 'cove') || {}).cct || 'warm';
            const s = 0.02, y = h + up - 0.01;
            box(g, x0 + b + 0.03, x1 - b - 0.03, y - s, y, z0 + b + 0.03, z0 + b + 0.05, glow[cct]); box(g, x0 + b + 0.03, x1 - b - 0.03, y - s, y, z1 - b - 0.05, z1 - b - 0.03, glow[cct]);
            box(g, x0 + b + 0.03, x0 + b + 0.05, y - s, y, z0 + b + 0.05, z1 - b - 0.05, glow[cct]); box(g, x1 - b - 0.05, x1 - b - 0.03, y - s, y, z0 + b + 0.05, z1 - b - 0.05, glow[cct]);
            for (const [lx, lz] of [[(x0 + x1) / 2, z0 + b + 0.4], [(x0 + x1) / 2, z1 - b - 0.4], [x0 + b + 0.4, (z0 + z1) / 2], [x1 - b - 0.4, (z0 + z1) / 2]]) lamps.push({ x: lx, y: levelY(fl) + h - 0.7, z: lz, type: 'ceiling', color: CCT[cct].color, level: fl, design: true, cove: true, scale: 0.22 });
          }
        }
        // fittings
        const bandW = c && (c.type === 'border' || c.type === 'cove') ? Math.min((c.band ?? 600) / 1000, (x1 - x0) / 2.5, (z1 - z0) / 2.5) : 0;
        for (const l of L) {
          const m = glow[l.cct || 'warm'];
          if (l.kind === 'down' || l.kind === 'surface') {
            // downlights in the band when there is one, else on a grid
            const pts = bandW && l.kind === 'down' ? ringPoints(r, bandW / 2, l.count || 4) : downlightGrid(r, l.count || 1);
            const y = l.kind === 'down' ? (c && c.type !== 'none' ? h : CEIL) : CEIL;
            for (const [px, pz] of pts) {
              const disc = new THREE.Mesh(new THREE.CylinderGeometry(l.kind === 'down' ? 0.06 : 0.15, l.kind === 'down' ? 0.06 : 0.15, 0.02, 20), m);
              disc.position.set(px, y - 0.011, pz); g.add(disc);
              lamps.push({ x: px, y: levelY(fl) + y - 0.35, z: pz, type: 'ceiling', color: CCT[l.cct || 'warm'].color, level: fl, design: true, scale: 0.55 });
            }
          } else if (l.kind === 'batten') {
            // 1.2 m LED battens on the ceiling (or under a false ceiling), on a grid
            const y = c && c.type === 'flat' ? h : CEIL;
            for (const [px, pz] of downlightGrid(r, l.count || 1)) {
              const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.2, (x1 - x0) - 0.4), 0.03, 0.05), m);
              bar.position.set(px, y - 0.02, pz); g.add(bar);
              lamps.push({ x: px, y: levelY(fl) + y - 0.35, z: pz, type: 'ceiling', color: CCT[l.cct || 'warm'].color, level: fl, design: true, scale: 0.55 });
            }
          } else if (l.kind === 'pendant') {
            const [px, pz] = [l.x ?? (x0 + x1) / 2, l.z ?? (z0 + z1) / 2]; const top = c && c.type === 'flat' ? h : CEIL;
            const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, top - 2.1, 6), metal); cord.position.set(px, (top + 2.1) / 2, pz); g.add(cord);
            const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 20, 1, true), metal); shade.position.set(px, 2.0, pz); g.add(shade);
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), m); bulb.position.set(px, 1.93, pz); g.add(bulb);
            lamps.push({ x: px, y: levelY(fl) + 1.9, z: pz, type: 'pendant', color: CCT[l.cct || 'warm'].color, level: fl, design: true });
          } else if (l.kind === 'fan') {
            const top = c && c.type === 'flat' ? h : CEIL; const [px, pz] = [l.x ?? (x0 + x1) / 2, l.z ?? (z0 + z1) / 2];
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), metal); rod.position.set(px, top - 0.175, pz); g.add(rod);
            const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), metal); motor.position.set(px, top - 0.4, pz); g.add(motor);
            for (let i = 0; i < 3; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.1), blade); const a = (i / 3) * Math.PI * 2; bl.position.set(px + Math.cos(a) * 0.33, top - 0.43, pz + Math.sin(a) * 0.33); bl.rotation.y = -a; g.add(bl); }
          } else if (l.kind === 'wall') {
            // on the longest stretch of solid wall in the room, clear of doors and windows
            let w = null, run = null;
            for (const ww of r.walls) for (const p of ww.pieces) if (p.y0 === 0 && p.y1 >= CEIL - 0.01 && (!run || p.to - p.from > run.to - run.from)) { w = ww; run = p; }
            if (!w) continue;
            const n = l.count || 2;
            for (let i = 0; i < n; i++) {
              const along = run.from + ((run.to - run.from) / n) * (i + 0.5);
              const off = -w.dir * 0.06; const px = w.axis === 'x' ? w.c + off : along, pz = w.axis === 'x' ? along : w.c + off;
              const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), m); s.position.set(px, 2.0, pz); g.add(s);
              lamps.push({ x: px, y: levelY(fl) + 2.0, z: pz, type: 'lamp', color: CCT[l.cct || 'warm'].color, level: fl, design: true });
            }
          }
        }
      }
    }
    return lamps;
  }
  function ringPoints(r, inset, n) {
    const x0 = r.x[0] + inset, x1 = r.x[1] - inset, z0 = r.z[0] + inset, z1 = r.z[1] - inset;
    const per = 2 * (x1 - x0 + z1 - z0), out = [];
    for (let i = 0; i < n; i++) {
      let t = (per / n) * (i + 0.5);
      if (t < x1 - x0) { out.push([x0 + t, z0]); continue; } t -= x1 - x0;
      if (t < z1 - z0) { out.push([x1, z0 + t]); continue; } t -= z1 - z0;
      if (t < x1 - x0) { out.push([x1 - t, z1]); continue; } t -= x1 - x0;
      out.push([x0, z1 - t]);
    }
    return out;
  }
  // Fittings glow at night (or when the room's lights are on).
  function setGlow(k) { for (const m of Object.values(glow)) m.emissiveIntensity = k; }
  return { sync, setGlow, get lamps() { return lamps; }, get litRooms() { return litRooms; }, groups, perimeter };
}
