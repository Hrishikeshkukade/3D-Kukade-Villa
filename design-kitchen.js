// Design mode, step 4: a modular kitchen laid out for you along the walls you choose. Pure
// functions (no Three.js) so the layout can be tested. The pieces it makes are ordinary
// furniture pieces: you can move, resize, recolour or delete any of them afterwards.
//
// Rules used (common Indian modular-kitchen practice):
// - base cabinets 600 mm deep with the counter at 900 mm, in 600 / 450 / 300 mm modules;
// - sink cabinet 900 mm, centred under a window when the run has one (window sill at least 1.0 m);
// - hob cabinet 900 mm, at least 600 mm of counter away from the sink, chimney above it;
// - wall cabinets 350 deep from 1450 to 2150 mm, never over a window or the hob;
// - a door opening breaks the run; open sides (to dining) get no cabinets;
// - optional fridge (700 mm) at the end of a run, in place of base cabinets.

import { CEIL } from './layout.js';

const BASE_D = 600, WALL_D = 350, WALL_ELEV = 1450, WALL_H = 700, SINK_W = 900, HOB_W = 900, FRIDGE_W = 700;

// Stretches along one wall face where cabinets can stand: full-height wall, or under a window
// whose sill is at least 1.0 m (above a 900 mm counter). Returns [[from, to, windowSpans[]]].
export function runsOnWall(w) {
  const segs = [];
  for (const p of w.pieces) {
    if (p.y0 < 0.001 && p.y1 > CEIL - 0.001) segs.push({ from: p.from, to: p.to, win: null });
  }
  for (const o of w.openings) if (['window', 'box'].includes(o.type) && o.sill >= 1.0) segs.push({ from: o.from, to: o.to, win: o });
  segs.sort((a, b) => a.from - b.from);
  const runs = [];
  for (const s of segs) {
    const last = runs[runs.length - 1];
    if (last && s.from <= last.to + 0.02) { last.to = Math.max(last.to, s.to); if (s.win) last.wins.push(s.win); }
    else runs.push({ from: s.from, to: s.to, wins: s.win ? [s.win] : [] });
  }
  return runs.filter((r) => r.to - r.from >= 0.3);
}

// Place a piece with its back on wall face w, centred at `along` (metres along the face).
export function onWall(w, along, depthMm, extra) {
  const d = depthMm / 1000;
  const rot = { '-x': 1, '+x': 3, '-z': 0, '+z': 2 }[w.id];
  const off = w.dir < 0 ? d / 2 : -d / 2;
  return w.axis === 'x' ? { x: +(w.c + off).toFixed(3), z: +along.toFixed(3), rot, ...extra } : { x: +along.toFixed(3), z: +(w.c + off).toFixed(3), rot, ...extra };
}

// Split a length (mm) into 600 / 450 / 300 mm modules; any rest under 300 becomes a filler on the last one.
export function modules(lenMm) {
  const out = []; let left = Math.floor(lenMm);
  while (left >= 600) { out.push(600); left -= 600; }
  if (left >= 450) { out.push(450); left -= 450; }
  if (left >= 300) { out.push(300); left -= 300; }
  if (left > 0 && out.length) out[out.length - 1] += left; else if (left > 0) out.push(left);
  return out;
}

// room: from design-rooms (with walls). sides: wall ids in order (first one holds the sink).
export function planKitchen(room, sides, { fridge = true, wallCabinets = true, color = 'White' } = {}) {
  const walls = sides.map((s) => room.walls.find((w) => w.id === s)).filter(Boolean);
  const items = []; const notes = [];
  const taken = []; // footprints of earlier runs' base cabinets (for corners)
  let sinkDone = false, hobDone = false, fridgeDone = !fridge;
  const plans = [];
  for (const w of walls) {
    for (const r0 of runsOnWall(w)) {
      let { from, to } = r0;
      // corners: give the corner to the earlier wall's cabinets
      for (const t of taken) {
        const [a, b] = w.axis === 'x' ? [t.z0, t.z1] : [t.x0, t.x1];
        const facePos = w.c; const [pa, pb] = w.axis === 'x' ? [t.x0, t.x1] : [t.z0, t.z1];
        const nearFace = Math.min(Math.abs(pa - facePos), Math.abs(pb - facePos)) < 0.62;
        if (!nearFace) continue;
        if (a <= from + 0.01 && b > from) from = b;
        if (b >= to - 0.01 && a < to) to = a;
      }
      if (to - from < 0.3) continue;
      plans.push({ w, from, to, wins: r0.wins, clipFrom: from > r0.from + 0.01, clipTo: to < r0.to - 0.01 });
      taken.push(w.axis === 'x' ? { x0: Math.min(w.c, w.c - w.dir * 0.6), x1: Math.max(w.c, w.c - w.dir * 0.6), z0: from, z1: to } : { z0: Math.min(w.c, w.c - w.dir * 0.6), z1: Math.max(w.c, w.c - w.dir * 0.6), x0: from, x1: to });
    }
  }
  if (!plans.length) return { items, notes: ['No wall here has room for cabinets.'] };
  // sink: under a window if any run has one, else the middle of the first run
  const withWin = plans.find((p) => p.wins.length);
  const sinkPlan = withWin || plans[0];
  const winMid = withWin ? (withWin.wins[0].from + withWin.wins[0].to) / 2 : (sinkPlan.from + sinkPlan.to) / 2;
  const hobPlan = plans.find((p) => p !== sinkPlan) || sinkPlan;
  // corner ends: where another run's wall meets this one (or this run was cut short for a corner)
  for (const p of plans) {
    const meets = (pos) => plans.some((q) => q !== p && q.w.axis !== p.w.axis && Math.abs(q.w.c - pos) < 0.65);
    p.cornerFrom = p.clipFrom || meets(p.from); p.cornerTo = p.clipTo || meets(p.to);
  }
  for (const p of plans) {
    const len = Math.round((p.to - p.from) * 1000);
    // fixed pieces on this run: [startMm, widthMm, type]
    const fixed = [];
    if (!sinkDone && p === sinkPlan && len >= SINK_W) {
      let s = Math.round((winMid - p.from) * 1000 - SINK_W / 2); s = Math.max(0, Math.min(len - SINK_W, s));
      fixed.push([s, SINK_W, 'ksink']); sinkDone = true;
    }
    if (!hobDone && p === hobPlan) {
      // farthest from the sink on its own run, at least 600 mm of counter between
      const sink = fixed.find((f) => f[2] === 'ksink');
      let s = sink ? (sink[0] > len / 2 ? sink[0] - 600 - HOB_W : sink[0] + SINK_W + 600) : Math.round(len / 2 - HOB_W / 2);
      if (!sink && p !== sinkPlan) s = Math.round(len / 2 - HOB_W / 2);
      if (s >= 0 && s + HOB_W <= len) { fixed.push([s, HOB_W, 'khob']); hobDone = true; }
    }
    if (!fridgeDone && len - fixed.reduce((a, f) => a + f[1], 0) >= FRIDGE_W + 300) {
      // fridge at the run end away from the corner (the end not touching another run)
      // never in a corner (its 700 mm depth would hit the other run)
      const endFree = !p.cornerTo && fixed.every((f) => f[0] + f[1] <= len - FRIDGE_W);
      const startFree = !p.cornerFrom && fixed.every((f) => f[0] >= FRIDGE_W);
      if (endFree) { fixed.push([len - FRIDGE_W, FRIDGE_W, 'fridge']); fridgeDone = true; }
      else if (startFree) { fixed.push([0, FRIDGE_W, 'fridge']); fridgeDone = true; }
    }
    fixed.sort((a, b) => a[0] - b[0]);
    // fill the gaps with base modules
    let pos = 0; const row = [];
    for (const f of fixed) { if (f[0] > pos) for (const m of modules(f[0] - pos)) { row.push([pos, m, 'kbase']); pos += m; } row.push(f); pos = f[0] + f[1]; }
    if (pos < len) for (const m of modules(len - pos)) { row.push([pos, m, 'kbase']); pos += m; }
    for (const [s, wd, type] of row) {
      const along = p.from + (s + wd / 2) / 1000;
      const dims = type === 'fridge' ? { w: wd, d: 700, h: 1700 } : { w: wd, d: BASE_D, h: 900 };
      items.push({ type, ...dims, ...onWall(p.w, along, dims.d, {}), color: type === 'fridge' ? 'Grey' : color, auto: 'kitchen' });
    }
    // wall cabinets: skip windows, the hob (chimney instead) and the fridge
    if (wallCabinets) {
      const blocked = [...p.wins.map((o) => [Math.round((o.from - p.from) * 1000) - 50, Math.round((o.to - p.from) * 1000) + 50])];
      for (const [s, wd, type] of row) if (type === 'khob' || type === 'fridge') blocked.push([s, s + wd]);
      blocked.sort((a, b) => a[0] - b[0]);
      let at = 0;
      const free = [];
      for (const [a, b] of blocked) { if (a > at) free.push([at, a]); at = Math.max(at, b); }
      if (at < len) free.push([at, len]);
      for (const [a, b] of free) {
        let x = Math.max(0, a);
        for (const m of modules(Math.min(len, b) - x)) { if (m < 300) { x += m; continue; } items.push({ type: 'kwall', w: m, d: WALL_D, h: WALL_H, elev: WALL_ELEV, ...onWall(p.w, p.from + (x + m / 2) / 1000, WALL_D, {}), color, auto: 'kitchen' }); x += m; }
      }
      const hob = row.find((r) => r[2] === 'khob');
      if (hob) items.push({ type: 'chimney', w: 900, d: 500, h: 450, elev: 1550, ...onWall(p.w, p.from + (hob[0] + hob[1] / 2) / 1000, 500, {}), color: 'Grey', auto: 'kitchen' });
    }
  }
  if (!sinkDone) notes.push('No run was long enough for a 900 mm sink cabinet.');
  if (!hobDone) notes.push('No place for the hob 600 mm away from the sink: put it in by hand.');
  if (fridge && !fridgeDone) notes.push('No room left for the fridge on these walls: place it by hand.');
  const counter = plans.reduce((a, p) => a + (p.to - p.from), 0);
  notes.unshift(`Counter: ${counter.toFixed(2)} m along ${plans.length} run${plans.length > 1 ? 's' : ''}.`);
  return { items, notes, counterLength: counter };
}
