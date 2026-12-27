# Utkikstorn: what it is built from

**Made up.** A player's wish: a tower by the branch to Olofström where it leaves the kommun, where one stands and watches the trains, with a board that says
when each of them comes by. Nobody has checked whether anything like it stands there in life, and nothing here claims so.

| What | From |
|---|---|
| The place | As far down the branch as it goes inside the kommun (it crosses the border at about 3535, 6106), 16 m from the track. The branch has no overhead line (`LOOKOUTS` in `apps/client/src/world/lookout/places.ts`) |
| The tracks | The game's own line (OpenStreetMap, © OpenStreetMap contributors) |
| Shape, colours and sizes | Chosen, the same for all the lookout towers: `apps/client/src/world/lookout/tower.ts` |
| The board's times | the branch's freight trains, which are made up (`packages/protocol/src/branchFreight.ts`); the board says so |
