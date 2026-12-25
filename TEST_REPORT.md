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

---

## Phase B follow-up: your report after the merge (2026-12-10)

You reported two things on the live site: the wall beside the lift still showed on the 1st floor (you could walk through it), and you could not walk into the ground-floor entrance walkway or back out of it.

### 1. Entrance walkway: fixed

Cause: an old rule in `app.js` (`underStiltSlab`, in the code since the first commit) refused any floor lower than +0.40 m anywhere under the first-floor slab. The slab covers the walkway, so its three lower steps (0.00, 0.15, 0.30 m) were forbidden: you could not step onto the walkway from the road, and walking out from the lobby stopped at the middle step. The rule is removed. The slab is 3.90 m up and already has its own collider, so nothing can pass through it.

### 2. Wall beside the lift: not in the current code; your browser most likely showed the old files

I walked to the exact spot in your screenshot (1st floor, beside the flat's main door, facing the stairs) with real key presses, on every floor, and took the picture from the walker's own eye: the stairs are open, there is no wall (`docs/screenshots/phaseB-fix/*_main_door_view_*.jpg`). Your screenshot shows the old stone block, and walking through it matches the old code too (that block never had a collider). GitHub Pages lets browsers keep files for up to 10 minutes, and your screenshot was taken about 4 minutes after the merge, so the browser very likely still used the old `house.js`.

To make this easy to check from now on, the welcome card shows a version line. This version reads **"Version 2026-12-10 · stairs and entrance fix"**. If you see no version line, or an older one, press **Ctrl + Shift + R** (or Ctrl + F5) to reload without the cache.

### Files changed

`app.js` (walkway rule removed, version line, test hooks `keys` and `roomAt`), `index.html` (version line), `test/e2e/walk-route.mjs` (new), `test/stair-walk.spec.mjs` (walkway route), `package.json` (`test:e2e:walk`).

### How it was tested

`test/e2e/walk-route.mjs` opens the real app in headless Chromium and walks with real key presses (W and Shift held down, sent as keyboard events), through the app's own walking code (collision, floor heights, smoothing). Only the facing direction is set directly, as the mouse would. Route, in one go:

road → north road → entrance walkway → lobby door → ground lobby → stairs up to the 1st, 2nd, 3rd floor and terrace (on each floor: to the main door spot, screenshots, to the lobby) → stairs down to the ground → lobby → walkway → road → start point.

### Results (final run, `npm run test:e2e:walk`)

| Check | Result |
|---|---|
| Road → walkway → ground lobby (in) | Pass. Before the fix the walker stopped at the first walkway step. |
| Ground lobby → walkway → road (out) | Pass. Before the fix it stopped at the middle step. |
| Stairs up Stilt → 1 → 2 → 3 → Terrace with real key presses | Pass, each arrival exactly on the floor level (0.75, 4.05, 7.35, 10.65, 13.95) |
| Stairs down Terrace → 3 → 2 → 1 → Stilt with real key presses | Pass |
| View from beside the main door, every floor (your screenshot's spot) | Open stair up and down, no wall: `06`, `10`, `14` (`_main_door_view_to_stairs`) and `07`, `11`, `15` (`_view_down`) |
| Terrace | Lift door and the new wall: `18`, `19` |
| Version line on the welcome card | "Version 2026-12-10 · stairs and entrance fix" |
| Unit tests | 57 / 57 pass (new: entrance walkway route in and out) |
| Browser console | Only the blocked Google Fonts request (the test browser has no internet); no app errors |

Full step log: `docs/screenshots/phaseB-fix/walk-log.txt`. Screenshots are taken from the walker's own eye at 960 × 540.

Note: the new node test for the walkway checks floor heights only. The bug was in the browser-side walking rule, which only the browser walk test (above) exercises.

---

## Phase C: walking and navigation (2026-12-10)

### Implemented

| Item | What changed |
|---|---|
| Walking settings | New "Walking settings" section in the panel (closed by default): walking speed 0.5×–2×, mouse sensitivity 0.25×–3×, head bob on/off. Remembered in the browser between visits (`nav-settings.js`, localStorage). Shift still hurries. |
| Where am I | A label under the minimap always shows the floor and room ("1st floor · Kitchen", "1st floor · Staircase", "Terrace"). |
| Lobby door on the parking side | Walking into the ground lobby through the right half of the door stopped you: the floor lookup put you on the stair 3 m overhead. Now, on the ground floor, a tread you can step onto is the floor, a flight high enough overhead is walked under, and a flight too low to pass under blocks you (`house.js` `groundHeight`). |
| Sliding round corners | Walking at an angle into a wall corner or column used to stop you dead. You now slide round it. Walking straight into a flat wall still stops you (`app.js` `cornerSlide`). |
| Never frozen inside furniture | If you ended up overlapping furniture (after a floor jump or the tour), every move was refused. Now moves that take you out are allowed (`app.js` `overlap`). |
| Already in place, now tested | WASD / arrows, mouse look, smooth start and stop, floor detection on stairs and floors, camera reset (⟲ button), stairs on every floor (Phase B). |
| Not added | Jumping: there is nothing in the villa that needs it, and it would let you hop railings. Third-person view: planned for the characters phase (your own character on the 1st floor when you are not the camera). |

### Files changed

`app.js` (settings, label, corner sliding, overlap escape, version line, test hooks), `house.js` (ground-floor floor lookup in the stair core, "Staircase" and "Lift" room names), `nav-settings.js` (new), `index.html`, `style.css`, tests: `test/nav-settings.spec.mjs` (new), `test/stair-walk.spec.mjs` (lobby door lanes), `test/e2e/phaseC.mjs` (new), `test/e2e/walkway.mjs` (new), `package.json`.

### Results

`npm test`: 61 / 61 pass.

`npm run test:e2e:phaseC` (real app, W held with real key presses, the app's walk step at 60 fps): **PASS**

| Check | Result |
|---|---|
| Walls and edges, 13 places on every level: box window glass, wardrobe, master bedroom west wall, kitchen counter, front balcony glass railing (3 floors up), bedroom-2 balcony railing, closed lift door, lift shaft wall from the stairs, terrace west parapet, terrace bar railing (13.95 m drop), new terrace wall, walkway parking upstand, ground lobby shop wall | Every walk ends exactly against the surface (body radius 0.22 m), no walking through, no falling (floor height never dropped) |
| Starting inside furniture | Walks back out |
| Angled into the column beside the lobby door | Slides round it, through the doorway and down the walkway |
| Walking speed 0.5× / 1× / 2× | 1.37 m / 2.75 m / 5.50 m in 2 s |
| Setting remembered | Saved in the browser |
| Mouse sensitivity 1× / 2× | 100 px turns 13.8° / 27.5° |
| Where-am-I label | Correct on 1st, 2nd, 3rd floor, terrace, staircase, walkway |
| Camera reset | Back at the start point |
| Console | Only the blocked Google Fonts request (offline test browser) |

Screenshots: `docs/screenshots/phaseC/C1_settings_and_where_label.jpg`, `C2_after_camera_reset.jpg`.
| Entrance walkway (`npm run test:e2e:walkway`): from the start point round to the walkway, up, through the door, in three lanes (near the shop wall, middle, near the parking), in and out, at 60 fps and at 20 fps (slow laptop) | **PASS**. Screenshots and step log in `docs/screenshots/walkway/`. |
| Full route regression (`npm run test:e2e:walk`): road → walkway → lobby → stairs up to the terrace → down → walkway → road, real key presses | **PASS**. Screenshots and step log in `docs/screenshots/phaseC/walk-route/`. |

### Not tested here / remaining

- Frame rate and the feel of the mouse on your laptop (the test browser uses software graphics).
- Touch screens: the settings apply to touch look too, but no phone was tested.
- The lift still does not run (Phase D).

## Phase D: working lift (2026-12-11)

### Implemented

- One lift car that really travels the shaft between all five stops: Stilt (G), 1st, 2nd, 3rd and Terrace (T). 1.0 m/s with smooth start and stop.
- Sliding steel doors, centre-opening, on the car and on every landing. Only the landing where the car stands opens. Closed doors are solid (you cannot walk through or fall into the shaft).
- Call button beside the lift door on every floor: look at it and press **E** (or tap the prompt on a phone). It lights orange until the car arrives.
- Inside the car: button panel on the side wall (G 1 2 3 T, open, close; look at a button and press E), plus an on-screen panel with the same buttons and keys **G 1 2 3 T**, **O** open, **C** close.
- Floor display above every landing door and inside the car, with an up or down arrow while moving.
- You ride with the car: your feet stay on its floor the whole trip.
- Doors stay open while somebody stands in the doorway, and close by themselves 4 s after.
- Several calls are served in the direction of travel (rider going up to T, call from 2: it stops at 2 first).
- Sounds made in the browser (no audio files): button beep, door motor, travel hum, arrival chime. "Lift sounds" switch in Walking settings, remembered.
- Fault handling in the logic (door held too long, run timeout): the car levels at the nearest floor and opens so nobody is trapped.
- The guided tour puts the car at the floor it steps out on, doors open.
- Speed, door time, wait time and start floor are in `LIFT_CONFIG` (`elevator.js`).

### Files changed

`elevator.js` (new: car, doors, buttons, displays, colliders, floor under the walker), `elevator-logic.js` (new: state machine), `sfx.js` (new: sounds), `app.js` (lift in the frame loop, E / tap interaction, lift keys and panel, lift sounds setting, version line), `house.js` (the old static closed lift door removed; the frame stays), `extras.js` (the static car, buttons and indicator replaced by the working lift; those files are kept), `nav-settings.js` (lift sounds), `index.html`, `style.css`, tests: `test/elevator-logic.spec.mjs` (new, 13 tests), `test/nav-settings.spec.mjs`, `test/e2e/phaseD.mjs` (new), `package.json`.

### Results

`npm test`: 74 / 74 pass.

`npm run test:e2e:phaseD` (real app; real key presses E, W, 3, G, T; real mouse clicks on the on-screen panel; the app's own walk and lift steps at 60 fps): **PASS, 31 / 31**

| Check | Result |
|---|---|
| Start | Car at G, doors closed |
| Lift door on every floor where the car is not | Stops the walker at the door face (G, 1, 2, 3 checked against the door, T too); the empty shaft is not a floor |
| Looking at the call button | Prompt "E · Call the lift" |
| E at G (car already there) | Doors open in 1.5 s |
| Walk in, press 3 | Doors close, car rides up, display counts 1, 2, 3, arrives in 15.7 s, doors open |
| While moving | Doors fully shut the whole time; walker's feet 0.0 mm off the car floor |
| Walk out at 3 | Standing in the 3rd floor lobby, label "3rd floor · Lift & Stair Lobby"; doors close by themselves |
| Terrace: E on the call button | Car comes up from 3 and opens (7.1 s) |
| Press G at the terrace | Rides down, display 3, 2, 1, G; walk out at the Stilt lobby |
| Standing in the doorway 12 s | Doors stay open; step away and they close in 3.1 s |
| E while not looking at a button | Nothing happens |
| Rider presses T, call from 2 | Stops at 2, then T |
| Click "1" on the on-screen panel, then "close doors" | Goes to 1; doors start closing |
| Lift sounds switch | Off and remembered |
| Tour jump to floor 3 | Car waits there, doors open |
| Console | Only the blocked Google Fonts request (offline test browser) |

Regression: `npm run test:e2e:phaseB` **PASS**, `npm run test:e2e:phaseC` **PASS** (including the closed lift door wall check), `npm run test:e2e:walkway` **PASS**.

Screenshots: `docs/screenshots/phaseD/` (closed doors with display, call button prompt, doors open at G, inside the car with its button panel, arrived at 3, terrace doors open, 1st floor lobby after the ride) and the step log `phaseD-log.txt`.

### Not tested here / remaining

- Sound: the test browser has no speakers, so the chime and hum were not heard; only the on/off setting was tested.
- Frame rate on your laptop and phones (the test browser uses software graphics).
- The family characters do not use the lift yet (Phase E / J).

### Phase D follow-up: pressing E at the lift (2026-12-11)

Reported: "I am pressing E in front of lift but nothing is happening".

Found:
- E only worked when the exact centre of the screen was on the 4 cm call button. Standing in front of the door and pressing E did nothing.
- After clicking a Walking settings slider or checkbox, the keyboard focus stayed on it and E was ignored.
- The site also went live only 4 minutes before the report, so the browser may still have had the old files.

Fixed:
- Standing in the lobby in front of the lift door (up to about 1.3 m away, including just off the top stair) and roughly facing it is enough. The "E · Call the lift" prompt shows, and E calls the lift to your floor.
- Aiming at the button still works too.
- A focused setting no longer blocks E.
- The hint bar mentions E.

`npm run test:e2e:liftcall` (real app, real E key presses): **PASS, 34 / 34**.
- 6 spots on each of the 5 floors are checked: straight in front looking level, looking at the floor, looking up at the display, left at an angle, right at an angle, and just off the top stair turned to the lift. All 30 show the prompt and call the lift.
- Facing away from the door, or far away in the flat, does nothing.
- E still works after clicking a Walking setting.
- The console shows no app errors.

Screenshot and log are in `docs/screenshots/phaseD-fix/`.
Regression: `npm run test:e2e:phaseD` rerun on this fix: **PASS, 31 / 31**.

## Phone version (2026-12-11, asked for before Phase E)

Asked for:
- Make the site work on a phone, so the lift can be tested while travelling.
- Add an open / close button for the settings panel (floors, walking settings), so it doesn't get in the way while walking.
- Add walking controls.

### Found (emulated phone, 390 × 844 upright and 844 × 390 sideways, touch screen)

- Sideways, the phone got the laptop layout. The settings panel covered the left half of the screen and the joystick, and there was no button to close it.
- The only walking control was the joystick. There were no on-screen buttons to turn, look up or down, or run.
- Phones got the laptop's full graphics: ambient occlusion pass, 4096 shadow map, up to 2× pixel density. That's heavy enough to stall or crash a phone browser.
- A cancelled touch (a call or notification arriving) could leave the joystick stuck "walking".

### Changed

- **Settings panel:** a ☰ button in the top bar opens and closes it on every screen. The panel itself has a ✕ close button. On phones it starts closed. It scrolls inside the screen instead of running off it.
- **Walking controls** (touch screens; can be switched on for any screen in Walking settings):
  - The move stick, plus hold ◀ ▶ to turn and hold ▲ ▼ to look up and down.
  - **Run** switches between walking and running.
  - Dragging on the screen still looks around too.
- **Lift on a phone:** standing in front of the door shows a "Tap · Call the lift" button. Inside, the lift buttons sit above the walking controls when the phone is upright, and in one row across the top when it is sideways.
- **Sideways layout:** compact top bar, smaller map, hint bar hidden, and the settings panel fits the screen height.
- **Lighter graphics on phones:** no ambient occlusion, a 2048 shadow map, and at most 1.5× pixel density. Add `?full` to the address to force full quality, or `?lite` to try the lighter version on a laptop.
- A cancelled touch now stops the walker.

### Results

`npm run test:e2e:mobile` (emulated phone, real taps and real touch events; the app's walk and lift steps at 60 fps): **PASS, 29 / 29 upright and 29 / 29 sideways**.

| Check | Upright | Sideways |
|---|---|---|
| Lighter graphics switched on | OK | OK |
| Welcome card fits | OK | OK |
| Settings start closed; top bar, stick, turn buttons, map, where label, ☰ all on screen and not overlapping | OK | OK |
| ☰ opens settings (fully on screen), ✕ closes, ☰ again closes | OK | OK |
| Stick pushed up 2 s: walks forward; let go: stops | OK | OK |
| Run: about twice as far | OK | OK |
| Hold ◀, ▶, ▲, ▼: turns and looks, stops on lift-off | OK | OK |
| Drag on the screen turns the view | OK | OK |
| Lift: "Tap · Call the lift" on screen, tap calls the lift, it arrives and opens | OK | OK |
| Walk into the car with the stick; lift buttons on screen, clear of the controls | OK | OK |
| Tap 2: rides to the 2nd floor | OK | OK |
| Console | Only the blocked web font (offline test browser) | same |

Screenshots: `docs/screenshots/mobile/` (welcome, walking, settings open, lift prompt, inside the lift, arrived) for both orientations.

`npm test`: 74 / 74.

### Not tested here

A real phone. The emulated phone uses the same browser engine as Chrome on Android, but speed, the iPhone Safari address bar, and how the controls feel under a thumb need your check.

Regression on this change (laptop browser): `npm run test:e2e:phaseC` **PASS**, `npm run test:e2e:phaseD` **PASS, 31 / 31**.

## Phase E: family members (2026-12-11)

You chose people built in code. That means no model files, no licence questions, and they stay light for an Intel UHD laptop and phones.

### Implemented

- **Nine family members, by role only** (no names or personal details invented):
  - 1st floor: Mom (kitchen) and Dad (sitting on the sofa).
  - 2nd floor: Uncle (sofa), Aunty (kitchen), Brother and Sister (living room).
  - 3rd floor: Uncle (armchair), Aunty (kitchen) and Little Sister (living room).
- **Each one looks different:**
  - Height and build vary.
  - Clothes differ: Mom wears a saree, Dad a kurta, Uncle a shirt, Aunty a salwar kameez with dupatta, Brother a t-shirt and jeans, Sister a kurti and Little Sister a frock.
  - Hair differs: bun, braid, long hair, ponytail, short. Dad has greying temples and glasses, and the uncles have moustaches. Mom and the aunties wear a bindi and bangles.
- **Movement:** each person is built on a small bone hierarchy (hips, spine, chest, neck, head, shoulders, elbows, thighs, knees). Poses: idle (breathing, weight shift), sitting, walking (ready for Phase J), talking (hand gestures, mouth) and waving.
- **Eye contact:** they turn their head to look at you when you come near.
- **Your own character** (1st floor, living room) appears only when you are not the camera (Dollhouse or Plan view). In Walk view and the tour, you are the camera and it is hidden.
- **Talking:**
  - Walk up to someone and face them. "E · Talk to Mom" appears, or "Tap · Talk to Mom" on a phone.
  - Press E or tap it. They turn to you, standing people wave, and they talk.
  - A panel shows their role, floor and room, and one line that fits the role (Mom offers tea). Full conversations, and family members starting conversations themselves, are Phase J.
  - "Bye", or walking away, ends it.
- **You cannot walk through standing people.** Sitting people are inside the sofa or armchair, which already blocks you.
- **Performance:** in Walk view only your floor's family is drawn. They use a soft contact shadow, because the sun shadows are drawn once and do not follow moving people.
- **Settings:** a "Show family members" switch in Walking settings, remembered. Placement, lines and looks are in `MEMBERS` / `LOOKS` / `FAMILY_CONFIG` in `family.js`.

### Files changed

- `family.js` (new).
- `app.js`: adds the family to the floors, the talk prompt and panel, the frame update and the setting.
- `nav-settings.js`, `index.html`, `style.css`.
- Tests: `test/e2e/phaseE.mjs` (new), `test/nav-settings.spec.mjs`, and `package.json`.

### Results

`npm run test:e2e:phaseE` ran in the real app with real E key presses: **PASS, 31 / 31**.

| Check | Result |
|---|---|
| 9 members, right floors | 1st: Dad, Mom · 2nd: Aunty, Brother, Sister, Uncle · 3rd: Aunty, Little Sister, Uncle |
| Standing people on clear floor | All 6, no furniture or wall inside them |
| Walking on each floor shows only that floor's family, never your own character | OK on 1st, 2nd, 3rd |
| In front of Mom | Prompt "E · Talk to Mom". E opens the panel with "Mom · 1st floor · Kitchen: You are back! Sit, sit. Shall I make you a cup of tea?". She turns to you |
| Walk away | Conversation ends |
| Talk to each of the other 8 | Panel with their role and line |
| Walk straight at Mom | Stopped before reaching her |
| Dollhouse view | Your character shown on the 1st floor. Back in Walk view it is hidden |
| Show family members off | Nobody shown, no collision |
| Console | Only the blocked web font |

Regression with the family added: `npm run test:e2e:phaseD` **PASS, 31 / 31**, and `npm run test:e2e:mobile` (upright) **PASS, 29 / 29**. `npm test`: 74 / 74.

Screenshots of every family member, talking to Mom, and the Dollhouse with your character are in `docs/screenshots/phaseE/`.

### Not tested here / remaining

- How they look on your screen. They are stylised figures, not photo-real people.
- Real conversations with choices, family members coming up to talk on their own, and walking around the flat are Phase J.

## Phases F to N: the smart villa in one pass (2026-12-11)

You asked for all remaining phases in one go, tested as I went, in one pull request. Each feature below was checked in the real app with real key presses and clicks.

### F. Doors

- 39 hinged doors across the building: the main doors, 10 bedroom doors, 21 bathroom doors and 5 double doors. They start open, as drawn.
- Face a door and press E (or tap): "E · Close the bedroom door". It swings shut in 0.7 s with a latch click and thud, and blocks you. E opens it again and you can walk through.
- A door will not shut on you while you stand in the doorway ("Step out of the doorway first").

### G. Room lights

- A switch beside every room's door (36 switches, 12 rooms per flat). Face it and press E: a small panel for that room with Auto (on after dusk, as before) / On / Off, brightness (20 to 150 %) and colour (warm, neutral, cool). The switch rocker glows when the room is lit.
- The scene still uses 8 real lights (kept light for an Intel UHD laptop); the switches decide which lamps may use them, how bright and what colour.

### H. Day and night

- Time buttons: Morning, Afternoon, **Evening** (new), Sunset, Night, plus the slider.
- **Automatic day cycle** (Scene tab): the clock runs from 6:00 to 22:00 and starts again, at 1 hour = 2 min, 30 s or 8 s. Sun, sky, exposure, window glow and the Auto lamps follow it.

### I. Room interactions

In every flat (26 pieces per flat), face a piece and press E:
- **TV**: on and off, showing a drawn nature programme (no video files).
- **Fridge**: the door swings open and the inside lights up.
- **Wardrobes**: both doors open, clothes inside.
- **Curtains**: close and open across the window.
- **Bedside lamps**: on and off at the lamp itself, with a real light, even in daytime.
- **Sofa and armchair**: sit down; **bed**: lie down (you look at the ceiling) or sit on it. Any move key stands you up.
- **Card** for every listed piece: name, room, floor, size, material, description and its actions (for example "Lie down" and "Sit on the bed").

### J. Family life and sound

- **Conversations**: every family member has a greeting and three things you can say, each with an answer that fits the role (Mom: ginger tea, what is for dinner; Brother: a game; Little Sister: hide and seek). Click, tap or press 1 to 3.
- **They come to you**: when you are on their floor and stay a few seconds, a standing family member walks up to you (only on a straight path that is clear of furniture and walls), stops about 1.25 m away and starts talking, with a soft "hey" sound. Seated people (Dad, the uncles) call you over when you come near instead of getting up. After the chat, or if you walk away, they walk back to their place, and they wait over a minute before coming again. They never interrupt you in the lift, while sitting, or while a card or panel is open. There is a switch to turn this off (Family tab).
- **Sounds**: footsteps for you and for family members walking, door latch and thud, switch clicks, rain. Master **volume**, **mute** and a footsteps switch (Sound & view tab) also control the outdoor birds, wind and traffic.

### K. Weather, mirror, screenshots

- **Weather** (Scene tab): Clear, Cloudy (grey sky, soft sun, more haze), Rain (darker, falling rain around you outside, quieter rain sound indoors, where the rain itself is hidden).
- **Lift mirror**: the mirror in the lift car now shows a real reflection. To keep the laptop fast it is only drawn while you are inside the car.
- **Screenshot mode**: press P or "📷 Screenshot mode". The interface disappears; a small bar offers Front, Corner, Top, Living room, Terrace and My view, and **Save picture** downloads a PNG. Esc or ✕ leaves it.

### L. Control panel

The ☰ panel now has six tabs: **Scene** (style, time, day cycle, weather, floors), **Walk** (speed, sensitivity, head bob, on-screen controls), **Lift** (call to any floor, live status, sounds), **Family** (show, come to talk, everyone with a "Go to" button), **Rooms** (lights per room and floor, all off / all auto, open or close all doors), **Sound & view** (volume, mute, footsteps, interface size 85 to 130 %, reduced motion, screenshot mode). All settings are remembered.

### Files

- New: `doors.js`, `lights.js`, `interiors.js`, `test/e2e/phaseFGHI.mjs`, `test/e2e/phaseJKL.mjs`, `test/e2e/perf.mjs`.
- Changed: `app.js`, `index.html`, `style.css`, `house.js` (door leaves and their colliders), `furniture.js` (usable-piece hotspots, curtains that can move), `family.js` (conversations, walking up to you), `sfx.js`, `audio.js` (volume), `elevator.js` (mirror position), `nav-settings.js`, `README.md`.
- Tests updated for the tabbed panel: `test/e2e/lift-call.mjs`, `mobile.mjs`, `phaseC.mjs`, `harness.mjs` (older checks turn "come to talk" off so nobody interrupts them), `test/nav-settings.spec.mjs`.

### Results (final code, 2026-12-11)

`npm run test:e2e:phaseFGHI` (new): **PASS, 37 / 37**.

| Check | Result |
|---|---|
| Doors | 39 doors, all open at the start. Facing the 1st-floor bedroom door: "E · Close the bedroom door". E closes it, walking into it stops you; E opens it and you walk through. It will not close while you stand in the doorway |
| Light switches | 36 switches, 12 rooms per flat. "E · Control lights (Living Room + Dining)" opens its panel. Night, Auto: 5 lights lit in the room; Off: 0. On at 50 % cool, then 150 %: three times brighter, cool colour. Midday On: 8 lit; Auto: 0 |
| Day and night | Evening button. Day cycle at 8 s per hour: 1.2 s moves 17:00 to 17:09. After 22:00 it goes back to 6:00. Lamps on at night, off at 13:00 |
| TV | "E · Turn TV on" in front of it, E turns it on with the card (2.60 × 0.46 × 3.00 m, oak veneer unit, 65-inch screen); E again turns it off |
| Fridge, wardrobe, curtains | Fridge door opens and closes; "E · Open the wardrobe" opens both doors; curtains close across the window and open again |
| Bedside lamp | On at 13:00: glow and a real light |
| Sit and lie | Sofa: eye height 5.65 m → 5.21 m, card offers "Stand up", W stands you up. Bed card: "Lie down", "Sit on the bed"; lying looks at the ceiling |
| Card | Dining table: 1.91 × 1.80 × 0.92 m, oak veneer |
| Every flat | 26 usable pieces on each of the 3 floors |
| Console | Only the blocked web font |

`npm run test:e2e:phaseJKL` (new): **PASS, 31 / 31**.

| Check | Result |
|---|---|
| Talking to Mom | Greeting plus 3 choices. "Yes please, with ginger" → "Ginger tea, coming up…"; key 3 → "Dal, rice and your favourite bhaji…" |
| Everyone | All 9 members have 3 choices with answers |
| Brother comes to you | From 3.5 m away he walked up in 7.6 s and stopped 1.26 m from you; 361 positions on his path checked, none inside furniture or walls. He opened the conversation ("Hey! I was about to come up and find you.") with the "hey" sound |
| Going home | After the chat he walked back to his spot (within 1.4 cm) and did not come again straight away |
| Dad | Seated, he calls you over when you come near |
| Footsteps | 3 steps in 2 s of walking |
| Panel | 6 tabs, each shows only its section. Lift tab "3" calls the lift, status shows "3 · waiting". Family list: 9 people; "Go to" Mom puts you in front of her ("Talk to Mom"). Rooms: 12 rooms listed on the 1st floor; one room set to Off, then All off. Close all doors closed 39, Open all opened them |
| Sound & view | Volume 30 % and mute applied and remembered; interface 120 %; reduced motion |
| Weather | Sun at 11:00: clear 3.50, cloudy 1.22, rain 0.52. Rain falls outside and is hidden indoors |
| Lift mirror | Drawn inside the car, off outside |
| Screenshot mode | P hides the interface; Corner preset; Save picture downloaded a 1.4 MB PNG; Terrace preset puts you on the terrace; Esc brings the interface back |
| Console | Only the blocked web font |

Regression, every earlier browser check on the new code:

| Check | Result |
|---|---|
| `test:e2e:phaseB` (stairs, all floors up and down) | PASS |
| `test:e2e:phaseC` (walls, furniture, settings, reset) | PASS, 26 / 26. One check walks to the 3rd-floor kitchen counter, where Aunty now stands; the check hides the family for its wall and furniture walks |
| `test:e2e:walkway` | PASS, 30 / 30 |
| `test:e2e:phaseD` (lift) | PASS, 30 / 30 |
| `test:e2e:liftcall` | PASS, 34 / 34. The "far from the lift" check now accepts another prompt (Mom stands in front of that spot), as long as it is not the lift's |
| `test:e2e:phaseE` (family) | PASS, 31 / 31 |
| `test:e2e:mobile` upright and sideways | PASS, 29 / 29 each |
| `npm test` | 75 / 75 |

### Performance (Phase M)

`node test/e2e/perf.mjs` counts draw calls and triangles for one frame at four spots, with full graphics and with the phone (LITE) graphics, and compares with the version merged before this work (PR 9). The cloud browser draws in software, so frame times here say nothing about your laptop; the counts are what matter.

| Spot | Before (PR 9) | After | After, phone graphics |
|---|---|---|---|
| Road, looking at the villa | 1,642 calls, 1,015k triangles | 1,630 calls, 1,004k triangles | 1,089 calls |
| 1st floor living room | 802 calls | 860 calls | 439 calls |
| 2nd floor with 4 family members | 793 calls | 979 calls | 499 calls |
| Inside the lift | 976 calls (flat grey mirror) | 1,278 calls (real mirror) | 944 calls |

What was optimised:
- The lift mirror at first tripled the cost inside the car (3,142 calls). It is now drawn once per frame (the ambient-occlusion pass was drawing it a second time) and only sees the car and its own floor, not furniture, people, the street or other floors.
- Light switches, door leaves, curtains and room details are separate pieces (they move), so while you walk only your own floor's are drawn. From the road the villa now costs slightly less than before.
- Switching interior style 4 times leaves the geometry count where it was (666 → 660), so nothing builds up in memory.

The test's own target of under 1,500 draw calls with full graphics is missed on the road view, as it was before this work (1,642). With phone graphics every spot is under 1,500. Logs: `docs/screenshots/phaseM/perf-before.txt` and `perf-log.txt`.

Pictures: doors, lights, TV, fridge, wardrobe, curtains, lamp, sitting and lying in `docs/screenshots/phaseFGHI/`; Brother walking up, the talk panel with choices, rain, cloudy sky, lift mirror, screenshot mode, a saved picture and every panel tab in `docs/screenshots/phaseJKL/`.

### Not tested here (please check by hand)

- How smooth it feels on your laptop and phone, and how the sounds sound (the cloud browser has no speakers or real graphics card).
- The downloaded picture on a phone (iPhone Safari may open it in a new tab instead of saving it).
- Reading every conversation line; I checked that each of the 27 answers exists and fits the role, not every line on screen.

## Fix: page stuck on "Loading…" after PR 10 (2026-12-12)

**Your report:** after the merge, the link only showed "Loading…".

**Cause:** GitHub Pages lets browsers keep each file for 10 minutes. Opened soon after the update, a browser could mix an old copy of `index.html` with the new `app.js` (or the other way round). The new code then looked for buttons the old page did not have, stopped, and "Loading…" stayed on screen. I could not open the live site from the cloud, but the deployment itself succeeded and the same code starts normally here, so a mixed cache is the explanation that fits.

**Fix:**
- Every module is now loaded as `file.js?v=<fingerprint of that file>` through the import map in `index.html` (`npm run stamp` writes it; `npm test` fails if it was forgotten). A new page always loads its matching files, and files that did not change stay cached.
- If the 3D view still cannot start, the page says "The villa could not start" with the reason and a **Reload** button, instead of "Loading…" for ever. After 90 s it offers Reload too.

**Checked:** `node test/e2e/loading.mjs`: normal start loads 59 modules, all with their version, and "Loading…" goes away; with one module made to fail, the message and Reload button appear (on a phone-sized screen). `npm test`: 76 / 76.

---

## Design mode 1: finishes and room sizes (2026-12-12)

The first part of the interior design tool. Tap **🎨 Design** in the top bar.

### Implemented

| Item | What it does |
|---|---|
| Room sizes you can trust | Every wall was checked against the architect's floor plans (mean error 4 to 6 mm, see [`docs/MEASUREMENTS.md`](docs/MEASUREMENTS.md)). Each room shows its size in metres and feet, its floor area, ceiling height and wall areas net of doors and windows. Three rooms where the drawing's label and the drawn walls disagree (devghar, bedroom 2 toilet, entrance lobby) are marked ⚠ check on site. |
| Site measurements | Type a size measured on site for any room. The app shows the difference from the drawing, and the room is marked "measured on site" instead of "from the architect's drawing". |
| Finishes | Paint (about 95 Asian Paints shades with their codes; the screen colour is approximate, check a shade card), floor and wall tiles in the sizes sold in India, wooden floors (planks, herringbone, fluted panels), stone (marble and granite) and wallpaper. Tiles and planks are drawn at their real size, so an 800 × 1600 tile looks like one. |
| My finishes | Add a finish from a shop with brand, code, size and colour. |
| Picking a surface | Tap a floor, ceiling or wall in the 3D view, or use the chips in the panel. "All walls" paints a room in one go. |
| Warnings | Glossy floor tiles in a bathroom (slippery), wood or wallpaper in a bathroom, wood on a balcony or kitchen floor, a finish on the wrong surface. |
| Sample furniture | Can be hidden to see the bare room. |
| Copy a floor | Copies a finished flat to another floor (asks to tap twice). |
| Save | Saved in this browser automatically, and drawn as soon as the villa loads (you do not have to open Design to see it). Export downloads a design file; Import loads one (a wrong file is refused and the design is kept). Shared saves and family voting come with Firebase in a later step. |
| Phone | The panel is a bottom sheet with a ▾ button to shrink it so you can walk. |

### Files

New: `design-rooms.js`, `design-catalog.js`, `design-state.js`, `design-skins.js`, `design-ui.js`, `docs/MEASUREMENTS.md`, `tools/verify_walls.py`, `test/design.spec.mjs`, `test/e2e/design.mjs`. Changed: `app.js`, `index.html`, `style.css`, `test/e2e/harness.mjs` (longer start timeout; blocked web fonts are no longer counted as page errors).

### Results

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 88 / 88 pass (12 new: room surfaces, wall areas net of openings, drawing notes, design file save/load/validation, catalogue, warnings) |
| Browser checks (`node test/e2e/design.mjs`, laptop size and phone size) | 32 / 32 pass (26 laptop: open, Go there, sizes, tap floor and wall, tiles and paint, warnings, undo, own finish, copy floor, site measurement, export, import, wrong file refused, kept after reload, saved finishes drawn after a reload without opening Design, no page errors; 6 phone: bottom sheet, walking stick hidden, swatch, tap a wall, ▾ shrink, no page errors). Found and fixed while testing: the "Tap · Lie down" prompt covered the panel on a phone, now hidden while the panel is open. |
| Drawing check (`tools/verify_walls.py`) | All walls within 25 mm of the drawn lines (mean 4.3 to 5.5 mm) |

Screenshots: [`docs/screenshots/design1`](docs/screenshots/design1).

### Please check on your phone

1. Open the site and check the version line says "Design mode 1". Tap **🎨 Design**.
2. Pick Living Room, tap **Go there**. Tap the floor in the 3D view and choose a tile. The tiles should look the real size.
3. Tap a wall, search a paint code (for example L104) and tap **All walls**.
4. Pick Bedroom 2 toilet: it should say ⚠ check on site. Try a glossy floor tile and read the warning.
5. Tap **▾** to shrink the panel, walk around, then tap it again.
6. Close the site, open it again: your finishes should still be there.
7. Tap **Export**, and open the file on your laptop with **Import**.

---

## Design mode 2: furniture, kitchen, bathrooms, ceilings, lights, looks, shopping list, PDF (2026-12-12)

Steps 3 to 7 of the interior design tool. All of it is in the **🎨 Design** panel, in four tabs: Finishes, Furniture, Ceiling & lights, Shopping list. Looks are at the top of the panel.

### Implemented

| Item | What it does |
|---|---|
| Furniture at real sizes | 43 pieces (sofas, beds, wardrobes, dining, study, puja, decor, kitchen and bathroom fittings) at common Indian sizes in mm, each with the range it is sold in. Change width, depth, height, colour and height above the floor. |
| Placing | Added in a free spot of the room. Drag it in the 3D view or the plan, or nudge it 1 cm at a time, turn it 90°, or type its distance to each wall. Snaps to walls. You bump into your own furniture when walking. |
| Problems | Each piece says if it goes into a wall, overlaps another piece, stops a door from opening, stands in front of a window, lacks free space in front (for example 600 mm for a wardrobe), or is taller than the room or a beam. |
| Kitchen | "Plan the kitchen for me" lays out base and wall cabinets, hob with chimney, sink and fridge on the walls you pick, with corners handled and the fridge never in a corner. |
| Bathrooms | "Fit out this bathroom" places a WC, vanity with mirror, shower area with glass and a geyser (bottom at 2.0 m, clear of the shower glass), and tiles the walls to 2100 mm with paint above. |
| Wall in two parts | Any wall can have one finish up to a height (dado, kitchen or bathroom tiles) and another above. |
| Beams | The beams from the structural drawing that cross an open span are now in the model (bottom at 2.70 m, 230 mm wide). Rooms with a beam say so. |
| False ceilings | None, flat, band, or band with a cove light, at the height you type. A ceiling under a beam starts just below it; raising it above the beam gives a warning. |
| Lights and fan | Downlights, surface panels, LED battens, cove strip, pendants, wall lights and fans, in warm, neutral or cool white. "Suggest lights" works out a starting plan. The panel shows the light level (lux) against the usual range for the room and the watts, and warns about downlights with no false ceiling, low fan blades and dim rooms. |
| Day / evening / night | Preview buttons. At night the room is lit by your own fittings. |
| Looks | "New look" copies the current design so you can try another idea. ⇄ flips between two looks in the 3D view and lists the rooms that differ. Rename and delete (two taps, Undo brings it back). |
| Shopping list | Paint in litres (area net of doors and windows × 2 coats ÷ 14.5 m² per litre from Asian Paints' data sheet + 10%), tiles, wood and stone in m² with 10% extra (15% for herringbone, patterns and stone) and number of pieces, tile skirting in metres, wallpaper rolls, false ceiling m², lights, fans and furniture. Every line says how it was worked out and where it goes. |
| Budget | You type the price you were quoted per unit; nothing is guessed. The total adds up the priced lines and says how many still have no price. Download as a spreadsheet (Excel or Google Sheets). |
| Print / save as PDF | A report for the family and the workers: per room its size, a plan with north up (doors, windows, furniture), every finish with codes, the false ceiling and lights, the furniture with sizes, then the shopping list with prices. |
| Fixes found while testing | Your design is now drawn as soon as the villa loads (before, only after opening Design). The night preview was glaring: your lights are softer now, and the sample ceiling lights switch off in rooms where you design your own. Light suggestions were too few in rooms with no false ceiling. |

### Results

The furniture and finishes checks ran on this build before two last lighting fixes (softer night glare, and the sample ceiling lights switching off in rooms where you design your own lights). The lighting checks ran again after them.


| Check | Result |
|---|---|
| Unit tests (`npm test`) | 119 / 119 pass (31 new: furniture rules, kitchen planner, beams and lighting, looks, shopping list quantities, report) |
| Browser: furniture, kitchen, bathroom (`test/e2e/furniture.mjs`) | 30 / 30 pass (laptop and phone: adding, free spot, drag, nudge, turn, distances, beam height, problems, undo, walking into your bed, kitchen plan, bathroom fit-out with tiles, finger drag on a phone) |
| Browser: ceilings and lights (`test/e2e/lighting.mjs`) | 20 / 20 pass (beams, ceiling types and heights, beam warning, cove strip, suggested lights, colours, night preview lit by your fittings, saving, phone) |
| Browser: looks, shopping list, PDF (`test/e2e/looks.mjs`) | 22 / 22 pass (new look, ⇄ flip with the 3D view following, differences, rename, delete and undo, paint litres, tile m², furniture, prices and total, spreadsheet download, print report, phone) |
| Browser: finishes (`test/e2e/design.mjs`, run again on this build) | 32 / 32 pass |

Screenshots: [`docs/screenshots/design2`](docs/screenshots/design2).

### Please check on your phone

1. The version line says "Design mode 2". Tap **🎨 Design**.
2. **Furniture:** pick Master Bedroom and tap **Go there**. Add a king bed and a sliding wardrobe. Drag the bed with a finger, then check the ✓ or ⚠ lines under it.
3. **Kitchen:** pick Kitchen and tap **Plan the kitchen for me**. **Bathroom:** pick a toilet and tap **Fit out this bathroom**.
4. **Ceiling & lights:** pick the devghar and tap Flat. It starts at 2.65 m because of the beam. Pick a bedroom, tap Band + cove light, then **Suggest lights** and **Night**.
5. **Looks:** tap **＋ New look**, change the living room floor, then tap **⇄** a few times.
6. **Shopping list:** type a price for one paint and check the total. Then try **Print / save as PDF**.

## Design mode 3: family sharing and voting (2026-12-12)

Google sign-in, one shared family design (`homes/kukade` in Firestore, project kukade-villa), votes per look, comments, and a history of every share. Only Google accounts listed in the Firestore rules can read or write; the list lives only in the Firebase console, never in this public repo (`firestore.rules` holds placeholders).

| Check | Result |
|---|---|
| Unit tests (`npm test`, includes `test/family.spec.mjs`) | 123 / 123 pass |
| Security rules on the Firebase emulator (`test/firebase/rules.check.mjs`) | 16 / 16 pass: family reads and writes; strangers and signed-out users refused; nobody can vote as someone else; history can't be edited or deleted; oversized or back-dated designs refused |
| Family browser test on the emulator (`test/e2e/family.mjs`) | 19 / 19 pass (plus rules load) |

Family browser test, in order: Family section offers Google sign-in; Mom signs in; nothing shared yet; Mom shares with a note; both looks up for a vote; Mom votes; Mom comments; sign out; Dad sees the design marked new; sharing first warns that Mom shared a newer design; Dad opens it (both looks, teak floor); Dad votes, one vote each; tapping again takes the vote back; leader shown; an account not on the list is refused with a plain message; no page errors; phone: design and votes show, section fits the width, no page errors.

Bug found and fixed while testing: live updates redrew the vote buttons several times a second, so a tap could land on a button that had just been replaced, and a comment being typed was wiped. The panel now only redraws when something changed and keeps typed comments.

Screenshots: `docs/screenshots/design3/`.

### Phone checks for you (after pasting the rules)

1. Open the site, 🎨 Design, open **Family**, tap **Sign in with Google**. Your name shows.
2. Tap **Share with family** with a short note. The card says "shared by" you.
3. On another family member's phone: sign in, the design shows as new, tap **Open**, it loads with all looks.
4. Each person taps 👍 on a look; counts update on both phones within a few seconds. Add a comment.
5. Sign in with an account not on the list: it says it is not on the family list.

---

## Drag-and-drop accessories (2026-12-25)

### Implemented

- **Accessories** tab in Design → Furniture with 16 pieces: table lamp, vase with flowers, floor vase, standing photo frame, stack of books, urli / bowl, diyas on a tray, idol, small plant, cushion, storage basket, wall painting, wall clock, round mirror, floating shelf, toran.
- **Drag from the catalogue onto the 3D view** (any piece, not only accessories). Mouse: press and drag. Phone: hold a piece about a quarter of a second, then drag (a quick swipe still scrolls the list). The piece shows in 3D where it will land, with a blue / amber / red box for its problems, and a label above the finger names the room and the first problem.
- **Accessories land on what is under the pointer**: a table, shelf, bed or the floor. A piece standing on another is linked to it and moves with it when that piece is dragged or nudged; if its support goes away it warns "Nothing under it".
- **Wall accessories** (painting, clock, mirror, shelf, toran) land on the wall you point at, back flat against it, at the height you point (the pointer marks the middle of the piece). Door and balcony openings are not walls, so nothing hangs there.
- **Make your own accessory**: name, shape (box, round, or flat on a wall), size and colour. It is saved in the design file (shared with the family through Firebase like the rest) and shows with its own name in the list, the PDF and the shopping list (new "Accessories" group).
- Light on purpose: accessories cast no shadows of their own, flowers and marigolds are low-poly balls, dragging redraws at most once per frame, and the catalogue list is only rebuilt when its contents change.

### Checks

- `npm test`: 130 pass (new `test/accessories.spec.mjs`: stacking without overlap errors, floating warning, hanging on the nearest / named wall and on a wall face itself, own accessory in the design file and shopping list).
- `node test/e2e/accessories.mjs`: 26/26 in the real app ([log](docs/screenshots/accessories/accessories-e2e.log)): mouse drop of a vase onto a coffee table (stands on it at 420 mm, where dropped, no problems), dragging the table carries the vase, dragging the vase onto the floor, Undo, drop outside the 3D view adds nothing, painting dropped on the living room rear wall (faces the room, hangs at the pointed height), own "Brass elephant" made and dropped on the table, phone swipe does not drag, phone hold-and-drag drops a floor vase, no page errors.

| | |
|---|---|
| ![vase on table, plan](docs/screenshots/accessories/a1_plan_vase_on_table.png) | ![painting on wall](docs/screenshots/accessories/a2_walk_painting_on_wall.jpg) |
| ![table with accessories](docs/screenshots/accessories/a4_walk_table_accessories.jpg) | ![phone dragging](docs/screenshots/accessories/a5_phone_dragging.png) |
