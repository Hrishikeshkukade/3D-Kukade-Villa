// Door and window schedule from DRAWINGS_SPEC.md.
// Sizes are the type table (width, and lintel − sill). Doors have no sill, so
// height is the lintel. Floors follow the model: 0 ground, 1–3 identical flats,
// 4 terrace. Marks are placed in plan order from the openings the spec points at.

const TYPE = {
  D: { widthM: 1.2, heightM: 2.4 },
  D1: { widthM: 1.0, heightM: 2.4 },
  D2: { widthM: 0.75, heightM: 2.4 },
  SD: { widthM: 2.4, heightM: 2.4 },
  W: { widthM: 1.2, heightM: 1.8 },
  W1: { widthM: 1.8, heightM: 1.2 },
  W3: { widthM: 0.6, heightM: 1.8 },
  W4: { widthM: 2.4, heightM: 2.4 },
  W5: { widthM: 2.4, heightM: 1.8 },
  SW: { widthM: 1.2, heightM: 0.98 },
  V: { widthM: 0.6, heightM: 0.75 },
};

// Typical floor, in opening order. The unscheduled south light tagged SW1 in
// layout.js is not part of this table.
const FLAT_DOORS = ['SD', 'D2', 'D2', 'D', 'D', 'D1', 'SD', 'D2', 'D2', 'D1', 'D1', 'D2', 'D2', 'D2'];
const FLAT_WINDOWS = ['W3', 'W4', 'V', 'W4', 'W', 'W1', 'V', 'W3', 'SW', 'V', 'W3', 'W3', 'V', 'W5'];

function records(types, floor) {
  const n = {};
  return types.map((type) => {
    n[type] = (n[type] || 0) + 1;
    const spec = TYPE[type];
    return { id: `${floor}-${type}-${n[type]}`, floor, widthM: spec.widthM, heightM: spec.heightM, type };
  });
}

// Ground: shop 3 rear D1, then the lobby double door D. Terrace: headroom double door D.
export const doors = [
  ...records(['D1', 'D'], 0),
  ...[1, 2, 3].flatMap((floor) => records(FLAT_DOORS, floor)),
  ...records(['D'], 4),
];

export const windows = [1, 2, 3].flatMap((floor) => records(FLAT_WINDOWS, floor));
