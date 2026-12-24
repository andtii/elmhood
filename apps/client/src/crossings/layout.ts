// What stands at a level crossing and where: from what town/crossings.json says of it. Plain numbers, no
// three.js: the drawing (model.ts), what is solid (CrossingColliders.tsx) and the tests share it.
import { barrierAt, type Closing, type Crossing } from '@elmhood/protocol';

/** How far outside the road's edge the posts stand (m). */
const OFF = 0.7;
/** The barriers' height over the road (m), and how far they are raised when open (radians). */
export const ARM_Y = 1.0;
export const ARM_UP = (84 * Math.PI) / 180;
/** Between two barriers that meet over the middle of the road (m, each its half). */
const MEET = 0.12;
/** The stop line lies this far outside the barrier (m). */
const STOP = 1;
/** ... and ends this far from the road's edge, before the line along it and the gutter (m). */
const GUTTER = 0.65;
/** The gantries stand this far outside the line (m). */
const GANTRY_OFF = 3;

/** A barrier: what it turns on, and the direction it reaches in when down (unit), over `road` (a point on the road under it). */
export type Arm = { x: number; z: number; dx: number; dz: number; len: number; road: [number, number] };
/** A post with the crossing's cross, its face towards (nx, nz); `lights`: the signal and the bell too. */
export type Post = { x: number; z: number; nx: number; nz: number; lights: boolean };
/** A frame over the road against what is too high for the wire. */
export type Gantry = { a: [number, number]; b: [number, number]; nx: number; nz: number };
/** The grey cabinet with the crossing's works, its doors towards (nx, nz). */
export type Cabinet = { x: number; z: number; nx: number; nz: number };
export type Layout = { arms: Arm[]; posts: Post[]; gantries: Gantry[]; cabinet: Cabinet; /** where one stops: across the lane, from the middle of the road to its edge, on the side of the line one comes from */ stops: { a: [number, number]; b: [number, number]; nx: number; nz: number }[] };

export function layoutOf(c: Crossing): Layout {
    const dx = c.dir[0]!, dz = c.dir[1]!, out: Layout = { arms: [], posts: [], gantries: [], cabinet: null!, stops: [] };
    // along: m along the road from the middle; side: m to the right of one looking along it
    const at = (along: number, side: number): [number, number] => [c.x + dx * along - dz * side, c.z + dz * along + dx * side];
    // (a guess, on the side where there is room at every one of them: layout.test.ts)
    const [cx, cz] = at(-(c.line + 4), -(c.half + 4.2));
    out.cabinet = { x: cx, z: cz, nx: -dz, nz: dx };
    for (const s of [1, -1]) {
        const line = s * c.line, n = { nx: dx * s, nz: dz * s };
        out.stops.push({ a: at(line + s * STOP, -s * 0.15), b: at(line + s * STOP, -s * (c.half - GUTTER)), ...n });
        // whoever comes from this side drives against (dx, dz)·s: their right is side -s
        for (const right of [true, false]) {
            const side = (right ? -s : s) * (c.half + OFF), [x, z] = at(line, side);
            if (c.barriers === 'full' || (right && c.barriers === 'half')) {
                const k = -Math.sign(side);
                out.arms.push({ x, z, dx: -dz * k, dz: dx * k, len: c.half + OFF - MEET, road: at(line, side / 2) });
            }
            // (without barriers the one on their right alone)
            if (!right && c.barriers === 'none') continue;
            const [px, pz] = at(line + s * 0.5, side + Math.sign(side) * 0.75);
            out.posts.push({ x: px, z: pz, ...n, lights: right });
        }
        if (c.path) {
            // from the side away from the road, over the path alone
            const k = -Math.sign(c.path.side), side = c.path.side - k * (c.path.half + 0.4), along = c.path.at + s * c.path.line, [x, z] = at(along, side);
            out.arms.push({ x, z, dx: -dz * k, dz: dx * k, len: 2 * c.path.half + 0.6, road: at(along, c.path.side) });
        }
        if (c.gantries?.includes(s)) {
            const g = line + s * GANTRY_OFF, w = c.half + 2.3;
            out.gantries.push({ a: at(g, -w), b: at(g, w), ...n });
        }
    }
    return out;
}

/** What a crossing's lamps show at `t`: the one of the two red ones that is lit (they take turns), or the white one, which blinks while it is open. */
export type Lamps = { red: 0 | 1 | 2; white: boolean };
export function lampsAt(closings: readonly Closing[], id: string, t: number): Lamps {
    // (red until the barriers are up again)
    for (const c of closings) if (c.id === id && t >= c.warn && (t < c.up || barrierAt(closings, id, t) > 0)) return { red: Math.floor(t / 500) % 2 ? 1 : 2, white: false };
    return { red: 0, white: Math.floor(t / 750) % 2 === 0 };
}

/** The bell rings from the first red light until the barriers are down; where there are none, until it is open again (a guess). */
export function ringsAt(closings: readonly Closing[], id: string, t: number): boolean {
    return closings.some((c) => c.id === id && t >= c.warn && t < c.up) && barrierAt(closings, id, t) < 1;
}

/** Which of the posts with lamps shine towards (x, z): a bit each, in the order they stand in `posts`. */
export function seenFrom(l: Layout, x: number, z: number): number {
    let bits = 0, i = 0;
    for (const p of l.posts) if (p.lights) { if ((x - p.x) * p.nx + (z - p.z) * p.nz > 0) bits |= 1 << i; i++; }
    return bits;
}
