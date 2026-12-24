# 80. The refuse truck (core area `refuse-truck`)

One in each town on weekdays, along the streets whose bins are out that day (`places/routine.ts`): Älmhult's from seven, the others' from eleven. None on a day off (`dayOff`), when no bins are out either. Design: `docs/design/refuse-truck.md`.

| What | Where |
|---|---|
| Finding its way through a town (pure); what stands by the streets; running it, `pnpm refuse` | `tools/scripts/refuseWay.ts`; `refuseRoom.ts`; `refuse.ts`; what it wrote, held to the town as it is, in `refuse.test.ts` |
| A day's way as it is kept, and as a bus's timetable of one trip; which days it drives; how big it is | `packages/protocol/src/refuse.ts` |
| Where it is at a moment, tail first too: the buses' plan (`BusShape.back`, `tailFirst`) | `packages/buses/src/plan.ts` |
| Älmhult's cars keep clear of it, as of the buses (section 14): places on it, and one farther behind before it backs (`keptBack`) | `packages/buses/src/road.ts`, `server/src/busroad.velt`; an hour or a day of it: `traffic-soak.ts --truck 3` |
| Which truck the player sees, fetched for that town and day; the day made ready in a worker; when it is solid (pure, tested) | `apps/client/src/refuse/state.ts`; `plan.ts`; `rules.ts` |
| Emptying the bins: whose turn is when (`turnsOf`, from the way's `homes`); how a bin goes to the lift and back by how far into its turn it is (pure, tested); drawing them, with those emptied left askew, their lids ajar | `apps/client/src/refuse/plan.ts`; `bins.ts`; `drawTurning` in `places/Routine.tsx` |
| What its lamps throw round it in the dark: the glow of the amber ones, one side and then the other, the patch on the road, the lamp over the hopper while it stands; phones have the glow alone | `apps/client/src/refuse/lights.ts` |
| Its model; drawing it; its body; its engine and beeps | `apps/client/src/refuse/model.ts`; `RefuseTruck.tsx`; `RefuseBody.tsx`; `refuse` in `ambience/townSounds.ts` |

- **By the shared clock**, as the buses: nothing about it is sent, and it brakes for nobody, cars either: it may come out of a street through one.
- **While it backs it is not solid**, and it becomes solid again only once the player is out of it: a blind street has a fence at its end. Keep it so.
- **The test lets a few be** (a house, a garden or a parked car come in its way, a new home missed), so that nobody who mends a garden has to run `pnpm refuse`. When it fails: run it, and commit what it wrote.
- **A home's turn is `REFUSE_EACH` seconds, and the truck stands still all of it** (tested on every way): with a `dwell` of its own on its route, a vehicle that is late keeps its stop as long and is later at the next.
- A bin at the lift isn't solid. An emptied one stays askew until it goes home in the afternoon; the day's way is kept until then.
- No firm's name, colours or marks on it.
- Dev, in any build: `?refuse=8.5` has it always half past eight on a weekday, `?refuse=off` leaves it out. `?probe=1` adds `__elmhood.refuse()`. Try `?refuse=8.49&pos=-1323,-85` on a Wednesday.
