# The ground from Lantmäteriet

Lane `core:lm-ground`. Status: the download, the switch and this list are there; no area has the new
ground yet (`LM_AREAS` in `tools/pipeline/src/lm.ts` is empty), so nothing in the game has changed.

## Why

All ground in the game comes from Copernicus GLO-30: a height every 30 m, of the surface (roofs and
tree crowns included), blurred. Lantmäteriet's *Markhöjdmodell* has the bare ground every metre, to
about 0.1 m. It is CC BY 4.0 and holds no personal data. **Only its height grid is read.** Its break
lines (`breakgeometry`), the laser points and the buildings are other products, with terms of their
own: nothing of them, nor made from them, goes into this repository before Lantmäteriet has said yes.

**The credit**, wherever the game names its sources (the menu, the title screen, the corner of the
picture), from the first pull request that uses it: the product's name, © Lantmäteriet, that it has been
processed, and the licence: "Markhöjdmodell © Lantmäteriet, bearbetad, CC BY 4.0". Copernicus stays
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
  | every 2 m | the six towns with 500 m round them, 150 m to each side of the railway | 212 |
  | every 8 m | all the region's far blocks | 2,576 |

  A tile has a height every 5 m and a far block every 50 m, so 1 m would be thrown away.
- `--fresh` reads again what is there already. `squares.json` keeps each square's checksum and the day
  it was measured.

## The switch

`LM_AREAS` names the areas that are built on the new ground: `far` (the far blocks, and so the light
ground between the towns), `line` (the railway between the towns), a town's key, `almhult`. An area
that isn't named is built on Copernicus as before, byte for byte. An area that is named never falls
back: where a cell is missing the build stops.

**What is missing**: where two areas with different ground meet. A town tile's edge is eased into the
light ground over 20 m only (`stitchEdges`), which is right for the half metres it sees today. `far`
must ease into Copernicus over some 300 m round each town that isn't switched yet, and the line into
each such town's tracks over its `EASE` (500 m). That belongs to the pull request that switches `far`.

## The one thing to know about Älmhult

Heights in the middle of town weren't measured above the sea. They were read off pictures *against the
top of the rail*: Hallandsvägen's bridge, Köpmantunneln, the cycle tunnel, the station forecourt, the
footbridge. And the rail's own height (142.2 to 142.5 m at the station) is not measured either: it is
Copernicus, smoothed, plus 0.65 m (`ownProfile` in `rail.ts`).

So when the real ground comes and the rails move by *d*, all of those must move by the same *d*, or the
bridge stands too high over the tracks. Before Älmhult is switched they get one common number (the rail
top they were read against), which then changes in one place. And then each is compared with the real
ground where that can be seen (the ramps' feet, the street at both ends of the tunnel).

## Every height written down by hand

**Follows**: goes by the ground, nothing to do but look. **Moves with the rail**: see above.
**Breaks**: is wrong the moment its area is switched, and must be changed in the same pull request.

### The railway

| What | Where | How it goes |
|---|---|---|
| Rail profile | `tools/pipeline/src/rail.ts`, `ownProfile` | Follows, but its constants were set for Copernicus: the lowest ground within 20 m, smoothed over 150 or 400 m, **plus 0.65 m**. Real ground has the railway's own bank in it, with the ballast on top, so 0.65 is too much there, and the lowest within 20 m may be the ditch. To be measured at level crossings, where road and rail meet |
| The bank beside the track | `grade` in `rail.ts`, the light ground's copy in `lightWork.ts` | Follows. It builds a bank down to the ground; on real ground the bank is there already, so it only evens it out |
| Platforms' tops (rail + 0.5), the land beside them | `rail.ts`, `build.ts` | Follow the rail |
| `town/line.gen.json` | `build-line.ts` | Made anew with `line`. Must be made together with `far`, and agree with each town's tracks |
| Footbridge at the station: `DECK` 149.65, `PLATFORM1_Y`, `ISLAND_END_Y`, a stair's foot at 142.8 | `town/tiles/+0_+0/bridge-site.ts`, `footbridge.ts` | **Moves with the rail.** The commuters' routes and the lifts take their heights from it |

### Bridges and tunnels

| What | Where | How it goes |
|---|---|---|
| Hallandsvägen's bridge: road heights 141.6 to 151.5 | `HALLANDSBRON` in `packages/protocol/src/bridge.ts` | **Moves with the rail.** The ends of its ramps (x 160 and −362) must meet the real street |
| The cycle tunnel by the second roundabout, 138.0 to 142.2 | `UNDERPASS` in `bridge.ts` | **Moves with the rail**; its paths' upper ends must meet the real ground |
| Köpmantunneln: floor, cycle path, walls, stairs, footbridge, ceiling, 136.3 to 142.7 | `packages/protocol/src/tunnel.ts` | **Moves with the rail** (read against 141.8 there); both ends must meet the street |
| Other bridges and underpasses in tiles | `tools/pipeline/src/grade.ts` | Follow: clearances over what they cross. A surface model has a bridge's deck in it, a ground model the land below: look at each |
| Bridges between the towns: deck heights `y`, `d` and the banks | `town/far/r*.json`, made by `build-far-roads.ts --bridges`; `town/far/decks.json` | Generated, but **stale** once `far` or `line` changes: run it again. `far-bridges.test.ts` fails until then |
| Moved lines (`line-fixes.ts`), medians, pavements and lamps (`hallandsvagen.ts`) | `tools/pipeline/src/` | No heights of their own |

### Ground set by hand

| What | Where | How it goes |
|---|---|---|
| Station forecourt, Knutsgatan under the bridge (`PLATFORM_TOP` 142.8) | `tools/pipeline/src/ground-fixes.ts` | **Moves with the rail.** Made because Copernicus smears them: try each without its fix first. Fewer fixes is the aim |
| Ikeagatan under the bridge, 140.3 | the same | Probably not needed on real ground; else **breaks** |
| The bridge's ramps, the hollows down to the cycle tunnel | the same | Follow the bridge and the tunnel. The real ground has both banks: probably not needed |
| Paradisbacken, 30 m **added** to the ground | `LANDFORMS` in `packages/protocol/src/landforms.ts` | **Breaks**: the real hill, which Copernicus hardly has, comes on top of the made one. Set `h` so that the top stands where it does now, and check the steepest slope (under 18°, for bicycles) and the MTB trails (`mtb/trails.ts`), whose jumps go by the landform |
| `pnpm apply-landforms` | `apply-landforms.ts` | Adds to heights already rounded: up to 1 cm from what a full build gives. Not a fault |
| The churchyard pads between the towns: Stenbrohult `BASE` 142.97 | `town/sites/stenbrohult/church.ts` | **Breaks** with `far`. Loshult's takes the land's mean: follows |

### Landmarks (seen from afar, so they can't ask for the ground)

All **break** with their town. Each must be its tile's ground at that place.

| Landmark | Height | Tile |
|---|---|---|
| Älmhult's water tower | 151.2 | `+2_-1` |
| Örkeneds kyrka's tower, Lönsboda | 141.3 | `+45_-69` |
| Osby kyrka's tower | 76.7 | `-35_-76` |
| A mast, Osby | 79.65 | `-31_-74` |
| A mast, Osby | 85.67 | `-32_-67` |
| A tower, Osby | 96.28 | `-37_-74` |
| Stenbrohult's church | 142.97 | `town/sites/stenbrohult` |

### Buildings and rooms

A generated building stands on the highest ground along its walls (`base`), a hand-made one on the same
`b.base`: they follow. These have a floor of their own, written down above the sea, and **break** with
Älmhult (Diö's hall with Diö):

| What | Where |
|---|---|
| Bangolfen in Haganässkolan's cellar: floor 139.5, ceiling 142.6, ground at its door 144.7 | `town/tiles/+4_+0/minigolf.ts` |
| Handelsplatsen's shops, `FLOOR` 144.02 to 148.2 | `+4_+0` w1429059835; `+4_-1` w260624536; `+5_+0/row.ts`; `+5_-1` w1238810756, w1413571652, w1425028633, w508261737; `+6_+0` w1238810764, w508261733, w508261735, w698769036; `+6_-1` w260544413 |
| The food stall's `base`, 142.9 | `town/tiles/+1_+2/props.ts` (`AMIGOS`) |
| Pool table at Blackbird 144.85; pool and shuffleboard at Two Guys 142.39 | `games.json` in `+0_+1` and `+1_+1`: a floor over the sea, where the room itself goes by `base` |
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
| Lakes' levels | `town/lakes.gen.json`, `pnpm build-lakes` | Generated, **stale** once `far` or a town changes: run it again, and compare the list of lakes left out (spread over 0.5 m). How the ground model describes a lake's surface isn't known yet |
| Streams | the client | Follow |

### Far blocks

`build-far.ts --ground` gives a block new ground only where no big building moves more than 0.5 m
(`regroundFar`), so for the new ground **whole blocks are made**: that needs the region's raw OSM data
(`pnpm fetch-region`), and newer OSM data changes more than the ground. The ground is compared on its own
(below), and what else changed is listed in the pull request.

### Tests and tools with heights in them

| What | How it goes |
|---|---|
| `ground-fixes.test.ts` (142.8 and the ground by it) | Changes with the fixes |
| `far-bridges.test.ts`, `seams.test.ts`, `townLakes.test.ts`, `sites.test.ts`, `busroads.test.ts` | Go by the committed data: they find what was forgotten |
| Player positions in `server/tests/` | Made up; nothing to do |
| `tools/scripts/browser-targets.ts` | Wants a level run up (3 m) at a tree, a lamp and a wall in `+0_+0`: may have to pick others |

## To find out with the first files

Not known until the login is here, and each decides something above:

1. The server gives parts of files (if not, the step stops and says so: whole files are 11 to 12 GB).
2. The files' overviews have steps of 2 and 8 m, and are averages, not picked points: compared with an
   average of the 1 m picture over one cell. If picked: read 1 m and average here.
3. What it has at bridges (Hallandsvägen, the station), in Köpmantunneln and on lakes.
4. How far the rails' bank lies under the top of the rail (for the 0.65 m above).
5. How far Copernicus is off, as a map and in numbers, for each town.

## The order

One pull request each, each with pictures before and after from the same spots and a table of how far
the ground moved.

1. **This one**: download, switch, list.
2. **The far ground, the line and the light ground between the towns** (`far`, `line`): easing round the
   towns, Stenbrohult's pad, bridges and lakes made again. The credit in the game is in the
   same pull request (below).
3. **Diö, Liatorp, Killeberg, Lönsboda, Osby**, one at a time, with their landmarks and Diö's ice.
4. **Älmhult's heights against one number**: no change in the game, only so that they can move together.
5. **Älmhult**, tile by tile compared. A tile's height, building bases and everything in the tables
   above before and after; tiles that moved much are looked at in the game. Last, because most of what is
   made by hand is here.

**How an area is checked**: `pnpm build-tile` for its tiles; the difference in ground per tile (mean,
largest, where); steps between neighbours (`seams.test.ts`); no building with more than 1.5 m of wall
showing under its floor that hadn't before; every row above for that area; `pnpm check:browser`; a walk
through it.
