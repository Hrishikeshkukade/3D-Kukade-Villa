// Procedural textures + shared material library (no external assets).
// The path tracer blits every map with a raw texture2D into an 8-bit atlas and
// samples that atlas as linear. Albedo is therefore stored as linear bytes
// (NoColorSpace), after the canvas is painted in sRGB. Roughness and normals
// are linear data too. Flat THREE.Color paint is already linear, so both paths match.
import * as THREE from 'three';

let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const texCache = new Map();
const matCache = new Map();

const MAP = 1024; // path tracer resamples every map to 1024; author at that size

function finishTex(t) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  t.offset.set(0, 0);
  t.center.set(0, 0);
  t.rotation = 0;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.flipY = true;
  t.premultiplyAlpha = false;
  // NoColorSpace: the bytes are already what the shader should sample.
  // SRGBColorSpace would make the rasteriser decode again, and the path tracer would not.
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// IEC 61966-2-1, same curve WebGL uses when a texture is SRGBColorSpace.
function srgbByteToLinear(b) {
  const c = b / 255;
  const l = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return Math.min(255, Math.round(l * 255));
}

function linearizeCanvas(canvas) {
  const g = canvas.getContext('2d');
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = srgbByteToLinear(d[i]);
    d[i + 1] = srgbByteToLinear(d[i + 1]);
    d[i + 2] = srgbByteToLinear(d[i + 2]);
  }
  g.putImageData(img, 0, 0);
}

function canvasTex(key, size, draw, srgb = true) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  seed = 7 + key.length * 131;
  draw(g, size);
  // Paint in sRGB (hex, hsl, rgba overlays), then bake linear so both renderers
  // see the same values the old sRGB upload decoded to. Data maps (roughness) skip this.
  if (srgb) linearizeCanvas(c);
  const t = finishTex(new THREE.CanvasTexture(c));
  t.userData = { ...(t.userData || {}), linearBaked: !!srgb };
  texCache.set(key, t);
  return t;
}

export function shade(hex, f) {
  const c = new THREE.Color(hex);
  if (f >= 0) c.lerp(new THREE.Color('#ffffff'), f); else c.lerp(new THREE.Color('#000000'), -f);
  return '#' + c.getHexString();
}

function fillWrap(g, s, x, y, w, h) {
  const xs = [x], ys = [y];
  if (x < 0) xs.push(x + s);
  if (x + w > s) xs.push(x - s);
  if (y < 0) ys.push(y + s);
  if (y + h > s) ys.push(y - s);
  for (const xx of xs) for (const yy of ys) g.fillRect(xx, yy, w, h);
}

function noise(g, s, alpha, n = 4000, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha * rand()})` : `rgba(0,0,0,${alpha * rand()})`;
    fillWrap(g, s, rand() * s, rand() * s, size, size);
  }
}

// Linear data byte. roughnessMap / normal data must not go through sRGB.
function rgbByte(v) {
  const b = Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `rgb(${b},${b},${b})`;
}
const B = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255) / 255;

// --- textures (world-scale noted: texture tile covers N metres when UV = metres / N) ---
export const T = {
  // planks: texture = 1.2 m square
  wood(hex) {
    return canvasTex('wood' + hex, MAP, (g, s) => {
      const rows = 7, ph = s / rows;
      for (let r = 0; r < rows; r++) {
        const lens = [];
        let left = s;
        while (left > s * 0.18) {
          const len = Math.min(left, s * (0.22 + rand() * 0.2));
          lens.push(len);
          left -= len;
        }
        if (left > 0) lens.push(left);
        let x0 = 0;
        for (const len of lens) {
          g.fillStyle = shade(hex, (rand() - 0.5) * 0.16);
          g.fillRect(x0, r * ph, len + 1, ph + 1);
          for (let k = 0; k < 7; k++) {
            g.strokeStyle = `rgba(40,20,5,${0.05 + rand() * 0.07})`;
            g.lineWidth = 1;
            const y = r * ph + 2 + rand() * (ph - 4);
            g.beginPath(); g.moveTo(x0 + 2, y);
            g.lineTo(x0 + len - 2, y + (rand() - 0.5) * 2);
            g.stroke();
          }
          g.fillStyle = 'rgba(30,15,5,0.35)';
          g.fillRect(x0, r * ph, 2, ph);
          x0 += len;
        }
        g.fillStyle = 'rgba(30,15,5,0.3)';
        g.fillRect(0, r * ph, s, 2);
      }
    });
  },
  // vitrified / marble-look tiles: texture = 1.2 m (2×2 tiles of 600)
  tile(hex, veins = true) {
    return canvasTex('tile' + hex + veins, MAP, (g, s) => {
      g.fillStyle = hex; g.fillRect(0, 0, s, s);
      if (veins) for (let i = 0; i < 18; i++) {
        g.strokeStyle = `rgba(120,110,100,${0.05 + rand() * 0.09})`; g.lineWidth = 1;
        g.beginPath(); let x = rand() * s, y = rand() * s; g.moveTo(x, y);
        for (let k = 0; k < 6; k++) { x += (rand() - 0.35) * s * 0.08; y += (rand() - 0.5) * s * 0.08; g.lineTo(x, y); }
        g.stroke();
      }
      noise(g, s, 0.035, 5000, 2);
      g.fillStyle = 'rgba(90,85,80,0.4)';
      const w = 4;
      fillWrap(g, s, 0, -w / 2, s, w); fillWrap(g, s, 0, s / 2 - w / 2, s, w);
      fillWrap(g, s, -w / 2, 0, w, s); fillWrap(g, s, s / 2 - w / 2, 0, w, s);
    });
  },
  // bathroom tile 300 × 600: texture = 1.2 m
  bath(hex) {
    return canvasTex('bath' + hex, MAP, (g, s) => {
      g.fillStyle = hex; g.fillRect(0, 0, s, s);
      noise(g, s, 0.04, 4000, 2);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      const w = 3;
      for (let i = 0; i < 4; i++) fillWrap(g, s, 0, (i * s) / 4 - w / 2, s, w);
      for (let i = 0; i < 2; i++) fillWrap(g, s, (i * s) / 2 - w / 2, 0, w, s);
    });
  },
  marble(hex) {
    return canvasTex('marble' + hex, MAP, (g, s) => {
      g.fillStyle = hex; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 28; i++) {
        const pts = [[rand() * s, 0]];
        while (pts[pts.length - 1][1] < s) {
          const [x, y] = pts[pts.length - 1];
          pts.push([x + (rand() - 0.5) * s * 0.06, y + s * (0.04 + rand() * 0.06)]);
        }
        g.strokeStyle = `rgba(90,80,70,${0.05 + rand() * 0.14})`; g.lineWidth = 1 + rand() * 1.5;
        for (const ox of [0, s, -s]) {
          g.beginPath();
          pts.forEach(([x, y], k) => (k ? g.lineTo(x + ox, y) : g.moveTo(x + ox, y)));
          g.stroke();
        }
      }
      noise(g, s, 0.028, 3500, 2);
    });
  },
  // Near-white plaster speck. Multiplied by the theme wall colour, so the mean stays white.
  plaster() {
    return canvasTex('plaster', MAP, (g, s) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
      noise(g, s, 0.028, 7000, 2);
    });
  },
  fabric(hex) {
    return canvasTex('fab' + hex, MAP, (g, s) => {
      g.fillStyle = hex; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) { g.fillStyle = `rgba(0,0,0,${0.025 + rand() * 0.03})`; g.fillRect(0, y, s, 1); }
      for (let x = 0; x < s; x += 3) { g.fillStyle = `rgba(255,255,255,${0.018 + rand() * 0.025})`; g.fillRect(x, 0, 1, s); }
    });
  },
  rug(hex, hex2) {
    return canvasTex('rug' + hex + hex2, MAP, (g, s) => {
      const u = s / 512;
      g.fillStyle = hex; g.fillRect(0, 0, s, s);
      g.strokeStyle = hex2; g.lineWidth = 14 * u; g.strokeRect(24 * u, 24 * u, s - 48 * u, s - 48 * u);
      g.lineWidth = 3 * u; g.strokeRect(50 * u, 50 * u, s - 100 * u, s - 100 * u);
      g.fillStyle = hex2;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        const cx = (110 + i * 73) * u, cy = (110 + j * 73) * u;
        g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.globalAlpha = 0.5; g.fillRect(-9 * u, -9 * u, 18 * u, 18 * u); g.restore();
      }
      noise(g, s, 0.05, 8000, 2);
    });
  },
  grass() {
    return canvasTex('grass', MAP, (g, s) => {
      g.fillStyle = '#5d7d3a'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 48000; i++) {
        g.fillStyle = `hsl(${78 + rand() * 28},${36 + rand() * 22}%,${24 + rand() * 18}%)`;
        fillWrap(g, s, rand() * s, rand() * s, 1.5, 3);
      }
    });
  },
  asphalt() {
    return canvasTex('asphalt', MAP, (g, s) => {
      g.fillStyle = '#3b3c3f'; g.fillRect(0, 0, s, s); noise(g, s, 0.11, 22000, 2);
    });
  },
  paver() { // 0.6 m pavers in a 2.4 m texture
    return canvasTex('paver', MAP, (g, s) => {
      const n = 4, p = s / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.fillStyle = shade('#b9b2a6', (rand() - 0.5) * 0.1); g.fillRect(i * p, j * p, p, p);
      }
      noise(g, s, 0.06, 8000, 2);
      g.fillStyle = 'rgba(70,65,60,0.55)';
      const w = 4;
      for (let i = 0; i < n; i++) { fillWrap(g, s, 0, i * p - w / 2, s, w); fillWrap(g, s, i * p - w / 2, 0, w, s); }
    });
  },
  concrete() {
    return canvasTex('concrete', MAP, (g, s) => {
      g.fillStyle = '#9a9894'; g.fillRect(0, 0, s, s); noise(g, s, 0.07, 12000, 2);
    });
  },
  jaali() {
    return canvasTex('jaali', MAP, (g, s) => {
      const u = s / 256;
      g.fillStyle = '#3a2210'; g.fillRect(0, 0, s, s);
      g.fillStyle = '#ffcf7a';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        g.beginPath(); g.arc((16 + i * 32) * u, (16 + j * 32) * u, 11 * u, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#3a2210';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        g.save(); g.translate((16 + i * 32) * u, (16 + j * 32) * u); g.rotate(Math.PI / 4); g.fillRect(-4 * u, -4 * u, 8 * u, 8 * u); g.restore();
      }
    });
  },
  art(n) {
    const pal = [['#c45a2a', '#e8c9a0', '#2f4858', '#f3efe7'], ['#6f8f80', '#e4e0d8', '#c9a14a', '#2a2a2a'], ['#8b5e3c', '#d9b38c', '#3a3a3a', '#f0e6d8']][n % 3];
    return canvasTex('art' + n, MAP, (g, s) => {
      const u = s / 256;
      g.fillStyle = pal[3]; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = pal[i % 3]; g.globalAlpha = 0.85;
        g.beginPath(); g.arc(rand() * s, rand() * s, (20 + rand() * 70) * u, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1; g.strokeStyle = pal[2]; g.lineWidth = 3 * u;
      g.beginPath(); g.moveTo(0, s * 0.7); g.bezierCurveTo(s * 0.3, s * 0.4, s * 0.6, s * 0.9, s, s * 0.5); g.stroke();
    });
  },
  // Exterior render / paint: low-frequency patches plus fine speck, near white so the
  // material colour sets the hue. Texture = 3 m (material.userData.uvScale).
  stucco() {
    return canvasTex('stucco', MAP, (g, s) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        const r = s * (0.03 + rand() * 0.12), x = rand() * s, y = rand() * s, a = 0.012 + rand() * 0.02;
        g.fillStyle = rand() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,250,240,${a})`;
        for (const ox of [0, s, -s]) for (const oy of [0, s, -s]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill(); }
      }
      // faint vertical weathering streaks
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(60,50,40,${0.008 + rand() * 0.012})`;
        fillWrap(g, s, rand() * s, rand() * s, 2 + rand() * 6, s * (0.1 + rand() * 0.3));
      }
      noise(g, s, 0.035, 26000, 2);
    });
  },
  // Leaf cluster card (alpha cut-out). Leaves drawn as pointed ellipses with a midrib.
  leaves() {
    return canvasTex('leaves', 512, (g, s) => {
      g.clearRect(0, 0, s, s);
      g.strokeStyle = 'rgba(70,52,30,0.9)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(s * 0.5, s * 0.98); g.quadraticCurveTo(s * 0.47, s * 0.6, s * 0.52, s * 0.2); g.stroke();
      for (let i = 0; i < 46; i++) {
        const t = rand(), x = s * (0.5 + (rand() - 0.5) * 0.78 * (0.4 + t)), y = s * (0.1 + 0.8 * (1 - t) * rand() + 0.1 * t);
        const len = s * (0.11 + rand() * 0.07), wid = len * (0.36 + rand() * 0.12), ang = (rand() - 0.5) * 2.6;
        const hue = 86 + rand() * 30, sat = 40 + rand() * 25, lig = 32 + rand() * 22;
        g.save(); g.translate(x, y); g.rotate(ang);
        g.fillStyle = `hsl(${hue},${sat}%,${lig}%)`;
        g.beginPath(); g.moveTo(0, -len / 2); g.quadraticCurveTo(wid, 0, 0, len / 2); g.quadraticCurveTo(-wid, 0, 0, -len / 2); g.fill();
        g.strokeStyle = `hsla(${hue},${sat}%,${lig + 14}%,0.6)`; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, -len / 2); g.lineTo(0, len / 2); g.stroke();
        g.restore();
      }
    });
  },
  bark() {
    return canvasTex('bark', 512, (g, s) => {
      g.fillStyle = '#5b4a3c'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = rand() > 0.5 ? `rgba(30,22,16,${0.15 + rand() * 0.25})` : `rgba(150,135,115,${0.08 + rand() * 0.15})`;
        fillWrap(g, s, rand() * s, rand() * s, 1 + rand() * 3, s * (0.04 + rand() * 0.12));
      }
      noise(g, s, 0.08, 6000, 2);
    });
  },
  sign(text) {
    return canvasTex('sign' + text, 2048, (g, s) => {
      g.clearRect(0, 0, s, s);
      g.fillStyle = '#c9a14a'; g.font = `300 ${Math.round(s * 120 / 1024)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, s / 2, s / 2);
    });
  },
};

// --- normal maps from procedural height fields (surface relief) ---
export function normalMap(key, size, drawHeight, strength = 2) {
  if (texCache.has('N' + key)) return texCache.get('N' + key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true }); seed = 11 + key.length * 97;
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size); drawHeight(g, size);
  const src = g.getImageData(0, 0, size, size).data, out = g.createImageData(size, size), d = out.data;
  const h = (x, y) => src[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = finishTex(new THREE.CanvasTexture(c));
  texCache.set('N' + key, t); return t;
}
const grain = (g, s, n, a, w = 1) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    fillWrap(g, s, rand() * s, rand() * s, w * (1 + rand() * 6), w);
  }
};
function grooves(g, s, across, down, width, color = '#303030') {
  g.fillStyle = color;
  for (let i = 0; i < across; i++) fillWrap(g, s, (i * s) / across - width / 2, 0, width, s);
  for (let i = 0; i < down; i++) fillWrap(g, s, 0, (i * s) / down - width / 2, s, width);
}
export const N = {
  wood: () => normalMap('wood', MAP, (g, s) => { grain(g, s, 14000, 0.1, 1.2); g.fillStyle = '#202020'; for (let r = 0; r < 7; r++) fillWrap(g, s, 0, (r * s) / 7 - 2, s, 4); }, 4),
  tile: () => normalMap('tile', MAP, (g, s) => grooves(g, s, 2, 2, 6), 4),
  bath: () => normalMap('bath', MAP, (g, s) => grooves(g, s, 2, 4, 5), 4),
  fabric: () => normalMap('fabric', MAP, (g, s) => {
    for (let y = 0; y < s; y += 3) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y, s, 1); }
    for (let x = 0; x < s; x += 3) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 1, s); }
  }, 2.5),
  plaster: () => normalMap('plaster', MAP, (g, s) => {
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${rand() > 0.5 ? 255 : 0},${rand() > 0.5 ? 255 : 0},128,0.05)`;
      g.beginPath(); g.arc(rand() * s, rand() * s, 2 + rand() * 5, 0, 7); g.fill();
    }
  }, 1.1),
  concrete: () => normalMap('concrete', MAP, (g, s) => grain(g, s, 18000, 0.14, 1.5), 2),
  rug: () => normalMap('rug', MAP, (g, s) => grain(g, s, 16000, 0.22, 1), 2.5),
  paver: () => normalMap('paver', MAP, (g, s) => grooves(g, s, 4, 4, 6), 4),
  marble: () => normalMap('marble', MAP, (g, s) => {
    g.strokeStyle = 'rgba(40,40,40,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x0 = rand() * s;
      g.beginPath(); let x = x0, y = 0; g.moveTo(x, y);
      while (y < s) { x += (rand() - 0.5) * s * 0.05; y += s * 0.08; g.lineTo(x, y); }
      g.stroke();
    }
  }, 1.4),
  bark: () => normalMap('bark', 512, (g, s) => {
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + rand() * 0.3})`; fillWrap(g, s, rand() * s, rand() * s, 2 + rand() * 3, s * (0.05 + rand() * 0.15)); }
  }, 3),
  jaali: () => normalMap('jaali', MAP, (g, s) => {
    const u = s / 256;
    g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#2a2a2a';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      g.beginPath(); g.arc((16 + i * 32) * u, (16 + j * 32) * u, 11 * u, 0, Math.PI * 2); g.fill();
    }
  }, 2.2),
};

// Roughness masks. Pixel value multiplies material.roughness (green channel, linear).
// Face values keep the previous scalar; joints are rougher, which a flat scalar cannot do.
const WOOD_FACE = B(0.82);
const TILE_FIELD = B(0.25);
const BATH_GLAZE = B(0.24);
const BATH_FLOOR = B(0.5);
const MARBLE_FIELD = B(0.714);
const BALC_FIELD = B(0.778);
const PAVER_FIELD = B(0.918);
function roughTex(key, draw) {
  return canvasTex('R' + key, MAP, draw, false);
}
function grit(g, s) {
  g.fillStyle = rgbByte(0.96); g.fillRect(0, 0, s, s);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = rgbByte(rand() > 0.5 ? 1 : 0.92);
    fillWrap(g, s, rand() * s, rand() * s, 2, 2);
  }
}
const R = {
  wood: () => roughTex('wood', (g, s) => {
    g.fillStyle = rgbByte(WOOD_FACE); g.fillRect(0, 0, s, s);
    g.fillStyle = rgbByte(1);
    for (let r = 0; r < 7; r++) fillWrap(g, s, 0, (r * s) / 7 - 2, s, 4);
  }),
  tile: () => roughTex('tile', (g, s) => { g.fillStyle = rgbByte(TILE_FIELD); g.fillRect(0, 0, s, s); grooves(g, s, 2, 2, 5, rgbByte(1)); }),
  bathGlaze: () => roughTex('bathg', (g, s) => { g.fillStyle = rgbByte(BATH_GLAZE); g.fillRect(0, 0, s, s); grooves(g, s, 2, 4, 4, rgbByte(1)); }),
  bathFloor: () => roughTex('bathf', (g, s) => { g.fillStyle = rgbByte(BATH_FLOOR); g.fillRect(0, 0, s, s); grooves(g, s, 2, 4, 4, rgbByte(1)); }),
  marble: () => roughTex('marble', (g, s) => {
    g.fillStyle = rgbByte(MARBLE_FIELD); g.fillRect(0, 0, s, s);
    g.fillStyle = rgbByte(1);
    for (let i = 0; i < 22; i++) {
      const pts = [[rand() * s, 0]];
      while (pts[pts.length - 1][1] < s) {
        const [x, y] = pts[pts.length - 1];
        pts.push([x + (rand() - 0.5) * s * 0.05, y + s * 0.07]);
      }
      for (const ox of [0, s, -s]) {
        g.beginPath();
        pts.forEach(([x, y], k) => (k ? g.lineTo(x + ox, y) : g.moveTo(x + ox, y)));
        g.lineWidth = 2; g.strokeStyle = rgbByte(1); g.stroke();
      }
    }
  }),
  balcony: () => roughTex('balc', (g, s) => { g.fillStyle = rgbByte(BALC_FIELD); g.fillRect(0, 0, s, s); grooves(g, s, 2, 2, 5, rgbByte(1)); }),
  paver: () => roughTex('paver', (g, s) => { g.fillStyle = rgbByte(PAVER_FIELD); g.fillRect(0, 0, s, s); grooves(g, s, 4, 4, 5, rgbByte(1)); }),
  grit: () => roughTex('grit', grit),
};

// --- materials ---
// Teak, granite, and the shop shutter paint their colour into the map. The
// shutter canvas is created in house.js as sRGB; bake it to linear here and
// mark NoColorSpace. A white base colour keeps Photo mode from tinting twice.
const ALBEDO_IN_MAP = new Set(['teak', 'fGranite', 'fShutter', 'shutTex']);

function bakeSrgbMap(tex) {
  if (!tex || !tex.isTexture) return;
  const image = tex.image;
  if ((tex.colorSpace === THREE.SRGBColorSpace) && image && typeof image.getContext === 'function') {
    linearizeCanvas(image);
    tex.userData = { ...(tex.userData || {}), linearBaked: true };
  }
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
}

export function mat(key, make) {
  if (!matCache.has(key)) {
    const m = make();
    if (ALBEDO_IN_MAP.has(key)) {
      if (m && m.isTexture) bakeSrgbMap(m);
      else if (m && m.isMaterial) {
        bakeSrgbMap(m.map);
        if (m.color) m.color.set('#ffffff');
      }
    }
    if (m && m.isMaterial && !m.name) m.name = key; // stable names let the Blender scripts find materials
    matCache.set(key, m);
  }
  return matCache.get(key);
}
const std = (key, o) => mat(key, () => new THREE.MeshStandardMaterial(o));

export const M = {
  white: () => std('white', { color: '#f4f2ee', roughness: 0.85 }),
  render: () => std('render', { color: '#f3f1ec', normalMap: N.plaster(), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9 / 0.96, roughnessMap: R.grit() }),
  beige: () => std('beige', { color: '#c9b79c', roughness: 0.9 }),
  band: () => std('band', { color: '#2b2b2e', roughness: 0.6 }),
  terracotta: () => std('terra', { color: '#c45a2a', roughness: 0.75 }),
  ceiling: () => std('ceil', { color: '#fbfaf7', roughness: 0.95 }),
  concrete: () => std('conc', { color: '#ffffff', map: T.concrete(), normalMap: N.concrete(), roughness: 0.95 / 0.96, roughnessMap: R.grit() }),
  paver: () => std('paver', { color: '#ffffff', map: T.paver(), normalMap: N.paver(), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.9 / PAVER_FIELD, roughnessMap: R.paver() }),
  asphalt: () => std('asph', { color: '#ffffff', map: T.asphalt(), roughness: 0.95 / 0.96, roughnessMap: R.grit() }),
  grass: () => std('grass', { color: '#ffffff', map: T.grass(), roughness: 1, roughnessMap: R.grit() }),
  alu: () => std('alu', { color: '#2e2f33', roughness: 0.4, metalness: 0.7 }),
  steel: () => std('steel', { color: '#c9ccd0', roughness: 0.25, metalness: 0.9 }),
  chrome: () => std('chrome', { color: '#e8e8e8', roughness: 0.08, metalness: 1 }),
  brass: () => std('brass', { color: '#c9a14a', roughness: 0.3, metalness: 0.9 }),
  black: () => std('black', { color: '#1d1d1f', roughness: 0.5 }),
  grille: () => std('grille', { color: '#232323', roughness: 0.6, metalness: 0.4 }),
  teak: () => std('teak', { color: '#ffffff', map: T.wood('#8a5530'), normalMap: N.wood(), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.45 / WOOD_FACE, roughnessMap: R.wood() }),
  doorWood: () => std('doorw', { color: '#ffffff', map: T.wood('#b08a62'), normalMap: N.wood(), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.5 / WOOD_FACE, roughnessMap: R.wood() }),
  porcelain: () => std('porc', { color: '#fbfbfb', roughness: 0.15 }),
  mirror: () => std('mirror', { color: '#dfe6ea', roughness: 0.02, metalness: 1 }),
  tvScreen: () => std('tv', { color: '#0b0c0e', roughness: 0.15, metalness: 0.3 }),
  // Architectural float glass: almost clear with a faint green edge tint. Reflection comes from
  // the sky environment (app.js) through the physical specular/Fresnel terms; opacity only sets
  // how much the pane darkens what is behind it.
  glass: () => mat('glass', () => new THREE.MeshPhysicalMaterial({ color: '#d6e6e2', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.2, ior: 1.52, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, thickness: 0 })),
  frosted: () => mat('frost', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.4, transparent: true, opacity: 0.75 })),
  water: () => std('water', { color: '#6aa6c9', roughness: 0.05 }),
  leaf: () => std('leaf', { color: '#4f7a3a', roughness: 0.8 }),
  leaf2: () => std('leaf2', { color: '#6b9a45', roughness: 0.8 }),
  pot: () => std('pot', { color: '#8c5a3c', roughness: 0.8 }),
  bark: () => std('bark', { color: '#ffffff', map: T.bark(), normalMap: N.bark(), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95 }),
  leafCard: () => mat('leafCard', () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: T.leaves(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.72 })),
  leafCore: () => std('leafCore', { color: '#46662f', roughness: 0.95 }),
  jaali: () => mat('jaali', () => new THREE.MeshStandardMaterial({ color: '#3a2210', map: T.jaali(), emissive: '#ffffff', emissiveMap: T.jaali(), emissiveIntensity: 0.15, normalMap: N.jaali(), normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.7 })),
  carPaint: (c) => std('car' + c, { color: c, roughness: 0.25, metalness: 0.6 }),
  tyre: () => std('tyre', { color: '#151515', roughness: 0.9 }),
};

// Lamp materials: emissive toggled by app (userData.isLamp). No emissiveMap — app.js treats map+emissiveMap as signage.
export function lampMat(color = '#fff1d6') {
  return mat('lamp' + color, () => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.05, roughness: 0.4 });
    m.userData.isLamp = true;
    return m;
  });
}

// Theme-dependent architecture materials: created once, updated in place on theme change.
export const themeMats = {
  wall: new THREE.MeshStandardMaterial({ color: '#eeece8', roughness: 0.92, normalMap: null, normalScale: new THREE.Vector2(0.35, 0.35) }),
  floorTile: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.0 }),
  floorWood: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42 }),
  bathFloor: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 }),
  bathWall: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }),
  stone: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 }),
  balcony: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }),
  skirting: new THREE.MeshStandardMaterial({ roughness: 0.6 }),
};
for (const [k, m] of Object.entries(themeMats)) m.name = 'theme_' + k;
export function applyTheme(th) {
  const wall = themeMats.wall;
  wall.color.set(th.wall);
  wall.map = T.plaster();
  wall.normalMap = N.plaster();
  wall.normalScale.set(0.35, 0.35);
  wall.roughnessMap = R.grit();
  wall.roughness = 0.92 / 0.96;

  const tile = themeMats.floorTile;
  tile.map = T.tile(th.floorTile); tile.color.set('#ffffff');
  tile.normalMap = N.tile(); tile.normalScale.set(0.5, 0.5);
  tile.roughnessMap = R.tile(); tile.roughness = 0.18 / TILE_FIELD;

  const wood = themeMats.floorWood;
  wood.map = T.wood(th.wood); wood.color.set('#ffffff');
  wood.normalMap = N.wood(); wood.normalScale.set(0.6, 0.6);
  wood.roughnessMap = R.wood(); wood.roughness = 0.42 / WOOD_FACE;

  const bf = themeMats.bathFloor;
  bf.map = T.bath(shade(th.bathTile, -0.08)); bf.color.set('#ffffff');
  bf.normalMap = N.bath(); bf.roughnessMap = R.bathFloor(); bf.roughness = 0.35 / BATH_FLOOR;

  const bw = themeMats.bathWall;
  bw.map = T.bath(th.bathTile); bw.color.set('#ffffff');
  bw.normalMap = N.bath(); bw.roughnessMap = R.bathGlaze(); bw.roughness = 0.12 / BATH_GLAZE;

  const stone = themeMats.stone;
  stone.map = T.marble('#efe8dc'); stone.color.set('#ffffff');
  stone.normalMap = N.marble(); stone.normalScale.set(0.22, 0.22);
  stone.roughnessMap = R.marble(); stone.roughness = 0.3 / MARBLE_FIELD;

  const bal = themeMats.balcony;
  bal.map = T.tile(shade(th.floorTile, -0.18), false); bal.color.set('#ffffff');
  bal.normalMap = N.tile(); bal.normalScale.set(0.35, 0.35);
  bal.roughnessMap = R.balcony(); bal.roughness = 0.7 / BALC_FIELD;

  themeMats.skirting.color.set(th.woodDark);
  Object.values(themeMats).forEach((m) => { m.needsUpdate = true; });
}

// Plane on XZ with world-metre UVs (texture covering `scale` metres).
export function floorPlane(x0, x1, z0, z1, y, material, scale = 1.2) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / scale, -p.getZ(i) / scale);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
