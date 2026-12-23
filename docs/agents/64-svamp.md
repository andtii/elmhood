# 64. Mushrooms in the forest (core area `svamp`)

In the forests around town mushrooms grow at random in their season, to be found while walking about (issue #834). There is nothing more to it: no basket, no money, no shop.

| What | Where |
|---|---|
| The kinds, their seasons (by the town's date, whatever the weather), the trees they grow by, the line when one is found (pure, tested) | `apps/client/src/svamp/season.ts` |
| Where the mushrooms stand today, from the tile's forest trees and the date (pure, tested) | `apps/client/src/svamp/patches.ts` |
| The mushrooms found today (`elmhood:svamp`) and the line at the top | `apps/client/src/svamp/store.ts`, `SvampLine.tsx`, `svamp.css` |
| Drawing the mushrooms near the player (one instanced mesh a kind) and finding them | `apps/client/src/svamp/Forest.tsx`, `models.ts`, `sound.ts` |

- **Kinds:** chanterelle (20 June to October; by birch, spruce, pine), yellowfoot (September to December; by spruce), porcini/Karl Johan (August to mid-October; by pine, spruce, birch) and fly agaric (August to mid-November; by birch and spruce). Out of season nothing grows.
- **Finding one:** walk up to it (1.4 m): a line says what it was ("Du hittade en kantarell!") with a soft pop, and it is gone for you for the day. The fly agaric is poisonous and stays: the line says so.
- **Like the deer, the mushrooms are not network entities:** every client places the same ones from `tile.gen.json` and the date (patches by forest trees, a few mushrooms each, clear of trunks, walls and water). A new day, new patches. What one player finds is their own, kept on the device for the day (`privacy.ts` says so): another player still finds the same mushroom.
- Dev: `?date=2026-09-10` shows high season (chanterelles, porcini, fly agaric); `&pos=690,165` puts you in a forest east of town.
