// Benches a tile puts up itself (town/tiles/<id>/benches.ts exporting `benches`): where the map has
// none but one would stand in life (by a station, outside a shop). Plain data. They join the tile's
// props as benches when its data is loaded (tileIndex.ts), so they are drawn, solid, on the pavement
// (ground/tops.ts), seats (seats/benches.ts) and the townsfolk's (tools/scripts/walknet.ts reads
// them too), as the map's are. Pure, tested.
import type { GenTile } from '@elmhood/town-kit';

/** A bench of a tile's own: an id of its own in the tile, its middle (world x, z) and which way its front faces (atan2(dx, dz)). */
export type TileBench = { id: string; p: [number, number]; a: number };

/** The prop id of a tile's own bench. */
export const benchPropId = (tile: string, id: string) => `bench-${tile}-${id}`;

/** The tile with its own benches among its props (the same object when it has none). */
export function withBenches<T extends Pick<GenTile, 'id' | 'props'>>(t: T, benches: readonly TileBench[] | undefined): T {
    if (!benches?.length) return t;
    const have = new Set(t.props.map((p) => p.id));
    const more = benches.map((b) => ({ id: benchPropId(t.id, b.id), kind: 'bench', p: [b.p[0], b.p[1]] as [number, number], a: b.a })).filter((p) => !have.has(p.id));
    return { ...t, props: [...t.props, ...more] };
}
