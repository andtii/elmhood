# 74. The taxis (core area `taxi`)

Three taxis stand in a rank by the station, and whoever gets into one drives it (issue #796). Driving, they get calls: somebody wants to go from one place to another, and pays (#827). Design, with what was measured: `docs/design/taxi.md`.

| What | Where |
|---|---|
| The rank: where, which way, how many. Plain data, a guess of the place; moving it is `RANK` alone | `apps/client/src/taxi/rank.ts` |
| What the taxi stops for: people and animals on its way or stepping into it, a zebra with somebody at it, a closed level crossing (pure) | `apps/client/src/taxi/ahead.ts` |
| Driving it: the bicycle's going (`bikes/ride.ts`) with a car's numbers, a box cast ahead against what is solid, a ray under each axle, pulling out of the rank; tested in a Rapier world, and along the streets of the middle of town | `apps/client/src/taxi/car.ts`, `car.test.ts`, `streets.test.ts` |
| What is round it in the loaded town: who is near, the zebras, the street's limit, and what the road ahead allows | `apps/client/src/taxi/around.ts`, `lanes.ts`, `limitAhead.ts` |
| Every taxi and where it is now, for the drawing (`traffic/Cars.tsx`, in the cars' own fleet), the bodies (`TaxiBodies.tsx`, `traffic/carBodies.ts`), the sounds and the townsfolk at the kerb | `apps/client/src/taxi/taxis.ts` |
| Trips: the stops (open places with a door by a street), who is fetched where, the pay; the quickest way along the lanes, found a piece at a time (pure, tested in the real town) | `apps/client/src/taxi/trips.ts`, `route.ts`, `trips.test.ts` |
| A trip as it goes: the call, the line on the street and the mark over where one stops (`world/placeMark.ts`), whoever is driven, their words, the pay (loaded when somebody first drives) | `apps/client/src/taxi/TripRun.ts` (tested), `Trips.tsx`; the HUD `TaxiHud.tsx` |
| The town's cars stop a car's length short of a driver, and don't take one for somebody at a zebra | `drives` in `packages/traffic/src/people.ts`, from the anim `drive`, or `taxi` with somebody in the back (`atWheel` in `packages/protocol/src/drive.ts`) |

- **Nobody is hit.** The car brakes by itself, whatever the driver does, for everybody `ahead.ts` is given. **Whatever new moves about in the town and can be met in a street goes into the physics' feeds** (section 13): that is where the taxi has them from. Who jumps out too near is pushed aside as by any car: no harm, no sound of a crash, no points. Never a reason to drive at anybody, and no player rides with another.
- **To the server a taxi is a bicycle** (section 32), as a board is: its id is its bay. New is only that a ridden thing may be sent home from anywhere (`leaveAt` with its own id): a taxi left in a street drives back to the rank; left beside one it stands there until nobody has been near for 3 minutes. Nothing is kept.
- **Driving:** W and S gas, brake and back, A and D (or where one looks) steer, Hoppa brakes, X gets out, V looks out of it, R "Till vägen" when it is stuck or the wrong way round. The street's own limit, on the country roads too (up to 100): it rolls down before a lower limit or a bend (`limitAhead.ts`), but only to 50, the rest is the driver's; the faster it goes the farther off people, zebras and crossings are looked for, and the physics' feeds have them (`feedsReach`). 30 through a junction, 15 in a yard, 7 on grass. It comes down in speed by itself when it is turned hard. Not in a game; the border and deep water stop it.
- **A trip is the driver's own**: the others see a head in the back seat and the sign on the roof go out, nothing more. No clock, no failing, no money lost; the kronor go into the one purse (`wallet/`), 10 and 1.10 per 100 m, 5 more when the driver hasn't braked hard. Getting out, or driving out of Älmhult's streets, ends it unpaid. **Nobody is fetched or left at a school or a preschool**, and never a player.
- A lane too near something for a car is in `TIGHT` in `streets.test.ts`: the list only gets shorter.
- `traffic-soak.ts --drivers 3` has such drivers among the town's cars; one in eight of a load test's players drives while there is a taxi left.
- `?probe=1` adds `__elmhood.taxi()`. Try `?pos=58.4,-29.6,0.2` and press X.
