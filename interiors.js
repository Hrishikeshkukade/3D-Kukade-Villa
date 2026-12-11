// Room interactions (Phase I): the furniture hotspots from furniture.js become things you can
// use in every flat: TV on/off, fridge and wardrobe doors, curtains, bedside lamps, sitting on
// the sofa or armchair, lying on the bed, and an inspection card for every listed piece.
// The furniture itself is merged for speed, so moving parts are small overlays built here.

const KIND_ACTIONS = {
  tv: (s) => [{ id: 'toggle', label: s.on ? 'Turn TV off' : 'Turn TV on' }],
  fridge: (s) => [{ id: 'toggle', label: s.on ? 'Close the fridge' : 'Open the fridge' }],
  wardrobe: (s) => [{ id: 'toggle', label: s.on ? 'Close the wardrobe' : 'Open the wardrobe' }],
  curtain: (s) => [{ id: 'toggle', label: s.on ? 'Open the curtains' : 'Close the curtains' }],
  side: (s, h) => (h.lampIndex != null ? [{ id: 'toggle', label: s.lit ? 'Lamp off' : 'Lamp on' }] : []),
  sofa: () => [{ id: 'sit', label: 'Sit down' }],
  chair: () => [{ id: 'sit', label: 'Sit down' }],
  bed: () => [{ id: 'lie', label: 'Lie down' }, { id: 'sitbed', label: 'Sit on the bed' }],
  info: () => [],
};

export function createInteriors(THREE, { hotspots, floors, levelY, floorGroups, furnGroups, floorLamps, roomAt, lampLit = (l) => !!l.forced }) {
  const items = [], overlays = [];
  // shared bits
  const tvCanvas = document.createElement('canvas'); tvCanvas.width = 128; tvCanvas.height = 72;
  const tvG = tvCanvas.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvMat = new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false });
  let tvT = 0, tvFrame = -1;
  const drawTV = (k) => {
    // a calm nature programme: sky, hills, a moving sun and a caption bar (drawn, no video files)
    const g = tvG, w = 128, h = 72, s = (k % 40) / 40;
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5b8fd6'); sky.addColorStop(1, '#f3c58a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(20 + s * 90, 26 - Math.sin(s * Math.PI) * 10, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3f7a4a'; g.beginPath(); g.moveTo(0, 54); for (let x = 0; x <= w; x += 8) g.lineTo(x, 50 - Math.sin((x + k * 2) / 18) * 6); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 60, w, 12); g.fillStyle = '#fff'; g.font = '8px sans-serif'; g.fillText('Nature · Live', 4, 69);
    tvTex.needsUpdate = true;
  };
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced1', roughness: 0.3, metalness: 0.7 });
  const fridgeIn = new THREE.MeshStandardMaterial({ color: '#f4f7f8', emissive: '#e8f2ff', emissiveIntensity: 0.6, roughness: 0.6 });
  const shelfM = new THREE.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.3, transparent: true, opacity: 0.8 });
  const darkIn = new THREE.MeshStandardMaterial({ color: '#3a332c', roughness: 0.9 });
  const glowM = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const clothM = ['#e9e4dc', '#9fb1a6', '#3a3a3a', '#c45a2a', '#5a6a80'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  const box = (parent, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };

  for (const n of floors) {
    const y = levelY(n), grp = new THREE.Group();
    grp.name = `interiors-${n}`; floorGroups[n].add(grp); overlays.push(grp);
    for (const h of hotspots) {
      const it = { h, level: n, y, on: false, t: 0, kind: h.kind, room: roomAt((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, y) || '' };
      it.cx = (h.x0 + h.x1) / 2; it.cz = (h.z0 + h.z1) / 2;
      const yaw = Math.atan2(h.nx, h.nz); // turns local +z to the piece's front
      if (h.kind === 'tv') {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.79), tvMat);
        m.position.set(h.screen[0] + h.nx * 0.004, y + h.screen[1], h.screen[2] + h.nz * 0.004); m.rotation.y = yaw; m.visible = false; grp.add(m);
        it.screen = m;
      }
      if (h.kind === 'fridge') {
        const g = new THREE.Group(); g.position.set(h.front[0], y, h.front[2]); g.rotation.y = yaw; grp.add(g);
        const inner = box(g, 0.62, 1.7, 0.01, fridgeIn, 0, 0.95, 0.003); inner.visible = false;
        for (let i = 0; i < 3; i++) { const sh = box(g, 0.6, 0.01, 0.08, shelfM, 0, 0.6 + i * 0.4, 0.04); sh.visible = false; it.shelves = (it.shelves || []).concat(sh); }
        const hinge = new THREE.Group(); hinge.position.set(-0.35, 0, 0.012); g.add(hinge); // hinge on the left edge
        box(hinge, 0.7, 1.82, 0.03, steel, 0.35, 0.93, 0.0);
        box(hinge, 0.02, 0.55, 0.03, new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.4 }), 0.62, 1.05, 0.03);
        it.inner = inner; it.hinge = hinge; it.openAng = -1.9;
      }
      if (h.kind === 'wardrobe') {
        const g = new THREE.Group(); g.position.set(h.px + h.nx * (h.d / 2), y, h.pz + h.nz * (h.d / 2)); g.rotation.y = yaw; grp.add(g);
        const inner = box(g, h.w - 0.04, h.h - 0.5, 0.004, darkIn, 0, (h.h - 0.5) / 2 + 0.03, 0.007); // covers the closed front while open inner.visible = false;
        const clothes = new THREE.Group(); clothes.visible = false; g.add(clothes);
        for (let i = 0; i < Math.floor((h.w - 0.2) / 0.11); i++) box(clothes, 0.04, 0.8, 0.02, clothM[i % clothM.length], -h.w / 2 + 0.14 + i * 0.11, 1.2, 0.02);
        const mat = new THREE.MeshStandardMaterial({ color: '#cfc6b8', roughness: 0.5 });
        const leaves = [-1, 1].map((side) => {
          const hinge = new THREE.Group(); hinge.position.set(side * (h.w / 2), 0, 0.012); g.add(hinge);
          box(hinge, h.w / 2 - 0.005, h.h - 0.47, 0.02, mat, -side * (h.w / 4), (h.h - 0.47) / 2 + 0.02, 0.01);
          return { hinge, side };
        });
        // the leaves only show while moving or open (closed, the merged front is already there)
        leaves.forEach((l) => (l.hinge.visible = false));
        it.inner = inner; it.clothes = clothes; it.leaves = leaves;
      }
      if (h.kind === 'curtain') {
        it.stacks = [];
        furnGroups[n].traverse((o) => { if (o.userData.curtainStack && o.name.startsWith(h.id + '-')) it.stacks.push(o); });
      }
      if (h.kind === 'side' && h.lampIndex != null) {
        it.lamp = floorLamps[n][h.lampIndex];
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glowM); gl.position.set(h.bulb[0], y + h.bulb[1], h.bulb[2]); gl.visible = false; grp.add(gl);
        it.glow = gl;
      }
      items.push(it);
    }
  }

  function actions(it) { if (it.lamp) it.lit = lampLit(it.lamp); return (KIND_ACTIONS[it.kind] || KIND_ACTIONS.info)(it, it.h); }
  function card(it) {
    const h = it.h, w = h.x1 - h.x0, d = h.z1 - h.z0, ht = h.y1 - h.y0;
    const [a, b] = Math.abs(h.nx) > 0.5 ? [d, w] : [w, d];
    return { name: h.name, room: it.room, size: `${a.toFixed(2)} × ${b.toFixed(2)} × ${ht.toFixed(2)} m (w × d × h)`, material: h.material, desc: h.desc, actions: actions(it) };
  }
  function toggle(it) {
    if (it.lamp) { it.on = !lampLit(it.lamp); it.lamp.forced = it.on; it.lit = it.on; return it.on; }
    it.on = !it.on;
    return it.on;
  }
  function update(dt) {
    let anyTV = false;
    for (const it of items) {
      const target = it.on ? 1 : 0;
      if (it.t !== target) it.t = target > it.t ? Math.min(1, it.t + dt / 0.8) : Math.max(0, it.t - dt / 0.8);
      const k = it.t * it.t * (3 - 2 * it.t);
      if (it.screen) { it.screen.visible = it.on; anyTV = anyTV || it.on; }
      if (it.hinge) { it.hinge.rotation.y = it.openAng * k; it.inner.visible = it.t > 0.02; it.shelves.forEach((s) => (s.visible = it.t > 0.02)); }
      if (it.leaves) { const show = it.t > 0.001; it.inner.visible = show; it.clothes.visible = show; for (const l of it.leaves) { l.hinge.visible = show; l.hinge.rotation.y = l.side * 1.75 * k; } }
      if (it.stacks) for (const s of it.stacks) { const c = s.userData.curtainStack; const full = Math.max(1, (c.span + 0.05) / c.len); const sc = 1 + (full - 1) * k; if (c.axis === 'x') s.scale.x = sc; else s.scale.z = sc; }
      if (it.glow) it.glow.visible = lampLit(it.lamp);
    }
    if (anyTV) { tvT += dt; const f = Math.floor(tvT * 8); if (f !== tvFrame) { tvFrame = f; drawTV(f); } }
  }
  // Nearest usable piece in front of you on your floor.
  function nearest(px, pz, feet, yaw, range = 1.15) {
    let best = null, bd = range;
    for (const it of items) {
      if (Math.abs(feet - it.y) > 0.4) continue;
      const h = it.h;
      const nx = Math.max(h.x0, Math.min(px, h.x1)), nz = Math.max(h.z0, Math.min(pz, h.z1));
      const d = Math.hypot(nx - px, nz - pz);
      if (d > bd) continue;
      const dx = it.cx - px, dz = it.cz - pz, dc = Math.hypot(dx, dz) || 1;
      if ((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / dc < 0.45) continue;
      bd = d; best = it;
    }
    return best;
  }
  function dispose() {
    for (const g of overlays) { g.parent && g.parent.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
    for (const it of items) if (it.lamp) delete it.lamp.forced;
  }
  return { items, update, nearest, card, toggle, actions, dispose };
}
