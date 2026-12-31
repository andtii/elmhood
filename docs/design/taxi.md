# A taxi to drive (core area `taxi`)

Wishes: #827 (a taxi zone where one becomes a taxi driver) and #796 (drive a car). One car answers both: whoever takes a
taxi at the rank may just drive, or take trips. Status: built, both parts (what became
otherwise: "As built", last). The numbers were measured on main
`110d1c61`..`1035ec5d`, 2026-12-22, in a Linux container with 4 cores unless it says otherwise; what is a guess says so.

## In short

- A taxi rank with 4 cars by the station. Walk up, "Kör taxi", drive with the keys, a gamepad or the thumbs.
- Townsfolk want to go somewhere: fetch one, follow the arrows, let them out at the door, get paid in the one purse.
- **Nobody is hit.** The car brakes by itself for whoever and whatever is ahead, and keeps the street's speed limit.
- **The server learns one thing**: that this player is a car. No new message, no new list, nothing more in a save. The
  cars' step costs from 0.6 % less to 2.7 % more for the rule itself, and less in all when people drive than when they walk.

## The rank

Södra Torggatan, right beside the station square: OSM's four bays along the street (`w343272147`), at 48.6,-33.8 to
65.8,-30.4, 2.5 to 3.2 m from the lane, on a 40 street. The waiting hall's door is 18 m away. No open data we have says
where the town's real rank is, so **the place is a guess**: the owner may know better, and moving it is one line.

- Its data is plain (`apps/client/src/taxi/rank.ts`), as Paradisbacken's BMX rack is, so tile `+0_+0` isn't touched. The
  parked cars leave those bays free (`stallsOf` in `parking/parked.ts`). A sign, TAXI on the asphalt, a lamp.
- A mark on the map (🚕 "Taxi", kind Platser) and "Ta mig dit".
- When all four are out: "Alla taxibilar är ute. En kommer tillbaka snart." One left alone goes home after 3 minutes.
  A second rank (IKEA, Diö) is a line more, once one has proved too few.

## The car

| What | Reused | New |
|---|---|---|
| Whose it is, taking it, leaving it, going home | the bicycles' messages and rules, `server/src/bikes.velt`, unchanged: a taxi's id is its bay (`bikeId`), as a board's is its place in the rack | `isTaxiId` |
| Speed and steering | `bikes/ride.ts`: `stepRide` already takes `block`, the most speed that what is ahead allows | its numbers become a parameter; a car's own (turning circle, no turning on the spot) |
| Springs, wheels, dip and lean | `vehicles/ride.ts` (`CAR`) | nothing |
| Drawing | the taxi among the driving cars (`traffic/models.ts`), pushed into `carFleet()` | the roof light on or off; the passenger's head |
| Solid for others | `CarColliders.tsx` and the carriers | a player's car as one more in that loop |
| Heights | `heightOn` on a road, else a ray under each axle | choosing between them |
| The camera | `rideview/` (behind and above, V to one's own eyes) | a car's distances |

**The body.** The player's capsule sits in the middle of the car and the server knows no more than that. The car itself
is a box of 1.76 × 4.6 m, 0.45 m off the ground, cast ahead against the world, and a ray under each axle for the height.
Tried on the real colliders of the 3 × 3 tiles round the station (80 routes, 12.2 km at 10 m/s):

| | A tick, half / 95 % |
|---|---|
| The car's cast and its two rays | 17 / 43 µs |
| The player's own body on foot, same place and machine | 154 / 731 µs |

In 0.24 % of the ticks the box touched something in the middle of a lane, at seven places (most at 230,-160 and 30,-250),
and the height jumped over 0.4 m in 4 ticks of 73,155. Each of those places is looked at while building: a car that stops
dead in an empty street is the first thing a child would meet.

**Driving.** W and S (the right and left trigger; two buttons on a touch screen) for gas and brake, then back; A and D (the
stick) steer. X gets out when it stands. It keeps the street's limit by itself (40 on half of the lane kilometres, 50 on a
quarter, up to 100 out in the country); 7 km/h off the streets, so nobody races over the square; slower on ice, as the town's cars
(`pace`). Not in a game, and no flying. The kommun's border and deep water stop it as they stop a bicycle.

"Till vägen" (after a moment stuck, or on the wrong side) puts it in the right lane nearest, when nobody is there.

## Nobody is hit

Three layers, so that no single one has to be perfect:

1. **The car sees ahead.** Along the way it is steering, everything within its stopping distance counts: players, townsfolk,
   commuters, animals (all in the physics' feeds already), other taxis, the town's cars, walls, a closed level crossing. It
   brakes at 8 m/s² and stands 2.5 m short, and the gas does nothing until the way is clear.

   | Speed | Brakes in | and in 0.25 s before that | It looks |
   |---|---|---|---|
   | 30 km/h | 4.3 m | 2.1 m | 9 m ahead |
   | 40 km/h | 7.7 m | 2.8 m | 13 m |
   | 50 km/h | 12.1 m | 3.5 m | 18 m |
   | 80 km/h | 30.9 m | 5.6 m | 49 m |
   | 100 km/h | 48.2 m | 6.9 m | 72 m |

   0.25 s is a guess at how old another player's place can be. At a zebra with somebody at it the car stops as the town's cars do.
2. **People keep out of its way.** Townsfolk wait at the kerb for cars (`roadClear`); the taxis go in the same list. That
   changes only how long they wait, on each page, as with the cars today.
3. **What is left** (a player who jumps out right in front) is what happens with the town's cars already: they are pushed
   aside by the car's carrier on their own page. Nobody falls, is hurt or loses anything, there is no sound of a crash, and
   there are no points, words or tricks for driving at people.

And: **who rides with a player.** The first version let nobody: a child alone in a car with a stranger, going where the
stranger wants, is a new way to reach a child. The owner decided on 2026-12-31 (q1000): friends in the game get in at once,
**anybody else may ask, and the driver answers yes or no, every time**. What keeps the rider safe is that they get out when they
like: the car stops for it by itself, and nothing the driver does can keep them in. What keeps the driver safe is the question,
putting anybody out, and taking nobody at all. The server decides all of it, not the page, and there is no asking across a
block. (What a rider sees: `taxi-friends-rider.jpg`; the question: `taxi-asks.jpg`.) Nothing new is written or said to anybody: a question is a name and two buttons.

## Trips

The passengers are the town's own residents (`townsfolk/plan.ts`): somebody who is at home right now by their plan, so no
page has them walking elsewhere. Each driver has their own; the others see only that the taxi has somebody in it.

1. With the roof light on, a call within some 600 m: "Kerstin vill åka från Coop till biblioteket · 24 kr". J takes it, or it passes.
2. Arrows on the street to the door. Kerstin stands there and waves. Stop within 6 m: she gets in.
3. Arrows to where she is going. Stop there: she gets out, says thank you (the townsfolk's own voices have such lines), and it is paid.
4. No clock, no failing, no lost money. "Avsluta turen" lets her out at the kerb.

| Measured on Älmhult's roads and places | |
|---|---|
| Doors of places | 253, of which 193 within 40 m of a lane: those are used |
| A trip between two of them 350 to 1500 m apart, by road | half are under 1.3 km, 90 % under 2.2 km |
| At the lanes' own speed | half under 2 min 5 s, 90 % under 3 min 20 s |
| One search over all 8,311 lane paths, written the simplest way | 26 ms: too long for a frame, so it runs in steps or a worker |

**Pay** goes to the one purse (`getPaid`, `wallet/store.ts`): 10 kr and 1.10 kr per 100 m, so half of the trips give at most
some 24 kr, and 5 kr more for a soft drive (no hard braking of one's own). Liatorp's quests give 10 to 100 kr for a few minutes and its
clothes cost 60 to 200, so a taxi evening buys one. It stays on the device, as the purse does; there is no top list, since the page
alone decides it. `privacy.ts` says the kronor are Liatorp's: that line changes with the first version.

## What the server must know

**That a player is a car**: `anim` `drive`, or `taxi` with somebody in it. `Spot` (`packages/traffic/src/people.ts`) gets
`drives`, set from it. Then the town's cars

- stop for a car's length and width: today a player is a person of 0.35 m, so a car would stop 0.2 m from the taxi's bumper;
- don't take a driver by a zebra for somebody who wants to cross, which would hold up the street;
- otherwise go on as with a person in the lane. A taxi left standing there is waited out for a minute, then crept past.

The server doesn't check the driving: it takes 150 m/s from anybody today, and a page that lies hits nobody on anybody else's page.
What it can't do in this version: give way to a taxi on its way into a junction. The taxi's own braking covers that.

### What it costs

Recorded walks (`traffic-walk.ts`, 3 minutes), some of the players put in cars that follow the lanes at the lanes' speed
(mean 36 km/h), through the real server's code built with `--release`. The town's cars did not stop them, so they move more than real drivers
will. Instructions are counted (valgrind, one minute after the traffic has settled): the clock on this machine swung by 30 % between equal runs.

| Players | Driving | The cars' step now | with the rule above | Cars in town |
|---|---|---|---|---|
| 10 | 0 | 1,204 k an update | 1,211 k (+0.6 %) | 304 |
| 10 | 1 | 1,146 k | 1,171 k (+2.2 %) | 280 |
| 10 | 5 | 1,091 k | 1,120 k (+2.7 %) | 285 |
| 10 | 10 | 876 k | 871 k (−0.6 %) | 229 |
| 25 | 0 | 1,633 k | 1,645 k (+0.7 %) | 360 |
| 25 | 5 | 1,573 k | 1,594 k (+1.3 %) | 357 |

A driver makes the step **cheaper**: they leave a neighbourhood before it has filled with cars. (10 walking are 0.15 ms an update here at best.)

What goes up is messages. The same walks through `World` (`session.bench.velt`), a second (states by `stateSend.ts`; how many snapshots 10 players get
is mostly whether any two of them met):

| | 10 walking | 10, 1 driving | 10, 5 driving | 10 driving | 25 walking | 25, 5 driving | 25 driving |
|---|---|---|---|---|---|---|---|
| States in | 48 | 49 | 51 | 53 | 115 | 119 | 133 |
| Snapshots out | 6 | 14 | 10 | 32 | 120 | 122 | 120 |
| Car messages out | 54 | 54 | 62 | 73 | 165 | 179 | 176 |

At what a message costs (load-test.md: 24 µs out, 39 µs in; I take a car message to cost what a snapshot does) ten who drive instead of walking
are some 1.3 ms of processor a second more, of the 62.5 a `lite` has: 2 %. Four taxis, which is all the rank has, less than that.
Those µs are an M4's; the live machine is slower, so the share there is higher, but it is so for the walkers too.

**Before it goes live**: the load test's players learn to drive (`packages/load`), and `traffic-soak.ts` gets drivers who stop in
lanes and junctions. The bar is today's: no town car stands longer than 180 s.

## How the others see it

- The page knows who drives which taxi from the bicycles' list, and where from the player's state: the car is drawn at their
  place, in the fleet all cars are in, so it is one more instance and no draw call of its own when a taxi model is already in sight.
- The driver isn't drawn as a figure, but as the head behind the glass every car has. The name tag stays, over the roof.
- `taxi` puts a head in the back seat and turns the roof light off. Wheels, springs, brake lights and the engine's sound come from
  how it moves, as the town's cars' do.
- A driver sends 5.3 states a second, a walker 4.8 (measured with `stateSend.ts`): the lines in between are straight.
- A page from before this shows the player gliding on a bicycle until it is reloaded. The banner "En ny version" is there by then.

## A deploy, a reload, a lost connection

As with a bicycle: the car stands where it was left, and the player is on foot beside it. The trip is gone, nothing is paid and
nothing is lost. The server saves nothing of it.

## What it costs a page

Nothing while nobody drives: the rank is four parked cars in a fleet that is there, and the trips, the arrows and the HUD are a
chunk of their own, fetched when somebody sits down. While driving, the tick above, and the town streams in at up to 14 m/s: a bicycle does 11.
`pnpm perf` before and after, and a drive on an iPad, belong to the building.

## In which order

1. **The first version**: the rank, the car, the braking, `drives` on the server, how others see it, driving about, and trips in Älmhult
   with pay. One pull request if it stays readable, else the car first (#796) and the trips after (#827).
2. Later, each only if wanted: Diö and Liatorp, more ranks, calls from the platform when a train has come in, giving way to a
   taxi at junctions, one's own colour on the car, friends as passengers (the owner's decision).

## To decide

| Question | What I would do |
|---|---|
| Where is the real rank? | Södra Torggatan by the station, until somebody knows better |
| May it leave Älmhult? | Yes, the roads are there. Trips only in Älmhult at first |
| Guests too? | Yes: nobody is reached and nothing is kept by us |
| Is money in the purse for this all right? | Yes, the same kronor as Liatorp's, no new kind |

## As built (the car, #796)

- **Three taxis, not four**: a lamp stands in the second of the four bays. They are close before and behind each other, so the taxi pulls out
  into the lane by itself when somebody gets in, unless somebody or something is there.
- **Left in a street it drives home at once.** The server's cars don't know of a car nobody sits in, and would go through it. Beside the
  street it stays, as a bicycle. For that one line changed in `bikes.velt`: its own place may be given from anywhere.
- **It comes down to 19 km/h by itself when it is turned hard**, and to 30 through a junction. Without it a taxi at 40 ran wide in every bend.
- The seven places: five are gone now that it steers instead of being put along the lane. Two are left, and driving found one more, where something
  stands closer to the lane than a car needs: the bicycle stand on the corner of Norra Esplanaden (232,-165), the flats' corner in Norra Parkgatan's bend
  (257,-59) and the wall in the bend down to Köpmantunneln (34,-254). One steers round them, or backs. They are listed in `streets.test.ts`.
- 11 km through the nine tiles round the station, on their real colliders, 60 starts: nothing else holds it up.
- **The town's cars with three such drivers among them** (rush hour, each stopping in a lane or a junction every two minutes for up to a minute and a half;
  12 seeds of 3 hours): the longest a car stood was 87 to 258 s, over the bound of 180 s in one of 12. Without drivers it is over it in 2 of 24.

## As built (the trips, #827)

- The call names two places and what it pays, not who calls: "Luminor Revision → Älmhults kyrka · 25 kr". 178 stops, all places with a door by a street that are open then.
- **Not at schools and preschools.** A stranger's taxi that picks up children isn't something to play.
- The way is a yellow line on the street, some 130 m ahead, and a ring where one stops. It is looked for again when one has left it by 22 m. A search is
  under 40 pieces of 300 lanes, two a frame.
- A head in the back seat is drawn by the cars' own window shader: no figure, no draw call. While somebody waits or walks there is one figure, the line and the ring.
- "Soft" counts the driver's own hard braking alone, one is forgiven: what the car does by itself for somebody in the way costs nothing.
- Townsfolk who only walk by a zebra along the pavement don't hold the taxi there: with everybody within 5 m counted it stood at one by the square for three minutes.
- Driven whole in a browser (a phone held sideways, noon in June, the town's traffic and people on): 100 m to fetch, 1.4 km to the church, 3 min 15 s, 30 kr.
