# Tile +0_+0: references

## Glazed footbridge over the railway (`footbridge.ts`, `bridge-site.ts`, `bridge-parts.ts`, `lifts.ts`, drawn by `tile.tsx`)

Älmhult resecentrum's footbridge (glazed 2016) joins the station side (east) and the IKEA side
(west). It has stairs and lifts down to platform 1 (track 1), to the island platform (tracks 2
and 3) and to the IKEA side, and a stair down to the square by the station building's gable.

### Sources

- OSM, © OpenStreetMap contributors, ODbL:
  - the bridge way `w437879988`, from (17.1, −30.4) to (−35.4, −39.9)
  - the three lifts `n3501428745` (platform 1), `n13041009894` (island platform) and
    `n13052710049` (IKEA side)
  - the steps `w1183960111` (island, 38 steps), `w1183960112` (platform 1) and `w1183960113`
    (IKEA side)
  - the walkway at half height (`w1446700351`, `w1183960115`), the steps on to platform 1 and
    the Art Center, and the steps `w1446700353` down to the square
- Photos, looked at but not committed:
  - Wikimedia Commons "Station i Älmhult (1).jpg" (2026, CC BY 4.0): the station side. It shows
    the dark tiled block glazed at the top, and the open black steel flights by the station
    building's south gable.
  - Wikimedia Commons "X11 Krösatåg … februari 2020.jpg" (public domain), from platform 1. It
    shows:
    - the light grey galvanised truss, with verticals and big diagonals
    - the rounded silver roof edge, the downlights and the light strip under the deck
    - the glazed lift tower with steel cross braces on platform 1, its door facing south
  - Hammerglass / HMG Infra, Älmhult resecentrum
    (<https://www.hmginfra.se/sv/hammerglass-pa-almhults-resecentrum/>). It shows:
    - the lift towers' cross bracing, the point-fixed glass with stainless fittings
    - the timber ceiling on glulam beams, the stainless rails on the glass
    - the ticket machine, the white studded paving before the stairs
    - the covered island stair, and the board-marked concrete piers
- The project owner's earlier look at Street View (not downloaded, traced or committed): the
  covered stair on the IKEA side with a canopy at its foot, beside a steel-framed lift tower.
- Heights: platform tops from `tile.gen.json` (platform 1: 142.83; island: 142.74 / 142.88 at
  its OSM north end), rail tops from `town/rail.gen.json`.

### Modelled

- **The span:**
  - the walking surface is 149.65 (7.2 m over the highest ground at its ends) and 3.2 m wide
    between the glass
  - a galvanised truss with verticals at 4.55 m nodes and Warren diagonals, outside full-height
    glass panels of about 1.5 m on stainless point fixings
  - two stainless rails on the glass, a timber ceiling on glulam beams, downlights, a rounded
    aluminium roof edge, and a light strip under the deck edge
  - the downlights glow after dark, and lamps light the floor (`addLamps`)
  - board-marked concrete piers with steel crossheads; the island's pier stands west of the
    lift's door
- **Three lift towers**, north of the deck at the OSM nodes. Each has:
  - a light steel frame with crossed braces storey by storey, and glass all round
  - a machine room on top, and a stainless portal with a lit call button at each door
  - a glazed, roofed passage from the deck to its top door
  - at the bottom, its door facing south: platform 1 (142.83), the island platform, and a paved
    pad on the IKEA side (141.95)
  - the lift layer runs the cars and doors (`lifts.ts`; car 1.4 × 2.1 m, door 1.0 × 2.1 m)
- **The island platform** runs on north under the bridge to its lift: from where OSM's platform
  ends to z −39.6. It has the same edge lines and white line, and its top follows the OSM end's
  heights.
- **Stairs**, each laid out as real steps (risers of at most about 17 cm, at most 14 to a flight,
  landings between flights); you walk on a smooth ramp along the nosings:
  - **Platform 1 and the square:** an open black steel flight from the deck down to a steel
    walkway at half height. From there, open steel flights lead on south towards platform 1 and
    the Art Center, and a covered stair (glass balustrade, glass canopy) leads north to the
    square. Its foot now leaves 2.5 m of paving to the station building's gable, opening east;
    before, it ended against the wall.
  - **Island:** a 2.4 m wide covered stair with glass balustrades, three flights, down onto the
    island.
  - **IKEA side:** a landing, then a long covered stair west.
- White studded paving before every stair head and lift door. Hanging dark-blue signs, readable
  from both ways: "Spår 1 · Centrum", "Spår 2 och 3", "Västra sidan · IKEA", "Hiss". A ticket
  machine by the station-side stair.
- **The dark tiled block** between the steel flights and the gable: 60 cm tiles, a glazed top
  storey and a flat roof.
- **Collision:** everything you walk on or into is in one trimesh: the decks, the stairs'
  ramps, the glass, the balustrades, the towers' walls (doorways left open), the piers and the
  island platform's extension. A headless test walked every route (`paths`: platform1, square,
  island, west) down and back up, walking and running, with the real player body.

### Guessed

- Bay spacing, truss height (2.6 m), stair widths and flight layout, the walkway's length, and
  the lift cars' size: these fit OSM's lines and the photos' look, but nobody measured them.
- The tiled block's shape and what is inside it.
- How far north the island platform runs under the bridge: OSM's platform polygon ends short of
  the lift. A claim note asks for the pipeline to extend it.
- Where the piers stand.

### Known gaps

- A photo job of the station side (the tiled block, the walkway and the stairs to platform 1)
  and of the IKEA side would settle the flights and landings.
- No lift interiors beyond what the lift layer draws.

## Street furniture (`props.ts`, pieces in `furniture.ts`)

### Sources

- **Google Street View, S:a Torggatan 3 looking south (May 2026)**, used for the Harabas front.
- **Google Street View, Norra Torggatan 3 looking north (May 2026)**, used for the Tidsbutiken front.

Both were looked at only, through the browser. Nothing was downloaded, traced or committed.

### Modelled

- **Harabas (w378370287):**
  - three low grey concrete planters with clipped shrubs, round the café terrace at the east end;
  - two taller planters flanking the café window;
  - a beige A-board at the east corner.
- **Tidsbutiken (w378370302):** the white A-board east of the shop windows.
- **Café tables:** a black bistro table with two chairs on each terrace. At Harabas it stands between the low planters and the tall ones. At Tidsbutiken it stands in front of the second shop window.

### Known gaps

- The terraces are only as full as Street View shows them on the day it was taken.
- The bicycles parked along the hedge by Stationsplan are not modelled. They stand in a loose row, and bike hoops at a guessed position would be wrong.

## Kurragömma's sign on Stortorget (`kurragomma.ts`, its board in `games.json`)

Not a real thing in town: a sign made for the game, where kurragömma (hide and seek) is started,
as the disc golf course has its information board. It stands on the grass by the sandpit, north
of the path across the square (112.5, −63.5), facing south to the path, clear of the trees (the
birch at 108.9, −59.2 is 6 m off), the pavilion (5 m) and every spot the browser check walks to.
The board in `games.json` is 1.5 m in front of it, where a jump to the game lands.

- Painted board on two posts, 2.2 m wide, with the name, a little picture (a tree, a child
  peeking out from behind it, a lamp post to count at) and "Göm dig, leta, lek här!".
- The names are on the tile's sign sheet (no draw call of its own); the posts and the board are in
  the tile's one collider.
