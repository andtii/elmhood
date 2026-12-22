// The nearest place on a bus's way, for the stops' signs and the like: asked for every stop and every line when a
// timetable comes. Only the pages and the tools use it (the server doesn't compile it). Pure.
import type { Line } from './plan.ts';

/** A line's boxes, one round every BOX of its pieces: minX, minZ, maxX, maxZ. */
const boxes = new WeakMap<Line, Float64Array>(), BOX = 16;
function boxesOf(l: Line): Float64Array {
    let b = boxes.get(l);
    if (b) return b;
    const n = l.xs.length - 1;
    b = new Float64Array(Math.ceil(n / BOX) * 4);
    for (let k = 0; k * 4 < b.length; k++) {
        const xs = l.xs.slice(k * BOX, Math.min(n, (k + 1) * BOX) + 1), zs = l.zs.slice(k * BOX, Math.min(n, (k + 1) * BOX) + 1);
        b.set([Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], k * 4);
    }
    boxes.set(l, b);
    return b;
}

/** Nearest point of a line to (x, z): distance along it and distance off it; off Infinity when it is nowhere nearer
 *  than `within`. Asked for every stop and every line when a timetable comes: a stretch whose box is farther isn't looked at. */
export function project(l: Line, x: number, z: number, within = Infinity): { s: number; off: number } {
    const b = boxesOf(l), n = l.xs.length - 1;
    let s = 0, off = Infinity, best = within * within;
    for (let k = 0; k * 4 < b.length; k++) {
        const ox = Math.max(b[4 * k]! - x, 0, x - b[4 * k + 2]!), oz = Math.max(b[4 * k + 1]! - z, 0, z - b[4 * k + 3]!);
        if (ox * ox + oz * oz >= best) continue;
        for (let i = k * BOX + 1; i <= Math.min(n, (k + 1) * BOX); i++) {
            const ax = l.xs[i - 1]!, az = l.zs[i - 1]!, dx = l.xs[i]! - ax, dz = l.zs[i]! - az, L2 = dx * dx + dz * dz;
            const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
            const ex = x - ax - t * dx, ez = z - az - t * dz, d = ex * ex + ez * ez;
            if (d < best) { best = d; off = Math.sqrt(d); s = l.s[i - 1]! + t * (l.s[i]! - l.s[i - 1]!); }
        }
    }
    return { s, off };
}

