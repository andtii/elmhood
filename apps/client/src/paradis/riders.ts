// Who else is on Paradisfjället, for the game behind the portal (berget/live.ts): the players near the portal, as the
// town's connection has them, but for those one has blocked.
import type { Net } from '../berget/live.ts';
import { play } from '../games/state.ts';
import { online, remotes } from '../net/net.ts';
import { isBlockedId } from '../safety/store.ts';

export const riders: Net = {
    online,
    me: () => play.myId,
    *others() { for (const [id, r] of remotes) if (!isBlockedId(id)) yield { id, pid: r.pid || `#${id}`, name: r.name, samples: r.samples }; },
};
