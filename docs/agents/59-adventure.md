# 59. Liatorp Adventures (core area `adventure`)

A friendly adventure inside Liatorp's borders (`town/region.json`): you go up in level by helping people in the village, earn kronor (the player's one purse, `apps/client/src/wallet/`: getting paid, paying, and `cannotBuy`, the check every shop makes; kept as `elmhood:wallet`), and buy or are given armour. No fighting and nothing magical: the quests are chores and errands (cucumbers and tomatoes for ICA, mowing the football pitch, books back to the school, pizzas to front doors, teddies lost by the preschool, feeding the ducks).

| What | Where |
|---|---|
| The border and the offer ("Gå in i Liatorp Adventures?", J), leaving 60 m outside | `apps/client/src/adventure/zone.ts`, `store.ts` (`offerUp`), `AdventureHud.tsx` |
| People, beds, pitch, books, litter, teddies, hydrants, doors, ducks (world coordinates; a test keeps them off buildings, water and props) | `adventure/places.ts`, `places.test.ts` |
| Quests, their goals, rewards and states (pure, tested) | `adventure/quests.ts` |
| Levels and the save (pure, tested): `xpToNext(l) = 100 + 50·(l−1)`, max `ADV_MAX_LEVEL` | `adventure/progress.ts`; `packages/protocol/src/adventure.ts` |
| Armours (by level, or bought at ICA) and the shop (pure, tested) | `adventure/shop.ts`; the looks in `kuller/costume.ts` (`lia-*`) |
| Mowing: the south half of the pitch in about 5 m cells | `adventure/mow.ts` |
| Drawing the people, items, beacons, grass, mower and ducks | `adventure/World.tsx`, `models.ts` |
| Corner chip (level, XP, coins, "Hoppa ur"), tracker, talk prompt, the panel (`'aventyr'`) | `adventure/AdventureHud.tsx`, `adventure.css` |
| Going in and out: a fade, a move to Greta (in) or back to where you went in (out), the adventure's look (`body.adv-world`: warmer colours, soft dark corners) | `adventure/travel.ts`, `adventure.css` |
| Snags: half way through a quest something goes wrong (the plants are dry, the mower runs out of petrol, a gust takes the bag, Sigge the dog runs off) and is put right by fetching, asking someone, a timing game, catching or showing the way (pure, tested) | `adventure/twists.ts`, `twists.test.ts`; drawn by `Snags.tsx` and `snagModels.ts`; the timing game `Timing.tsx` |

- **A world of its own.** Players in the adventure see, bump into, chat with and hear only each other, and those outside only those outside (`sameWorld` in `wear.ts`, used by `RemotePlayers.tsx`, `RemoteBodies.tsx`, `chat/Chat.tsx`, `map/Map.tsx` and `voice/mesh.ts`; calls between friends still go through). The houses are the same.
- **Almost nothing on the network.** The people and the things to pick up are worked out on each client. Only the level (`EntityState.adv`, 1–20, checked by `playerAdv` on the server) and the armour (`EntityState.costume`, a name `playerCostume` knows) are sent. Progress is kept on the device (`elmhood:liatorp`), as `privacy.ts` says.
- **Keep it kind.** No violence, no weapons, no magic or spooky things in a quest, an armour or a line. Armour is for looks.
- A new quest is a new entry in `QUESTS` with its places in `places.ts`, and its snag in `TWISTS`; run `places.test.ts` so nothing stands in a house, a garden or a lake (a runaway's whole ring is checked).
- A snag holds its quest up (nothing of the goal is counted) until each of its steps is done; it comes once per time the quest is taken. A runaway is slower than running and tires, so walking catches it in the end.
- Dev: `?pos=7797,-12583,0` stands you next to Greta, who hands out the first quest. Clear `localStorage['elmhood:liatorp']` to start over.
