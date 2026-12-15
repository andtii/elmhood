// Which mid or far blocks there are (mid/index.json, far/index.json): asked for until it comes. Taken for "none" after
// one failure, the page had no ground between the towns, and no track there, until it was loaded again.
import { untilCome } from '../stream/retry.ts';

export type BlockIndex = { blocks: string[]; hash?: string };

/** The index at `url`; none (404: built without them) is an empty one. Null once `gone()`. */
export const blockIndex = (url: string, gone: () => boolean, wait?: (ms: number) => Promise<void>): Promise<BlockIndex | null> =>
    untilCome(async () => {
        const r = await fetch(url, { cache: 'no-cache' });
        if (r.status === 404) return { blocks: [] };
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        return await r.json() as BlockIndex;
    }, gone, (e, n) => { if (n === 1) console.warn('block index:', e); }, wait);
