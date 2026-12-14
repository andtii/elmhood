# References

## Houses (`buildings/<id>/building.tsx`, `house.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Skyttegatan, Svanströmsgatan, Isgatan, Växjövägen and the south end of Store Backegatan
  (pictures of September 2023 and May 2026). Looked at only, through the browser: nothing was downloaded, traced or
  committed (AGENTS.md §5). Sandgatan, Åbogatan and the north part of Store Backegatan have no Street View: their
  houses were seen from the streets round them, or guessed.

### Modelled

Every house in the tile has a `buildings/<id>/building.tsx` built with `house.ts` (copied from `-7_-5`): the
generated massing (walls with windows, the door on the wall facing the nearest street, the generated roof) in the
colours seen, with corner boards, a darker plinth and a chimney (none on sheds, garages, outbuildings and barns).
Diö ishall has its own (`buildings/w368690259/refs.md`).

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w1450111549` | Skyttegatan 7 | storey and a half | #eeede8 / #9a4a36 | white boards, red tile roof with a cross gable |
| `w1450111568` | Skyttegatan 4 | storey and a half | #e2bf55 / #2f3032 | yellow boards, white trim and balcony, black tile roof |
| `w1450111590` | Skyttegatan 4 | garage | #eeede8 / #6c6e70 | far off: white double garage behind the yellow house |
| `w1450111609` | Skyttegatan | storey and a half | #eeede8 / #2f3032 | white render, black tile roof, porch steps to the street |
| `w1450111562` | Skyttegatan | low house | #9a4a38 / #9c4a36 | far off: red brick, red tile roof, behind the hedge |
| `w1450111556` | Skyttegatan 2 | storey and a half | #4b5560 / #2b2c2e | dark blue-grey boards, white trim, black roof |
| `w1450111545` | Skyttegatan | storey and a half | #4b5560 / #2b2c2e | far off: dark grey boards, white trim, black roof, chimney |
| `w1450111576` | Skyttegatan 2 | garage | #3d3f42 / #2b2c2e | far off: dark garage at the end of the drive |
| `w1450111574` | Skyttegatan | two storeys | #aebfd0 / #a24a36 | light blue boards, white trim and balcony, red tile roof |
| `w1450111618` | Skyttegatan | storey and a half | #4b5560 / #2b2c2e | dark blue-grey boards, white trim, black roof |
| `w1450111567` | Svanströmsgatan | storey and a half | #e3c35c / #9c4a36 | yellow boards, white trim, balcony over the porch, red tile roof |
| `w1450111584` | Svanströmsgatan | shed | #7a4b33 / #3a3433 | far off: brown-red wooden shed beside the yellow house |
| `w1450111580` | Svanströmsgatan | storey and a half | #f0efea / #2f3032 | white, white balcony, black tile roof |
| `w1450111625` | Svanströmsgatan | house | #f0efea / #2f3032 | guessed: behind the white house: like it |
| `w1450111598` | Svanströmsgatan | shed | #8e2b20 / #2f2f31 | guessed: small shed in the gardens: falu red like the others |
| `w1450111550` | Svanströmsgatan 8 | storey and a half | #e3c35c / #3a3b3e | far off: yellow boards, white trim, dark roof |
| `w1450111564` | Sandgatan | storey and a half | #eeede8 / #9c4a36 | far off: white, red tile roof, behind the trees |
| `w1457567615` | Sandgatan, by Växjövägen | two storeys | #ddd8c8 / #5a5b5d | light beige render, low grey roof |
| `w1450111586` | Svanströmsgatan, by Isgatan | storey and a half | #b9c2c8 / #3f4144 | light blue-grey boards, white trim, dark grey roof |
| `w1450111583` | Isgatan | low house | #eeede8 / #3a3b3e | far off: white boards, dark roof |
| `w1450111532` | Isgatan | outbuilding | #8e2b20 / #3a3433 | far off: falu red outbuilding, dark roof |
| `w1450111543` | Isgatan | outbuilding | #8e2b20 / #3a3433 | far off: falu red outbuilding behind the grey house |
| `w1450111573` | Svanströmsgatan 21 | outbuilding | #2e2a28 / #2b2c2e | long low dark brown-black wooden building |
| `w1450111591` | Svanströmsgatan 21 | two storeys | #5a3e33 / #2b2c2e | brown brick and dark brown boards, black roof, balcony |
| `w1457567607` | Växjövägen 331 | storey and a half | #f0efea / #2b2c2e | white boards, black tile roof, cross gable with a balcony |
| `w1457567613` | Växjövägen | low house | #f0efea / #2b2c2e | white, low black roof, behind the hedge |
| `w1457567617` | Växjövägen 316 | storey and a half | #d4d6d3 / #3a3b3e | far off: light grey, behind the trees |
| `w368690244` | Växjövägen | storey and a half | #d4d6d3 / #3a3b3e | guessed: behind the trees: like its neighbour |
| `w1450111603` | Store Backegatan 6 | low house | #e3c35c / #3a3b3e | far off: yellow boards, low dark roof |
| `w1450111629` | Store Backegatan 6 | shed | #8d9194 / #5a5b5d | far off: grey shed by the road |
| `w1450111544` | Store Backegatan | shed | #e3c35c / #3a3b3e | guessed: behind the yellow house: like it |
| `w1450111559` | Store Backegatan 4 | storey and a half | #8e2b20 / #2b2c2e | falu red boards, white trim, black roof with solar panels, balcony |
| `w1450111535` | Store Backegatan 4 | shed | #8e2b20 / #2b2c2e | guessed: behind the red house: like it |
| `w368690230` | Svanströmsgatan 18 | flats, two storeys | #c9a46e / #a24a36 | buff brick, white balconies, red tile roof |
| `w368690263` | Svanströmsgatan 20 | barn | #8e2b20 / #9a9c9e | falu red boards, white corners, grey sheet roof |
| `w368690251` | Svanströmsgatan 20 | storey and a half | #dedfdb / #2f3236 | light grey boards, black mansard roof with a dormer |
| `w368690255` | Svanströmsgatan, by Åbogatan | flats, two storeys | #b8684a / #a24a36 | orange-red brick, red balconies, red tile roof |
| `w368690242` | Svanströmsgatan | two storeys | #e8ddb5 / #3a3433 | pale yellow render, dark roof |
| `w368690231` | Åbogatan | barn | #8e2b20 / #5a5b5d | far off: falu red barn, dark roof |

### Guessed

- The colours of the buildings marked "guessed" (behind other houses, in the gardens), from their neighbours; those
  marked "far off" were seen only small, between trees, or from another street.
- Chimney positions.

### Known gaps

- Storeys: the pipeline gives every house here one level (3.6 m). Street View shows two full storeys at Skyttegatan's
  light blue house (`w1450111574`), Svanströmsgatan 21 (`w1450111591`) and the pale yellow house by Svanströmsgatan 20
  (`w368690242`), and a storey and a half at most of the others; the brick flats on Svanströmsgatan 18 (`w368690230`)
  and by Åbogatan (`w368690255`) are two storeys. The massing is kept as generated; the fix belongs in the pipeline
  (claim note).
- No dormers, porches, balconies, mansard roofs, fences or hedges beyond what the generated facade draws.
  Svanströmsgatan 20's mansard roof and the flats' balconies are only colours.
