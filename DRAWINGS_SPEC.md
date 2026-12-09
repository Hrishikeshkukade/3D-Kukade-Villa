# Kukade Residency – geometry extracted from the FINAL drawings

Sources: `KUKADE WD SET.pdf` (15 sheets) + `SECOND SLAB KUKADE (1).pdf`. Coordinates come straight from the PDF vector data:
- 1st/2nd/3rd floor sheets: 709.8 units per metre.
- Ground-floor sheet: 551.4 units per metre.
- The two are aligned on the lift shaft (1.65 m inside, 0.15 m walls on both sheets).

## Frame
- Plan X (metres) runs from north (X=0) to south. Plan Y runs from east (Y=0) to west.
- In three.js: x = X, z = Y. Front/main road = EAST = −z. North road = −x (corner plot).

## Levels (Section AA)
| Level | Height |
|---|---|
| Road / ground | 0.00 |
| Front road | −0.30 |
| Parking | +0.45 |
| Plinth (shops, GF lobby) | +0.75 |
| 1st floor | +4.05 |
| 2nd floor | +7.35 |
| 3rd floor | +10.65 |
| Terrace | +13.95 |
| Parapet | +15.15 |
| Headroom top | +17.25 |

- Floor-to-floor 3.30 m, slab 0.15 m, ground floor clear height 3.0 m.
- Stair: 21 risers of 157 mm, 300 mm treads.

## Typical floor (1st = 2nd = 3rd; only the stair numbering differs)
- Walls are all 0.15 m.
- Main block X 0.75–12.65, Y 0.23–15.10.
- Projections: north boxes from X 0.15, front grey frame from Y 0.00, bay window to Y 15.70, utility to X 12.80.
- Wall rectangles and opening gaps are coded in `layout.js` (FLAT_WALLS / FLAT_OPENINGS).

### Door and window schedule
| Type | Width | Sill | Lintel |
|---|---|---|---|
| D (double) | 1.2 | — | 2.4 |
| D1 | 1.0 | — | 2.4 |
| D2 | 0.75 | — | 2.4 |
| SD (sliding) | 2.4 | — | 2.4 |
| W | 1.2 | 0.6 | 2.4 |
| W1 | 1.8 | 1.2 | 2.4 |
| W3 | 0.6 | 0.6 | 2.4 |
| W4 (projecting box: granite fins, sill/lintel projections) | 2.4 | 0.3 | 2.7 |
| W5 (bay, 0.6 deep) | 2.4 | 0.6 | 2.4 |
| SW (stair) | 1.2 | 1.2 | 2.18 |
| V (ventilator) | 0.6 | 1.65 | 2.4 |

### Rooms
| Room | Size |
|---|---|
| Living + dining | 6.95 × 4.05 |
| Devghar | 2.1 × 1.6 |
| Front balcony | 4.6 × 1.45 |
| Kitchen | 3.15 × 3.15 |
| Kitchen store | 1.2 × 2.25 |
| Utility | 1.5 × 2.11, open to the south |
| Entrance lobby | 3.0 × 1.2 |
| Passages | 1.2 m wide |
| Bedroom 2 | 4.4 × 3.0, with 1.05 × 3.0 balcony and attached toilet 2.55 × 1.2 |
| Powder room | 1.25 × 1.2 |
| Bedroom 3 | 3.8 × 4.35, entered through walk-in 1.65 × 1.8, then toilet 1.65 × 2.4 |
| Master bedroom | 4.05 × 4.35, with bay, walk-in 1.65 × 1.8 and toilet 1.65 × 2.4 |
| Lift | 1.65 × 1.65 |
| Stair lobby | 4.5 × 1.2 |

### Stair (every floor)
- Lobby landing: Y 6.10–7.45.
- Right flight: X 11.23–12.50, treads Y 7.45 → 9.25, then corner step (X 11.15–12.50, Y 9.25–10.45).
- Bottom flight: X 11.15 → 9.35, then corner step (X 8.00–9.35).
- Left flight: X 8.00–9.28, Y 9.25 → 7.15, arriving at the next lobby.

## Ground floor
- **Front steps:** 5 risers of 150 mm, treads at Y −0.35 / −0.05 / 0.25 / 0.55 / 0.85, then a landing at +0.75 up to Y 1.60. X 1.70–12.65.
- **Shops:** 3 shops, each 3.45 × 4.20.
  - Interiors: X 1.85–5.30, 5.45–8.90, 9.05–12.50; Y 1.75–5.95.
  - Front openings: X 1.95–5.03, 5.73–8.63, 9.35–12.20.
  - Shop 3 has a rear door D1 at X 11.42–12.42.
- **Walkway:** 1.8 m wide, Y 6.10–7.90, running from the north road (X −0.95). Risers of 150 mm with 940 mm treads at X 1.95 / 2.89 / 3.83 / 4.77 / 5.71. Lobby door D at X 7.85–8.00, Y 6.70–7.90.
- **Upstand beam:** 150 × 450, Y 7.90–8.05.
- **Parking:** +0.45, X 1.95–12.65, Y 8.05–15.10.
- **Ramp:** strip X −0.95–1.95, rising 0 → +0.45 towards +X.
- **Underground water tank:** X −0.83–1.57, Y 2.38–5.48.
- **Columns:**

| Column | X | Y |
|---|---|---|
| C1 | 1.95–2.48 | 14.87–15.10 |
| C2 | 6.50–7.03 | 14.87–15.10 |
| C3 | 12.12–12.65 | 14.87–15.10 |
| C4 | 1.95–2.55 | 10.37–10.60 |
| C5 | 7.77–8.00 | 9.85–10.60 |
| C6 | 12.42–12.65 | 10.07–10.60 |
| C7 | 1.95–2.55 | 5.95–6.18 |
| C8 | 7.77–8.00 | 5.95–6.70 |
| C9 | 12.42–12.65 | 5.95–6.48 |
| C10 | 12.42–12.65 | 2.69–3.21 |
| C11 | 5.30–5.53 | 2.17–2.77 |
| C12 | 8.82–9.05 | 2.17–2.77 |
| C13 | 1.95–2.55 | 1.60–1.90 |

## Facade
- **North face:** light grey cladding with 25 mm grooves at floor levels. Grey projection boxes with steep-sloped tops. Terracotta brick-jali on the duct. Balcony with ACP band.
- **East (front) face:**
  - Kitchen side (X 7.85–12.65): terracotta brick-jali panel with diamond cut-outs, full height 4.05 → 17.1.
  - Middle: white walls, glass balcony railings, dark grey ACP bands at slab levels.
  - North end (devghar, X 0.15–3.25): light grey full-height panel.
  - Top: white band at +17.25.
- **West and south faces:** tan render with grey window surrounds and 25 mm grooves.
- **Terrace:** parapet 1.2 m; MS 3-bar railings in places.
- **Headroom room:** over the core, X 7.85–12.65, Y 5.95–10.60, up to +17.25. Terrace double door at X 8.13–9.37.
- **Plot:** north edge X = −1.3; west edge Y = 16.6; south edge X = 14.1; east edge slanted, from (−1.3, −2.62) to (14.1, −0.22), with a curved north-east corner.
