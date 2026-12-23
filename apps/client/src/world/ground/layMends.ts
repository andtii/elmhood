// What has been mended in a tile's streets (mends.ts), laid in its markings mesh: cut where the ground folds, so the street never comes up through it.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { mixed, tint, type SurfaceBuilder, type Tint } from './builder.ts';
import { onTriangles, type Poly } from './cut.ts';
import { NEW, NEW_ROUGH, TAR, TAR_ROUGH, crackPieces, mendPieces, mendsOf, type MendedStreet } from './mends.ts';
import { SURF } from './surf.ts';

/** Above the carriageway, under its paint and its iron (m). */
const LIFT = 0.0625;
const tar = tint(TAR), fresh = tint(NEW);

/** Lays them. `edge`: how far a place is from the carriageway's edge (below 0: in it), `asphalt`: the street's own colour. */
export function layMends(g: GenTile['terrain'][0], streets: readonly (MendedStreet & { asphalt: Tint })[], covers: readonly { p: XZ; t: XZ; edge: string }[], b: SurfaceBuilder, edge: (x: number, z: number) => number, free: (p: XZ) => boolean) {
    const put = (poly: Poly, c: Tint, rough: number) => onTriangles(g, poly, (piece, gx, gz) => {
        const n = Math.hypot(gx, 1, gz), v = piece.map(([x, y, z]) => b.v(x!, y! + LIFT, z!, -gx / n, 1 / n, -gz / n, c, x!, z!, SURF.asphalt, rough, Math.max(0, -edge(x!, z!))));
        for (let i = 1; i + 1 < v.length; i++) b.triUp(v[0]!, v[i]!, v[i + 1]!);
    });
    for (const s of streets) {
        const { mends, cracks } = mendsOf(s, covers.filter((c) => c.edge === s.edge), free);
        for (const p of mends.flatMap(mendPieces)) if (p.new === undefined) put(p.poly, tar, TAR_ROUGH); else put(p.poly, mixed(s.asphalt, fresh, p.new), NEW_ROUGH);
        for (const p of cracks.flatMap(crackPieces)) put(p, tar, TAR_ROUGH);
    }
}
