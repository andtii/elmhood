// What stands on a tile's ground and shades it at its foot (paintFoot in ground.ts paints it): its houses, hedges, walls and
// fences, the map's and the gardens', its trees, and what stands in the gardens. Pure, tested.
import type { GenTile } from '@elmhood/town-kit';
import { halfThick } from '../../../../../packages/protocol/src/barriersOff.ts';
import type { Garden, ThingKind } from '../gardens/plan.ts';
import { cutLine, type Gap, type XZ } from '../nature/gaps.ts';
import { SIZE, type Species, type TreeInst } from '../nature/placement.ts';

/** A closed ring (a house), or a line `r` m wide on either side (a hedge; a dot when it goes nowhere); `k`: how much of
 *  the sky it takes from the ground beside it, 1 for a house's wall; `out`: how far its shade goes (m), where that is said. */
export type Stands = { pts: readonly XZ[]; closed?: boolean; r?: number; k?: number; out?: number };

/** What a garden's things take, and how wide they are from their middle (m); one that isn't here is too slight, or stands on legs. */
const THINGS: Partial<Record<ThingKind, { r: number; k: number }>> = {
    shed: { r: 1, k: 0.9 }, playhouse: { r: 0.7, k: 0.8 }, greenhouse: { r: 0.9, k: 0.5 }, woodpile: { r: 0.4, k: 0.8 }, bins: { r: 0.4, k: 0.8 },
    stone: { r: 0.3, k: 0.8 }, bush: { r: 0.4, k: 0.8 }, thuja: { r: 0.3, k: 0.8 },
};
/** A fence lets most of the sky through or is low; a hedge or a wall little. */
const LINES: Record<string, number> = { hedge: 0.8, wall: 0.7, retaining_wall: 0.7, fence: 0.4 };

/** A crown takes the sky from the grass under it, a dense and low one most: so a tree stands where it stands also farther off
 *  than the sun's shadows are drawn (nearShadows.ts). Not in a wood, whose whole floor is dark. */
const CROWN: Record<Species, number> = { linden: 0.8, maple: 0.8, oak: 0.8, birch: 0.5, spruce: 0.95, pine: 0.5 };

/** To the decimetre. */
const dm = (v: number) => Math.round(v * 10) / 10;
const dot = (x: number, z: number, r: number, k: number): Stands => ({ pts: [[x, z], [x + 0.05, z]], r: dm(r), k });

/** `leaves`: how much of theirs the broad-leaved trees have (sky/season.ts). */
export function standsOn(t: GenTile, gardens: readonly Garden[], trees: readonly Pick<TreeInst, 'x' | 'z' | 'sp' | 's' | 'wood'>[] = [], gaps: Gap[] = [], leaves = 1): Stands[] {
    const out: Stands[] = t.buildings.map((b) => ({ pts: b.footprint, closed: true }));
    const line = (b: { kind: string; h: number }, pts: XZ[]) => { const k = LINES[b.kind]; if (k) out.push({ pts, r: dm(halfThick(b)), k: dm(k * Math.min(1, b.h)) }); };
    for (const b of t.barriers ?? []) for (const pts of cutLine(b.pts, gaps)) line(b, pts);
    for (const g of gardens) {
        for (const f of g.fences) if (f.y == null) line(f, f.pts);   // (one on a deck stands on that)
        for (const it of g.things) { const s = THINGS[it.kind]; if (s) out.push(dot(it.x, it.z, s.r * it.s, s.k)); }
    }
    for (const q of trees) {
        const wide = SIZE[q.sp].crown * q.s;
        out.push(dot(q.x, q.z, 0.2, 0.8));
        if (!q.wood) out.push({ ...dot(q.x, q.z, wide * 0.4, CROWN[q.sp] * (q.sp === 'spruce' || q.sp === 'pine' ? 1 : 0.2 + 0.8 * leaves)), out: wide * 0.8 });
    }
    return out;
}

/** How dark it is right by a house's wall, and how far out from it the shade goes (m; from what is lower, less far).
 *  People and cars have as dark a patch under them, of their own. */
export const FOOT_DARK = 0.34, FOOT_OUT = 1.8, FOOT_LOW = 1.1;
/** The picture of the shade has so many pixels on a side. */
export const FOOT_TEXTURE = 512;

/** That shade, seen from above: black, as opaque as it is dark, for a tile's square. Where two stand near each other it is
 *  as dark as by the darker, not twice. */
export function footShade(b: { minX: number; minZ: number; maxX: number }, stands: readonly Stands[], N = FOOT_TEXTURE): Uint8ClampedArray<ArrayBuffer> {
    const out = new Uint8ClampedArray(N * N * 4), px = N / (b.maxX - b.minX);
    for (const s of stands) {
        const r = s.closed ? 0 : s.r ?? 0, far = s.out ?? (s.closed ? FOOT_OUT : FOOT_LOW), most = 255 * FOOT_DARK * (s.k ?? 1), n = s.pts.length;
        for (let i = s.closed ? 0 : 1; i < n; i++) {
            const a = s.pts[(i + n - 1) % n]!, c = s.pts[i]!;
            // the stretch in pixels, and every pixel its shade can reach
            const ax = (a[0] - b.minX) * px, az = (a[1] - b.minZ) * px, dx = (c[0] - a[0]) * px, dz = (c[1] - a[1]) * px, L2 = dx * dx + dz * dz || 1e-9, R = (r + far) * px;
            const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - R)), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, ax + dx) + R));
            const z0 = Math.max(0, Math.floor(Math.min(az, az + dz) - R)), z1 = Math.min(N - 1, Math.ceil(Math.max(az, az + dz) + R));
            for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
                const qx = x + 0.5 - ax, qz = z + 0.5 - az, u = Math.max(0, Math.min(1, (qx * dx + qz * dz) / L2)), ex = qx - u * dx, ez = qz - u * dz, d2 = ex * ex + ez * ez;
                if (d2 >= R * R) continue;
                const k = Math.min(1, 1 - (Math.sqrt(d2) / px - r) / far), at = (z * N + x) * 4 + 3, dark = most * k * k;
                if (dark > out[at]!) out[at] = dark;
            }
        }
    }
    return out;
}
