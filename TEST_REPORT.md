# Test report: smart villa development

One section per phase. Every result below was produced by running the real app (`index.html`) in headless Chromium (software WebGL) or by the node test suite, on the date shown. The roadmap is in [`docs/ROADMAP.md`](docs/ROADMAP.md).

How to run the checks:

```bash
npm install
npm test                                                     # unit tests (node)
CHROME_PATH=/path/to/chrome npm run test:e2e:phaseB          # Phase B browser check (~5 min, software rendering)
```

`CHROME_PATH` is optional when Playwright's own browser is installed.

---

## Phase B: stairs and terrace fixes (2026-12-10)

### Implemented

| Item | What changed |
|---|---|
| Wall beside the lift on every floor | Removed. Cause: each stair tread was a solid block from the floor up to the tread, so the top tread was a 3.3 m wall in the lobby (beside the lift, in front of the flat's main door) and each flight filled the head space of the flight below. Treads are now 0.30 m deep blocks with a stepped underside (0.32 m), landings are 150 mm slabs. Same 21 risers × 157 mm, 300 mm treads, same plan. |
| Way down | Open on every floor: from the lobby you now see and walk down the flight to the floor below, with the flight above overhead. |
| Handrails | The 2 m tall steel strips are replaced with round 42 mm steel handrails, 900 mm above the nosings, on both sides of every flight, on wall brackets. |
| Lift shaft | Shaft walls (and the wall over the lift door) now run up to the next floor, closing the 150 mm slit at every slab level. |
| Terrace lift | The void is now a lift landing like the other floors: frame, lintel, closed steel doors, call button and a "T" indicator. A parked car stands behind it. (The lift does not run yet: that is Phase D. All five landings get working doors then.) |
| Terrace wall | New wall on the left of the lift (as seen from the terrace lobby), on a 150 mm edge beam, closing the stair well that was open to a 3 m drop. Position in `layout.js` → `TERRACE.wellWall`. |
| Walking bug (found while testing) | Walking up stopped on the last step of every flight, and walking down could stop between flight 1 and its landing: a rounding gap in the stair height lookup returned "no floor". Fixed in `house.js` (`tread()` and the arrival check). |

### Files changed

`house.js` (stairs, handrails, shaft walls, terrace lift and wall, stair height lookup), `layout.js` (`TERRACE.wellWall`), `lift-car.js`, `buttons.js`, `indicator.js` (terrace landing added), tests: `test/stair-walk.spec.mjs` (new), `test/helpers/house-stub.mjs` (new), `test/slab.spec.mjs`, `test/buttons.spec.mjs`, `test/indicator.spec.mjs` (terrace landing), `test/e2e/harness.mjs` + `test/e2e/phaseB.mjs` (new browser checks), `package.json` (script), `docs/ROADMAP.md`.

### Results

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 56 / 56 pass (48 before + 8 new stair-walk tests: up and down every floor at four step sizes) |
| Headroom over the stairs, measured in the app by casting rays up from 80 points (every tread and landing, Stilt to 3rd floor) | Minimum 2.98 m. Nothing under 2.1 m. Before the fix the head space was blocked (the walls). |
| Walk up with the app's own collision and floor functions: Stilt → 1 → 2 → 3 → Terrace | Pass (each trip ends exactly on the next floor level) |
| Walk down: Terrace → 3 → 2 → 1 → Stilt | Pass |
| Terrace: new wall stops a walker; closed lift door stops a walker; lobby is free | Pass |
| Browser console | One message: `Failed to load resource: net::ERR_FAILED`. This is the Google Fonts request, which the test blocks on purpose (no internet in the test browser). It is not an app error and appears before the change too. |
| Screenshots | `docs/screenshots/phaseB/before/` and `docs/screenshots/phaseB/after/` (same camera positions). |

Before / after pairs: `b1_flat1_main_door` (looking out of the 1st-floor flat's main door: wall → stair), `b2_lobby1_stairs`, `b3_lobby3_lift`, `b4_terrace_lift` (void → lift door), `b5_terrace_left` (open drop → wall), `b6_stilt_walkway`. After only: `b7_lobby2_way_down`, `b8_on_stair_landing`.

### Not tested here / remaining

- Frame rate on your laptop (the test browser uses software graphics).
- The main entrance route from the road and smooth movement are Phase C.
- The lift itself (moving car, opening doors) is Phase D. Until then the lift doors are closed on every floor.
- The guided tour was not re-run in this phase; its route does not use the stairs.
