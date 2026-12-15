# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Kantarellvägen, Champinjonvägen and Riskullavägen (pictures of May 2026 and September
  2023), looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

### Modelled

Every house, garage and shed by the three streets has a line in `looks.ts`: wall and roof colours as seen, and
where Street View shows them their type (low, storey and a half), walls (boards, brick, render), roof shape,
chimney, dormers facing the street (none where the roof has only roof windows) and what is over the front door.
`plain` marks garages, carports and sheds. They stay in the tile's merged mesh and keep their generated gardens and
downpipes. Two houses OSM maps with a hipped roof (`w375807483`, `w375807484`) have gables, as seen.

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w375807474` | Kantarellvägen | storey and a half | #4b3b33 / #3e3433 | dark brown boards, white brick gable, roof windows, dark brown tile roof, steps with a railing |
| `w375807464` | Kantarellvägen | outbuilding | #4b3b33 / #3e3433 | guessed: its house's dark brown and roof |
| `w375807470` | Kantarellvägen | storey and a half | #4f5a5a / #3a3b3d | dark grey-green boards, white brick below, dark tile roof, chimney |
| `w375807449` | Kantarellvägen | outbuilding | #4f5a5a / #3a3b3d | garage in dark grey-green boards |
| `w375807483` | Kantarellvägen | storey and a half | #3f4b5c / #3a3b3d | dark blue-grey boards, white trim, gabled wings (OSM had a hip), garage under the same roof |
| `w375807461` | Kantarellvägen | storey and a half | #8f5444 / #3a3b3d | red-brown brick, black boards above, roof windows, chimney, steps with a railing |
| `w375807448` | Kantarellvägen | outbuilding | #2f3133 / #3a3b3d | black garage |
| `w375807451` | Kantarellvägen | storey and a half | #c9ccc8 / #3a3b3d | light grey boards, a balcony in the gable, chimney, gabled porch with a white railing |
| `w375807472` | Kantarellvägen | outbuilding | #c9ccc8 / #3a3b3d | guessed: its house's light grey |
| `w375807479` | Kantarellvägen | storey and a half | #2f3236 / #3a3b3d | black boards, white brick below, roof windows, chimney |
| `w375807455` | Kantarellvägen | outbuilding | #2f3236 / #3a3b3d | guessed: its house's black |
| `w375807478` | Kantarellvägen | low house | #eeeeea / #3a3b3d | white, dark roof |
| `w375807436` | Kantarellvägen | outbuilding | #2f3133 / #3a3b3d | black carport |
| `w375807466` | Kantarellvägen | storey and a half | #2f3236 / #2e2f31 | black boards on a white brick base, black tile roof, steps |
| `w375807458` | Kantarellvägen | outbuilding | #2f3236 / #2e2f31 | guessed: its house's black |
| `w375807481` | Kantarellvägen | storey and a half | #9a5a46 / #5a4a40 | red-brown brick, roof windows, brown tile roof, white garage door in the wing |
| `w375807467` | Kantarellvägen | outbuilding | #9a5a46 / #5a4a40 | guessed: its house's brick |
| `w375807450` | Kantarellvägen | outbuilding | #eeeeea / #3a3b3d | guessed: white, as the houses by it |
| `w375807407` | Champinjonvägen | low house | #e0ddd6 / #3e3a38 | light brick, dark boards in the gable, dark tile roof, chimney, a small gabled roof at the door |
| `w375807427` | Champinjonvägen | outbuilding | #4a3a32 / #3a3b3d | dark brown carport |
| `w375807445` | Champinjonvägen | outbuilding | #2f3133 / #3a3b3d | black shed |
| `w375807409` | Champinjonvägen | storey and a half | #d4bd7a / #3a3b3d | yellow brick, grey boards in the gable, black roof, steel chimney |
| `w375807411` | Champinjonvägen | outbuilding | #ecece8 / #6a6c6e | white shed, grey roof |
| `w375807429` | Champinjonvägen | outbuilding | #ecece8 / #6a6c6e | guessed: as the white shed by it |
| `w375807484` | Champinjonvägen | storey and a half | #d6bd78 / #2f3133 | yellow brick, a black board band, black tile roof, a roof window, black garage under the same roof (OSM had a hip) |
| `w375807476` | Champinjonvägen | storey and a half | #eeeeea / #4a3e3a | white, dark brown tile roof, white garage in the wing, a flat roof on posts at the door |
| `w375807460` | Champinjonvägen | low house | #e2e2de / #2e2f31 | light grey, low black tile roof, two chimneys |
| `w375807433` | Champinjonvägen | outbuilding | #8a8c8a / #3a3b3d | grey boarded garage |
| `w375807440` | Champinjonvägen | low house | #e6e3da / #4a4c4e | off-white, pale yellow boards in the gable, dark grey roof, chimney |
| `w375807468` | Riskullavägen | low house | #dcdad4 / #4a3e38 | light grey brick, dark brown tile roof, steps with a railing |
| `w375807452` | Riskullavägen | outbuilding | #dcdad4 / #4a3e38 | guessed: its house's brick |
| `w375807480` | Riskullavägen | storey and a half | #a43c30 / #5a4840 | falu red boards, white trim, a roof window, brown tile roof, brick chimney, steps with a railing |
| `w375807456` | Riskullavägen | outbuilding | #a43c30 / #5a4840 | falu red garage |
| `w375807482` | Riskullavägen | low house | #d8c070 / #4a4c4e | yellow, dark grey roof |
| `w375807459` | Riskullavägen | low house | #d8c070 / #4a4c4e | yellow, dark grey roof |
| `w375807471` | Riskullavägen | outbuilding | #d8c070 / #4a4c4e | guessed: as the yellow houses by it |
| `w375807431` | Riskullavägen | house | #d8c070 / #4a4c4e | guessed: blurred in Street View; the yellow houses' colours |

### Not modelled

- `w375764559` and `w375764562`, south of Champinjonvägen: not seen from any street with Street View; they stay
  as generated.

### Guessed

- The buildings marked "guessed": colours from their house or neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- Most houses here are dark boards over a white or yellow brick base, or brick with dark boards in the gable: one
  wall colour can't show both, so the line has the one most of the front shows. Roof windows, balconies, fences and
  hedges are not drawn.
