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

## Beams (not in the model yet)

The structural drawing (`SECOND SLAB KUKADE.pdf`) shows most beams at 230 × 600 mm. Under a beam the clear height is about 2.65 m, not 3.15 m. This matters for false ceilings, tall wardrobes and loft storage. The beams will be added to the model before the ceilings step.

## Before ordering anything made to size

A built and plastered room is often a few centimetres off the drawing. The app marks every room "from the architect's drawing" until you type in a size measured on site (Design → Room sizes and site measurements). Re-measure each room after plastering before ordering wardrobes, kitchen cabinets, false ceilings or cut stone.
