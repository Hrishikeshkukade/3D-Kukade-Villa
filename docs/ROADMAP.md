# Kukade Residency: smart villa development roadmap

Status: approved 2026-12-10. All phases A to N done (and the phone version); F to N were done in one pass on 2026-12-11 at your request (see TEST_REPORT.md).

## 1. What the project is today (inspection)

- A web page, no build step. `index.html` loads `app.js`. Three.js r160 comes from the jsDelivr CDN.
- Every dimension comes from `layout.js`, which follows the architect's working drawings. `house.js` builds the walls, doors, windows, slabs and stairs from it. `furniture.js` furnishes the three identical flats in four interior styles. About 40 small optional modules add details (gate, lamps, trees, lift car, call buttons…).
- Five levels: Stilt (ground, +0.75), 1st (+4.05), 2nd (+7.35), 3rd (+10.65), Terrace (+13.95).
- Existing features: Walk / Dollhouse / Plan views, guided tour, time-of-day slider with 4 presets, 4 interior styles, minimap, photo mode, synthesised outdoor ambience. 60 automated tests pass.
- Walking: WASD + mouse, collision boxes for walls, a height function for floors and stairs.

### Problems found

| # | Problem | Cause |
|---|---|---|
| 1 | Wall in front of the stair entrance beside the lift, on every floor (your screenshots 179–181). It also stands right in front of each flat's main door. | Each stair step is modelled as a solid block from the floor up to the step. Stacked floor on floor, the top step became a 3.3 m wall, and the flight above sits in the head space of the flight below. |
| 2 | Lift void on the terrace (screenshot 182). | The terrace has the shaft walls but no door, frame or car. |
| 3 | No wall on the left of the lift on the terrace (screenshot 182). | The stair well beside the lift is open to a 3 m drop. |
| 4 | The lift does not work. | It is four static cars (one parked at each floor) with painted, closed doors. The tour fakes it with a fade. |
| 5 | Doors are fixed half-open, lights are automatic only, no interactions, no characters. | Not built yet. |
| 6 | 150 mm gaps in the lift shaft at each slab level. | Shaft walls stop at the ceiling. |

## 2. Phases

Each phase: implement → run the real app in a browser → test the actual feature → check console errors and regressions → fix → update `TEST_REPORT.md` → commit → report to you with manual checks → **stop until you approve.** One pull request per phase unless you say otherwise.

| Phase | Objective | Depends on |
|---|---|---|
| **A. Inspection and roadmap** | This document. | – |
| **B. Stairs and terrace fixes** | Rebuild the stair as real flights (treads with a stepped underside, 150 mm landings) so the walls disappear, the way down opens and headroom is ≥ 2.9 m. Proper round handrails on both sides of each flight. Close the 150 mm shaft slits. Terrace: lift door frame and doors, and a wall on the left of the lift. Before/after screenshots. | A |
| **C. Navigation and collision** | Walk Stilt → 1st → 2nd → 3rd → Terrace by stairs and back down, tested by an automated walker. Main entrance route from the road checked. Mouse sensitivity, walking speed, smooth start/stop, no falling, no walking through walls, camera reset. Current floor display. | B |
| **D. Elevator** | One real cabin serving 5 stops (G, 1, 2, 3, T). State machine IDLE → DOORS_OPENING → DOORS_OPEN (WAITING if someone is in the door) → DOORS_CLOSING → MOVING → ARRIVED, plus ERROR with safe recovery. Sliding landing and car doors, call buttons, buttons inside the car, floor indicator, destination display, arrival light and chime. Doors block you while closed or moving. Press E to use. | C |
| **E. Family characters** | 1st floor: Mom and Dad (you are the camera; your own character appears there only when you are not in first person). 2nd: Uncle, Aunty, Brother, Sister. 3rd: Uncle, Aunty, Little Sister. Rigged, animated, distinct, properly licensed models; roles only, no invented names. Role panel and prompt on approach. | C |
| **F. Doors** | Main door, bedroom and bathroom doors open and close on their hinges with E, with handles and collision. | C |
| **G. Lighting** | Room-wise switches on walls ("Press E to control lights"), on/off, brightness, colour, with a small number of real lights for an Intel UHD laptop. | C |
| **H. Day / night** | Morning, Afternoon, Evening, Sunset, Night, plus an optional automatic cycle; sun, sky, exposure, window glow. Builds on the existing slider. | G |
| **I. Room interactions** | Reusable interaction system: TV on/off, sofa, bed, wardrobe, fridge, cabinets, curtains, bedside lamps; furniture inspection card (name, material, size, description). | F, G |
| **J. Character life and audio** | Conversations that fit each role (for example Mom offers tea), family members who come up and talk to you on their own, idle / walk / sit / gesture / look-at, walking only on safe paths. Footsteps, doors, switches, birds, wind, with mute and volume. | E, I |
| **K. Weather, reflections, screenshots** | Clear / Cloudy / Rainy with rain particles, mirrors and lift interior reflections, screenshot mode (hide UI, angles, save). | H |
| **L. Interface** | Smart villa control panel (environment, navigation, elevator, family, rooms), settings (speed, sensitivity, UI size, sound, reduced motion), kept small on screen. | D–K |
| **M. Testing and optimisation** | Full test pass on every feature, memory and performance checks, fixes. | all |
| **N. Documentation** | FINAL_REPORT.md, run instructions, feature list. | all |

## 3. Notes and limits

- Testing here uses a headless browser with software graphics, so it checks behaviour and pictures, not the frame rate on your laptop. I will tell you what to check by hand.
- Realistic rigged people (Phase E) need licensed model files. I will propose specific free-licence sources before adding any.
- The architect's drawings stay out of the repository.

## 4. Interior design tool (started 2026-12-12)

The family plans the interiors on this site instead of hiring an interior designer, so every size says where it comes from ([`MEASUREMENTS.md`](MEASUREMENTS.md)).

| Step | What | Status |
|---|---|---|
| 1. Accurate rooms | Walls checked against the architect's plans, flagged rooms, site measurements | Done (design mode 1) |
| 2. Finishes | Paints with codes, tiles, wood, stone, wallpaper on every floor, wall and ceiling | Done (design mode 1) |
| 3. Furniture | Catalogue at real sizes, snap to walls, door and walkway warnings | Done (design mode 2) |
| 4. Kitchen and bathrooms | Modular kitchen and bathroom fittings by rule | Done (design mode 2) |
| 5. Ceilings and lighting | Beams from the structural drawing, false ceilings, lights with lux check, day/night preview | Done (design mode 2) |
| 6. Save and compare looks | Several looks side by side, family voting (Firebase) | Done (looks: design mode 2; sharing and voting: design mode 3) |
| 7. Shopping list and budget | Quantities with wastage, prices | Done (design mode 2) |
| 8. Share | PDF per room, family link | Done (PDF: design mode 2; family link: design mode 3, see docs/FAMILY_SHARING.md) |
