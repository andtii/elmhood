/// <reference types="vite/client" />
/** The townsfolk's walking network (vite.config.ts, `walkNet`). */
declare module 'virtual:walknet' {
    const nets: Record<'walk' | 'ride', import('@elmhood/walk').NetJson> & { people: number };
    export default nets;
}
/** The region's towns' walking networks, each fetched only near it (vite.config.ts, `walkNet`). */
declare module 'virtual:walknets' {
    const towns: Record<string, () => Promise<{ default: Record<'walk' | 'ride', import('@elmhood/walk').NetJson> & { people: number } }>>;
    export default towns;
}
/** The address of the kommun for the flying game (vite.config.ts `flygLand`). */
declare module 'virtual:flygland' {
    const url: string;
    export default url;
}

/** The gardens' ways that go on over their tile's edge, by tile (vite.config.ts, `edgeWays`). */
declare module 'virtual:edge-ways' {
    const ways: Record<string, import('./world/gardens/overEdges.ts').Edges>;
    export default ways;
}
/** A list of tiles: each one's tile.gen.json and streets.gen.json, fetched when it is (vite.config.ts, `tileLists`). */
type TileList = Record<string, [() => Promise<import('@elmhood/town-kit').GenTile>, (() => Promise<import('./world/ground/streetPaint.ts').StreetData>) | null]>;
/** Älmhult's tiles. */
declare module 'virtual:tiles' {
    const tiles: TileList;
    export default tiles;
}
/** The region's towns' lists of tiles, each fetched only when one of its tiles is wanted. */
declare module 'virtual:tiles-towns' {
    const towns: Record<string, () => Promise<{ default: TileList }>>;
    export default towns;
}

/** Where Paradisfjället's mountain is fetched (tools/scripts/mountainFile.ts). */
declare module 'virtual:mountain' { const url: string; export default url; }

/** Styles once more, last in the cascade (Rest.tsx). */
declare module '*.css?last' {}
