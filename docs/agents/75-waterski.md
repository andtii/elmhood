# 75. Water skiing at Bökhult (core area `waterski`)

From the jetty in Bökhult, behind a motorboat the game drives (issue #793). Design: `docs/design/waterski.md`.

| What | Where |
|---|---|
| The way: a lead out from the jetty, then a loop; where the boat of a skier is, from the skier alone; whether the passenger boat is in the way (pure, tested on the real lake) | `apps/client/src/waterski/track.ts`, on `vehicles/loop.ts` |
| The skiing: up out of the water, the swing on the rope, the wake, a hop, a trick, a fall, keeping clear of those ahead (pure, tested) | `apps/client/src/waterski/ski.ts` |
| The local player on it, and what is said; run by `player/Player.tsx` | `apps/client/src/waterski/skier.ts`, `state.ts`, `WaterskiHud.tsx` |
| The motorboats, ropes and wakes drawn | `apps/client/src/waterski/Waterski.tsx`, with `vehicles/hull.ts`, `vehicles/wake.ts`, `world/water/wash.ts` |
| The figure's pose; the skis | `kuller/animate.ts`; `elljus/gear.ts` (without the poles) |

- **Controls:** A, D or the stick swing one out; Shift or Spring a faster boat; Hoppa, best over the wake; in the air W, S a somersault and A, D a spin; X back to the jetty. What was held to steer over the wake starts no trick: let go first.
- **A boat for each skier, and nobody sends it.** Others hear only the `anim` (`wski`, `wski-front` and the like, `wski-wait` in the water): the rope is always tight and 12 m long, so the boat is that far ahead of the skier on the way. Whatever moves the skier must keep that (`Ski.place`). At most four boats are drawn, the nearest; of the others only the skier.
- **Safe for children:** a trick begun too late is a splash, and the boat comes back by itself. A boat slows and stops for swimmers and other skiers ahead of it. Who does nothing for 75 s is put on the jetty. Nobody starts while the passenger boat crosses the lead (`leadFree`).
- All year: in a wetsuit while the lake is cold (`wear.ts`). A place out there isn't saved.
- `?probe=1` adds `__elmhood.waterski()`.
