// The post's rounds (apps/client/src/townsfolk/post.ts) by town: the mailboxes of every garden, laid out as the game does it with the
// ways over the tiles' edges. Made in the thread that has just worked those out (beside.ts), by the tiles it has loaded.
import { roundsOf, type Box, type Rounds } from '../../apps/client/src/townsfolk/post.ts';
import { garagesOf } from '../../apps/client/src/world/gardens/garageDrives.ts';
import type { Edges } from '../../apps/client/src/world/gardens/overEdges.ts';
import { planMail } from '../../apps/client/src/world/gardens/plan.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { byHand, standingIn } from '../../apps/client/src/world/standing.ts';
import { almhultTileIds, townKeys, townTileIds } from '../pipeline/src/town-tiles.ts';
import type { Loaded } from './loadedTiles.ts';

const two = (v: number) => Math.round(v * 100) / 100;

/** The mailboxes in a tile's gardens, as they stand. */
export function mailIn({ t, streets, hand }: Loaded, edges?: Edges): Box[] {
    const site = siteOf(t, [...(streets ? standingIn(streets) : []), ...byHand(t.id)]);
    return planMail(t, (b) => hand.has(b), site, garagesOf(streets), edges).map((x) => [two(x.x), two(x.z), two(x.yaw)] as const);
}

export function postRounds(root: string, ways: Record<string, Edges>, tiles: ReadonlyMap<string, Loaded>): Rounds {
    const of = (ids: readonly string[]) => roundsOf(ids.flatMap((id) => { const l = tiles.get(id); return l ? mailIn(l, ways[id]) : []; }));
    return Object.fromEntries([['', almhultTileIds(root)] as const, ...townKeys(root).map((k) => [k, townTileIds(root, k)] as const)].map(([k, ids]) => [k, of(ids)] as const).filter(([, r]) => r.length));
}
