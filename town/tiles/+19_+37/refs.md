# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Skyttegatan, Store Backegatan, Åspromenaden and Växjövägen (pictures of September 2023 and
  May 2026). Looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5). One
  house on Skyttegatan is blurred in Street View; it and the houses behind others were guessed.

### Modelled

Where the notes taken in Street View say so, a line also gives the house's roof shape (hipped, or gabled where a
gable was seen), its chimney, a dormer and a balcony over the porch (\`house-details.ts\` draws them). Other houses keep
the roof OSM maps and details the building's id decides.

Every house in the tile has a line in `looks.ts`: its wall and roof colours as seen, its type (low, storey and a
half, two storeys) and its walls (boards, brick, render) where Street View shows them, and `plain` for sheds,
garages and outbuildings. The houses stay in the tile's merged mesh and keep their generated gardens, porches,
chimneys and downpipes. The guessed ones get colours only.

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w1448251026` | by Skyttegatan | low house | #9a4a38 / #2e2f31 | red brick, white trim, black tile roof |
| `w1448251005` | by Skyttegatan | two storeys | #eeede8 / #5d6064 | white boards, two storeys, grey tile roof, glazed veranda |
| `w1448251024` | by Skyttegatan | outbuilding | #9a4a38 / #2e2f31 | far off: red brick, black roof, behind |
| `w1448719594` | by Skyttegatan | low house | #9a4a38 / #2e2f31 | red brick, black roof with solar panels |
| `w1448719592` | by Skyttegatan | low house | #e6e4de / #6f6e6b | white, grey concrete tile roof, glazed veranda |
| `w1448250997` | by Skyttegatan | low house | #d9bd7a / #2e2f31 | yellow brick, black tile roof |
| `w1448251015` | by Skyttegatan | low house | #8e2f26 / #2e2f31 | falu red boards, white trim, black tile roof, garage |
| `w1448251027` | by Skyttegatan | low house | #d1b87c / #4a3a33 | far off: yellow brick, dark brown hipped roof |
| `w1448251007` | by Skyttegatan | low house | #8e2f26 / #5d6064 | far off: falu red boards, grey roof, long and low |
| `w1450111589` | by Skyttegatan | storey and a half | #e8e3d2 / #5d6064 | cream render, storey and a half with a dormer, grey tile roof |
| `w1450111558` | by Skyttegatan | low house | #8e2f26 / #2e2f31 | far off: falu red boards, black roof (garage) |
| `w1448251018` | by Skyttegatan | low house | #9a4a38 / #a4553e | red brick, red tile hipped roof |
| `w1450111621` | by Skyttegatan | storey and a half | #ece6d2 / #2e2f31 | cream render, storey and a half with a gable bay, black tile roof |
| `w1450111607` | by Skyttegatan | low house | #e2dcc6 / #6a6c6e | guessed: behind the gambrel building: neighbours' cream and grey |
| `w1450111536` | by Skyttegatan | garage | #eeede8 / #5d6064 | white boards, gambrel roof, garage doors |
| `w1450111585` | by Skyttegatan | storey and a half | #c7c9c4 / #4a3a33 | light grey boards, storey and a half, dark brown roof |
| `w1448250999` | by Skyttegatan | low house | #e9e8e2 / #2e2f31 | white brick, black tile hipped roof, chimney |
| `w1450111552` | by Skyttegatan | low house | #d6c08e / #6b4a3a | ochre boards, brown tile roof |
| `w1450111571` | by Skyttegatan | low house | #dcc27a / #9a4f3a | yellow render, red-brown tile roof, wooden deck |
| `w1450111551` | by Skyttegatan | storey and a half | #eeede8 / #2e2f31 | white boards, storey and a half with a dormer, black roof |
| `w1450111561` | by Skyttegatan | low house | #7d8c99 / #5d6064 | grey-blue boards, white trim, grey roof |
| `w1450111612` | by Skyttegatan | low house | #e6e4de / #3a3b3d | guessed: blurred in Street View: the street's white and dark |
| `w1448719595` | by Store Backegatan | low house | #e2e3e0 / #2e2f31 | light grey boards, dark grey gable, white garage, black tile roof |
| `w1448251020` | by Store Backegatan | low house | #d6bd80 / #8a4a36 | yellow brick, red-brown tile hipped roof |
| `w1448719590` | by Store Backegatan | low house | #9a4a38 / #8a4a36 | far off: red brick, red tile roof |
| `w1450111538` | by Store Backegatan | low house | #9a4a38 / #3a3b3d | red brick, dark grey tile roof, bay window |
| `w1450111542` | by Store Backegatan | low house | #d8dadb / #5b524b | light grey render, white garage, grey-brown hipped roof |
| `w1450111563` | by Store Backegatan | low house | #9a4a38 / #2e2f31 | red brick, white trim, black tile roof |
| `w1450111593` | by Store Backegatan | low house | #d9c38c / #6b5a4a | far off: yellow brick, brown roof |
| `w1450111546` | by Store Backegatan | low house | #eeede8 / #2e2f31 | white boards, black tile hipped roof, wooden deck |
| `w1450111541` | by Store Backegatan | storey and a half | #9a4a38 / #2e2f31 | red brick, storey and a half, white trim, black tile roof |
| `w1450111599` | by Store Backegatan | low house | #efefec / #2a2b2d | white render, black roof with solar panels |
| `w1450111596` | by Store Backegatan | low house | #c9cbc8 / #5d6064 | far off: light grey, grey roof |
| `w1450111597` | by Åspromenaden | low house | #2f3b35 / #2e2f31 | dark green boards, white windows and porch, black tile roof |
| `w1450111548` | by Åspromenaden | low house | #9a4a38 / #2e2f31 | red brick, blue-grey gable boards, black roof |
| `w1450111627` | by Åspromenaden | low house | #eeede8 / #2e2f31 | white boards, black tile roof |
| `w1450111628` | by Åspromenaden | low house | #eeede8 / #2e2f31 | guessed: behind the dark green house: the neighbours' white and black |
| `w1448719596` | by Åspromenaden | low house | #d6bd80 / #5d6064 | yellow brick, white gable boards, grey roof |
| `w1448719589` | by Åspromenaden | garage | #eeede8 / #6a6c6e | white garage, grey roof |
| `w1450111616` | by Åspromenaden | low house | #eeede8 / #2e2f31 | white, dark blue-grey gable boards, black tile roof |
| `w1450111569` | by Åspromenaden | low house | #8d9396 / #2e2f31 | grey boards, red brick end, white windows, black tile roof |
| `w1450111554` | by Åspromenaden | low house | #eeede8 / #2e2f31 | white boards over a dark plinth, black tile roof |
| `w1450111539` | by Växjövägen | storey and a half | #d2d4d1 / #2e2f31 | light grey vertical boards, white trim and porch, storey and a half, black roof |
| `w1450111624` | by Växjövägen | low house | #cfd3d4 / #5d6064 | far off: light grey, grey roof, behind a stone wall |
| `w1448251000` | by Växjövägen | low house | #d2d4d1 / #2e2f31 | guessed: behind the orchard on Växjövägen: the neighbour's grey and black |
| `w1448251033` | by Skyttegatan | outbuilding | #9a4a38 / #2e2f31 | guessed: behind trees on Skyttegatan: the street's red brick and black |
| `w1450111566` | by Store Backegatan | shed | #8e2f26 / #2e2f31 | guessed: a small shed behind Store Backegatan: falu red, black roof |

### Guessed

- The colours of the buildings marked "guessed" (blurred in Street View, behind other houses or trees), from their
  neighbours; those marked "far off" were seen only small, between trees, or from another street.
- Chimneys, porches and dormers: as the building's id makes them (`house-details.ts`), not as seen.

### Known gaps

- No verandas, solar panels, fences or hedges beyond what the generated houses and gardens draw.
