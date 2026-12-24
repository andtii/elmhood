# Car traffic in Elmhood

Lane `core:traffic`. Status: stages 1 to 3 done. Cars drive the road graph, the same for
everyone; they stop for players, props and at zebra crossings, give way at junctions, and
animals step out of their way. How many there are follows the road class and the time of day,
and they come out of and turn in at driveways. "Measured" at the end gives the numbers.

Ambient cars drive the town's streets. Every player sees the same cars at the same places, and
the cars react to players: they stop for someone standing in the road. Players can't drive yet,
but a player-driven car will join the same traffic later without a protocol change for the AI
cars.

## Who decides where cars are: the server, sent as motion segments

**The server simulates traffic. It sends each car's motion as a short closed-form segment, and
sends a new one only when the car's motion changes. Every client evaluates the segments on the
shared clock.**

A segment is "car 17, on lane 4211 at s = 31.2 m, at server time t, going 11.1 m/s with
acceleration −3 m/s² until it reaches 0 m/s". From the segment, the car's next lanes (see Routes)
and the shared lane geometry, any client computes the car's pose at any time. A car cruising down
a street costs nothing on the wire. A message goes out only when the car brakes, accelerates,
starts following another car or stops for a player.

The options we weighed:

| | Server streams states (15 Hz) | Clock plans + server hold events | **Server sim, motion segments** |
|---|---|---|---|
| Stops for players | yes, the server sees everyone | yes, by events | yes, the server sees everyone |
| Car-car effects of a stop (the queue behind) | free | every client must replay the cascade identically | free (server) |
| Bandwidth per player (30 cars near) | ~40 KB/s in JSON | ~0 plus events | **~1 KB/s** (one message per car every 3–4 s) |
| Late joiner | current states | needs every event since the plan began, or a server snapshot (= the sim anyway) | current segment of each car near it |
| Determinism needed | none | bit-exact float sim on V8, JSC and Velt native (Math.sin and friends differ) | only "evaluate one segment", which is plain + − × ÷ |
| Server CPU | sim | none | sim: O(cars) per 10 Hz tick, only near players |
| Smoothness | 100 ms interpolation delay, jitter | exact | exact; a late segment corrects by ½·a·Δt² (2 cm for 100 ms of braking at 4 m/s²) |

Pure clock plans (like trains and deer) can't stop for a player: each client sees the other
players with a different delay, so the clients would disagree about who blocked whom. A hold-event
scheme makes them agree on the held car, but every car behind it has to react too. That reaction
has to be a deterministic replay on every client, and a late joiner can't rebuild it without the
whole event history. So the server owns the simulation. It already knows where every player is,
and it already owns the loose props' last states. Segments keep the clock-plan virtues that
matter: no interpolation delay, nothing to send while nothing changes, and identical poses on
every client.

### Shared code

The simulation, lane graph, routes, segment evaluation and codec are plain TypeScript in
`packages/traffic/src/`, the same pattern as `packages/protocol/src/bodies.ts`. The client
imports them, and the Velt server compiles the same files. Both sides build the lane graph from
`town/roads.gen.json` with the same code. Both use the same segment evaluation and the same route
choice, so they agree by construction.

The server reads `town/roads.gen.json` at startup (`--town <dir>`; the default `auto` tries
`../town` and then `./town`, and `none` turns traffic off). The deploy copies the file next to the binary, and it is part of the server build id, so
a road change restarts the server. The graph has a hash. The server sends it in `welcome`, and a
client whose own graph hashes differently shows no traffic rather than wrong traffic.

## Lane graph

- Edges with `drivable` and kind in {primary, secondary, tertiary, unclassified, residential,
  living_street, *_link} carry traffic. `service` edges are parking aisles and driveways. They
  aren't driven, but where one joins the network it is a **garage**: a place cars come out of
  and disappear into. `track` is not used.
- A two-way edge gives two lanes, each offset to the right of the centre line by a quarter of the
  road width, at least 1.4 m (1.63 m for 2 × 3.25 m). One-way edges give one lane on the centre
  line, in OSM direction (the pipeline already reverses `oneway=-1`). Roundabouts are one-way.
- At a node, every incoming lane connects to the outgoing lanes of the other edges, with no
  U-turns except at dead ends. A **connector** is a curve from the incoming lane to the outgoing
  lane. Lanes are trimmed back from a junction by half the widest road there plus 3 m (4–10 m),
  and by 1.5 m where a road only bends. The curve is a quadratic Bézier sampled into a polyline.
  Lanes and connectors are both polylines with cumulative lengths, and `pointOn(s)` is a binary
  search plus a lerp.
- Two connectors **conflict** when they cross or pass within 2.2 m of each other, or leave the
  same lane for different lanes, or enter the same lane from different lanes.
- Geometry uses only + − × ÷ and `sqrt` (correctly rounded everywhere), never `sin`, `atan2` or
  `hypot`, so the client and the Velt server build bit-identical graphs.
- Speeds: the edge's `maxspeed`. On a connector, the speed that keeps lateral acceleration under
  2.5 m/s² for its radius (a 90° town corner: about 15–20 km/h).
- Heights: the server works in x/z only. The client puts the wheels on the graded road surface
  where the tile has one (road pieces with heights) and on `heightAt` otherwise, and pitch comes
  from the height at the front and back axles.

## Routes

A car has a `seed`. At the end of each lane it takes the connector that
`pick(seed, step, options)` gives, where `step` counts the lanes driven. `pick` is an integer
hash (exact in doubles, no 32-bit tricks), weighted towards straight on and towards bigger roads.
Clients run the same `pick`, so routes are never sent: a segment names the lane and the step, and
the client walks ahead as far as it needs. A lane that ends at a dead end (later also a garage)
ends the car's trip: it slows down and is gone.

## Motion segments

```
seg = { id, t, lane, step, s, v, a, vt, kind }   // t: server ms; s: m along lane; v: m/s; a: m/s²;
                                            // the speed moves from v towards vt at |a| and stays there
s(τ) = s + v·τ + ½·a·τ²  until v + a·τ reaches vt, then  + vt·(τ − τ1)
```

The server sim keeps exactly this state per car and computes its position with the same function,
so the server and the clients never drift. At each 10 Hz tick the driver model looks ahead and
picks a new (a, vt) only when the current one no longer fits. The look-ahead covers the speed
limit of the next lanes, curve speed on connectors, the car ahead (a gap of 2 m + 1.2 s × v),
junction rules, players, props and the end of the trip. Each constraint gives the braking it
needs and the speed it allows. A car brakes once it needs 1.8 m/s² or more, speeds up at 2 m/s²
only when it is well below what it is allowed, and eases off at 1.2 m/s² when it is above it, so
it keeps a segment for seconds at a time. Following uses the leader's braking target, so a queue
brakes once rather than in steps. A new segment starts from the car's exact current (s, v), so it
continues the old one without a jump. Cars brake at up to 8 m/s² only when a gap closes faster
than planned. All segment values are rounded to the millimetre, so the server and the clients
hold the same numbers.

## Wire

Server → client, relayed by interest like bodies (3×3 tiles around the player):

- `cars {t, c, gone}`: `c` is a flat number array, 9 per car (`id, dt, lane, step, s, v, a, vt,
  kind`, with `dt` the segment's time relative to `t`), holding new or changed segments for cars
  in your area, including every car that just came into it. `gone` lists cars that left your
  area or ended their trip. Clients keep the newest segment per id (`t` decides).
- `welcome` gains `roads` (the graph hash).

`kind` packs model and colour. The codec (`packages/protocol/src/cars.ts`) is shared by the server
and the client. A car costs about 45 bytes of JSON. No client → server traffic messages exist in
stage 1. The cars react to the `state` messages players already send.

**Bandwidth**, estimated: a car near a player changes segment every 3–4 s, so 30 cars ≈ 0.5 KB/s
per player, plus a few KB once when you arrive. "Measured" below has the real numbers.

## Where cars live: active tiles

Cars exist only on **active tiles**: tiles within 2 of some player. That is the player's 3×3
interest area plus a ring around it where cars can appear unseen. No players means no cars and no
CPU.

- **How many:** each active tile has a target count: the lane length of its roads × cars per
  lane-km for the road class (primary 8, secondary 6, tertiary 4, unclassified 2.5, residential
  1.5, living street 0.5) × how busy the roads are now. Busy is 1.0 in the weekday rush hours
  (07:30 and 16:30, Swedish time), about 0.6 at midday, 0.1 at night, and a flatter day peaking
  at 0.6 at weekends (`packages/traffic/src/clock.ts`). Swedish time comes from the server clock
  with the EU summer-time rule worked out in code, since the Velt server has no time zone data.
  In Älmhult a tile's fraction of a car rounds up or down by a fixed hash of the tile, so the town
  as a whole gets the right count even at night, when every tile wants less than one car. Out in
  the country (farther than 2.5 km from the station, the villages too) it goes on to the next tile,
  and where all of them together want only a part of a car there is one that part of the time
  (`PART_MS`). The whole active area never holds more than the sum of its tiles' targets.
- **Which tile a lane counts in** (`fill.ts`): the one its middle lies in, and a lane longer than
  500 m in every tile it runs through. Out there one is up to 10.5 km long, and before 2026-12-24 all
  its cars were its middle tile's: 51 cars drove about somebody at the middle of Ljungbyvägen, and
  none at most of its other places.
- **Each way by itself, out in the country:** a road's two lanes go different ways (`wayOf` in
  `fill.ts`), and each way has its own target. With one for both, the cars that came from another
  town's graph filled it with those driving *from* there, and none was made to drive there: between
  Älmhult and Pjätteryd one met 1,789 cars one way and none the other. In Älmhult both ways are
  counted together, as before: with each by itself, and long lanes or not, the roundabout by
  Hallandsvägen (200, 145) locked now and then in the soak. `links.town.test.ts` holds the roads between the towns, and all along
  the two longest, to cars both ways.
- **By road:** the classes are right in Älmhult and gave the villages as many cars as Hallandsvägen
  or more (Häradsbäck 630 an hour at 16:30, now some 280). `town/traffic.json` has the share of them each bigger
  road has out there, by hand, each with where it is from: a third so far, **a guess**. Only
  the server reads it (`share.ts`): the lanes and the graph's hash don't change with it.
- **Spawning** happens on tiles below target (at most 400 cars, at most 4 new cars per tick),
  more often on bigger roads: at least 120 m from every player, or at a dead end or a garage at
  least 50 m from every player, so a car can come out of a side street or a driveway near you.
  A **garage** is a node where a drivable service road (a driveway, a car park) joins the
  network. A car coming out of one starts from a standstill, and only with no other car within
  40 m. Elsewhere a new car starts at the speed of its lane (no faster than lets it stop before
  the lane's end), and it never starts inside another car's gap.
- **Despawning** happens when a car reaches the end of its trip: a dead end, or a garage it
  turns in at (each garage it passes is a route choice with weight 2, against 6 × (1 + road
  class) for straight on, so most trips end within a kilometre or two). It also happens when a
  car drives onto a tile that is no longer active. When the traffic thins out (evening), and
  there are more than 1.2 × the target, up to 2 cars per tick that are more than 200 m from
  every player leave.
- `--traffic-busy <percent>` on the server holds the traffic at that share of the rush hour,
  for testing at any hour.
- The server ticks at 10 Hz. Its cost is O(cars): each lane keeps its cars sorted by `s`, so
  finding the leader is a neighbour lookup.

## Behaviour

- **Lanes and limits:** cars keep right (lane offset), follow lanes and connectors, keep to the
  speed limit and slow down for curves. One-way edges have one lane.
- **Following:** cars use a constant time gap, with braking that starts early enough to stop
  behind a car that brakes at 8 m/s².
- **Junctions:** a connector reserves the junction's conflict area. Only the first car in a
  queue reserves: a car with another car between it and the line waits, because the paths that
  fork from one lane conflict and a car behind holding one of them would lock out the car in
  front. A car may enter the junction only when no conflicting connector is occupied or
  reserved, nobody stands in the connector, there is room for the whole car past it (judged
  from where the car ahead will stop, not where it is now), and no car with right of way is
  coming: the first car on a conflicting lane that is within 40 m and 4 s of its line, or
  stopped within 8 m of it to go (not one standing for someone in the road). When the lane past
  a junction is shorter than the car (junctions a few metres apart), it reserves the next
  junction too, all or none, so it never waits inside one junction for the next. A car that
  stops before entering a junction it reserved lets the reservation go, and a car standing for
  someone or something short of the line doesn't reserve. Right of way: traffic on a
  roundabout first, then the bigger road (primary > secondary > tertiary > unclassified >
  residential > living street), then traffic from the right (högerregeln); between oncoming
  cars, the one turning left gives way. Reservations decide who may enter, so no two cars cross
  through each other (except when the deadlock breaker below sends one in).
- **Players:** the server looks at each player where they are and 0.5 s along their velocity
  (at most 8 m/s). A player in the lane a car will drive within its braking distance + 30 m
  (within the lane's half width of its middle, and at least 1.25 m: half a car and a person)
  makes the car stop with its front 2.5 m short of them. The car waits while they stay (no
  messages), then pulls away. Someone on the kerb, the pavement or in the other lane doesn't
  stop it. At zebra crossings (`control: crossing`), a car stops at the stripes when a player
  is within 5 m of the crossing's middle (at the kerb or on it), unless it would need more than
  4 m/s² to stop: then it goes on over. Someone who stands still (within 0.5 m) for a minute
  while a car waits for them is waited out: in the lane, the car creeps past at 1.5 m/s and its
  collider nudges them aside; at a crossing or in a junction, it goes. The cars after it wait 10 s
  (`PERSON_AGAIN`) for as long as they stand there; once they move they are waited for as anybody. Latency: the local player
  sees the car react about one round trip after stepping in. The 0.5 s extrapolation covers most
  of that, and the car's collider is the last resort (below).
- **Props:** the server knows where every loose body lies at rest (`Bodies.resting`). A prop in
  a car's path stops it like a player. After 3 s the car creeps on at 1.5 m/s and its collider
  nudges the prop aside on the clients near it. Moving props are shoved by the collider too.
- **Animals:** deer and boar are pure functions of the clock on every client, so the server
  doesn't know where they are. Instead of cars stopping for animals, an animal steps sideways
  out of the path of any car coming within 30 m, to 3 m from its centre line, and drifts back
  over 20 m once the car has passed (`keepClear` in `apps/client/src/wildlife/herds.ts`). It is
  a pure function of the cars' places at that moment, which come from the shared segments, so
  every client moves the same animal the same way.
- **Drivable cars later:** a player-driven car is an entity of kind `vehicle` (already in the
  protocol), owned by its client like a player's state. The server snaps it to the nearest lane
  and position to put it in the lane queues, so AI cars follow it, give way to it and stop for
  it. AI cars are obstacles to it through the same client colliders. Nothing changes in the AI
  car segments.

## Buses

The buses are worked out on every page from the timetable, the live feed and the clock (`packages/buses`). The
server does the same for every bus in the kommun and Älmhult's refuse truck (`server/src/busroad.velt`), and gives the cars two places on each bus, one at its
front and one at its back, as a player's car is one (`drives`). So a car keeps behind a bus, waits for it at a stop
and doesn't drive into it at a junction. A bus is no player: it wakes no tile up, and a car leaves unseen beside one.
Nothing of it is sent.

- The other way round it does not hold: a bus is where its timetable has it and can't brake. One that catches up with a
  slower car still drives through it, and one that turns may cut a car's corner.
- No car enters a junction that a bus drives through within 5 s (`People.busWay`, `busComes` in `sim.ts`): it can't brake for the car. One that
  is in it, or has its way reserved, drives on out, and one in a hurry off a closed crossing doesn't wait. Measured 2026-12-24 as below: a car in
  a bus in a junction 24 s an hour before and 11 after between 7 and 8, 13 and 4 between 15 and 16; 0.2 % of the traffic's instructions.
- Tried and not built: a bus that keeps its distance to a slower car ahead (a third of what is left, for some 2 % and buses held up by
  cars), and stop lines farther back where a bus turns (no difference). #867 has the numbers.
- At a closed level crossing it stands behind the cars that are there already: the server settles how far back, once,
  1.5 s before the bus begins to brake, and tells the pages (`packages/buses/src/room.ts`). Measured 2026-12-23, twelve
  hours each of rush hour with a closing every four minutes: a car in a bus at a closed crossing for 61 s an hour before
  and 1 after between 7 and 8, 47 and 1 between 15 and 16. One that is too near to stop behind them stops as far back as it can.
  It costs the server some 0.03 % of the traffic's instructions while a bus is on its way there, nothing measurable else.
- A bus's place is worked out twice a second and goes evenly between (`BusPlaces`): within 0.35 m of where it is drawn.
  A car looks at the buses only when one is within what it plans ahead. Both are for the server's sake: working out
  every bus 15 times a second cost 13 to 20 % of the traffic's instructions.
- Without a timetable, or with `BUSES_IN_TRAFFIC=off` (`wrangler secret put BUSES_IN_TRAFFIC`; it restarts the server),
  the cars drive as before.
- A car behind a bus that stands (at the first stop of a trip up to two and a half minutes) waits until it leaves, and never creeps through it as
  it does past somebody who won't move (`waitedOut` in `sim.ts`); only one that must off a closed crossing's track does. The bus always leaves,
  by its timetable: 204 s is the longest one stands. Measured 2026-12-24 in Älmhult, eight whole Wednesdays with somebody in every bus: 12 cars a
  day through a standing bus before, 3 after (cars it touches as it comes in or leaves). At station A at most three cars stand behind it, 25 m,
  none of them in a junction. Overtaking isn't built: it would be for some 18 cars a day in the whole kommun.
- **Every town's buses.** The server lays the lines between the towns (`town/bus-lines/`) and each town's own timetable together
  (`wholeTimetable` in `packages/buses/src/lay.ts`), each trip once; a page lays the lines over its town's with the same code (`withLine`), so
  a bus is at the same place in both: `apps/client/src/buses/whole.test.ts` holds them together in every town. Only the buses that drive
  through a town with somebody in or by it are worked out (`BusRoad.only`, `World.townsNear`, asked twice a second). **Whatever the page lays
  over a timetable the server must too**: from 2026-12-22 to 24 the server had the lines' buses by Älmhult's cut timetable, whose times are
  others, and for a quarter of the buses' time in town the cars kept clear of a place over 20 m from the bus.
  Measured 2026-12-24, Älmhult between 7 and 9, a closing every ten minutes, ten seeds, against the buses as they are drawn: a car in a bus
  250 s an hour with cars that know of no bus, 342 with those of the cut timetable (they queue for a bus that isn't there, and the drawn one
  drives through the queue), 31 now; between 14 and 16, four seeds: 184, 172 and 36. The other figures here, from before, held the server's
  buses to the server's own: they compare the rules, not what one saw. In the eight
  other towns, a whole Wednesday with somebody in every bus: 1,920 times and 4,236 s without, 577 and 733 with.
  It costs the server, for 50 players, 0.1 to 0.3 % of the traffic's instructions with all of them in Älmhult, 1.1 to 2.1 % spread over the
  other towns (most of it the cars looking at the buses), 8 MB, and some 10 ms when it starts.

Measured 2026-12-22, a Wednesday's timetable from 07 to 08, a player in every bus, 12 seeds: a car at least 0.3 m into
a bus 269 times an hour before and 70 after; 795 and 136 s of it in all.

## Never stuck for good

On 2026-12-09 every car in town stopped and never moved again (106 cars, none moved in 60 s, the
server tick still running). Headless, with the real road graph at rush-hour density, the
simulation as it was then locked for good within 5 to 20 minutes on every seed tried, wherever
the players stood: a car behind the queue head reserving the junction ahead of it, reservations
kept by cars standing short of the line, cars entering a junction behind a car about to stop and
then standing in it, and cars waiting inside one junction for the next where junctions are a few
metres apart. The old deadlock rule only covered cars giving way to each other. A locked town
also stops new cars everywhere: the spawn target is town-wide, and the locked cars filled it.
The player standing on the kerb at the junction east of the footbridge was 2.15 m from the
nearest car path on that day's road graph, so they were not what stopped the cars.

The rules above prevent those. Two more keep anything else from lasting:

- **Deadlock breaker:** every stopped car names the car it waits for (`Car.by`, with the reason
  in `Car.why`: the car in front, a junction reserved or taken, no room past it, giving way),
  so the waits form a graph with one edge out of each car. A cycle in it is a lock nobody in it
  can undo. Once every car in a cycle has stood 3 s, the one waiting longest at a junction line
  (for a reservation or to give way) enters regardless. If a cycle still stands after 90 s (a
  full ring where everyone waits for room behind the next, which no junction opens), the car in
  it farthest from every player leaves, seen or not.
- **Watchdog:** a car that has not moved for 90 s, farther than 120 m from every player, leaves
  (another appears, as always, out of sight).

Small loops (a ring of lanes under 60 m round, such as the triangle at a fork where three short
one-way lanes meet) fill up from their entries until every car on them waits for room behind the
next. The server finds them once (`smallLoops` in `graph.ts`, not part of the shared graph) and
counts how many cars wait bumper to bumper on each loop's lanes. A car may enter a loop only
while that leaves room for one more, counting cars on it and cars with an entry reserved. A car
waiting for that room names a car on the loop as the one it waits for. A car stopped short of the
line for room or for a person is not one others give way to.

**A turn past a junction** (`TURN_WAIT`): a car that has stood 30 s at a junction for the place past it
goes there before any other that wants the same place and has stood shorter. Before, it was whichever had
been longest in town. A turn after 15 s, or turns for crossing paths too, was no better.

Waiting for a person ends too: someone who stands still in a lane, at a crossing or in a junction
for a minute is waited out (above). Someone who keeps moving about in the road keeps the cars
waiting, as a person in the road should.
The first car waits the minute; those that come after it wait 10 s (`PERSON_AGAIN`) for somebody who still
stands there. Before, each new car waited its own minute, and most of the longest stops began so.

What the two did, 96 seeds × 3 h of `traffic-soak.ts` (2026-12-22):

| | before | 10 s for the later cars | and turns |
|---|---|---|---|
| longest stop, mean | 105 s | 94 s | 86 s |
| 95 % / worst | 149 / 197 s | 128 / 170 s | 119 / 162 s |
| seeds over 180 s | 1 | 0 | 0 |
| stuck cars taken off a run | 1.7 | 0.8 | 1.0 |

`node tools/scripts/traffic-soak.ts` runs the real town for hours with players standing where they
stood on 2026-12-09, one moving to the kerb of another junction corner every two minutes and one
walking the streets and now and then standing in a lane for 90 s; it fails when a car stands
longer than 180 s. `packages/traffic/src/gridlock.test.ts` holds each rule, and 20 minutes of the
2026-12-09 situation (seed 99, which locked after 5 minutes before).
## Client

- `apps/client/src/traffic/`: the segment store (newest segment per car, gone ids), drawing,
  colliders. Each frame and each physics tick, a car's pose comes from its segment at the sim
  clock's time (`renderTime()`), like trains. A segment that arrives late and disagrees with the
  shown pose by under 3 m is blended in over 300 ms; anything bigger snaps. The pose depends only
  on the segment (before a lane's start it extends the lane's first line), so two clients holding
  the same segments draw a car at the same place to the nanometre.
- `?traffic=off` turns the client's traffic off (for measuring).
- **Models:** 4 low-poly types (small hatchback, estate, saloon, van) in 8 plain colours, about
  150 triangles each. There are two `InstancedMesh`es per type (the painted body with an instance
  colour, and the trim), so all cars take 8 draw calls, plus up to 12 for lamps that are on.
  They live in `apps/client/src/traffic/models.ts`, the traffic area, because they are engine
  content driven by the sim, not a hand-made vehicle asset. A detailed vehicle
  from `assets/vehicles/<name>/` can replace a type later.
- **Lights:** brake lights are on while a car slows down or stands; indicators blink from 35 m
  before a turn until the car has turned (`CarView.signals`, from the segment and the route, so
  every client shows the same). They blink on the server clock, so a car's indicator blinks in
  step on every screen. Lamps are three more instanced meshes per car type with an unlit
  material, drawn only while they are on.
- **Collisions:** one kinematic cuboid per car within 80 m of the player, posed in the loop's
  `pre` phase by the same segment evaluation, and registered as a carrier, so the existing rules
  apply. A car pushes the player out of its nearer long side or up onto it, and never down. Loose
  props are shoved by contact (no velocity on the body), as trains do.

## Performance budget

- Client: segment evaluation is a few multiply-adds plus a binary search in the lane polyline,
  with no allocation. With 40 cars, the drawing is 4 instanced draw calls, and colliders are ≤ 40
  kinematic cuboids within 80 m. Physics stays ≤ 2 ms per frame on a mid-range phone. Each PR
  measures frame and tick time with and without traffic.
- Server: 15 Hz, O(cars). A velt test measures the tick time in the real town.
  - Who knows what is never listed: a client knows the cars round the tile it was in at the last
    update, as their clients were told of them then (`Car.toldVer`, `toldTile`), so `batches` looks
    only at what changed since, and at every car only for a client that changed tile.
  - The players are worked out once an update for all the towns' graphs (`people.ts`): their tiles,
    who is on foot, who stands still. A graph with no cars and nobody near its lanes does nothing.
  - `server/tests/traffic.bench.velt` measures it without sockets, on the walks of a load test's
    players (`tools/scripts/traffic-walk.ts`), and prints a sum over every segment sent to every
    player: a change that should move no car prints the same sum before and after. 50 spread
    players and 375 cars: 1.6..1.8 ms an update before this, 0.5 after (Apple M4, one core).
  - A car looks only at what it needs, 0.3 ms after: who is in front of it is known from one pass over
    the cars (numbers in a row by path, no lists made or sorted), the paths it takes next are asked for
    once and kept, and what each tile should have is worked out again only when a player changes tile
    (`People.moves`).
- Network: about 1 KB/s per player, measured in the two-browser check.

## Stages

1. This note. Lane graph, routes, segments, codec (tested in node and velt). Server sim with
   car following and simple junction reservation, spawning on active tiles, interest relay (velt
   tests). Client drawing and colliders. A two-browser headless check that both players see the
   same cars at the same places.
2. Stopping for players (corridor, zebra crossings), props (wait, then creep on and nudge), animals stepping
   out of the way, full junction rules (right of way, roundabouts, deadlock breaking). The headless
   check also covers a car stopping for a player in the road.
3. Density by time of day and road type, garages, brake lights and indicators, and measurements.
   Headlights wait for the game to have night: it has no day and night lighting yet.

## Measured (stage 1)

On an Apple M4 that was busy with other builds (load average around 150), so frame times are
noisy and say more about the machine than about the cars:

| What | Number | From |
|---|---|---|
| Two clients 3 m apart, same server time | 5853 car positions compared, worst difference 1.3e-13 m | `tools/scripts/traffic-check.ts --gpu` |
| Bytes received per player (JSON car messages) | 1457 and 1465 B/s, with 36–76 cars in the area | the same |
| Segments per car per second | 0.42 (143 cars in the real town, one player at the station) | `packages/traffic` test "the real town" |
| Server tick (Velt, real town) | 0.81 ms for 150 cars | `server/tests/traffic.test.velt` |
| Client physics tick, with and without traffic | 0.72 / 0.68 ms and 0.99 / 0.57 ms (the two browsers swapped) | `traffic-check.ts` |
| Client frame median, with and without traffic | 83 / 50 ms and 83 / 83 ms (swapped), headless Chrome on a loaded machine | the same |
| Road graph download | 1.25 MB (258 KB gzip), a chunk of its own, loaded after the game starts | `vite build` |

The car colliders cost up to 0.4 ms of physics tick with ~75 cars known to the client, within the
2 ms budget. Shown at each client's own clock, the same car was up to 4.7 m apart between the two
browsers: the clients' server-clock estimates differ (the clock shared with trains), not the cars.

## Measured (stage 2)

The same machine, again busy with other builds (load average 60–95):

| What | Number | From |
|---|---|---|
| A car stops for a player who steps into its lane 50 m ahead | stopped with its centre 4.9–5.2 m from the player (front about 2.5 m short), on both clients | `traffic-check.ts --gpu`, three runs |
| Two clients, same server time | 3630–3862 positions compared, worst difference 1.2e-13 m | the same |
| Bytes received per player | 1283–1428 B/s | the same |
| Server tick (Velt, real town) | 0.48 ms for 150 cars | `server/tests/traffic.test.velt` |
| Server tick (node, real town) | 1.06 ms for 157 cars | `tools/scripts/traffic-bench.ts` |
| Client work per frame for traffic | 157 µs: 59 cars' drawn poses and exact places, and `keepClear` for 20 animals | the same |
| Segments per car per second | 0.41 (146 cars) | `packages/traffic` test "the real town" |

Frame and physics times from the headless browsers were noise at that load: the same page
measured 0.5–4.5 ms of physics tick with and without traffic from one run to the next, so they
are left out. `traffic-bench.ts` measures the client's traffic work directly instead.

## Measured (stage 3)

The same machine, load average 90–120:

| What | Number | From |
|---|---|---|
| Cars in the grid test town (25 active tiles) after 10 minutes | 40 at 07:45 on a Wednesday, 9 at 07:45 on a Sunday, 3 at 03:00: the targets exactly | `packages/traffic` tests |
| Cars in the real town around the station | 80 in the rush hour, 63 at 09:00 on a Friday (157 before, at a flat 3 per lane-km) | `traffic-bench.ts`, the real-town test |
| Server tick (Velt, real town, 09:00 Friday) | 0.25 ms for 63 cars | `server/tests/traffic.test.velt` |
| Client traffic work per frame | 64 µs for 32 cars and 20 animals, lights included | `traffic-bench.ts` |
| Bytes received per player | 926–951 B/s at rush-hour density | `traffic-check.ts --gpu` |
| A car stops for a player | centre 4.8–5.1 m from them, on both clients; brake lights on while it waits | the same (`--stop-shot`) |

## Measured (never stuck for good)

Apple M4, load average 100–120 (shared machine):

| What | Number | From |
|---|---|---|
| Before: the real town at rush-hour density, players where they stood on 2026-12-09 | locked for good after 5–20 min on every seed (seed 12345: 60 of 80 cars stopped 775 s and more at 30 min; seed 99: a car still 1019 s at 20 min) | the 2026-12-09 test, run against the old simulation |
| After: 7 seeds × 3 h of rush hour, players standing, walking, on kerbs at junction corners and standing in lanes | longest stop 66–153 s; on average 98.7–99.1% of cars moving; deadlock breaker 6–16 times per 3 h; 4 cars taken off in 21 h | `traffic-soak.ts --minutes 180 --seeds 1,2,3,4,5,6,7` |
| Simulation tick in node, real town, rush hour, 4 players | 0.33–0.81 ms | the same |
| In the game: a car stops for a player in its lane | centre 4.5 m from them, on both clients; when they step onto the pavement it drives on past them (5.6 m/s), on both clients | `traffic-check.ts --gpu` |
