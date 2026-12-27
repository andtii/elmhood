// The world ends at the border of Älmhults kommun (town/kommun.gen.json): nobody walks, rides or jumps past it, and
// the ground beyond is scenery, drawn BEYOND.ground metres out (packages/protocol/src/kommun.ts). Trains and buses
// drive on out of sight. Pure, tested (border.test.ts).
import { BEYOND, outsideBy, type Kommun } from '@elmhood/protocol';
import { offStrand, onStrand } from '../strand/place.ts';
import file from '../../../../town/kommun.gen.json';

const kommun = file as unknown as Kommun;

/** The border's distance from where it was last asked for: anything nearer than that lies on the same side (one asks
 *  about places a step apart, many times a second). */
const near = { x: NaN, z: NaN, clear: -1, inside: false };

/** How far (x, z) lies outside the kommun (m); 0 inside it. */
export const outside = (x: number, z: number): number => outsideBy(kommun, x, z);

/** Is (x, z) outside the kommun? (The beach far out there, strand/, is a place of its own, with an end of its own.) */
export function pastBorder(x: number, z: number): boolean {
    if (onStrand(x, z)) return offStrand(x, z) > 0;
    if (Math.hypot(x - near.x, z - near.z) < near.clear) return !near.inside;
    const d = outside(x, z);
    near.x = x; near.z = z; near.inside = d === 0;
    near.clear = d || toBorder(x, z);
    return d > 0;
}

/** How far past the end of where one may go (x, z) lies (m): the kommun's border, or the beach's own end. */
export const pastBy = (x: number, z: number): number => (onStrand(x, z) ? offStrand(x, z) : outside(x, z));

/** The distance to the border itself, from either side (m). */
export function toBorder(x: number, z: number): number {
    let best = Infinity;
    for (const r of kommun.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const ax = r[j]!, az = r[j + 1]!, dx = r[i]! - ax, dz = r[i + 1]! - az, l = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), ex = ax + t * dx - x, ez = az + t * dz - z;
        best = Math.min(best, ex * ex + ez * ez);
    }
    return Math.sqrt(best);
}

const cells = new Map<string, boolean>();
/** Is the light cell with its middle at (x, z) drawn: in the kommun, or near enough outside it? */
export function cellShown(x: number, z: number): boolean {
    const k = `${x}_${z}`;
    let v = cells.get(k);
    if (v === undefined) cells.set(k, v = outside(x, z) <= BEYOND.ground);
    return v;
}
