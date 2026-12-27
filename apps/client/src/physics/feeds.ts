// Poses published by layers that draw things moving by their own rules (deer, boar, commuters):
// each frame a layer writes the ones near the player into its feed; MoverBodies.tsx turns every
// feed into kinematic capsules (capsules.ts) each tick. Plain data, so the layers need no physics
// context. The item pools only grow (no per-frame allocation).

export type FeedItem = { key: string; x: number; y: number; z: number; r: number; h: number };
/** `items[0..n)` are current, as of `t` (performance.now() ms when they were written). */
export type Feed = { n: number; t: number; items: FeedItem[] };

export const feeds = new Map<string, Feed>();

/** Bodies of layers farther than this from the player get no capsule (m). Farther for whoever drives fast (taxi/around.ts), who has to stop for them. */
const AT_LEAST = 30;
export let FEED_RANGE = AT_LEAST;
export const feedsReach = (m: number) => { FEED_RANGE = Math.max(AT_LEAST, m); };

export function feed(name: string): Feed {
    let f = feeds.get(name);
    if (!f) feeds.set(name, f = { n: 0, t: 0, items: [] });
    return f;
}

/** Adds an item (feet at x, y, z; radius r, height h) to the feed. */
export function feedPush(f: Feed, key: string, x: number, y: number, z: number, r: number, h: number) {
    const it = f.items[f.n] ??= { key: '', x: 0, y: 0, z: 0, r: 0, h: 0 };
    f.n++;
    it.key = key; it.x = x; it.y = y; it.z = z; it.r = r; it.h = h;
}
