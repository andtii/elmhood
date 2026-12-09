# Tile +0_+0: references

## Glazed footbridge over the railway (`footbridge.ts`, drawn by `tile.tsx`)

The bridge joins the station side (east) with the IKEA side (west). It has stairs down to
platform 1 and the island platform, and a covered stair from the square by the station building
that joins the platform 1 stair halfway up.

### Sources

- OSM: the bridge way `w437879988` (ends at about (17, −30) and (−35, −40)), the steps
  `w1183960111` (island platform), `w1183960112` (platform 1) and `w1183960113` (IKEA side),
  the steps `w1446700353` from the square by the station building's south gable up to a walkway
  (`w1446700351`, `w1183960115`) at the platform stair's mid level, and the lift passages at both
  ends. © OpenStreetMap contributors, ODbL.
  © OpenStreetMap contributors, ODbL.
- Hammerglass / HMG Infra project page on Älmhult resecentrum (built 2016):
  <https://www.hmginfra.se/sv/hammerglass-pa-almhults-resecentrum/>. Used as a visual
  reference only (glazing, steel truss, timber ceiling). Its photos are not committed.
- Street View, looked at by the project owner (not downloaded, traced or committed): the
  station side shows the covered stair from the square rising to the platform stair's middle
  landing, with the platform stair's open steel flights behind it. The IKEA side shows a long
  covered stair with a canopy at its foot, beside a steel-framed lift tower.

### Modelled

- The deck is 7.2 m above the rails and 3.2 m wide. It has a dark steel truss with diagonals
  outside the glass, full-height glazing on both sides, a timber-slat ceiling and stainless
  handrails.
- The glass is left open where the stairs leave the bridge, and both ends are closed with glass.
- Stairs:
  - a glazed switchback stair tower down to platform 1;
  - a covered stair (glazed to a roof, steel diagonals outside, canopy at the foot) from the
    square by the station building's south gable, up to a short covered walkway into the tower
    at its first landing;
  - a straight stair down to the island platform;
  - a landing and a covered stair, with a canopy at its foot, down on the IKEA side.
- Lift towers at the ends of the lift passages, with glazed passages to the deck. The station side's
  lift has a solid shaft of dark tiles up to the deck, a stainless lift door at the bottom (on the
  side away from the bridge), and the glazed box on top; the IKEA side's is glazed all the way.
- Everything you can walk on or bump into has a collider: decks, stair ramps, glass and lift
  shafts. A headless test walked all four routes down and back up with the real player body.
- `buildFootbridge(h).paths` gives walking routes (deck → foot); `commuters.ts` builds the
  commuter NPCs' routes from them.

### Guessed

- The truss height (2.6 m), the bay spacing, the stair widths, the tower layout and the colours.
  They come from the reference page's look, not from measurements.
- The tile size (30 cm), colour and the side of the station lift's door are guessed from the
  owner's look at Street View; the IKEA-side lift is still a simple glazed box.
- The platform stair is glazed here; in reality its flights look like open steel stairs.

### Known gaps

- There are no photos of the IKEA side yet, so that stair and landing are the least certain.
- Only the station-side lift has a ground door; there are no lift interiors, no lighting and no signs.

## Street furniture (`props.ts`, pieces in `furniture.ts`)

### Sources

- **Google Street View, S:a Torggatan 3 looking south (May 2026)**, used for the Harabas front.
- **Google Street View, Norra Torggatan 3 looking north (May 2026)**, used for the Tidsbutiken front.

Both were looked at only, through the browser. Nothing was downloaded, traced or committed.

### Modelled

- **Harabas (w378370287):**
  - three low grey concrete planters with clipped shrubs, round the café terrace at the east end;
  - two taller planters flanking the café window;
  - a beige A-board at the east corner.
- **Tidsbutiken (w378370302):** the white A-board east of the shop windows.
- **Café tables:** a black bistro table with two chairs on each terrace. At Harabas it stands between the low planters and the tall ones. At Tidsbutiken it stands in front of the second shop window.

### Known gaps

- The terraces are only as full as Street View shows them on the day it was taken.
- The bicycles parked along the hedge by Stationsplan are not modelled. They stand in a loose row, and bike hoops at a guessed position would be wrong.
