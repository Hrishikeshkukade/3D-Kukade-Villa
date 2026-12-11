// Hinged doors (Phase F). house.js builds the leaves (DOORS) with their open and closed angles
// and a collider per leaf; this module opens and closes them. A double door is one door here:
// both leaves move together. Doors start open, as the house was drawn.
export const DOOR_CONFIG = Object.freeze({ time: 0.7, range: 1.7 });

const NAMES = { D: 'door', D1: 'bedroom door', D2: 'bathroom door' };

export function createDoors(leaves, { config = {}, levelOf } = {}) {
  const cfg = { ...DOOR_CONFIG, ...config };
  const byKey = new Map();
  for (const l of leaves) {
    if (!byKey.has(l.key)) byKey.set(l.key, { key: l.key, leaves: [], open: true, t: 1, x: l.ox, z: l.oz, y: l.Fl, level: levelOf(l.Fl), main: l.main, tag: l.tag });
    byKey.get(l.key).leaves.push(l);
  }
  const doors = [...byKey.values()];
  for (const d of doors) d.name = d.main ? 'main door' : d.leaves.length > 1 ? 'double door' : NAMES[d.tag] || 'door';

  const ease = (t) => t * t * (3 - 2 * t);
  const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
  function apply(d) {
    const k = ease(d.t);
    for (const l of d.leaves) { l.pivot.rotation.y = angLerp(l.rotClosed, l.rotOpen, k); l.collider.off = d.t > 0.15; }
  }
  // Toggle a door. blockedBy(collider) → true if somebody stands where the closed leaf goes.
  function toggle(d, blockedBy) {
    if (d.open && blockedBy && d.leaves.some((l) => blockedBy(l.collider))) return { ok: false, reason: 'Step out of the doorway first' };
    d.open = !d.open;
    return { ok: true, open: d.open };
  }
  function update(dt) {
    for (const d of doors) {
      const target = d.open ? 1 : 0;
      if (d.t === target) continue;
      d.t = target > d.t ? Math.min(1, d.t + dt / cfg.time) : Math.max(0, d.t - dt / cfg.time);
      apply(d);
    }
  }
  // Nearest door in front of the walker on the same floor.
  function nearest(px, pz, feet, yaw) {
    let best = null, bd = cfg.range;
    for (const d of doors) {
      if (Math.abs(feet - d.y) > 0.4) continue;
      const dx = d.x - px, dz = d.z - pz, dist = Math.hypot(dx, dz);
      if (dist > bd || dist < 0.05) continue;
      const facing = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / dist;
      if (facing < 0.55) continue;
      bd = dist; best = d;
    }
    return best;
  }
  function setAll(open) { for (const d of doors) d.open = open; }
  return { doors, toggle, update, nearest, setAll };
}
