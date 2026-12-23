# 82. Following another player (core area `follow`)

| What | Where |
|---|---|
| Whom one may follow, each step after them (which way, how hard, running), and what the rest of the game allows (`gate`: friends, blocks, games, the map's one jump a second) (pure, tested) | `apps/client/src/follow/follow.ts` |
| Whom one follows, read by the player each frame (the words go through `hud/say.ts`) | `apps/client/src/follow/state.ts` |
| The button "Följ <namn>" / "Sluta följa <namn>" | `apps/client/src/follow/Follow.tsx`, `follow.css` (in `Rest.tsx`, `<Late of="Follow" />` in `Game.tsx`) |
| Where the player takes it instead of the stick | `followTick` in `apps/client/src/player/Player.tsx` (one call, before `intent.ahead`) |

- Standing within 4 m of another player (not one you have blocked, not someone in a running round of kurragömma, not during a game, not with the map or a panel open), the button "Följ <namn>" shows left of the buttons round the jump button, below the prompts in the middle, on a phone and on a computer alike. Pressed, the player walks after them on their own: it stops about 2 m behind, starts again at 3 m and runs beyond 7 m.
- It walks with the player's own body, so walls, water and houses stop it as they stop anybody.
- **Only after a friend** (`friends/isFriend.ts`) does it jump when they get more than 30 m ahead or 4 m higher or lower (a bus, a train, the map): `teleport(their x, z, …, 'beside')`, which finds a free spot beside them facing them, and only when the map would allow a jump (`jumpWait()`, never in a game). The one followed isn't told and can't say no, and many players are children, so a stranger who gets that far is let go, with a line saying why. A jump that leaves one too far again, or a second jump within 10 s (`AGAIN_MS`: they are up the water tower, in the balloon, on an upper floor, or on a bus that drives off), ends it: "<namn> går inte att följa dit."
- It aims at where they last said they were, not where they are drawn (which glides there over a jump), and jumps only once they have stopped (`lastSpot`). Beyond what the server sends of (about 560 m, the map's jump across town), the town's list of players (`roster`, asked for while following) still has a friend's spot, so one jumps there by the same rules.
- It ends with the player's own walking (stick, WASD), "Sluta följa", getting on a bicycle, a board, a seat or the like, a game starting (`busy()`), the one followed starting a round of kurragömma (it would lead one to their hiding place), blocking them, a stranger getting too far, or the one followed being gone for 5 s (a reconnect clears everybody for a moment): "har lämnat stan" only when the list of players no longer has them, else "är för långt bort för att följa" (`goneWhy`). The words say which.
- Nothing is sent: the one followed sees an ordinary player walking after them. Like the emotes, it is the player's own doing.
