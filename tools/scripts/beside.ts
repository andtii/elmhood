// What the client's build has made of the town's data (vite.config.ts), each in a thread of its own from the start of the build,
// beside the bundling and each other: one after the other they took three quarters of a build. Each is made by the module
// that `pnpm dev` asks for it too, and is the same bytes wherever it is made.
//
// A new one: a line in MADE, and in its plugin `made = beside('<name>', root)` when the build starts, awaited where it is used.
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const MADE = {
    /** Paradisfjället */
    mountain: async (root: string) => (await import('./mapCache.ts')).mountainFile(root),
    /** the kommun for the flying game, packed (7: a twentieth larger than 9, in a sixth of the time) */
    flygland: async (root: string): Promise<Uint8Array> => gzipSync((await import('./flygland.ts')).landBytes(root), { level: 7 }),
    /** the mid layer's blocks, by their file's name */
    mid: async (root: string) => new Map((await import('./midblocks.ts')).renderMid(root)),
    /** the townsfolk's networks as code, by town ('': Älmhult) */
    walk: async (root: string) => (await import('./walkCode.ts')).walkCodes(root),
    /** the town for a load test, as JSON */
    loadTown: async (root: string) => JSON.stringify((await import('./loadtown.ts')).buildLoadTown(root)),
    /** the gardens' ways over their tile's edge, as JSON: told first; then the post's rounds by the same tiles, as JSON too */
    edgeWays: async (root: string, tell: (ways: string) => void) => {
        const tiles = new Map(), ways = (await import('./edgeWays.ts')).edgeWays(root, undefined, tiles);
        tell(JSON.stringify(ways));
        return JSON.stringify((await import('./postRounds.ts')).postRounds(root, ways, tiles));
    },
};
type Made = { [K in keyof typeof MADE]: Awaited<ReturnType<(typeof MADE)[K]>> };

/** `name`, begun at once in a thread of its own; `first`: gets what it tells before it is done. Whoever awaits it hears of what went wrong. */
export function beside<K extends keyof Made>(name: K, root: string, first?: (told: string) => void): Promise<Made[K]> {
    const made = new Promise<Made[K]>((ok, fail) => {
        const w = new Worker(join(root, 'tools/scripts/beside.ts'), { workerData: { beside: name, root } });
        w.on('message', (m: { told: string } | { made: Made[K] }) => ('told' in m ? first?.(m.told) : ok(m.made)));
        w.once('error', fail);
        w.once('exit', (code) => fail(new Error(`${name}: its thread ended (${code}) with nothing made`)));   // (after the message: nothing)
    });
    made.catch(() => {});
    return made;
}

if (!isMainThread && (workerData as { beside?: string } | null)?.beside) {
    const { beside: name, root } = workerData as { beside: keyof typeof MADE; root: string };
    parentPort!.postMessage({ made: await MADE[name](root, (told) => parentPort!.postMessage({ told })) });
}
