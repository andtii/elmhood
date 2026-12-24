// The physics engine's binary (vite.config.ts `physicsFile`), a file of its own in a built client. The page fetches it
// ahead while the title screen is up (load.ts) and keeps what came; the engine's script, which runs when the player has
// walked in, takes that. Not a `prefetch` or `preload` link: WebKit, so every iPhone and iPad, fetched the file again.
import { chunkFailed, TRY_AGAIN_MS } from '../version/watch.ts';

let ahead: { url: string; bytes: Promise<ArrayBuffer | null> } | null = null;
const whole = (url: string) => new URL(url, location.href).href;

/** Fetch the file at `url` now, after whatever else is on its way. (Read to its end: what nobody reads stops coming.) Resolves
 *  with what came, null when it didn't. */
export function physicsAhead(url: string): Promise<ArrayBuffer | null> {
    ahead ??= { url: whole(url), bytes: fetch(url, { priority: 'low' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) };
    return ahead.bytes;
}

/** The file at `url`: what was fetched ahead, or else fetched now and asked for again after each of `waits` (ms); the
 *  first failure asks whether a newer version is out. */
export async function physicsFile(url: string, waits: readonly number[] = TRY_AGAIN_MS): Promise<Response> {
    const early = ahead?.url === whole(url) ? ahead.bytes : null;
    ahead = null;
    const bytes = await early;
    if (bytes) return new Response(bytes, { headers: { 'content-type': 'application/wasm' } });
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
