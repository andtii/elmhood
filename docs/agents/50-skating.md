# 50. Ice rinks (core area `skating`)

A school rink (spolad isbana) in a cold winter: whoever steps on the ice gets skates, a helmet and a scarf whose ends flutter behind, and glides. The rest of the year it is an asphalt court inside its boards.

| What | Where |
|---|---|
| A tile's rinks: middle, the way the long side runs (`yaw`, radians from +x towards +z), length, width, corner radius; found by path like `games.json` | `town/tiles/<id>/rinks.json` (keep the wood off it with the tile's `clearings.ts`) |
| Inside or not, the outline with its two gates, the level pad's height, the ice's weather with its hysteresis (ice from −1 °C in December–February, back above +3 °C), stepping on and off, the glide (pure, tested) | `apps/client/src/skating/rink.ts` |
| Whether the rinks are ice and whether the player skates, five times a second | `apps/client/src/skating/state.ts`, used by `player/Player.tsx` |
| The pad, banked down to the ground (twice as wide as it is high), the boards with a gate in the middle of each long side, four lamp posts (`addLamps`; their panes and halos glow at night), the ice or the court: made near the player once its ground is there; pad, bank and boards are one trimesh collider; the pad is a floor for landing (`addFloor` in `world/terrain.ts`), and whoever stood there before it was made is lifted onto it (`floorOver`, asked by `player/Player.tsx` when a floor has come: every raised floor's, the skateparks' and the jetties' too) | `apps/client/src/skating/Rinks.tsx` |
| The figures' `skate` (long gliding strides, each leg pushing out to its side, arms swinging wide) | `apps/client/src/kuller/animate.ts`; the skates, helmet and scarf `skating/gear.ts`, hung on by `kuller/avatar.ts`; colours from the figure's seed |
| The blades' scrape for each push, a long one when stopping hard | `apps/client/src/skating/sound.ts` |

- On the ice (0.3 m inside its edge; off again 0.6 m outside) W pushes up to 5.2 m/s (8.5 with Shift), and let go the skates glide on for seconds. Not flying, riding, seated or in a game; held still or after a jump the glide stops at once. `anim` is `skate`, so others see it without a new message.
- The DEM is rough, so a rink stands on a level pad over the highest ground under it, its bank walkable; set its long side along the slope's contour to keep the bank low.
- Dev, in any build: `?rink=ice` or `?rink=court` holds the season whatever the weather; `?rinks=off` leaves them out (`pnpm perf --off rinks`, spot `rink`). `?probe=1` adds `__elmhood.skating()`.
