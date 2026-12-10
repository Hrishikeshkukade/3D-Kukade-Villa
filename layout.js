// Kukade Residency — single source of truth, extracted from the FINAL working-drawing set
// (KUKADE WD SET.pdf: plans, elevations, sections AA/BB, stair & bay details). See DRAWINGS_SPEC.md.
// Frame: x = plan X (north edge at 0 → south), z = plan Y (east/front at 0 → west/rear), metres. Front road = EAST = −z.

export const LEVELS = {
  road: 0, frontRoad: -0.3, parking: 0.45, plinth: 0.75,
  flats: [4.05, 7.35, 10.65], terrace: 13.95, parapetTop: 15.15, headroomTop: 17.25,
  floorToFloor: 3.3, slab: 0.15, flatFloors: [1, 2, 3],
  riser: 0.157, risers: 21, tread: 0.3,
};
// n = 0 GF lobby/shops (+0.75), 1..3 flats, 4 terrace
export const levelY = (n) => (n <= 0 ? 0.75 : 4.05 + 3.3 * (n - 1));
export const CEIL = 3.15; // clear height of a flat (slab soffit at F + 3.15)

// ---------- typical flat (1st = 2nd = 3rd) ----------
// walls: [x0, x1, z0, z1, finish]  finish: int | n (north face, grey cladding) | e (east/front, white) | s (south, tan) | w (west, tan)
//        greyFrame | jali | lift
export const FLAT_WALLS = [
  // north wall (between north projection boxes)
  [0.75, 0.90, 0.23, 0.72, 'n'], [0.75, 0.90, 1.32, 2.65, 'n'], [0.75, 0.90, 5.05, 6.10, 'n'],
  [0.75, 0.90, 9.10, 9.55, 'n'], [0.75, 0.90, 10.15, 11.42, 'n'], [0.75, 0.90, 13.83, 15.25, 'n'],
  // devghar block (front-north corner)
  [0.90, 3.10, 0.23, 0.38, 'e'], [3.10, 3.25, 0.11, 1.90, 'int'],
  [0.15, 3.25, 0.00, 0.11, 'greyFrame'], [0.15, 0.75, 0.11, 0.23, 'greyFrame'],
  // living front wall behind the balcony
  [5.65, 6.05, 1.75, 1.90, 'e'], [7.25, 7.85, 1.75, 1.90, 'e'],
  // kitchen block
  [7.85, 8.00, 0.60, 3.70, 'int'], [12.50, 12.65, 0.60, 1.30, 's'],
  [8.00, 8.52, 1.30, 1.45, 'e'], [10.33, 12.65, 1.30, 1.45, 'e'],
  [11.15, 11.30, 1.45, 2.94, 'int'], [11.15, 12.65, 3.70, 3.85, 'int'],
  [11.15, 11.30, 4.59, 5.95, 'int'], [9.20, 11.15, 4.59, 4.74, 'int'],
  [8.00, 12.50, 0.75, 0.90, 'jali'],
  // south wall
  [12.50, 12.65, 1.45, 2.08, 's'], [12.50, 12.65, 2.69, 3.70, 's'], [12.50, 12.65, 5.95, 6.55, 's'],
  [12.50, 12.65, 7.15, 7.67, 's'], [12.50, 12.65, 8.87, 9.40, 's'], [12.50, 12.65, 10.00, 11.67, 's'],
  [12.50, 12.65, 12.27, 15.10, 's'],
  // living / bedrooms band
  [0.90, 6.65, 5.95, 6.10, 'int'], [9.20, 12.50, 5.95, 6.10, 'int'], [7.77, 8.00, 5.95, 6.70, 'int'],
  [6.50, 6.65, 6.10, 8.10, 'int'], [6.50, 6.65, 9.10, 9.25, 'int'],
  [7.85, 8.00, 6.70, 10.60, 'int'], [7.77, 7.85, 9.85, 10.10, 'int'],
  [1.95, 2.10, 6.10, 6.40, 'int'], [1.95, 2.10, 8.80, 9.25, 'int'],
  [0.90, 1.95, 9.10, 9.25, 'int'], [2.85, 6.65, 9.10, 9.25, 'int'],
  [3.30, 3.45, 9.25, 10.45, 'int'], [4.70, 4.85, 9.25, 9.70, 'int'],
  [0.90, 4.85, 10.45, 10.60, 'int'], [5.85, 6.65, 10.45, 10.60, 'int'], [7.65, 12.50, 10.45, 10.60, 'int'],
  [4.70, 4.85, 12.40, 15.10, 'int'], [5.60, 6.50, 12.40, 12.55, 'int'],
  [6.50, 6.65, 10.60, 14.95, 'int'],
  [10.70, 10.85, 10.60, 13.75, 'int'], [10.70, 10.85, 14.65, 14.95, 'int'],
  [11.60, 12.50, 13.00, 13.15, 'int'],
  // west wall
  [1.50, 4.10, 14.95, 15.10, 'w'], [4.70, 5.37, 14.95, 15.10, 'w'], [5.97, 7.48, 14.95, 15.10, 'w'],
  [9.87, 12.65, 14.95, 15.10, 'w'],
  [1.50, 1.65, 15.10, 15.25, 'greyFrame'], [3.95, 4.10, 15.10, 15.25, 'greyFrame'], [4.70, 4.85, 15.10, 15.25, 'greyFrame'],
  // W5 bay (0.6 deep)
  [7.32, 7.48, 15.10, 15.70, 'w'], [9.87, 10.03, 15.10, 15.70, 'w'],
  // lift shaft
  [9.28, 9.43, 7.30, 9.25, 'lift'], [11.08, 11.23, 7.30, 9.25, 'lift'], [9.43, 11.08, 9.10, 9.25, 'lift'],
  [9.43, 9.80, 7.30, 7.45, 'lift'], [10.70, 11.08, 7.30, 7.45, 'lift'],
  // north projection boxes (grey, steep-sloped tops) and the jali duct
  [0.15, 0.75, 1.32, 2.60, 'greyFrame'], [0.15, 0.75, 5.10, 6.10, 'greyFrame'],
  [0.15, 0.75, 9.10, 9.25, 'greyFrame'], [0.15, 0.75, 11.22, 11.42, 'greyFrame'], [0.20, 0.30, 9.25, 11.22, 'jali'],
  [0.15, 0.75, 13.88, 15.26, 'greyFrame'],
];

// Openings = the gaps left between FLAT_WALLS. [x0,x1,z0,z1], type, sill/head above floor, out = outside direction.
// swing: direction (+x/-x/+z/-z) the leaf opens toward; hinge: 'a' (low end of the gap) | 'b' (high end)
export const FLAT_OPENINGS = [
  { r: [0.75, 0.90, 0.72, 1.32], t: 'window', tag: 'W3', sill: 0.6, head: 2.4, out: '-x' },
  { r: [0.75, 0.90, 2.65, 5.05], t: 'box', tag: 'W4', sill: 0.3, head: 2.7, out: '-x', fins: [2.60, 5.10] },
  { r: [0.75, 0.90, 9.55, 10.15], t: 'vent', tag: 'V', sill: 1.65, head: 2.4, out: '-x' },
  { r: [0.75, 0.90, 11.42, 13.83], t: 'box', tag: 'W4', sill: 0.3, head: 2.7, out: '-x', fins: [11.38, 13.87] },
  { r: [3.25, 5.65, 1.75, 1.90], t: 'slider', tag: 'SD', sill: 0, head: 2.4 },
  { r: [6.05, 7.25, 1.75, 1.90], t: 'window', tag: 'W', sill: 0.6, head: 2.4, out: '-z' },
  { r: [8.52, 10.33, 1.30, 1.45], t: 'window', tag: 'W1', sill: 1.2, head: 2.4, out: '-z' },
  { r: [12.50, 12.65, 2.08, 2.69], t: 'vent', tag: 'V', sill: 1.65, head: 2.4, out: '+x' },
  { r: [11.15, 11.30, 2.94, 3.69], t: 'door', tag: 'D2', head: 2.4, hinge: 'b', swing: '+x' },
  { r: [11.15, 11.30, 3.85, 4.59], t: 'door', tag: 'D2', head: 2.4, hinge: 'a', swing: '+x' },
  { r: [8.00, 9.20, 5.95, 6.10], t: 'double', tag: 'D', head: 2.4, swing: '-z', main: true },
  { r: [6.65, 7.77, 5.95, 6.10], t: 'double', tag: 'D', head: 2.4, swing: '+z' },
  { r: [12.50, 12.65, 6.55, 7.15], t: 'window', tag: 'W3', sill: 0.6, head: 2.4, out: '+x' },
  { r: [12.50, 12.65, 7.67, 8.87], t: 'window', tag: 'SW', sill: 1.2, head: 2.18, out: '+x' },
  { r: [12.50, 12.65, 9.40, 10.00], t: 'window', tag: 'SW1', sill: 1.2, head: 2.18, out: '+x' },
  { r: [12.50, 12.65, 11.67, 12.27], t: 'vent', tag: 'V', sill: 1.65, head: 2.4, out: '+x' },
  { r: [6.50, 6.65, 8.10, 9.10], t: 'door', tag: 'D1', head: 2.4, hinge: 'b', swing: '-x' },
  { r: [1.95, 2.10, 6.40, 8.80], t: 'slider', tag: 'SD', sill: 0, head: 2.4 },
  { r: [2.10, 2.85, 9.10, 9.25], t: 'door', tag: 'D2', head: 2.4, hinge: 'a', swing: '+z' },
  { r: [4.70, 4.85, 9.70, 10.45], t: 'door', tag: 'D2', head: 2.4, hinge: 'b', swing: '-x' },
  { r: [4.85, 5.85, 10.45, 10.60], t: 'door', tag: 'D1', head: 2.4, hinge: 'a', swing: '+z' },
  { r: [6.65, 7.65, 10.45, 10.60], t: 'door', tag: 'D1', head: 2.4, hinge: 'b', swing: '+z' },
  { r: [4.85, 5.60, 12.40, 12.55], t: 'door', tag: 'D2', head: 2.4, hinge: 'a', swing: '+z' },
  { r: [10.70, 10.85, 13.75, 14.65], t: 'door', tag: 'D2', head: 2.4, hinge: 'b', swing: '+x' },
  { r: [10.85, 11.60, 13.00, 13.15], t: 'door', tag: 'D2', head: 2.4, hinge: 'a', swing: '-z' },
  { r: [0.90, 1.50, 14.95, 15.10], t: 'window', tag: 'W3', sill: 0.6, head: 2.4, out: '+z' },
  { r: [4.10, 4.70, 14.95, 15.10], t: 'window', tag: 'W3', sill: 0.6, head: 2.4, out: '+z' },
  { r: [5.37, 5.97, 14.95, 15.10], t: 'vent', tag: 'V', sill: 1.65, head: 2.4, out: '+z' },
  { r: [7.48, 9.87, 14.95, 15.10], t: 'opening', tag: 'bay', head: 2.4 },
  { r: [7.48, 9.87, 15.55, 15.70], t: 'window', tag: 'W5', sill: 0.6, head: 2.4, out: '+z', bay: true },
  { r: [9.80, 10.70, 7.30, 7.45], t: 'lift', tag: 'LIFT', head: 2.1 },
];

// open edges (railings): glass unless noted
export const FLAT_RAILINGS = [
  { axis: 'x', c: 0.27, from: 3.25, to: 7.85 },              // front balcony 4.60 × 1.45
  { axis: 'z', c: 0.82, from: 6.10, to: 9.10 },              // bedroom-2 balcony 1.05 × 3.00 (north)
  { axis: 'z', c: 12.76, from: 3.85, to: 5.95, h: 0.9 }, // utility (open to south): glass 0.9 m (south elevation, section AA)
];

// floor plates of the flat (slab outline pieces)
// (stair well x 8.00–12.50, z 7.45–10.45 left open; lift shaft open)
export const FLAT_SLAB = [
  [0.75, 8.00, 0.23, 15.10], [8.00, 12.65, 0.60, 7.45], [8.00, 12.65, 10.45, 15.10], [12.50, 12.65, 7.45, 10.45], [0.15, 3.25, 0.0, 0.23],
  [12.65, 12.80, 3.70, 6.10], [7.32, 10.03, 15.10, 15.70],
  [0.15, 0.75, 1.32, 2.60], [0.15, 0.75, 5.10, 6.10], [0.15, 0.75, 9.10, 11.42], [0.15, 0.75, 13.88, 15.26],
  [0.15, 0.75, 2.60, 5.10], [0.15, 0.75, 11.38, 13.87],
].filter((r) => r[1] > r[0] && r[3] > r[2]);

export const ROOMS = [
  { id: 'entry',   name: 'Entrance Lobby',     x: [8.00, 11.15], z: [4.74, 5.95], dims: '3.000 × 1.200 m', floor: 'tile',
    features: ['Main door D (1.2 m) from the lift & stair lobby', 'Opens to living / dining and kitchen', 'Utility off the kitchen side'] },
  { id: 'living',  name: 'Living Room + Dining', x: [0.90, 7.85], z: [1.90, 5.95], dims: '6.950 × 4.050 m', floor: 'tile',
    features: ['Combined living and dining, 6.95 × 4.05 m', 'W4 projecting box window (2.4 m, sill 300) to the north', '2.4 m sliding door SD to the front balcony', 'Devghar alcove 2.1 × 1.6 m', 'Open to the kitchen'] },
  { id: 'devghar', name: 'Devghar',            x: [0.90, 3.10], z: [0.38, 1.90], dims: '2.100 × 1.600 m', floor: 'stone',
    features: ['Mandir alcove off the living room', 'W3 window (0.6 m) to the north'] },
  { id: 'balcony', name: 'Front Balcony',      x: [3.25, 7.85], z: [0.30, 1.75], dims: '4.600 × 1.450 m', floor: 'balcony',
    features: ['Faces the main road (east)', 'Glass railing, ACP band below', 'Sliding door SD + window W to the living room'] },
  { id: 'kitchen', name: 'Kitchen',            x: [8.00, 11.15], z: [1.45, 4.59], dims: '3.150 × 3.150 m', floor: 'tile',
    features: ['W1 window 1.8 m (sill 1.2) behind the terracotta brick-jali facade', 'Kitchen store and utility off it', 'Open to dining'] },
  { id: 'store',   name: 'Kitchen Store',      x: [11.30, 12.50], z: [1.45, 3.70], dims: '1.200 × 2.250 m', floor: 'tile', features: ['Door D2 from the kitchen', 'Ventilator V'] },
  { id: 'utility', name: 'Utility',            x: [11.30, 12.80], z: [3.85, 5.95], dims: '1.500 × 2.110 m', floor: 'balcony', features: ['Open to the south with MS railing', 'Door D2 from the kitchen'] },
  { id: 'passage', name: '1.2 m Wide Passage', x: [6.65, 7.85], z: [6.10, 10.45], dims: '1.200 m wide', floor: 'tile', features: ['Double door D from the living room'], hidden: true },
  { id: 'passage2', name: '1.2 m Wide Passage', x: [4.85, 6.65], z: [9.25, 10.45], dims: '1.200 m wide', floor: 'tile', features: [], hidden: true },
  { id: 'bed2',    name: 'Bedroom 2',          x: [2.10, 6.50], z: [6.10, 9.10], dims: '4.400 × 3.000 m', floor: 'wood',
    features: ['Door D1 from the passage', '2.4 m sliding door to its own balcony', 'Attached toilet 2.55 × 1.2 m'] },
  { id: 'bal2',    name: 'Bedroom 2 Balcony',  x: [0.90, 1.95], z: [6.10, 9.10], dims: '1.050 × 3.000 m', floor: 'balcony', features: ['North-facing, glass railing'] },
  { id: 'toil2',   name: 'Attached Toilet (Bedroom 2)', x: [0.90, 3.30], z: [9.25, 10.45], dims: '2.550 × 1.200 m', floor: 'bath', features: ['Door D2 from Bedroom 2', 'Ventilator to the jali duct'] },
  { id: 'powder',  name: 'Powder Room',        x: [3.45, 4.70], z: [9.25, 10.45], dims: '1.250 × 1.200 m', floor: 'bath', features: ['Off the passage, door D2'] },
  { id: 'bed3',    name: 'Bedroom 3',          x: [0.90, 4.70], z: [10.60, 14.95], dims: '3.800 × 4.350 m', floor: 'wood',
    features: ['Entered through its walk-in wardrobe', 'W4 projecting box window to the north', 'Two W3 corner windows to the west'] },
  { id: 'walk3',   name: 'Walk-in Wardrobe (Bedroom 3)', x: [4.85, 6.50], z: [10.60, 12.40], dims: '1.650 × 1.800 m', floor: 'wood', features: ['Door D1 from the passage', 'Leads to the toilet'] },
  { id: 'toil3',   name: 'Toilet (Bedroom 3)', x: [4.85, 6.50], z: [12.55, 14.95], dims: '1.650 × 2.400 m', floor: 'bath', features: ['Door D2 from the walk-in', 'Ventilator V'] },
  { id: 'bed1',    name: 'Master Bedroom',     x: [6.65, 10.70], z: [10.60, 14.95], dims: '4.050 × 4.350 m', floor: 'wood',
    features: ['W5 bay window 2.4 m (0.6 m deep)', 'Walk-in wardrobe → toilet', 'Door D1 from the passage'] },
  { id: 'bay1',    name: 'Bay Window',         x: [7.48, 9.87], z: [14.95, 15.55], dims: '2.400 × 0.600 m', floor: 'wood', features: [], hidden: true },
  { id: 'walk1',   name: 'Walk-in Wardrobe (Master)', x: [10.85, 12.50], z: [13.15, 14.95], dims: '1.650 × 1.800 m', floor: 'wood', features: ['Door D2 from the bedroom'] },
  { id: 'toil1',   name: 'Toilet (Master)',    x: [10.85, 12.50], z: [10.60, 13.00], dims: '1.650 × 2.400 m', floor: 'bath', features: ['Door D2 from the walk-in', 'Ventilator V'] },
];

// common stair & lift core (every floor)
export const CORE = { x: [8.00, 12.50], z: [6.10, 10.45], lobby: { x: [8.00, 12.50], z: [6.10, 7.45] }, lift: { x: [9.28, 11.23], z: [7.30, 9.25] } };

// ---------- ground floor ----------
export const GROUND = {
  walls: [ // [x0,x1,z0,z1,finish]
    [1.70, 1.85, 1.60, 6.10, 'n'], [5.30, 5.45, 1.75, 5.95, 'int'], [8.90, 9.05, 1.75, 5.95, 'int'], [12.50, 12.65, 1.60, 5.95, 's'],
    [1.70, 1.95, 1.60, 1.75, 'e'], [5.03, 5.73, 1.60, 1.75, 'e'], [8.63, 9.35, 1.60, 1.75, 'e'], [12.20, 12.65, 1.60, 1.75, 'e'],
    [1.70, 11.42, 5.95, 6.10, 'int'], [12.42, 12.65, 5.95, 6.48, 'int'],
    [7.85, 8.00, 7.90, 10.60, 'int'], [7.77, 8.00, 5.95, 6.70, 'int'], [8.00, 12.65, 10.45, 10.60, 'int'], [12.50, 12.65, 6.48, 10.60, 's'],
    [9.28, 9.43, 7.30, 9.25, 'lift'], [11.08, 11.23, 7.30, 9.25, 'lift'], [9.43, 11.08, 9.10, 9.25, 'lift'],
    [9.43, 9.80, 7.30, 7.45, 'lift'], [10.70, 11.08, 7.30, 7.45, 'lift'],
  ],
  openings: [
    { r: [11.42, 12.42, 5.95, 6.10], t: 'door', tag: 'D1', head: 2.4, hinge: 'b', swing: '-z' },
    { r: [7.85, 8.00, 6.70, 7.90], t: 'double', tag: 'D', head: 2.4, swing: '+x' },
    { r: [9.80, 10.70, 7.30, 7.45], t: 'lift', tag: 'LIFT', head: 2.1 },
  ],
  shutters: [[1.95, 5.03], [5.73, 8.63], [9.35, 12.20]], // shop fronts on z 1.60–1.75
  shops: [
    { name: 'Shop 1', x: [1.85, 5.30], z: [1.75, 5.95] },
    { name: 'Shop 2', x: [5.45, 8.90], z: [1.75, 5.95] },
    { name: 'Shop 3', x: [9.05, 12.50], z: [1.75, 5.95] },
  ],
  columns: { // 230-wide RCC columns
    C1: [1.95, 2.48, 14.87, 15.10], C2: [6.50, 7.03, 14.87, 15.10], C3: [12.12, 12.65, 14.87, 15.10],
    C4: [1.95, 2.55, 10.37, 10.60], C5: [7.77, 8.00, 9.85, 10.60], C6: [12.42, 12.65, 10.07, 10.60],
    C7: [1.95, 2.55, 5.95, 6.18], C8: [7.77, 8.00, 5.95, 6.70], C9: [12.42, 12.65, 5.95, 6.48],
    C10: [12.42, 12.65, 2.69, 3.21], C11: [5.30, 5.53, 2.17, 2.77], C12: [8.82, 9.05, 2.17, 2.77], C13: [1.95, 2.55, 1.60, 1.90],
  },
  frontSteps: { x: [1.70, 12.65], edges: [-0.35, -0.05, 0.25, 0.55, 0.85], landingTo: 1.60, riser: 0.15 },
  walkway: { x: [-0.95, 7.85], z: [6.10, 7.90], risersAt: [1.95, 2.89, 3.83, 4.77, 5.71], riser: 0.15 },
  upstand: [1.95, 7.85, 7.90, 8.05, 0.45],
  parking: { x: [1.95, 12.65], z: [8.05, 15.10], level: 0.45 },
  ramp: { x: [-0.95, 1.95], z: [7.90, 15.10], from: 0, to: 0.45 },
  ugwt: { x: [-0.83, 1.57], z: [2.38, 5.48], manhole: [-0.33, 0.27, 2.88, 3.48] },
  lobby: { x: [8.00, 12.50], z: [6.10, 7.45] },
};

// ---------- terrace ----------
export const TERRACE = {
  headroom: { x: [7.85, 12.65], z: [5.95, 10.60], top: 17.25, door: [8.13, 9.37] },
  // wall closing the stair well beside the lift at terrace level (south of the shaft, over flight 1)
  wellWall: [11.23, 12.50, 7.45, 7.60],
  barRailings: [ // 3-bar MS railings instead of solid parapet (front-middle and north window bays)
    { axis: 'x', c: 0.27, from: 3.25, to: 7.85 }, { axis: 'z', c: 0.82, from: 2.65, to: 5.05 }, { axis: 'z', c: 0.82, from: 11.42, to: 13.83 },
  ],
};

// ---------- facade (from the four elevations) ----------
export const FACADE = {
  greyClad: '#c9cacb', white: '#f3f1ec', tan: '#b4986c', terracotta: '#b8602f', acp: '#3d3f43', frame: '#a9abad',
  jaliPanel: { x: [7.85, 12.65], z: [0.60, 0.90], y: [3.90, 17.10] },
  devgharPanel: { x: [0.15, 3.25], z: [0.0, 0.11], y: [3.90, 17.25] },
  topBand: { x: [0.15, 12.65], z: [0.0, 0.30], y: [16.95, 17.25] },
  sign: { text: 'Kukade Residency', x: [3.4, 7.7], z: 0.0, y: [16.98, 17.22] },
};

export const SITE = {
  // DRAWINGS_SPEC: east edge slanted from (−1.3, −2.62) to (14.1, −0.22). Easternmost vertex is Y −2.62.
  // The two points after that corner are only the curved north-east return onto the north edge.
  plot: [[-1.3, 16.6], [14.1, 16.6], [14.1, -0.22], [-1.3, -2.62], [-1.15, -2.2], [-1.3, -1.5]],
  eastRoad: { level: -0.3 }, northRoad: { level: 0 },
};

// Interior themes (architecture identical; only finishes + furniture change).
export const THEMES = {
  minimal: { name: 'Modern Minimalist', wall: '#eeece8', accentWall: '#d9d6d0', floorTile: '#e7e4df', wood: '#b9a58a', woodDark: '#6e5a45',
             fabric: '#cfcac3', fabric2: '#8e8a84', metal: '#2a2a2a', counter: '#f2f2f0', cabinet: '#e9e7e3', bathTile: '#d7d9d9', rug: '#bdb7ae', accent: '#3a3a3a' },
  scandi:  { name: 'Scandinavian',      wall: '#f6f4ef', accentWall: '#dfe5e1', floorTile: '#ece8e1', wood: '#d8c3a0', woodDark: '#b39a75',
             fabric: '#e4e0d8', fabric2: '#9fb1a6', metal: '#c8c8c8', counter: '#f7f7f5', cabinet: '#f1eee8', bathTile: '#e8ecec', rug: '#d9d3c7', accent: '#6f8f80' },
  luxury:  { name: 'Warm Luxury',       wall: '#efe6d8', accentWall: '#8b5e3c', floorTile: '#e9dfcf', wood: '#8a5a36', woodDark: '#4a2e1c',
             fabric: '#b88a5a', fabric2: '#6b3f2a', metal: '#c9a14a', counter: '#efe9df', cabinet: '#5b3a24', bathTile: '#cdb79b', rug: '#9c6b45', accent: '#c45a2a' },
  japandi: { name: 'Japandi',          wall: '#efebe4', accentWall: '#c8bdae', floorTile: '#e4ded4', wood: '#cdb491', woodDark: '#3a322d',
             fabric: '#d9d3c7', fabric2: '#8c8577', metal: '#2b2b2b', counter: '#ece8e1', cabinet: '#d8cbb6', bathTile: '#d6d0c5', rug: '#cdc4b5', accent: '#6b705c' },
};


// Tour order is defined in app.js (walking tour through doors).
