# References

## Houses (`buildings/<id>/building.tsx`, `house.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Linnévägen, Åviksgatan and Ågatan (pictures of May 2026, Linnévägen 3 of September 2023).
  Looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5). The eastern end
  of Åviksgatan has no Street View: its houses were seen from Ågatan, or guessed.

### Modelled

Every building in the tile has a `buildings/<id>/building.tsx` built with `house.ts` (copied from `-7_-5`):
the generated massing (walls with windows, the door on the wall facing the nearest street, the generated
roof) in the colours seen, with corner boards, a darker plinth and a chimney (none on sheds, garages,
outbuildings and the barn).

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w1448251023` | Linnévägen, by Växjövägen | old outbuilding | #d9dad6 / #8c4733 | grey-white boards, red tile roof, on the bank above the road |
| `w1448250993` | Linnévägen 13 | storey and a half | #8e2b20 / #3a3433 | falu red boards, white trim, glazed porch, dark roof |
| `w1448251010` | Linnévägen 6 | villa, two storeys | #d4d6d3 / #a8493a | light grey boards, red sheet-metal roof with cross gables, white balcony |
| `w375764544` | Linnévägen 11 | storey and a half | #c8c3b4 / #3b3a3a | light grey-beige boards, white trim, dark tile roof |
| `w375764565` | Linnévägen 11 | shed | #8e2b20 / #2f2f31 | far off: falu red, behind the house |
| `w375764560` | Linnévägen 11 | shed | #8e2b20 / #2f2f31 | guessed: behind the houses: like the red shed beside it |
| `w375764566` | Linnévägen 9 | two storeys | #d9b24f / #4a4b4d | yellow boards, white balcony over the porch, low dark roof |
| `w1448251013` | Linnévägen 4 | storey and a half | #eeede8 / #3a3b3e | white boards, dark tile roof with solar panels, behind a tall hedge |
| `w1448251014` | Linnévägen 4 | house | #eeede8 / #3a3b3e | guessed: behind Linnévägen 4: like it |
| `w375764564` | Linnévägen | outbuilding | #d9b24f / #4a4b4d | far off: small yellow building at the end of the drive |
| `w375764556` | Linnévägen | storey and a half | #eeede8 / #a9533a | white render, red tile roof |
| `w1448251012` | Linnévägen 2 | outbuilding | #ecebe6 / #2f3034 | guessed: down the drive behind Linnévägen 2: like it |
| `w1448251001` | Linnévägen 2 | storey and a half | #ecebe6 / #2f3034 | white boards, black roof, grey dormer, porch |
| `w375764568` | Linnévägen | one-storey villa | #e3dccb / #5b3a2e | pale render, brown tile roof, deep porch with columns |
| `w375764549` | Linnévägen | garage | #dedad0 / #6b6b6b | pale render, beside the villa |
| `w375764571` | Linnévägen 3 | storey and a half | #9a4a35 / #3b3b3d | red brick, dark tile roof, porch with a balcony |
| `w375764557` | Åviksgatan 2 | two storeys | #8e2b20 / #2f2f31 | falu red boards, white trim, black roof |
| `w375764570` | Åviksgatan 2 | barn | #7d2a1f / #5b5d5f | falu red boards, grey corrugated roof, big wooden doors |
| `w375764551` | Åviksgatan 2 | outbuilding | #8e2b20 / #2f2f31 | falu red boards, black roof |
| `w375764558` | Åviksgatan | two storeys | #e8e8e4 / #3f4042 | far off: white render, dark low roof; seen from Ågatan |
| `w1448250994` | Ågatan 10 | storey and a half | #ddd5c2 / #4a4b4e | cream render, glazed bay, dark roof |
| `w375764546` | Åviksgatan | shed | #e8e8e4 / #3f4042 | guessed: no Street View on this end of Åviksgatan: like its neighbour |
| `w375764563` | Åviksgatan | house | #e8e8e4 / #3f4042 | guessed: no Street View on this end of Åviksgatan: like its neighbour |

### Guessed

- The colours of the buildings marked "guessed" (behind other houses, or on the end of Åviksgatan that has no
  Street View), from their neighbours; those marked "far off" were seen only small or from another street.
- Chimney positions.

### Known gaps

- Storeys: the pipeline gives every building here one level (3.6 m) but Linnévägen 6 (two). Street View shows
  two full storeys at Linnévägen 9, Åviksgatan 2 and the white house on Åviksgatan (`w375764558`), and a storey
  and a half at most of the others. The massing is kept as generated; the fix belongs in the pipeline (claim note).
- No dormers, porches, balconies, bay windows, fences or hedges beyond what the generated facade draws. Linnévägen 6's
  cross gables and Linnévägen 3's brick are only colours.
