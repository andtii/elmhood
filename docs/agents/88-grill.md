# 88. The fireplaces one can light (core area `grill`)

A ring of stones with a grate over it and benches round: "Tänd grillen" (X, a tap) lights it, and it burns ten minutes for everybody.

| What | Where |
|---|---|
| Where they are, how long a fire burns, how strongly it does at a moment, the messages (pure, tested) | `packages/protocol/src/fires.ts` |
| Who may light one (somebody within reach, when it doesn't burn), till when each burns; tests | `server/src/fires.velt`, `World.fire` and `firesTick`; `server/tests/fires.test.velt` |
| The stones, the grate, the logs, the benches and their seats (pure, tested) | `apps/client/src/grill/model.ts` |
| Drawn and solid near the player, the flame, its light, the smoke | `apps/client/src/grill/Grill.tsx`; the flame itself is shared with the balloon: `world/flame.ts` |
| Its sound, heard 32 m away from where it is: the flames' flutter and the wood snapping (the numbers pure, tested) | `apps/client/src/grill/sound.ts`, ticked by `ambience/townSounds.ts` |
| The prompt, and lighting it | `apps/client/src/grill/GrillPrompt.tsx`, `state.ts`; what the server last told: `fires.ts` |

- **A new one is a line in `FIRE_PLACES`**: its middle and the way its gap lies. They are to lie more than 220 m apart: one is made at a time.
- The server sends all the fires when one is lit and to whoever comes (`fires`); nothing is sent when one goes out, as every page knows when. A server that restarts has forgotten them.
- The fire's light is worked out in the fireplace's own material and laid on the grass as a disc; there is no light of three.js' in it, which would make every shader in town anew. People aren't lit by it.
- No one is hurt by it: the stones and the post are solid, the flame isn't.
