// What has been mended in a tile's streets (mends.ts), laid in its markings mesh: cut where the ground folds, so the street never comes up through it.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { mixed, tint, type SurfaceBuilder, type Tint } from './builder.ts';
import type { Poly } from './cut.ts';
import { layPoly } from './layPoly.ts';
import { NEW, NEW_ROUGH, TAR, TAR_ROUGH, crackPieces, mendPieces, mendsOf, type MendedStreet } from './mends.ts';
import { SURF } from './surf.ts';

/** Above the carriageway, under its paint and its iron (m). */
const LIFT = 0.0625;
const tar = tint(TAR), fresh = tint(NEW);

/** Lays them. `edge`: how far a place is from the carriageway's edge (below 0: in it), `asphalt`: the street's own colour. */
export function layMends(g: GenTile['terrain'][0], streets: readonly (MendedStreet & { asphalt: Tint })[], covers: readonly { p: XZ; t: XZ; edge: string }[], b: SurfaceBuilder, edge: (x: number, z: number) => number, free: (p: XZ) => boolean) {
    const put = (poly: Poly, c: Tint, rough: number) => layPoly(b, g, poly, LIFT, c, SURF.asphalt, rough, (x, z) => Math.max(0, -edge(x, z)));
    for (const s of streets) {
        const { mends, cracks } = mendsOf(s, covers.filter((c) => c.edge === s.edge), free);
        for (const p of mends.flatMap(mendPieces)) if (p.new === undefined) put(p.poly, tar, TAR_ROUGH); else put(p.poly, mixed(s.asphalt, fresh, p.new), NEW_ROUGH);
        for (const p of cracks.flatMap(crackPieces)) put(p, tar, TAR_ROUGH);
    }
}
