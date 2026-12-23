// Where a garden's drive meets the street the kerb is lowered, over the drive's width and no more, and the pavement slopes down to
// it over its outermost part. Pure.
import type { XZ } from '@elmhood/town-kit';

/** A lowered kerb: its middle on the carriageway's edge, the way along it, the way out from the street, half how wide it is, and over how much it comes up again at each side (m; RAMP if not said). */
export type Low = { k: XZ; t: XZ; n: XZ; half: number; ramp?: number };

/** The kerb is at most so far from the drive's end (m): behind the pavement, and a little; and so far on the way the drive runs. */
const NEAR = 3.4, REACH = 6;
/** The kerb comes up again over so much at each side, and the pavement over so much from the kerb in (m). */
const RAMP = 0.6, SLOPE = 0.7, KERB = 0.2;

/** The kerbs the drives cross. `edge`: how far a point is from the carriageway's edge, below nothing on it. */
export function lowKerbs(drives: readonly { a: XZ; b: XZ; w: number }[], edge: (x: number, z: number) => number): Low[] {
    const out: Low[] = [];
    for (const { a, b, w } of drives) for (const [from, to] of [[a, b], [b, a]] as const) {
        const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (L < 0.5 || edge(...to) > NEAR) continue;
        const dx = (to[0] - from[0]) / L, dz = (to[1] - from[1]) / L;
        // (it may end on the asphalt)
        const back = -Math.min(L, 4);
        let d = back;
        while (d < REACH && edge(to[0] + dx * d, to[1] + dz * d) > 0) d += 0.1;
        if (d >= REACH || d === back) continue;
        const k: XZ = [to[0] + dx * (d - 0.05), to[1] + dz * (d - 0.05)], e = 0.3;
        const gx = edge(k[0] + e, k[1]) - edge(k[0] - e, k[1]), gz = edge(k[0], k[1] + e) - edge(k[0], k[1] - e), g = Math.hypot(gx, gz);
        const across = g > 1e-6 ? -(gx * dx + gz * dz) / g : 0;
        // (one that runs along the street doesn't cross its kerb)
        if (across < 0.4) continue;
        const n: XZ = [gx / g, gz / g];
        out.push({ k, t: [-n[1], n[0]], n, half: w / 2 / across });
    }
    return out;
}

/** Is (x, z) within `far` metres of where a lowered kerb slopes. */
export const nearLow = (lows: readonly Low[], x: number, z: number, far: number) => lows.some((l) => Math.hypot(x - l.k[0], z - l.k[1]) < l.half + (l.ramp ?? RAMP) + far);

/** How far down the kerb and the pavement are at a point: 0 (full height) to 1. */
export function lowAt(lows: readonly Low[], x: number, z: number): number {
    let best = 0;
    for (const l of lows) {
        const dx = x - l.k[0], dz = z - l.k[1];
        if (dx * dx + dz * dz > 36) continue;
        const u = Math.abs(dx * l.t[0] + dz * l.t[1]) - l.half, v = dx * l.n[0] + dz * l.n[1], ramp = l.ramp ?? RAMP;
        if (u > ramp || v < -0.8 || v > KERB + SLOPE) continue;
        best = Math.max(best, (u < 0 ? 1 : 1 - u / ramp) * (v < KERB ? 1 : 1 - (v - KERB) / SLOPE));
    }
    return best;
}
