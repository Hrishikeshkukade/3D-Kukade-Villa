# Kukade Residency: project analysis

Baseline analysed: commit `92b48f4` ("Started Working on project") on `Hrishikeshkukade/3D-Kukade-Villa`.
This is the same code as the uploaded zip `kukade-residency-3d-main`. Git history is the backup of the original source: `git checkout 92b48f4 -- .` restores it exactly.

Screenshots of the original scene, taken headless in Chromium (SwiftShader WebGL, 1600×900), are in [`docs/screenshots/before/`](docs/screenshots/before/).

## 1. Project architecture

| Item | Finding |
|---|---|
| Type | Static web app. ES modules loaded straight from the browser. No bundler, no `package.json`, no build step. |
| Entry point | `index.html` → `app.js` (1,382 lines). `preview.html` → `preview.js` is a separate material-swatch page. |
| Dependencies | Import map in `index.html`: `three@0.160.0`, `three-mesh-bvh@0.7.8`, `three-gpu-pathtracer@0.0.23`, all from the jsDelivr CDN. Google Fonts (Inter, Cormorant Garamond). |
| Assets | None. Every texture is painted on a `<canvas>` at runtime (`mats.js`). No models, no image files, no HDRIs. |
| Source of truth | `layout.js` holds every dimension in metres, extracted from the working drawings (`KUKADE WD SET.pdf`, not in the repo). `DRAWINGS_SPEC.md` documents it. |
| Size | 73 JS modules, ~7,400 lines. |

### Module map

| Module | Role |
|---|---|
| `layout.js` | Levels, walls, openings, rooms, ground floor, terrace, facade colours, site polygon, interior themes. |
| `house.js` | Builds the architecture from `layout.js`: walls with facade skins, openings (doors, windows, sliders, W4 box windows, vents), slabs, stair, bath tiling, railings, jali panels, terrace, site, trees. Merges meshes per material. Walk heights and room lookup. |
| `mats.js` | Procedural canvas textures (wood, tile, marble, plaster, grass, asphalt, paver, concrete, jali, rug, fabric, art, sign), normal and roughness maps, the shared material library `M`, and theme materials. |
| `furniture.js` | Furniture for every room in four interior themes, plus ground-floor contents and parked cars. |
| `site.js` | Street context: far carriageway, median, footpaths, zebra crossings, roadside trees, neighbour walls, parked cars. |
| `extras.js` + 39 small modules | Optional details loaded one by one (`terrace`, `lamps`, `gate`, `wall`, `shrubs`, `trees`, `tank`, `bollards`, `downpipe`, `gutter`, and so on). A module that fails is skipped silently. |
| `app.js` | Renderer, sky, sun and hemisphere lights, time of day, walk mode, dollhouse, plan view, guided tour, minimap, post-processing (GTAO, bloom, SMAA), and a GPU path-traced Photo mode. |
| `export-model.js` | GLB exporter for the live scene (not wired to any button). |
| Unused modules | `areas.js`, `bookmarks.js`, `catalog.js`, `columns.js`, `daylight.js`, `door-heights.js`, `schedule.js`, `finishes.js`, `heads.js`, `loading.js`, `minimap-data.js`, `parking.js`, `perf.js`, `stairs.js`, `tap.js`, `bin.js`, `hook.js` are imported by nothing in the app. They are left in place: they are small, harmless and may be used by tests or future work. |

## 2. Current scene structure

```
Scene
├─ sky dome (ShaderMaterial, radius 500, renderOrder −1)
├─ HemisphereLight, DirectionalLight "sun" (4096² shadow map), 8 pooled PointLights
├─ level0 … level4   (Group per level, meshes merged by material)
│    level0: shops, plinths, front steps, walkway, parking slab, ramp, columns, core stair
│    level1-3: identical flats (walls, openings, slabs, floors, bath tiles, stair, facade segment)
│    level4: terrace, parapets, headroom room, top band, "Kukade Residency" sign
│    + furniture group per level (loaded async)
├─ site (grass plane, plot paving, roads, compound wall, trees, street lamp)
├─ street (site.js: far road, footpaths, zebra, roadside trees, neighbour walls, cars)
└─ ~38 extras groups (gate, lamps, shrubs, tank, bollards, …)
```

Measured in the running app: 409 meshes, 311k triangles, 103 materials.

Building facts (from `DRAWINGS_SPEC.md`): stilt + 3 floors, three identical 3-bedroom flats of 170 m², terrace at +13.95 m, headroom to +17.25 m. Corner plot with the main road to the east (−z) and a side road to the north (−x). Front facade: full-height terracotta brick jali over the kitchens, white walls with glass balcony rails and dark ACP bands, grey devghar panel. Rear and south faces in tan render with grey window surrounds.

## 3. How it looks today

The architecture itself is accurate and well detailed: walls, openings, stair, W4 box windows, bay window, jali and facade colours all follow the drawings. Interiors are fully furnished. The things that make it read as a "Three.js demo" rather than an architectural visualisation are lighting, environment, vegetation and texture scale.

## 4. Detected issues

### Rendering and lighting
1. **Indoor studio environment used for an outdoor scene.** `scene.environment` is `RoomEnvironment` (a grey box room). Every glossy surface outside, including all glass, reflects a grey room instead of the sky. This is the main reason the glass and ACP look flat.
2. **No atmospheric depth.** No fog or aerial perspective. The 160 m grass plane ends in a hard green edge against the sky (visible in the aerial shot).
3. **Sky is a two-colour gradient** with no horizon haze and no ground bounce colour. The environment map does not follow the time of day.
4. **Exposure and light balance.** The hemisphere light and the environment both add fill, so shadowed faces wash out at midday and contrast is low. ACES tone mapping with exposure 0.75–0.95 desaturates the terracotta.
5. **Shadow frustum** is fixed at ±17 m around the building. Trees and the compound wall outside it cast no shadows.

### Materials and textures
6. **Stretched textures on every box.** `boxMesh()` uses `BoxGeometry`'s default 0–1 UVs per face. The plaster, concrete, stone and paver maps are stretched across walls 12–15 m long, and squeezed on 0.3 m stair treads. Floors (`floorPlane`) already use world-metre UVs; boxes do not.
7. **Glass** is a 22 % opaque tinted sheet with no Fresnel. With the studio environment it reads as grey plastic.
8. **Facade paint** (white, tan, grey cladding) has no texture map at all, so large walls are perfectly flat colour.
9. **Colour space handling** bakes albedo canvases to linear bytes and marks them `NoColorSpace` (a workaround for the path tracer). It renders correctly in the browser, but any glTF export writes those bytes as sRGB base colour, so in Blender every textured material comes out too dark. See §6.

### Vegetation and landscape
10. **Trees are 4 low-poly icosahedrons on a cylinder**, defined three times (`house.js`, `site.js`, `trees.js`). Shrubs are 8-segment spheres. This is the most "toy-like" element in every exterior view.
11. **Grass** is a flat repeated canvas with no variation, visible tiling from above.

### Code-level bugs
12. **Race on the optional extras.** `attachExtras()` is async but `app.js` does not await it. `collectLampMats(scene)` runs before the extras exist, so lamps in the extras (street lamps, gate light, path lights) never join the lamp material set, and their materials keep the default environment intensity.
13. **Guided tour, Master Bedroom stop** puts the camera at (7.4, 11.0), 7 cm from the open D1 door leaf. The whole frame is the door (screenshot `06_bedroom1`).
14. **`setDollCam(true)`** is called with an argument it ignores (harmless).
15. **README** says `cd kukade`; the repository folder has another name.
16. **CDN-only dependencies.** If jsDelivr is unreachable (offline, corporate proxy, this build environment) the app does not start. There is no local fallback.
17. **Photo mode** is marked experimental by the author: some materials come out with the wrong colour in the path tracer. Not changed here (see §5); Blender replaces it for final renders.

### Geometry
18. No overlapping or missing structural elements were found against `DRAWINGS_SPEC.md`. Walls, slabs, stair risers (21 × 157 mm), openings and levels match. Coplanar faces are already offset by a few millimetres (floors +6 mm, bath tiles 6 mm off the wall), so z-fighting was not seen in the screenshots.
19. The north-box sloped caps (`slopeCap`) are built with zero UVs, so any texture on them is a single texel. They use flat grey, so it is not visible today, but it breaks once textured.

### Missing assets
- The uploaded zip has two folders that were never pushed to GitHub: `drawings/` (6 PDFs, the architect's working drawings and 3D facade options) and `test/` (37 `node:test` specs). `test/` is restored in this branch and all 47 tests pass. `drawings/` is **not** committed: its README says the drawings are the property of Ar. Tushar Bhambare & Associates and the repo must stay private, and this GitHub repository is currently public. The folder is listed in `.gitignore`; keep the PDFs locally (or make the repo private first).
- No HDRI, no image textures, no tree or plant models. Everything is procedural, which keeps the repo small but limits realism.
- No `package.json`, so there is no pinned local install of three.js.

## 4b. Cross-check against the drawings

The drawings in the zip were rendered and compared with the model:
- **KUKADE WD SET.pdf** (15 sheets): plans of the 1st/2nd/3rd floors, terrace and roof match `FLAT_WALLS`, `FLAT_OPENINGS` and `TERRACE`. The north, west and south elevations match the facade finishes (grey north cladding with W4 box windows and the jali duct, tan west/south render with grey window surrounds, scattered small windows on the south). Section AA confirms the levels (+0.45 parking, +0.75 plinth, 3.30 m floor-to-floor, +13.95 terrace, +17.25 headroom). The W5 bay detail (sill 0.60, lintel 2.40, 0.60 projection) matches `house.js`.
- **Kukade 3d visualisation 2 options.pdf**: the chosen terracotta option shows crisp white walls, a vivid orange brick-jali panel running the full height, dark slab fascias, glass balcony rails, "Kukade Residency" lettering at the top and a beige stone ground-floor base. This is used as the colour and material reference for the photoreal pass.
- No dimensional corrections were needed. The improvements below are about how the same geometry is rendered.

## 5. Proposed improvements (preserving the design)

The architecture in `layout.js` is not changed. All improvements are to rendering, materials, vegetation and code.

| Area | Change |
|---|---|
| Environment | Replace `RoomEnvironment` with a PMREM environment rendered from the sky itself, regenerated on every time-of-day change, so glass and metal reflect the actual sky and sun. |
| Sky | Physically-styled sky shader: horizon haze, sun disc and halo, ground colour below the horizon. |
| Atmosphere | Exponential fog matched to the horizon colour, so distance fades naturally and the ground plane edge disappears. |
| Lighting | Rebalance sun, hemisphere and environment intensities; switch to AgX tone mapping (three r160) for more natural highlights and saturation. Wider, tighter-fit shadow frustum with softer filtering. |
| Texture scale | World-space (box-projected) UVs for every box, so 1 texture unit = the documented metres everywhere. |
| Facade | Subtle render/plaster albedo maps on the white, tan and grey facade materials. |
| Glass | Physical glass: low roughness, Fresnel reflection of the sky environment, slight green tint, specular highlight. |
| Vegetation | One shared procedural tree generator (`foliage.js`): branched tapered trunk, clustered noise-displaced canopy with per-vertex colour variation. Used by all three tree sources. Shrubs get the same treatment. |
| Bugs | Await extras before collecting lamp materials; move the bedroom tour stop clear of the door; README path. |
| Offline | Optional local `node_modules` fallback documented (`npm install` + import map note). |

Photo mode (the in-browser path tracer) is kept as it is. Its colour problems come from the path tracer's texture atlas, and cinematic output now goes through Blender instead.

## 6. Recommended Three.js → Blender workflow

1. **Export GLB from the corrected scene** with a headless browser (`pipeline/export-glb.mjs`). It loads the app, waits for furniture and extras, then calls a dedicated exporter that:
   - removes the sky dome, CSS labels and runtime-only point-light pool;
   - converts the linear-baked albedo canvases back to sRGB so the glTF is standard-compliant (fixes issue 9);
   - keeps every level, the furniture of all three flats, the site and the extras, with names, transforms, UVs and materials.
2. **Import into Blender** with `blender/01_import_scene.py` (glTF importer), then verify object and material counts against the export manifest.
3. **Upgrade materials** (`blender/02_materials.py`): glass to transmission glass, metals and chrome, water, lamp emission, leaf subsurface, bump/roughness tuning by material name. All Principled BSDF.
4. **World and lights** (`blender/03_lighting.py`): Nishita physical sky + sun aligned to the same sun direction as the app at the chosen time, soft sun angle, interior lamps as area/point lights.
5. **Cameras** (`blender/04_cameras.py`): a shot list built from the real coordinates in `layout.js` (establishing aerial, front approach, corner orbit, elevation pan, entry, interior living/kitchen/master bedroom, hero shot), Bézier-eased keys, one camera per shot, cut with markers.
6. **Render** (`blender/05_render.py`): Cycles, OpenImageDenoise, adaptive sampling, AgX view transform, 1920×1080 at 30 fps, PNG sequence → FFmpeg H.264 MP4. A low-resolution preview mode uses the same script with a flag.

Blender MCP note: Blender MCP runs on the user's own computer, which is not connected to the cloud environment this work was done in. The scripts therefore run both ways: `blender -b -P blender/run_all.py -- …` from a terminal, or pasted into Blender MCP's Python execution tool one by one. The pipeline was tested here with the official `bpy` module (Blender 5.3 as a Python package, Cycles on CPU).
