# 57. Level crossings (core area `crossings`)

Design, and what is known of each crossing: `docs/design/crossings.md`.

| What | Where |
|---|---|
| The crossings, and how far along each way a train runs they lie | `town/crossings.json`: the crossings by hand, its `ways` written by `CROSSINGS=write pnpm --filter client exec vitest run src/trains/crossings.test.ts` |
| When each is closed (light, barriers down, train, barriers up), from the trains: one rule for the server and the client (pure) | `packages/protocol/src/crossings.ts` (`closingsOf`, `closedAt`, `barrierAt`) |
| How a train runs into and out of Älmhult and along the line: the arithmetic the rule and the drawing share | `packages/protocol/src/trainRun.ts`; the drawing: `apps/client/src/trains/line.ts`, `plan.ts` |
| The rule held against the trains as they are drawn | `apps/client/src/trains/crossings.test.ts` |
| Cars at them | `setGates`, `gateAhead` in `packages/traffic/src/sim.ts`; `crossings.test.ts` there |
| Where each post, barrier and frame stands, which lamp is lit and when the bell strikes (pure, tested) | `apps/client/src/crossings/layout.ts` |
| The roads over the line out in the country: finding them, the ground under the road, the slabs between the rails (pure, tested); the cross, the towns' own | `apps/client/src/world/light/crossings.ts`, drawn by `light/roads.ts`; `apps/client/src/crossings/post.ts`; the real ones held by `light/realCrossings.test.ts` |
| Drawing the one you are near, with the rails in its street; its posts and barriers, solid | `Crossings.tsx`, `model.ts`; `CrossingColliders.tsx` |
| The bell | `crossing` in `apps/client/src/ambience/townSounds.ts` |
| Buses at them (pure, tested) | `packages/buses/src/waits.ts`, called from `runsAt` in `plan.ts` |
| People on foot and bicycles at them (pure, tested) | `apps/client/src/townsfolk/tracks.ts`, `Town.wait` in `town.ts` |
| The server: closings once a second, the gates of each town's roads | `closingsNow` in `server/src/trains.velt`, `setCrossings` in `traffic.velt`, `stepTraffic` in `world.velt`; `server/tests/crossings.test.velt` |

- Nothing about a crossing is sent. The server and every client work the closings out from `/trains`, so what moves a train in the game must move it in the rule too: a change to how trains run goes into `trainRun.ts`, and the client's test fails when the two part.
- A way of the branch (`track` `branch`) has the crossings on Älmhult's own tracks in `own`, and those past their end (Fälhult) in `crossings` as any way; its trains run over them all at the branch's speed.
- `ways` follows from the railway's data: write it again after `rail.gen.json` or `line.gen.json` has changed (the test fails when it is over 3 m out).
- A car stops at a closed crossing if it can without braking hard, drives onto an open one only with room past it, and one already on it when the light comes on gets off whatever is in its way (it and those in front creep past people and things, and don't wait at the junction). Where there is no room for a car between a junction and the crossing it waits before the junction. Waiting for a train doesn't count as being stuck (`trainAt`).
- What a crossing has is in its line of `town/crossings.json`: `dir` and `half` (the road's way and half its width), `barriers` (half, full, or none: a light and a bell alone), `area` (the town whose roads it is on; `country`: none's, so no car comes there), `tracks` (the sign for one or several), `path` (one beside the road with barriers of its own), `gantries` (frames over the road). What is known and what is a guess: the design.
- Between and beside the rails in a street lie slabs of concrete (`railsIn` in `model.ts`, the same grey and length as out in the country), a stop line before each way in and a cabinet with the works, whose place is a guess by rule (`layoutOf`). No manhole or mended patch lies on a track, and no line is painted on the slabs.
- **A signal's lamp**, here and on the railway (`trains/Signals.tsx`), is a lens (`world/lens.ts`, its rings and its shine: `lensMaterial.ts`) under a `hood`. The material's colour, or its instance's, says what it shows: brighter than 0.5 is lit.
- The red and the yellow of a crossing with lights shine back at one's flashlight and one's car's lamps, as the road signs do (`reflective` in `sky/reflex.ts`, told by the colour which pixels). So do the crosses in the country (`RoadBatch.crosses`, one mesh for them all); the one on foot in a town (Gölshult) doesn't: it is in the signs' poles. Their paint: `crossings/paint.ts`.
- The slabs and rails lie on the street's surface, so at a crossing in the list the street makes room for them (`world/ground/atTracks.ts`, pure, tested): kerbs and pavements go down level with the asphalt over the slabs and up again beside them (`trackAt`), and the track's own bed lies under the street and its pavements, with no sleepers (`streetsOver`, in `rail/trackMesh.ts`).
- A road on the light ground that meets the line at its height needs no line in the list: it is found, and gets its ramps, slabs and a cross without lights. One with lights goes in the list too, and then its posts come from there. A level crossing on a town's tile must be in the list, or in `RAIL_WALKS` (section 28) when one only walks over it (`realCrossings.test.ts`). Every cross, with lights or without, is `post` in `crossings/post.ts`. Out there the road is filled up to the slabs' edges (`fillets`), and where the ground rises to the rails with the road the ballast goes on over it (`heapOf` in `rail/trackMesh.ts`), or the grass would.
- What a real crossing has (barriers, lights, frames, tracks): ask Trafikverket's open data, `RailCrossing`, before guessing.
- Everything goes by the shared clock, so everyone sees the same barrier move. A barrier that is down is solid, and pushes aside whoever it comes down on; players aren't stopped otherwise.
- A bus is where its timetable has it, so its wait is worked out in the timetable's time: it brakes, stands at the line (behind the buses there before it), sets off and makes up the time. Whether it stops is settled when the light comes on. The buses' boards don't count the wait as a delay. The cars keep clear of a bus (section 14), but not of its place at the line: it stands among those that queue there already.
- Dev: `?crossings=down` holds them all closed (`&buses=7.6`: with buses waiting on Skånevägen), `?crossings=off` leaves them out. `__elmhood.crossings()` (`?probe=1`) lists them, `__elmhood.addTrain('sj,-,N,60')` sends a train through in a minute (as `?train=`).
