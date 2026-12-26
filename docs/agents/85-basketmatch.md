# 85. Basket 3 mot 3 (core area `basketmatch`)

See `docs/design/basket-match.md`. A live match on the whole court in Haganäs, up to six people, on the shared match engine (60 Hz, 30 frames a second). The shooting game there (Poängjakt, HÄST) is another game, kind `basket`, in `apps/client/src/basket/`.

- `packages/sports/src/basketball.ts` holds the step, the seeded computer and the pack (kind `basketmatch`; pure, tested; Velt compiles it). The steel is the shooting game's (`bkIron` in `packages/protocol/src/basketSim.ts`). After changing it, `basketball.test.ts` keeps the computer's matches and the sides balanced, and `testMatch.ts` must come out the same in Node and Velt.
- `apps/client/src/basketmatch/`: the follower's view in `frame.ts`, the match and the HUD's state in `session.ts`, the lazy arena in `arena.ts` and `room.ts` (shown in place of the town while one plays), `LiveHud.tsx`, `lobby.tsx`, `sound.ts`.
- What a player holds is `apps/client/src/court/input.ts`, one for all the team games; the sides' room is `court/teamRoom.tsx`, this game's names and kit are in `court/sides.ts` (`HOOP_NAMES`, `HOOP_KITS`).
- A board is a tile's `games.json` entry with a `court` 28 × 15; `x`, `z` stand outside the hall, where one jumps to and its sign is.
