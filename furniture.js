// Interior design: furniture per room, three themes. Flat-local coords (y=0 = finished floor).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, T, N, mat, lampMat, shade } from './mats.js';
import { boxProjectUV } from './uv.js';

let TH, KEY, root, COL, LAMPS, HOT;
const geoCache = new Map();
const PI = Math.PI;
const ROT = { '+z': 0, '-z': PI, '+x': PI / 2, '-x': -PI / 2 };

// ---------- primitives (local, then placed) ----------
function g(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  (parent || root).add(m); return m;
}
// box with bottom at y, centered x,z
// Box UVs in metres (uv.js) so wood grain and fabric weave keep their real scale on every size of box.
const B = (p, w, h, d, m, x, y, z) => mesh(g(`b${w}|${h}|${d}`, () => boxProjectUV(new THREE.BoxGeometry(w, h, d), 1.2)), m, x, y + h / 2, z, p);
const RB = (p, w, h, d, r, m, x, y, z) => mesh(g(`r${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.99)), m, x, y + h / 2, z, p);
const CY = (p, rt, rb, h, m, x, y, z, seg = 20) => mesh(g(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y + h / 2, z, p);
const SP = (p, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(g(`s${r}`, () => new THREE.SphereGeometry(r, 18, 12)), m, x, y, z, p); o.scale.set(sx, sy, sz); return o; };

// piece: a group built facing +z at origin, placed at x,z with facing
function piece(x, z, face = '+z', solid = true) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ROT[face] ?? face; root.add(p);
  p.userData.solid = solid; return p;
}
function done(p, pad = 0) {
  if (!p.userData.solid) return p;
  p.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(p);
  COL.push({ x0: b.min.x - pad, x1: b.max.x + pad, z0: b.min.z - pad, z1: b.max.z + pad, y0: b.min.y, y1: b.max.y });
  return p;
}
function lamp(x, y, z, type = 'ceiling', color = '#fff1d6') { LAMPS.push({ x, y, z, type, color }); }
// Hotspots (Phase I): furniture you can inspect or use. Box, front direction and details in
// flat-local coordinates. Materials are described per interior style.
const MATS = {
  minimal: { wood: 'oak veneer', fabric: 'linen-blend fabric', metal: 'black powder-coated steel' },
  scandi: { wood: 'light ash', fabric: 'wool-blend fabric', metal: 'ash wood and white steel' },
  luxury: { wood: 'walnut veneer', fabric: 'velvet', metal: 'brushed brass' },
  japandi: { wood: 'natural oak', fabric: 'linen', metal: 'oak' },
};
function hot(p, kind, name, material, desc, extra = {}) {
  p.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(p);
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(p.quaternion);
  HOT.push({ kind, name, material, desc, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y, y1: b.max.y,
    nx: Math.round(n.x * 1e6) / 1e6, nz: Math.round(n.z * 1e6) / 1e6, px: p.position.x, pz: p.position.z, rot: p.rotation.y, ...extra });
}
const toW = (p, x, y, z) => { p.updateMatrixWorld(true); const v = new THREE.Vector3(x, y, z); p.localToWorld(v); return [v.x, v.y, v.z]; };
function downlight(x, z, h = 2.995) {
  mesh(g('dl', () => new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16)), lampMat(), x, h, z);
  mesh(g('dlr', () => new THREE.CylinderGeometry(0.075, 0.075, 0.008, 16)), M.chrome(), x, h + 0.004, z);
  lamp(x, h - 0.05, z, 'ceiling');
}

// ---------- theme materials ----------
const tm = (k, o) => mat(KEY + k, () => new THREE.MeshStandardMaterial(o));
const MT = {
  wood: () => tm('wood', { color: '#ffffff', map: T.wood(TH.wood), normalMap: N.wood(), normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.5 }),
  woodDark: () => tm('woodD', { color: '#ffffff', map: T.wood(TH.woodDark), normalMap: N.wood(), normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.42 }),
  fabric: () => tm('fab', { map: T.fabric(TH.fabric), normalMap: N.fabric(), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95 }),
  fabric2: () => tm('fab2', { map: T.fabric(TH.fabric2), normalMap: N.fabric(), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95 }),
  linen: () => tm('linen', { map: T.fabric(shade(TH.fabric, 0.55)), roughness: 1 }),
  cushion: () => tm('cush', { map: T.fabric(TH.accent), roughness: 0.95 }),
  metal: () => tm('metal', { color: TH.metal, roughness: 0.3, metalness: 0.85 }),
  counter: () => tm('cnt', { map: T.marble(TH.counter), roughness: 0.15 }),
  cabinet: () => tm('cab', { color: TH.cabinet, roughness: 0.4 }),
  accentWall: () => tm('accW', { color: TH.accentWall, roughness: 0.8 }),
  rug: () => tm('rug', { map: T.rug(TH.rug, shade(TH.rug, -0.35)), normalMap: N.rug(), roughness: 1 }),
  curtain: () => tm('curt', { color: shade(TH.fabric, 0.3), roughness: 1, side: THREE.DoubleSide }),
  sheer: () => mat(KEY + 'sheer', () => new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, roughness: 1, side: THREE.DoubleSide, depthWrite: false })),
  art: (n) => tm('art' + n, { map: T.art(n + (KEY === 'luxury' ? 1 : KEY === 'scandi' ? 2 : 0)), roughness: 0.8 }),
};
const isLux = () => KEY === 'luxury', isScandi = () => KEY === 'scandi', isJap = () => KEY === 'japandi';

// legs per style
function legs(p, w, d, h, inset = 0.06) {
  const pts = [[-w / 2 + inset, -d / 2 + inset], [w / 2 - inset, -d / 2 + inset], [-w / 2 + inset, d / 2 - inset], [w / 2 - inset, d / 2 - inset]];
  for (const [x, z] of pts) {
    if (isJap()) B(p, 0.055, h, 0.055, MT.wood(), x, 0, z);
    else if (isScandi()) CY(p, 0.022, 0.014, h, MT.wood(), x, 0, z, 10);
    else if (isLux()) CY(p, 0.015, 0.015, h, M.brass(), x, 0, z, 10);
    else B(p, 0.03, h, 0.03, M.black(), x, 0, z);
  }
}

// ---------- furniture pieces (local, front = +z) ----------
function sofa(x, z, face, w = 2.2, d = 0.92) {
  const p = piece(x, z, face);
  const lh = isLux() ? 0.08 : isScandi() ? 0.16 : isJap() ? 0.1 : 0.04;
  if (lh > 0.05) legs(p, w - 0.1, d - 0.1, lh); else B(p, w - 0.1, lh, d - 0.15, M.black(), 0, 0, 0);
  RB(p, w, 0.24, d, 0.04, MT.fabric(), 0, lh, 0);
  const n = w > 1.9 ? 3 : 2, cw = (w - 0.3) / n;
  for (let i = 0; i < n; i++) RB(p, cw - 0.02, 0.16, d - 0.28, 0.06, MT.fabric(), -w / 2 + 0.15 + cw * (i + 0.5), lh + 0.24, 0.1);
  RB(p, w, 0.48, 0.2, 0.06, MT.fabric(), 0, lh + 0.2, -d / 2 + 0.1);
  for (const sx of [-1, 1]) RB(p, 0.16, 0.36, d, 0.06, MT.fabric(), sx * (w / 2 - 0.08), lh + 0.18, 0);
  for (let i = 0; i < n; i++) RB(p, 0.42, 0.4, 0.13, 0.06, MT.fabric2(), -w / 2 + 0.15 + cw * (i + 0.5), lh + 0.42, -d / 2 + 0.26).rotation.x = -0.25;
  RB(p, 0.38, 0.36, 0.12, 0.06, MT.cushion(), -w / 2 + 0.4, lh + 0.42, -d / 2 + 0.33).rotation.set(-0.2, 0.3, 0);
  hot(p, 'sofa', 'Sofa', `${MATS[KEY].fabric} with feather-blend cushions`, `${w > 2 ? 'Three' : 'Two'}-seater facing the TV wall.`, { seat: toW(p, 0, lh + 0.4, 0.1) });
  return done(p);
}
function armchair(x, z, face) {
  const p = piece(x, z, face);
  legs(p, 0.7, 0.7, 0.14);
  RB(p, 0.78, 0.22, 0.8, 0.05, MT.fabric2(), 0, 0.14, 0);
  RB(p, 0.78, 0.48, 0.16, 0.06, MT.fabric2(), 0, 0.3, -0.32);
  for (const s of [-1, 1]) RB(p, 0.12, 0.26, 0.76, 0.05, MT.fabric2(), s * 0.33, 0.34, 0);
  RB(p, 0.36, 0.34, 0.12, 0.06, MT.cushion(), 0, 0.42, -0.2);
  hot(p, 'chair', 'Armchair', MATS[KEY].fabric, 'Reading chair with a cushion.', { seat: toW(p, 0, 0.42, 0.05) });
  return done(p);
}
function coffeeTable(x, z) {
  const p = piece(x, z);
  if (isJap()) { RB(p, 1.2, 0.06, 0.62, 0.01, MT.wood(), 0, 0.28, 0); B(p, 1.0, 0.28, 0.5, MT.woodDark(), 0, 0, 0); }
  else if (isScandi()) { CY(p, 0.45, 0.45, 0.04, MT.wood(), 0, 0.36, 0, 32); legs(p, 0.55, 0.55, 0.36, 0.05); }
  else if (isLux()) { CY(p, 0.48, 0.48, 0.05, MT.counter(), 0, 0.36, 0, 32); CY(p, 0.25, 0.32, 0.36, M.brass(), 0, 0, 0, 24); }
  else { RB(p, 1.1, 0.06, 0.6, 0.02, MT.woodDark(), 0, 0.34, 0); B(p, 0.9, 0.34, 0.45, M.black(), 0, 0, 0); }
  CY(p, 0.08, 0.06, 0.12, M.porcelain(), 0.15, 0.4, 0.05); SP(p, 0.09, M.leaf(), 0.15, 0.56, 0.05);
  B(p, 0.25, 0.05, 0.18, MT.cushion(), -0.2, 0.4, -0.05);
  return done(p);
}
function rug(x0, x1, z0, z1) {
  const m = mesh(g(`rug${x1 - x0}|${z1 - z0}`, () => { const q = new THREE.BoxGeometry(x1 - x0, 0.012, z1 - z0); return q; }), MT.rug(), (x0 + x1) / 2, 0.012, (z0 + z1) / 2);
  m.castShadow = false;
}
function tvUnit(x, z, face, w = 2.0) {
  const p = piece(x, z, face);
  RB(p, w, 0.42, 0.42, 0.02, isLux() ? MT.woodDark() : MT.wood(), 0, 0.18, 0);
  if (!isScandi()) B(p, w - 0.04, 0.17, 0.38, M.black(), 0, 0, 0); else legs(p, w - 0.1, 0.36, 0.18);
  // feature wall panel + TV
  B(p, w + 0.6, 2.4, 0.04, isLux() ? MT.woodDark() : MT.accentWall(), 0, 0.6, -0.23);
  if (isJap()) for (let i = -12; i <= 12; i++) B(p, 0.04, 2.4, 0.03, MT.wood(), i * ((w + 0.5) / 25), 0.6, -0.2);
  if (isLux()) for (let i = -10; i <= 10; i++) B(p, 0.02, 2.4, 0.02, M.brass(), i * ((w + 0.5) / 21), 0.6, -0.2);
  B(p, 1.45, 0.83, 0.04, M.tvScreen(), 0, 0.95, -0.17);
  B(p, 0.5, 0.04, 0.2, M.black(), 0.55, 0.6, 0.05);
  CY(p, 0.06, 0.06, 0.25, M.porcelain(), -0.7, 0.6, 0.05);
  hot(p, 'tv', 'TV and media unit', `${MATS[KEY].wood} unit, 65-inch screen`, 'Wall-mounted TV over a low media console on a feature wall.', { screen: toW(p, 0, 1.365, -0.145) });
  return done(p);
}
function diningSet(x, z, face, seats = 6) {
  const p = piece(x, z, face);
  const L = 1.8, W = 0.95;
  if (isLux()) { RB(p, W, 0.05, L, 0.02, MT.counter(), 0, 0.72, 0); B(p, 0.25, 0.72, L * 0.6, M.brass(), 0, 0, 0); }
  else if (isScandi()) { RB(p, W, 0.04, L, 0.015, MT.wood(), 0, 0.72, 0); legs(p, W, L, 0.72, 0.08); }
  else if (isJap()) { RB(p, W, 0.06, L, 0.01, MT.wood(), 0, 0.7, 0); for (const sz of [-1, 1]) { B(p, W - 0.2, 0.7, 0.07, MT.woodDark(), 0, 0, sz * (L / 2 - 0.3)); } }
  else { B(p, W, 0.04, L, MT.woodDark(), 0, 0.72, 0); B(p, 0.05, 0.72, L - 0.4, M.black(), 0, 0, 0); B(p, W - 0.2, 0.05, 0.05, M.black(), 0, 0, L / 2 - 0.25); B(p, W - 0.2, 0.05, 0.05, M.black(), 0, 0, -L / 2 + 0.25); }
  const per = seats / 2;
  for (let i = 0; i < per; i++) for (const s of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(s * 0.72, 0, -L / 2 + L / per * (i + 0.5)); c.rotation.y = s > 0 ? -PI / 2 : PI / 2; p.add(c);
    legs(c, 0.42, 0.42, 0.45, 0.03);
    RB(c, 0.46, 0.06, 0.46, 0.02, isScandi() ? MT.wood() : isJap() ? MT.linen() : MT.fabric(), 0, 0.45, 0);
    RB(c, 0.44, 0.42, 0.05, 0.02, isScandi() || isJap() ? MT.wood() : MT.fabric(), 0, 0.5, -0.21);
  }
  // decor
  CY(p, 0.12, 0.08, 0.06, M.brass(), 0, 0.76, 0); for (let i = 0; i < 3; i++) SP(p, 0.04, M.leaf2(), (i - 1) * 0.06, 0.84, 0);
  hot(p, 'info', 'Dining table', `${isLux() ? 'stone top, brass base' : MATS[KEY].wood}`, `${seats}-seater dining set beside the kitchen.`);
  return done(p);
}
function pendant(x, z, n = 3, span = 1.2, alongZ = true) {
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * (span / Math.max(n - 1, 1));
    const px = alongZ ? x : x + o, pz = alongZ ? z + o : z;
    CY(null, 0.004, 0.004, 0.8, M.black(), px, 2.2, pz, 4);
    if (isLux()) { SP(null, 0.16, lampMat('#ffd9a0'), px, 2.05, pz); CY(null, 0.17, 0.17, 0.02, M.brass(), px, 2.13, pz); }
    else if (isScandi()) { CY(null, 0.05, 0.2, 0.2, MT.wood(), px, 2.0, pz, 24); SP(null, 0.06, lampMat(), px, 2.0, pz); }
    else if (isJap()) { SP(null, 0.24, lampMat('#fff3df'), px, 1.98, pz, 1, 0.82, 1); CY(null, 0.06, 0.06, 0.03, M.black(), px, 2.17, pz, 16); }
    else { CY(null, 0.03, 0.17, 0.2, M.black(), px, 2.0, pz, 24); CY(null, 0.15, 0.15, 0.01, lampMat(), px, 1.995, pz, 24); }
    lamp(px, 1.95, pz, 'pendant', '#ffd9a0');
  }
}
function bed(x, z, face, w = 1.8, len = 2.05) {
  const p = piece(x, z, face);
  // headboard at local -z
  const jp = isJap(), dy = jp ? -0.12 : 0;
  const hb = isLux() ? 1.25 : isScandi() ? 1.0 : jp ? 0.62 : 0.95;
  if (isLux()) { RB(p, w + 0.5, hb, 0.12, 0.04, MT.fabric2(), 0, 0.2, -len / 2); for (let i = 0; i < 8; i++) B(p, 0.012, hb - 0.1, 0.02, M.brass(), -w / 2 - 0.15 + i * ((w + 0.3) / 7), 0.25, -len / 2 + 0.065); }
  else if (isScandi()) RB(p, w + 0.1, hb, 0.08, 0.04, MT.wood(), 0, 0.15, -len / 2);
  else if (jp) { B(p, w + 0.7, hb, 0.05, MT.wood(), 0, 0.12, -len / 2 - 0.02); for (let i = 0; i < 14; i++) B(p, 0.035, hb, 0.02, MT.woodDark(), -w / 2 - 0.3 + i * ((w + 0.6) / 13), 0.12, -len / 2 + 0.02); }
  else RB(p, w + 0.1, hb, 0.1, 0.02, MT.fabric2(), 0, 0.15, -len / 2);
  // base
  if (isScandi()) { RB(p, w + 0.06, 0.18, len, 0.02, MT.wood(), 0, 0.15, 0.04); legs(p, w, len, 0.15, 0.08); }
  else if (jp) { B(p, w + 0.5, 0.06, len + 0.3, MT.wood(), 0, 0.1, 0.12); B(p, w + 0.3, 0.1, len + 0.1, MT.woodDark(), 0, 0, 0.1); }
  else RB(p, w + 0.06, 0.3, len, 0.03, isLux() ? MT.fabric2() : MT.woodDark(), 0, 0.03, 0.04);
  RB(p, w - 0.02, 0.24, len - 0.08, 0.06, M.white(), 0, 0.33 + dy, 0.04);
  RB(p, w + 0.02, 0.06, len * 0.62, 0.03, MT.linen(), 0, 0.55 + dy, len * 0.2);
  RB(p, w + 0.04, 0.05, 0.5, 0.025, isLux() || jp ? MT.cushion() : MT.fabric2(), 0, 0.59 + dy, len * 0.3);
  for (let i = 0; i < 2; i++) RB(p, w / 2 - 0.12, 0.16, 0.38, 0.07, jp ? MT.linen() : M.white(), (i - 0.5) * (w / 2), 0.57 + dy, -len / 2 + 0.3).rotation.x = -0.35;
  RB(p, 0.42, 0.3, 0.1, 0.06, MT.cushion(), 0, 0.6 + dy, -len / 2 + 0.5).rotation.x = -0.3;
  hot(p, 'bed', w >= 1.8 ? 'King-size bed' : 'Bed', `${isLux() ? 'upholstered' : MATS[KEY].wood} frame, cotton linen`, `${w.toFixed(1)} × ${len.toFixed(2)} m mattress with storage base.`, { lie: toW(p, 0, 0.62 + dy, 0.1), head: toW(p, 0, 0.62 + dy, -len / 2 + 0.3) });
  return done(p);
}
function sideTable(x, z, face, withLamp = true) {
  const p = piece(x, z, face);
  if (isJap()) { B(p, 0.5, 0.36, 0.42, MT.wood(), 0, 0, 0); B(p, 0.44, 0.12, 0.38, MT.woodDark(), 0, 0.1, 0.03); }
  else if (isScandi()) { RB(p, 0.45, 0.04, 0.4, 0.01, MT.wood(), 0, 0.5, 0); legs(p, 0.42, 0.37, 0.5, 0.03); B(p, 0.4, 0.15, 0.35, MT.wood(), 0, 0.33, 0); }
  else RB(p, 0.48, 0.52, 0.4, 0.02, isLux() ? MT.woodDark() : MT.cabinet(), 0, 0, 0);
  if (isLux()) B(p, 0.2, 0.012, 0.02, M.brass(), 0, 0.38, 0.205);
  if (withLamp) {
    CY(p, 0.06, 0.08, 0.04, isLux() ? M.brass() : M.black(), 0, 0.54, 0);
    CY(p, 0.012, 0.012, 0.3, isLux() ? M.brass() : M.black(), 0, 0.58, 0, 6);
    if (isJap()) SP(p, 0.13, lampMat('#fff3df'), 0, 0.82, 0); else CY(p, 0.11, 0.15, 0.2, lampMat('#fff0d0'), 0, 0.84, 0, 24);
    const wp = new THREE.Vector3(0, 0.95, 0); p.updateMatrixWorld(true); p.localToWorld(wp); lamp(wp.x, wp.y, wp.z, 'lamp', '#ffd9a0');
  }
  hot(p, 'side', withLamp ? 'Bedside table and lamp' : 'Side table', MATS[KEY].wood, withLamp ? 'Drawer table with a fabric-shade lamp.' : 'Small drawer table.', withLamp ? { lampIndex: LAMPS.length - 1, bulb: toW(p, 0, 0.84, 0) } : {});
  return done(p);
}
function wardrobe(x, z, face, w, h = 2.4, d = 0.6) {
  const p = piece(x, z, face);
  const m = isLux() ? MT.woodDark() : isScandi() ? M.white() : isJap() ? MT.wood() : MT.cabinet();
  B(p, w, h, d, m, 0, 0, 0);
  const n = Math.max(2, Math.round(w / 0.5));
  for (let i = 1; i < n; i++) B(p, 0.006, h - 0.04, 0.005, M.black(), -w / 2 + (w / n) * i, 0.02, d / 2 + 0.002);
  B(p, w, 0.006, 0.005, M.black(), 0, h - 0.45, d / 2 + 0.002);
  for (let i = 0; i < n; i++) B(p, 0.015, isLux() ? 0.5 : 0.3, 0.02, isScandi() ? MT.wood() : MT.metal(), -w / 2 + (w / n) * (i + 0.5) + (i % 2 ? -0.18 : 0.18) * (w / n) * 0.8, 0.95, d / 2 + 0.012);
  if (isScandi()) B(p, w, 0.05, d, MT.wood(), 0, h - 0.05, 0);
  hot(p, 'wardrobe', 'Wardrobe', `${isScandi() ? 'white lacquer' : MATS[KEY].wood} shutters`, `${n}-door wardrobe with loft storage.`, { w, h, d, doorsN: n });
  return done(p);
}
function openWardrobe(x, z, face, w, h = 2.3, d = 0.55) {
  const p = piece(x, z, face);
  const m = isLux() ? MT.woodDark() : MT.wood();
  B(p, w, h, 0.03, m, 0, 0, -d / 2 + 0.015);
  for (const s of [-1, 1]) B(p, 0.03, h, d, m, s * (w / 2 - 0.015), 0, 0);
  B(p, w, 0.03, d, m, 0, h - 0.03, 0); B(p, w, 0.03, d, m, 0, 1.85, 0); B(p, w, 0.5, d, m, 0, 0, 0);
  CY(p, 0.012, 0.012, w - 0.06, MT.metal(), 0, 1.7, 0, 8).rotation.z = PI / 2;
  const cols = ['#e9e4dc', '#9fb1a6', '#3a3a3a', '#c45a2a', '#d9cbb5', '#5a6a80'];
  for (let i = 0; i < Math.floor(w / 0.12); i++) B(p, 0.04, 0.75, 0.4, mat('cloth' + (i % 6), () => new THREE.MeshStandardMaterial({ color: cols[i % 6], roughness: 1 })), -w / 2 + 0.1 + i * 0.12, 0.92, 0);
  hot(p, 'info', 'Open wardrobe', MATS[KEY].wood, 'Walk-in hanging rail with shelves and a loft.');
  return done(p);
}
function desk(x, z, face, w = 1.2) {
  const p = piece(x, z, face);
  RB(p, w, 0.04, 0.5, 0.01, isLux() ? MT.counter() : MT.wood(), 0, 0.74, 0);
  if (isScandi()) legs(p, w, 0.5, 0.74, 0.04); else { B(p, 0.4, 0.74, 0.48, isLux() ? MT.woodDark() : MT.cabinet(), w / 2 - 0.2, 0, 0); B(p, 0.03, 0.74, 0.45, M.black(), -w / 2 + 0.03, 0, 0); }
  B(p, 0.6, 0.8, 0.02, M.mirror(), 0, 0.95, -0.24);
  CY(p, 0.04, 0.04, 0.08, M.porcelain(), -0.35, 0.78, 0.05); SP(p, 0.07, M.leaf(), -0.35, 0.92, 0.05);
  const ch = new THREE.Group(); ch.position.set(-0.1, 0, 0.45); ch.rotation.y = PI; p.add(ch);
  legs(ch, 0.4, 0.4, 0.44, 0.03); RB(ch, 0.44, 0.06, 0.44, 0.02, MT.fabric2(), 0, 0.44, 0); RB(ch, 0.42, 0.36, 0.05, 0.02, MT.fabric2(), 0, 0.5, -0.2);
  hot(p, 'info', 'Study desk', `${isLux() ? 'stone top' : MATS[KEY].wood}, mirror`, 'Desk with drawers, mirror and chair.');
  return done(p);
}
let curtainN = 0;
function curtain(x0, x1, z0, z1, axis, h = 2.7) {
  // two stacks at each end of a window line; axis = wall direction. Each stack is a group whose
  // origin is the window's outer edge, so the app can spread it to draw the curtain (Phase I).
  const len = 0.45, id = `curtain-${curtainN++}`;
  const a0 = axis === 'x' ? x0 : z0, a1 = axis === 'x' ? x1 : z1;
  for (const end of [0, 1]) {
    const stack = new THREE.Group(); stack.name = `${id}-${end}`;
    const edge = end ? a1 : a0;
    stack.position.set(axis === 'x' ? edge : x0, 0, axis === 'x' ? z0 : edge); root.add(stack);
    stack.userData.curtainStack = { axis, dir: end ? -1 : 1, len, span: (a1 - a0) / 2 };
    for (let i = 0; i < 6; i++) {
      const t = (end ? -len : 0) + i * (len / 6) + len / 12;
      const off = (i % 2) * 0.03;
      const geo = g('fold' + h, () => new THREE.CylinderGeometry(0.045, 0.045, h, 8, 1, true, 0, PI));
      const mm = mesh(geo, MT.curtain(), axis === 'x' ? t : off, h / 2 + 0.05, axis === 'x' ? off : t, stack);
      mm.rotation.y = axis === 'x' ? (z0 < 6 ? 0 : PI) : (x0 < 7 ? PI / 2 : -PI / 2);
    }
  }
  HOT.push({ kind: 'curtain', name: 'Curtains', material: 'cotton-linen, blackout lining', desc: 'Pleated curtains on a metal rod.', id,
    x0: Math.min(x0, x1) - 0.1, x1: Math.max(x0, x1) + 0.1, z0: Math.min(z0, z1) - 0.1, z1: Math.max(z0, z1) + 0.1, y0: 0, y1: h,
    nx: axis === 'z' ? (x0 < 7 ? 1 : -1) : 0, nz: axis === 'x' ? (z0 < 6 ? 1 : -1) : 0 });
  // rod
  if (axis === 'x') B(null, x1 - x0 + 0.2, 0.025, 0.025, MT.metal(), (x0 + x1) / 2, h + 0.08, z0);
  else B(null, 0.025, 0.025, z1 - z0 + 0.2, MT.metal(), x0, h + 0.08, (z0 + z1) / 2);
}
function wallArt(x, y, z, face, w, h, n) {
  const p = piece(x, z, face, false);
  B(p, w + 0.06, h + 0.06, 0.03, isLux() ? M.brass() : isScandi() || isJap() ? MT.wood() : M.black(), 0, y - 0.03, 0.015);
  B(p, w, h, 0.01, MT.art(n), 0, y, 0.035);
}
function plant(x, z, s = 1) {
  const p = piece(x, z, '+z');
  CY(p, 0.18 * s, 0.13 * s, 0.4 * s, isScandi() ? M.porcelain() : isJap() ? M.concrete() : M.pot(), 0, 0, 0);
  for (let i = 0; i < 5; i++) SP(p, 0.17 * s, i % 2 ? M.leaf() : M.leaf2(), Math.sin(i * 1.3) * 0.12 * s, (0.6 + i * 0.12) * s, Math.cos(i * 1.3) * 0.12 * s, 1, 1.4, 1);
  return done(p);
}
function floorLamp(x, z) {
  const p = piece(x, z, '+z');
  CY(p, 0.14, 0.14, 0.02, MT.metal(), 0, 0, 0); CY(p, 0.012, 0.012, 1.5, MT.metal(), 0, 0, 0, 6);
  CY(p, 0.16, 0.22, 0.28, lampMat('#fff0d0'), 0, 1.45, 0, 24);
  lamp(x, 1.55, z, 'lamp', '#ffd9a0');
  return done(p);
}
// bathroom fixtures
function wc(x, z, face) {
  const p = piece(x, z, face);
  B(p, 0.4, 0.8, 0.12, MT.cabinet(), 0, 0.3, -0.06);
  RB(p, 0.36, 0.3, 0.52, 0.1, M.porcelain(), 0, 0.32, 0.2);
  RB(p, 0.37, 0.03, 0.5, 0.015, M.porcelain(), 0, 0.62, 0.21);
  B(p, 0.16, 0.08, 0.01, M.chrome(), 0, 1.0, 0.005);
  return done(p);
}
function vanity(x, z, face, w = 0.8) {
  const p = piece(x, z, face);
  B(p, w, 0.45, 0.48, isLux() ? MT.woodDark() : isScandi() || isJap() ? MT.wood() : MT.cabinet(), 0, 0.4, 0);
  B(p, w, 0.03, 0.5, MT.counter(), 0, 0.85, 0.01);
  RB(p, 0.42, 0.12, 0.34, 0.05, M.porcelain(), 0, 0.88, 0.04);
  CY(p, 0.012, 0.012, 0.22, isLux() ? M.brass() : M.chrome(), 0, 0.88, -0.17, 8);
  B(p, 0.02, 0.02, 0.12, isLux() ? M.brass() : M.chrome(), 0, 1.09, -0.12);
  B(p, Math.min(w, 0.7), 0.85, 0.02, M.mirror(), 0, 1.2, -0.23);
  B(p, Math.min(w, 0.7) + 0.04, 0.03, 0.04, lampMat(), 0, 2.08, -0.22);
  const wp = new THREE.Vector3(0, 2.05, -0.1); p.updateMatrixWorld(true); p.localToWorld(wp); lamp(wp.x, wp.y, wp.z, 'wall');
  return done(p);
}
function shower(x0, x1, z0, z1, glassAxis, glassAt) {
  // rain shower in the middle, glass partition line
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  CY(null, 0.15, 0.15, 0.015, M.chrome(), cx, 2.25, cz, 24);
  CY(null, 0.012, 0.012, 0.3, M.chrome(), cx, 2.27, cz, 8);
  if (glassAxis === 'x') { B(null, x1 - x0, 2.0, 0.01, M.glass(), cx, 0, glassAt); B(null, x1 - x0, 0.02, 0.03, M.chrome(), cx, 2.0, glassAt); COL.push({ x0, x1, z0: glassAt - 0.03, z1: glassAt + 0.03, y0: 0, y1: 2 }); }
  else { B(null, 0.01, 2.0, z1 - z0, M.glass(), glassAt, 0, cz); B(null, 0.03, 0.02, z1 - z0, M.chrome(), glassAt, 2.0, cz); COL.push({ x0: glassAt - 0.03, x1: glassAt + 0.03, z0, z1, y0: 0, y1: 2 }); }
  B(null, x1 - x0 - 0.05, 0.02, z1 - z0 - 0.05, mat('drain', () => new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.6 })), cx, 0.004, cz).castShadow = false;
}
function towelRail(x, z, face) {
  const p = piece(x, z, face, false);
  B(p, 0.6, 0.02, 0.02, M.chrome(), 0, 1.2, 0.05); B(p, 0.55, 0.45, 0.03, MT.linen(), 0, 0.8, 0.07);
}

// ---------- rooms (positions from the final typical-floor plan) ----------
function living() {
  // living zone: sofa faces the TV on the wall shared with Bedroom 2
  rug(1.8, 4.2, 3.6, 5.35);
  sofa(2.9, 3.2, '+z', 2.3, 0.92);
  tvUnit(2.9, 5.73, '-z', 2.0);
  coffeeTable(2.9, 4.45);
  armchair(4.65, 4.55, '-x');
  floorLamp(1.25, 3.05);
  plant(1.2, 5.6, 1.0);
  wallArt(5.35, 1.55, 5.94, '-z', 1.0, 0.7, 0);
  curtain(3.25, 5.65, 1.93, 1.93, 'x');
  curtain(0.93, 0.93, 2.65, 5.05, 'z');
  // dining for 6 beside the kitchen
  diningSet(6.45, 3.3, '+x');
  pendant(6.45, 3.3, isScandi() || isJap() ? 2 : 3, 1.0, false);
  for (const [x, z] of [[2.0, 2.5], [2.9, 4.6], [4.4, 2.6], [6.45, 2.4], [6.45, 4.7], [5.0, 5.3]]) downlight(x, z);
  lamp(3.6, 3.1, 4.0, 'strip');
}
function devghar() {
  const p = piece(2.0, 0.63, '+z');
  const w = isLux() ? MT.woodDark() : MT.wood();
  B(p, 1.3, 0.75, 0.48, w, 0, 0, 0); B(p, 1.36, 0.05, 0.52, MT.counter(), 0, 0.75, 0);
  B(p, 1.2, 1.2, 0.04, M.jaali(), 0, 0.8, -0.2);
  for (const s of [-1, 1]) B(p, 0.1, 1.45, 0.4, w, s * 0.6, 0.8, -0.02);
  B(p, 1.36, 0.12, 0.45, w, 0, 2.25, -0.02);
  for (let i = 0; i < 5; i++) B(p, 0.2, 0.25 - Math.abs(i - 2) * 0.05, 0.4, w, (i - 2) * 0.22, 2.37, -0.02);
  B(p, 0.25, 0.32, 0.12, M.brass(), 0, 0.8, -0.05); SP(p, 0.07, M.brass(), 0, 1.18, -0.05);
  for (const s of [-1, 1]) { CY(p, 0.004, 0.004, 0.4, M.brass(), s * 0.45, 1.6, 0.05, 4); CY(p, 0.03, 0.05, 0.07, M.brass(), s * 0.45, 1.55, 0.05, 12); }
  CY(p, 0.05, 0.03, 0.03, M.brass(), 0.25, 0.8, 0.1, 12); SP(p, 0.015, lampMat('#ffb347'), 0.25, 0.85, 0.1);
  done(p);
  const st = piece(2.0, 1.45, '-z'); RB(st, 0.55, 0.12, 0.4, 0.03, MT.cushion(), 0, 0, 0); done(st);
  lamp(2.0, 1.3, 0.75, 'lamp', '#ffb347'); downlight(2.0, 1.2);
}
function frontBalcony() {
  const p = piece(4.4, 0.95, '+z');
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.25, 0.25]) CY(p, 0.006, 0.006, 2.6, M.black(), dx, 0.55, dz, 4);
  RB(p, 1.25, 0.06, 0.6, 0.02, isLux() ? MT.woodDark() : MT.wood(), 0, 0.5, 0);
  RB(p, 1.25, 0.45, 0.1, 0.02, isLux() ? MT.woodDark() : MT.wood(), 0, 0.56, -0.27);
  RB(p, 1.15, 0.08, 0.5, 0.03, MT.cushion(), 0, 0.56, 0.02); done(p);
  for (const x of [6.55, 7.35]) { const c = piece(x, 1.05, '-z'); legs(c, 0.45, 0.45, 0.42); RB(c, 0.5, 0.07, 0.5, 0.02, MT.fabric2(), 0, 0.42, 0); RB(c, 0.5, 0.4, 0.06, 0.02, MT.fabric2(), 0, 0.48, -0.22); done(c); }
  const t = piece(6.95, 0.62, '+z'); CY(t, 0.2, 0.2, 0.03, MT.wood(), 0, 0.45, 0); CY(t, 0.03, 0.03, 0.45, M.black(), 0, 0, 0); done(t);
  plant(3.55, 0.6, 1.0); plant(7.6, 1.5, 0.8);
  downlight(4.4, 1.0); downlight(6.9, 1.0);
}
function entry() {
  const p = piece(10.1, 4.9, '+z'); RB(p, 1.1, 0.9, 0.3, 0.02, isLux() ? MT.woodDark() : MT.wood(), 0, 0.12, 0); B(p, 1.1, 0.12, 0.26, M.black(), 0, 0, 0); done(p);
  CY(p, 0.07, 0.07, 0.22, M.porcelain(), 0.35, 1.02, 0); SP(p, 0.06, M.leaf2(), 0.35, 1.3, 0);
  const mr = piece(10.1, 4.75, '+z', false); RB(mr, 0.7, 1.0, 0.03, 0.01, M.mirror(), 0, 1.2, 0); B(mr, 0.74, 1.04, 0.02, isLux() ? M.brass() : M.black(), 0, 1.18, -0.01);
  const r = mesh(g('rang', () => new THREE.CircleGeometry(0.4, 32)), mat('rang', () => new THREE.MeshStandardMaterial({ map: T.rug('#e9dcc8', '#c45a2a'), roughness: 0.6 })), 8.6, 0.012, 5.3);
  r.rotation.x = -PI / 2; r.castShadow = false;
  downlight(8.6, 5.35); downlight(10.4, 5.35);
}
function kitchen() {
  const cab = MT.cabinet(), top = MT.counter();
  // top run under W1 (z 1.45 wall), sink under the window, hob at the south end
  B(null, 3.15, 0.85, 0.6, cab, 9.575, 0.1, 1.75); B(null, 3.15, 0.04, 0.62, top, 9.575, 0.85, 1.76); B(null, 3.1, 0.1, 0.55, M.black(), 9.575, 0, 1.75);
  B(null, 0.6, 0.02, 0.45, M.chrome(), 9.4, 0.885, 1.78); B(null, 0.5, 0.04, 0.4, M.black(), 9.4, 0.87, 1.78); CY(null, 0.015, 0.015, 0.3, M.chrome(), 9.4, 0.89, 1.55, 8);
  B(null, 0.6, 0.01, 0.55, M.black(), 10.75, 0.89, 1.75);
  for (const [dx, dz] of [[-0.15, -0.12], [0.15, -0.12], [-0.15, 0.12], [0.15, 0.12]]) CY(null, 0.07, 0.07, 0.012, M.steel(), 10.75 + dx, 0.9, 1.75 + dz, 16);
  B(null, 0.7, 0.45, 0.5, M.steel(), 10.75, 1.75, 1.7); B(null, 0.3, 0.75, 0.25, M.steel(), 10.75, 2.2, 1.58);
  COL.push({ x0: 8.0, x1: 11.15, z0: 1.45, z1: 2.07, y0: 0, y1: 0.9 });
  // return run along the store wall (keeps the store door z 2.94–3.69 clear)
  B(null, 0.6, 0.85, 0.8, cab, 10.85, 0.1, 2.45); B(null, 0.62, 0.04, 0.8, top, 10.84, 0.85, 2.45); B(null, 0.55, 0.1, 0.78, M.black(), 10.85, 0, 2.45);
  COL.push({ x0: 10.55, x1: 11.15, z0: 2.05, z1: 2.86, y0: 0, y1: 0.9 });
  B(null, 3.15, 0.6, 0.01, MT.accentWall(), 9.575, 0.89, 1.455);
  B(null, 0.55, 0.7, 0.35, cab, 8.27, 1.5, 1.63); B(null, 0.8, 0.7, 0.35, cab, 10.75, 1.5, 1.63); B(null, 0.35, 0.7, 0.8, cab, 10.97, 1.5, 2.45);
  for (let x = 8.3; x < 11.0; x += 0.6) B(null, 0.3, 0.02, 0.02, MT.metal(), x, 0.8, 2.07);
  const fr = piece(8.37, 3.33, '+x'); RB(fr, 0.7, 1.85, 0.7, 0.03, M.steel(), 0, 0, 0); B(fr, 0.02, 0.6, 0.02, M.black(), 0.3, 1.0, 0.36); B(fr, 0.68, 0.01, 0.01, M.black(), 0, 1.25, 0.355);
  hot(fr, 'fridge', 'Refrigerator', 'stainless steel', 'Double-door frost-free refrigerator, about 400 litres.', { front: toW(fr, 0, 0, 0.35) }); done(fr);
  CY(null, 0.14, 0.1, 0.08, M.porcelain(), 8.4, 0.89, 1.75);
  for (let i = 0; i < 4; i++) SP(null, 0.04, mat('fruit' + i, () => new THREE.MeshStandardMaterial({ color: ['#e0a030', '#c43a2a', '#9ac04a', '#e8c040'][i], roughness: 0.5 })), 8.37 + (i % 2) * 0.06, 0.97, 1.72 + (i > 1 ? 0.06 : 0));
  downlight(9.5, 2.7); downlight(9.5, 3.9);
  B(null, 2.8, 0.02, 0.04, lampMat(), 9.6, 1.48, 1.84); lamp(9.6, 1.45, 1.85, 'strip');
}
function store() {
  for (const [x, z, w, f] of [[11.9, 1.68, 1.1, '+z'], [12.25, 2.75, 1.3, '-x']]) {
    const p = piece(x, z, f); const m = isLux() ? MT.woodDark() : MT.wood();
    for (let i = 0; i < 5; i++) B(p, w, 0.025, 0.4, m, 0, 0.15 + i * 0.45, 0);
    for (const s of [-1, 1]) B(p, 0.025, 2.1, 0.4, m, s * (w / 2), 0, 0);
    for (let i = 1; i < 5; i++) for (let j = 0; j < Math.floor(w / 0.18); j++) CY(p, 0.05, 0.05, 0.18, mat('jar' + (j % 3), () => new THREE.MeshStandardMaterial({ color: ['#e8d8b0', '#c45a2a', '#d0b070'][j % 3], roughness: 0.4 })), -w / 2 + 0.12 + j * 0.18, 0.18 + i * 0.45, 0, 10);
    done(p);
  }
  downlight(11.9, 2.6);
}
function utility() {
  const wm = piece(11.62, 5.6, '+x'); RB(wm, 0.6, 0.85, 0.6, 0.03, M.porcelain(), 0, 0, 0); CY(wm, 0.2, 0.2, 0.02, M.glass(), 0, 0.45, 0.3).rotation.x = PI / 2; CY(wm, 0.22, 0.22, 0.02, M.steel(), 0, 0.45, 0.295).rotation.x = PI / 2; done(wm);
  const sk = piece(11.57, 4.92, '+x'); B(sk, 0.5, 0.85, 0.5, MT.cabinet(), 0, 0, 0); B(sk, 0.52, 0.03, 0.52, MT.counter(), 0, 0.85, 0); B(sk, 0.35, 0.02, 0.35, M.steel(), 0, 0.875, 0); done(sk);
  for (let i = 0; i < 4; i++) CY(null, 0.01, 0.01, 1.9, M.steel(), 12.35 - i * 0.22, 2.7, 4.9, 6).rotation.x = PI / 2;
  downlight(12.0, 4.9);
}
function passage() {
  wallArt(7.84, 1.55, 8.0, '-x', 0.8, 1.0, 1);
  wallArt(5.6, 1.55, 9.26, '+z', 0.8, 0.6, 2);
  for (const z of [6.8, 8.3, 9.85]) downlight(7.25, z);
  downlight(5.7, 9.85);
}
function bedroom2() {
  rug(3.0, 5.4, 6.9, 8.6);
  bed(4.2, 7.14, '+z', 1.8, 2.05);
  sideTable(2.82, 6.35, '+z'); sideTable(5.58, 6.35, '+z');
  wardrobe(6.2, 7.0, '-x', 1.7, 2.4, 0.6);
  wallArt(4.2, 1.75, 6.11, '+z', 1.2, 0.6, 1);
  curtain(2.12, 2.12, 6.4, 8.8, 'z');
  downlight(3.4, 8.5); downlight(5.0, 8.5); downlight(4.2, 6.9);
  // its balcony (north, 1.05 × 3.0)
  for (const z of [6.9, 7.7]) { const c = piece(1.45, z, '+x'); legs(c, 0.45, 0.45, 0.42); RB(c, 0.5, 0.07, 0.5, 0.02, MT.fabric2(), 0, 0.42, 0); RB(c, 0.5, 0.4, 0.06, 0.02, MT.fabric2(), 0, 0.48, -0.22); done(c); }
  plant(1.4, 8.7, 0.8); downlight(1.42, 7.6);
}
function toilet2() {
  shower(0.90, 1.75, 9.25, 10.45, 'z', 1.75);
  wc(2.15, 10.15, '-z');
  vanity(3.05, 9.85, '-x', 0.6);
  towelRail(1.78, 9.6, '+x');
  downlight(2.4, 9.75);
}
function powder() {
  wc(3.75, 9.8, '+x');
  const p = piece(4.25, 9.47, '+z'); B(p, 0.45, 0.06, 0.38, MT.counter(), 0, 0.8, 0); RB(p, 0.36, 0.1, 0.28, 0.04, M.porcelain(), 0, 0.84, 0.02); B(p, 0.45, 0.6, 0.02, M.mirror(), 0, 1.2, -0.2); CY(p, 0.01, 0.01, 0.18, M.chrome(), 0, 0.86, -0.15, 8); done(p);
  downlight(4.05, 9.85);
}
function bedroom3() {
  rug(1.9, 4.2, 12.4, 14.7);
  bed(3.65, 13.6, '-x', 1.8, 2.05);
  sideTable(4.45, 12.48, '-x'); sideTable(4.45, 14.72, '-x');
  wallArt(4.69, 1.75, 13.6, '-x', 1.4, 0.6, 2);
  desk(1.9, 14.7, '-z', 1.0);
  armchair(1.5, 11.25, '+x');
  curtain(0.93, 0.93, 11.42, 13.83, 'z');
  downlight(2.2, 11.6); downlight(2.2, 13.6); downlight(3.6, 11.6);
}
function walk3() {
  openWardrobe(6.22, 11.5, '-x', 1.7, 2.3, 0.55);
  const mr = piece(4.88, 11.4, '+x', false); B(mr, 0.6, 1.7, 0.02, M.mirror(), 0, 0.3, 0);
  downlight(5.6, 11.5);
}
function toilet3() {
  shower(4.85, 6.50, 14.15, 14.95, 'x', 14.15);
  wc(5.15, 13.9, '+x');
  vanity(6.25, 13.0, '-x', 0.75);
  towelRail(5.67, 14.13, '-z');
  downlight(5.7, 13.4);
}
function bedroom1() {
  rug(7.6, 10.0, 11.0, 13.3);
  bed(9.65, 12.15, '-x', 1.8, 2.05);
  sideTable(10.45, 10.98, '-x'); sideTable(10.45, 13.32, '-x');
  wallArt(10.69, 1.75, 12.15, '-x', 1.4, 0.6, 1);
  desk(6.9, 12.9, '+x', 1.2);
  armchair(7.3, 14.35, '+x');
  // W5 bay seat (bay window detail)
  for (let i = 0; i < 3; i++) RB(null, 0.75, 0.12, 0.42, 0.05, MT.fabric(), 7.9 + i * 0.78, 0.6, 15.32);
  for (const x of [7.62, 9.72]) RB(null, 0.18, 0.18, 0.4, 0.08, MT.cushion(), x, 0.72, 15.32);
  curtain(7.5, 9.85, 15.5, 15.5, 'x');
  downlight(8.0, 11.3); downlight(8.0, 13.6); downlight(9.6, 14.3); downlight(8.7, 15.3);
}
function walk1() {
  openWardrobe(12.22, 14.05, '-x', 1.7, 2.3, 0.55);
  const dr = piece(11.5, 14.7, '-z'); RB(dr, 0.7, 0.85, 0.45, 0.02, isLux() ? MT.woodDark() : MT.wood(), 0, 0, 0); done(dr);
  downlight(11.6, 13.9);
}
function toilet1() {
  shower(10.85, 12.50, 10.60, 11.55, 'x', 11.55);
  wc(12.2, 12.45, '-x');
  vanity(11.1, 11.95, '+x', 0.65);
  towelRail(12.48, 11.9, '-x');
  downlight(11.6, 12.2);
}

export function buildFurniture(THREE_, L, themeKey) {
  KEY = themeKey; TH = L.THEMES[themeKey];
  root = new THREE.Group(); root.name = 'furniture-' + themeKey; COL = []; LAMPS = []; HOT = []; curtainN = 0;
  living(); devghar(); frontBalcony(); entry(); kitchen(); store(); utility(); passage(); bedroom2(); toilet2(); powder(); bedroom3(); walk3(); toilet3(); bedroom1(); walk1(); toilet1();
  return { group: root, colliders: COL, lamps: LAMPS, hotspots: HOT };
}

// ---------- ground floor: stores + cars ----------
function car(x, z, face, color, suv = false) {
  const p = piece(x, z, face);
  const L = suv ? 4.6 : 4.5, W = 1.85, h0 = 0.3;
  RB(p, W, suv ? 0.75 : 0.6, L, 0.12, M.carPaint(color), 0, h0, 0);
  RB(p, W - 0.15, suv ? 0.6 : 0.5, L * (suv ? 0.62 : 0.5), 0.15, M.carPaint(color), 0, h0 + (suv ? 0.72 : 0.57), suv ? -0.2 : -0.15);
  RB(p, W - 0.13, suv ? 0.5 : 0.42, L * (suv ? 0.6 : 0.48), 0.14, mat('carGlass', () => new THREE.MeshPhysicalMaterial({ color: '#1e2730', roughness: 0.05, metalness: 0, transmission: 0.8, ior: 1.5, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 })), 0, h0 + (suv ? 0.76 : 0.6), suv ? -0.2 : -0.15);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = CY(p, 0.33, 0.33, 0.24, M.tyre(), sx * (W / 2 - 0.08), 0.33, sz * (L / 2 - 0.8), 20); wh.rotation.z = PI / 2; wh.position.y = 0.33; }
  for (const sx of [-1, 1]) { B(p, 0.25, 0.08, 0.02, lampMat('#ffffff'), sx * 0.6, h0 + 0.35, L / 2); B(p, 0.25, 0.08, 0.02, mat('tail', () => new THREE.MeshStandardMaterial({ color: '#a01818', emissive: '#600', roughness: 0.3 })), sx * 0.6, h0 + 0.35, -L / 2); }
  return done(p);
}
export function buildGround(THREE_, L, themeKey) {
  KEY = themeKey; TH = L.THEMES[themeKey];
  root = new THREE.Group(); root.name = 'ground-' + themeKey; COL = []; LAMPS = []; HOT = [];
  const pk = L.GROUND.parking.level, lift = (p) => { p.position.y = pk; return p; };
  const n0 = COL.length;
  lift(car(5.0, 12.6, '+x', '#d8d8d8', false));
  lift(car(10.0, 12.6, '+x', '#1d2a3a', true));
  const bk = lift(piece(3.3, 9.0, '+x')); for (const dz of [-0.6, 0.6]) { const w = CY(bk, 0.3, 0.3, 0.06, M.tyre(), 0, 0.3, dz, 16); w.rotation.z = PI / 2; w.position.y = 0.3; } RB(bk, 0.2, 0.3, 1.0, 0.06, M.carPaint('#7a1f1f'), 0, 0.45, 0); done(bk);
  for (let i = n0; i < COL.length; i++) { COL[i].y0 = pk; COL[i].y1 = pk + 1.6; }
  const n1 = COL.length;
  for (const s of L.GROUND.shops) {
    const f = L.LEVELS.plinth, cx = (s.x[0] + s.x[1]) / 2;
    const p = piece(cx, s.z[1] - 0.27, '-z'); p.position.y = f;
    for (let i = 0; i < 5; i++) B(p, 3.0, 0.03, 0.5, MT.wood(), 0, 0.2 + i * 0.45, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) B(p, 0.25, 0.28, 0.35, mat('box' + (j % 3), () => new THREE.MeshStandardMaterial({ color: ['#c8a878', '#b08858', '#d8c098'][j % 3], roughness: 0.9 })), -1.3 + j * 0.32, 0.23 + i * 0.45, 0);
    done(p);
    const c = piece(s.x[0] + 0.5, (s.z[0] + s.z[1]) / 2, '+x'); c.position.y = f; RB(c, 1.4, 0.95, 0.55, 0.02, MT.cabinet(), 0, 0, 0); B(c, 1.45, 0.04, 0.6, MT.counter(), 0, 0.95, 0); done(c);
  }
  // Shelves and the counter are recorded after the parking pass. A walker on the
  // plinth fills feet+0.35 to feet+1.75, so each of those boxes has to cover that body.
  const floor = L.LEVELS.plinth;
  for (let i = n1; i < COL.length; i++) {
    COL[i].y0 = floor;
    COL[i].y1 = Math.max(COL[i].y1, floor + 1.6);
  }
  return { group: root, colliders: COL, lamps: LAMPS };
}
