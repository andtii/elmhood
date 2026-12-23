// A town tile's lakes: its ground lowered under its water (its own OSM polygons, at the level of the lake each
// overlaps: town/lakes.gen.json) and eased down to the water at the banks, from the same 10 m lake field as the
// light ground (light/lightWork.ts lakesOf), so tiles meet each other and the light ground with no step. Pure.
//
// Per ground vertex, by inside or outside a water polygon only (a clipped polygon's edge at a tile border is no
// shore): inside, at most the level − INSIDE, and the bottom by the distance to the shore in the lake field;
// outside, within BANK of the lake field's water, the bank eased down but never under the level + OUTSIDE (ground
// already lower by nature stays: a hollow, listed); never lowered within KEEP of a road, rail, building or tree
// (the bank only: under water it may go down freely), nor within HAND of a hand-made collider.
import { fillRing, markLine } from '../gridMarks.ts';
import { setShore, lakeDepth, shoreDistance, shoreGround, BANK, WIDE } from './lake.ts';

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
/** Which sides of a tile meet another town tile (north is the grid's first row, z = minZ). */
export type Sides = { n: boolean; s: boolean; w: boolean; e: boolean };
export const ALL: Sides = { n: true, s: true, w: true, e: true };
export type Field = (x: number, z: number) => { d: number; level: number } | null;

/**
 * The tile's ground with its lakes, or null when it has none with a level (then it is left exactly as it is).
 * `levels`: its water areas' levels in their order (null: none); `field`: the lake field; `hand`: footprints of
 * hand-made colliders. Also lists the hollows: vertices outside the water, by it, lower than its level by nature.
 */
export function lakeGround(t: LakeTile, levels: (number | null)[] | undefined, field: Field, hand: XZ[][] = [], shared: Sides = ALL): { heights: Float32Array; shore: Float32Array; hollows: XZ[]; high: XZ[] } | null {
    if (!levels || !levels.some((l) => l !== null)) return null;
    const g = t.terrain[0]!, n = g.n, out = Float32Array.from(g.heights as ArrayLike<number>), hollows: XZ[] = [], high: XZ[] = [], shore = new Float32Array(n * n * 2);
    const water = t.areas.filter((a) => a.kind === 'water').map((a, k) => ({ a, level: levels[k] ?? null })).filter((w) => w.level !== null) as { a: LakeTile['areas'][0]; level: number }[];
    // what is where, marked on the grid once (a vertex against every thing of the tile took 20 ms and more)
    const grid = { n, step: g.step, x0: g.origin[0], z0: g.origin[1] };
    // what the bank keeps clear of
    const near = new Uint8Array(n * n);
    for (const r of t.roads) if (!r.tunnel) markLine(grid, near, r.pts, r.width / 2 + KEEP);
    for (const r of t.rails) markLine(grid, near, r.pts, 2.5 + KEEP);
    for (const b of t.buildings) { fillRing(grid, near, b.footprint); markLine(grid, near, [...b.footprint, b.footprint[0]!], KEEP); }
    const byHand = new Uint8Array(n * n);
    for (const f of hand) { fillRing(grid, byHand, f); markLine(grid, byHand, [...f, f[0]!], HAND); }
    // an embankment through the water (a track, a road that isn't a bridge) keeps its ground: it stands out of the lake
    for (const r of t.rails) markLine(grid, byHand, r.pts, EMBANK);
    for (const r of t.roads) if (!r.tunnel && !r.bridge) markLine(grid, byHand, r.pts, r.width / 2 + 1);
    // which water each vertex is in (the first whose polygon holds it, out of its holes), -1 none
    const inWater = new Int16Array(n * n).fill(-1);
    water.forEach((w, k) => {
        const m = new Uint8Array(n * n), h = new Uint8Array(n * n);
        fillRing(grid, m, w.a.ring);
        for (const hole of w.a.holes ?? []) fillRing(grid, h, hole);
        for (let v = 0; v < n * n; v++) if (m[v] && !h[v] && inWater[v] === -1) inWater[v] = k;
    });
    // how far in from the polygons' own shores (beyond the grid is no shore: a polygon cut at the tile's edge goes on)
    const wet = new Uint8Array(n * n);
    for (let v = 0; v < n * n; v++) wet[v] = inWater[v]! >= 0 ? 1 : 0;
    const fromShore = shoreDistance(wet, n, n, g.step);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step, k = j * n + i, h0 = out[k]!;
        const sh = field(x, z);
        setShore(shore, k, sh);
        if (byHand[k]) continue;
        // on the tile's edge the polygons are clipped and each tile has only its own: there the shared lake field
        // decides, so the two tiles side by side decide the same
        // (only a side that meets another town tile: one that meets the light ground has it stitched to it as it is)
        const edge = (shared.w && i === 0) || (shared.n && j === 0) || (shared.e && i === n - 1) || (shared.s && j === n - 1);
        const w = edge ? (sh && sh.d < 0 ? { level: sh.level } : undefined)
            : inWater[k]! >= 0 ? water[inWater[k]!] : undefined;
        // inside a lake's polygon the water wins, also where the surface model stands high (trees on the bank,
        // its 30 m smoothing): listed
        if (w) {
            shore[k * 2] = w.level; shore[k * 2 + 1] = 1;
            if (h0 > w.level + HIGH) high.push([x, z]);
            // under the water: the bottom by the distance in from the shore (at the polygon's own edge, just under)
            // (the field's 10 m shore may lie out beyond the polygon's: in from the nearer of the two, so the bottom
            // starts at the polygon's edge, which is where the bank meets the water)
            const into = edge ? Math.max(0, -(sh?.d ?? 0)) : Math.min(Math.max(0, -fromShore[k]!), sh && sh.d < 0 ? -sh.d : Infinity);
            const bottom = w.level - lakeDepth(into);
            out[k] = Math.min(h0, bottom, w.level - INSIDE);
            continue;
        }
        // the bank: as wide as the height it takes down at 1:3, BANK to WIDE m
        if (!sh) continue;
        const reach = Math.min(WIDE, Math.max(BANK, (h0 - sh.level) * 3));
        if (sh.d >= reach) continue;
        const level = sh.level, least = level + OUTSIDE;
        if (h0 < least) { hollows.push([x, z]); continue; }
        if (near[k]) continue;
        // the bank fades out towards the tile's edge, which the tile beside it (with its own roads, trees and
        // houses) shares: there both leave the ground as it is
        const fade = Math.min(1, Math.min(shared.w ? i : n, shared.n ? j : n, shared.e ? n - 1 - i : n, shared.s ? n - 1 - j : n) / EDGE_ROWS);
        const eased = Math.max(least, shoreGround(Math.max(0, sh.d) * (BANK / reach), h0, level));
        out[k] = h0 + (eased - h0) * fade;
    }
    return { heights: out, shore, hollows, high };
}
