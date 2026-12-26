// Design mode, step 3: the furniture catalogue. Data and pure geometry checks (no Three.js, no DOM).
//
// Sizes are typical sizes sold in India (millimetres, width × depth × height). Every piece can be
// resized in the app to the exact product you choose, within the range given. "front" is the free
// space the piece needs in front of it to be used (doors and drawers opening, legs, pulling a
// chair out); the app warns when that space is blocked.

const I = (id, cat, name, w, d, h, extra = {}) => ({ id, cat, name, w, d, h, front: 0, wall: false, ...extra });

export const CATEGORIES = [
  ['living', 'Living'], ['dining', 'Dining'], ['bedroom', 'Bedroom'], ['storage', 'Storage'], ['study', 'Study'],
  ['kitchen', 'Kitchen'], ['bath', 'Bathroom'], ['puja', 'Puja'], ['decor', 'Decor'], ['acc', 'Accessories'],
];

export const ITEMS = [
  // living
  I('sofa3', 'living', 'Sofa, 3 seater', 2100, 900, 850, { range: { w: [1800, 2400], d: [800, 1000] }, front: 450, wall: true, shape: 'sofa' }),
  I('sofa2', 'living', 'Sofa, 2 seater', 1500, 900, 850, { range: { w: [1300, 1800], d: [800, 1000] }, front: 450, wall: true, shape: 'sofa' }),
  I('sofaL', 'living', 'L-shaped sofa', 2700, 1700, 850, { range: { w: [2200, 3200], d: [1500, 2200] }, front: 450, wall: true, shape: 'sofaL' }),
  I('armchair', 'living', 'Armchair', 800, 800, 850, { range: { w: [650, 950], d: [700, 950] }, front: 400, shape: 'armchair' }),
  I('diwan', 'living', 'Diwan / settee', 1900, 800, 450, { range: { w: [1500, 2100], d: [700, 950] }, front: 450, wall: true, shape: 'diwan' }),
  I('coffee', 'living', 'Coffee table', 1200, 600, 420, { range: { w: [800, 1400], d: [450, 800], h: [350, 480] }, shape: 'table' }),
  I('sidetable', 'living', 'Side table', 450, 450, 550, { range: { w: [350, 600], d: [350, 600] }, shape: 'table' }),
  I('tvunit', 'living', 'TV unit (floor)', 1800, 400, 450, { range: { w: [1200, 2400], d: [350, 500], h: [350, 600] }, front: 500, wall: true, shape: 'cabinet' }),
  I('tv55', 'living', 'TV 55 inch (on wall)', 1230, 60, 710, { range: { w: [970, 1660] }, wall: true, elev: 750, shape: 'tv', fixedH: true, note: '43″ ≈ 970 mm, 55″ ≈ 1230 mm, 65″ ≈ 1450 mm, 75″ ≈ 1660 mm wide. Screen centre at about eye level when seated (1.0–1.1 m).' }),
  I('rug', 'living', 'Rug', 2000, 1400, 10, { range: { w: [900, 3000], d: [600, 2500] }, shape: 'rug', floor: true }),
  I('shoerack', 'living', 'Shoe rack', 900, 350, 1000, { range: { w: [600, 1500], d: [300, 400], h: [800, 1200] }, front: 500, wall: true, shape: 'cabinet' }),
  // dining
  I('dining4', 'dining', 'Dining table, 4 seater', 1200, 800, 750, { range: { w: [900, 1400], d: [750, 900] }, front: 0, shape: 'dining', seats: 4, aroundClear: 750 }),
  I('dining6', 'dining', 'Dining table, 6 seater', 1800, 900, 750, { range: { w: [1500, 2100], d: [850, 1050] }, shape: 'dining', seats: 6, aroundClear: 750 }),
  I('crockery', 'dining', 'Crockery unit', 1200, 450, 1800, { range: { w: [900, 1800], d: [400, 500], h: [900, 2100] }, front: 600, wall: true, shape: 'cabinet', glass: true }),
  // bedroom
  I('bedking', 'bedroom', 'King bed (mattress 1800 × 2000)', 1950, 2150, 1000, { range: { w: [1900, 2100], d: [2100, 2300], h: [900, 1300] }, front: 600, wall: true, shape: 'bed' }),
  I('bedqueen', 'bedroom', 'Queen bed (mattress 1500 × 2000)', 1650, 2150, 1000, { range: { w: [1600, 1800], d: [2100, 2300], h: [900, 1300] }, front: 600, wall: true, shape: 'bed' }),
  I('bedsingle', 'bedroom', 'Single bed (mattress 900 × 1950)', 1000, 2050, 900, { range: { w: [950, 1200], d: [2000, 2200] }, front: 500, wall: true, shape: 'bed' }),
  I('bedside', 'bedroom', 'Bedside table', 450, 400, 550, { range: { w: [350, 600], d: [350, 500], h: [450, 650] }, front: 400, wall: true, shape: 'cabinet' }),
  I('dresser', 'bedroom', 'Dresser with mirror', 900, 450, 1600, { range: { w: [600, 1200], d: [350, 500] }, front: 750, wall: true, shape: 'dresser' }),
  // storage
  I('wardrobe2', 'storage', 'Wardrobe, 2 door hinged', 1000, 600, 2100, { range: { w: [800, 1200], d: [550, 650], h: [1800, 2700] }, front: 600, wall: true, shape: 'wardrobe', doors: 2 }),
  I('wardrobe3', 'storage', 'Wardrobe, 3 door hinged', 1500, 600, 2100, { range: { w: [1200, 1800], d: [550, 650], h: [1800, 2700] }, front: 600, wall: true, shape: 'wardrobe', doors: 3 }),
  I('wardrobeS', 'storage', 'Wardrobe, sliding', 2100, 650, 2100, { range: { w: [1500, 3000], d: [600, 700], h: [1800, 2700] }, front: 300, wall: true, shape: 'wardrobe', doors: 2, sliding: true }),
  I('loft', 'storage', 'Loft above wardrobe', 1500, 600, 600, { range: { w: [600, 3000], d: [450, 650], h: [300, 900] }, wall: true, elev: 2100, shape: 'cabinet', note: 'Starts on top of the wardrobe. Under a 600 mm beam there is only about 2.65 m of height.' }),
  I('bookshelf', 'storage', 'Bookshelf', 900, 350, 1800, { range: { w: [600, 1500], d: [250, 400], h: [900, 2400] }, front: 450, wall: true, shape: 'shelf' }),
  // study
  I('desk', 'study', 'Study table', 1200, 600, 750, { range: { w: [900, 1600], d: [500, 750] }, front: 750, wall: true, shape: 'desk' }),
  I('chair', 'study', 'Study / dining chair', 450, 500, 900, { range: { w: [400, 600], d: [450, 600] }, shape: 'chair' }),
  // kitchen (modular)
  I('kbase', 'kitchen', 'Base cabinet (with counter)', 600, 600, 900, { range: { w: [300, 1200], d: [580, 650], h: [850, 950] }, front: 900, wall: true, shape: 'kbase', note: 'Counter top at 850–900 mm. 600 mm deep including the stone.' }),
  I('ksink', 'kitchen', 'Sink cabinet (with counter and sink)', 900, 600, 900, { range: { w: [800, 1200], d: [580, 650], h: [850, 950] }, front: 900, wall: true, shape: 'ksink' }),
  I('khob', 'kitchen', 'Hob cabinet (with counter and hob)', 900, 600, 900, { range: { w: [750, 1200], d: [580, 650], h: [850, 950] }, front: 900, wall: true, shape: 'khob' }),
  I('kwall', 'kitchen', 'Wall cabinet', 600, 350, 700, { range: { w: [300, 1200], d: [300, 400], h: [500, 900] }, wall: true, elev: 1450, shape: 'kwall', note: 'Bottom at about 1450 mm: 550–600 mm above the counter.' }),
  I('chimney', 'kitchen', 'Chimney hood', 900, 500, 450, { range: { w: [600, 1200] }, wall: true, elev: 1550, shape: 'chimney', note: '650–750 mm above the hob.' }),
  I('ktall', 'kitchen', 'Tall unit (pantry / oven)', 600, 600, 2100, { range: { w: [450, 900], d: [560, 650], h: [1800, 2400] }, front: 900, wall: true, shape: 'wardrobe', doors: 1 }),
  I('fridge', 'kitchen', 'Fridge, double door', 700, 700, 1700, { range: { w: [550, 920], d: [600, 760], h: [1450, 1850] }, front: 900, wall: true, shape: 'fridge', note: 'Leave 50 mm at the back and sides for air.' }),
  I('washer', 'kitchen', 'Washing machine, front load', 600, 600, 850, { range: { w: [595, 640], d: [450, 680] }, front: 700, wall: true, shape: 'washer' }),
  // bathroom
  I('wc', 'bath', 'WC, wall hung', 380, 550, 400, { range: { w: [350, 400], d: [480, 600] }, front: 600, wall: true, shape: 'wc', note: 'Needs 600 mm free in front and 380 mm from its centre to a side wall or 200 mm past the edge.' }),
  I('vanity', 'bath', 'Wash basin with vanity', 600, 450, 850, { range: { w: [450, 1200], d: [350, 550] }, front: 600, wall: true, shape: 'vanity' }),
  I('shower', 'bath', 'Shower area with glass', 900, 900, 2000, { range: { w: [800, 1500], d: [800, 1200] }, wall: true, shape: 'shower', walk: true }),
  I('geyser', 'bath', 'Geyser (water heater)', 350, 350, 500, { range: { w: [300, 500] }, wall: true, elev: 1800, shape: 'geyser' }),
  I('mirror', 'bath', 'Mirror', 600, 30, 800, { range: { w: [400, 1500], h: [500, 1200] }, wall: true, elev: 1100, shape: 'mirror' }),
  // puja
  I('mandir', 'puja', 'Mandir unit', 900, 450, 1500, { range: { w: [600, 1500], d: [300, 600], h: [900, 2100] }, front: 900, wall: true, shape: 'mandir' }),
  // decor
  I('plant', 'decor', 'Plant in pot', 450, 450, 1200, { range: { w: [250, 700], h: [400, 1800] }, shape: 'plant', round: true }),
  I('floorlamp', 'decor', 'Floor lamp', 400, 400, 1600, { range: { h: [1200, 1900] }, shape: 'lamp', round: true }),
  I('curtain', 'decor', 'Curtains (pair)', 2400, 150, 2700, { range: { w: [900, 4000], h: [2100, 3100] }, wall: true, shape: 'curtain' }),
  // accessories: small things you drag onto a table, shelf, bed or the floor ("perch"), or onto a wall ("hang")
  I('tlamp', 'acc', 'Table lamp', 300, 300, 550, { range: { w: [200, 500], h: [300, 800] }, perch: true, round: true, shape: 'tlamp' }),
  I('vase', 'acc', 'Vase with flowers', 180, 180, 450, { range: { w: [100, 350], h: [200, 700] }, perch: true, round: true, shape: 'vase' }),
  I('fvase', 'acc', 'Floor vase', 350, 350, 900, { range: { w: [250, 500], h: [600, 1300] }, perch: true, round: true, shape: 'fvase' }),
  I('frame', 'acc', 'Photo frame (standing)', 250, 60, 200, { range: { w: [100, 450], h: [100, 400] }, perch: true, shape: 'frame' }),
  I('books', 'acc', 'Stack of books', 250, 180, 150, { range: { w: [150, 350], h: [50, 400] }, perch: true, shape: 'books' }),
  I('bowl', 'acc', 'Urli / decorative bowl', 400, 400, 120, { range: { w: [200, 800], h: [60, 250] }, perch: true, round: true, shape: 'bowl' }),
  I('candles', 'acc', 'Diyas / candles on a tray', 300, 120, 120, { range: { w: [150, 600], h: [60, 250] }, perch: true, shape: 'candles' }),
  I('idol', 'acc', 'Idol / sculpture', 200, 150, 350, { range: { w: [100, 500], h: [150, 900] }, perch: true, shape: 'idol' }),
  I('tplant', 'acc', 'Small plant (table)', 200, 200, 350, { range: { w: [120, 350], h: [200, 600] }, perch: true, round: true, shape: 'plant' }),
  I('cushion', 'acc', 'Cushion', 450, 150, 450, { range: { w: [300, 650], h: [300, 650] }, perch: true, shape: 'cushion' }),
  I('basket', 'acc', 'Storage basket', 400, 300, 300, { range: { w: [250, 600], d: [200, 450], h: [150, 500] }, perch: true, shape: 'basket' }),
  I('art', 'acc', 'Wall painting', 900, 30, 600, { range: { w: [300, 2000], h: [300, 1500] }, wall: true, hang: true, elev: 1300, shape: 'art' }),
  I('clock', 'acc', 'Wall clock', 350, 40, 350, { range: { w: [200, 700] }, wall: true, hang: true, elev: 1900, shape: 'clock', square: true }),
  I('rmirror', 'acc', 'Round mirror', 600, 30, 600, { range: { w: [400, 1000] }, wall: true, hang: true, elev: 1200, shape: 'rmirror', square: true }),
  I('wshelf', 'acc', 'Floating wall shelf', 900, 220, 40, { range: { w: [400, 1800], d: [150, 300], h: [25, 60] }, wall: true, hang: true, elev: 1400, shape: 'wshelf' }),
  I('toran', 'acc', 'Toran (door hanging)', 900, 20, 200, { range: { w: [600, 1500], h: [100, 400] }, wall: true, hang: true, elev: 2000, shape: 'toran', note: 'Usually just above the main door frame.' }),
  // your own accessory: name, shape and size come from the piece itself (p.label, p.form)
  I('myacc', 'acc', 'My accessory', 300, 300, 300, { shape: 'myacc', perch: true, hidden: true }),
];
export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export const COLORS = {
  'Walnut': '#6e4b33', 'Teak': '#9a6b3f', 'Light oak': '#c8a77c', 'White': '#f1efea', 'Off-white': '#e8e2d6', 'Grey': '#8e8d8a', 'Charcoal': '#3b3b3b',
  'Beige fabric': '#cfc3ae', 'Grey fabric': '#9c9a96', 'Navy fabric': '#2f3c57', 'Green velvet': '#3f5f4a', 'Mustard': '#c69a3a', 'Terracotta': '#b8602f', 'Black': '#1d1d1d',
  'Brass': '#b08d3c', 'Teal': '#2f7f7f', 'Blush pink': '#d9a3a0',
};
export const DEFAULT_COLOR = { sofa: 'Beige fabric', sofaL: 'Grey fabric', armchair: 'Mustard', diwan: 'Teak', bed: 'Walnut', wardrobe: 'Off-white', kbase: 'White', ksink: 'White', khob: 'White', kwall: 'White', rug: 'Beige fabric', curtain: 'Beige fabric', plant: 'Terracotta', tv: 'Black', mirror: 'Grey', wc: 'White', vanity: 'Walnut', shower: 'Grey', geyser: 'White', fridge: 'Grey', washer: 'White', chimney: 'Grey', lamp: 'Charcoal',
  tlamp: 'Brass', vase: 'Teal', fvase: 'Terracotta', frame: 'Walnut', books: 'Navy fabric', bowl: 'Brass', candles: 'Brass', idol: 'Brass', cushion: 'Mustard', basket: 'Light oak', art: 'Walnut', clock: 'Charcoal', rmirror: 'Brass', wshelf: 'Walnut', toran: 'Mustard', myacc: 'Teal' };

// The name to show for a placed piece (your own accessories carry their own name).
export const nameOf = (p, defs = ITEM_BY_ID) => (p.label ? String(p.label) : defs.get(p.type)?.name || p.type);
// Hangs on a wall (painting, clock, your own flat accessory) rather than standing on something.
export const hangs = (p, def = ITEM_BY_ID.get(p.type)) => !!(def?.hang || (def?.id === 'myacc' && p.form === 'wall'));

// ---------- geometry (flat-local metres; rot in quarter turns 0..3, 0 = front faces +z) ----------
export function footprint(p) {
  const w = p.w / 1000, d = p.d / 1000, q = ((p.rot % 4) + 4) % 4;
  const [hw, hd] = q % 2 ? [d / 2, w / 2] : [w / 2, d / 2];
  return { x0: p.x - hw, x1: p.x + hw, z0: p.z - hd, z1: p.z + hd };
}
// The free space in front of a piece, as a rectangle.
export function frontZone(p, def) {
  const f = (p.front ?? def?.front ?? 0) / 1000; if (!f) return null;
  const r = footprint(p), q = ((p.rot % 4) + 4) % 4;
  if (q === 0) return { x0: r.x0, x1: r.x1, z0: r.z1, z1: r.z1 + f };
  if (q === 2) return { x0: r.x0, x1: r.x1, z0: r.z0 - f, z1: r.z0 };
  if (q === 1) return { x0: r.x1, x1: r.x1 + f, z0: r.z0, z1: r.z1 }; // rot 1 faces +x
  return { x0: r.x0 - f, x1: r.x0, z0: r.z0, z1: r.z1 };
}
export const overlapArea = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));
const inset = (r, e) => ({ x0: r.x0 + e, x1: r.x1 - e, z0: r.z0 + e, z1: r.z1 - e });

// Door leaf swing as a square of the leaf width on the swing side (a slight over-estimate of the arc).
export function doorSwings(openings) {
  const out = [];
  for (const o of openings) {
    if (!['door', 'double'].includes(o.t) || !o.swing) continue;
    const [x0, x1, z0, z1] = o.r; const thinX = x1 - x0 < z1 - z0;
    const leaf = o.t === 'double' ? (thinX ? z1 - z0 : x1 - x0) / 2 : thinX ? z1 - z0 : x1 - x0;
    const span = thinX ? [z0, z1] : [x0, x1];
    let r;
    if (o.swing === '+x') r = { x0: x1, x1: x1 + leaf, z0: span[0], z1: span[1] };
    else if (o.swing === '-x') r = { x0: x0 - leaf, x1: x0, z0: span[0], z1: span[1] };
    else if (o.swing === '+z') r = { x0: span[0], x1: span[1], z0: z1, z1: z1 + leaf };
    else r = { x0: span[0], x1: span[1], z0: z0 - leaf, z1: z0 };
    out.push({ ...r, name: `${o.t === 'double' ? 'Double door' : 'Door'} ${o.tag}` });
  }
  return out;
}

// All problems with one piece. walls: [[x0,x1,z0,z1],...]; others: other placed pieces.
export function problems(p, { walls, others = [], swings = [], windows = [], ceiling = 3.15, defs = ITEM_BY_ID }) {
  const def = defs.get(p.type) || {}; const out = [];
  const fp = footprint(p), core = inset(fp, 0.01);
  const elev = (p.elev ?? def.elev ?? 0) / 1000, top = elev + p.h / 1000;
  const onFloor = elev < 0.05;
  if (walls.some((w) => overlapArea(core, { x0: w[0], x1: w[1], z0: w[2], z1: w[3] }) > 1e-5)) out.push({ level: 'error', text: 'Goes into a wall.' });
  if (top > ceiling + 1e-3) out.push({ level: 'error', text: `Too tall: top at ${top.toFixed(2)} m, ceiling at ${ceiling.toFixed(2)} m.` });
  else if (top > 2.6 && def.cat !== 'decor' && def.cat !== 'acc') out.push({ level: 'warn', text: `Top at ${top.toFixed(2)} m: under a 600 mm beam the height is only about 2.65 m. Check the beam positions.` });
  if (!def.floor) for (const o of others) {
    const od = defs.get(o.type) || {}; if (od.floor) continue;
    if ((p.on && p.on === o.uid) || (o.on && o.on === p.uid)) continue; // an accessory standing on this piece
    const oe = (o.elev ?? od.elev ?? 0) / 1000, ot = oe + o.h / 1000;
    if (ot <= elev + 0.01 || oe >= top - 0.01) continue; // one above the other (loft on wardrobe, TV above unit)
    if (overlapArea(core, inset(footprint(o), 0.01)) > 1e-5) out.push({ level: 'error', text: `Overlaps the ${nameOf(o, defs)}.` });
  }
  if (onFloor && !def.floor) for (const s of swings) if (overlapArea(core, s) > 0.01) out.push({ level: 'error', text: `Blocks the ${s.name} from opening.` });
  const fz = frontZone(p, def);
  if (fz) {
    const need = `${p.front ?? def.front} mm`;
    if (walls.some((w) => overlapArea(inset(fz, 0.02), { x0: w[0], x1: w[1], z0: w[2], z1: w[3] }) > 1e-4)) out.push({ level: 'warn', text: `Needs ${need} free in front, but a wall is in the way.` });
    for (const o of others) { const od = defs.get(o.type) || {}; if (od.floor || od.walk) continue;
      if (def.cat === 'kitchen' && od.cat === 'kitchen' && /^k(base|sink|hob)$/.test(def.shape) && /^k(base|sink|hob)$/.test(od.shape)) continue; // corner of a counter run
      const oe = (o.elev ?? od.elev ?? 0) / 1000; if (oe > 1.2 && onFloor) continue; if (overlapArea(inset(fz, 0.02), footprint(o)) > 1e-3) { out.push({ level: 'warn', text: `Needs ${need} free in front, but the ${nameOf(o, defs)} is in the way.` }); break; } }
  }
  if (def.perch && !hangs(p, def) && elev > 0.05 && !supportUnder(p, others, defs)) out.push({ level: 'warn', text: `Nothing under it at ${elev.toFixed(2)} m: drop it on a table, shelf or bed, or set its height above the floor to 0.` });
  for (const w of windows) if (overlapArea(core, w) > 1e-4 && top > w.sill + 0.05 && elev < w.head) { out.push({ level: 'warn', text: `Stands in front of the ${w.name} (sill at ${w.sill.toFixed(2)} m).` }); break; }
  return out;
}

// Distances from a piece to the nearest wall on each side, in metres (for "45 cm from the north wall").
export function wallGaps(p, walls, room) {
  const fp = footprint(p); const g = { '-x': Infinity, '+x': Infinity, '-z': Infinity, '+z': Infinity };
  const overlaps = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.01;
  for (const [x0, x1, z0, z1] of walls) {
    if (overlaps(fp.z0, fp.z1, z0, z1)) { if (x1 <= fp.x0 + 1e-6) g['-x'] = Math.min(g['-x'], fp.x0 - x1); if (x0 >= fp.x1 - 1e-6) g['+x'] = Math.min(g['+x'], x0 - fp.x1); }
    if (overlaps(fp.x0, fp.x1, x0, x1)) { if (z1 <= fp.z0 + 1e-6) g['-z'] = Math.min(g['-z'], fp.z0 - z1); if (z0 >= fp.z1 - 1e-6) g['+z'] = Math.min(g['+z'], z0 - fp.z1); }
  }
  if (room) { // open sides: measure to the room edge
    if (!isFinite(g['-x'])) g['-x'] = fp.x0 - room.x[0]; if (!isFinite(g['+x'])) g['+x'] = room.x[1] - fp.x1;
    if (!isFinite(g['-z'])) g['-z'] = fp.z0 - room.z[0]; if (!isFinite(g['+z'])) g['+z'] = room.z[1] - fp.z1;
  }
  return g;
}

// Snap: if a side is within `snap` metres of a wall, move it flat against the wall.
export function snapToWalls(p, walls, snap = 0.08) {
  const g = wallGaps(p, walls); const n = { ...p };
  if (g['-x'] < snap && g['-x'] < g['+x']) n.x -= g['-x']; else if (g['+x'] < snap) n.x += g['+x'];
  if (g['-z'] < snap && g['-z'] < g['+z']) n.z -= g['-z']; else if (g['+z'] < snap) n.z += g['+z'];
  return n;
}

// Turn a piece so its back is against the nearest wall (rot: 0 faces +z, 1 +x, 2 −z, 3 −x).
export function faceAwayFromNearestWall(p, walls) {
  const g = wallGaps({ ...p, rot: 0, w: Math.max(p.w, p.d), d: Math.max(p.w, p.d) }, walls);
  const best = Object.entries(g).sort((a, b) => a[1] - b[1])[0][0];
  return { '-z': 0, '-x': 1, '+z': 2, '+x': 3 }[best];
}

// The piece an accessory stands on: its centre is over that piece and its bottom is between that
// piece's bottom and top.
export function supportUnder(p, others, defs = ITEM_BY_ID) {
  const elev = (p.elev ?? defs.get(p.type)?.elev ?? 0) / 1000;
  return others.find((o) => {
    if (o.uid === p.uid) return false;
    const od = defs.get(o.type) || {}; const oe = (o.elev ?? od.elev ?? 0) / 1000, f = footprint(o);
    return p.x >= f.x0 - 1e-3 && p.x <= f.x1 + 1e-3 && p.z >= f.z0 - 1e-3 && p.z <= f.z1 + 1e-3 && elev >= oe - 0.01 && elev <= oe + o.h / 1000 + 0.02;
  }) || null;
}

// Hang a piece on the wall nearest to (x, z), back flat against it: returns { x, z, rot } or null
// when no wall is within `reach` metres. side ('-x', '+x', '-z', '+z') picks the wall when known.
export function hangOnWall(p, x, z, walls, { side = null, reach = 1.5 } = {}) {
  // a probe 40 mm along each wall and 2 mm across it, so a point on a wall face still measures that wall
  const gz = wallGaps({ x, z, w: 40, d: 2, rot: 0 }, walls), gx = wallGaps({ x, z, w: 2, d: 40, rot: 0 }, walls);
  const g = { '-x': gx['-x'], '+x': gx['+x'], '-z': gz['-z'], '+z': gz['+z'] };
  let best = side && isFinite(g[side]) && g[side] < reach ? side : null;
  if (!best) for (const k of Object.keys(g)) if (g[k] < reach && (!best || g[k] < g[best])) best = k;
  if (!best) return null;
  const rot = { '-z': 0, '-x': 1, '+z': 2, '+x': 3 }[best], half = p.d / 2000, gap = g[best];
  if (best === '-z') return { x, z: z - 0.001 - gap + half, rot };
  if (best === '+z') return { x, z: z + 0.001 + gap - half, rot };
  if (best === '-x') return { x: x - 0.001 - gap + half, z, rot };
  return { x: x + 0.001 + gap - half, z, rot };
}
