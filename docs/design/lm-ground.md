# The ground from Lantmäteriet

Lane `core:lm-ground`. Status: the far ground, the line and the light ground between the towns have it
(`LM_AREAS` in `tools/pipeline/src/lm.ts`: `far`, `line`), and so do the villages, Liatorp, Diö and Älmhult.
Only Paradisbacken keeps the old ground (below).

## Why

All ground in the game comes from Copernicus GLO-30: a height every 30 m, of the surface (roofs and
tree crowns included), blurred. Lantmäteriet's *Markhöjdmodell* has the bare ground every metre, to
about 0.1 m. It is CC BY 4.0 and holds no personal data.

**Buildings and laser data** (Byggnad, Laserdata skog) come later, in pull requests of their own. The
owner has decided that they may be used, and how: into this repository goes only what we make of them, an
outline, what the building is for, its height, the shape of its roof, and trees. Never a property's name,
an owner, their own ids or any other field of theirs. Their files stay in `data/raw` on the machine that
works on them. The credit is the same.

**The credit**, wherever the game names its sources (the menu, the title screen, the corner of the
picture), from the first pull request that uses it: the product's name, © Lantmäteriet, that it has been
processed, and the licence: "Markhöjdmodell, Byggnad och Laserdata skog © Lantmäteriet, bearbetade, CC BY 4.0" (`apps/client/src/credits.ts`). Copernicus stays
named for as long as any area uses it.

## Getting it

`pnpm run fetch lm` (`tools/pipeline/src/fetch-lm.ts`, its rules in `lm.ts`, tested):

- The login is `LM_USER` and `LM_PASSWORD` in `server/.env` (git-ignored; the main checkout's does for
  every worktree). It is sent to `dl1.lantmateriet.se` over https and nowhere else, and never printed.
  `--dry-run` says what would be read and needs no login.
- Not the whole files (about 270 MB each, 42 of them): only the parts and the resolutions we need,
  a cell of 1 km at a time, into `data/raw/lm/dem/` (git-ignored).

  | | Where | Cells |
  |---|---|---|
  | every 2 m | the towns with 500 m round them, 150 m to each side of the railway | 133 |
  | every 8 m | the far blocks: all the land seen from inside the kommun | 2,581 |

  A tile has a height every 5 m and a far block every 50 m, so 1 m would be thrown away.
- `--fresh` reads again what is there already. `squares.json` keeps each square's checksum and the day
  it was measured.

## The switch

`LM_AREAS` names the areas that are built on the new ground: `far` (the far blocks, and so the light
ground between the towns), `line` (the railway between the towns), a town's key, `almhult`. An area
that isn't named is built on Copernicus as before, byte for byte. An area that is named never falls
back: where a cell is missing the build stops.

**Where two areas with different ground meet** (`ease.ts`): round a town that isn't switched, `far` and
`line` keep the old ground exactly as it was, 400 m outside the town's box (its tracks end there), and go
over to the new in the next 500 m, the ground and the rails over the same metres. So a town's tiles meet
the ground they always met.

**Lakes.** A lake has one level, and the two grounds have it metres apart: Möckeln lies at 136.38 m and
Copernicus has it at 134.0. So a lake that would lie on both kept the old ground whole, with its shores
150 m out, until the last town by it was switched. Since Älmhult went over, every town is on the new ground
and no lake is held.

A town on the new ground that such a lake reaches into keeps it there too (`loadDem`: its tiles are eased as
the far blocks round it are, and only where a held lake reaches into them, `reaches` in `ease.ts`). That was Diö
until Älmhult went over: its houses by Möckeln stood on the old ground, the rest of it on the new. The line round
such a town is smoothed as a town's (`build-line.ts`), as it was while the town was on the old ground, since on its
old part the line keeps the heights it had: else it steps where that part ends.

Stenbrohult's church stands by Möckeln with its height written down (`BASE` in
`town/sites/stenbrohult/church.ts`): on the new ground the land's mean in its pad is 143.09 m, 0.12 m from the
142.97 written, so it stays.

**Made hills keep the ground they were made on** (`hillShare` in `ease.ts`). A landform (Paradisbacken) was
shaped on Copernicus, smooth and level there, with its trails and its sledding. Lantmäteriet has the real
Paradishöjden under it (174 m, its top 90 m east of the made one's, its flanks 20 to 28°): added on top, the
made hill got 37° slopes and both trails ran uphill. So inside a hill's reach the ground is the old, plus the
hill, and over the next 40 m it goes over to the new (`loadDem`). The ground keeps the new ground's name (the
rail goes by it, `rail.ts`). A made hill on the real one's shape is a job of its own.

**Only the ground changes.** `--ground` makes heights anew on what is committed, so nothing that has changed
in OpenStreetMap since comes with it, and none of the region's raw OSM data is needed. With Copernicus it gives the
committed far blocks back byte for byte. In this order, each reads what the one before wrote:

```sh
cd tools/pipeline
node src/build-line.ts --ground
node src/build-far.ts --ground all
node src/build-lakes.ts
node src/build-far-roads.ts --bridges
node src/build-links.ts
```

## What the files said

`node src/ground-report.ts` (in `tools/pipeline`) prints these from the cells fetched.

- The server gives parts of files. All 2,788 cells took 7 minutes and 90 MB, and none has a hole in it.
- The files have pictures of 2, 4, 8, 16 and 32 m a pixel, smoothed, not picked: at the station 1 cm from
  the mean of the 1 m picture at 2 m, 5 cm at 8 m. Used as they are.
- **Bridges aren't in it**, neither roads' over the line nor the line's over a road: there the ground is the
  street below, up to 6.5 m under the rails. `bedProfile` in `rail.ts` fills such pits up to 60 m long.
- **The railway's bed is.** In the Olofström branch's level crossings the road stands 0.17 to 0.27 m over
  the bed beside it: the rail is laid 0.21 m over the bed (`RAIL_ABOVE_BED`).
- Lakes are flat, but **each square of 10 km has its own level for them**: Möckeln is 136.35 and 136.38 m west of
  x 3061 and 136.93 m east of it, a straight step of 0.55 m down its middle (no other lake differs by more than
  0.1 m). `lake-squares.ts` brings the water of such a lake to the level most of it has, out to the measured
  shore, in every area's ground; the land stays as measured.
- **Copernicus is off by metres, most where there is forest.** Lantmäteriet's ground minus the game's, under
  the tiles:

  | | middle | 90 % of it within |
  |---|---|---|
  | Älmhult | −2.8 m | −10.0 to +2.4 m |
  | Diö | −1.7 m | −10.7 to +2.9 m |
  | Liatorp | −2.5 m | −8.0 to −0.1 m |

- **At Älmhult's station the rails hardly move**: the bed on the main tracks is 141.9 to 142.3 m, so the top of the rail 142.1
  to 142.5, and the game has 142.2 to 142.5. Good news for everything that was read against it (next).
- Deep pits, quarries by the look of them, are there now: south of Lönsboda (some 60 m), west of it, and
  north-east of Älmhult. Copernicus had blurred them.

## The one thing to know about Älmhult

Heights in the middle of town weren't measured above the sea. They were read off pictures *against the
top of the rail*: Hallandsvägen's bridge, Köpmantunneln, the cycle tunnel, the station forecourt, the
footbridge. And the rail's own height (142.2 to 142.5 m at the station) is not measured either: it is
Copernicus, smoothed, plus 0.65 m (`ownProfile` in `rail.ts`). At the station it happens to be right to
about a decimetre (above); elsewhere in town it is up to some metres too high.

So when the real ground comes and the rails move by *d*, all of those must move by the same *d*, or the
bridge stands too high over the tracks. They have one common number now: `RAIL_TOP` in
`packages/protocol/src/railTop.ts`, the rail top at the station they were read against (142.3 m, `RAIL_TOP_READ`).
Each is written as it was read and goes through `onRail` (or `railAlong`, `railLine` for a list), which moves it by
`RAIL_TOP − RAIL_TOP_READ`: today nothing. Älmhult's switch sets `RAIL_TOP` to where its rail then is. And then each is compared with the real
ground where that can be seen (the ramps' feet, the street at both ends of the tunnel).

## Every height written down by hand

**Follows**: goes by the ground, nothing to do but look. **Moves with the rail**: see above.
**Breaks**: is wrong the moment its area is switched, and must be changed in the same pull request.
`apps/client/src/hall/floors.test.ts` finds most that break: landmarks, halls' floors by their doors, bangolfen's door and
room, indoor courts and tables outdoors must be within 0.3 m of where the ground has them. Shops' floors it doesn't know.

### The railway

| What | Where | How it goes |
|---|---|---|
| Rail profile | `tools/pipeline/src/rail.ts` | Follows. On Copernicus `ownProfile`: the lowest within 20 m, smoothed wide, plus 0.65 m. On measured ground `bedProfile`: the bed itself, bridges' pits filled, plus 0.21 m |
| The bank beside the track | `grade` in `rail.ts`, the light ground's copy in `lightWork.ts` | Follows. It builds a bank down to the ground; on real ground the bank is there already, so it only evens it out |
| Platforms' tops (rail + 0.5), the land beside them | `rail.ts`, `build.ts` | Follow the rail |
| `town/line.gen.json` | `build-line.ts` | Done. A town's tracks take the line's heights when it is built on it (`heights: line`), Älmhult's too on this ground, and at every point: between OpenStreetMap's own points the line follows its bed, up to 0.36 m off a straight line (`along.test.ts` holds the two to 5 cm). Switch the town, run `build-line.ts --ground`, then build the town again |
| Footbridge at the station: `DECK` 149.65, `PLATFORM1_Y`, `ISLAND_END_Y`, a stair's foot at 142.8 | `town/tiles/+0_+0/bridge-site.ts`, `footbridge.ts` | **Moves with the rail.** The commuters' routes and the lifts take their heights from it |

### Bridges and tunnels

| What | Where | How it goes |
|---|---|---|
| Hallandsvägen's bridge: road heights 141.6 to 151.5 | `HALLANDSBRON` in `packages/protocol/src/bridge.ts` | **Moves with the rail** from x 40 west. Its east ramp (x 70 to 160) was fitted to Copernicus's street, 0.9 m too high: now measured (149.3 to 150.05), as the road east of it lies level. The west end meets the street within 0.1 m |
| The cycle tunnel by the second roundabout, 138.0 to 142.2 | `UNDERPASS` in `bridge.ts` | **Moves with the rail**; its paths' upper ends must meet the real ground |
| Köpmantunneln: floor, cycle path, walls, stairs, footbridge, ceiling, 136.3 to 141.7 | `packages/protocol/src/tunnel.ts` | **Moves with the rail** under the tracks (x 15 to 65; the floor there within 0.3 m of the measured one). Its open ends, the tops of its banks beside them, the stairs' tops and the footbridge's ends were fitted to Copernicus's streets, 1 to 2 m too high: now measured, every metre across the street (the street the mean of its middle 3 m, a bank 12 to 18 m out, past its smeared wall) |
| Other bridges and underpasses in tiles | `tools/pipeline/src/grade.ts` | Follow: clearances over what they cross. A surface model has a bridge's deck in it, a ground model the land below: look at each |
| Bridges between the towns: deck heights `y`, `d` and the banks | `town/far/r*.json`, made by `build-far-roads.ts --bridges`; `town/far/decks.json` | Generated, but **stale** once `far`, `line` or the lakes change: run it again. `far-bridges.test.ts` fails until then |
| Moved lines (`line-fixes.ts`), medians, pavements and lamps (`hallandsvagen.ts`) | `tools/pipeline/src/` | No heights of their own |

### Ground set by hand

| What | Where | How it goes |
|---|---|---|
| Station forecourt, Knutsgatan under the bridge (`PLATFORM_TOP` 142.8) | `tools/pipeline/src/ground-fixes.ts` | **Moves with the rail.** Made because Copernicus smears them; the rail at the station moved 1 cm, so they stay. Fewer fixes is still the aim: on the new ground most are within a metre of it. A new one, Köpmantunneln's north bank under its footbridge, levels a retaining wall the 2 m grid makes a slope |
| Ikeagatan under the bridge, 140.3 | the same | Read against the deck over it, so **moves with the rail**; probably not needed on real ground |
| The bridge's ramps, the hollows down to the cycle tunnel | the same | Follow the bridge and the tunnel. The real ground has both banks: probably not needed |
| Paradisbacken, 30 m **added** to the ground | `LANDFORMS` in `packages/protocol/src/landforms.ts` | **Keeps the old ground** under it (above): its top, slopes and trails as they were, byte for byte |
| `pnpm apply-landforms` | `apply-landforms.ts` | Adds to heights already rounded: up to 1 cm from what a full build gives. Not a fault |
| The churchyard pads between the towns: Stenbrohult `BASE` 142.97 | `town/sites/stenbrohult/church.ts` | Checked when Möckeln went over: the land's mean is 0.12 m from it, it stays. Loshult's takes the land's mean: follows |

### Landmarks (seen from afar, so they can't ask for the ground)

All **break** with their town. Each must be its tile's ground at that place.

| Landmark | Height | Tile |
|---|---|---|
| Älmhult's water tower | 151.2, now 146.2 (its tile's pull request) | `+2_-1` |
| Stenbrohult's church | 142.97 | `town/sites/stenbrohult` |

### Buildings and rooms

A generated building stands on the highest ground along its walls (`base`), a hand-made one on the same
`b.base`: they follow. These have a floor of their own, written down above the sea, and **break** with
Älmhult (Diö's hall with Diö):

| What | Where |
|---|---|
| Bangolfen in Haganässkolan's cellar: floor 139.5, ceiling 142.6, ground at its door 144.7; the school's `BASE` 144 | `town/tiles/+4_+0/minigolf.ts`, `school.ts` |
| Handelsplatsen's shops, `FLOOR` 144.02 to 148.2 | `+4_+0` w1429059835; `+4_-1` w260624536; `+5_+0/row.ts`; `+5_-1` w1238810756, w1413571652, w1425028633, w508261737; `+6_+0` w1238810764, w508261733, w508261735, w698769036; `+6_-1` w260544413 |
| Pool table at Blackbird; pool and shuffleboard at Two Guys | **Follow**: each names its hall in `games.json` (`+0_+1`, `+1_+1`) and stands on its floor |
| Two Guys' street floor over the pavement, `FLOOR` | `pub.ts` in `+1_+1` |
| The table tennis table in the park, 146.93 | `games.json` in `+1_+0`, on the ground outdoors |
| Diö ishall's ice, 145.92 | `games.json` in `+20_+38`, and the drop outside its door, measured (`hall.ts`) |

Where a floor can be had from `base` it should be, so that it never has to be written again. A building
with a wide footprint also gets a higher `base` on real ground than on smooth: steps, ramps and doors
that were fitted to a small drop need a look (`stoop`, `steps`, the lifts).

### Games and tracks outdoors

All **follow**, but were tried on smooth ground only:

| What | What to look at |
|---|---|
| Disc golf (tees, baskets, throws fly over the drawn ground) | Each hole can still be played and its basket seen; the course's `clearings.ts` |
| Skateparks and the school rinks: a level slab over the highest ground under it | How high its edge then stands at the lowest corner |
| Courts for fotboll and innebandy | Real ground is level there, or nearly: should get better |
| Pulkabacken and the MTB trails | With Paradisbacken, above |
| The lit tracks (elljusspår), hiking trails | Have no heights of their own (x and z only) |
| Roads | Laid on the tile's ground; on real ground a road's own cutting and bank are there. Look for grass through asphalt where a 5 m step crosses a bank |
| Cars, buses, animals, townsfolk, bicycles | Go by the ground under them. The server has no heights |

### Water

| What | Where | How it goes |
|---|---|---|
| Lakes' levels | `town/lakes.gen.json`, `pnpm build-lakes` | Generated, **stale** once `far` or a town changes: run it again, and compare the list of lakes left out (spread over 0.5 m) |
| Streams | the client | Follow |

### Far blocks

`build-far.ts --ground` gives a block new ground and takes its big buildings up or down with it. A point of
the 50 m grid is the mean of the ground 20 m round it, so that a ditch doesn't count for a field.

### Tests and tools with heights in them

| What | How it goes |
|---|---|
| `ground-fixes.test.ts` (142.8 and the ground by it) | Changes with the fixes |
| `far-bridges.test.ts`, `seams.test.ts`, `townLakes.test.ts`, `sites.test.ts`, `busroads.test.ts` | Go by the committed data: they find what was forgotten |
| Player positions in `server/tests/` | Made up; nothing to do |
| `tools/scripts/browser-targets.ts` | Wants a level run up (3 m) at a tree, a lamp and a wall in `+0_+0`: may have to pick others |

## The order

One pull request each, each with pictures before and after from the same spots and a table of how far
the ground moved.

1. Download, switch, list. Done.
2. **The far ground, the line and the light ground between the towns** (`far`, `line`), and the credit. Done.
   Then the houses that are missing in Liatorp, which don't wait for the ground.
3. **Liatorp, then Diö**, one at a time, with their landmarks and Diö's ice. Liatorp is done: its ground fell
   2.5 m (the middle; 90 % between −8.0 and −0.1 m), and its houses with it, 2.0 m (−5.7 to −0.3). Where they fell
   most, Copernicus had them on knolls of its own under the trees and gardens, 2 to 3 m of plinth over a level
   street; on Lantmäteriet's ground they stand on the street's level. On the open bed of the railway the two
   grounds were 0.5 m apart. Diö is done but for its shore by Möckeln, which keeps the old ground until Älmhult
   goes over (above): its ground fell 7.0 m where it fell most (5 %), its houses 0.4 m in the middle and 3.6 m
   where they fell most; the line east of it 3.4 m, onto its bed through the forest. A town new to the region (Eneryda,
   Virestad, Häradsbäck, Delary, Hallaryd, Göteryd, Pjätteryd) stands on Lantmäteriet's ground from the start (`eneryda`, `virestad`, `haradsback`,
   `delary`, `hallaryd`, `goteryd`, `pjatteryd` in `LM_AREAS`).
4. **Älmhult's heights against one number**: no change in the game, only so that they can move together. Done (`railTop.ts`).
5. **Älmhult**. Done. Its ground fell 2.7 m (the middle; 90 % between −10.0 and +2.4 m), most under the trees, where a
   surface model has the crowns, and its buildings 2.1 m (−6.9 to +0.1). 250 of its 3,997 buildings show more than
   1.5 m of wall under the floor that didn't: the range of the measured ground along their walls, where it slopes.
   The rail at the station moved 1 cm where the heights were read against it, so `RAIL_TOP` stays; the ends of the
   bridge and Köpmantunneln that met Copernicus's streets were measured anew, Paradisbacken keeps its ground. The
   floors written by hand in the tiles are changed in their tiles' own pull requests: before this one where they can
   follow the building or the ground (Two Guys, Blackbird, the food stall), right after it where they are numbers (the
   water tower, Handelsplatsen's shops, Two Guys' street floor, the table tennis table, the island platform under the
   footbridge, the school and bangolfen; Diö's ice hall, whose ground by Möckeln came with this). `main` isn't deployed between them.
6. **Eneryda's and Liatorp's rails** at the line's heights at every point, as Älmhult's and Diö's are: rails up to 0.73 m
   (Eneryda) and 0.22 m (Liatorp) off the trains' line before, within 0.05 m now. No building moved.
7. **Even streets** (`road-bed.ts`). A tile reads the ground every 5 m, and by a street a point can be a kerb, a ditch or a verge,
   so streets came out wavy along their edges. Now the ground under a street takes the height of its middle, smoothed some
   10 m to either side, level across. The street at most **0.3 m** from what was measured; the ground beside it, within 5 m
   of its edge, at most **0.6 m** (a ditch right by a street gets that much shallower), but 0.3 m by walls, tracks and water.
   Untouched: ramps, bridges and tunnels, the ground fixes, what is within 5 m of a hand-made building (`building.tsx`), the
   area's edge, forest tracks and paths. Never raised over a house's floor; no building's base moves. The rails' bed is graded
   after it, so a level crossing goes by the rails.

**How an area is checked**: `pnpm build-tile` for its tiles; the difference in ground per tile (mean,
largest, where); steps between neighbours (`seams.test.ts`); no building with more than 1.5 m of wall
showing under its floor that hadn't before; every row above for that area; `pnpm check:browser`; a walk
through it.
