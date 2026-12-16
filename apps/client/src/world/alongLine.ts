// Points along a line on the ground, evenly apart: lamps along a lit track, posts along a trail.

/** A point on a line: where, the unit vector the line runs there, and how far along it is (m). */
export type AlongPoint = { x: number; z: number; ux: number; uz: number; along: number };

/** Points every `step` metres along a line of [x, z, x, z, …], the first `from` metres in. */
export function alongLine(p: readonly number[], step: number, from = 0): AlongPoint[] {
    const out: AlongPoint[] = [];
    let along = 0, next = from;
    for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l = Math.hypot(dx, dz);
        while (l > 0 && next <= along + l) {
            const t = (next - along) / l;
            out.push({ x: ax + dx * t, z: az + dz * t, ux: dx / l, uz: dz / l, along: next });
            next += step;
        }
        along += l;
    }
    return out;
}
