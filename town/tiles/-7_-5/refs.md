# Hökstigen

## Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Hökstigen (the newest Street View along Hökstigen). Looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5). The imagery is old and low-resolution, so colours are approximate.

## Modelled

Every house within about 35 m of Hökstigen has a `buildings/<id>/building.tsx` built with the town-kit's `buildHouse`:

- the generated massing: walls with windows, the front door on the wall facing the street, and the gabled or hipped roof;
- wall and roof colours from Street View where a house could be seen, otherwise like its neighbours;
- white corner boards, a darker plinth and a chimney (not on outbuildings).

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1156948446` | house | #8e2b20 / #2f2f31 | guessed (like its neighbours) |
| `w1156948448` | house | #8e2b20 / #2f2f31 | falu red boards |
| `w1156948449` | house | #5f6b74 / #38393b | grey-blue stained boards |
| `w1156948450` | house | #8e2b20 / #2f2f31 | falu red boards, black roof |
| `w1156948451` | house | #8d968f / #3e4042 | grey-green boards, one and a half storeys |
| `w1156948452` | house | #f0efea / #46494c | guessed (like its neighbours) |
| `w1156948453` | house | #5f6b74 / #38393b | guessed (like its neighbours) |
| `w1156948454` | house | #f0efea / #46494c | white, with a white garage |
| `w1156948455` | house | #8e2b20 / #2f2f31 | guessed (like its neighbours) |
| `w1156948456` | house | #8e2b20 / #2f2f31 | falu red boards, dark roof |
| `w1156948457` | house | #f0efea / #46494c | guessed (like its neighbours) |
| `w1156948458` | house | #8d968f / #3e4042 | guessed (like its neighbours) |

## Guessed

- The colours of the houses marked "guessed". Trees and hedges hide most of them.
- Chimney positions.

## Known gaps

- No garages, carports, porches, dormers or window shutters beyond what the generated facade draws.
- Fences and hedges along the street aren't modelled.
