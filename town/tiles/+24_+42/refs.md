# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Askvägen (pictures of May 2026), looked at only, through the browser: nothing was
  downloaded, traced or committed (AGENTS.md §5).

### Modelled

The houses Street View shows, and those next to them, have a line in `looks.ts`: wall and roof colours as seen, and
where it shows them their type, walls, roof shape, chimney and what is over the front door. `plain` marks carports
and stores. OSM maps `w1448247876` with a hipped roof; it has the gabled roof seen.

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1448247876` | low house | #d9a440 / #4a3a32 | ochre yellow boards, white trim, brown tile roof, two chimneys, a white gabled porch (OSM had a hip) |
| `w1448247852` | low house | #8e2f26 / #4a4b4d | falu red boards, white trim, a grey roof with solar panels |
| `w1448247858` | storey and a half | #5f7fa6 / #4a3a32 | blue boards, white trim, brown tile roof, its gable to the street behind a carport |
| `w1448247888` | outbuilding | #c8c8c4 / #4a3a32 | a long carport and store, grey boards under a brown tile roof |
| `w1448247854` | house | #b8bcc0 / #a8442e | seen far off: grey, a red tile roof |
| `w1448247868` | house | #b8bcc0 / #6a3a2e | seen far off: grey boards, a brown roof, a carport |
| `w1448247893` | house | #5f7fa6 / #4a3a32 | guessed: the blue house by it |
| `w1448247877` | outbuilding | #c8c8c4 / #4a3a32 | guessed: the carports' colours |
| `w1448247839` | outbuilding | #b8bcc0 / #6a3a2e | guessed: the grey houses' colours |
| `w1448247833` | outbuilding | #b8bcc0 / #6a3a2e | guessed: the grey houses' colours |
| `w1448247811` | house | #d9a440 / #4a3a32 | guessed: behind the yellow house, its colours |

### Not modelled

- `w1448247826`, `w1448247845`, `w1448247846`, `w1448247857`, `w1448247865`, `w1448247894`: at the east end of Askvägen and by Norra
  Bergönsvägen, out of sight of the Street View on Askvägen. They stay as generated.

### Guessed

- The buildings marked "guessed": colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- Solar panels and the TV aerials on the roofs are not drawn.
