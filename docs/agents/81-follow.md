# 81. Following another player (core area `follow`)

| What | Where |
|---|---|
| Whom one may follow, and each step after them: which way, how hard, running, jumping to their side (pure, tested) | `apps/client/src/follow/follow.ts` |
| Whom one follows, read by the player each frame; the words shown | `apps/client/src/follow/state.ts` |
| The button "Följ <namn>" / "Sluta följa <namn>" | `apps/client/src/follow/Follow.tsx`, `follow.css` (in `Rest.tsx`, `<Late of="Follow" />` in `Game.tsx`) |
| Where the player takes it instead of the stick | `followTick` in `apps/client/src/player/Player.tsx` (one call, before `intent.ahead`) |

- Standing within 4 m of another player (not one you have blocked), the button "Följ <namn>" shows above the jump button and the mic, on a phone and on a computer alike. Pressed, the player walks after them on their own: it stops about 2 m behind, starts again at 3 m, runs beyond 7 m, and jumps to their side (a teleport, `land: 'beside'`) when they are more than 30 m ahead or 4 m higher or lower (a bus, a train, the map, a flight).
- It walks with the player's own body, so walls, water and houses stop it as they stop anybody; only the jump goes past them.
- It ends with the player's own walking (stick, WASD), "Sluta följa", getting on a bicycle, a board, a seat or the like, or when the one followed has been gone for 5 s (a reconnect clears everybody for a moment). The words say which.
- Nothing is sent: the one followed sees an ordinary player walking after them. Like the emotes, it is the player's own doing.
