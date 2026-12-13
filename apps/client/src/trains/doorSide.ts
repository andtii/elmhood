// Which side of a standing train its doors open on: the platform's.
import { at, rail, type Line } from '../world/rail/railData.ts';
import { lineGraph } from './lineGraph.ts';

type Platform = { a: readonly [number, number]; b: readonly [number, number] };
export type Side = 'left' | 'right' | 'both';

/** How far from the track a platform's middle line can be (m): an island between two tracks, at its widest. */
const REACH = 12;

/**
 * The side of the line, looking along it at (x, z) with tangent (tx, tz), where the nearest platform
 * beside that point is; 'both' when there is none (pure).
 */
export function sideOf(x: number, z: number, tx: number, tz: number, platforms: readonly Platform[]): Side {
    let best = REACH, side: Side = 'both';
    for (const { a, b } of platforms) {
        const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / L2));
        const dx = a[0] + u * ex - x, dz = a[1] + u * ez - z, d = Math.hypot(dx, dz);
        if (d >= best) continue;
        // right of (tx, tz) is (-tz, tx): x east, z south
        best = d; side = dz * tx - dx * tz > 0 ? 'right' : 'left';
    }
    return side;
}

const P = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
/** The doors' side of a train whose middle stands at `s` along `l`. */
export function doorSide(l: Line, s: number): Side {
    at(l, Math.max(0, Math.min(l.len, s)), P);
    const here = sideOf(P.x, P.z, P.tx, P.tz, rail.stops);
    return here !== 'both' || !lineGraph.data ? here : sideOf(P.x, P.z, P.tx, P.tz, lineGraph.data.stops);
}
