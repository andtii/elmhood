// Where two stretches cross. By itself, not in segment.ts: the streets' data is made from that one, and a change
// in it asks for `pnpm build-streets` with the raw map data (tools/pipeline/src/streets-made.ts).
import { segsCross } from './segment.ts';

type P = readonly [number, number];

/** The point where a–b and c–d cross, or null. */
export function segMeet(a: P, b: P, c: P, d: P): [number, number] | null {
    if (!segsCross(a, b, c, d)) return null;
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / (ux * vz - uz * vx);
    return Number.isFinite(t) ? [a[0] + ux * t, a[1] + uz * t] : null;
}
