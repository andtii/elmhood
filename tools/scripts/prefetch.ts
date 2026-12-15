// Which built files the page fetches ahead, at the lowest priority, once it has loaded: the game's own
// file (apps/client/src/Game.tsx) and every file it imports, less what the page has loaded already.
// The browser keeps them, and the game starts from them when the player walks in (start/load.ts).
// Pure: vite.config.ts's `prefetchGame` hands it the bundle.

/** What prefetchList needs of one chunk of the bundle. */
export type ChunkInfo = {
    fileName: string;
    /** the module the chunk stands for (null when none) */
    facadeModuleId?: string | null;
    /** files it imports statically (they load with it) */
    imports: string[];
    /** its CSS */
    css?: string[];
};

/** Every file `from` loads with it: itself, what it imports, and so on, with their CSS. */
export function closure(chunks: Map<string, ChunkInfo>, from: string[]): Set<string> {
    const seen = new Set<string>(), todo = [...from];
    while (todo.length) {
        const f = todo.pop()!;
        if (seen.has(f)) continue;
        seen.add(f);
        const c = chunks.get(f);
        if (!c) continue;
        for (const css of c.css ?? []) seen.add(css);
        todo.push(...c.imports);
    }
    return seen;
}

/** The files to fetch ahead for the chunk of the module whose path ends with `module`, given the page's
 *  entry chunk `entry`: the chunk and all it loads, less what the entry loads. None without such a chunk. */
export function prefetchList(chunks: ChunkInfo[], entry: string, module: string): string[] {
    const byName = new Map(chunks.map((c) => [c.fileName, c]));
    const game = chunks.find((c) => c.fileName !== entry && (c.facadeModuleId ?? '').replace(/\\/g, '/').endsWith(module));
    if (!game) return [];
    const loaded = closure(byName, [entry]);
    return [...closure(byName, [game.fileName])].filter((f) => !loaded.has(f)).sort();
}
