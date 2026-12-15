# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Skogslyckevägen, Sockertoppsvägen and Gränsvägen (pictures of May 2026), looked at
  only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

### Modelled

Every building in the tile has a line in `looks.ts`: wall and roof colours as seen, and where Street View shows
them their type (low, storey and a half), walls (boards, brick, render), roof shape, chimney, dormers facing the
street and what is over the front door. `plain` marks garages and carports. OSM maps several of these 1970s
villas with a flat or hipped roof; the lines give the roofs seen (gabled for most, hipped for three).

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1448065158` | low house | #c9c8c2 / #2a2b2d | light grey brick, black tile roof hipped over the garage end, brown garage door |
| `w1448065182` | low house | #7d8a80 / #3a3b3d | grey-green boards, white trim, dark roof, chimney, a carport under a flat roof (OSM had a hip) |
| `w1448065196` | low house | #6e4a3c / #2e2f31 | brown brick and dark boards, a low black roof |
| `w1448065187` | low house | #7a5a44 / #3a3b3d | brown-stained boards on a yellow brick base, dark roof |
| `w1448065160` | low house | #8e4a38 / #5a4038 | red brick, white base, low brown tile roof hipped at both ends, white garage door (OSM had it flat) |
| `w1448065156` | outbuilding | #ecece8 / #5a4038 | white garage wall |
| `w1448065190` | low house | #8a4c3c / #4a4c4e | red-brown brick, dark brown boards in the gable, dark grey roof, chimney (OSM had it flat) |
| `w1448065181` | storey and a half | #2f3236 / #2e2f31 | black boards, white trim, a gable in the roof to the street, brick chimney, white garage under the same roof (OSM had a hip) |
| `w1448065173` | low house | #9a3a2e / #5a4038 | falu red boards, yellow brick base, brown tile roof, chimney, carport (OSM had a hip) |
| `w1448065186` | storey and a half | #e6e6e2 / #2e2f31 | light grey boards, black roof, chimney, steps with a railing (OSM had a hip) |
| `w1448065180` | outbuilding | #2f3133 / #2e2f31 | black carport and store |
| `w1448065155` | low house | #2f3133 / #2e2f31 | black boards, black roof, behind its carport |
| `w1448065184` | low house | #d6be82 / #2e2f31 | yellow brick, dark brown boards in the gable, black roof, two chimneys |
| `w1448065170` | outbuilding | #4a3a32 / #2e2f31 | dark brown garage on yellow brick |
| `w1448065191` | outbuilding | #4a3a32 / #2e2f31 | seen far off: dark brown garage |
| `w1448065178` | low house | #d6be82 / #2e2f31 | yellow brick, dark brown boards, black roof, chimney (OSM had it flat) |
| `w1448065167` | storey and a half | #e4e4e0 / #2e2f31 | white brick, black tile roof, two chimneys, a dormer to the street (OSM had it flat) |
| `w1448065171` | storey and a half | #eeeeea / #2e2f31 | white, black boards in the gable, black roof (OSM had a hip) |
| `w1448065192` | low house | #8e4a38 / #2e2f31 | red brick, black hipped roof, brick chimney |
| `w1448065199` | house | #e4e4e0 / #2e2f31 | guessed: not seen from the street; the white houses by it |
| `w1448065195` | house | #e4e4e0 / #2e2f31 | guessed: too far off; the white houses by it |
| `w1448065161` | house | #8e4a38 / #2e2f31 | guessed: not seen; the red brick houses by it |

### Guessed

- The buildings marked "guessed": colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- Many houses here are brick below and dark boards in the gables: one wall colour can't show both, so the line
  has the one most of the front shows. Carports and hedges are not drawn.
