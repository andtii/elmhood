# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Gästgivarevägen, Hasselvägen and Gamlegårdsvägen (pictures of May 2026), looked at only,
  through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

### Modelled

The houses Street View shows, and those next to them, have a line in `looks.ts`: wall and roof colours as seen, and
where it shows them their type, walls, roof shape, chimney and what is over the front door. Most are low terraced
houses of the same build, in yellow or light grey boards under red tile roofs; OSM maps three of them flat, and they
get the gabled roof seen. `plain` marks garages and sheds.

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1448247825` | low house | #e6d28a / #b0503a | yellow boards, white trim, red tile roof, a small roof hung over each door (OSM had it flat) |
| `w1448247838` | low house | #e4e4e0 / #b0503a | seen behind it: light grey boards, red tile roof (OSM had it flat) |
| `w1448247822` | low house | #d4d6d4 / #b0503a | seen from Gamlegårdsvägen: light grey boards, red tile roof, white garage doors |
| `w1448247832` | low house | #e4e4e0 / #b0503a | guessed: the light grey terraces by it |
| `w1448247901` | outbuilding | #eeeeea / #b0503a | a white row of garages under a red roof |
| `w1448247802` | house | #e2c46a / #a8442e | seen far off: yellow boards, red roof |
| `w1448247829` | house | #eeeeea / #3a3b3d | guessed: behind hedges, a white wall glimpsed |
| `w1448247842` | low house | #e2cf8e / #b0503a | yellow boards, red tile roof, low |
| `w1448247821` | low house | #cfd3d4 / #b0503a | light grey boards, red tile roof, garage doors in the gable |
| `w1448247870` | low house | #cfd3d4 / #b0503a | light grey boards, red tile roof, white doors in the gable |
| `w1448247853` | low house | #cfd3d4 / #b0503a | guessed: the light grey terraces by it |
| `w1448247836` | low house | #e2cf8e / #b0503a | yellow boards, red tile roof (OSM had it flat) |
| `w1448247885` | storey and a half | #cfd0cc / #3a3b3d | grey-white boards, a dark roof, a gable to the drive |
| `w1448247796` | house | #e2cf8e / #b0503a | guessed: the yellow house by it |
| `w1448247795` | outbuilding | #cfd3d4 / #b0503a | guessed: the light grey terraces' colours |
| `w402644491` | house | #e2cf8e / #4a4a48 | seen far off: yellow boards, a dark roof |

### Not modelled

- `w1448247800`, `w1448247808`, `w1448247841`, `w1448247843`, `w1448247860`, `w1448247872`, `w1448247875`, `w1448247883`, `w1448247884`, `w1448247887`, `w1448247890`, `w1448247891`, `w1448247902`, `w1448247904`, `w402644475`, `w402644490`, `w402644496`, `w402644502`: behind hedges and trees, or too far from
  any street with Street View to tell their colours. They stay as generated.

### Guessed

- The buildings marked "guessed": colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- The terraces are drawn as one long low house each; the doors, the small roofs over them and the gaps between the
  homes are not drawn one by one.
