# 83. Fishing off a jetty (core area `fiske`)

| What | Where |
|---|---|
| A round: a minute, the float lying still, a fish nibbling, then biting; pulling while it bites lands it (pure, seeded, tested) | `apps/client/src/fiske/game.ts` |
| Where one fishes: the outer end of each bathing place's jetty (section 71), facing out; where the float lands (pure, tested) | `apps/client/src/fiske/spots.ts` |
| The round on the page: starting, the frame tick by the clock, the end (this device's best, the shared top list: `apps/client/src/games/pageScore.ts`, the gym's too) | `apps/client/src/fiske/state.ts` |
| The prompt "Fiska" (X, zone E) and the card in its place while one fishes (Dra!, Sluta) | `apps/client/src/fiske/FiskeHud.tsx`, `fiske.css` |
| The rod, the line and the float on the water | `apps/client/src/fiske/Fiske.tsx` |

- Walk out to the end of a jetty at Bökhults, Möckelns, Diö, Välje, Sandörens or Vägla badplats: "Fiska" (X, the gamepad's RB, a tap). One stands there facing the lake; walking is off until one stops.
- The float lies still, then bobs (a fish nibbles), then goes under: **Dra!** (Space, Enter, A, or the button) while it is under lands the fish. Too early scares it off, too late lets it go. Mört 10, abborre 25, gädda 80 (rare, and the quickest to let go).
- A round is a minute of real time (`ROUND_S`), counted by the clock and not the frame's dt. Esc, B or Sluta stops; "Fiska igen" casts anew, but only a second after the end (`AGAIN_MS`), so a late Dra! shows the result. Keys typed in a text field (the chat) are letters, and an open panel gets its own Esc.
- A round is told by its number (`fiske.n`), never by `===` on `fiske.round`: a signal hands back a proxy. The place on the list shows only for the round it was sent for (`state.test.ts`).
- On a narrow screen the card is low, so the float (cast 10 m out, a little to the rod's side) shows above it.
- **Scores** go as the arcade's do (section 42): this device's best (`keepBest`), and `/api/scores` with the game `fiske` (`TOWN_GAMES` in `packages/protocol/src/scores.ts`, pace in `SCORE_PACE`; `game.test.ts` holds a perfect player and random pulls under half of it). It is on Topplistor as "Fiske".
- Each player fishes on their own page: nothing is sent but the score. Other players see one standing at the jetty's end.
- A new place to fish is a new bathing place's jetty (`swim/places.ts`); `spots.test.ts` checks the float lands over water.
