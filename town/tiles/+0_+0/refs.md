# Tile +0_+0: references

## Glazed footbridge over the railway (`footbridge.ts`, drawn by `tile.tsx`)

The bridge joins Stationsplan and the square (east) with the IKEA side (west), and has stairs
down to platform 1 and to the island platform.

### Sources

- OSM: the bridge way `w437879988` (ends at about (17, −30) and (−35, −40)), the steps
  `w1183960111` (island platform), `w1183960112` (platform 1) and `w1183960113` (IKEA side),
  the long stair down to the square, and the lift passages at both ends.
  © OpenStreetMap contributors, ODbL.
- Hammerglass / HMG Infra project page on Älmhult resecentrum (built 2016):
  <https://www.hmginfra.se/sv/hammerglass-pa-almhults-resecentrum/>. Used as a visual
  reference only (glazing, steel truss, timber ceiling). Its photos are not committed.

### Modelled

- The deck is 7.2 m above the rails and 3.2 m wide. It has a dark steel truss with diagonals
  outside the glass, full-height glazing on both sides, a timber-slat ceiling and stainless
  handrails.
- The glass is left open where the stairs leave the bridge, and the west end is closed with glass.
- Stairs:
  - the long stair down to the square, with a pad at the top so the landing doesn't hang over
    the steps;
  - a glazed switchback stair tower down to platform 1;
  - a straight stair down to the island platform;
  - a landing and stair down on the IKEA side.
- Lift towers at the ends of the lift passages, with glazed passages to the deck.
- Everything you can walk on or bump into has a collider: decks, stair ramps, glass and lift
  shafts. A headless test walked all four routes down and back up with the real player body.
- `buildFootbridge(h).paths` gives walking routes (deck → foot) for later NPC commuters.

### Guessed

- The truss height (2.6 m), the bay spacing, the stair widths, the tower layout and the colours.
  They come from the reference page's look, not from measurements.
- The foot of the square stair is moved 0.9 m further onto the square than in OSM, to keep the
  pitch near 35°.
- The lift towers are simple glazed boxes.

### Known gaps

- There are no photos of the IKEA side yet, so that stair and landing are the least certain.
- There are no lift doors or interiors, no lighting and no signs.
