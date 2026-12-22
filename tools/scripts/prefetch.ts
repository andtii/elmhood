// Which built files the page fetches ahead, at the lowest priority, once it has loaded: the game's own
// file (apps/client/src/Game.tsx), the physics engine, and every file they import, less what the page has loaded already.
// The browser keeps them, and the game starts from them when the player walks in (start/load.ts).
// Pure: vite.config.ts's `prefetchGame` hands it the bundle.

/** What prefetchList needs of one chunk of the bundle. */
export type ChunkInfo = {
    fileName: string;
    /** the module the chunk stands for (null when none) */
    facadeModuleId?: string | null;
    /** the modules in it: one that several import has a chunk that stands for none */
    modules?: string[];
    /** files it imports statically (they load with it) */
    imports: string[];
    /** its CSS */
    css?: string[];
    /** other files that come with it at once (the physics engine's WebAssembly; not what a chunk only may ask for) */
    assets?: string[];
};

/** Every file `from` loads with it: itself, what it imports, and so on, with their CSS and other files. */
export function closure(chunks: Map<string, ChunkInfo>, from: string[]): Set<string> {
    const seen = new Set<string>(), todo = [...from];
    while (todo.length) {
        const f = todo.pop()!;
        if (seen.has(f)) continue;
        seen.add(f);
        const c = chunks.get(f);
        if (!c) continue;
        for (const f of [...c.css ?? [], ...c.assets ?? []]) seen.add(f);
        todo.push(...c.imports);
    }
    return seen;
}

/** The chunk with the module whose path ends with `module`: the one that stands for it, else the one it is in; not the entry. */
export function chunkOf(chunks: ChunkInfo[], entry: string, module: string): ChunkInfo | undefined {
    const is = (id: string | null | undefined) => (id ?? '').replace(/\\/g, '/').endsWith(module), others = chunks.filter((c) => c.fileName !== entry);
    return others.find((c) => is(c.facadeModuleId)) ?? others.find((c) => c.modules?.some(is));
}

/** The files to fetch ahead for the chunks of the modules whose paths end with `modules`, given the page's
 *  entry chunk `entry`: the chunks and all they load, less what the entry loads. A module without a chunk adds none. */
export function prefetchList(chunks: ChunkInfo[], entry: string, modules: readonly string[]): string[] {
    const byName = new Map(chunks.map((c) => [c.fileName, c]));
    const from = modules.flatMap((m) => chunkOf(chunks, entry, m)?.fileName ?? []);
    const loaded = closure(byName, [entry]);
    return [...closure(byName, from)].filter((f) => !loaded.has(f)).sort();
}
