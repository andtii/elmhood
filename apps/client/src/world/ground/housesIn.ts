// Houses that stand in a street as it is drawn: the map has its line nearer to a wall than half the street's width. The
// asphalt keeps WALL_KERB off them (carriageway.ts), so there is a kerb along the wall and not a house in the roadway. Pure.
import { inRing, segDist, segSegDist, segsCross, type XZ } from '@elmhood/protocol';

type House = { kind: string; footprint: XZ[]; obb: { cx: number; cz: number; len: number; wid: number } };

/** A street has its kerb this far from the wall of a house in it (m) ... */
export const WALL_KERB = 0.5;
/** ... when the house reaches this far into it. */
const INTO = 0.3;

/** Their footprints. Not a house the street goes through, nor one it ends in (a garage). */
export function housesIn(houses: readonly House[], streets: readonly { pts: XZ[]; width: number }[]): XZ[][] {
    const segs = streets.flatMap(({ pts, width }) => pts.slice(1).map((q, i) => ({ p: pts[i]!, q, half: width / 2 })));
    return houses.filter((b) => {
        if (b.kind === 'roof' || b.kind === 'carport') return false;
        const r = Math.hypot(b.obb.len, b.obb.wid) / 2, f = b.footprint, walls = f.map((a, k) => [a, f[(k + 1) % f.length]!] as const);
        const near = segs.filter((s) => segDist(b.obb.cx, b.obb.cz, s.p, s.q) < r + s.half);
        return near.some((s) => walls.some(([a, c]) => segSegDist(s.p, s.q, a, c) < s.half - INTO))
            && !near.some((s) => inRing(f, ...s.p) || inRing(f, ...s.q) || walls.some(([a, c]) => segsCross(s.p, s.q, a, c)));
    }).map((b) => b.footprint);
}
