# 73. The boat over Möckeln (core area `boat`)

A small passenger boat, made up, between Bökhult, Möckelns badplats and Diö (issue #794), from the jetties of section 71. Design: `docs/design/boat.md`.

| What | Where |
|---|---|
| Its way, its speed and its timetable: where each boat is at a moment (pure, tested on the real lake: deep water under the whole hull, clear of the shores, the jetties and each other) | `apps/client/src/boat/route.ts` |
| What it is like inside: deck, gate, benches, where one gets on and off (pure) | `apps/client/src/boat/plan.ts` |
| Riding it: aboard, a bench, off, the line about the next jetty and the next boat; what is solid of it (tested in a Rapier world) | `apps/client/src/boat/riding.ts`, on `vehicles/deck.ts`; run by `player/Player.tsx` |
| Drawing it, its wake, and the sign with the next departures at each jetty | `apps/client/src/boat/model.ts`, `Boat.tsx`, on `world/timeSign.ts` |

- **By the shared clock**, like the trains: a round takes 40 minutes, two boats half a round apart, so one leaves Bökhult and Diö at :00, :20 and :40, day and night. Nothing is sent and nobody steers it.
- It goes 18 m/s over the lake and 3.5 within 60 m of a jetty, always with its port side, where the gate is, to the jetty.
- **The gate is open only near a jetty** (`GATE_NEAR`), where whoever jumps in can swim ashore. Elsewhere it is shut, and nobody gets over the rail: what is solid of it is higher than what is drawn.
- **Who is aboard** says so in their state as in a train (`aboard`, `packages/protocol/src/aboard.ts`: the boat's name for the train's, one car), and the others draw them at that place in the boat as it is on their page (`vehicles/along.ts`); at 18 m/s their place in the world would be metres late. So the server's seat table gives a bench place to one player.
- A swimmer beside it climbs up on it as on a jetty (`decksAfloat`). A place on the boat isn't saved: a reload lands where one last stood on land.
- After a change to the way: `route.test.ts` says where it is too near a shore, a jetty or the other boat, and whether it still keeps the timetable.
- Dev, in any build: `?boat=600` has the boats 600 s further on in their round. `?probe=1` adds `__elmhood.boat()`.
- **A jump lets go of what one rides** (`letGo` in `vehicles/rider.ts`, called by `player/Player.tsx` before any jump): every kind that joins with `rides` says there how its rider is let out of it. Without it a shut gate takes one back, or one's state goes on saying one is aboard, and the server then lets one start no game.
