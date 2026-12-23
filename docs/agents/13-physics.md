# 13. Physics (core area `physics`)

| What | Where |
|---|---|
| Design, rules, budget (≤ 2 ms per frame on a mid-range phone) | `docs/design/physics.md` |
| Fixed 60 Hz loop, player motor and body, carriers (trains) | `apps/client/src/physics/` (`loop.ts`, `motor.ts`, `playerBody.ts`, `carriers.ts`) |
| Static colliders per tile (trimeshes): terrain, ground, buildings, barriers, street furniture, rail, tree trunks | `apps/client/src/world/Tile.tsx`, `tileMeshes.ts` |
| Tree trunks: sized from the same placement as the drawing, one trimesh of prisms per tile | `apps/client/src/world/nature/placement.ts`, `apps/client/src/physics/trunks.ts` |
| Loose props (balls, bins, crates, cones), shared between players; the bins and crates off steps, doors, paths and gates (`outOfTheWay.ts`, in the tile worker; `spawn.ts` stays as it is, the streets' data is made from it) | `apps/client/src/physics/props/` |
| Picking up, carrying and throwing a ball, cone or crate (R, gamepad X, touch button): rules and hands | `apps/client/src/physics/props/carry.ts`, `hands.ts` |
| Other players, deer, boar and commuters as kinematic capsules; bumping into them (soft push, capped shove) | `apps/client/src/physics/RemoteBodies.tsx`, `MoverBodies.tsx`, `capsules.ts`, `feeds.ts`, `crowd.ts`, `movers.ts` |
| The station tile's real colliders against the player (trees, lamps, signs, benches, bins, racks); `PHYS_BENCH=1` measures the forest tick | `apps/client/src/physics/tileColliders.test.ts` |

- Everything generated collides, every tree included. A hand-detailed building (`building.tsx`) collides as its generated block, not its detailed shape, unless it also exports `collider(gen)` returning a trimesh (`MeshBuilder.trimesh()`): then that replaces the block, which is how a building you can walk into gets its hollow room (section 18). Meshes in a `tile.tsx` don't collide unless the tile adds its own collider.
- **Riding, the land waits** (`apps/client/src/physics/later.ts`, tested): while the local player is in a train or a bus, a tile's and a light cell's colliders, and a tile's loose props, aren't made as the land comes but queued, and made within 150 m of the vehicle once it goes slower than 6 m/s, all of them once off, within 80 m of it at any speed while the camera is outside it (the ride view keeps out of houses by them), a tile's ground first (one a step) before its hand-made content is built on it, and the ground under a point at once wherever somebody is put down (`PlayerBody.place`). A new collider of the land goes through `solidLater.make`; other players, cars, animals and the vehicles keep theirs. `__elmhood.physics()` says how many wait.
- The engine's WebAssembly is a file of its own in a build (`tools/scripts/physicsFile.ts`: the package has it as text inside its script), fetched ahead with the game's scripts while the title screen is up, after them (`apps/client/src/start/`). After an update of `@dimforge/rapier3d-compat` its test says whether the script is still written that way.
- **Something solid of triangles** is made with `solidMesh(world, R, trimesh)` (`physics/solidMesh.ts`) and taken away with `dropCollider`: Rapier else keeps a second copy of its vertices in the page.
- Static things go into the tile's trimeshes, never one collider each: Rapier's step cost grows with the number of colliders (one capsule per tree made a forest tick 30 times dearer).
