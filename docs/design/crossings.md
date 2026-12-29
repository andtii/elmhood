# Level crossings (core area `crossings`)

Plan, 2026-12-15, measured on main 585bc803. Built so far: the rule, cars, how it looks and sounds, the freight on the branch (1, 2 and 3 below), buses of 4, and
the roads over the branch out in the country ("In the country").

Before this no train in the game used the Olofström branch, so at Skånevägen and väg 23 barriers would never have moved: in
4.5 hours of a sample day 0 trains there, 23 at each place on the main line. In reality it is a freight line with about
13 trains a day (Trafikverket's consultation paper). Decided: made-up freight trains on it, about 13 a day, nights too.

## Where

| Place | x, z | Tracks | Cars in the game | Buses | Trains |
|---|---|---|---|---|---|
| Skånevägen, and the path beside it | 33,786 (36,793) | 1 | yes, 40 km/h | 562, 31, 2 | the branch's, some 12 a day |
| Väg 23 (two one-way lanes) | 508,1739 and 511,1744 | 1 | yes, 70 km/h | none | the branch's, some 12 a day |
| Virdavägen, Liatorp | 8574,-12556 | 2 | yes, 40 | 129 | yes |
| Virestadsvägen, Eneryda | 12391,-17041 | 2 + siding | yes, 50 | none | yes |

| Väg 636, Fälhult | 1941,3780 | 1 | no | none | the branch's, some 12 a day |

The first four have a ground tile, Fälhult the light ground.

Gölshultsvägen (106,934) is crossed on foot alone: a cross on each side and gates to walk round, no lights and no barriers. So it is not
in `town/crossings.json` but in `RAIL_WALKS` (`tools/pipeline/src/street-fixes.ts`), and its crosses are among its tile's signs.

Not built:

- **Linnévägen in Diö (4953,-9183) and the road between Liatorp and Eneryda (10591,-14838) are not level crossings.**
  OSM has the railway on a bridge at both (ways 133539911, 309487651, 957659660, 957659663; 3.5 m headroom on
  Linnévägen). The pipeline knows no railway bridges: it levels the ground to the rail, so our road runs over the
  tracks. They need a bridge with the road under it, not barriers: a job of its own.
- Four more on the branch, 3 km and farther past the border (3990,6749; 4972,8213; 5148,8474; 5605,9001): the game has no
  ground and no road there.
- Forest roads over the branch that Trafikverket lists and the game draws no road for (2438,4552; 3261,5717).
- Fornövägen in Liatorp is none: the street ends 65 m from the track. The crossing there is Virdavägen's.
- The path at 6517,-10270 north of Diö: OSM draws it across both tracks with no crossing, bridge or tunnel tagged.
  Not known what is there; nothing is built.

## In the country

Where a road on the light ground meets the line at its height, it goes over the track. The crossings are found where the
cells are made (`apps/client/src/world/light/crossings.ts`, pure), not listed: 1569,3304, 1941,3780, 2607,4788 and
3675,6308, the last one 214 m outside the kommun, so scenery only.

- **The ground.** The bank and its ballast lay across the road, 0.4 m high. Now the ground under the road climbs to
  0.12 m under the rails' top (the road on it ends 6 cm under), by at most 8 %, and back down; the ground's grid is 5 m, so a metre of
  it can be steeper, up to 1 in 7. One walks and cycles over. No car in the game drives on these roads.
- **Between and beside the rails** lie concrete slabs level with them, with a groove inside each rail. They are solid.
  In the towns the rails are drawn in the asphalt (`railsIn`), as before. That these four have slabs is a guess.
- **The cross** is the towns' (`apps/client/src/crossings/post.ts`): one on the right of each way in, none on paths, without
  lights. Gölshult's are the same (`world/props/signs.ts`). A crossing that is in `town/crossings.json` gets its posts from there and none here.
- **Fälhult has lights and a bell but no barriers**, so it is in the list, with `barriers` `none` and `area` `country`: it
  closes by the same rule, is red and rings until the train has gone, and no town's cars look at it.
- Every level crossing on a town's tile has to be in `town/crossings.json`: `realCrossings.test.ts` holds it.

## The rule: when a crossing closes

One pure function in `packages/`, run by the server (cars) and by every client (barriers, lights, bell, buses,
people): `closings(crossing, trains, from, to)` gives a list of { warn, down, train in, train out, up }.

- **Trains.** Today only the client can say where a train is (`trains/plan.ts`, `trains/line.ts`). Their
  speed-and-time arithmetic moves to `packages/`, and the client's plans use it from there: one copy. The drawing
  geometry stays in the client. It uses only + - x / and sqrt already.
- **Distances.** Both sides need how far each crossing is along each way a train can take. They go in one small
  hand-kept file, `town/crossings.json`, with what each crossing has. No `*.gen.json` changes. A test compares every
  distance with the route the client really draws, so a rebuilt railway can't put it wrong unnoticed.
- **Known in time.** The server settles a train's times at least 75 s before it stops or leaves in Älmhult, trains coming
  down the line 14 minutes before, and those going out on it when they leave. Warning starts some 30 s before the train. A page asks every 30 s, so it has heard.
- **Test of the whole:** a sample day, every kind of train, both ways: the barriers are down before the drawn train is
  there, and don't rise while any part of it is on the road.
- Server and client don't send each other closings: nothing new on the wire for this.

Times, from Trafikverket's draft rules TRVINFRA-00304 v18:

Without barriers the light comes on as long before the train as with half ones (a guess).

| | Half barriers | Full barriers | Source |
|---|---|---|---|
| Red light and bell before a barrier moves | 5 s | 10 s | the draft |
| Barrier going down | 10 s | 10 s | **guess** |
| Down before the train is there | 10 s | 15 s | **guess** |
| Up again after the last car | 3 s, then 8 s to rise | same | **guess** |

If the next train would start a new warning within 10 s of the opening, it stays closed (the shortest gap in the
sample was 42 s). With these times a main-line crossing is closed for about 7 % of the time
in those sample hours (without the made-up branch trains).

## Trains on the branch

- A field of its own in `/trains`, so a page from before the change doesn't draw them on the main line.
- The tracks allow it: the branch leaves the main line and sidings 20 and 21 just south of the station (-69,463), so
  the route finder can take a train from the north through Älmhult and out on it.
- They run between Olofström's end of the line we have (11.7 km south, past the border) and a place 6.9 km north of
  Älmhult that no town sees (one of the main line's `FREIGHT_HIDDEN`). Northwards they cross the southbound track.
- They need room from the real trains only on those 6.9 km, where a train at 200 km/h gains 4 minutes on them. With
  the other freight trains' rule (7 minutes either side) hardly any ran by day: 0.1 an hour. Now some 13 on a working
  day, most by day and in the evening, and a quarter of that at weekends and in July: how few is a guess.
- 70 km/h all the way, as the branch allows; they are drawn as the others are. The branch has no wire, so a diesel
  pulls them: Green Cargo's green Td, a T44 done up (`apps/client/src/trains/cars/refs.md`). No Volvo name or mark on the wagons either.
- A real train that turns out to be late moves none that is under way: that one runs on (the main line's go out of
  sight; here they are on it for six minutes only). Hjälp says the freight trains' times are made up.

## Cars, buses, people

- **Cars** (`packages/traffic/src/sim.ts`): a closed crossing is a stop line, as a zebra crossing with someone at it
  is today: stop if one can brake gently, else drive on over. A car drives onto the track only when there is room for
  all of it on the other side (as for junctions). Waiting for a train is a reason of its own (`W_TRAIN`), which the
  deadlock breaker and the "stuck for 90 s" rule leave alone.
- **Buses** are computed from the timetable on each client, so they can't just stop. One that would reach a closed
  crossing is held at the line (behind the cars there: `docs/design/traffic.md`, "Buses") until it opens and then makes up the time, by the same function for everyone.
- **Townsfolk on foot and on bicycles** stop short of the barrier from the first red light and go on when it has risen over their
  heads, a moment apart; one past that place when the light comes on goes on over, with time to spare. Afterwards they
  make up the time. At Skånevägen they go over on the path; at the others only bicycles do, on the road. The commuters'
  ways to IKEA go over no crossing.
- **Nobody is caught on the track**: a test has cars and buses standing on it when the warning begins, and all get off
  before the train.
- **Players** are not stopped. A barrier that is down is solid; one that comes down on a player pushes them aside.

## How it looks and sounds

- Kryssmärke (one track / several tracks), red alternating lights, the white light when open, half or full barriers,
  advance signs. Shapes follow the standard's appendix.
- Reused: the sign atlas and poles (`world/props/signs.ts`), the lamp light map (`sky/lamps.ts`), solid moving things
  (`physics/carriers.ts`), the sound bus (`ambience/bus.ts`), near and far drawing as the trains do it.
- Barriers are instanced: a few draw calls for all crossings. Nothing is drawn far away.
- The ground is levelled to the rail, and the road's surface lies over rails and sleepers, which hid them: the rails
  are drawn once more in the street, along the same track, each with its groove. Looked at at all four.
- The white light blinks while the crossing is open, the red ones blink in turn: as driving schools teach it, not read
  in the standard.

## What each crossing really has

From Trafikverket's open data (https://api.trafikinfo.trafikverket.se, object type `RailCrossing`, schema version 1.5; a free key), asked
on 2026-12-16. It says of every crossing what protects it, how many tracks it has and how high the frames over the
road are: ask it before guessing. How they look was looked at on 2026-12-15 in Mapillary.

| Place | Trafikverket's id, last changed | What it has | In the game |
|---|---|---|---|
| Skånevägen | 12331, 2025-08-12 | full barriers, no frame | the same |
| Väg 23 | 12426, 2025-08-12 | half barriers, frames 5.45 m on both sides | the same |
| Virdavägen ("Liatorp norra") | 10054, 2026-03-31 | full barriers with obstacle detectors, 2 tracks, frames 5 m on both sides | the same, the detectors aren't drawn |
| Virestadsvägen ("Eneryda södra") | 10048, 2026-06-22 | full barriers with obstacle detectors, 3 tracks, frames 5 m on both sides | the same, the detectors aren't drawn |
| Väg 636, Fälhult | 12341, 2025-08-12 | light and sound, no barriers, 1 track | the same; a post on the right only is a guess |
| Gölshultsvägen | 12332 | cross and walkers' gates, 1 track | the same; that no cars use it is read from the gates |
| 1571,3306, north of Fälhult | 12340 | cross and stop sign | the cross |
| 2614,4801, north of Stränghult | 12343, 2026-01-26 | cross and stop sign | the cross |
| 3681,6312, outside the kommun | 12346 | cross and stop sign | the cross |

The stop signs aren't drawn. That a bell without barriers rings until the train has gone is a guess.

| Place | Seen in pictures | Guess |
|---|---|---|
| Skånevägen | 16 Sept 2021, from the south: two yellow and red barriers side by side on the right (road and path), one on the far left, one on the far right; kryssmärke for one track with a bell on top; a three-cornered signal, two red lamps over a white one, the white lit | the path's second barrier is the one far right |
| Väg 23 | 4 July 2018, from the north: half barriers, one for each direction on its right; kryssmärke, bell and the same signal on the right, a kryssmärke on the far right too; a height gantry over the road south of the track | the north side's frame looks like the south's |
| Virdavägen | 25 July 2019, from the north, and 3 Aug 2024 from a train: barrier, kryssmärke and signal on both sides of the road; a gantry "Livsfarlig ledning" on each side of the tracks | none |
| Virestadsvägen | nothing: the only pictures are from trains | how it looks: as Virdavägen |

Pictures: https://www.mapillary.com/app/?pKey=834166990591221 (Skånevägen), 506654727170843 (väg 23),
307877467639819 and 2685456128300674 (Virdavägen).
Trafikverket is looking into bridges at Skånevägen and väg 23, so this may go out of date.

## Pull requests

1. The rule, the moved train arithmetic, `town/crossings.json`, cars that stop and queue. Tests; a soak run (I ask
   for the slot first).
2. Branch trains.
3. Barriers, signs, lights, bell, solid when down. Browser check step, pictures day and night, the piece of news.
4. Buses, townsfolk, cyclists.

Nobody should release 1 alone: cars would stop for barriers that aren't there. Merge it, and deploy with 3.

## Sources

- https://bransch.trafikverket.se/contentassets/ea2f344039004faaa8d11ab34c374905/samradsunderlag_almhult-olofstrom.pdf
- https://bransch.trafikverket.se/contentassets/98901742eb6047aeac889f878fcb54c0/trvinfra-00304_plankorsningar_remiss_v18.doc
- What each crossing has: Trafikverket's open data, `RailCrossing`, 2026-12-16
- Crossings: OpenStreetMap (© OpenStreetMap contributors), measured against main's road and rail graphs
