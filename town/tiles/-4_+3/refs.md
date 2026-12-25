# Rådjursvägen

## Sources

- OSM footprints, as generated in `tile.gen.json`; walls' heights and roofs from Lantmäteriet's laser.
- Google Street View, looked at only, in the browser, 2026-12-25: along Rådjursvägen (June 2011, the only
  imagery there) and from Norregårdsgatan (May 2026) for the east end. One view per house, nothing
  downloaded, traced or committed (AGENTS.md section 5). The 2011 imagery is old, so a house may have been
  painted since.

## Modelled

No house here has a `building.tsx` any more. They were all drawn alike with `buildHouse`, mostly white
and grey by guess, without gardens, porches or garages; four of the five colours said to be seen were
on the wrong houses. Now every house has a line in `looks.ts`:

- all are of one kind, as seen: low, of standing panels, white trim, a low roof of dark grey tiles;
- each its own colour, and a white garage door where one shows from the street;
- two gardens as seen (`w1149756629`: a white picket fence with a gate and a path of slabs;
  `w1149756630`: a hedge and its drive); the others' gardens are made up as for any house.

| Building | Seen |
|---|---|
| `w1149756619` | white, glazed railing round the terrace (2026) |
| `w1149756620` | blue, white garage door at the left end |
| `w1149756621` | light grey, garage at the left end; gabled, not hipped (below) |
| `w1149756622` | its shed, dark like `w1149756623` |
| `w1149756623` | dark grey-brown, white garage door in the gable to the street |
| `w1149756624` | white, open deck with a dark railing; boulders to the street (not drawn) |
| `w1149756625` | blue-grey, white garage door in the gable to the street |
| `w1149756627` | not seen: blurred in Street View |
| `w1149756629` | Falu red, white door, white picket fence and gate |
| `w1149756630` | grey-green, brown roof, chimney, hedge |
| `w1149756631` | very light grey, garage at the right end |
| `w1149756632` | white, white garage door in the gable to the street |
| `w1149756633` | white, red tiled roof (seen far off) |
| `w1149756636` | white garage |
| `w1149756637` | white |
| `w1149756638`, `w1149756639` | dark blue, white garage door; the carport beside it |
| `w1149756640`, `w1149756641` | white, gables to the street; its white garage |
| `w1425233282` | black panels, dark roof (2026) |

`w1149756621` has `roofHeight` 1.6: the laser didn't measure it, and the map's hipped roof of 4.3 m is
a low gabled one in Street View, as high as its neighbours'.

## Guessed

- Which houses' colours may have changed since 2011.
- `w1149756627`: its look is made up, as for any house nobody has seen.
- Where on its wall each garage door is: the kit puts it in the wing that faces the street.
- The gardens but those two, and everything behind the houses.

## Known gaps

- Windows and doors as seen (`openings`): not given, the made-up ones stay.
- The diamond-shaped vents in the gables, the pergola over `w1149756629`'s gate, the wall of boulders
  before `w1149756624`, the mailboxes.
