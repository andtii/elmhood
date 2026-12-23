// How much a visitor fetches before the title screen shows, and before one can stand in town: the scripts, styles and
// WebAssembly that always come first, compressed. The build weighs them (vite.config.ts `startSize`) against what they
// weighed when somebody last looked (apps/client/start-size.json) and stops when one of the two has grown by more than a
// tenth: on slow 4G 200 kB are a second. Pure. Not in it: the tiles, fonts and what is asked for as the game runs.
import { gzipSync } from 'node:zlib';
import { chunkOf, closure, prefetchList, type ChunkInfo } from './prefetch.ts';

/** kB, compressed: before the title shows; and after it, before one stands. */
export type StartSize = { title: number; game: number };
/** How much one may grow (a share of what is written down). */
export const MORE = 0.1;

/** The files of both. `entry`: the page's script; `titleToo`: what the title screen imports as it draws; `game`: the modules one can't stand without. Throws when one of them is in no
 *  file of its own: it would not be weighed. */
export function startFiles(chunks: ChunkInfo[], entry: string, titleToo: readonly string[], game: readonly string[]): { title: string[]; game: string[] } {
    for (const m of [...titleToo, ...game]) if (!chunkOf(chunks, entry, m)) throw new Error(`${m} is in no file of its own, so the start's size can't be weighed: has it moved? (vite.config.ts weighStart)`);
    const byName = new Map(chunks.map((c) => [c.fileName, c])), title = new Set([...closure(byName, [entry]), ...prefetchList(chunks, entry, titleToo)]);
    return { title: [...title].sort(), game: prefetchList(chunks, entry, game).filter((f) => !title.has(f)) };
}

export const packed = (body: string | Uint8Array) => gzipSync(body).length;

/** The most each may be (kB) before the build stops. */
const most = (was: number) => Math.floor(was * (1 + MORE));

/** Both numbers and how far they are from stopping the build: every build says it, so one sees it coming. */
export function weighed(now: StartSize, was: StartSize): string {
    const one = (k: keyof StartSize) => `${now[k]} kB of at most ${most(was[k])} (${was[k]} written down)`;
    return `fetched before the title shows: ${one('title')}; then before one stands: ${one('game')}`;
}

/** What is wrong with `now` against `was`, a line each; empty when nothing is. `largest`: the files of each, for whoever has to look. */
export function grown(now: StartSize, was: StartSize, largest: Record<keyof StartSize, string>): string[] {
    const what = { title: 'before the title screen shows', game: 'after it, before one can stand in town' };
    return (['title', 'game'] as const).filter((k) => now[k] > most(was[k])).map((k) =>
        `${now[k]} kB are fetched ${what[k]}, more than a tenth over the ${was[k]} of apps/client/start-size.json. The largest: ${largest[k]}.\n`
        + `  Can it come later (import() it, or whenStanding in apps/client/src/start/standing.ts)? If it must come first, write ${now[k]} there and say why in the pull request.`);
}
