// Room lighting (Phase G). Every room has a wall switch beside its door. A room's lights are
// Auto (on from dusk, as before), On or Off, with brightness and colour. The scene keeps its
// small pool of real point lights (8, fine for an Intel UHD laptop); this decides which lamps
// may use them and how bright and warm they are.
import * as L from './layout.js';

export const LIGHT_COLORS = Object.freeze({ warm: '#ffcf9a', neutral: '#fff1de', cool: '#e4eeff' });
export const LIGHT_DEFAULT = Object.freeze({ mode: 'auto', bright: 1, color: 'warm' });

// Switch positions are derived from the flats' door openings: one plate per room, on the
// room side of its door, 1.2 m up, 0.12 m past the jamb.
export function switchSpots(roomAt, floors, levelY) {
  const spots = [], seen = new Set();
  for (const n of floors) {
    const y = levelY(n);
    for (const o of L.FLAT_OPENINGS) {
      if (o.t !== 'door' && o.t !== 'double') continue;
      const [x0, x1, z0, z1] = o.r, alongX = x1 - x0 > z1 - z0;
      for (const side of [-1, 1]) {
        const nx = alongX ? (x0 + x1) / 2 : side > 0 ? x1 + 0.35 : x0 - 0.35;
        const nz = alongX ? (side > 0 ? z1 + 0.35 : z0 - 0.35) : (z0 + z1) / 2;
        const room = roomAt(nx, nz, y);
        if (!room || /Lobby|Passage|Staircase|Lift/.test(room)) continue;
        const key = `${n}|${room}`; if (seen.has(key)) continue;
        // beside the jamb: try past the high end, then the low end; keep the one on the room's wall
        for (const end of [1, -1]) {
          const along = end > 0 ? (alongX ? x1 : z1) + 0.14 : (alongX ? x0 : z0) - 0.14;
          const face = alongX ? (side > 0 ? z1 : z0) : (side > 0 ? x1 : x0);
          const sx = alongX ? along : face + side * 0.006, sz = alongX ? face + side * 0.006 : along;
          const probe = roomAt(alongX ? along : face + side * 0.3, alongX ? face + side * 0.3 : along, y);
          if (probe !== room) continue;
          seen.add(key);
          spots.push({ level: n, room, x: sx, z: sz, y: y + 1.2, nx: alongX ? 0 : side, nz: alongX ? side : 0 });
          break;
        }
      }
    }
  }
  return spots;
}

export function createLights(THREE, { roomAt, levelY, floors = [1, 2, 3] }) {
  const state = new Map();
  const key = (level, room) => `${level}|${room}`;
  const get = (level, room) => state.get(key(level, room)) || LIGHT_DEFAULT;
  const set = (level, room, patch) => { const s = { ...get(level, room), ...patch }; state.set(key(level, room), s); return s; };

  const spots = switchSpots(roomAt, floors, levelY);
  const plateGeo = new THREE.BoxGeometry(1, 1, 1);
  const plateM = new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.5 });
  const rockerOn = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, emissive: '#ffb050', emissiveIntensity: 0.6 });
  const rockerOff = new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.4 });
  const switches = spots.map((sp) => {
    const g = new THREE.Group(); g.name = `switch-${sp.level}-${sp.room}`;
    const p = new THREE.Mesh(plateGeo, plateM);
    p.scale.set(sp.nx ? 0.012 : 0.09, 0.12, sp.nz ? 0.012 : 0.09); p.position.set(sp.x, sp.y, sp.z); g.add(p);
    const r = new THREE.Mesh(plateGeo, rockerOff);
    r.scale.set(sp.nx ? 0.01 : 0.03, 0.05, sp.nz ? 0.01 : 0.03); r.position.set(sp.x + sp.nx * 0.008, sp.y, sp.z + sp.nz * 0.008); g.add(r);
    return { ...sp, group: g, rocker: r };
  });
  function refresh(lampsOn) {
    for (const s of switches) { const st = get(s.level, s.room); s.rocker.material = st.mode === 'on' || (st.mode === 'auto' && lampsOn) ? rockerOn : rockerOff; }
  }
  // Is this lamp lit, and how (for the point-light pool)?
  function lampLight(l, lampsOn) {
    // a bedside lamp switched at the lamp itself (Phase I) wins over the room setting
    if (l.forced === true) return { k: 1, color: null };
    if (l.forced === false) return null;
    if (l.room === undefined) l.room = l.level >= 1 && l.level <= 3 ? roomAt(l.x, l.z, levelY(l.level)) : null;
    if (!l.room) return lampsOn ? { k: 1, color: null } : null;
    const st = get(l.level, l.room);
    const on = st.mode === 'on' || (st.mode === 'auto' && lampsOn);
    return on ? { k: st.bright, color: LIGHT_COLORS[st.color] } : null;
  }
  function nearest(px, pz, feet, yaw, range = 1.6) {
    let best = null, bd = range;
    for (const s of switches) {
      if (Math.abs(feet + 1.2 - s.y) > 0.4) continue;
      const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz);
      if (d > bd) continue;
      if ((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1) < 0.5) continue;
      bd = d; best = s;
    }
    return best;
  }
  const roomsOn = (level) => [...new Set(switches.filter((s) => s.level === level).map((s) => s.room))];
  return { switches, get, set, refresh, lampLight, nearest, roomsOn };
}
