// The iron in the streets: manhole covers in the carriageway and drains along the kerb, in the
// tile's markings mesh. Where they are follows from the tile's own roads.
import { hashString } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { tint, type SurfaceBuilder, type Tint } from './builder.ts';
import type { Field } from './field.ts';
import { SURF } from './surf.ts';

type Grid = GenTile['terrain'][0];
export type Street = { pts: XZ[]; width: number; edge: string };
const IRON = tint('#33353a'), RIM = tint('#26282b'), DARK = tint('#111214');
/** Above the carriageway's own paint. */
const LIFT = 0.066;
const DRAIN_EVERY = 34, COVER_EVERY = 42;

const num = (s: string) => hashString(s) / 4294967296;

/** One of them: where, the street's direction there, and which street's. */
export type Iron = { k: 'cover' | 'drain'; p: XZ; t: XZ; edge: string };

/** Where they lie: `at`, the street's direction there, and which of the two. */
export function ironOf(streets: Street[], bounds: GenTile['bounds'], edge: (x: number, z: number) => number, free: (p: XZ) => boolean): Iron[] {
    const out: Iron[] = [];
    for (const s of streets) {
        for (const [k, every] of [['cover', COVER_EVERY], ['drain', DRAIN_EVERY]] as const) {
            let left = (0.3 + num(s.edge + k) * 0.7) * every, n = 0;
            for (let i = 0; i + 1 < s.pts.length; i++) {
                const [ax, az] = s.pts[i], [bx, bz] = s.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
                if (L < 0.01) continue;
                const t: XZ = [(bx - ax) / L, (bz - az) / L];
                for (; left <= L; left += every) {
                    const side = n++ % 2 ? -1 : 1, off = k === 'drain' ? s.width / 2 - 0.3 : s.width * (0.08 + 0.2 * num(s.edge + n));
                    const p: XZ = [ax + t[0] * left - t[1] * off * side, az + t[1] * left + t[0] * off * side];
                    if (p[0] < bounds.minX + 0.5 || p[0] > bounds.maxX - 0.5 || p[1] < bounds.minZ + 0.5 || p[1] > bounds.maxZ - 0.5) continue;
                    // a drain at the kerb and nowhere else (not in a junction's mouth)
                    const e = edge(p[0], p[1]);
                    if (k === 'drain' ? e < -0.55 || e > -0.2 : e > -0.9) continue;
                    if (free(p)) out.push({ k, p, t, edge: s.edge });
                }
                left -= L;
            }
        }
    }
    return out;
}

export function layIron(t: GenTile, streets: Street[], b: SurfaceBuilder, fc: Field, free: (p: XZ) => boolean) {
    const g = t.terrain[0];
    const all = ironOf(streets, t.bounds, (x, z) => fc.at(x, z), free);
    for (const { k, p, t: d } of all) {
        if (k === 'cover') { disc(b, g, p, 0.36, 0, RIM); disc(b, g, p, 0.3, 0.002, IRON); continue; }
        layDrain(b, g, p, d);
    }
    return all;
}

/** A drain's grate; `up`: so far above where the street's lie (m). */
export function layDrain(b: SurfaceBuilder, g: Grid, p: XZ, d: XZ, up = 0) {
    rect(b, g, p, d, 0.25, 0.2, up, DARK);
    for (const u of [-0.15, 0, 0.15]) rect(b, g, [p[0] + d[0] * u, p[1] + d[1] * u], d, 0.045, 0.19, up + 0.002, IRON);
}

function vert(b: SurfaceBuilder, g: Grid, x: number, z: number, up: number, c: Tint) {
    return b.v(x, sampleGrid(g, x, z) + LIFT + up, z, 0, 1, 0, c, x, z, SURF.paint, 0.6);
}
function rect(b: SurfaceBuilder, g: Grid, [x, z]: XZ, [tx, tz]: XZ, hu: number, hv: number, up: number, c: Tint) {
    const q = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([i, j]) => vert(b, g, x + tx * hu * i - tz * hv * j, z + tz * hu * i + tx * hv * j, up, c));
    b.triUp(q[0], q[1], q[2]); b.triUp(q[0], q[2], q[3]);
}
function disc(b: SurfaceBuilder, g: Grid, [x, z]: XZ, r: number, up: number, c: Tint) {
    const ring = Array.from({ length: 10 }, (_, i) => vert(b, g, x + Math.cos((i / 10) * Math.PI * 2) * r, z + Math.sin((i / 10) * Math.PI * 2) * r, up, c));
    for (let i = 1; i + 1 < ring.length; i++) b.triUp(ring[0], ring[i], ring[i + 1]);
}
