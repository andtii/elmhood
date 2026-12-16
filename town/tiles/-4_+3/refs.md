# Rådjursvägen

## Sources

- OSM footprints, as generated in `tile.gen.json`.
- Google Street View along Rådjursvägen (June 2011). Looked at only, through the browser: nothing was downloaded, traced or committed (AGENTS.md §5). The imagery is old and low-resolution, so colours are approximate.

## Modelled

Every house within about 35 m of Rådjursvägen has a `buildings/<id>/building.tsx` built with the town-kit's `buildHouse`:

- the generated massing: walls with windows, the front door on the wall facing the street, and the gabled or hipped roof;
- wall and roof colours from Street View where a house could be seen, otherwise like its neighbours;
- white corner boards, a darker plinth and a chimney (not on outbuildings).

| Building | Kind | Wall / roof | Seen |
|---|---|---|---|
| `w1149756619` | house | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756620` | house | #d9dbd8 / #55585b | guessed (like its neighbours) |
| `w1149756621` | house | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756622` | outbuilding | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756623` | house | #eeede7 / #4a4d50 | white with a dark grey tiled hipped roof |
| `w1149756624` | house | #8f9ea8 / #4a4d50 | blue-grey panels and a white garage door |
| `w1149756625` | house | #8f9ea8 / #4a4d50 | blue-grey panels |
| `w1149756627` | house | #e9dfb8 / #5a4d45 | guessed (like its neighbours) |
| `w1149756629` | house | #eeede7 / #4a4d50 | white with red doors and shutters |
| `w1149756630` | house | #eeede7 / #4a4d50 | white with dark window frames |
| `w1149756631` | house | #d9dbd8 / #55585b | guessed (like its neighbours) |
| `w1149756632` | house | #e9dfb8 / #5a4d45 | guessed (like its neighbours) |
| `w1149756633` | house | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756636` | outbuilding | #d9dbd8 / #55585b | guessed (like its neighbours) |
| `w1149756637` | house | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756638` | house | #d9dbd8 / #55585b | guessed (like its neighbours) |
| `w1149756639` | outbuilding | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756640` | outbuilding | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1149756641` | house | #eeede7 / #4a4d50 | guessed (like its neighbours) |
| `w1425233282` | house | #d9dbd8 / #55585b | guessed (like its neighbours) |

## Guessed

- The colours of the houses marked "guessed". Trees and hedges hide most of them.
- Chimney positions.

## Known gaps

- No garages, carports, porches, dormers or window shutters beyond what the generated facade draws.
- Fences and hedges along the street aren't modelled.
