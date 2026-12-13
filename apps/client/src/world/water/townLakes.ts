// A town tile's lakes: its ground lowered under its water (its own OSM polygons, at the level of the lake each
// overlaps: town/lakes.gen.json) and eased down to the water at the banks, from the same 10 m lake field as the
// light ground (light/lightWork.ts lakesOf), so tiles meet each other and the light ground with no step. Pure.
//
// Per ground vertex, by inside or outside a water polygon only (a clipped polygon's edge at a tile border is no
// shore): inside, at most the level − INSIDE, and the bottom by the distance to the shore in the lake field;
// outside, within BANK of the lake field's water, the bank eased down but never under the level + OUTSIDE (ground
// already lower by nature stays: a hollow, listed); never lowered within KEEP of a road, rail, building or tree
// (the bank only: under water it may go down freely), nor within HAND of a hand-made collider.
import { lakeDepth, shoreGround, BANK, WIDE } from './lake.ts';

export const INSIDE = 0.05, OUTSIDE = 0.02, KEEP = 10, HAND = 2;
/** Ground inside a water polygon more than this over its lake's level (m): listed (the surface model's trees on a bank). */
export const HIGH = 1.5;
/** Half the width of a track's bed (it is graded about 3 m out): its ground is kept through the water. */
export const EMBANK = 4;
/** Rows in from a tile's edge over which its banks fade in. */
const EDGE_ROWS = 3;

type XZ = [number, number];
export type LakeTile = {
    terrain: { step: number; n: number; origin: [number, number]; heights: ArrayLike<number> }[];
    areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[];
    roads: { pts: XZ[]; width: number; tunnel?: boolean; bridge?: boolean }[];
    rails: { pts: XZ[] }[];
    buildings: { footprint: XZ[] }[];
    trees: [number, number, ...unknown[]][];
};
/** The lake field at (x, z): the distance to its shore (< 0 in the water) and the level there, or null. */
export type Field = (x: number, z: number) => { d: number; level: number } | null;

function inside(ring: XZ[], x: number, z: number): boolean {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!, b = ring[j]!;
        if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
}
function dist(pts: XZ[], x: number, z: number): number {
    if (pts.length === 1) return Math.hypot(x - pts[0]![0], z - pts[0]![1]);
    let best = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
        const t = l > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
        best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
    }
    return best;
}

/**
 * The tile's ground with its lakes, or null when it has none with a level (then it is left exactly as it is).
 * `levels`: its water areas' levels in their order (null: none); `field`: the lake field; `hand`: footprints of
 * hand-made colliders. Also lists the hollows: vertices outside the water, by it, lower than its level by nature.
 */
export function lakeGround(t: LakeTile, levels: (number | null)[] | undefined, field: Field, hand: XZ[][] = []): { heights: Float32Array; hollows: XZ[]; high: XZ[] } | null {
    if (!levels || !levels.some((l) => l !== null)) return null;
    const g = t.terrain[0]!, n = g.n, out = Float32Array.from(g.heights as ArrayLike<number>), hollows: XZ[] = [], high: XZ[] = [];
    const water = t.areas.filter((a) => a.kind === 'water').map((a, k) => ({ a, level: levels[k] ?? null })).filter((w) => w.level !== null) as { a: LakeTile['areas'][0]; level: number }[];
    // what the bank keeps clear of
    const lines: { pts: XZ[]; r: number }[] = [
        ...t.roads.filter((r) => !r.tunnel).map((r) => ({ pts: r.pts, r: r.width / 2 + KEEP })),
        ...t.rails.map((r) => ({ pts: r.pts, r: 2.5 + KEEP })),
        ...t.trees.map((tr) => ({ pts: [[tr[0], tr[1]]] as XZ[], r: KEEP })),
    ];
    const near = (x: number, z: number) => lines.some((l) => dist(l.pts, x, z) < l.r)
        || t.buildings.some((b) => inside(b.footprint, x, z) || dist([...b.footprint, b.footprint[0]!], x, z) < KEEP);
    const byHand = (x: number, z: number) => hand.some((f) => inside(f, x, z) || dist([...f, f[0]!], x, z) < HAND);
    // an embankment through the water (a track, a road that isn't a bridge) keeps its ground: it stands out of the lake
    const banks: { pts: XZ[]; r: number }[] = [
        ...t.rails.map((r) => ({ pts: r.pts, r: EMBANK })),
        ...t.roads.filter((r) => !r.tunnel && !r.bridge).map((r) => ({ pts: r.pts, r: r.width / 2 + 1 })),
    ];
    const onBank = (x: number, z: number) => banks.some((l) => dist(l.pts, x, z) < l.r);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step, k = j * n + i, h0 = out[k]!;
        if (byHand(x, z) || onBank(x, z)) continue;
        const sh = field(x, z);
        // on the tile's edge the polygons are clipped and each tile has only its own: there the shared lake field
        // decides, so the two tiles side by side decide the same
        const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1;
        const w = edge ? (sh && sh.d < 0 ? { level: sh.level } : undefined)
            : water.find((w) => inside(w.a.ring, x, z) && !(w.a.holes ?? []).some((h) => inside(h, x, z)));
        // inside a lake's polygon the water wins, also where the surface model stands high (trees on the bank,
        // its 30 m smoothing): listed
        if (w) {
            if (h0 > w.level + HIGH) high.push([x, z]);
            // under the water: the bottom by the distance in from the shore (at the polygon's own edge, just under)
            const bottom = w.level - lakeDepth(Math.max(0, -(sh?.d ?? 0)));
            out[k] = Math.min(h0, bottom, w.level - INSIDE);
            continue;
        }
        // the bank: as wide as the height it takes down at 1:3, BANK to WIDE m
        if (!sh) continue;
        const reach = Math.min(WIDE, Math.max(BANK, (h0 - sh.level) * 3));
        if (sh.d >= reach) continue;
        const level = sh.level, least = level + OUTSIDE;
        if (h0 < least) { hollows.push([x, z]); continue; }
        if (near(x, z)) continue;
        // the bank fades out towards the tile's edge, which the tile beside it (with its own roads, trees and
        // houses) shares: there both leave the ground as it is
        const fade = Math.min(1, Math.min(i, j, n - 1 - i, n - 1 - j) / EDGE_ROWS);
        const eased = Math.max(least, shoreGround(Math.max(0, sh.d) * (BANK / reach), h0, level));
        out[k] = h0 + (eased - h0) * fade;
    }
    return { heights: out, hollows, high };
}
