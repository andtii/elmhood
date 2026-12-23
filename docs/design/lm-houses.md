# Houses OSM lacks, from Lantmäteriet

In Liatorp OpenStreetMap has drawn only 65 of some 530 buildings: whole streets were empty. In Älmhult the houses are there, but not some 1,280
of their garages and sheds, and a few dozen houses. Lantmäteriet's Byggnad has them all. This adds those OSM lacks and leaves
OSM's own buildings alone, hand-made ones included.

| What | Where |
|---|---|
| Fetching Byggnad for Älmhults kommun (`pnpm run fetch lm-houses`, with the login in `server/.env`) | `tools/pipeline/src/fetch-lm-houses.ts`, to `data/raw/lm/byggnad/` (ignored by git) |
| Which ones OSM lacks, their outline, kind and id (pure, tested) | `tools/pipeline/src/lm-houses.ts` |
| Writing a town's `town/areas/<key>/houses.gen.json` (`pnpm build-lm-houses Liatorp`), Älmhult's `town/houses.gen.json` | `tools/pipeline/src/build-lm-houses.ts` |
| Those a tile in Älmhult draws by hand already (a canopy, a water tower), which are left out | `tools/pipeline/src/hand-drawn.ts` |
| Adding them to the town's tiles, among OSM's buildings | `tools/pipeline/src/build.ts` |

## What is in this repository

An outline to the decimetre, in our own metres; what the building is, in OSM's words (`garage`, `detached`, …); and
an id made of where it stands (`lm<x>_<z>`, the middle of its box in decimetres). Never a property's name, an owner,
their ids or any other field: `build-lm-houses.ts` reads three columns only, and a test holds the committed files
to these three fields. The raw files stay on the machine that fetched them. The credit on the screen
(`apps/client/src/credits.ts`) names it: "Markhöjdmodell, Byggnad och Laserdata skog © Lantmäteriet,
bearbetade, CC BY 4.0".

## Which ones

- At most 12 % of it lies in an OSM building: a house OSM has drawn a metre or two off is the same house, a shed
  that touches one is not.
- Not one that OSM has drawn metres off: an OSM building that stands where Lantmäteriet has none, with one of
  theirs of much the same size right beside it (middles within 6 m), is that one.
- At least 6 m², inside the town's box.
- Not on a street or a track. OSM's street and their house then disagree about a place, and a car would drive
  through the house. A drive or a path may end in one: that is its garage, its door.
- Not one a tile draws by hand (`HAND_DRAWN`). A line there that matches none of theirs any more stops the build.
- What stands over the pumps of a petrol station is a `roof`, open below.

Heights, storeys and roofs are what the game gives an OSM building of the same kind that says nothing about itself.
In Älmhult they are measured, below; the region's towns wait for their laser squares.

## Adding a town

```sh
pnpm run fetch --area Diö osm && pnpm run fetch lm-houses
pnpm build-lm-houses Diö
pnpm build-tile --area Diö
pnpm run fetch --area Diö places && pnpm build-places --area Diö
pnpm build-streets --area Diö        # after the places: it paves before their doors
```

`build-places` moves shops and schools into buildings that weren't there, `build-streets` gives the new garages
their parked cars. When somebody draws one of these houses in OSM, running the same again drops ours.

A town that was built before its houses came keeps its street lamps where they stand: they don't come nearer for a shed or
a garage alone (`LIT_BEFORE` in `build.ts`: Älmhult and Diö). A village new to the map gets them by all its buildings.

## Älmhult

The same, with its roofs measured.

```sh
pnpm build-lm-houses Älmhult && pnpm build-tile
pnpm build-lm-roofs --theirs && pnpm build-tile     # only for new ones: the laser's roofs of those not measured yet
pnpm build-streets --all
```

`--theirs` measures only Lantmäteriet's, on tiles that have no measured roof for them yet: which way a ridge runs is told by
the outline's box, which turns with a measured roof. An outbuilding under 70 m² with walls over 4.5 m is a tree over it and is
not believed.

## Roofs as measured (Älmhult)

OpenStreetMap says nothing about most houses' height or roof, so they all got the same 3.6 m walls and a guessed roof.
Lantmäteriet's Laserdata Nedladdning, skog has points on the roofs themselves.

| What | Where |
|---|---|
| Finding a roof in the points (pure, tested): a flat, a gabled or a hipped one of every slope, along or across the outline's largest rectangle, the one most of the points lie on | `tools/pipeline/src/lm-roofs.ts` (`shiftOf`, `measureRoof`) |
| Reading the points, measuring, writing `town/roofs.gen.json` and putting it on the tiles: `pnpm build-lm-roofs` (about three minutes) | `tools/pipeline/src/build-lm-roofs.ts` |
| Putting them on a building (`withRoof`): its walls' height, its roof, which way the ridge runs, `heightSource: 'laser'` | `lm-roofs.ts`, used by `build.ts` too, so a tile built anew has them |

- **What is in the repository**: by OSM id the walls' top, the roof's height, its shape and whether the ridge runs across.
  Of an L (which can be cut two ways) also the middle of the part the main roof lies over (`main`), where that isn't the outline's largest
  rectangle: only where at least ten of a hundred more of its points lie on the roof, more of them in all, and ten of a hundred more of the whole
  house's on all its roofs as they are then drawn (a low wing may fit well, and the house be wrong for it),
  and hardly any of them over its ridge: the main roof is the highest.
  Where the largest part says nothing, another is taken by the same rules if most of the whole house's points lie on its roofs too; else the house stays unmeasured. `cutRects` begins with that part,
  so the house near and far and what is solid of it follow. `pnpm build-lm-roofs --mains` asks this alone of tiles that have their roofs, and leaves every other as it stands.
  No points. The files (`data/raw/laserdata-skog/*.copc.laz`, or `LM_LASER=<folder>`) stay on the Mac.
- **What beats what**: a height mapped in OSM, then the laser, then storeys mapped in OSM, then the type's default. A line in
  `looks.ts` is what somebody has seen, and beats the laser for the roof's shape and which way its ridge runs. **How high** it is the laser
  knows better than an eye: `eaves` is where the gutter hangs over the ground in front (one sees that right to a decimetre or two), and the
  ridge stays where it was measured. The laser's "top of the walls" lies higher than a seen gutter, as the slope goes on out over
  the wall, by up to a metre in life. A `roofHeight` beside `eaves` puts the ridge by eye: only where the laser has
  nothing or is wrong (a dormer or an extension taken for the roof), and `refs.md` says so.
- **Where no roof fits most of the points** (a house of many parts, large dormers, a branch over it) the likeliest is taken (`likeliestRoof`, from 50 m²): of
  all the flat and gabled roofs the game can draw on that outline, wings and all, the one that lies nearest the points on the whole, only when it lies clearly
  nearer than the house as it is drawn without, no farther than 0.75 m off, and no tree is over it. Such a roof is marked `about`. Its height is right
  within some decimetres, its shape a likeness. Tried on every fifth of the houses that are measured (439 it had an answer for): its ridge lay 0.16 m off the
  measured one on the average, the default 1.8 m; 0.5 m worse than the default at one ridge and 13 eaves. Those are easier than the ones it is for.
- **A house whose eaves and ridge have been seen** (`eaves` with `roofHeight`, or a flat roof, in `looks.ts`) because the laser said nothing keeps them: `--rest` measures none of those.
- **What isn't measured after that** keeps its default: a black roof gives few points back, a tree may stand over it. A guess is never written as a measurement. A hand-made building keeps the block it was
  made on; one that only gives the generated house its colours (`buildHouse`) is measured.
- OSM's outlines lie a metre or so beside the roofs (drawn from pictures taken at a slant). The measuring looks for the step. The houses
  themselves are moved to where they stand only on the tiles that have been through "Where the houses stand", below; elsewhere they stay where OSM has them.
- **The laser's files**: `pnpm run fetch lm-laser` (with the login in `server/.env`) fetches the 2.5 km squares Älmhult's buildings stand in, of each the newest
  flight, and leaves those that are there. After a new square: `pnpm build-lm-roofs --rest` measures only the buildings without a roof, and leaves every other as it stands.
- To measure anew the tiles must be without the old measurements (`withRoof` leaves a measured house alone): build them
  first, or take them as they were before.

## Where the houses stand (Älmhult, tile by tile)

OSM's houses lie some 1.4 m (the median) beside where they stand, its streets hardly at all (0.7 m, all the same way): so some rows stood
with their doors on the asphalt. The laser's points say where each roof is, and the house is moved there; its outline keeps its shape.

| What | Where |
|---|---|
| Where a roof lies, who moves with whom, how far (pure, tested); moving the outlines with what ends at them (drives, paths, hedges, fences, doors) | `tools/pipeline/src/house-offsets.ts` (`roofAt`, `middled` with where Lantmäteriet has the same house (`liesOff` in `lm-houses.ts`), `offsets`, `moveHouses`) |
| Measuring, `node src/build-house-offsets.ts <tile> …` in `tools/pipeline` (a tile takes a minute or two): writes `town/house-offsets.gen.json` and lists those that could not go all the way, and why | `build-house-offsets.ts`; the laser's points: `laser-hits.ts` |
| Every reader of the map gets the houses moved | `loadOsm` in `osm.ts` |

- **The streets decide.** Lanes are measured against the asphalt the laser saw (`STREETS`), and a house is moved so that it is right by its street.
- **Two measurements**: where Lantmäteriet has the same house (an outline as large and of the same shape, `liesOff`), it goes by the middle of the laser's answer and theirs. The two differ by some
  decimetres, the same way within a street and another way in the next, and nothing says which is right. A house only one of them has gets half of what they differ by round it, so that a street stays a street.
- **Houses that touch move as one**, by the largest one's fit. A weak fit, or one more than 2 m from its neighbours', takes their median; but a sure fit (`SURE`) is believed whatever its neighbours do, as in a street drawn wrong one house may be drawn right. Under 0.5 m nothing moves; nothing goes farther than 3 m. No house goes into a street, its pavement (2 m), a path or another house.
- **No house lands in** a street, a path or another house deeper than the map has it: it goes three quarters, half or a quarter of the way, or stays.
- What is made by hand stays, and Lantmäteriet's own outlines too, which lie right.
- After it: `pnpm build-tile <tile>`, `pnpm build-streets`. A street that was eased off a house (`off-houses.ts`) straightens a little: the road graph has that at the next build of the whole town.
