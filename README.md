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
