# 81. The jump plane at Älmhults flygfält (core area `airplane`)

A plane up from the airfield north-east of town, and down by parachute (issue #723). Being built; the plan, its parts and what was measured: `docs/design/airplane.md`.

| What | Where |
|---|---|
| The strip as the map has it, the ground along it written down (it must be known where no tile is loaded), the markers, the windsock's place (pure, tested against the ground the game draws) | `apps/client/src/airplane/field.ts` |
| The markers with their glow in the dark (a glow only: no lamp in the map of light), the windsock turned by the wind | `apps/client/src/airplane/Field.tsx`; the sock itself `world/windsock.ts`, the tower's roof's too |
| The strip mown, in tiles, on the light ground and in the mid blocks | `strips` in `town/mown.gen.json` (docs/agents/44-loading.md) |
| The free fall and the parachute | `apps/client/src/glide/` (docs/agents/37-glide.md) |

- After new ground there (`pnpm build-tile`, a far block) `field.test.ts` says where the written heights are wrong, and prints them as they are.
