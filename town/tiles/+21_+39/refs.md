# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Växjövägen (pictures of May 2026), looked at only, through the browser: nothing was
  downloaded, traced or committed (AGENTS.md §5).

### Modelled

Every building in the tile has a line in `looks.ts`: its wall and roof colours as seen, and where Street View shows
them its type (low, storey and a half, two storeys), its walls (boards, brick, render), its roof shape, whether it
has a chimney, how many dormers face the street, and what is over its front door. `plain` marks the garage, the barn
and the outbuildings. The houses stay in the tile's merged mesh and keep their generated gardens and downpipes.

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w368690228` | by Växjövägen | storey and a half | #e8e9e4 / #6f7d5c | white boards, green sheet-metal gambrel roof (drawn as a gable), chimney |
| `w368690241` | by Växjövägen | storey and a half | #d8b878 / #3a3634 | yellow brick, one wide dormer, dark tile roof, chimney, a balcony on the side, steps to the door |
| `w368690239` | by Växjövägen | two storeys | #d6d9d8 / #3a3d40 | light grey render, dark roof with solar panels, chimney, a small roof hung over the door, a deck |
| `w368690237` | by Växjövägen | garage | #5d6268 / #3a3b3d | grey boards, garage with a loft, its gable to the street |
| `w368690254` | by Växjövägen | two storeys | #e4b9b6 / #3f3c3c | pink boards, dark tile roof, a veranda under a gabled roof on posts |
| `w375775796` | behind the pink house | house | #eeede8 / #3f3c3c | guessed: hidden by trees; white with its neighbour's dark roof (its hipped roof is OSM's) |
| `w375764554` | Växjövägen 326 | storey and a half | #4f5b54 / #b0503a | dark green-grey boards, red tile roof, two gabled dormers, chimney, gabled porch and a veranda |
| `w375764555` | by Växjövägen 326 | barn | #8a8478 / #4a4a44 | old grey boards, dark roof |
| `w368690260` | by Åbogatan | flats | #b8684a / #9a4f3a | far off: a red tile roof behind trees; the walls as the flats by Åbogatan in +21_+38 |
| `w375775766` | behind the yellow brick house | outbuilding | #9a3b2e / #3a3b3d | guessed: not seen from any street; red with a dark roof, as Diö's outbuildings |
| `w375775767` | behind the yellow brick house | outbuilding | #9a3b2e / #3a3b3d | guessed: as above |
| `w375775786` | behind the yellow brick house | outbuilding | #9a3b2e / #3a3b3d | guessed: as above |

### Guessed

- The buildings marked "guessed" (hidden by trees or behind other houses): colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- The gambrel roof of `w368690228` is drawn as a plain gable; balconies, decks, solar panels, fences and hedges are
  not drawn.
