// The colour a full tile paints its ground at a point (world/ground.ts paintGround: its base, its areas in
// order, the track bed, the verges), without its noise; and those colours along the edges a light cell shares
// with tiles, so the cell's colours can blend into them (lightWork.ts blendColours). Pure.
import { GROUND, type GenTile, type XZ } from '@elmhood/town-kit';
import { DRIVE } from '../ground/carriageway.ts';
import { COLOUR_N, COLOUR_STEP, cellCorner, type EdgeColours } from './lightWork.ts';

type Painted = Pick<GenTile, 'areas' | 'rails' | 'roads'>;

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** Even-odd: is (x, z) inside `ring`? */
function inside(ring: XZ[], x: number, z: number): boolean {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!, b = ring[j]!;
        if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
}

/** Distance from (x, z) to the polyline `pts`. */
function dist(pts: XZ[], x: number, z: number): number {
    let best = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
        const t = l > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
        best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
    }
    return best;
}

/** The tile's painted ground colour at (x, z), as paintGround paints it (later on top). */
export function groundColourAt(t: Painted, x: number, z: number): [number, number, number] {
    let c = GROUND.base!;
    for (const a of t.areas) {
        let n = inside(a.ring, x, z) ? 1 : 0;
        for (const h of a.holes ?? []) if (inside(h, x, z)) n++;
        if (n % 2 === 1) c = GROUND[a.kind] ?? GROUND.base!;
    }
    for (const r of t.rails) if (dist(r.pts, x, z) < 2.25) c = '#77706a';
    for (const r of t.roads) {
        if (r.tunnel || (r as { h?: number[] }).h) continue;
        const d = dist(r.pts, x, z);
        if (DRIVE.has(r.kind) ? d < (r.width + 1.2) / 2 : d < (r.width + 0.4) / 2) c = DRIVE.has(r.kind) ? '#7d7a62' : '#7f7c62';
    }
    return hex(c);
}

/** How far inside a tile its edge colours are taken (m): its painting at the very edge is half the next tile's. */
const IN = 2;

/** The painted colours of the tiles beside cell (tx, ty) along the edges it shares with them, a colour every
 *  COLOUR_STEP (as the cell's own), by side. */
export function tileEdgeColours(tx: number, ty: number, tile: (tx: number, ty: number) => Painted | undefined): EdgeColours {
    const c = cellCorner(tx, ty), out: EdgeColours = {};
    const along = (t: Painted | undefined, at: (s: number) => [number, number]) => {
        if (!t) return undefined;
        const e = new Uint8Array(COLOUR_N * 3);
        for (let k = 0; k < COLOUR_N; k++) { const [x, z] = at(k * COLOUR_STEP); e.set(groundColourAt(t, x, z), k * 3); }
        return e;
    };
    out.n = along(tile(tx, ty + 1), (s) => [c.x + s, c.z - IN]);
    out.s = along(tile(tx, ty - 1), (s) => [c.x + s, c.z + 250 + IN]);
    out.w = along(tile(tx - 1, ty), (s) => [c.x - IN, c.z + s]);
    out.e = along(tile(tx + 1, ty), (s) => [c.x + 250 + IN, c.z + s]);
    for (const k of ['n', 's', 'w', 'e'] as const) if (!out[k]) delete out[k];
    return out;
}
