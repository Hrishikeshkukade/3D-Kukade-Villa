# Kukade Residency: final report

Photorealistic pass on the Three.js scene, a corrected GLB export, and a Blender (Cycles) pipeline for a 3-minute walkthrough.
Everything below was run and checked in the cloud container unless it says "not tested".

## 0. Smart villa development (from 2026-12-10)

Work followed [`docs/ROADMAP.md`](docs/ROADMAP.md), one phase at a time up to E; F to N were done in one pass at your request. Each phase's tests and results are in [`TEST_REPORT.md`](TEST_REPORT.md).

| Phase | Status |
|---|---|
| A. Inspection and roadmap | Done |
| B. Stairs and terrace fixes | Done and tested: stair walls removed, way down open on every floor, handrails, terrace lift landing and wall. Follow-up: entrance walkway walkable in and out, version line on the welcome card. |
| C. Walking and navigation | Done and tested: walking settings (speed, mouse sensitivity, head bob), where-am-I label, sliding round corners, lobby door fix, never frozen inside furniture |
| D. Working lift | Done and tested: one car for all 5 stops, sliding doors, call and car buttons (E or tap), floor displays, ride with the car, doorway safety, sounds with an on/off switch |
| Phone version (before E) | Done and tested: fits phones upright and sideways, settings open/close, on-screen walking controls, tap to use the lift, lighter graphics on phones |
| E. Family members | Done and tested: 9 role-based family members built in code, your own character outside first person, talk prompt and panel |
| F. Doors | Done and tested: 39 hinged doors open and close with E, block you when shut, never shut on you |
| G. Room lights | Done and tested: a switch beside every room's door; Auto / On / Off, brightness, colour |
| H. Day / night | Done and tested: Evening added, automatic day cycle with three speeds |
| I. Room interactions | Done and tested: TV, fridge, wardrobes, curtains, bedside lamps, sit and lie down, a card for every piece |
| J. Family life and sound | Done and tested: conversations with choices, family members come up to you (or call you over), footsteps, volume and mute |
| K. Weather, mirror, screenshots | Done and tested: clear / cloudy / rain, real lift mirror, screenshot mode with preset views and Save picture |
| L. Control panel | Done and tested: six tabs (Scene, Walk, Lift, Family, Rooms, Sound & view), interface size, reduced motion |
| M. Testing and optimisation | Done: every phase's browser check re-run, draw calls and memory measured (see TEST_REPORT.md) |
| N. Documentation | Done: README controls and panel, this table, TEST_REPORT.md |

## 1. What is done (photoreal and Blender pass, 2026-12-09)

| Area | Result |
|---|---|
| Baseline | `PROJECT_ANALYSIS.md` lists the problems found, with 10 "before" screenshots in `docs/screenshots/before/`. The 47 original tests were restored and still pass (48 now). |
| Textures | New `uv.js` gives boxes world-metre UVs, so stucco, tiles and wood no longer stretch. Facade paints use a stucco texture. |
| Vegetation | New `foliage.js` / `realism.js`: procedural trees (trunk, branches, alpha-cut leaf cards, species and seed) and leaf-carded shrubs. Three trees that stood on roads were removed and the median tree was moved because it hid the front facade. |
| Lighting | Sun arc rewritten (`daylight.js`): rises in the east (road side), due south at 12:30 with a 62 degree peak, sets in the west. The old arc kept the sun in the west all day, so the front was always in shade. Environment lighting is now a PMREM of the sky, AgX tone mapping, haze that follows the horizon. A test covers the new arc. |
| Materials | Glass retuned (clearcoat, IOR 1.52), ACP is physical, material names kept for export. |
| Bug found in Blender | The north grey panel rendered black in Cycles. Cause: two coplanar faces (panel and wall) shadowed each other. The panel now sits 12 mm proud (`house.js`), which also removes z-fighting in the browser. |
| GLB export | `node pipeline/export-glb.mjs` writes `export/kukade.glb` (661 meshes, 142 materials, 393,760 triangles, 33 MB), a manifest, `kukade.lamps.json` (170 lamps) and `kukade.paths.json`. Albedo canvases are re-encoded to sRGB. |
| Blender | `blender/01..06` plus `run_all.py` (tested end to end): import, Cycles materials (thin glass, noise variation, leaf translucency, terracotta boost), Nishita sky, haze, 170 lamp lights, 15 animated cameras, QC, resumable renderer, ffmpeg assembler. |
| Camera plan | 15 shots, 180 s, 5,400 frames at 30 fps with 0.5 s dissolves. `06_qc.py` checks wall clearance, obstruction and pan speed. Result: all 15 shots pass (minimum 0.30 m through door openings, fastest pan 36.6 deg/s in S11 at a doorway turn, everything else under 16 deg/s). |
| Check stills | One Cycles frame of every shot was rendered and reviewed (`docs/screenshots/after/`). |

Shots: aerial, front crane reveal, road approach, corner orbit, facade glide, jali close-up, north elevation, stilt and ramp, three interior routes (living and dining, kitchen, bedroom corridor), rear elevation, terrace, golden hour, blue-hour hero.

## 2. What is NOT done: the full-quality 3-minute film

I did not render the final film here. The cloud container has 4 CPU cores and no GPU.

Measured: about 28 to 36 s per frame at 854x480, 24 samples (preview preset).
A 1080p, 256-sample frame is roughly 50 times more work, so about 25 minutes per frame on this container. 5,610 frames would take months. That is why it has to run on your computer.

Estimates for your machine (not measured, they depend heavily on the GPU):

| Preset | Per frame (GPU, estimate) | Whole film (5,610 frames) |
|---|---|---|
| `final_fast` 1080p, 96 spp | 3 to 8 s | 5 to 12 hours |
| `final` 1080p, 256 spp | 8 to 20 s | 12 to 30 hours |

Rendering is resumable (finished frames are skipped) and can be split across machines with `--part 0/2`.

Commands (Blender 4.2+ or 5.x, ffmpeg installed):

```
npm install
node pipeline/export-glb.mjs
blender -b -P blender/run_all.py
blender -b blender/kukade_residency.blend -P blender/05_render.py -- --shot all --preset final_fast --gpu
python3 blender/assemble_video.py --preset final_fast
```

Use `--preset final` for maximum quality once you are happy with `final_fast`. Vertical 1080x1920 for stories: add `--preset final_vertical --vertical` to the render and `--preset final_vertical` to the assembler. A 30 s WhatsApp status cut: `assemble_video.py --teaser 30`. Output is H.264 High, yuv420p, which phones and WhatsApp/Instagram accept.

The video has no soundtrack. `--audio music.mp3` adds one (use music you have the rights to).

## 3. Preview video

A coarse preview of all 15 shots (every 120th frame, 854x480, 24 spp) was rendered here to prove the render-to-MP4 chain. ffprobe on the result: H.264, yuv420p, 854x480, 30 fps, with titles and cross-dissolves.
Because only every 120th frame exists, each shot is rounded up to a multiple of 4 s, so this sampled file runs 193 s. It is a slideshow-like check, not the film. The real timeline (`python3 blender/shots.py`) is exactly 5,400 frames = 180.0 s at 30 fps, and `assemble_video.py` prints its expected duration before encoding, so check that number on your machine.

## 4. Known limits

Smart villa (F to N):
- Family members are stylised figures built in code, not photo-real people.
- Family members only walk up to you along a straight, clear line; if furniture is in the way they stay put (they do not path-find around rooms).
- Rain is hidden while you are indoors, so you do not see it through the windows.
- Closing curtains stretches the existing folds across the window, so up close they look wider than real pleats.
- Frame rates were not measured on your laptop or phone: the cloud browser uses software graphics. Draw calls and memory were measured instead.

- Trees still have some dark patches in the Three.js view and the Cycles leaf look is closer to a good game tree than to a photograph.
- The jali is a terracotta brick pattern boosted in saturation to match the architect's visualisation; colour is by eye, not measured.
- S11 has a fast turn (36 deg/s) at a doorway. Slow it by lengthening the shot if it feels abrupt.
- Interior furniture is the procedural set from the app, not scanned models.
- The GPU render times above are estimates.
- The Blender MCP connection on your own computer was not reachable from this cloud session. The scripts run from the command line or from Blender's Scripting tab, so MCP is not required.
- `export/*.glb` and `blender/kukade_residency.blend` are not committed (large and regenerable).

## 5. Repository notes

- **Privacy:** `drawings/` is the architect's property and the README there says the repo must stay private. The GitHub repo is currently public, so `drawings/` is gitignored and is not part of this PR. Please make the repo private, or confirm with the architect, before sharing the drawings through it.
- Original sources were kept; changes are in separate commits.
- No secrets are used; no `.env` is needed.
