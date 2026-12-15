# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Växjövägen, Norra Bergönsvägen and Gränsvägen (pictures of May 2026), looked at only,
  through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

### Modelled

The houses and outbuildings Street View shows, and those next to them, have a line in `looks.ts`: wall and roof
colours as seen, and where it shows them their type, walls, roof shape, chimney, dormers facing the street and what
is over the front door. `plain` marks garages, carports and sheds. Two houses OSM maps with the wrong roof
(`w1448247844` hipped, `w1448247806` gabled) have the roof seen.

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1448247813` | storey and a half | #e8d48a / #a8442e | yellow boards, white trim, red tile roof broken at the eaves, a dormer to the street, a balcony on posts over the door |
| `w1448247882` | outbuilding | #e8d48a / #a8442e | guessed: behind its yellow house |
| `w1448247844` | two storeys | #eeeeea / #a8442e | white render, two storeys, red hipped tile roof, chimney, a flat-roofed entrance (OSM had it gabled) |
| `w1448247835` | outbuilding | #eeeeea / #a8442e | guessed: behind the white house, its roof |
| `w1448247900` | storey and a half | #ecebe6 / #3a3b3d | seen through trees: white boards, a dark roof broken at the eaves |
| `w1448247863` | outbuilding | #ecebe6 / #3a3b3d | guessed: behind it, its colours |
| `w1448247851` | house | #5d6268 / #3a3b3d | seen far off: dark grey boards, a balcony |
| `w1448247880` | outbuilding | #4a3a32 / #4a3a32 | dark brown carport by the road |
| `w1448247903` | storey and a half | #ecebe6 / #a8442e | white boards, red tile roof, two chimneys, a gable to the street, a green gabled porch |
| `w1448247847` | outbuilding | #ecebe6 / #a8442e | guessed: behind the white house, its colours |
| `w1448247831` | house | #ecebe6 / #3a3b3d | guessed: behind a hedge; the white houses by it |
| `w1448247898` | outbuilding | #ecebe6 / #3a3b3d | guessed: behind a tall hedge |
| `w1448247874` | outbuilding | #9a3a2e / #3a3b3d | guessed: a red shed, as most here |
| `w1448065179` | outbuilding | #9a3a2e / #7a3a2e | seen far off: a small falu red building with a red roof |
| `w1448247806` | low house | #e4dcc4 / #5e5a52 | beige boards and yellow brick, grey-brown roof, chimney, steps with a railing (OSM had a hip) |
| `w1448247834` | storey and a half | #8a9298 / #3a3b3d | grey-blue boards, white trim, dark roof, a gabled dormer, a veranda under a flat roof |
| `w1448247830` | two storeys | #eeeeea / #2e2f31 | seen further on: white, two storeys, black roof |
| `w1448247867` | outbuilding | #8a9298 / #3a3b3d | guessed: its grey-blue house's colours |
| `w1448247862` | house | #e4dcc4 / #5e5a52 | guessed: behind a tall hedge; the beige house by it |
| `w1448247899` | house | #e4dcc4 / #5e5a52 | guessed: behind a tall hedge; the beige house by it |

### Not modelled

- `w1448065163`, `w1448065165`, `w1448065169`, `w1448065175`, `w1448065188`, `w1448065193` and
  `w1448247817`, between Sockertoppsvägen, Gränsvägen and Växjövägen: behind tall hedges and trees, not seen from
  any street with Street View. They stay as generated.
- `w1448247807`, `w1448247866` and `w1448247905`, the large buildings by Norra Bergönsvägen and Alvägen: not
  seen. They stay as generated.

### Guessed

- The buildings marked "guessed": colours from their house or neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- The older houses on Växjövägen have roofs broken at the eaves (a gambrel or mansard look); they are drawn gabled.
  Balconies, hedges and fences are not drawn.
