# Measurements: how far you can trust the sizes in the app

The family will plan the whole interior on this site, so this page says exactly where every size comes from and what still has to be checked.

## Where the sizes come from

- Every wall of a flat is in `layout.js` (`FLAT_WALLS`), read from the vector lines of the architect's working-drawing set (`KUKADE WD SET.pdf`, sheets 3, 4 and 5: 1st, 2nd and 3rd floor plans).
- Doors and windows are the gaps between walls (`FLAT_OPENINGS`), with sill and lintel heights from the door and window schedule on the same sheets.
- Clear height of a flat is 3.15 m (floor to floor 3.30 m, minus a 150 mm slab, from Section AA).
- The drawings themselves are private and are never committed (they stay in `drawings/`, which is gitignored).

## The check (2026-12-12)

`tools/verify_walls.py` renders each floor plan, fits the model's walls onto the drawing and measures how far every wall edge is from the nearest drawn line.

| Plan | Mean distance, all wall edges | Walls off by more than 25 mm (median) |
|---|---|---|
| 1st floor | 5.5 mm | none |
| 2nd floor | 4.3 mm | none |
| 3rd floor | 4.3 mm | none |

The script also lists a few walls where one end point is up to 94 mm off a line. Those are wall ends that meet the grey facade frame, where the drawing has no line to measure against. Their medians are 0 to 6 mm.

To run it again: put the drawing set in `drawings/`, then `pip install pymupdf scipy numpy` and `python3 tools/verify_walls.py`.

## Things the app flags

| Room | What the drawing says | What the drawn walls measure | In the app |
|---|---|---|---|
| Devghar | 2.100 × 1.600 m | about 2.20 × 1.52 m | ⚠ check on site |
| Bedroom 2 toilet | 2.550 × 1.200 m | 2.40 × 1.20 m (the label seems to include a wall) | ⚠ check on site |
| Entrance lobby | 3.000 × 1.200 m | open to the kitchen and dining, so it has no walls on two sides | ⚠ check on site |

Every other room matches its drawing label to within 10 mm.

## Beams

The structural drawing for the second slab shows most beams at 230 × 600 mm. Almost all of them sit on top of walls, where they cannot be seen. Five stretches cross an open span and show below the ceiling, with their bottom at about 2.70 m (3.30 m floor to floor minus 600 mm). They are in the model and in `design-ceiling.js`:

| Beam | Where |
|---|---|
| B37 | between the living room and the kitchen / entrance lobby |
| B13 | between the kitchen and the entrance lobby |
| B19 | across the opening of the devghar |
| B35 | across the passage outside bedroom 3 |
| B32 | between bedroom 3 and its walk-in wardrobe |

Positions were read from the drawing to about ±50 mm, and the 2nd and 3rd floors are assumed to have the same beams. Check on site before fixing a false ceiling or a tall wardrobe near a beam. The app starts a false ceiling just below a beam (2.65 m) and warns if you raise it.

## Before ordering anything made to size

A built and plastered room is often a few centimetres off the drawing. The app marks every room "from the architect's drawing" until you type in a size measured on site (Design → Room sizes and site measurements). Re-measure each room after plastering before ordering wardrobes, kitchen cabinets, false ceilings or cut stone.
