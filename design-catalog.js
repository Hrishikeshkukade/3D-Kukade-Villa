// Design mode: the finishes you can put on a floor, wall or ceiling. Data only (no Three.js, no DOM).
//
// Paint shades: names and codes are Asian Paints shades. The hex colours come from paintdb.com's
// Asian Paints listing (looked up 2026-12-12). A screen never shows paint exactly: always check
// the real shade card or a sample patch on the wall before buying.
//
// Tiles, wood, stone and wallpaper are TYPES at standard Indian market sizes, not one shop's
// product. Pick the type and size here, then add the exact product you choose in the shop
// (brand, name, code, colour) as "My finish" so the design shows what you will really buy.

export const PAINT_SOURCE = 'Asian Paints shade names and codes. Screen colours from paintdb.com (brand listing data). Check the physical shade card before buying.';

// [name, code, hex, family]
const AP = [
  // whites and off-whites (ceilings, most walls)
  ['Absolute White', 'L161', '#F3F2EC', 'White'], ['Salt White', 'L163', '#F0EFEA', 'White'], ['Biennale White', 'L162', '#F0EEE8', 'White'],
  ['Innocent White', 'L180', '#EAEAE9', 'White'], ['White Silk', 'L171', '#ECECE4', 'White'], ['Cotton Wool', 'L104', '#F2EEE3', 'White'],
  ['Swan Wing', 'L101', '#F5EFE1', 'White'], ['Milky Way', 'L102', '#F4EDDF', 'White'], ['Crystal Peak', 'L105', '#F2EEE3', 'White'],
  ['Cream Pie', 'L152', '#F6F3E8', 'White'], ['Pressed Linen', 'L150', '#F6F0E3', 'White'], ['Sonnet', 'L146', '#F7F1E7', 'White'],
  ['Rain Drop', 'L143', '#F5F0E7', 'White'], ['Indian Cotton', 'L165', '#F1EDE4', 'White'], ['Lap Of Himalaya', 'L186', '#E8E8E2', 'White'],
  // creams and ivories
  ['Pure Ivory', 'L124', '#F3EEDD', 'Cream'], ['Pebble White', 'L136', '#F1E8D8', 'Cream'], ['Sugared Nut', 'L126', '#F8F1DF', 'Cream'],
  ['Moonlight', 'L121', '#F3EFDC', 'Cream'], ['Silver Comet', 'L125', '#F6F0DE', 'Cream'], ['Natural Linen', 'L132', '#F0E7D4', 'Cream'],
  ['Double Cream', 'L134', '#F0EADA', 'Cream'], ['Arabian Sand', 'L133', '#F1E7D4', 'Cream'], ['Sahara Dream', 'L135', '#E6DCCA', 'Cream'],
  ['Cold Coffee', 'L129', '#E6D6BE', 'Cream'], ['Candle Light', '7900', '#F7F0D7', 'Cream'], ['Cream Silk', '7955', '#FBE9C7', 'Cream'],
  ['Magnolia', '0387', '#F1DBBD', 'Cream'], ['Garlic Pod', '8524', '#F3E5CC', 'Cream'],
  // beiges and greiges
  ['Touch Of Beige', '8508', '#F1E6D2', 'Beige'], ['Macadamia', '5184', '#F0E5D6', 'Beige'], ['Southern Sand', '8780', '#E6DBCF', 'Beige'],
  ['Desert Dreams', '8779', '#E1D1C2', 'Beige'], ['Walnut Cream', '8778', '#D4C2B2', 'Beige'], ['Cambridge', '8771', '#DACFC4', 'Beige'],
  ['Beige Rage', '8770', '#C6B6AA', 'Beige'], ['Taupe Tone', '8769', '#B0A197', 'Beige'], ['Swiss Coffee', '4215', '#D4BA9D', 'Beige'],
  ['Sands Of Time', '4202', '#C8B8A6', 'Beige'], ['Silk Route', '0N13', '#CCBEAD', 'Beige'], ['Beach House', '8481', '#CBC1A9', 'Beige'],
  ['Almond Sand', '8512', '#BCA381', 'Beige'], ['Sandstone', '3211', '#A48B77', 'Beige'], ['Cappuccino', '8655', '#8C766D', 'Beige'],
  // greys
  ['Ice Grey', '8259', '#E0E0DC', 'Grey'], ['Confetti', '8300', '#E2DED6', 'Grey'], ['Ice Age', '8299', '#D7D3CD', 'Grey'],
  ['Whispering Smoke', '8308', '#D6D5CF', 'Grey'], ['Grey Flannel', '8331', '#C5C5BC', 'Grey'], ['Quicksilver', '8307', '#C7C7C2', 'Grey'],
  ['Silver Grey', '0615', '#B8B9B4', 'Grey'], ['Steel Grey', '0643', '#A0A3A2', 'Grey'], ['Grey Matter', '8304', '#838584', 'Grey'],
  ['Shadow Dance', '8303', '#717270', 'Grey'], ['Charcoal Shadow', '8286', '#5E6363', 'Grey'], ['Coal Mine', '8301', '#50504D', 'Grey'],
  // blues
  ['Classic', '1243', '#C8D9E1', 'Blue'], ['Light Sky', '7331', '#C4DEE8', 'Blue'], ['Summer Sky', '7274', '#AFC8DD', 'Blue'],
  ['Quiet Refuge', '7306', '#ABC6D6', 'Blue'], ['Bali Blue', '8266', '#9FB2BA', 'Blue'], ['Stormy Sea', '7303', '#5B7E98', 'Blue'],
  ['Prussian Blue', '7341', '#34556E', 'Blue'], ['Imperial Blue', '7245', '#404E7E', 'Blue'], ['Peacock Blue-n', '0161', '#006A7E', 'Blue'],
  ['Mystic Dream', '7293', '#3D4C60', 'Blue'],
  // greens
  ['Subtle Green', '7508', '#D2ECE4', 'Green'], ['Tree Of Life', '7691', '#D7DCC4', 'Green'], ['Forest Hike', '7625', '#B4D0B7', 'Green'],
  ['Dry Sage', '7624', '#A2BFA6', 'Green'], ['Grazing Land', '8394', '#BCC1B2', 'Green'], ['Still Aqua', '7480', '#84A8A8', 'Green'],
  ['Olive Path', '7622', '#6F8D6E', 'Green'], ['Mehendi-n', '2361', '#5A6D52', 'Green'], ['Meadow Path', '7541', '#345A52', 'Green'],
  ['Teal Magic', '7470', '#487C80', 'Green'],
  // warm accents
  ['Raffia', '7929', '#FBDDA9', 'Warm'], ['Marigold', '7986', '#FCDAB7', 'Warm'], ['Morning Dream', '7904', '#FBDA97', 'Warm'],
  ['Baked Biscuit', '8579', '#E7CEB8', 'Warm'], ['Brown Sugar', '8582', '#97735C', 'Warm'], ['Cairo Bazaar', '8565', '#86624A', 'Warm'],
  ['Nut Brown-n', '0419', '#735346', 'Warm'], ['Terracotta-n', '0427', '#8E4B3F', 'Warm'], ['Sunrise', '0526', '#E37342', 'Warm'],
  ['Moody Maroon', '4181', '#6E4845', 'Warm'], ['Signal Red', '0520', '#B83F3E', 'Warm'],
  // pinks and lilacs
  ['Pale Blush', '8132', '#F4E8E7', 'Pink'], ['Pink Mist', '8092', '#F7E2E0', 'Pink'], ['Almond White', '8692', '#EAD7D3', 'Pink'],
  ['Daisy Bunch', '8106', '#E5BEC0', 'Pink'], ['Lavender Secret', '7163', '#E1DBE5', 'Pink'], ['Indian Earth', '8688', '#B39797', 'Pink'],
  ['Vintage Wine', '8695', '#A48289', 'Pink'],
];

export const PAINT_FAMILIES = ['White', 'Cream', 'Beige', 'Grey', 'Blue', 'Green', 'Warm', 'Pink'];
export const PAINT_SHEENS = {
  matt: { name: 'Matt', roughness: 0.95, note: 'Hides wall marks; harder to clean.' },
  sheen: { name: 'Soft sheen', roughness: 0.75, note: 'Washable; the usual choice for living rooms and bedrooms.' },
  lustre: { name: 'Lustre / satin', roughness: 0.5, note: 'Shiny and very washable; shows wall flaws.' },
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const PAINTS = AP.map(([name, code, hex, family]) => ({
  id: `ap-${slug(code)}`, kind: 'paint', name, brand: 'Asian Paints', code, color: hex, family, uses: ['wall', 'ceiling'],
}));

// Tiles: size in mm (width × length as laid). Grout joint in mm. look decides the pattern drawn.
const T = (id, name, w, l, color, look, extra = {}) => ({ id: `tile-${id}`, kind: 'tile', name, size: [w, l], joint: extra.joint ?? 2, grout: extra.grout || null, color, look, uses: extra.uses || ['floor', 'wall'], finish: extra.finish || 'Glossy', type: extra.type || 'Glazed vitrified (GVT)', ...extra });
export const TILES = [
  T('statuario-800x1600', 'Statuario marble look, 800 × 1600', 800, 1600, '#EEECE8', 'marble', { veins: '#8d8a86', finish: 'High gloss' }),
  T('carrara-600x1200', 'Carrara marble look, 600 × 1200', 600, 1200, '#E9E9E6', 'marble', { veins: '#a3a6a8', finish: 'Glossy' }),
  T('crema-600x1200', 'Crema beige marble look, 600 × 1200', 600, 1200, '#E3D5BF', 'marble', { veins: '#c3ad8c' }),
  T('ivory-plain-600x600', 'Plain ivory, 600 × 600', 600, 600, '#EFE7D8', 'plain', { type: 'Double charge vitrified', finish: 'Polished' }),
  T('white-plain-800x800', 'Plain white, 800 × 800', 800, 800, '#F1F0EC', 'plain', { type: 'Double charge vitrified', finish: 'Polished' }),
  T('grey-concrete-600x1200', 'Concrete grey, 600 × 1200', 600, 1200, '#A7A6A2', 'concrete', { finish: 'Matt' }),
  T('sand-stone-600x600', 'Sandstone look, 600 × 600', 600, 600, '#C9B79A', 'concrete', { finish: 'Matt', uses: ['floor', 'wall'] }),
  T('wood-plank-200x1200', 'Wood-look plank tile, 200 × 1200', 200, 1200, '#A9805A', 'woodtile', { finish: 'Matt', joint: 2, grout: '#6e5340' }),
  T('anti-skid-grey-300x300', 'Anti-skid bathroom floor, 300 × 300', 300, 300, '#B9B7B1', 'speckle', { finish: 'Matt, anti-skid', type: 'Ceramic / vitrified anti-skid', uses: ['floor'] }),
  T('anti-skid-beige-300x300', 'Anti-skid beige, 300 × 300', 300, 300, '#CDBFA6', 'speckle', { finish: 'Matt, anti-skid', type: 'Ceramic / vitrified anti-skid', uses: ['floor'] }),
  T('bath-wall-white-300x600', 'Bathroom wall white, 300 × 600', 300, 600, '#F2F1ED', 'plain', { type: 'Ceramic wall tile', uses: ['wall'] }),
  T('bath-wall-marble-300x600', 'Bathroom wall marble look, 300 × 600', 300, 600, '#ECEBE7', 'marble', { veins: '#9fa2a4', type: 'Ceramic wall tile', uses: ['wall'] }),
  T('subway-white-75x300', 'Subway white, 75 × 300 (brick lay)', 75, 300, '#F4F3EF', 'subway', { grout: '#d9d7d2', type: 'Ceramic wall tile', uses: ['wall'] }),
  T('kitchen-dado-grey-300x450', 'Kitchen dado grey, 300 × 450', 300, 450, '#C9CBCB', 'plain', { type: 'Ceramic wall tile', uses: ['wall'] }),
  T('terrazzo-600x600', 'Terrazzo look, 600 × 600', 600, 600, '#DAD5CB', 'terrazzo', { finish: 'Matt' }),
  T('moroccan-200x200', 'Moroccan pattern, 200 × 200', 200, 200, '#E9E4DA', 'moroccan', { pattern: '#3f6b86', type: 'Ceramic / cement', uses: ['floor', 'wall'] }),
  T('parking-300x300', 'Heavy duty outdoor, 300 × 300', 300, 300, '#9c968c', 'speckle', { finish: 'Rough', type: 'Heavy duty vitrified', uses: ['floor'] }),
];
export const TILE_NOTE = 'Sizes are standard Indian market sizes. Brands that sell these types include Kajaria, Somany, Johnson, Nitco, Orient Bell and Simpolo. Add the exact product from the shop under "My finishes".';

const W = (id, name, plank, color, extra = {}) => ({ id: `wood-${id}`, kind: 'wood', name, plank, color, uses: ['floor', 'wall'], ...extra });
export const WOODS = [
  W('oak-light', 'Light oak laminate, 195 × 1200', [195, 1200], '#C8A77C', { type: 'Laminate (8 mm)', grain: '#a88457' }),
  W('oak-natural', 'Natural oak engineered wood, 190 × 1900', [190, 1900], '#B48A5C', { type: 'Engineered wood', grain: '#8f6a43' }),
  W('walnut', 'Walnut laminate, 195 × 1200', [195, 1200], '#6E4B33', { type: 'Laminate (8 mm)', grain: '#4d3322' }),
  W('teak', 'Teak look, 195 × 1200', [195, 1200], '#9A6B3F', { type: 'Laminate or teak wood', grain: '#744d2a' }),
  W('ash-grey', 'Grey ash laminate, 195 × 1200', [195, 1200], '#A39C92', { type: 'Laminate (8 mm)', grain: '#857d72' }),
  W('herringbone-oak', 'Oak herringbone, 90 × 600', [90, 600], '#BE9A6E', { type: 'Engineered wood', grain: '#987349', herringbone: true }),
  W('slat-panel-walnut', 'Walnut fluted wall panel, 150 mm flutes', [150, 2700], '#7A5436', { type: 'Wall panel (MDF/WPC)', grain: '#553722', fluted: true, uses: ['wall'] }),
];
export const WOOD_NOTE = 'Laminate and engineered wood are not for bathrooms, balconies or the kitchen sink area.';

const S = (id, name, color, look, extra = {}) => ({ id: `stone-${id}`, kind: 'stone', name, color, look, uses: ['floor', 'wall'], ...extra });
export const STONES = [
  S('italian-statuario', 'Italian Statuario marble', '#F1EFEA', 'marble', { veins: '#7f7c78', slab: [1200, 2400] }),
  S('makrana-white', 'Makrana white marble', '#ECEAE3', 'marble', { veins: '#b9b6ae', slab: [600, 1800] }),
  S('katni-beige', 'Katni beige marble', '#D9C7A8', 'marble', { veins: '#b8a07a', slab: [600, 1800] }),
  S('black-galaxy', 'Black Galaxy granite', '#1E1D1C', 'granite', { speck: '#c9a96a', slab: [600, 2400] }),
  S('absolute-black', 'Absolute black granite (polished)', '#141414', 'granite', { speck: '#2b2b2b', slab: [600, 2400] }),
  S('tan-brown', 'Tan Brown granite', '#3e2b22', 'granite', { speck: '#8a5d3f', slab: [600, 2400] }),
  S('kota-blue', 'Kota stone (blue-grey)', '#7F8A86', 'kota', { slab: [600, 600] }),
  S('jaisalmer', 'Jaisalmer yellow stone', '#D8B576', 'marble', { veins: '#b99252', slab: [600, 900] }),
];
export const STONE_NOTE = 'Natural stone varies from slab to slab: choose the actual slabs at the stone yard.';

const P = (id, name, colors, look, extra = {}) => ({ id: `wp-${id}`, kind: 'wallpaper', name, colors, look, roll: [530, 10000], repeat: extra.repeat || 530, uses: ['wall'], ...extra });
export const WALLPAPERS = [
  P('stripe-beige', 'Soft stripe, beige', ['#efe6d6', '#e2d3bb'], 'stripes'),
  P('linen-grey', 'Linen texture, grey', ['#d8d6d0', '#c9c6be'], 'linen'),
  P('leaf-green', 'Tropical leaves, green', ['#eef0e8', '#6f8f6e'], 'leaves'),
  P('geo-navy', 'Geometric, navy and gold', ['#2e3a55', '#c9a14a'], 'geo'),
  P('damask-cream', 'Damask, cream', ['#efe6d4', '#d9c7a6'], 'damask'),
  P('kids-stars', 'Stars, pale blue (kids room)', ['#dbe9f2', '#ffffff'], 'stars'),
  P('brick-white', 'White brick look', ['#ece9e3', '#d2cdc4'], 'brick'),
];
export const WALLPAPER_NOTE = 'Standard roll: 0.53 m × 10 m (about 5.3 m²). Not for bathrooms or damp walls.';

export const KINDS = {
  paint: { name: 'Paint', list: PAINTS, note: PAINT_SOURCE },
  tile: { name: 'Tiles', list: TILES, note: TILE_NOTE },
  wood: { name: 'Wood', list: WOODS, note: WOOD_NOTE },
  stone: { name: 'Marble & stone', list: STONES, note: STONE_NOTE },
  wallpaper: { name: 'Wallpaper', list: WALLPAPERS, note: WALLPAPER_NOTE },
};

// Every finish by id. Custom finishes ("My finishes") live in the design file and are merged in.
export const ALL_FINISHES = [...PAINTS, ...TILES, ...WOODS, ...STONES, ...WALLPAPERS];
const BY_ID = new Map(ALL_FINISHES.map((f) => [f.id, f]));
export function finishById(id, custom = []) { return BY_ID.get(id) || custom.find((f) => f.id === id) || null; }

// One line for lists and the shopping list.
export function describeFinish(f) {
  if (!f) return '';
  if (f.kind === 'paint') return `${f.brand || 'Paint'} ${f.name}${f.code ? ` (${f.code})` : ''}`;
  if (f.kind === 'custom') return [f.brand, f.name, f.code && `(${f.code})`].filter(Boolean).join(' ');
  return f.name;
}

// Which surfaces a finish may go on, and a warning when it is a poor fit for the room.
const WET = new Set(['toil1', 'toil2', 'toil3', 'powder']);
const OUTDOOR = new Set(['balcony', 'bal2', 'utility']);
export function fitWarning(f, roomId, surface) {
  if (!f) return null;
  const isFloor = surface === 'floor', isCeil = surface === 'ceiling';
  if (f.uses && !f.uses.includes(isFloor ? 'floor' : isCeil ? 'ceiling' : 'wall') && f.kind !== 'custom') {
    return `${f.name} is not meant for ${isFloor ? 'floors' : isCeil ? 'ceilings' : 'walls'}.`;
  }
  if (WET.has(roomId) && (f.kind === 'wood' || f.kind === 'wallpaper')) return 'Wood and wallpaper get damaged by water in a bathroom.';
  if (WET.has(roomId) && isFloor && f.kind === 'tile' && !/anti-skid|Matt|Rough/i.test(f.finish || '')) return 'A glossy floor tile is slippery in a bathroom. Choose an anti-skid tile.';
  if (OUTDOOR.has(roomId) && (f.kind === 'wood' || f.kind === 'wallpaper') ) return 'Balconies and the utility get rain and sun: wood and wallpaper will not last there.';
  if (roomId === 'kitchen' && isFloor && f.kind === 'wood') return 'Wood near the kitchen sink swells with water. Tiles or stone are safer.';
  return null;
}
