# References

## Benches (Diö, `benches.ts`)

None of these is on the map (OpenStreetMap has no bench here), and none is seen: I found no free or
street-level picture of the spot to look at. All are **guessed**, placed where one would stand in life:
by a shop's door, at a bus stop, by the road. Each is off the carriageway, the crossings, the paths
(at least 1 m) and the doors (at least 3 m), faces something, and is reached by the townsfolk's network.

- `pizzeria` at 5197.7, -9446.68: by Diö Pizzeria & Kiosk's door, facing out from it. Guessed.
- `butiksgatan` at 5190.98, -9439.52: beside the stop Butiksgatan's sign, facing the road. Guessed.
- `urania` at 5020.24, -9479.98: by Urania's door, off the drive along its wall, facing out. Guessed.

Pictures from in front (not in this repository): the branch `core/town-audit2`, `tools/pictures/audit2/bench-*.jpg`.
A picture of the real spot, or the bench mapped in OpenStreetMap, would make these seen.

## Houses (`buildings/<id>/building.tsx`, `house.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Växjövägen, Butiksgatan, Skyttegatan, Svanströmsgatan and Linnévägen
  (Växjövägen's pictures are of May 2026, Skyttegatan's of September 2023). Looked at only, through the browser:
  nothing was downloaded, traced or committed (AGENTS.md §5). Föreningsgatan has no Street View of its own:
  its houses were seen far off from Skyttegatan, or guessed.

### Modelled

Every building in the tile has a `buildings/<id>/building.tsx` built with `house.ts` (copied from `-7_-5`):
the generated massing (walls with windows, the door on the wall facing the nearest street, the
generated roof) in the colours seen, with corner boards, a darker plinth and a chimney (none on sheds,
garages and outbuildings).

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w1450111600` | Växjövägen 315 | storey and a half | #ecebe4 / #9a4a33 | white render, red tile roof, two brick chimneys |
| `w1450111577` | Växjövägen 304 | workshop, Diö Elinstallationer AB | #d8c79b / #47484b | pale yellow brick gable towards the road; roof colour guessed |
| `w1450111617` | Växjövägen 317 | storey and a half | #efeee9 / #3e3f42 | white with a dark roof, behind a hedge |
| `w1450111606` | Växjövägen | long outbuilding by the road | #e9e8e2 / #2f3033 | white boards, black roof |
| `w1450111592` | Växjövägen | house | #efeee9 / #3e3f42 | guessed: hidden by a tall hedge: like its neighbours |
| `w368690245` | Växjövägen 306 | two storeys | #e9e8e2 / #45464a | white render, dark roof, two bay windows, red door |
| `w368690240` | Växjövägen 306 | house | #e9e8e2 / #45464a | guessed: behind 306: like it |
| `w1450111582` | Växjövägen 319 | storey and a half | #f0efea / #c0603a | white, orange tile roof, white picket fence |
| `w368690267` | Växjövägen 308 | two storeys | #e4e3dd / #4a4b4d | white render, dark low roof |
| `w368690269` | Växjövägen 310 | shop, storey and a half | #ece9e0 / #b8503a | white, red tile gambrel roof with dormers, shop front |
| `w1450111540` | Växjövägen 323 | house | #efeee9 / #a9533a | guessed: hidden by a hedge, a red roof just shows over it |
| `w368690268` | Växjövägen 312 | flats, two storeys | #d9c27e / #3f3f41 | yellow render, dark hipped roof |
| `w377047841` | Butiksgatan 2 | flats, two storeys | #e8dca6 / #5c5d60 | pale yellow render, white balconies |
| `w1450111610` | Butiksgatan 4 | shed | #ece6cc / #3a3b3e | cream boards, green door |
| `w1450111623` | Butiksgatan 4 | outbuilding | #e6dbb0 / #4a4b4d | cream, grey plinth |
| `w1450111537` | Butiksgatan 4 | garages | #e8e6df / #2e2e30 | white boards, red doors, black roof |
| `w1450111608` | Butiksgatan 3 | chapel-like hall | #f0efea / #9c4b35 | white, steep gable with an arched window, red tile roof |
| `w1450111555` | Butiksgatan 3 | storey and a half | #ece3c4 / #4a4846 | cream boards, dark roof, glazed porch |
| `w1450111595` | Urania, Skyttegatan 12 | hall, two storeys | #e9e9e6 / #4f5357 | white render, grey standing-seam roof |
| `w1450111594` | Skyttegatan | storey and a half | #e2c86f / #7a3b2c | yellow boards, white trim, brown-red roof |
| `w1450111602` | Föreningsgatan | house | #ecebe6 / #45464a | far off: white, dark roof; seen far off from Skyttegatan |
| `w1450111575` | Föreningsgatan | storey and a half | #ecebe6 / #45464a | far off: white, dark roof; seen far off from Skyttegatan |
| `w1450111604` | Föreningsgatan | house | #e2c86f / #5a5b5d | far off: yellow; seen far off from Skyttegatan |
| `w1450111553` | Föreningsgatan | house | #e2c86f / #5a5b5d | guessed: no Street View on Föreningsgatan: like its neighbours |
| `w1450111587` | Skyttegatan 14 | storey and a half | #eeeeea / #2f3034 | white, black roof with a dormer, red door |
| `w1450111614` | Svanströmsgatan 3 | storey and a half | #ece7da / #3d3e41 | white, dark roof with a dormer, behind a tree |
| `w1450111533` | Svanströmsgatan 1 | storey and a half | #e4cd7a / #3f4247 | yellow boards, white trim and balcony, dark roof |
| `w1450111560` | Svanströmsgatan 1 | storey and a half | #e9dfb5 / #5a5b5d | pale yellow, grey roof |
| `w1450111588` | Svanströmsgatan 1 | shed | #e9dfb5 / #5a5b5d | guessed: beside its house: like it |
| `w1450111611` | Svanströmsgatan 5 | storey and a half | #efefeb / #3e3f42 | white, dark roof with a dormer |
| `w1450111547` | Svanströmsgatan 2 | storey and a half | #efeee9 / #7c4335 | white, brown-red roof with a dormer |
| `w1450111572` | Svanströmsgatan 11 | two storeys | #ecebe2 / #b75a3a | white render, orange-red tile roof |
| `w1450111619` | Svanströmsgatan 11 | outbuilding | #8e2b20 / #2f2f31 | far off: falu red, at the end of the drive |
| `w375764547` | Linnévägen 1 | storey and a half | #eeede8 / #3a3b3e | white, dark roof, balcony over the porch |

### Guessed

- The colours of the buildings marked "guessed" (hidden by hedges, behind other houses, or on
  Föreningsgatan, which has no Street View), from their neighbours; those marked "far off" were seen
  only small, from another street.
- Roof colours where only the walls could be seen (Växjövägen 304), and chimney positions.

### Known gaps

- Storeys: the pipeline gives the houses here one level (3.6 m; Butiksgatan 2 and Urania two). Street View
  shows two full storeys at Växjövägen 306, 308 and 312 and Svanströmsgatan 11, and a storey and a half at
  most of the other houses. The massing is kept as generated; the fix belongs in the pipeline (claim note).
- Urania (`w1450111595`) is drawn with a flat roof; it has a grey standing-seam gabled roof.
- No dormers, porches, balconies, bay windows, the gambrel roof of Växjövägen 310, shop signs, fences or
  hedges beyond what the generated facade draws.
