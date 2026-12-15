# References

## Houses (`looks.ts`)

### Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Riskullavägen (pictures of May 2026 and September 2023) and Växjövägen (May 2026,
  September 2023), looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5).

### Modelled

The houses and outbuildings by Riskullavägen have a line in `looks.ts`: wall and roof colours as seen, and where
Street View shows them their type (low, storey and a half), walls (boards, brick, render), roof shape, chimney,
dormers facing the street and what is over the front door. `plain` marks sheds and garages. They stay in the tile's
merged mesh and keep their generated gardens and downpipes.

| Building | Where | Kind | Wall / roof | Seen |
|---|---|---|---|---|
| `w375807426` | Växjövägen / Riskullavägen | storey and a half | #ecece6 / #3c3d3f | white boards, a wall gable over the door, black tile roof, chimney, a porch with a railing |
| `w375807416` | Riskullavägen | storey and a half | #9a3b2e / #3a3b3d | falu red boards, white trim, a wall gable, chimney, a long glazed veranda |
| `w375807485` | Riskullavägen 3 | low house | #d9cc95 / #4a3c36 | pale yellow brick, its gable to the street (OSM had a hipped roof), brown tile roof, chimney |
| `w375807417` | Riskullavägen | storey and a half | #ecebe5 / #8a4a36 | white, red-brown tile roof, chimney |
| `w1457567604` | Riskullavägen | shed | #ecebe5 / #3a3b3d | small white shed, dark roof |
| `w375807443` | Riskullavägen | garage | #ecece8 / #9a9c9a | white garage, grey corrugated roof |
| `w375807412` | Riskullavägen 6 | storey and a half | #d6b872 / #3a3b3d | yellow brick below, dark boards in the gable, dark roof, its gable to the street |
| `w375807465` | Riskullavägen | house | #e9e8e2 / #3a3b3d | far off: white, dark roof, behind trees |
| `w375807430` | Riskullavägen | storey and a half | #ecebe6 / #3a3b3d | white render, dark tile roof, chimney, steps to the door |
| `w375807473` | Riskullavägen | storey and a half | #ecece8 / #3a3b3d | white boards, its gable to the street, dark roof |
| `w375807475` | Riskullavägen 9 | low house | #e8e9e6 / #4e4642 | white boards on a high base, dark brown tile roof, chimney, steps with a railing |
| `w375807469` | Riskullavägen | storey and a half | #e6e6e2 / #3a3b3d | white render, dark roof with a dormer, steps with a railing |
| `w375807447` | Riskullavägen | house | #e6e6e2 / #3a3b3d | guessed: behind trees; the white houses' colours |
| `w375807453` | Riskullavägen 9 | garage | #e8e9e6 / #4e4642 | guessed: the low white house's colours |
| `w375807402` | Riskullavägen | outbuilding | #4a3a32 / #3a3b3d | far off: dark boards, dark roof |
| `w1457567596` | Riskullavägen | shed | #ecebe5 / #3a3b3d | guessed: as the white shed by it |
| `w375807404`, `w375807432` | Riskullavägen | sheds | #9a3b2e / #3a3b3d | guessed: as the falu red house by them |
| `w375807422` | Riskullavägen | garage | #ecebe6 / #3a3b3d | guessed: as the white rendered house by it |
| `w375807477` | Riskullavägen | outbuilding | #e9e8e2 / #3a3b3d | guessed: as the white house by it |

### Not modelled

- Diö skola and the buildings round it west of Växjövägen (`w375777559`, `w375777563`, `w375777564`, `w375777566`,
  `w375777567`, `w375777569`, `w375777571`, `w375777572`, `w375777574`, `w1457567597`, `w1457567601`,
  `w1457567602`, `w1457567603`, `w1457567608`, `w1457567614`): Street View runs only along Växjövägen, and the woods
  hide them, so they stay as generated.

### Guessed

- The buildings marked "guessed": colours from their neighbours, no shape.
- Where a line gives no chimney, dormers or porch, the building's id decides them (`house-details.ts`).

### Known gaps

- Glazed verandas, balconies, fences and hedges are not drawn; the falu red house's veranda is a flat porch roof.
