// The top of what is drawn and collided at a point: the terrain, or the street surface over it
// (pavement, kerb, refuge island, raised plaza, footway, the tile's ground meshes from shape.ts).
// Asked once where a tile is made (tileWork.ts), for many points at a time. Pure.
import type { GenTile } from '@elmhood/town-kit';
import type { StreetData } from './streetPaint.ts';
import { signSpot } from '../props/signSpot.ts';
import { sampleGrid } from '../terrain.ts';

/** A surface lying over the terrain: streets, pavements, bridges. */
export type Surface = { position: ArrayLike<number>; index: ArrayLike<number> };

/** Looks no higher over the terrain than this for a surface (m): a pavement, not a bridge. */
export const OVER = 0.5;

/** Points are looked up by squares of this size (m). */
const CELL = 4;
const cell = (i: number, j: number) => i * 100003 + j;

/** The heights of the tops at the points (xs[i], zs[i]): the highest surface over the terrain there, no higher than OVER above it. */
export function surfaceTops(xs: ArrayLike<number>, zs: ArrayLike<number>, grid: GenTile['terrain'][0], surfaces: readonly (Surface | null)[]): Float64Array {
    const n = xs.length, top = new Float64Array(n), most = new Float64Array(n);
    for (let i = 0; i < n; i++) { top[i] = sampleGrid(grid, xs[i]!, zs[i]!); most[i] = top[i] + OVER; }
    if (!n) return top;
    // points by square, so a triangle meets only those near it
    const cells = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
        const c = cell(Math.floor(xs[i]! / CELL), Math.floor(zs[i]! / CELL)), l = cells.get(c);
        if (l) l.push(i); else cells.set(c, [i]);
    }
    for (const s of surfaces) {
        if (!s) continue;
        const v = s.position, ix = s.index;
        for (let t = 0; t < ix.length; t += 3) {
            const a = ix[t]! * 3, b = ix[t + 1]! * 3, c = ix[t + 2]! * 3;
            const ax = v[a]!, az = v[a + 2]!, bx = v[b]!, bz = v[b + 2]!, cx = v[c]!, cz = v[c + 2]!;
            const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
            if (Math.abs(d) < 1e-7) continue; // upright
            const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
            for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
                for (const k of cells.get(cell(i, j)) ?? []) {
                    const x = xs[k]!, z = zs[k]!, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
                    if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
                    const y = u * v[a + 1]! + w * v[b + 1]! + (1 - u - w) * v[c + 1]!;
                    if (y > top[k]! && y < most[k]!) top[k] = y;
                }
            }
        }
    }
    return top;
}

/** Where the street surface is over the terrain under a tile's things (NaN: on the terrain): by index of the tile's props, its streets' things and its streets' signs. */
export type Tops = { props: Float32Array; things: Float32Array; signs: Float32Array };

/** It stands on the street surface if that is this much over the terrain (m); less is the terrain's own unevenness. */
const ON = 0.01;

/** The tops under tile `t`'s props (not those that have their own height, on a bridge), its streets' things and signs, each by its middle. */
export function propTops(t: GenTile, streets: StreetData | undefined, surfaces: readonly (Surface | null)[]): Tops {
    const things = streets?.things ?? [], signs = streets?.signs ?? [], g = t.terrain[0];
    // (a bus stop's sign where it stands, beside a bench it was mapped in: props/signSpot.ts)
    const pts = [...t.props.map((p) => (p.kind === 'bus_stop' ? signSpot(p.p[0], p.p[1], t.props) : p.p)), ...things.map((q) => q.p), ...signs.map((q) => q.p)];
    const top = surfaceTops(pts.map((p) => p[0]), pts.map((p) => p[1]), g, surfaces);
    const out = (from: number, n: number, skip?: (i: number) => boolean) => {
        const a = new Float32Array(n).fill(NaN);
        for (let i = 0; i < n; i++) {
            if (skip?.(i)) continue;
            const [x, z] = pts[from + i]!, y = top[from + i]!;
            if (y > sampleGrid(g, x, z) + ON) a[i] = y;
        }
        return a;
    };
    const np = t.props.length, nt = things.length;
    return { props: out(0, np, (i) => t.props[i]!.y !== undefined), things: out(np, nt), signs: out(np + nt, signs.length) };
}

/** The tiles whose props have been given their tops (they keep them while the tile's data is held). */
const made = new WeakSet<GenTile>();
/** Has tile `t` been made, so that its props have their tops? */
export const tileMade = (t: GenTile) => made.has(t);

/** Sets the props' `top` from `tops` (where the tile is made, before anything is placed on them). */
export function topProps(t: GenTile, tops: Tops) {
    t.props.forEach((p, i) => { const y = tops.props[i]; if (y !== undefined && !Number.isNaN(y)) p.top = y; });
    made.add(t);
}
