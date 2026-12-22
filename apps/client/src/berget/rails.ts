// Rails, boxes and felled logs to slide along: where they stand, how high their tops run, and the little
// ramp of snow up to each. Sliding itself is in sim.ts. Pure.
import { forestX, pisteX, surface, type Field } from './terrain.ts';

export type RailKind = 'bar' | 'box' | 'log';
export const RAIL_NAME: Record<RailKind, string> = { bar: 'Räcke', box: 'Box', log: 'Stock' };
/** From its near end: x, z, which way it runs (yaw), how long; its top's height at both ends, and how much it arches. */
export type Rail = { kind: RailKind; x: number; z: number; yaw: number; len: number; y0: number; y1: number; bow: number };
/** The snow up to it: so long, as high as its top, so wide each way; level again at its end, so it leads on to the rail and throws nobody. */
export const RAMP = { len: 5.5, H: 0.55, half: 1.15, rise: (t: number) => 0.55 * t * t * (3 - 2 * t) };

/** In the park one stands beside each jump's landing, on the other side; the logs lie on Gemsleden, at its edge between two of the race's gates. */
const PLACES: [(z: number) => number, number, number, number, RailKind, number?][] = [
    [pisteX, 1396, -8, 11, 'box'], [pisteX, 1476, 8, 13, 'bar'], [pisteX, 1561, -8, 14, 'box', 0.9], [pisteX, 1646, 8, 16, 'bar'], [pisteX, 1737, -8, 20, 'bar'],
    [forestX, 783, 6.5, 10, 'log'], [forestX, 1269, -6.5, 10, 'log'],
];
export function makeRails(f: Field): Rail[] {
    const y = (x: number, z: number) => surface(f.h, x, z, [0, 0, 0])[0]!;
    return PLACES.map(([run, z, side, len, kind, bow = 0]) => {
        const yaw = Math.atan2(run(z + len) - run(z), len), x = run(z) + side;
        return { kind, x, z, yaw, len, bow, y0: y(x, z) + RAMP.H, y1: y(x + Math.sin(yaw) * len, z + Math.cos(yaw) * len) + RAMP.H };
    });
}
/** How far along it a point is, and how far beside it. */
export const along = (q: Rail, x: number, z: number) => (x - q.x) * Math.sin(q.yaw) + (z - q.z) * Math.cos(q.yaw);
export const beside = (q: Rail, x: number, z: number) => (x - q.x) * Math.cos(q.yaw) - (z - q.z) * Math.sin(q.yaw);
export const topAt = (q: Rail, s: number) => { const t = s / q.len; return q.y0 + (q.y1 - q.y0) * t + q.bow * 4 * t * (1 - t); };
export const steepAt = (q: Rail, s: number) => (q.y1 - q.y0 + q.bow * 4 * (1 - (2 * s) / q.len)) / q.len;
/** What its ramp adds to the ground at a point: out = [y, dy/dx, dy/dz]. */
export function ramp(q: Rail, x: number, z: number, out: number[]) {
    if (Math.abs(x - q.x) > 7 || Math.abs(z - q.z) > 7) return;
    const t = 1 + along(q, x, z) / RAMP.len; if (t <= 0 || t > 1 || Math.abs(beside(q, x, z)) > RAMP.half) return;
    const d = (RAMP.H * 6 * t * (1 - t)) / RAMP.len;
    out[0]! += RAMP.rise(t); out[1]! += d * Math.sin(q.yaw); out[2]! += d * Math.cos(q.yaw);
}
