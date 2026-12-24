// What has been mended in a tile's streets (mends.ts), laid in its markings mesh: cut where the ground folds, so the street never comes up through it.
import { inRing } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { mixed, tint, type SurfaceBuilder, type Tint } from './builder.ts';
import type { Poly } from './cut.ts';
import { ageOf, asStreet, drainsOf, groundOf, jointOf, type Forecourt } from './forecourts.ts';
import { layDrain } from './iron.ts';
import { layPoly } from './layPoly.ts';
import { lying } from './plough.ts';
import { CRACK, NEW, NEW_ROUGH, TAR, TAR_ROUGH, crackPieces, mendPieces, mendsOf, type MendedStreet } from './mends.ts';
import { SALTED, SURF } from './surf.ts';
import { yardLook, yardStrips } from './yardPaint.ts';

/** Above the carriageway, under its paint and its iron (m). */
const LIFT = 0.0625;
const tar = tint(TAR), fresh = tint(NEW), pale = tint('#b4b0a8');

/** The works' and shops' yards lie on the bare ground, so what is laid on them lies this far over it (m), and nobody ploughs them: the snow covers
 *  it as it does the ground. */
const YARD_LIFT = 0.006;
export function layYards(g: GenTile['terrain'][0], yards: readonly Pick<GenTile['areas'][0], 'id' | 'ring' | 'holes'>[], way: XZ, b: SurfaceBuilder, free: (yard: number, p: XZ) => boolean) {
    yards.forEach((a, i) => { for (const p of yardStrips(yardLook(a, way), (q) => free(i, q) && !a.holes?.some((h) => inRing(h, q[0], q[1])))) layPoly(b, g, p, YARD_LIFT, tar, SURF.asphalt, TAR_ROUGH, () => lying(1)); });
}

/** What lies behind the pavement before a large house (forecourts.ts), `up` above the carriageway: the joint, its mends and its drains. */
export function layForecourts(g: GenTile['terrain'][0], all: readonly Forecourt[], asphalt: Tint, b: SurfaceBuilder, free: (p: XZ) => boolean, up: number) {
    const look = (f: Forecourt) => { const age = ageOf(f); return mixed(asphalt, age < 0 ? pale : fresh, Math.abs(age) * 0.38); };
    for (const f of all) {
        for (const p of groundOf(f)) layPoly(b, g, p, LIFT + up - 0.001, look(f), SURF.asphalt, 0.92);
        for (const p of jointOf(f)) layPoly(b, g, p, LIFT + up, tar, SURF.asphalt, TAR_ROUGH);
    }
    const drains = all.flatMap(drainsOf).filter((d) => free(d.p));
    for (const d of drains) layDrain(b, g, d.p, d.t, up);
    layMends(g, all.map((f) => ({ ...asStreet(f), asphalt: look(f) })), [], b, () => -99, (p) => free(p) && !drains.some((d) => Math.hypot(p[0] - d.p[0], p[1] - d.p[1]) < 1), up + 0.002);
}

/** Lays them, `up` above the carriageway; `salted`: on a road without snow (asphalt.ts isSalted). `edge`: how far a place is from the carriageway's edge (below 0: in it), `asphalt`: the street's own colour. */
export function layMends(g: GenTile['terrain'][0], streets: readonly (MendedStreet & { asphalt: Tint; salted?: boolean })[], covers: readonly { p: XZ; t: XZ; edge: string }[], b: SurfaceBuilder, edge: (x: number, z: number) => number, free: (p: XZ) => boolean, up = 0) {
    const lay = (poly: Poly, c: Tint, rough: number, salted?: boolean) => layPoly(b, g, poly, LIFT + up, c, SURF.asphalt + (salted ? SALTED : 0), rough, (x, z) => Math.max(0, -edge(x, z)));
    for (const s of streets) {
        const put = (poly: Poly, c: Tint, rough: number) => lay(poly, c, rough, s.salted);
        const { mends, cracks } = mendsOf(s, covers.filter((c) => c.edge === s.edge), free);
        for (const p of mends.flatMap(mendPieces)) if (p.new === undefined) put(p.poly, tar, TAR_ROUGH); else put(p.poly, mixed(s.asphalt, fresh, p.new), NEW_ROUGH);
        for (const p of cracks.flatMap(crackPieces)) put(p, mixed(s.asphalt, tar, CRACK), NEW_ROUGH);
    }
}
