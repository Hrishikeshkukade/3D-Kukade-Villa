// World-space box projection for UVs. Pure array math, no three import, so the
// node tests that stub three keep working.
//
// BoxGeometry gives every face 0–1 UVs, which stretches a 1.2 m plaster or stone
// texture across a 12 m wall and squeezes it on a 0.3 m tread. This rewrites the
// UVs from the vertex positions (metres) so one texture repeat always covers
// `scale` metres, the same convention floorPlane() in mats.js uses.
//
// Faces are classified by their dominant normal axis:
//   ±y (floors, tops, soffits): u = x, v = −z   (matches floorPlane)
//   ±x (north / south faces):   u = ±z, v = y
//   ±z (east / west faces):     u = ±x, v = y
export function boxProjectUV(geometry, scale = 1.2) {
  const a = geometry && geometry.attributes;
  const pos = a && a.position, nor = a && a.normal, uv = a && a.uv;
  if (!pos || !nor || !uv || !pos.array || !nor.array || !uv.array) return geometry;
  const p = pos.array, n = nor.array, t = uv.array, s = 1 / scale;
  const count = Math.min(pos.count ?? p.length / 3, uv.count ?? t.length / 2);
  for (let i = 0; i < count; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = -z; }
    else if (ax >= az) { u = nx > 0 ? -z : z; v = y; }
    else { u = nz > 0 ? x : -x; v = y; }
    t[i * 2] = u * s;
    t[i * 2 + 1] = v * s;
  }
  uv.needsUpdate = true;
  return geometry;
}

// Scale stored on a material (metres per texture repeat), or the default.
export function uvScaleOf(material, fallback = 1.2) {
  if (!material || Array.isArray(material)) return fallback;
  const s = material.userData && material.userData.uvScale;
  return s > 0 ? s : fallback;
}
