// Design mode: thin "skins" laid over every floor, wall and ceiling of each flat, a few mm in front
// of the real surface. A skin shows the finish you picked (paint, tiles at their real size, wood,
// stone, wallpaper) and is what you tap to pick a surface. Unfinished skins stay invisible.

import { allRoomSurfaces } from './design-rooms.js';
import { CEIL } from './layout.js';

const OFF = 0.004; // metres in front of the real surface

// ---------- textures (drawn on a canvas, sized in real metres) ----------
function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function veins(g, W, H, color, R, n = 7, alpha = 0.55) {
  g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * (0.35 + R() * 0.65); g.lineWidth = 0.6 + R() * 2.2;
    g.beginPath(); let x = R() * W, y = -10; g.moveTo(x, y);
    while (y < H + 10) { const nx = x + (R() - 0.45) * W * 0.25, ny = y + 20 + R() * 60; g.quadraticCurveTo(x + (R() - 0.5) * 40, (y + ny) / 2, nx, ny); x = nx; y = ny; }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function speckle(g, W, H, colors, R, n, size) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(R() * colors.length) | 0]; g.globalAlpha = 0.35 + R() * 0.5; const s = size * (0.4 + R()); g.fillRect(R() * W, R() * H, s, s); }
  g.globalAlpha = 1;
}
function grain(g, x, y, w, h, color, R, vertical = true) {
  g.strokeStyle = color; g.lineWidth = 1;
  const n = Math.max(3, Math.round((vertical ? w : h) / 4));
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.12 + R() * 0.25; g.beginPath();
    if (vertical) { const gx = x + R() * w; g.moveTo(gx, y); g.bezierCurveTo(gx + (R() - 0.5) * 6, y + h / 3, gx + (R() - 0.5) * 6, y + (2 * h) / 3, gx + (R() - 0.5) * 4, y + h); }
    else { const gy = y + R() * h; g.moveTo(x, gy); g.bezierCurveTo(x + w / 3, gy + (R() - 0.5) * 6, x + (2 * w) / 3, gy + (R() - 0.5) * 6, x + w, gy + (R() - 0.5) * 4); }
    g.stroke();
  }
  g.globalAlpha = 1;
}

// Returns { canvas, unit:[metres across, metres up], roughness }
export function drawFinish(f) {
  const look = f.kind === 'custom' ? (f.base === 'tile' ? 'plain' : f.base === 'wood' ? 'wood' : f.base === 'stone' ? 'marble' : f.base === 'wallpaper' ? 'stripes' : 'paint') : f.look || f.kind;
  if (f.kind === 'paint' || look === 'paint') return null;
  const c = document.createElement('canvas'); const g = c.getContext('2d'); const R = rng(f.id);
  const px = 1024; // canvas resolution for one repeat
  let unit = [1, 1], rough = 0.6;
  const color = f.color || (f.colors && f.colors[0]) || '#cccccc';

  if (f.kind === 'tile' || (f.kind === 'custom' && f.base === 'tile') || f.kind === 'stone') {
    const size = f.kind === 'stone' ? (f.look === 'kota' ? [600, 600] : f.slab || [600, 1200]) : f.size || [600, 600];
    const tw = size[0] / 1000, tl = size[1] / 1000;
    if (look === 'subway') unit = [tl * 2, tw * 2]; // bricks laid long side across
    else unit = [tw * 2, tl * 2]; // 2 × 2 tiles, each drawn differently, so the repeat is less obvious
    const ar = unit[1] / unit[0]; c.width = px; c.height = Math.min(2048, Math.round(px * ar));
    const W = c.width, H = c.height;
    const jointPx = Math.max(1, ((f.joint ?? (f.kind === 'stone' ? 1 : 2)) / 1000) * (W / unit[0]));
    const grout = f.grout || shade(color, -0.18);
    g.fillStyle = grout; g.fillRect(0, 0, W, H);
    const cells = [];
    if (look === 'subway') { const cw = W / 2, ch = H / 2; for (let r = 0; r < 2; r++) for (let k = -1; k < 2; k++) cells.push([k * cw + (r % 2) * cw / 2, r * ch, cw, ch]); }
    else { const cw = W / 2, ch = H / 2; for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) cells.push([k * cw, r * ch, cw, ch]); }
    for (const [x, y, w, h] of cells) {
      g.save(); g.beginPath(); g.rect(x + jointPx / 2, y + jointPx / 2, w - jointPx, h - jointPx); g.clip();
      g.fillStyle = shade(color, (R() - 0.5) * 0.04); g.fillRect(x, y, w, h);
      if (look === 'marble') { g.translate(x, y); veins(g, w, h, f.veins || shade(color, -0.4), R, f.kind === 'stone' ? 9 : 6); }
      else if (look === 'granite') { g.translate(x, y); speckle(g, w, h, [f.speck || '#888', shade(color, 0.25), shade(color, -0.3)], R, 2600, 3); }
      else if (look === 'concrete' || look === 'kota') { g.translate(x, y); speckle(g, w, h, [shade(color, -0.08), shade(color, 0.08)], R, 1800, 4); }
      else if (look === 'speckle') { g.translate(x, y); speckle(g, w, h, [shade(color, -0.25), shade(color, 0.2)], R, 1400, 2.5); }
      else if (look === 'terrazzo') { g.translate(x, y); speckle(g, w, h, ['#8d8a83', '#b49b7b', '#e9e6df', '#6f7a7a', '#c9b7a1'], R, 700, 7); }
      else if (look === 'woodtile') { g.translate(x, y); grain(g, 0, 0, w, h, shade(color, -0.35), R, true); }
      else if (look === 'moroccan') {
        g.translate(x + w / 2, y + h / 2); g.fillStyle = f.pattern || '#3f6b86'; const s = Math.min(w, h) * 0.42;
        g.beginPath(); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.arc(0, -s * 0.55, s * 0.45, Math.PI, 0); } g.fill();
        g.fillStyle = color; g.beginPath(); g.arc(0, 0, s * 0.35, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    rough = /gloss|polish/i.test(f.finish || '') || look === 'marble' || look === 'granite' ? 0.18 : /matt|rough|anti/i.test(f.finish || '') ? 0.85 : 0.45;
    if (f.kind === 'stone') rough = f.look === 'kota' ? 0.7 : 0.2;
  } else if (f.kind === 'wood' || look === 'wood') {
    const [pw, pl] = (f.plank || f.size || [195, 1200]).map((v) => v / 1000);
    if (f.herringbone) {
      unit = [pl * 0.71 * 2, pl * 0.71 * 2]; c.width = c.height = px; const W = px, s = W / unit[0];
      g.fillStyle = shade(color, -0.25); g.fillRect(0, 0, W, W);
      const L = pl * s, B = pw * s;
      for (let row = -6; row < 12; row++) for (let k = -2; k < 4; k++) {
        const ox = k * L * 1.414, oy = row * B * 1.414;
        for (const side of [1, -1]) {
          g.save(); g.translate(ox + (side < 0 ? B * 0.707 : 0), oy); g.rotate(side * Math.PI / 4);
          g.fillStyle = shade(color, (R() - 0.5) * 0.18); g.fillRect(1, 1, L - 2, B - 2); grain(g, 1, 1, L - 2, B - 2, shade(color, -0.35), R, false); g.restore();
        }
      }
    } else if (f.fluted) {
      unit = [pw * 4, 2.7]; c.width = px; c.height = 2048; const W = px, H = 2048, fw = W / 4;
      for (let i = 0; i < 4; i++) { const gr = g.createLinearGradient(i * fw, 0, (i + 1) * fw, 0); gr.addColorStop(0, shade(color, -0.35)); gr.addColorStop(0.2, color); gr.addColorStop(0.8, shade(color, 0.08)); gr.addColorStop(1, shade(color, -0.4)); g.fillStyle = gr; g.fillRect(i * fw, 0, fw, H); grain(g, i * fw, 0, fw, H, shade(color, -0.3), R, true); }
    } else {
      const n = 4; unit = [pw * n, pl * 2]; const ar = unit[1] / unit[0]; c.width = px; c.height = Math.min(2048, Math.round(px * ar));
      const W = c.width, H = c.height, cw = W / n;
      g.fillStyle = shade(color, -0.3); g.fillRect(0, 0, W, H);
      for (let i = 0; i < n; i++) {
        const off = ((i * 0.37) % 1) * H; // staggered plank ends
        for (const y0 of [off - H, off - H / 2, off, off + H / 2]) {
          g.fillStyle = shade(color, (R() - 0.5) * 0.16); g.fillRect(i * cw + 1, y0 + 1, cw - 2, H / 2 - 2);
          grain(g, i * cw + 1, y0 + 1, cw - 2, H / 2 - 2, f.grain || shade(color, -0.35), R, true);
        }
      }
    }
    rough = 0.55;
  } else if (f.kind === 'wallpaper' || look === 'stripes') {
    const [a, b] = f.colors || [color, shade(color, -0.1)];
    unit = [0.53, 0.53]; c.width = c.height = 512; const W = 512;
    g.fillStyle = a; g.fillRect(0, 0, W, W);
    const L = f.look || 'stripes';
    if (L === 'stripes') { g.fillStyle = b; for (let i = 0; i < 8; i++) g.fillRect(i * 64, 0, 26, W); }
    else if (L === 'linen') { g.globalAlpha = 0.5; for (let i = 0; i < W; i += 3) { g.fillStyle = R() > 0.5 ? b : shade(a, 0.05); g.fillRect(i, 0, 1.5, W); g.fillRect(0, i, W, 1.2); } g.globalAlpha = 1; }
    else if (L === 'leaves') { g.fillStyle = b; for (let i = 0; i < 26; i++) { g.save(); g.translate(R() * W, R() * W); g.rotate(R() * 6.3); g.beginPath(); g.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2); g.fill(); g.restore(); } }
    else if (L === 'geo') { g.strokeStyle = b; g.lineWidth = 4; for (let y = 0; y <= W; y += 64) for (let x = 0; x <= W; x += 64) { g.beginPath(); g.moveTo(x, y - 32); g.lineTo(x + 32, y); g.lineTo(x, y + 32); g.lineTo(x - 32, y); g.closePath(); g.stroke(); } }
    else if (L === 'damask') { g.fillStyle = b; for (const [x, y] of [[128, 128], [384, 384], [384, 128], [128, 384]]) { g.beginPath(); g.ellipse(x, y, 40, 70, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = a; g.beginPath(); g.ellipse(x, y, 18, 40, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = b; } }
    else if (L === 'stars') { g.fillStyle = b; for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * W, s = 4 + R() * 7; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s / 2.4 : s, t = (k * Math.PI) / 5; g.lineTo(x + Math.sin(t) * r, y - Math.cos(t) * r); } g.fill(); } }
    else if (L === 'brick') { g.fillStyle = b; g.fillRect(0, 0, W, W); for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) { g.fillStyle = shade(a, (R() - 0.5) * 0.08); g.fillRect(k * 128 + (r % 2) * 64 + 3, r * 64 + 3, 122, 58); } }
    rough = 0.85;
  }
  return { canvas: c, unit, roughness: rough };
}

export function createSkins(THREE, { levelY, floors, levelGroups, sheen = 'sheen' }) {
  const rooms = allRoomSurfaces();
  const byFloor = {}; const all = [];
  const matCache = new Map();
  const hiMat = new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

  function quad(a, b, c, d, n, uv) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    return geo;
  }
  // A wall face piece. Horizontal texture coordinate runs along the wall in plan metres so tiles
  // line up across pieces; vertical is height above the floor.
  function wallPiece(w, p) {
    const { axis, c, dir } = w; const off = -dir * OFF; // into the room
    let a, b, cc, d, n;
    if (axis === 'x') {
      const x = c + off; n = [-dir, 0, 0];
      a = [x, p.y0, p.from]; b = [x, p.y0, p.to]; cc = [x, p.y1, p.to]; d = [x, p.y1, p.from];
    } else {
      const z = c + off; n = [0, 0, -dir];
      a = [p.from, p.y0, z]; b = [p.to, p.y0, z]; cc = [p.to, p.y1, z]; d = [p.from, p.y1, z];
    }
    const uv = [[p.from, p.y0], [p.to, p.y0], [p.to, p.y1], [p.from, p.y1]];
    // keep the front face toward the room (winding)
    const facesRoom = axis === 'x' ? dir > 0 : dir < 0; // a→b→c winds toward −x (x walls) or +z (z walls)
    return facesRoom ? quad(a, b, cc, d, n, uv) : quad(b, a, d, cc, n, [uv[1], uv[0], uv[3], uv[2]]);
  }

  for (const fl of floors) {
    const grp = new THREE.Group(); grp.name = `design-skins-${fl}`; grp.position.y = levelY(fl);
    levelGroups[fl].add(grp);
    const meshes = [];
    for (const r of rooms) {
      const [x0, x1] = r.x, [z0, z1] = r.z;
      const add = (geo, surface, label, piece) => {
        const m = new THREE.Mesh(geo, hiMat); m.visible = false; m.receiveShadow = true;
        m.userData.design = { floor: fl, room: r.id, surface, label }; m.userData.piece = piece; grp.add(m); meshes.push(m); all.push(m);
        return m;
      };
      add(quad([x0, OFF, z1], [x1, OFF, z1], [x1, OFF, z0], [x0, OFF, z0], [0, 1, 0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]), 'floor', 'Floor');
      add(quad([x0, CEIL - OFF, z0], [x1, CEIL - OFF, z0], [x1, CEIL - OFF, z1], [x0, CEIL - OFF, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), 'ceiling', 'Ceiling');
      for (const w of r.walls) for (const p of w.pieces) add(wallPiece(w, p), w.id, w.name, { w, p });
    }
    byFloor[fl] = { group: grp, meshes };
  }

  function material(f, opts = {}) {
    const k = `${f.id}|${f.color || ''}|${(f.size || f.plank || []).join('x')}|${opts.sheen || sheen}`;
    if (matCache.has(k)) return matCache.get(k);
    let m;
    const drawn = drawFinish(f);
    if (!drawn) {
      const rough = { matt: 0.95, sheen: 0.75, lustre: 0.5 }[opts.sheen || sheen] ?? 0.8;
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color(f.color || '#ffffff'), roughness: rough, metalness: 0 });
    } else {
      const t = new THREE.CanvasTexture(drawn.canvas); t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      t.repeat.set(1 / drawn.unit[0], 1 / drawn.unit[1]);
      m = new THREE.MeshStandardMaterial({ map: t, roughness: drawn.roughness, metalness: 0 });
    }
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    m.userData.designFinish = f.id; m.userData.envBase = 0.45;
    matCache.set(k, m); return m;
  }

  // assign: (floor, room, surface) → finish object or null
  // assign(floor, room, surface) → finish or null. split(floor, room, surface) → { h: metres,
  // low: finish } when the wall has a lower part (dado tiles, bathroom tiles) up to height h.
  function apply(assign, split = () => null) {
    for (const m of all) {
      const { floor, room, surface } = m.userData.design;
      const f = assign(floor, room, surface);
      const sp = m.userData.piece ? split(floor, room, surface) : null;
      // the lower part: a child mesh from the floor (or the piece's bottom) up to h
      let low = m.userData.low;
      const key = sp && sp.low ? `${sp.h}|${m.userData.piece.p.y0}|${m.userData.piece.p.y1}` : '';
      if (low && low.userData.key !== key) { m.remove(low); low.geometry.dispose(); low = m.userData.low = null; }
      if (key && sp.h > m.userData.piece.p.y0 + 0.001) {
        const { w, p } = m.userData.piece;
        if (!low) { low = new THREE.Mesh(wallPiece(w, { ...p, y1: Math.min(p.y1, sp.h) }), hiMat); low.userData.key = key; low.userData.design = m.userData.design; low.receiveShadow = true; m.add(low); m.userData.low = low; }
        low.material = material(sp.low); low.visible = true;
        // the upper finish (or nothing) above h
        if (p.y1 > sp.h + 0.001) {
          const ukey = `u${sp.h}`;
          if (m.userData.ukey !== ukey) { m.userData.full = m.userData.full || m.geometry; m.geometry = wallPiece(w, { ...p, y0: Math.max(p.y0, sp.h) }); m.userData.ukey = ukey; }
        }
        if (f) { m.material = material(f); m.visible = true; }
        else { m.material = hidden; m.visible = true; }
        continue;
      }
      if (m.userData.ukey) { m.geometry.dispose(); m.geometry = m.userData.full; m.userData.ukey = null; }
      if (f) { m.material = material(f); m.visible = true; m.castShadow = false; }
      else { m.material = hiMat; m.visible = false; }
      m.userData.highlight = false;
    }
  }
  // An invisible material: the mesh must stay "visible" so its lower-part child is drawn.
  const hidden = new THREE.MeshBasicMaterial({ visible: false });

  let hi = [];
  function highlight(floor, room, surfaces) {
    for (const h of hi) h.parent && h.parent.remove(h); hi = [];
    if (!room) return;
    const set = new Set([].concat(surfaces));
    for (const m of byFloor[floor]?.meshes || []) {
      const d = m.userData.design; if (d.room !== room || !set.has(d.surface)) continue;
      const h = new THREE.Mesh(m.geometry, hiMat); h.renderOrder = 5; h.raycast = () => {}; m.parent.add(h); hi.push(h);
    }
  }

  const ray = new THREE.Raycaster();
  function pick(ndc, camera, floor) {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(byFloor[floor]?.meshes || [], true);
    // Faces seen from behind are the other side of a wall: skip them.
    for (const h of hits) { if (h.face && h.face.normal.dot(ray.ray.direction) < 0) return { ...h.object.userData.design, point: h.point }; }
    return null;
  }

  function dispose() {
    for (const { group } of Object.values(byFloor)) { group.parent && group.parent.remove(group); group.traverse((o) => o.geometry && o.geometry.dispose()); }
    for (const m of matCache.values()) { m.map && m.map.dispose(); m.dispose(); }
  }

  return { rooms, byFloor, all, apply, highlight, pick, material, dispose };
}
