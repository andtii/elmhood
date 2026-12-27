# Rådjursvägen

## Sources

- OSM footprints, as generated in `tile.gen.json`; walls' heights and roofs from Lantmäteriet's laser.
- Google Street View, looked at only, in the browser, 2026-12-25 and again 2026-12-27: along Rådjursvägen
  (June 2011, the only imagery there) and from Norregårdsgatan (May 2026) for the east end. A single view
  per house, nothing traced or committed (AGENTS.md section 5). The 2011 imagery is old, so a house may
  have been painted, and a garden changed, since.

## Modelled

Every house has a line in `looks.ts`. They are all of one kind: low, of standing panels, white trim, a low
roof of dark tiles, one step up to the door. Windows, doors, bays and garage doors (`openings`) stand where
they were seen, and what runs along the street (`garden`) is as seen.

| Building | Seen |
|---|---|
| `w1149756619` | white, one narrow window in the gable, glazed railing round the terrace, white picket fence (2026) |
| `w1149756620` | blue, white bay by the door, garage set back at the left end, clipped thujas, hedges at the sides |
| `w1149756621` | light grey, bay, grey door, garage at the left end, a paved forecourt; gabled, not hipped (below) |
| `w1149756622` | the shed of `w1149756623`, a white door |
| `w1149756623` | dark grey-brown, small window and garage door in the gable, drive of paving blocks |
| `w1149756624` | white, terrace with a dark railing, boulders and shrubs to the street, flagpole |
| `w1149756625` | blue-grey, a small door, a window and the garage door in the gable, low boulders to the street |
| `w1149756627` | not seen: blurred in Street View |
| `w1149756629` | Falu red, white door and bay, white picket fence, path of slabs |
| `w1149756630` | grey-green, white door and bay, brown roof, chimney, hedge |
| `w1149756631` | very light grey, bay, garage set back at the right end, dark fence of rails |
| `w1149756632` | white, red tiled roof, small window and garage door in the gable |
| `w1149756633` | dark grey, dark roof, hedge (seen from a distance) |
| `w1149756636`, `w1149756637` | white, grey door and wide window; clipped hedge; its white garage |
| `w1149756638`, `w1149756639` | dark blue, fence of rails, fruit tree; its gabled garage, a carport built on (not on the map) |
| `w1149756640`, `w1149756641` | white, white door and a low wide window, clipped hedge; its garage has a door and no garage door |
| `w1425233282` | black panels, dark roof (2026) |

Put right 2026-12-27: the red tiled roof is `w1149756632`'s, not `w1149756633`'s, and `w1149756639` is a
gabled garage, not a carport.

`w1149756621` has `roofHeight` 1.6: the laser didn't measure it, and the map's hipped roof of 4.3 m is
a low gabled one in Street View, as high as its neighbours'.

## Guessed

- Which houses' colours and gardens may have changed since 2011.
- Sizes and places of openings are judged by eye, to a few decimetres.
- `w1149756627`: its look is made up, as for any house nobody has seen.
- The front doors in the entrances under the gables of `w1149756623`, `624`, `625` and `632`, and the one of
  `w1149756638`: hidden from the street.
- The garages of `w1149756629` and `w1149756630`, and their right-hand windows: hidden by shrubs or
  blurred, given as at `w1149756631`, a house of the same kind.
- The windows of `w1149756633`, and everything behind the houses.

## Known gaps

- The diamond-shaped vents in the gables and the pergola over `w1149756629`'s gate.
- The wall of boulders before `w1149756624` is piled in several courses; here it is one row.
