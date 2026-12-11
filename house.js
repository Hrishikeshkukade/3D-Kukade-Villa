// Architecture built strictly from layout.js (extracted from the final working drawings).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as L from './layout.js';
import { M, T, N, themeMats, floorPlane, lampMat, mat } from './mats.js';
import { boxProjectUV, uvScaleOf } from './uv.js';
import { makeTree } from './foliage.js';

const lv = L.levelY;
const CEIL = L.CEIL;
export const COLLIDERS = [];
export const LAMPS = [];
// Hinged door leaves (Phase F): kept out of the material merge so they can swing.
export const DOORS = [];

// ---------- facade materials ----------
const F = L.FACADE;
// Exterior render: stucco albedo (3 m repeat) + plaster relief + grit roughness, tinted by the
// elevation colour. One helper so white, tan and grey cladding read as the same trade.
const facadePaint = (key, color, rough, nScale) => mat(key, () => {
  const m = new THREE.MeshStandardMaterial({ color, map: T.stucco(), roughness: rough / 0.96, roughnessMap: M.render().roughnessMap, normalMap: N.plaster(), normalScale: new THREE.Vector2(nScale, nScale) });
  m.userData.uvScale = 3;
  return m;
});
const FM = {
  n: () => facadePaint('fGrey', F.greyClad, 0.82, 0.4),
  greyFrame: () => facadePaint('fFrame', F.frame, 0.78, 0.3),
  e: () => facadePaint('fWhite', F.white, 0.88, 0.4),
  s: () => facadePaint('fTan', F.tan, 0.9, 0.5),
  // Aluminium composite panel: satin painted metal, so a clear sky reflection with a soft edge.
  acp: () => mat('fAcp', () => new THREE.MeshPhysicalMaterial({ color: F.acp, roughness: 0.32, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.18 })),
  groove: () => mat('fGroove', () => new THREE.MeshStandardMaterial({ color: '#55575a', roughness: 0.9 })),
  granite: () => mat('fGranite', () => new THREE.MeshStandardMaterial({ color: '#2f2f31', roughness: 0.22, map: T.marble('#3a3a3d') })),
  shutter: () => mat('fShutter', () => new THREE.MeshStandardMaterial({ color: '#8d9196', roughness: 0.5, metalness: 0.6, map: shutterTex() })),
};
FM.w = FM.s;
const finishMat = (f) => (FM[f] ? FM[f]() : themeMats.wall);
const OUT = { n: '-x', e: '-z', s: '+x', w: '+z' };

function shutterTex() {
  return mat('shutTex', () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 8) { g.fillStyle = '#6d7277'; g.fillRect(0, y, 64, 2); g.fillStyle = '#c3c8cc'; g.fillRect(0, y + 3, 64, 1); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 8); t.colorSpace = THREE.SRGBColorSpace; return t; });
}
// terracotta brick jali panel segment (4.8 × 3.3 m): open joints + one big diamond cut-out + one raised diamond
function jaliTex(withHole) {
  return mat('jaliTex' + withHole, () => {
    const W = 960, H = 660, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const pxm = W / 4.8; const bw = 0.23 * pxm, bh = 0.075 * pxm;
    g.clearRect(0, 0, W, H);
    for (let r = 0, y = 0; y < H; r++, y += bh) {
      for (let x = (r % 2) * bw * 0.5 - bw; x < W; x += bw) {
        const open = r % 2 === 1 && (Math.floor(x / bw) % 2 === 0);
        if (open) continue; // jali gaps
        const k = 0.85 + Math.random() * 0.25;
        g.fillStyle = `rgb(${Math.round(184 * k)},${Math.round(96 * k)},${Math.round(47 * k)})`;
        g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
    // raised darker diamond (between floors, south half)
    const dd = (cx, cy, w, h) => { g.beginPath(); g.moveTo(cx, cy - h / 2); g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + h / 2); g.lineTo(cx - w / 2, cy); g.closePath(); };
    g.save(); dd(W * 0.29, H * 0.96, 1.25 * pxm, 0.85 * pxm); g.clip();
    for (let y = 0; y < H; y += bh) { g.fillStyle = '#7c3a18'; g.fillRect(0, y + 1, W, bh - 2); } g.restore();
    if (withHole) { g.save(); g.globalCompositeOperation = 'destination-out'; dd(W * 0.67, H * 0.42, 1.9 * pxm, 1.25 * pxm); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
    return m;
  });
}

// ---------- helpers ----------
function boxMesh(x0, x1, y0, y1, z0, z1, material) {
  const g = new THREE.BoxGeometry(Math.max(x1 - x0, 0.001), Math.max(y1 - y0, 0.001), Math.max(z1 - z0, 0.001));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  boxProjectUV(g, uvScaleOf(material)); // texture repeats in metres, not stretched per face
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
}
function add(grp, x0, x1, y0, y1, z0, z1, material, col = false) {
  const m = boxMesh(x0, x1, y0, y1, z0, z1, material); grp.add(m);
  if (col) COLLIDERS.push({ x0, x1, z0, z1, y0, y1 });
  return m;
}
export function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), meshes = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.noMerge && !Array.isArray(o.material)) meshes.push(o); });
  for (const o of meshes) {
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = o.material.uuid + (o.castShadow ? 's' : 'n');
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, geos: [] });
    buckets.get(key).geos.push(g); o.parent.remove(o);
  }
  const empties = []; root.traverse((o) => { if (o !== root && !o.isMesh && o.children.length === 0 && o.type === 'Group') empties.push(o); });
  empties.forEach((e) => e.parent && e.parent.remove(e));
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false); b.geos.forEach((g) => g.dispose()); if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast && !b.mat.transparent && !b.mat.userData.isLamp; m.receiveShadow = !b.mat.transparent;
    root.add(m);
  }
  return root;
}

// wall box with a facade skin on its outside face
function wallBox(grp, r, y0, y1, finish, col = true) {
  const [x0, x1, z0, z1] = r;
  if (x1 - x0 < 0.004 || z1 - z0 < 0.004 || y1 - y0 < 0.004) return;
  const out = OUT[finish];
  if (finish === 'jali') { /* drawn separately as a facade panel */ }
  else if (!out) add(grp, x0, x1, y0, y1, z0, z1, finish === 'lift' ? M.white() : finishMat(finish));
  else {
    const sk = 0.02, fm = finishMat(finish), im = themeMats.wall;
    if (out === '-x') { add(grp, x0, x0 + sk, y0, y1, z0, z1, fm); add(grp, x0 + sk, x1, y0, y1, z0, z1, im); }
    if (out === '+x') { add(grp, x0, x1 - sk, y0, y1, z0, z1, im); add(grp, x1 - sk, x1, y0, y1, z0, z1, fm); }
    if (out === '-z') { add(grp, x0, x1, y0, y1, z0, z0 + sk, fm); add(grp, x0, x1, y0, y1, z0 + sk, z1, im); }
    if (out === '+z') { add(grp, x0, x1, y0, y1, z0, z1 - sk, im); add(grp, x0, x1, y0, y1, z1 - sk, z1, fm); }
  }
  if (col && finish !== 'jali') COLLIDERS.push({ x0, x1, z0, z1, y0, y1 });
}

function leaf(grp, o, Fl, hingeAlong, closedDir, len, material, double) {
  const [x0, x1, z0, z1] = o.r; const alongX = x1 - x0 > z1 - z0;
  const s = o.swing[0] === '+' ? 1 : -1, ang = THREE.MathUtils.degToRad(double ? 72 : 80);
  const h = (o.head || 2.1) - 0.03;
  const pivot = new THREE.Group();
  const geo = new THREE.BoxGeometry(len, h, 0.04); geo.translate(len / 2, h / 2, 0);
  const lm = new THREE.Mesh(geo, material); lm.castShadow = true; lm.userData.noMerge = true; pivot.add(lm);
  const hg = new THREE.BoxGeometry(0.03, 0.03, 0.15); hg.translate(len - 0.08, 1.0, 0);
  const hm = new THREE.Mesh(hg, M.brass()); hm.userData.noMerge = true; pivot.add(hm);
  const ca = Math.cos(ang) * closedDir, sn = Math.sin(ang) * s;
  const v = alongX ? { x: ca, z: sn } : { x: sn, z: ca };
  const rotOpen = Math.atan2(-v.z, v.x);
  const rotClosed = alongX ? Math.atan2(0, closedDir) : Math.atan2(-closedDir, 0);
  pivot.rotation.y = rotOpen;
  const cA = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  pivot.position.set(alongX ? hingeAlong : cA, Fl + 0.01, alongX ? cA : hingeAlong);
  grp.add(pivot);
  // Closed leaf as a collider (off while open). Doors start open, as the house was drawn.
  const e0 = Math.min(hingeAlong, hingeAlong + closedDir * len), e1 = Math.max(hingeAlong, hingeAlong + closedDir * len);
  const collider = alongX ? { x0: e0, x1: e1, z0: cA - 0.03, z1: cA + 0.03, y0: Fl, y1: Fl + h, off: true, door: true }
    : { x0: cA - 0.03, x1: cA + 0.03, z0: e0, z1: e1, y0: Fl, y1: Fl + h, off: true, door: true };
  COLLIDERS.push(collider);
  DOORS.push({ pivot, rotOpen, rotClosed, open: true, t: 1, Fl, collider, tag: o.tag, main: !!o.main, double: !!double,
    key: `${Fl.toFixed(2)}|${o.r.join(',')}`, ox: (x0 + x1) / 2, oz: (z0 + z1) / 2,
    cx: alongX ? (hingeAlong + (hingeAlong + closedDir * len)) / 2 : cA, cz: alongX ? cA : (hingeAlong + (hingeAlong + closedDir * len)) / 2 });
}

// one opening: fill wall below sill / above head, plus frame, glass or leaf
function opening(grp, o, Fl, top) {
  const [x0, x1, z0, z1] = o.r; const alongX = x1 - x0 > z1 - z0;
  const a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, n0 = alongX ? z0 : x0, n1 = alongX ? z1 : x1, c = (n0 + n1) / 2;
  const fin = o.out ? { '-x': 'n', '-z': 'e', '+x': 's', '+z': 'w' }[o.out] : 'int';
  const P = (b0, b1, y0, y1, m0, m1, material, col) => (alongX ? add(grp, b0, b1, y0, y1, m0, m1, material, col) : add(grp, m0, m1, y0, y1, b0, b1, material, col));
  const wr = (b0, b1) => (alongX ? [b0, b1, n0, n1] : [n0, n1, b0, b1]);
  const sill = o.sill || 0, head = o.head || 2.1;
  if (o.t === 'lift' && Fl < lv(4) - 0.01) top = Fl < lv(1) ? lv(1) : Fl + L.LEVELS.floorToFloor; // shaft front wall, no slab gap
  if (o.t !== 'box') {
    if (sill > 0) wallBox(grp, wr(a0, a1), Fl, Fl + sill, fin);
    wallBox(grp, wr(a0, a1), Fl + head, top, fin, false);
  }
  const fw = 0.05;
  if (o.t === 'door' || o.t === 'double' || o.t === 'opening' || o.t === 'lift') {
    const fm = o.t === 'opening' ? themeMats.wall : o.t === 'lift' ? M.steel() : o.main || o.tag === 'D' ? M.teak() : M.doorWood();
    if (o.t !== 'opening') { P(a0, a0 + fw, Fl, Fl + head, n0 - 0.01, n1 + 0.01, fm); P(a1 - fw, a1, Fl, Fl + head, n0 - 0.01, n1 + 0.01, fm); P(a0, a1, Fl + head - fw, Fl + head, n0 - 0.01, n1 + 0.01, fm); }
    if (o.t === 'door') leaf(grp, o, Fl, o.hinge === 'b' ? a1 - fw : a0 + fw, o.hinge === 'b' ? -1 : 1, a1 - a0 - 2 * fw - 0.01, M.doorWood());
    if (o.t === 'double') { const half = (a1 - a0 - 2 * fw) / 2 - 0.01; leaf(grp, o, Fl, a0 + fw, 1, half, M.teak(), true); leaf(grp, o, Fl, a1 - fw, -1, half, M.teak(), true); }
    // Lift: frame only. The sliding landing doors, and their colliders, belong to the working
    // lift (elevator.js), which opens them when the car is at this floor.
    return;
  }
  const d0 = c - 0.04, d1 = c + 0.04, fm = M.alu();
  const glassAt = (gc, yS, yH, gm) => {
    P(a0, a1, yS, yS + fw, gc - 0.04, gc + 0.04, fm); P(a0, a1, yH - fw, yH, gc - 0.04, gc + 0.04, fm);
    P(a0, a0 + fw, yS, yH, gc - 0.04, gc + 0.04, fm); P(a1 - fw, a1, yS, yH, gc - 0.04, gc + 0.04, fm);
    P(a0 + fw, a1 - fw, yS + fw, yH - fw, gc - 0.005, gc + 0.005, gm);
    const n = Math.max(1, Math.round((a1 - a0) / 0.6)); for (let i = 1; i < n; i++) { const m = a0 + ((a1 - a0) * i) / n; P(m - 0.02, m + 0.02, yS, yH, gc - 0.035, gc + 0.035, fm); }
  };
  if (o.t === 'slider') {
    const yS = Fl, yH = Fl + head, mid = (a0 + a1) / 2;
    P(a0, a1, yH - fw, yH, d0, d1, fm); P(a0, a1, yS, yS + 0.02, d0, d1, fm);
    P(a0 + fw, mid + 0.04, yS + 0.02, yH - fw, c - 0.03, c - 0.02, M.glass()); P(mid - 0.04, a1 - fw, yS + 0.02, yH - fw, c + 0.02, c + 0.03, M.glass());
    for (const m of [a0, mid - 0.04, mid + 0.02, a1 - 0.04]) P(m, m + 0.04, yS, yH, d0, d1, fm);
    return;
  }
  if (o.t === 'box') {
    // W4: projecting box window — glass plane at the outer face (x 0.15–0.30), sill & lintel projections, 50 mm granite side fins
    const [f0, f1] = o.fins, xo0 = 0.15, xo1 = 0.75; // same 0.60 m depth as the other north boxes
    wallBox(grp, [x0, x1, z0, z1], Fl, Fl + sill, 'n'); wallBox(grp, [x0, x1, z0, z1], Fl + o.head, top, 'n', false);
    add(grp, xo0, xo1, Fl + sill - 0.1, Fl + sill, f0, f1, FM.granite(), true);
    add(grp, xo0, xo1, Fl + o.head, Fl + o.head + 0.1, f0, f1, FM.granite());
    add(grp, xo0, xo1, Fl - 0.15, Fl + sill - 0.1, f0, f1, FM.n());
    add(grp, xo0, xo1, Fl + o.head + 0.1, top, f0, f1, FM.n());
    add(grp, xo0, xo1, Fl + sill, Fl + o.head, f0, f0 + 0.05, FM.granite(), true); add(grp, xo0, xo1, Fl + sill, Fl + o.head, f1 - 0.05, f1, FM.granite(), true);
    const gx = 0.225;
    add(grp, gx - 0.04, gx + 0.04, Fl + sill, Fl + sill + fw, z0, z1, fm); add(grp, gx - 0.04, gx + 0.04, Fl + o.head - fw, Fl + o.head, z0, z1, fm);
    add(grp, gx - 0.005, gx + 0.005, Fl + sill + fw, Fl + o.head - fw, z0, z1, M.glass());
    COLLIDERS.push({ x0: gx - 0.05, x1: gx + 0.05, z0, z1, y0: Fl + sill, y1: Fl + o.head });
    // Mullions run the full schedule opening: sill 0.30 to lintel 2.70 (clear 2.40).
    for (let i = 1; i < 4; i++) { const m = z0 + ((z1 - z0) * i) / 4; add(grp, gx - 0.035, gx + 0.035, Fl + sill, Fl + o.head, m - 0.02, m + 0.02, fm); }
    return;
  }
  glassAt(c, Fl + sill, Fl + head, o.t === 'vent' ? M.frosted() : M.glass());
  if (o.t !== 'vent') COLLIDERS.push(alongX ? { x0: a0, x1: a1, z0: n0, z1: n1, y0: Fl + sill, y1: Fl + head } : { x0: n0, x1: n1, z0: a0, z1: a1, y0: Fl + sill, y1: Fl + head });
  // grey window surround on west & south faces (from the elevations)
  if (o.out === '+z' || o.out === '+x') {
    const s = o.out[0] === '+' ? 1 : -1, fo = s > 0 ? n1 : n0, a = 0.1, pr = 0.08;
    const m0 = s > 0 ? fo : fo - pr, m1 = s > 0 ? fo + pr : fo;
    P(a0 - a, a1 + a, Fl + head, Fl + head + a, m0, m1, FM.greyFrame()); P(a0 - a, a1 + a, Fl + sill - a, Fl + sill, m0, m1, FM.greyFrame());
    P(a0 - a, a0, Fl + sill - a, Fl + head + a, m0, m1, FM.greyFrame()); P(a1, a1 + a, Fl + sill - a, Fl + head + a, m0, m1, FM.greyFrame());
  }
}

function bathTiles(grp, room, Fl, walls, openings) {
  const [x0, x1] = room.x, [z0, z1] = room.z, hgt = 2.1, ins = 0.006;
  const sides = [{ ax: 'x', c: z0 + ins, a: [x0, x1] }, { ax: 'x', c: z1 - ins, a: [x0, x1] }, { ax: 'z', c: x0 + ins, a: [z0, z1] }, { ax: 'z', c: x1 - ins, a: [z0, z1] }];
  for (const s of sides) {
    const holes = openings.filter((o) => {
      const [ox0, ox1, oz0, oz1] = o.r; const alongX = ox1 - ox0 > oz1 - oz0;
      if ((s.ax === 'x') !== alongX) return false;
      const n0 = alongX ? oz0 : ox0, n1 = alongX ? oz1 : ox1, b0 = alongX ? ox0 : oz0, b1 = alongX ? ox1 : oz1;
      return s.c >= n0 - 0.03 && s.c <= n1 + 0.03 && b1 > s.a[0] && b0 < s.a[1];
    }).map((o) => { const alongX = o.r[1] - o.r[0] > o.r[3] - o.r[2]; return { b0: alongX ? o.r[0] : o.r[2], b1: alongX ? o.r[1] : o.r[3], sill: o.sill || 0 }; }).sort((a, b) => a.b0 - b.b0);
    let cur = s.a[0];
    const piece = (b0, b1, ya, yb) => { if (b1 - b0 > 0.01 && yb > ya) (s.ax === 'x' ? add(grp, b0, b1, Fl + ya, Fl + yb, s.c - 0.004, s.c + 0.004, themeMats.bathWall) : add(grp, s.c - 0.004, s.c + 0.004, Fl + ya, Fl + yb, b0, b1, themeMats.bathWall)); };
    for (const h of holes) { piece(cur, Math.max(cur, h.b0), 0, hgt); if (h.sill > 0) piece(h.b0, h.b1, 0, Math.min(h.sill, hgt)); cur = Math.max(cur, h.b1); }
    piece(cur, s.a[1], 0, hgt);
  }
}

function railing(grp, r, Fl, h = 1.0) {
  const P = (a0, a1, y0, y1, m0, m1, m, col) => (r.axis === 'x' ? add(grp, a0, a1, y0, y1, m0, m1, m, col) : add(grp, m0, m1, y0, y1, a0, a1, m, col));
  if (r.kind === 'ms') {
    P(r.from, r.to, Fl + h - 0.04, Fl + h, r.c - 0.02, r.c + 0.02, M.grille());
    P(r.from, r.to, Fl + 0.08, Fl + 0.12, r.c - 0.015, r.c + 0.015, M.grille());
    for (let t = r.from; t <= r.to; t += 0.12) P(t, t + 0.015, Fl + 0.08, Fl + h, r.c - 0.008, r.c + 0.008, M.grille());
  } else {
    P(r.from, r.to, Fl + 0.05, Fl + h, r.c - 0.006, r.c + 0.006, M.glass());
    P(r.from, r.to, Fl + h, Fl + h + 0.05, r.c - 0.025, r.c + 0.025, M.steel());
  }
  COLLIDERS.push(r.axis === 'x' ? { x0: r.from, x1: r.to, z0: r.c - 0.05, z1: r.c + 0.05, y0: Fl, y1: Fl + h } : { x0: r.c - 0.05, x1: r.c + 0.05, z0: r.from, z1: r.to, y0: Fl, y1: Fl + h });
}
function barRailing(grp, r, Fl) { // 3 horizontal MS bars (terrace)
  const P = (a0, a1, y0, y1, m0, m1, m) => (r.axis === 'x' ? add(grp, a0, a1, y0, y1, m0, m1, m) : add(grp, m0, m1, y0, y1, a0, a1, m));
  for (const y of [0.35, 0.7, 1.05]) P(r.from, r.to, Fl + y, Fl + y + 0.06, r.c - 0.03, r.c + 0.03, FM.acp());
  for (let t = r.from; t <= r.to + 0.01; t += 1.2) P(Math.min(t, r.to - 0.05), Math.min(t, r.to - 0.05) + 0.05, Fl, Fl + 1.15, r.c - 0.03, r.c + 0.03, FM.acp());
  COLLIDERS.push(r.axis === 'x' ? { x0: r.from, x1: r.to, z0: r.c - 0.05, z1: r.c + 0.05, y0: Fl, y1: Fl + 1.2 } : { x0: r.c - 0.05, x1: r.c + 0.05, z0: r.from, z1: r.to, y0: Fl, y1: Fl + 1.2 });
}

const slabMats = () => mat('slabArr', () => [FM.groove(), FM.groove(), M.concrete(), M.ceiling(), FM.groove(), FM.groove()]);
function slab(grp, Fl, rects) {
  const y0 = Fl - L.LEVELS.slab;
  // First-floor slab is the stilt soffit (3.90–4.05). The walk body starts 0.35 m
  // above the feet, so standing on this floor does not meet the box.
  const stilt = Fl === lv(1);
  for (const [x0, x1, z0, z1] of rects) {
    const m = boxMesh(x0, x1, y0, Fl, z0, z1, slabMats());
    m.userData.noMerge = true;
    grp.add(m);
    if (stilt) COLLIDERS.push({ x0, x1, z0, z1, y0, y1: Fl });
  }
}

// ---------- stair (21 risers × 157 mm, from the staircase detail) ----------
// U-shaped stair wrapped round the lift: flight 1 (+z, south side), landing, flight 2 (−x, rear),
// landing, flight 3 (−z, north side) arriving in the next floor's lobby at x 8.00–9.28.
// Each tread is a 0.30 m-deep block whose underside follows the flight (stepped soffit), and each
// landing is a 150 mm slab. The flight one storey up therefore leaves full headroom over this one.
// (It used to be solid from the floor up, which stacked into a 3.3 m wall in every lobby, in front
// of the flat's main door and beside the lift, and closed the way down.)
const R = L.LEVELS.riser;
export const STAIR = { waist: 0.32, landing: 0.15, railH: 0.9 };
function step(grp, x0, x1, z0, z1, top, Fl, material) {
  add(grp, x0, x1, Math.max(Fl - L.LEVELS.slab, top - STAIR.waist), top, z0, z1, material);
}
function stairs(grp, Fl) {
  const st = themeMats.stone;
  for (let i = 0; i < 6; i++) step(grp, 11.23, 12.50, 7.45 + i * 0.3, 7.75 + i * 0.3, Fl + (i + 1) * R, Fl, st);
  add(grp, 11.15, 12.50, Fl + 7 * R - STAIR.landing, Fl + 7 * R, 9.25, 10.45, st);
  for (let i = 0; i < 6; i++) step(grp, 11.15 - (i + 1) * 0.3, 11.15 - i * 0.3, 9.25, 10.45, Fl + (8 + i) * R, Fl, st);
  add(grp, 8.00, 9.35, Fl + 14 * R - STAIR.landing, Fl + 14 * R, 9.25, 10.45, st);
  for (let i = 0; i < 6; i++) step(grp, 8.00, 9.28, 8.95 - i * 0.3, 9.25 - i * 0.3, Fl + (15 + i) * R, Fl, st);
  // The 21st riser lands on the next floor's lobby slab (FLAT_SLAB covers z ≤ 7.45), so no block here.
  stairRails(grp, Fl);
  LAMPS.push({ x: 10.25, y: Fl + CEIL - 0.05, z: 6.8, type: 'ceiling' });
}
// Round SS handrails, 900 mm above the nosing line, wall-mounted on brackets: one on the lift
// side and one on the outer wall of every flight.
function rail(grp, a, b, material) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(0.021, 0.021, len, 10);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(A.x, A.y, A.z);
  const m = new THREE.Mesh(g, material); m.castShadow = true; grp.add(m);
  // brackets back to the wall every ~0.9 m
  const n = Math.max(2, Math.round(len / 0.9));
  for (let i = 0; i <= n; i++) {
    if (i === 0 || i === n) continue;
    const p = A.clone().lerp(B, i / n);
    const bg = new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6); bg.translate(p.x, p.y - 0.045, p.z);
    grp.add(new THREE.Mesh(bg, material));
  }
}
function stairRails(grp, Fl) {
  const s = M.steel(), h = STAIR.railH, y = (r) => Fl + r * R + h;
  const off = 0.06;
  // flight 1 along +z: risers 1..6 between z 7.45 and 9.25
  rail(grp, [11.23 + off, y(1), 7.45], [11.23 + off, y(7), 9.25], s);
  rail(grp, [12.50 - off, y(1), 7.45], [12.50 - off, y(7), 9.25], s);
  // flight 2 along −x: risers 8..13 between x 11.15 and 9.35
  rail(grp, [11.15, y(8), 9.25 + off], [9.35, y(14), 9.25 + off], s);
  rail(grp, [11.15, y(8), 10.45 - off], [9.35, y(14), 10.45 - off], s);
  // flight 3 along −z: risers 15..20 between z 9.25 and 7.45
  rail(grp, [9.28 - off, y(15), 9.25], [9.28 - off, y(21), 7.45], s);
  rail(grp, [8.00 + off, y(15), 9.25], [8.00 + off, y(21), 7.45], s);
}

function lampDisc(grp, x, y, z, r = 0.08) { const g = new THREE.CylinderGeometry(r, r, 0.02, 16); g.translate(x, y, z); grp.add(new THREE.Mesh(g, lampMat())); }

// facade elements that run the full height, split per level for the dollhouse
function facadeSegment(grp, y0, y1, withHole, isTop) {
  // terracotta brick jali panel in front of the kitchens (east face, x 7.85–12.65)
  const jp = F.jaliPanel; const g = new THREE.PlaneGeometry(jp.x[1] - jp.x[0] - 0.24, y1 - y0);
  const m = new THREE.Mesh(g, jaliTex(withHole)); m.position.set((jp.x[0] + jp.x[1]) / 2, (y0 + y1) / 2, 0.78); m.rotation.y = Math.PI; m.userData.noMerge = true; m.castShadow = true; grp.add(m);
  add(grp, jp.x[0], jp.x[0] + 0.12, y0, y1, 0.6, 0.9, FM.greyFrame()); add(grp, jp.x[1] - 0.12, jp.x[1], y0, y1, 0.6, 0.9, FM.greyFrame());
  // terracotta brick-jali on the north duct (x 0.20–0.30, z 9.25–11.22) — north elevation
  const dg = new THREE.PlaneGeometry(11.22 - 9.25, y1 - y0); const dm = new THREE.Mesh(dg, jaliTex(false)); dm.position.set(0.20, (y0 + y1) / 2, (9.25 + 11.22) / 2); dm.rotation.y = -Math.PI / 2; dm.userData.noMerge = true; dm.castShadow = true; grp.add(dm);
  // devghar grey full-height panel (east face, north end) with 25 mm grooves
  const dp = F.devgharPanel; add(grp, dp.x[0], dp.x[1], y0, y1, dp.z[0] - 0.012, dp.z[1], FM.n()); // 12 mm proud so it never z-fights the coplanar wall behind (self-shadowed black in Cycles)
  add(grp, dp.x[0], dp.x[1], y0 + 0.13, y0 + 0.155, dp.z[0] - 0.005, dp.z[0], FM.groove());
}

function grooves(grp, Fl) { // 25 mm grooves on N / S / W faces at slab level
  const y = Fl - 0.1, gm = FM.groove();
  add(grp, 0.735, 0.75, y, y + 0.025, 0.23, 15.25, gm); add(grp, 12.65, 12.665, y, y + 0.025, 0.6, 15.1, gm); add(grp, 0.75, 12.65, y, y + 0.025, 15.10, 15.115, gm);
}
function acpBands(grp, Fl) { // dark ACP fascia under balconies / utility (elevations)
  add(grp, 3.25, 7.85, Fl - 0.6, Fl + 0.05, 0.18, 0.24, FM.acp());
  add(grp, 0.69, 0.75, Fl - 0.6, Fl + 0.05, 6.10, 9.10, FM.acp());
  add(grp, 12.80, 12.86, Fl - 0.45, Fl + 0.05, 3.85, 5.95, FM.n());
}

// Steep roof on a north box: high at xInner (against the wall), low at xOuter.
function slopeCap(grp, xOuter, xInner, yBase, yOuter, yInner, z0, z1, material) {
  const A = [xOuter, yOuter, z0], B = [xInner, yInner, z0], C = [xInner, yInner, z1], D = [xOuter, yOuter, z1];
  const A2 = [xOuter, yBase, z0], B2 = [xInner, yBase, z0], C2 = [xInner, yBase, z1], D2 = [xOuter, yBase, z1];
  const positions = [];
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  tri(A, B, D); tri(B, C, D);
  tri(A2, D2, B2); tri(B2, D2, C2);
  tri(A, D, A2); tri(D, D2, A2);
  tri(B, B2, C); tri(B2, C2, C);
  tri(A, A2, B); tri(A2, B2, B);
  tri(D, C, D2); tri(C, C2, D2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  boxProjectUV(g, uvScaleOf(material));
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  grp.add(m);
}

// ---------- levels ----------
function buildFlat(n) {
  const grp = new THREE.Group(); grp.name = 'level' + n;
  const Fl = lv(n), top = Fl + CEIL;
  slab(grp, Fl, L.FLAT_SLAB);
  const slopeZs = [[1.32, 2.60], [5.10, 6.10], [13.88, 15.26]];
  for (const w of L.FLAT_WALLS) {
    const sloped = w[4] === 'greyFrame' && w[0] === 0.15 && w[1] === 0.75 && slopeZs.some(([a, b]) => a === w[2] && b === w[3]);
    // Lift shaft walls stand in the open well, where there is no slab: run them up to the next
    // floor so the shaft has no 150 mm slit at every slab level.
    wallBox(grp, w, Fl, sloped ? top - 0.92 : w[4] === 'lift' ? Fl + L.LEVELS.floorToFloor : top, w[4]);
  }
  for (const o of L.FLAT_OPENINGS) opening(grp, o, Fl, top);
  for (const r of L.ROOMS) {
    const mtl = { tile: themeMats.floorTile, wood: themeMats.floorWood, bath: themeMats.bathFloor, balcony: themeMats.balcony, stone: themeMats.stone }[r.floor] || themeMats.floorTile;
    const sunk = r.floor === 'bath' ? -0.005 : 0.003; // toilets & balconies are 200 mm sunk slabs, finished flush
    grp.add(floorPlane(r.x[0], r.x[1], r.z[0], r.z[1], Fl + sunk + 0.006, mtl, 1.2));
    if (r.floor === 'bath') bathTiles(grp, r, Fl, L.FLAT_WALLS, L.FLAT_OPENINGS);
  }
  grp.add(floorPlane(8.0, 12.5, 6.10, 7.45, Fl + 0.006, themeMats.stone));
  grp.add(floorPlane(7.85, 8.0, 3.70, 5.95, Fl + 0.006, themeMats.floorTile));
  grp.add(floorPlane(8.0, 9.2, 4.59, 4.74, Fl + 0.006, themeMats.floorTile));
  for (const r of L.FLAT_RAILINGS) railing(grp, r, Fl, r.h || 1.0);
  // W5 bay: sill 0.60, lintel 2.40, projection 0.60 (to Y 15.70). Seat stops at the glass line.
  add(grp, 7.48, 9.87, Fl, Fl + 0.6, 15.10, 15.55, themeMats.floorWood, true);
  add(grp, 7.32, 10.03, Fl + 2.4, Fl + CEIL, 15.10, 15.70, FM.s());
  // north box tops: steep slope, high against the wall, falling to the outer face (~56°)
  for (const [z0, z1] of slopeZs) slopeCap(grp, 0.15, 0.75, top - 0.92, top - 0.84, top - 0.02, z0, z1, FM.greyFrame());
  stairs(grp, Fl); grooves(grp, Fl); acpBands(grp, Fl);
  return grp;
}

function buildGround() {
  const grp = new THREE.Group(); grp.name = 'level0';
  const G = L.GROUND, Fl = lv(0), top = lv(1) - L.LEVELS.slab; // 3.90 slab soffit
  for (const w of G.walls) wallBox(grp, w, 0, w[4] === 'lift' ? lv(1) : top, w[4] === 'int' ? 'int' : w[4]);
  for (const o of G.openings) opening(grp, o, Fl, top);
  // shop fronts: rolling shutters (raised) with shutter boxes, and front beam
  for (const [a, b] of G.shutters) {
    add(grp, a, b, Fl + 2.75, top, 1.60, 1.75, FM.e());
    add(grp, a, b, Fl + 2.45, Fl + 2.75, 1.52, 1.75, FM.shutter());
    add(grp, a, a + 0.04, Fl, Fl + 2.45, 1.62, 1.72, M.alu()); add(grp, b - 0.04, b, Fl, Fl + 2.45, 1.62, 1.72, M.alu());
  }
  // plinths (+0.75): shops & core
  add(grp, 1.70, 12.65, 0, Fl - 0.004, 1.60, 6.10, FM.n()); add(grp, 7.85, 12.65, 0, Fl - 0.004, 6.10, 10.60, FM.n());
  for (const s of G.shops) grp.add(floorPlane(s.x[0], s.x[1], s.z[0], s.z[1], Fl + 0.002, themeMats.floorTile));
  grp.add(floorPlane(8.0, 12.5, 6.10, 10.45, Fl + 0.002, themeMats.stone));
  // front steps: 5 × 150 risers
  const fs = G.frontSteps;
  fs.edges.forEach((e, i) => add(grp, fs.x[0], fs.x[1], 0, (i + 1) * fs.riser, e, fs.landingTo, M.paver()));
  // stepped walkway from the north road (940 mm treads)
  const wk = G.walkway; const xs = [wk.x[0], ...wk.risersAt, wk.x[1]];
  for (let i = 0; i < xs.length - 1; i++) { const h = i * wk.riser; if (h > 0) add(grp, xs[i], xs[i + 1], 0, h, wk.z[0], wk.z[1], M.paver()); }
  grp.add(floorPlane(wk.x[0], wk.risersAt[0], wk.z[0], wk.z[1], 0.012, M.paver(), 2.4));
  add(grp, G.upstand[0], G.upstand[1], 0, G.upstand[4] + 0.45, G.upstand[2], G.upstand[3], FM.n(), true);
  // parking slab (+0.45) and ramp
  add(grp, G.parking.x[0], G.parking.x[1], 0, G.parking.level, G.parking.z[0], G.parking.z[1], M.concrete());
  const rp = G.ramp, rg = new THREE.PlaneGeometry(rp.x[1] - rp.x[0], rp.z[1] - rp.z[0]); rg.rotateX(-Math.PI / 2);
  const rm = new THREE.Mesh(rg, M.concrete()); rm.rotation.z = Math.atan2(rp.to - rp.from, rp.x[1] - rp.x[0]); rm.position.set((rp.x[0] + rp.x[1]) / 2, (rp.from + rp.to) / 2 + 0.01, (rp.z[0] + rp.z[1]) / 2); rm.receiveShadow = true; rm.userData.noMerge = true; grp.add(rm);
  for (const [x0, x1, z0, z1] of Object.values(G.columns)) add(grp, x0, x1, 0, top, z0, z1, FM.e(), true);
  // underground water tank cover in the forecourt
  add(grp, G.ugwt.x[0], G.ugwt.x[1], 0, 0.05, G.ugwt.z[0], G.ugwt.z[1], M.concrete());
  const mh = G.ugwt.manhole; add(grp, mh[0], mh[1], 0.05, 0.08, mh[2], mh[3], M.alu());
  stairs(grp, Fl);
  for (const p of [[6.0, 11.5], [10.5, 11.5], [6.0, 14.0], [10.5, 14.0], [4.0, 7.0]]) { LAMPS.push({ x: p[0], y: top - 0.02, z: p[1], type: 'ceiling' }); lampDisc(grp, p[0], top - 0.02, p[1], 0.12); }
  for (const s of G.shops) LAMPS.push({ x: (s.x[0] + s.x[1]) / 2, y: top - 0.02, z: (s.z[0] + s.z[1]) / 2, type: 'ceiling' });
  return grp;
}

function buildTerrace() {
  const grp = new THREE.Group(); grp.name = 'level4';
  const Fl = lv(4), TT = L.TERRACE;
  slab(grp, Fl, L.FLAT_SLAB);
  const tf = mat('terraceTile', () => new THREE.MeshStandardMaterial({ map: T.tile('#cdbfae', false), normalMap: N.tile(), roughness: 0.8 }));
  for (const [x0, x1, z0, z1] of L.FLAT_SLAB) grp.add(floorPlane(x0, x1, z0, z1, Fl + 0.004, tf, 1.2));
  // parapet 1.2 m (solid) with 3-bar MS railings where the elevations show them
  const pt = 0.15, ph = 1.2, solid = (x0, x1, z0, z1, f) => wallBox(grp, [x0, x1, z0, z1], Fl, Fl + ph, f);
  solid(0.75, 0.90, 0.23, 2.65, 'n'); solid(0.75, 0.90, 5.05, 11.42, 'n'); solid(0.75, 0.90, 13.83, 15.10, 'n');
  solid(0.75, 12.65, 14.95, 15.10, 'w'); solid(12.50, 12.65, 0.60, 15.10, 's');
  for (const r of TT.barRailings) barRailing(grp, r, Fl);
  // headroom room over the core (+17.25) with terrace double door
  const hr = TT.headroom, ht = hr.top - 0.15;
  const d = hr.door;
  wallBox(grp, [hr.x[0], d[0], hr.z[0], hr.z[0] + 0.15], Fl, ht, 'e'); wallBox(grp, [d[1], hr.x[1], hr.z[0], hr.z[0] + 0.15], Fl, ht, 'e');
  opening(grp, { r: [d[0], d[1], hr.z[0], hr.z[0] + 0.15], t: 'double', head: 2.4, swing: '-z' }, Fl, ht);
  wallBox(grp, [hr.x[0], hr.x[0] + 0.15, hr.z[0], hr.z[1]], Fl, ht, 's');
  wallBox(grp, [hr.x[1] - 0.15, hr.x[1], hr.z[0], hr.z[1]], Fl, ht, 's');
  wallBox(grp, [hr.x[0], hr.x[1], hr.z[1] - 0.15, hr.z[1]], Fl, ht, 'w');
  for (const w of L.FLAT_WALLS.filter((w) => w[4] === 'lift')) wallBox(grp, w, Fl, ht, 'lift');
  // The lift serves the terrace too: landing door, frame and lintel like the floors below.
  opening(grp, L.FLAT_OPENINGS.find((o) => o.tag === 'LIFT'), Fl, ht);
  // Stair well beside the lift (above flight 1 of the 3rd-floor stair) was open to a 3 m drop
  // with nothing round it. Close it with a wall on a 150 mm edge beam, full height of the room.
  const tw = L.TERRACE.wellWall;
  add(grp, tw[0], tw[1], Fl - L.LEVELS.slab, Fl, tw[2], tw[3], M.concrete());
  wallBox(grp, tw, Fl, ht, 'int');
  add(grp, hr.x[0] - 0.05, hr.x[1] + 0.05, ht, hr.top, hr.z[0] - 0.05, hr.z[1] + 0.05, FM.e());
  grp.add(floorPlane(8.0, 12.5, 6.10, 7.45, Fl + 0.006, themeMats.stone));
  LAMPS.push({ x: 10.25, y: ht - 0.05, z: 6.8, type: 'ceiling' });
  // front top band (white) at +17.25 spanning the facade, and the "Kukade Residency" lettering on it
  const tb = F.topBand; add(grp, tb.x[0], tb.x[1], tb.y[0], tb.y[1], tb.z[0], tb.z[1], FM.e());
  add(grp, 0.15, 0.90, Fl, tb.y[1], 0.0, 0.30, FM.n()); // north-east corner pier carrying the band
  const sg = F.sign, sm = mat('signMat', () => new THREE.MeshStandardMaterial({ map: T.sign(sg.text), transparent: true, roughness: 0.4, metalness: 0.6, emissive: '#c9a14a', emissiveMap: T.sign(sg.text), emissiveIntensity: 0.1 }));
  sm.userData.isLamp = true;
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3), sm); sp.rotation.y = Math.PI; sp.position.set((sg.x[0] + sg.x[1]) / 2, (sg.y[0] + sg.y[1]) / 2, -0.01); sp.scale.set(1, 1, 1); sp.userData.noMerge = true; grp.add(sp);
  for (const [x, z] of [[2.0, 8.0], [5.0, 13.5], [12.0, 13.5], [5.5, 2.6]]) add(grp, x - 0.4, x + 0.4, Fl, Fl + 0.45, z - 0.4, z + 0.4, M.terracotta(), true);
  return grp;
}
// Shade trees beyond the compound wall (procedural, see foliage.js).
let treeSeed = 11;
function tree(grp, x, z, s = 1) {
  grp.add(makeTree(x, -0.32, z, s * 0.95, treeSeed % 3 ? 'shade' : 'upright', treeSeed++));
}
function buildSite() {
  const grp = new THREE.Group(); grp.name = 'site';
  grp.add(floorPlane(-260, 260, -260, 260, -0.32, M.grass(), 4)); // runs out into the fog, no visible edge
  // plot (paved forecourt at road level 0.00) from the plot boundary
  const shape = new THREE.Shape(L.SITE.plot.map(([x, z]) => new THREE.Vector2(x, -z)));
  const pg = new THREE.ShapeGeometry(shape); pg.rotateX(-Math.PI / 2);
  const p = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
  const pm = new THREE.Mesh(pg, M.paver()); pm.position.y = 0.001; pm.receiveShadow = true; pm.userData.noMerge = true; grp.add(pm);
  add(grp, -1.3, 14.1, -0.32, 0, 5, 16.6, M.paver()); // plinth of plot under paving
  // roads: east (front, −0.30) and north (0.00); footpaths
  grp.add(floorPlane(-40, 40, -14, -3.2, -0.3, M.asphalt(), 6));
  grp.add(floorPlane(-14, -3.0, -3.2, 40, -0.02, M.asphalt(), 6));
  for (let x = -38; x < 40; x += 4) add(grp, x, x + 2, -0.295, -0.29, -8.7, -8.55, M.white());
  for (let z = -2; z < 40; z += 4) add(grp, -8.6, -8.45, -0.015, -0.01, z, z + 2, M.white());
  // compound wall along west & south boundaries (1.5 m, beige) ; road frontages left open
  const cw = (x0, x1, z0, z1) => { add(grp, x0, x1, 0, 1.5, z0, z1, M.beige(), true); add(grp, x0 - 0.02, x1 + 0.02, 1.5, 1.54, z0 - 0.02, z1 + 0.02, FM.acp()); };
  cw(-1.3, 14.1, 16.6, 16.8); cw(14.1, 14.3, -0.22, 16.8);
  // (−16, −6) and (20, −8) stood in the east carriageway and (−6, 20) in the north road; dropped.
  for (const [x, z, s] of [[-16, 10, 1], [-16, 26, 1.3], [20, 8, 1.3], [20, 22, 1], [5, 21, 1.2]]) tree(grp, x, z, s);
  add(grp, -3.4, -3.3, 0, 5.5, 1.0, 1.1, M.alu()); add(grp, -3.4, -2.4, 5.5, 5.58, 0.98, 1.12, M.alu());
  add(grp, -2.8, -2.4, 5.45, 5.5, 1.0, 1.1, lampMat('#ffd9a0')); LAMPS.push({ x: -2.6, y: 5.4, z: 1.05, type: 'lamp' });
  return grp;
}

export function buildHouse() {
  COLLIDERS.length = 0; LAMPS.length = 0; DOORS.length = 0;
  const levels = [buildGround(), buildFlat(1), buildFlat(2), buildFlat(3), buildTerrace()];
  // full-height facade elements, split per level so the dollhouse can hide upper floors
  facadeSegment(levels[1], lv(1) - 0.15, lv(2) - 0.15, true); facadeSegment(levels[2], lv(2) - 0.15, lv(3) - 0.15, true);
  facadeSegment(levels[3], lv(3) - 0.15, lv(4) - 0.15, true); facadeSegment(levels[4], lv(4) - 0.15, L.LEVELS.headroomTop - 0.3, true, true);
  for (const l of LAMPS) l.level = l.y < 4 ? 0 : Math.max(1, Math.min(4, Math.floor((l.y - 4.05) / 3.3) + 1));
  const site = buildSite();
  levels.forEach(mergeByMaterial); mergeByMaterial(site);
  return { levels, site, colliders: COLLIDERS, lamps: LAMPS, doors: DOORS };
}

// ---------- walkable heights ----------
const inR = (x, z, r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
// Tread index for a 0.30 m run. Returns 0..5, or -1 off the six treads.
// Inclusive at both ends: a point a hair past the last nosing (floating-point drift while walking)
// used to fall between the flight and the landing and read as "no floor".
const tread = (d) => (d < -1e-6 || d > 1.8 + 1e-6 ? -1 : Math.min(5, Math.max(0, Math.floor(d / 0.3 + 1e-9))));
// Heights are the tread tops from stairs(): 1R–6R, landing 7R, 8R–13R, landing 14R, 15R–20R, arrival 21R.
function stairH(x, z, b) {
  const Fb = lv(b);
  let i;
  if (x >= 11.23 && x <= 12.50 && (i = tread(z - 7.45)) >= 0) return Fb + (i + 1) * R;
  if (z >= 9.25 && z <= 10.45 && (i = tread(11.15 - x)) >= 0) return Fb + (8 + i) * R;
  if (x >= 8 && x <= 9.28 && (i = tread(9.25 - z)) >= 0) return Fb + (15 + i) * R;
  // Arrival: the next floor's lobby itself (21 × 157 = 3.297, the last riser takes up the 3 mm).
  if (x >= 8 && x <= 9.28 && z >= 7.15 && z <= 7.45 + 1e-6) return Fb + L.LEVELS.floorToFloor; // tolerance: tread() rounds 7.45+ε to the 7th tread
  if (x >= 11.15 && x <= 12.50 && z >= 9.25 && z <= 10.45) return Fb + 7 * R;
  if (x >= 8 && x <= 9.35 && z >= 9.25 && z <= 10.45) return Fb + 14 * R;
  return null;
}
const FLAT = [[0.75, 12.65, 0.23, 15.10], [0.0, 3.25, 0.0, 0.23], [12.65, 12.80, 3.85, 5.95], [7.48, 9.87, 15.10, 15.55], [0.15, 0.75, 2.60, 5.10], [0.15, 0.75, 11.38, 13.87]];
const LEVELF = (y) => { if (y < 2.5) return 0; return Math.max(1, Math.min(4, Math.round((y - 4.05) / 3.3) + 1)); };
export function groundHeight(x, z, y) {
  // Open well, including the lift shaft (FLAT_SLAB leaves both out). z > 7.45 keeps the lobby edge.
  const inWell = x >= 8 && x <= 12.5 && z > 7.45 && z <= 10.45;
  const onArrival = x >= 8 && x <= 9.28 && z >= 7.15 && z <= 7.45;
  if (inWell || onArrival) {
    let best = null; const k = LEVELF(y);
    if (k === 0 && inWell) {
      // Ground floor: the core has a solid slab at +0.75 under the first stair. A tread you can step
      // onto (≤ 0.5 m up) is the floor; a flight high enough overhead (≥ 2.0 m clear below its
      // underside) is walked under; anything in between is too low to pass. Before, the walker
      // was put on the flight above the lobby door (3 m up) and stopped dead there.
      const t = stairH(x, z, 0);
      if (t == null) return 0.75;
      if (t <= y + 0.5) return t;
      return t - STAIR.waist - 0.75 >= 2.0 ? 0.75 : null;
    }
    const consider = (h) => { if (h != null && (best == null || Math.abs(h - y) < Math.abs(best - y))) best = h; };
    for (const b of [k - 1, k]) if (b >= 0 && b <= 3) consider(stairH(x, z, b));
    // Arrival xz is also the lobby slab. Keep the nearer of the two so the floor below stays walkable.
    if (best != null && onArrival) {
      const lobby = k === 0 ? 0.75 : lv(k);
      if (Math.abs(lobby - y) < Math.abs(best - y)) best = lobby;
      if (k > 0) { const below = k === 1 ? 0.75 : lv(k - 1); if (Math.abs(below - y) < Math.abs(best - y)) best = below; }
    }
    if (best != null) return best;
    // Ground floor has a slab across the core. Upper floors do not — don't fill the void from FLAT.
    if (k === 0 && inWell) return 0.75;
    if (inWell) return null;
  }
  const k = LEVELF(y);
  if (k === 0) {
    const G = L.GROUND;
    if (inR(x, z, [1.70, 12.65, 1.60, 6.10]) || inR(x, z, [7.85, 12.5, 6.10, 10.45])) return 0.75;
    if (inR(x, z, [1.70, 12.65, -0.35, 1.60])) { let h = 0; G.frontSteps.edges.forEach((e, i) => { if (z >= e) h = (i + 1) * 0.15; }); return h; }
    if (inR(x, z, [G.walkway.x[0], G.walkway.x[1], G.walkway.z[0], G.walkway.z[1]])) { let h = 0; G.walkway.risersAt.forEach((r, i) => { if (x >= r) h = (i + 1) * 0.15; }); return h; }
    if (inR(x, z, [1.95, 12.65, 8.05, 15.10])) return 0.45;
    if (inR(x, z, [G.ramp.x[0], G.ramp.x[1], 7.90, 15.10])) return Math.max(0, ((x - G.ramp.x[0]) / (G.ramp.x[1] - G.ramp.x[0])) * 0.45);
    if (z < -0.35 && z < -2.62 + 0.1557 * (x + 1.3) - 0.2) return -0.3;
    if (inR(x, z, [-40, 40, -40, 40])) return 0;
    return null;
  }
  for (const r of FLAT) if (inR(x, z, r)) return lv(k);
  return null;
}
export function roomAt(x, z, y) {
  const k = LEVELF(y);
  // In the stair well (beside and behind the lift) on any floor: the staircase itself.
  const onFloor = [0.75, lv(1), lv(2), lv(3), lv(4)].some((f) => Math.abs(y - f) < 0.05);
  if (!onFloor && x >= 8 && x <= 12.5 && z > 7.45 && z <= 10.45 && !(x > 9.28 && x < 11.23 && z < 9.25)) return 'Staircase';
  if (x >= 9.43 && x <= 11.08 && z > 7.45 && z < 9.10) return 'Lift';
  if (k >= 1 && k <= 3) {
    for (const r of L.ROOMS) if (inR(x, z, [r.x[0], r.x[1], r.z[0], r.z[1]])) return r.name;
    if (inR(x, z, [8.0, 12.5, 6.10, 10.45])) return 'Lift & Stair Lobby';
    return null;
  }
  if (k === 0) {
    for (const s of L.GROUND.shops) if (inR(x, z, [s.x[0], s.x[1], s.z[0], s.z[1]])) return s.name;
    if (inR(x, z, [8.0, 12.5, 6.10, 10.45])) return 'Lift & Stair Lobby';
    if (inR(x, z, [-0.95, 7.85, 6.10, 7.90])) return 'Entrance Walkway';
    if (inR(x, z, [-0.95, 12.65, 7.90, 15.10])) return 'Stilt Parking';
    if (inR(x, z, [-1.3, 14.1, -2.6, 16.6])) return 'Forecourt';
    return 'Main Road';
  }
  if (k === 4) return inR(x, z, [7.85, 12.65, 5.95, 10.60]) ? 'Lift & Stair Lobby' : 'Terrace';
  return null;
}
