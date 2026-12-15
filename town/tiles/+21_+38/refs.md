# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Växjövägen (pictures of May 2026). Looked at only, through the browser: nothing was
  downloaded, traced or committed (AGENTS.md §5). The flats by Åbogatan were seen from Växjövägen.

### Modelled

Where the notes taken in Street View say so, a line also gives the house's roof shape (hipped, or gabled where a
gable was seen), its chimney, a dormer and a balcony over the porch (\`house-details.ts\` draws them). Other houses keep
the roof OSM maps and details the building's id decides.

Every house in the tile has a line in `looks.ts`: its wall and roof colours as seen, its type (low, storey and a
half, two storeys) and its walls (boards, brick, render) where Street View shows them, and `plain` for the
outbuilding. The houses stay in the tile's merged mesh and keep their generated gardens, porches, chimneys and
downpipes. The guessed one gets colours only. The flats by Åbogatan get their colours only and stay flats.

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w1457567595` | by Växjövägen | storey and a half | #d9dcdb / #4a4644 | light grey boards, storey and a half with a balcony over the porch, dark tile roof |
| `w1457567606` | by Växjövägen | two storeys | #d8d2c4 / #3a3b3d | light beige brick, two storeys with a balcony, dark low hipped roof |
| `w1457567593` | by Växjövägen | storey and a half | #9a4a38 / #2e2f31 | red brick, storey and a half, black tile roof |
| `w1457567592` | by Växjövägen | low house | #9a4a38 / #2e2f31 | guessed: behind the red brick house: its red brick and black |
| `w368690235` | by Växjövägen | two storeys | #eeede8 / #8a4a36 | white render, two storeys, red-brown tile roof |
| `w368690233` | by Växjövägen | low house | #dcc27a / #5d6064 | far off: yellow, grey roof, behind trees |
| `w368690264` | by Växjövägen | outbuilding | #eeede8 / #5d6064 | far off: white outbuilding, grey roof |
| `w368690249` | by Växjövägen | storey and a half | #d6bd80 / #6b4a3a | yellow brick, storey and a half, brown tile roof |
| `w368690246` | by Växjövägen | low house | #eeede8 / #3a3533 | white render, dark brown tile roof |
| `w368690258` | by Åbogatan | flats, two storeys | #b8684a / #9a4f3a | orange-red brick flats, two storeys, red tile roof |

### Guessed

- The colours of the buildings marked "guessed" (behind other houses), from their neighbours; those marked "far off"
  were seen only small, between trees.
- Chimneys, porches and dormers: as the building's id makes them (`house-details.ts`), not as seen.

### Known gaps

- No balconies, fences or hedges beyond what the generated houses and gardens draw.
