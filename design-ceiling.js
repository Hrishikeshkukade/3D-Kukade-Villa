// Design mode, step 5: beams, false ceilings and lights. Data and pure checks (no Three.js).
//
// Beams: read from the structural framing plan for the second slab (second slab sheet).
// Most beams are 230 × 600 mm and sit on top of walls, where they
// cannot be seen. Listed here are only the stretches that cross an open span (no wall under
// them), where the beam shows below the ceiling. The bottom of a beam is 600 mm below the top of
// the slab above: 3.30 − 0.60 = 2.70 m above the floor. The other floors are assumed to have
// the same beams (typical floors). Positions are ±50 mm: check on site before fixing a false
// ceiling.

export const BEAM_BOTTOM = 2.70;
export const BEAM_SOURCE = 'Structural drawing "Second slab and beams" (beams 230 × 600 mm). Assumed the same on the 2nd and 3rd floors. Check on site (±50 mm).';
export const BEAMS = [
  { id: 'B37', r: [7.81, 8.04, 3.70, 5.95], where: 'between the living room and the kitchen / entrance lobby' },
  { id: 'B13', r: [8.00, 9.20, 4.55, 4.78], where: 'between the kitchen and the entrance lobby' },
  { id: 'B19', r: [0.90, 3.10, 1.71, 1.94], where: 'across the opening of the devghar' },
  { id: 'B35', r: [6.46, 6.69, 9.25, 10.45], where: 'across the passage outside bedroom 3' },
  { id: 'B32', r: [4.66, 4.89, 10.60, 12.40], where: 'between bedroom 3 and its walk-in wardrobe' },
];

// Beams touching a room (within 5 cm of its rectangle).
export function beamsIn(room) {
  return BEAMS.filter((b) => b.r[1] > room.x[0] - 0.05 && b.r[0] < room.x[1] + 0.05 && b.r[3] > room.z[0] - 0.05 && b.r[2] < room.z[1] + 0.05);
}

export const CEILING_TYPES = {
  none: { name: 'No false ceiling (plastered slab)', note: 'Full 3.15 m height. Lights are surface or pendant fittings; wiring runs in the slab conduits.' },
  flat: { name: 'Flat false ceiling (gypsum)', note: 'Hides the beams and wiring; allows recessed downlights. Usually 100–450 mm below the slab.' },
  border: { name: 'Peripheral band', note: 'A gypsum band round the edges with the slab height in the middle. Hides wiring along the walls.' },
  cove: { name: 'Peripheral band with cove light', note: 'As the band, with a hidden LED strip lighting the ceiling: soft, indirect light.' },
};

// Light fittings. lm = lumens of one fitting (typical LED). w = watts.
export const FITTINGS = {
  down: { name: 'Downlight (recessed, 12 W)', w: 12, lm: 1100, needsFalse: true },
  surface: { name: 'Surface panel (15 W)', w: 15, lm: 1400 },
  batten: { name: 'LED batten / tube light (20 W)', w: 20, lm: 2000 },
  cove: { name: 'Cove LED strip (per metre, 10 W/m)', w: 10, lm: 800, perMetre: true, needsFalse: true, indirect: true },
  pendant: { name: 'Pendant light (over dining or bed)', w: 15, lm: 1200 },
  wall: { name: 'Wall light', w: 7, lm: 550 },
  fan: { name: 'Ceiling fan, 1200 mm sweep', w: 50, lm: 0, fan: true },
};
export const CCT = { warm: { name: 'Warm white 3000 K', color: '#ffd29a' }, neutral: { name: 'Neutral white 4000 K', color: '#fff0dc' }, cool: { name: 'Cool white 6500 K', color: '#e8f0ff' } };

// Typical average light levels (lux) aimed for in homes. A guide, not a rule: dimmers and lamps change it.
const TARGET = { living: [150, 300], devghar: [150, 300], balcony: [50, 100], kitchen: [200, 300], store: [100, 150], utility: [150, 200], passage: [100, 150], passage2: [100, 150], entry: [100, 150], bed1: [100, 200], bed2: [100, 200], bed3: [100, 200], bal2: [50, 100], walk1: [200, 300], walk3: [200, 300], toil1: [200, 300], toil2: [200, 300], toil3: [200, 300], powder: [150, 250] };
export const targetLux = (roomId) => TARGET[roomId] || [100, 200];

// Average lux from the fittings in a room: lumens × utilisation × maintenance 0.8 ÷ floor area.
// Utilisation is 0.5 for direct light and 0.25 for a cove strip, whose light reaches the room
// only after bouncing off the ceiling.
export function luxOf(room, lights) {
  let lm = 0;
  for (const l of lights) { const f = FITTINGS[l.kind]; if (!f) continue; lm += (f.perMetre ? f.lm * (l.metres || perimeter(room)) : f.lm * (l.count || 1)) * (f.indirect ? 0.5 : 1); }
  return Math.round((lm * 0.5 * 0.8) / ((room.x[1] - room.x[0]) * (room.z[1] - room.z[0])));
}
export const perimeter = (room) => 2 * (room.x[1] - room.x[0] + room.z[1] - room.z[0]);
export const watts = (room, lights) => lights.reduce((a, l) => { const f = FITTINGS[l.kind]; return a + (f ? f.w * (f.perMetre ? l.metres || perimeter(room) : l.count || 1) : 0); }, 0);

// Downlights on a grid about 1.2–1.5 m apart, at least 0.4 m from the walls.
export function downlightGrid(room, count) {
  const W = room.x[1] - room.x[0], D = room.z[1] - room.z[0];
  let nx = Math.max(1, Math.round(W / 1.4)), nz = Math.max(1, Math.round(D / 1.4));
  if (count) { while (nx * nz < count) { if (W / nx > D / nz) nx++; else nz++; } while (nx * nz > count && (nx > 1 || nz > 1)) { if (nx * nz - nz >= count && nx > 1 && W / nx < D / nz) nx--; else if (nz > 1 && nx * nz - nx >= count) nz--; else break; } }
  const pts = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) pts.push([room.x[0] + (W / nx) * (i + 0.5), room.z[0] + (D / nz) * (k + 0.5)]);
  return pts.slice(0, count || pts.length);
}

// A sensible starting plan for a room: enough fittings to reach the middle of the target.
// Kitchens also want light under the wall cabinets for the counter (noted in the panel).
export function suggestLights(room, ceilingType) {
  const [lo, hi] = targetLux(room.id); const want = (lo + hi) / 2;
  const lights = [];
  if (ceilingType === 'cove') lights.push({ kind: 'cove', metres: +perimeter(room).toFixed(2) });
  const have = luxOf(room, lights);
  const kind = ceilingType === 'none' || !ceilingType ? 'batten' : 'down';
  const per = luxOf(room, [{ kind, count: 1 }]);
  let n = have >= lo ? 0 : Math.max(1, Math.round((want - have) / per));
  while (have + n * per < lo) n++;
  if (n) lights.push({ kind, count: n });
  if (!/toil|powder|store|passage|entry|walk|bal|utility/.test(room.id)) lights.push({ kind: 'fan', count: 1 });
  return lights;
}

// Problems with a room's ceiling and lights.
export function ceilingProblems(room, c, lights) {
  const out = []; const beams = beamsIn(room);
  const h = (c?.h ?? 2850) / 1000;
  if (c && c.type !== 'none') {
    if (beams.length && h > BEAM_BOTTOM - 0.05) out.push({ level: 'warn', text: `Beam ${beams.map((b) => b.id).join(', ')} (${beams[0].where}) has its bottom at ${BEAM_BOTTOM.toFixed(2)} m. A false ceiling at ${h.toFixed(2)} m leaves it showing: lower the ceiling to ${(BEAM_BOTTOM - 0.05).toFixed(2)} m or box the beam in.` });
    if (h < 2.55) out.push({ level: 'warn', text: `${h.toFixed(2)} m is low for a room: most false ceilings are 2.6–2.9 m.` });
    if (h > 3.05) out.push({ level: 'error', text: 'A false ceiling needs at least 100 mm below the slab (3.15 m).' });
  }
  for (const l of lights) {
    const f = FITTINGS[l.kind];
    if (f?.needsFalse && (!c || c.type === 'none')) out.push({ level: 'error', text: `${f.name} needs a false ceiling to be recessed into.` });
    if (f?.fan) {
      const top = c && c.type === 'flat' ? h : 3.15;
      if (top - 0.45 < 2.4) out.push({ level: 'warn', text: `Fan blades would be ${(top - 0.45).toFixed(2)} m above the floor. Keep them at least 2.4 m up: use a shorter downrod or a flush-mount fan.` });
      if (beams.length) out.push({ level: 'info', text: 'Check the fan hook is not under a beam.' });
    }
  }
  if (room.id === 'kitchen' && lights.length) out.push({ level: 'info', text: 'Plan LED strips under the wall cabinets too: the counter needs 300–500 lux where you cut and cook.' });
  const lux = luxOf(room, lights), [lo, hi] = targetLux(room.id);
  if (lights.some((l) => !FITTINGS[l.kind]?.fan)) {
    if (lux < lo) out.push({ level: 'warn', text: `About ${lux} lux: dim for this room (aim for ${lo}–${hi}). Add fittings.` });
    else if (lux > hi * 1.5) out.push({ level: 'info', text: `About ${lux} lux: brighter than needed (${lo}–${hi}). Fine with a dimmer.` });
  }
  return out;
}
