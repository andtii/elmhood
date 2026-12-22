// The physics engine's binary, fetched by its script in a built client (vite.config.ts `physicsFile`). It was a part of
// the script before; as a file of its own it can fail by itself, so it is asked for again as the build's scripts are.
import { chunkFailed, TRY_AGAIN_MS } from '../version/watch.ts';

/** The file at `url`, asked for again after each of `waits` (ms); the first failure asks whether a newer version is out. */
export async function physicsFile(url: string, waits: readonly number[] = TRY_AGAIN_MS): Promise<Response> {
    for (let n = 0; ; n++) {
        try {
            const r = await fetch(url);
            if (r.ok) return r;
            throw new Error(`${url}: ${r.status}`);
        } catch (e) {
            chunkFailed();
            if (n >= waits.length) throw e;
            await new Promise<void>((done) => setTimeout(done, waits[n]));
        }
    }
}
