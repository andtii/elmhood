# 81. The jump plane at Älmhults flygfält (core area `airplane`)

A plane up from the airfield north-east of town, and down by parachute (issue #723). The plan and what was measured: `docs/design/airplane.md`.

| What | Where |
|---|---|
| The strip as the map has it, the ground along it written down (it must be known where no tile is loaded), the markers, the windsock's place (pure, tested against the ground the game draws) | `apps/client/src/airplane/field.ts` |
| The markers with their glow in the dark (a glow only: no lamp in the map of light), the windsock turned by the wind | `apps/client/src/airplane/Field.tsx`; the sock itself `world/windsock.ts`, the tower's roof's too |
| When each flight goes, its way (out along the strip, over the forest, Möckeln and the north of town, over the field, in from the north-east) and where it is at a moment (pure, tested on the tiles, the light ground and the far blocks) | `apps/client/src/airplane/flight.ts`; the timetable's windows, the balloon's too: `vehicles/flights.ts` |
| The plane inside: cabin, door, seats, what is solid (pure) | `apps/client/src/airplane/plan.ts` |
| Riding it, jumping out of it, what is said; tested in a Rapier world, down to the ground under the parachute | `apps/client/src/airplane/riding.ts`, on `vehicles/deck.ts` |
| Drawing it, its sign; its mark on the map; its engine | `apps/client/src/airplane/model.ts`, `Airplane.tsx`; `planePoi` in `map/pois.ts`; `planeSound` in `ambience/town.ts` |
| The strip mown, in tiles, on the light ground and in the mid blocks | `strips` in `town/mown.gen.json` (docs/agents/44-loading.md) |
| The free fall and the parachute | `apps/client/src/glide/` (docs/agents/37-glide.md) |

- **A flight every quarter of an hour from 9 to 20**, 8 min 40 s, by the shared clock as the balloon: nothing about it is sent but the riders' `aboard`. Called off by the same rule as the balloon, settled 5 min before it goes, never in the air.
- **600 m up**, not higher: a phone sees the ground 2 km away through the haze, and from 1000 m nothing.
- **The jump**: over the field, from 4 min 24 s after it starts, the door is open for 36 s. X, or walking out, jumps (`Deck.jump` in `vehicles/deck.ts`): the body is put clear of the side with the plane's speed, and `skyJump` does the rest (docs/agents/37-glide.md). Nobody is ever put out: who stays lands with it.
- After a change to its way `flight.test.ts` says where it jerks, leaves the strip on its wheels, or comes too near something.
- **Whoever is in it stays in it** until it stands again; a reload wakes where one last stood on the ground.
- Made up: no make, name or registration.
- After new ground there (`pnpm build-tile`, a far block) `field.test.ts` says where the written heights are wrong, and prints them as they are.
- Dev, in any build: `?flygplan=<min>` lets it fly night and day, the timetable so many minutes on. `?probe=1` adds `__elmhood.airplane()`. Try `?flygplan=0&pos=2002.96,-2447.04,2.69` and press X.
