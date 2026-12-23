# 27. Townsfolk (core area `townsfolk`)

Design and stages: `docs/design/townsfolk.md`.

| What | Where |
|---|---|
| The walking network: pavements, footways, corners, crossings, doors, built from `town/` into a lazy chunk (`virtual:walknet`); never committed | `tools/scripts/walknet.ts` (tested; run it to see what it finds), `walkNet()` in `apps/client/vite.config.ts` |
| The network in the client and the route search (pure, tested) | `packages/walk/src/net.ts` |
| Who lives here and which walks they take on a day (pure, tested) | `apps/client/src/townsfolk/plan.ts`, `clock.ts` |
| The cycling network: the middle of streets and cycle paths and how far to the right one keeps (in the same chunk); the way from door to door on a bicycle (pure, tested) | `tools/scripts/ridenet.ts`; `packages/walk/src/ride.ts` |
| What they do and wear in the weather; who stops at the billboard or gathers outside an event (pure, tested); umbrellas | `apps/client/src/townsfolk/mood.ts`, `gather.ts`; `umbrella.ts` |
| What somebody has along: a dog, a pram, a small child, a bicycle | `apps/client/src/townsfolk/company.ts`; the dogs, what they do and drawing them (tested): `wildlife/dogs.ts`, where they stop to sniff: `sniffs.ts` |
| One walk along its route, waiting for cars (pure, tested) | `packages/walk/src/walk.ts` |
| Who takes the bus: waiting at the stops, getting on and off the real buses (the rules pure, tested) | `apps/client/src/townsfolk/riders.ts`; `busFolk.ts` |
| Who is near the player now; drawing them | `apps/client/src/townsfolk/town.ts`, `Townsfolk.tsx`, `pawns.ts`, `looks.ts` |

- Like the commuters, townsfolk are not network entities: 6 000 residents, their homes, errands and looks come from seeds, and their places from the server clock. Keep it that way: no `Math.random` in anything that decides where somebody is.
- **The region's towns** (section 44) have people of their own: a walking network per town (`virtual:walknet/<key>`, from its own roads, tiles and `town/areas/<key>/places.gen.json`: `readTown(root, key)`, so its people go to its own shops, cafés, schools and sports), with as many people to its homes as Älmhult has to its (`townPopulation`; Diö some 500). OSM maps little built-up land round the towns, so there every plain building drawn as a house (town-kit's `isHouse`, as the gardens) is a home (`anyHouse`); Älmhult keeps its own rule. Only Älmhult's people gather at the calendar's events (`gathersAt`). A town's network is fetched only near it, by the same rule as its cars (`nearTown`, `world/stream/towns.ts`), and the people drawn are that town's (`followPlayer` in `townsfolk/state.ts`): a player in Älmhult never downloads another town's.
- Their hour is the town's (`?time=`, `?date=`: section 24). Under `?time=` they live through the 20 minutes from that hour, over and over. `?townsfolk=off` hides them.
- Homes, work places and benches come from the tiles; shops, cafés, schools and sports grounds from `town/places.gen.json` (section 25), with their doors and opening hours: people go there only while it is open.
- Cars don't see townsfolk: townsfolk wait at the kerb, cyclists brake where they meet a bigger street and keep in for a car from behind (each client by its own cars, which are the same for all) and catch up after. They wait at closed level crossings too (section 57).
- **The post** (`townsfolk/post.ts`, tested; `postHere.ts`, `trolley.ts`): weekday mornings from nine, never on a day off (`dayOff` in `packages/protocol/src/dayOff.ts`), carriers in yellow go with a trolley from mailbox to mailbox. The rounds are in `/post.json`, made with the client's build out of the gardens' own mailboxes (`tools/scripts/postRounds.ts`; `planMail` in `gardens/plan.ts`): a change to where a mailbox stands needs nothing more. Fetched only on such a morning, and a round is made only near the player.
- Some of those at home sit a while on a bench near home when nothing falls and it isn't cold, each on a place of its own (`plan.ts` `sit`, `seatBenches`; `mood.ts` `sitsOut`; drawn by `bench.ts`). A player sitting on that place has it: the townsperson stands in front.
- They glance at a player who passes, wave back (G, the emote wheel) when they can see it, and stop on the way to look at the billboard. Waves and glances are each client's own; the stop is part of the shared walk.
- In rain and snow fewer are out (least those going to work, school or out with the dog), they hurry and put umbrellas up; below 5 °C they wear hats, scarves and jackets, above 17 °C t-shirts. All from `environment` and the forecast (section 24).
- People gather outside an event that the town's calendar really lists (`source` `live`), never at a celebration (`FESTIVE` in `gather.ts`).
- The browser check turns them off for every step but `folk`, so nobody walks into a run.
- From November to March a few of them walk as snowmen (section 63).
- **People in their gardens** (`townsfolk/yardwork.ts`, pure, tested on every tile; `Gardeners.tsx`, `tools.ts`): by the house's id, the day and that hour's weather somebody comes out of the front door for a quarter of an hour, 9 to 19: shovels snow or sweeps along the path or drive, rakes, mows, waters. The same on every page; at most the three nearest are drawn. Never at a house made by hand, nor in a garden seen in life (`looks.ts` `garden`). Where one can be in a garden is `world/gardens/room.ts` (the cats' too), in the tile worker. `?gardeners=all`, or `mower`, `rake`, `can`, `broom`, `shovel`; `__elmhood.gardeners()`.
- **Children at the playgrounds** (`playing/`, pure parts tested on every one; `Children.tsx`): a grown-up and one to four children, by the ground, the half hour and its weather, by day only; they come by a path and go by it, from no house. Each round of a minute everyone has something else: the swings, seesaws, spring horses and slides one can use oneself (`swings/`), the sandpit, the beam, a ball. `ground.ts` (the tile worker) has the ways between what stands there, `visit.ts` where each is at a moment. A seat a player has is the player's. `?children=all` or `off`; `__elmhood.children()`.
- Figures a layer has out by name for a while (those in their gardens, these children) go through `townsfolk/cast.ts`: made one a frame, shadows, bodies, voices, the wave.
- No celebrations: ordinary days only.
