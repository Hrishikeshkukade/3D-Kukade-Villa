// Design mode, step 3: 3D models of the catalogue pieces, built from simple shapes at the exact
// size you set. Each is built facing +z with its back at −z, centred on x and z, bottom at y = 0
// (or at its height above the floor for wall-hung pieces). Light on purpose: phones and the
// family laptop's integrated graphics must keep a smooth frame rate.

import { ITEM_BY_ID, COLORS, DEFAULT_COLOR } from './design-furniture.js';

export function createPieceBuilder(THREE) {
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0); // unit box, bottom at 0
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 20); cyl.translate(0, 0.5, 0);
  const sph = new THREE.SphereGeometry(0.5, 10, 7); // small round things (flowers, marigolds); low poly on purpose
  const mats = new Map();
  const mat = (color, o = {}) => {
    const k = `${color}|${o.rough ?? 0.7}|${o.metal ?? 0}|${o.opacity ?? 1}|${o.emissive || ''}`;
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, emissive: o.emissive || '#000000', emissiveIntensity: o.emissive ? 0.8 : 0 }));
    return mats.get(k);
  };
  const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const can = (g, r, h, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(cyl, m); o.scale.set(r * 2, h, r * 2); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };

  const C = {
    white: () => mat('#f2f0eb', { rough: 0.4 }), steel: () => mat('#c9ced1', { rough: 0.3, metal: 0.8 }), black: () => mat('#1b1b1b', { rough: 0.3 }),
    glass: () => mat('#cfe3ea', { rough: 0.05, opacity: 0.35 }), stone: () => mat('#2a2826', { rough: 0.25 }), mirror: () => mat('#dfe7ea', { rough: 0.02, metal: 1 }),
    fabric2: () => mat('#efe9df', { rough: 0.95 }), leaf: () => mat('#3f6b3a', { rough: 0.8 }), gold: () => mat('#c9a14a', { rough: 0.35, metal: 0.8 }),
    warm: () => mat('#ffe2b0', { emissive: '#ffcf87' }),
  };

  // p: { type, w, d, h (mm), color }
  function build(p) {
    const def = ITEM_BY_ID.get(p.type) || {};
    const W = p.w / 1000, D = p.d / 1000, H = p.h / 1000;
    const col = COLORS[p.color] || COLORS[DEFAULT_COLOR[def.shape]] || COLORS['Light oak'];
    const m = mat(col, { rough: /fabric|velvet|Mustard/.test(p.color || DEFAULT_COLOR[def.shape] || '') ? 0.95 : 0.55 });
    const g = new THREE.Group(); const b = -D / 2; // back face z
    switch (def.shape) {
      case 'sofa': case 'armchair': {
        const arm = Math.min(0.2, W * 0.12), seatH = 0.42;
        box(g, W, 0.12, D, m, 0, 0.06, 0);
        box(g, W - 2 * arm, seatH - 0.18, D - 0.22, m, 0, 0.18, 0.11);
        box(g, W - 2 * arm, H - 0.18, 0.22, m, 0, 0.18, b + 0.11);
        box(g, arm, 0.62 - 0.06, D, m, -W / 2 + arm / 2, 0.06, 0); box(g, arm, 0.62 - 0.06, D, m, W / 2 - arm / 2, 0.06, 0);
        const n = def.shape === 'armchair' ? 1 : Math.max(2, Math.round((W - 2 * arm) / 0.65));
        const cw = (W - 2 * arm) / n; for (let i = 0; i < n; i++) box(g, cw - 0.02, 0.14, D - 0.26, mat(col, { rough: 1 }), -W / 2 + arm + cw * (i + 0.5), seatH, 0.12);
        break;
      }
      case 'sofaL': {
        const dd = 0.9; box(g, W, 0.42, dd, m, 0, 0, b + dd / 2); box(g, W, H - 0.42, 0.22, m, 0, 0.42, b + 0.11);
        box(g, dd, 0.42, D - dd, m, W / 2 - dd / 2, 0, b + dd + (D - dd) / 2); box(g, 0.22, H - 0.42, D, m, W / 2 - 0.11, 0.42, 0);
        break;
      }
      case 'diwan': box(g, W, H - 0.12, D, m, 0, 0, 0); box(g, W - 0.04, 0.12, D - 0.04, C.fabric2(), 0, H - 0.12, 0); break;
      case 'table': case 'dining': {
        const top = 0.035; box(g, W, top, D, m, 0, H - top, 0);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, H - top, 0.05, m, sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06));
        if (def.shape === 'dining') {
          const seats = def.seats || 4, side = seats === 6 ? 3 : 2, cm = mat(col, { rough: 0.6 });
          for (const sz of [-1, 1]) for (let i = 0; i < side; i++) { const cx = -W / 2 + (W / side) * (i + 0.5), cz = sz * (D / 2 + 0.12); const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = sz > 0 ? Math.PI : 0; g.add(ch); chair(ch, 0.44, 0.48, 0.9, cm); }
        }
        break;
      }
      case 'chair': chair(g, W, D, H, m); break;
      case 'cabinet': case 'shelf': case 'dresser': {
        box(g, W, H, D, m, 0, 0, 0);
        if (def.shape === 'shelf') { const n = Math.max(2, Math.round(H / 0.35)); for (let i = 1; i < n; i++) box(g, W - 0.04, 0.02, 0.01, mat('#00000022', { opacity: 0.25 }), 0, (H / n) * i, D / 2 + 0.001); }
        else { const n = Math.max(1, Math.round(W / 0.5)); for (let i = 1; i < n; i++) box(g, 0.004, H - 0.04, 0.004, C.black(), -W / 2 + (W / n) * i, 0.02, D / 2 + 0.002); }
        if (def.glass) box(g, W - 0.06, H * 0.45, 0.005, C.glass(), 0, H * 0.5, D / 2 + 0.004);
        if (def.shape === 'dresser') { box(g, W, 0.75, D, m, 0, 0, 0); box(g, W * 0.7, H - 0.8, 0.02, C.mirror(), 0, 0.8, b + 0.02); g.children[0].scale.y = 0.001; }
        break;
      }
      case 'wardrobe': {
        box(g, W, H, D, m, 0, 0, 0); const n = def.doors || Math.max(1, Math.round(W / 0.5));
        for (let i = 1; i < n; i++) box(g, 0.004, H - 0.04, 0.004, C.black(), -W / 2 + (W / n) * i, 0.02, D / 2 + 0.002);
        for (let i = 0; i < n; i++) box(g, 0.012, 0.3, 0.02, C.steel(), -W / 2 + (W / n) * (i + 0.5) + (i % 2 ? -1 : 1) * (W / n) * 0.35, H * 0.45, D / 2 + 0.01);
        break;
      }
      case 'bed': {
        const base = 0.3, mat_ = 0.2; box(g, W, base, D, m, 0, 0.05, 0); box(g, W - 0.12, mat_, D - 0.17, C.fabric2(), 0, base + 0.05, 0.03);
        box(g, W, H, 0.06, m, 0, 0, b + 0.03);
        for (const sx of [-1, 1]) box(g, W * 0.34, 0.12, 0.38, mat('#ffffff', { rough: 1 }), sx * W * 0.22, base + 0.05 + mat_, b + 0.3);
        box(g, W - 0.1, 0.04, D * 0.45, mat(col, { rough: 1 }), 0, base + 0.05 + mat_, D * 0.2);
        break;
      }
      case 'desk': { box(g, W, 0.03, D, m, 0, H - 0.03, 0); box(g, 0.04, H - 0.03, D, m, -W / 2 + 0.02, 0, 0); box(g, 0.4, H - 0.03, D, m, W / 2 - 0.2, 0, 0); break; }
      case 'tv': box(g, W, H, D, C.black(), 0, 0, 0); box(g, W - 0.02, H - 0.02, 0.002, mat('#0f1419', { rough: 0.1 }), 0, 0.01, D / 2 + 0.001); break;
      case 'rug': box(g, W, Math.max(0.006, H), D, m, 0, 0, 0); break;
      case 'kbase': case 'ksink': case 'khob': {
        box(g, W, H - 0.13, D - 0.04, m, 0, 0.1, -0.02); box(g, W, 0.1, D - 0.1, C.black(), 0, 0, -0.06); // plinth
        box(g, W, 0.03, D, C.stone(), 0, H - 0.03, 0);
        const n = Math.max(1, Math.round(W / 0.45)); for (let i = 1; i < n; i++) box(g, 0.003, H - 0.17, 0.003, C.black(), -W / 2 + (W / n) * i, 0.12, D / 2 - 0.038);
        if (def.shape === 'ksink') { box(g, Math.min(0.8, W - 0.1), 0.031, 0.45, C.steel(), 0, H - 0.03, 0.02); can(g, 0.015, 0.3, C.steel(), 0, H, b + 0.08); }
        if (def.shape === 'khob') { box(g, Math.min(0.75, W - 0.1), 0.012, 0.5, C.black(), 0, H, 0.02); for (const [hx, hz] of [[-0.18, -0.1], [0.18, -0.1], [0, 0.12]]) can(g, 0.07, 0.01, C.steel(), hx, H + 0.012, hz); }
        break;
      }
      case 'kwall': box(g, W, H, D, m, 0, 0, 0); { const n = Math.max(1, Math.round(W / 0.45)); for (let i = 1; i < n; i++) box(g, 0.003, H - 0.02, 0.003, C.black(), -W / 2 + (W / n) * i, 0.01, D / 2 + 0.001); } break;
      case 'chimney': box(g, W, 0.12, D, C.steel(), 0, 0, 0); box(g, W * 0.35, H - 0.12, D * 0.5, C.steel(), 0, 0.12, b + D * 0.25); break;
      case 'fridge': box(g, W, H, D, C.steel(), 0, 0, 0); box(g, 0.004, H - 0.04, 0.004, C.black(), 0, 0.02, D / 2 + 0.002); break;
      case 'washer': box(g, W, H, D, C.white(), 0, 0, 0); can(g, 0.2, 0.02, C.glass(), 0, H * 0.45, D / 2).rotation.x = Math.PI / 2; break;
      case 'wc': { box(g, W * 0.9, 0.3, D * 0.85, C.white(), 0, H - 0.3, D * 0.07); box(g, W, 0.05, D * 0.85, C.white(), 0, H - 0.02, D * 0.07); box(g, 0.25, 0.04, 0.06, C.white(), 0, 1.0, b + 0.03); break; }
      case 'vanity': box(g, W, H - 0.15, D, m, 0, 0.15, 0); box(g, W, 0.03, D, C.white(), 0, H - 0.03, 0); can(g, 0.17, 0.02, C.steel(), 0, H, 0.04); break;
      case 'shower': { const gl = C.glass(); box(g, 0.008, H, D, gl, -W / 2, 0, 0); box(g, W, H, 0.008, gl, 0, 0, D / 2); box(g, W, 0.03, D, C.white(), 0, 0, 0); can(g, 0.1, 0.01, C.steel(), 0, H - 0.05, b + 0.25); break; }
      case 'geyser': can(g, W / 2, H, C.white(), 0, 0, 0); break;
      case 'mirror': box(g, W, H, D, C.mirror(), 0, 0, 0); break;
      case 'mandir': box(g, W, H * 0.45, D, m, 0, 0, 0); box(g, W, 0.05, D, m, 0, H - 0.05, 0); box(g, 0.05, H * 0.55, D, m, -W / 2 + 0.025, H * 0.45, 0); box(g, 0.05, H * 0.55, D, m, W / 2 - 0.025, H * 0.45, 0); box(g, W - 0.1, H * 0.5, 0.02, C.gold(), 0, H * 0.47, b + 0.02); box(g, 0.1, 0.06, 0.1, C.warm(), 0, H * 0.45, 0.05); break;
      case 'plant': can(g, W * 0.35, 0.4, m, 0, 0, 0); { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), C.leaf()); s.scale.set(W, H - 0.35, W); s.position.y = 0.35 + (H - 0.35) / 2; s.castShadow = true; g.add(s); } break;
      case 'lamp': can(g, 0.15, 0.03, C.black(), 0, 0, 0); can(g, 0.012, H - 0.3, C.black(), 0, 0.03, 0); can(g, 0.17, 0.28, mat('#f3e7d2', { emissive: '#ffd9a0' }), 0, H - 0.3, 0); break;
      case 'curtain': { const n = Math.max(4, Math.round(W / 0.12)); for (let i = 0; i < n; i++) if (i < n * 0.3 || i > n * 0.7) box(g, W / n * 0.95, H, D * (i % 2 ? 0.6 : 1), m, -W / 2 + (W / n) * (i + 0.5), 0, 0); can(g, 0.012, W, C.steel(), 0, H, 0).rotation.z = Math.PI / 2; break; }
      // ---------- accessories (no shadows of their own: many small pieces must stay cheap to draw) ----------
      case 'tlamp': can(g, W * 0.22, 0.03, C.black(), 0, 0, 0); can(g, Math.max(0.01, W * 0.04), H * 0.6, m, 0, 0.03, 0); can(g, W / 2, H * 0.4, mat('#f3e7d2', { emissive: '#ffd9a0' }), 0, H * 0.6, 0); break;
      case 'vase': case 'fvase': {
        can(g, W * 0.4, H * 0.55, m, 0, 0, 0); can(g, W * 0.2, H * 0.08, m, 0, H * 0.55, 0);
        if (def.shape === 'vase') { const fl = [mat('#d8486a', { rough: 0.9 }), mat('#f2c94c', { rough: 0.9 }), mat('#f6f1e7', { rough: 0.9 })]; for (let i = 0; i < 3; i++) ball(g, W * 0.32, fl[i], Math.cos(i * 2.1) * W * 0.18, H * 0.82 + (i % 2) * H * 0.06, Math.sin(i * 2.1) * W * 0.18); ball(g, W * 0.45, C.leaf(), 0, H * 0.72, 0); }
        else for (let i = 0; i < 3; i++) { const s = can(g, 0.006, H * 0.5, mat('#8a6a43'), (i - 1) * W * 0.12, H * 0.6, 0); s.rotation.z = (i - 1) * 0.25; }
        break;
      }
      case 'frame': { const t = 0.02; const pf = new THREE.Group(); pf.rotation.x = -0.18; g.add(pf); box(pf, W, H, t, m, 0, 0, 0); box(pf, W * 0.8, H * 0.78, 0.002, mat('#cfc7b4', { rough: 0.4 }), 0, H * 0.11, t / 2 + 0.001); box(g, 0.02, H * 0.7, 0.02, m, 0, 0, -D / 2 + 0.01).rotation.x = 0.35; break; }
      case 'books': { const cols = [col, '#8c2f2f', '#e8e2d6', '#3f5f4a', '#c69a3a']; const n = Math.max(2, Math.round(H / 0.035)); for (let i = 0; i < n; i++) { const o = box(g, W * (0.85 + 0.15 * ((i * 7) % 3) / 2), H / n, D * (0.9 + 0.1 * (i % 2)), mat(cols[i % cols.length], { rough: 0.8 }), 0, (H / n) * i, 0); o.rotation.y = ((i * 5) % 3 - 1) * 0.06; } break; }
      case 'bowl': { can(g, W / 2, H, m, 0, 0, 0); can(g, W / 2 - 0.015, 0.002, mat('#7fb3c2', { rough: 0.1, opacity: 0.8 }), 0, H * 0.85, 0); const pet = [mat('#e8962e', { rough: 0.9 }), mat('#d8486a', { rough: 0.9 }), mat('#f2c94c', { rough: 0.9 })]; for (let i = 0; i < 5; i++) ball(g, W * 0.14, pet[i % 3], Math.cos(i * 1.26) * W * 0.25, H * 0.9, Math.sin(i * 1.26) * W * 0.25); break; }
      case 'candles': { box(g, W, 0.015, D, m, 0, 0, 0); const n = Math.max(2, Math.round(W / 0.09)); for (let i = 0; i < n; i++) { const hh = (H - 0.03) * (0.5 + 0.5 * ((i * 3) % n) / n); const x = -W / 2 + (W / n) * (i + 0.5); can(g, Math.min(0.03, W / n * 0.4), hh, mat('#f3ead8', { rough: 0.9 }), x, 0.015, 0); ball(g, 0.018, C.warm(), x, 0.015 + hh + 0.008, 0); } break; }
      case 'idol': box(g, W, H * 0.12, D, m, 0, 0, 0); can(g, Math.min(W, D) * 0.35, H * 0.55, C.gold(), 0, H * 0.12, 0); ball(g, Math.min(W, D) * 0.55, C.gold(), 0, H * 0.78, 0); break;
      case 'cushion': { const o = box(g, W * 0.95, H * 0.95, D, mat(col, { rough: 1 }), 0, 0, 0); o.rotation.x = -0.12; break; }
      case 'basket': box(g, W, H, D, m, 0, 0, 0); box(g, W + 0.01, 0.03, D + 0.01, mat('#5b4129', { rough: 0.9 }), 0, H - 0.03, 0); break;
      case 'art': { box(g, W, H, D, m, 0, 0, 0); const cv = [col === COLORS.Walnut ? '#e9e1d1' : '#f2eee6', '#c4623a', '#2f5f6f', '#d9b24c']; box(g, W - 0.06, H - 0.06, 0.004, mat(cv[0], { rough: 0.9 }), 0, 0.03, D / 2); box(g, (W - 0.06) * 0.45, (H - 0.06) * 0.5, 0.004, mat(cv[1], { rough: 0.9 }), -W * 0.18, H * 0.12, D / 2 + 0.002); box(g, (W - 0.06) * 0.3, (H - 0.06) * 0.35, 0.004, mat(cv[2], { rough: 0.9 }), W * 0.22, H * 0.45, D / 2 + 0.002); ball(g, Math.min(W, H) * 0.18, mat(cv[3], { rough: 0.9 }), W * 0.2, H * 0.3, D / 2); break; }
      case 'clock': case 'rmirror': { const r = Math.min(W, H) / 2; const rim = can(g, r, D * 0.6, def.shape === 'clock' ? m : C.gold(), 0, H / 2, b); rim.rotation.x = Math.PI / 2; const face = can(g, r * 0.9, 0.004, def.shape === 'clock' ? C.white() : C.mirror(), 0, H / 2, b + D * 0.6); face.rotation.x = Math.PI / 2;
        if (def.shape === 'clock') { box(g, 0.008, r * 0.6, 0.004, C.black(), 0, H / 2, b + D * 0.6 + 0.006); box(g, r * 0.45, 0.008, 0.004, C.black(), r * 0.22, H / 2, b + D * 0.6 + 0.006); }
        break; }
      case 'wshelf': box(g, W, H, D, m, 0, 0, 0); break;
      case 'toran': { box(g, W, 0.02, D, C.gold(), 0, H - 0.02, 0); const n = Math.max(4, Math.round(W / 0.075)); const mg = mat('#e8962e', { rough: 0.9 }); for (let i = 0; i < n; i++) { const x = -W / 2 + (W / n) * (i + 0.5); const len = (H - 0.04) * (i % 2 ? 0.55 : 1); ball(g, 0.045, i % 2 ? C.leaf() : mg, x, H - 0.04 - len, 0); if (!(i % 2)) ball(g, 0.04, mg, x, H - 0.04 - len * 0.5, 0); } break; }
      case 'myacc': if (p.form === 'round') can(g, Math.min(W, D) / 2, H, m, 0, 0, 0); else box(g, W, H, D, m, 0, 0, 0); break;
      default: box(g, W, H, D, m, 0, 0, 0);
    }
    if (def.cat === 'acc') g.traverse((o) => { o.castShadow = false; });
    return g;
  }
  // a ball of diameter dia whose centre is at (x, y, z)
  function ball(g, dia, m, x, y, z) { const o = new THREE.Mesh(sph, m); o.scale.setScalar(dia); o.position.set(x, y, z); g.add(o); return o; }
  function chair(g, w, d, h, m) {
    box(g, w, 0.04, d, m, 0, 0.44, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.035, 0.44, 0.035, m, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
    box(g, w, h - 0.48, 0.03, m, 0, 0.48, -d / 2 + 0.015);
  }
  function dispose() { geo.dispose(); cyl.dispose(); sph.dispose(); for (const m of mats.values()) m.dispose(); }
  return { build, dispose };
}
