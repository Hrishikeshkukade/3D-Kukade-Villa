# Kukade Residency – interactive 3D walkthrough

## Run on localhost
```
cd kukade
python3 -m http.server 8737
```
Open http://localhost:8737 (needs internet once for three.js from the jsDelivr CDN).

## Controls
- **Walk**: click the scene to look with the mouse; W A S D or the arrow keys to move; Shift to walk faster; Esc to free the mouse. On a phone, use the left stick to move and drag on the right side to look. You start on the main road and can walk through the gate and up the stairs to every floor and the terrace.
- **Dollhouse**: drag to rotate, scroll to zoom, right-drag to pan. The floor chips choose how many floors are shown; tick "Show selected floor only" to see one floor on its own.
- **Plan**: top-down view with room names and sizes, for each floor.
- **Start Tour**: 19 stops with room info and pause, previous, next and exit buttons. It ends on the dollhouse.
- **Style**: Modern Minimalist / Scandinavian / Warm Luxury (only the interiors change).
- **Time of day**: 6:00–22:00, with Morning / Afternoon / Sunset / Night buttons. Interior lights come on in the evening.

## Source of truth
All geometry is in `layout.js` (metres). It was extracted from the vector data of the final drawings (`KUKADE WD SET.pdf`, 15 sheets), not traced by eye. `DRAWINGS_SPEC.md` lists the levels, rooms, door/window schedule, columns and facade notes that were read from the sheets.
- Front (main road) is the east face. The plot is a corner plot with a second road on the north.
- Levels: parking +0.45, plinth +0.75, floors at +4.05 / +7.35 / +10.65, terrace +13.95, headroom top +17.25.
- 1st, 2nd and 3rd floors are identical.

## Extra features
- **Tour** walks like a person from the lift lobby through each door, at walking pace, with the mini-map on.
- **Styles**: Modern Minimalist, Scandinavian, Warm Luxury, Japandi.
- **Camera button** (top bar): experimental path-traced Photo mode with a "Save 4K image" button. Lighting works, but some materials get the wrong colour or texture, and the 4K save has not been tested.

## Files
`layout.js` geometry · `house.js` architecture, collision and walk heights · `furniture.js` interiors and themes · `mats.js` procedural textures · `app.js` lighting, views, walking, tour, Photo mode and UI.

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
