// Procedural trees and shrub foliage. Replaces the four-icosahedron "lollipop" trees.
//
// A tree is three meshes that share one local frame (base of the trunk at the origin):
//   trunk  – tapered trunk plus branches running out to each leaf cluster (bark material)
//   core   – a small, dark, irregular volume inside each cluster so the crown never looks hollow
//   leaves – alpha-tested leaf cards around each cluster, with normals bent outward from
//            the cluster centre (soft, rounded canopy shading) and per-card colour variation
//
// Geometry is generated with plain arrays and a seeded RNG, so a tree with the same seed is
// identical every run and in the GLB export. Only BufferGeometry / Float32BufferAttribute /
// Mesh / Group are used from three, which keeps the node tests' three stubs valid.
import * as THREE from 'three';
import { M } from './mats.js';

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function makeBuf() { return { p: [], n: [], uv: [], c: [] }; }

// Tapered tube from a to b (radius ra → rb), `seg` sides, UV v along length in metres.
function tube(buf, a, b, ra, rb, seg = 7) {
  const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(d, ref)), w = cross(d, u);
  const ring = (c, r, k) => {
    const ang = (k / seg) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
    const nn = [u[0] * cs + w[0] * sn, u[1] * cs + w[1] * sn, u[2] * cs + w[2] * sn];
    return { pos: [c[0] + nn[0] * r, c[1] + nn[1] * r, c[2] + nn[2] * r], n: nn };
  };
  for (let k = 0; k < seg; k++) {
    const A = ring(a, ra, k), B = ring(a, ra, k + 1), C = ring(b, rb, k + 1), D = ring(b, rb, k);
    const u0 = k / seg, u1 = (k + 1) / seg;
    const quad = [[A, u0, 0], [B, u1, 0], [C, u1, len], [A, u0, 0], [C, u1, len], [D, u0, len]];
    for (const [V, uu, vv] of quad) { buf.p.push(...V.pos); buf.n.push(...V.n); buf.uv.push(uu, vv / 1.2); buf.c.push(1, 1, 1); }
  }
}

// Irregular low-poly blob (lat/long sphere with noise) for the dark crown core.
function blob(buf, c, r, rand) {
  const lat = 6, lon = 9, ph = rand() * 10;
  const vert = (i, j) => {
    const th = (i / lat) * Math.PI, phi = (j / lon) * Math.PI * 2;
    const dir = [Math.sin(th) * Math.cos(phi), Math.cos(th) * 0.8, Math.sin(th) * Math.sin(phi)];
    const k = 1 + 0.22 * Math.sin(3 * phi + ph) * Math.sin(2 * th + ph * 0.7);
    return { pos: [c[0] + dir[0] * r * k, c[1] + dir[1] * r * k, c[2] + dir[2] * r * k], n: norm(dir) };
  };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const A = vert(i, j), B = vert(i + 1, j), C = vert(i + 1, j + 1), D = vert(i, j + 1);
    for (const V of [A, B, C, A, C, D]) { buf.p.push(...V.pos); buf.n.push(...V.n); buf.uv.push(0, 0); buf.c.push(1, 1, 1); }
  }
}

// Leaf cards around a cluster centre. Normals point away from `normalCentre`
// (usually the crown centre) so the canopy shades as one soft volume.
function cards(buf, c, r, count, size, rand, normalCentre, shade = 1) {
  for (let i = 0; i < count; i++) {
    // biased toward the surface of the cluster sphere
    const th = Math.acos(2 * rand() - 1), phi = rand() * Math.PI * 2, rr = r * (0.55 + 0.45 * Math.cbrt(rand()));
    const o = [c[0] + Math.sin(th) * Math.cos(phi) * rr, c[1] + Math.cos(th) * rr * 0.85, c[2] + Math.sin(th) * Math.sin(phi) * rr];
    const a1 = rand() * Math.PI * 2, a2 = (rand() - 0.5) * Math.PI;
    const ax = norm([Math.cos(a1) * Math.cos(a2), Math.sin(a2), Math.sin(a1) * Math.cos(a2)]);
    const ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const e1 = norm(cross(ax, ref)), e2 = cross(ax, e1);
    const s = size * (0.7 + rand() * 0.6), h = s / 2;
    const corner = (a, b) => [o[0] + e1[0] * a * h + e2[0] * b * h, o[1] + e1[1] * a * h + e2[1] * b * h, o[2] + e1[2] * a * h + e2[2] * b * h];
    const P = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const UV = rand() > 0.5 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]];
    // outward foliage normal, with a little of the card's own normal mixed in
    const out = norm([o[0] - normalCentre[0], (o[1] - normalCentre[1]) * 1.2 + 0.25, o[2] - normalCentre[2]]);
    const nn = norm([out[0] * 0.85 + ax[0] * 0.15, out[1] * 0.85 + ax[1] * 0.15, out[2] * 0.85 + ax[2] * 0.15]);
    // colour: darker inside and underneath, a few sun-bleached cards on top
    const depth = Math.min(1, Math.hypot(o[0] - normalCentre[0], o[2] - normalCentre[2]) / (r * 2.2));
    const lift = Math.max(0, out[1]);
    const k = shade * (0.82 + 0.22 * depth + 0.2 * lift + (rand() - 0.5) * 0.16);
    const warm = rand() * 0.08;
    const col = [k * (0.92 + warm), k, k * (0.88 - warm)];
    for (const idx of [0, 1, 2, 0, 2, 3]) { buf.p.push(...P[idx]); buf.n.push(...nn); buf.uv.push(...UV[idx]); buf.c.push(...col); }
  }
}

function toGeometry(buf, colors) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(buf.c, 3));
  return g;
}

const SPECIES = {
  // broad shade tree (neem / rain-tree habit): wide, slightly flat crown
  shade: { h: 6.2, trunkTop: 0.45, crownR: 2.6, crownH: 2.0, clusters: 13, clusterR: [0.9, 1.35], cardsPer: 46, card: 0.62, trunkR: 0.17 },
  // upright street tree (ashoka / mango habit): taller, narrower
  upright: { h: 7.0, trunkTop: 0.4, crownR: 1.8, crownH: 2.8, clusters: 12, clusterR: [0.75, 1.1], cardsPer: 40, card: 0.55, trunkR: 0.15 },
};

const geoCache = new Map();

// Geometry for one tree variant. Same (species, seed) → same geometry object.
export function treeGeometry(species = 'shade', seed = 1) {
  const key = species + ':' + seed;
  if (geoCache.has(key)) return geoCache.get(key);
  const S = SPECIES[species] || SPECIES.shade, rand = rng(seed);
  const trunk = makeBuf(), core = makeBuf(), leaves = makeBuf();
  const top = [0.08 * (rand() - 0.5), S.h * S.trunkTop, 0.08 * (rand() - 0.5)];
  // trunk in two slightly bent segments, flared at the base
  const mid = [top[0] * 0.5 + 0.05 * (rand() - 0.5), top[1] * 0.5, top[2] * 0.5 + 0.05 * (rand() - 0.5)];
  tube(trunk, [0, -0.05, 0], [0, 0.25, 0], S.trunkR * 1.45, S.trunkR * 1.05, 9);
  tube(trunk, [0, 0.25, 0], mid, S.trunkR * 1.05, S.trunkR * 0.9, 9);
  tube(trunk, mid, top, S.trunkR * 0.9, S.trunkR * 0.75, 9);
  const cc = [0, S.h - S.crownH * 0.95, 0];
  for (let i = 0; i < S.clusters; i++) {
    const phi = (i / S.clusters) * Math.PI * 2 + rand() * 0.6, rad = S.crownR * (0.35 + 0.6 * Math.sqrt(rand()));
    const y = cc[1] + (rand() - 0.35) * S.crownH;
    const c = [Math.cos(phi) * rad, y, Math.sin(phi) * rad];
    const cr = S.clusterR[0] + rand() * (S.clusterR[1] - S.clusterR[0]);
    // branch: from the trunk top (or the mid trunk for low clusters) out to the cluster
    const from = y < top[1] + 0.6 ? mid : top;
    const elbow = [from[0] + (c[0] - from[0]) * 0.55, from[1] + (c[1] - from[1]) * 0.45 + 0.2, from[2] + (c[2] - from[2]) * 0.55];
    tube(trunk, from, elbow, S.trunkR * 0.5, S.trunkR * 0.32, 6);
    tube(trunk, elbow, [c[0] * 0.92, c[1] - 0.1, c[2] * 0.92], S.trunkR * 0.32, S.trunkR * 0.12, 5);
    blob(core, c, cr * 0.62, rand);
    cards(leaves, c, cr, S.cardsPer, S.card, rand, cc);
  }
  // a crown top so the silhouette is not flat
  for (let i = 0; i < 3; i++) {
    const c = [(rand() - 0.5) * S.crownR * 0.6, cc[1] + S.crownH * 0.55 + rand() * 0.3, (rand() - 0.5) * S.crownR * 0.6];
    const cr = S.clusterR[1];
    blob(core, c, cr * 0.55, rand);
    cards(leaves, c, cr, S.cardsPer, S.card, rand, cc, 1.08);
  }
  const out = { trunk: toGeometry(trunk, false), core: toGeometry(core, false), leaves: toGeometry(leaves, true), height: S.h, crown: S.crownR };
  geoCache.set(key, out);
  return out;
}

// One tree as a Group, base at (x, y, z), uniform scale s.
export function makeTree(x, y, z, s = 1, species = 'shade', seed = 1) {
  const g = treeGeometry(species, seed);
  const grp = new THREE.Group();
  grp.name = 'tree';
  for (const [geo, mat] of [[g.trunk, M.bark()], [g.core, M.leafCore()], [g.leaves, M.leafCard()]]) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.noMerge = true;
    grp.add(m);
  }
  grp.position.set(x, y, z);
  grp.scale.set(s, s, s);
  if (grp.rotation) grp.rotation.y = ((seed * 1.618) % 1) * Math.PI * 2;
  return grp;
}

// Leaf cards that dress a unit shrub (sphere of radius 0.5 at the origin).
export function shrubGeometry(seed = 7) {
  const key = 'shrub:' + seed;
  if (geoCache.has(key)) return geoCache.get(key);
  const rand = rng(seed), buf = makeBuf();
  for (let i = 0; i < 7; i++) {
    const phi = rand() * Math.PI * 2, rr = 0.22 * Math.sqrt(rand());
    cards(buf, [Math.cos(phi) * rr, 0.02 + rand() * 0.12, Math.sin(phi) * rr], 0.3, 26, 0.26, rand, [0, -0.25, 0]);
  }
  const g = toGeometry(buf, true);
  geoCache.set(key, g);
  return g;
}
