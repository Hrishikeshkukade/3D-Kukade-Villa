# Kukade Residency – interactive 3D walkthrough

## Run on localhost
```
cd kukade
python3 -m http.server 8737
```
Open http://localhost:8737 (needs internet once for three.js from the jsDelivr CDN).

## Controls
- **Walk**: click the scene to look with the mouse; W A S D or the arrow keys to move; Shift to walk faster; Esc to free the mouse. On a phone, use the left stick to move, drag on the right side to look, or the ◀ ▶ ▲ ▼ and Run buttons. You start on the main road and can walk through the gate and up the stairs or take the lift to every floor and the terrace.
- **E (or tap the prompt)** uses whatever is in front of you: the lift, a door, a light switch, a family member, the TV, fridge, wardrobe, curtains, a bedside lamp, the sofa or bed. A card shows what the piece is (size, material) and its other actions.
- **Lift**: face the lift door and press E to call it. Inside, G, 1, 2, 3 or T picks a floor; O opens and C closes the doors.
- **Family**: nine family members by role (no names). Face someone and press E to talk; pick what to say with the buttons or keys 1 to 3. They also come up to you, or call you over from their seat.
- **P**: screenshot mode (interface hidden, preset views, Save picture). Esc leaves it.
- **Dollhouse**: drag to rotate, scroll to zoom, right-drag to pan. **Plan**: top-down plan with room names and sizes.
- **Start Tour**: 19 stops with room info; it ends on the dollhouse.

## Control panel (☰)
- **Scene**: interior style (Minimalist, Scandinavian, Warm Luxury, Japandi), time of day (Morning, Afternoon, Evening, Sunset, Night or the slider), automatic day cycle and its speed, weather (Clear, Cloudy, Rain), floors.
- **Walk**: walking speed, mouse sensitivity, head bob, on-screen controls.
- **Lift**: call the lift to any floor, live status, lift sounds.
- **Family**: show family members, let them come to talk to you, list of everyone with "Go to".
- **Rooms**: every room's lights per floor (Auto, On, Off), all off / all auto, open or close all doors. Each room also has a wall switch beside its door with brightness and colour.
- **Sound & view**: volume, mute, footsteps, interface size, reduced motion, screenshot mode.
Settings are remembered in this browser. Phones get lighter graphics automatically (`?full` or `?lite` in the address overrides it).

## Source of truth
All geometry is in `layout.js` (metres). It was extracted from the vector data of the final drawings (`KUKADE WD SET.pdf`, 15 sheets), not traced by eye. `DRAWINGS_SPEC.md` lists the levels, rooms, door/window schedule, columns and facade notes that were read from the sheets.
- Front (main road) is the east face. The plot is a corner plot with a second road on the north.
- Levels: parking +0.45, plinth +0.75, floors at +4.05 / +7.35 / +10.65, terrace +13.95, headroom top +17.25.
- 1st, 2nd and 3rd floors are identical.

## Extra features
- **Tour** walks like a person from the lift lobby through each door, at walking pace, with the mini-map on.
- **Styles**: Modern Minimalist, Scandinavian, Warm Luxury, Japandi.
- **Camera button** (top bar): experimental path-traced Photo mode with a "Save 4K image" button. Lighting works, but some materials get the wrong colour or texture, and the 4K save has not been tested.

- **🎨 Design** (top bar): plan the interiors. Finishes (paint with shade codes, tiles, wood, stone, wallpaper at real size), furniture at real sizes with problem checks, a kitchen planner and bathroom fit-out, false ceilings, lights and fans with a light-level check and night preview, several looks to compare, a shopping list with your own prices, and a printable report (save as PDF). Saved in the browser, with export and import. **Family** (inside Design): sign in with Google to share a design with the family, vote for a look and comment; only family accounts listed in the Firebase rules can see it ([`docs/FAMILY_SHARING.md`](docs/FAMILY_SHARING.md)). How far the sizes can be trusted: [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md).

## Files
`layout.js` geometry · `house.js` architecture, collision, walk heights and door leaves · `furniture.js` interiors, themes and usable-piece hotspots · `mats.js` procedural textures · `app.js` lighting, views, walking, tour, weather, Photo and screenshot modes, UI.
Smart villa modules: `elevator.js` + `elevator-logic.js` (lift), `doors.js` (hinged doors), `lights.js` (room switches), `interiors.js` (TV, fridge, wardrobes, curtains, lamps, sit and lie), `family.js` (family members, conversations, walking up to you), `sfx.js` (synthesised sounds), `audio.js` (ambience), `nav-settings.js` (saved settings).

## Tests
`npm test` runs the unit tests. Browser checks run the real app in headless Chromium: `npm run test:e2e:phaseFGHI`, `test:e2e:phaseJKL`, `test:e2e:phaseD`, `test:e2e:phaseE`, `test:e2e:mobile` and the others in `package.json` (about 5 minutes to load each with software graphics). `node test/e2e/perf.mjs` reports draw calls and triangles. `npm run test:e2e:smooth` checks the graphics presets, the automatic quality and the day cycle. Results are in `TEST_REPORT.md`.

## Photoreal film pipeline (Blender / Cycles)
Shortcut: `python3 render_film.py --blender <path to Blender>` builds the project, renders horizontal and vertical frames and writes both MP4s into `renders/` (resumable; see its header for options).

The live scene is exported to a GLB and rendered in Blender as a 3-minute walkthrough (15 shots, 180 s, 30 fps, 5,400 frames).

```
npm install                                   # once: three, playwright (headless export) 
node pipeline/export-glb.mjs                  # -> export/kukade.glb (+ manifest, lamps and path JSON), ~4 min
blender -b -P blender/run_all.py              # import, materials, lighting, cameras, QC -> blender/kukade_residency.blend
blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot S02 --preset preview --still 1,200   # check stills
blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset final --gpu             # full 1080p (resumable)
python3 blender/assemble_video.py --preset final                       # -> renders/Kukade_Residency_1080p.mp4
```
Phone cut: render with `--preset final_vertical --vertical`, then `assemble_video.py --preset final_vertical`. 30 s status teaser: `assemble_video.py --preset final --teaser 30`.
Presets are in `blender/render_config.json` (preview 854x480, draft 1280x720, final 1920x1080/256 spp, final_fast 96 spp). `blender/06_qc.py` checks every camera for wall clipping, obstruction and fast pans. See `FINAL_REPORT.md` for timings and what is still to be rendered.

`drawings/` (the architect's PDFs) is gitignored on purpose: it belongs to Ar. Tushar Bhambare & Associates and this repository is public.

## Graphics quality

Settings → Sound & view → Graphics: **Auto** (default), Smooth, Balanced or Sharp.

| Preset | Pixel density | Ambient occlusion | Glow (bloom) | Sun shadow map |
| --- | --- | --- | --- | --- |
| Sharp | up to 2× | on | on | 4096 |
| Balanced | up to 1.25× | off | on | 2048 |
| Smooth | 1× | off | off | 2048 |

Auto starts at Balanced on phones, tablets and laptops with built-in graphics (Intel UHD, Iris, AMD APUs), and at Sharp on other computers. If frames get slow (under about 40 per second) it first drops to 85% then 70% resolution, then to the next preset down, and climbs back when there is room, never above where it started. `?full` and `?lite` in the address still force Sharp and Balanced (`quality.js`).

