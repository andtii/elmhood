# 58. Hjältedagen (core area `heroes`)

A day's event, on until 17 December 2026 at 11:00 Swedish time (`HERO_DAY_END` in `heroes/day.ts`), then gone by itself for everyone, by the server clock.

| What | Where |
|---|---|
| When it is on (pure, tested); `?heroes=on` / `?heroes=off` | `apps/client/src/heroes/day.ts` |
| Who walks where and does which trick when (pure, tested: loops 3 m from the buildings) | `apps/client/src/heroes/cast.ts` |
| Drawing them, their tricks (green lightning, flying, a stomp's ring, a shield, a spin) | `heroes/Heroes.tsx`, `heroes/effects.ts` |
| Costumes over a Kuller figure (still one mesh) | `apps/client/src/kuller/costume.ts` (`buildFigure(look, child, costume)`) |
| The player's armour: a "Dräkt" choice in the figure creator while the day lasts, kept on the device, sent as `EntityState.costume`; the server passes on only names it knows | `kuller/Creator.tsx`, `heroes/suit.ts`; `packages/protocol/src/costume.ts` |
| The hero emote "Jag är järnmannen" (in the wheel while the day lasts): palm held out, a spoken line and a short riff of our own, heard by those near | `HERO_EMOTE` in `emotes/state.ts`, `iron` in `kuller/animate.ts`, `heroes/ironSound.ts` (played from `kuller/avatar.ts`) |

- Like the commuters, the cast is not on the network: every client works out the same places and tricks from the server clock.
- The tyrant and the heroes are made for the game, in the Kuller style; they copy no film or comic character.
- The riff in `ironSound.ts` is written for the game (power chords): don't swap in a melody from a real song.
- To take it out after the day: delete `apps/client/src/heroes/`, its line in `Game.tsx`, the costume lines in `Player.tsx`, `net.ts`, `RemotePlayers.tsx` and `Creator.tsx` (the "Dräkt" row, and the costume argument in `Preview.ts`), `HERO_EMOTE` and `iron` (in `emotes/state.ts`, `animate.ts`, `avatar.ts`), and this section. `costume.ts` and `EntityState.costume` can stay for the next event.
