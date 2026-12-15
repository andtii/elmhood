# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Gamlegårdsvägen (pictures of May 2026), looked at only, through the browser: nothing was
  downloaded, traced or committed (AGENTS.md §5).

### Modelled

The houses Street View shows, and those next to them, have a line in `looks.ts`: wall and roof colours as seen, and
where it shows them their type, walls, roof shape, chimney and dormers facing the street. `plain` marks carports and
sheds.

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w402644503` | low house | #efefeb / #b0503a | white render, red hipped tile roof with solar panels, chimney |
| `w402644498` | outbuilding | #efefeb / #b0503a | a white carport under a red hipped roof |
| `w402644497` | low house | #efefeb / #3a3b3d | white, a dark grey roof with solar panels |
| `w402644478` | storey and a half | #ecebe6 / #6a6c6e | white boards, grey roof, a gabled dormer to the street |
| `w402644501` | storey and a half | #4a3a30 / #a8442e | dark brown boards, white windows, red tile roof, a big gable to the street, chimney |
| `w402644480` | outbuilding | #4a3a30 / #3a3b3d | a dark brown shed with a dark roof |
| `w402644504` | two storeys | #6e6f6c / #3a3b3d | grey brick over a garage dug into the slope, dark fascia |
| `w402644479` | low house | #8f8f88 / #4a4a48 | grey boards on a stone base, a low dark roof, a raised deck |
| `w402644484` | storey and a half | #e0e0da / #b0503a | light grey boards, a steep red tile roof |
| `w402644485` | outbuilding | #4a3a30 / #3a3b3d | guessed: a small shed, the brown outbuildings' colours |
| `w402644481` | house | #ecebe6 / #3a3b3d | guessed: behind trees; a dark roof glimpsed |
| `w402644500` | house | #efefeb / #3a3b3d | guessed: behind a hedge; the white houses by it |

### Not modelled

- `w1448247799`, `w1448247805`, `w1448247827`, `w402644483`, `w402644488`, `w402644492`, `w402644493`, `w402644495`, `w402644499`: by Flottarevägen, Båtvägen and the lower end
  of Gamlegårdsvägen, behind trees or out of sight of Street View. They stay as generated.

### Guessed

- The buildings marked "guessed": colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- `w402644504` stands on a slope with its garage dug in under it; the game sets it on flat ground.
