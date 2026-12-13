/// <reference types="vite/client" />
/** The townsfolk's walking network (vite.config.ts, `walkNet`). */
declare module 'virtual:walknet' {
    const nets: Record<'walk' | 'ride', import('./townsfolk/net.ts').NetJson> & { people: number };
    export default nets;
}
/** The region's towns' walking networks, each fetched only near it (vite.config.ts, `walkNet`). */
declare module 'virtual:walknets' {
    const towns: Record<string, () => Promise<{ default: Record<'walk' | 'ride', import('./townsfolk/net.ts').NetJson> & { people: number } }>>;
    export default towns;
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
