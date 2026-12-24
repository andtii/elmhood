// The daylight in a small hall (room.ts): what comes in through its windows and doorways, worked out once per vertex from
// the panes that stand in them while the room isn't drawn, and added to its lamps' light by how light it is outside.
import { BufferAttribute, type BufferGeometry } from 'three';

/** A piece of a window: its middle (world), the horizontal way in through it, its size (m²). */
export type Pane = { at: readonly [number, number, number]; to: readonly [number, number, number]; area: number };

/** The sky's light through a window, as bright as a pane right before a surface would make it, and what all of them
 *  give the whole room between them, from wall to wall. */
const SKY = [2.8, 2.9, 3.05] as const, ROUND = [0.2, 0.205, 0.215] as const;
/** In how many steps the day comes and goes. */
const STEPS = 12;

/** The pieces of the panes `lid` is made of, in a front that faces `out` (world x, z). Two triangles make a pane. */
export function windowsOf(lid: BufferGeometry, out: readonly [number, number]): Pane[] {
    const p = lid.getAttribute('position'), ix = lid.index, n = ix ? ix.count : p.count, panes: Pane[] = [];
    const corner = (i: number) => { const v = ix ? ix.getX(i) : i; return [p.getX(v), p.getY(v), p.getZ(v)] as const; };
    for (let i = 0; i + 2 < n; i += 3) {
        const a = corner(i), b = corner(i + 1), c = corner(i + 2), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const x = e[1]! * g[2]! - e[2]! * g[1]!, y = e[2]! * g[0]! - e[0]! * g[2]!, z = e[0]! * g[1]! - e[1]! * g[0]!, l = Math.hypot(x, y, z);
        if (l < 1e-6) continue;
        const s = x * out[0] + z * out[1] > 0 ? -1 / l : 1 / l;
        // four pieces of each, so that a wide window lights along all of its width
        const m = (q: readonly number[], r: readonly number[]) => [(q[0]! + r[0]!) / 2, (q[1]! + r[1]!) / 2, (q[2]! + r[2]!) / 2] as const, ab = m(a, b), bc = m(b, c), ca = m(c, a);
        for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]] as const)
            panes.push({ at: [0, 1, 2].map((k) => (t[0][k]! + t[1][k]! + t[2][k]!) / 3) as [number, number, number], to: [x * s, y * s, z * s], area: l / 8 });
    }
    return panes;
}

/** How much of the sky a point facing n has through the panes (1: nothing else before it). */
export function skyAt(p: readonly number[], n: readonly number[], panes: readonly Pane[]): number {
    let k = 0;
    for (const w of panes) {
        const x = w.at[0] - p[0]!, y = w.at[1] - p[1]!, z = w.at[2] - p[2]!, d2 = x * x + y * y + z * z, d = Math.sqrt(d2) || 1;
        const through = -(x * w.to[0] + y * w.to[1] + z * w.to[2]) / d;
        if (through <= 0) continue;
        // a quarter comes back from the walls and the floor, so that what is turned away isn't black (as lightOn's)
        k += (w.area * through * (0.25 + 0.75 * Math.max(0, (x * n[0]! + y * n[1]! + z * n[2]!) / d))) / (Math.PI * d2 + w.area);
    }
    return Math.min(1, k);
}

/** A part's own colours in the light of a bright day through the panes: what `addDay` adds. */
export function skyThrough(geo: BufferGeometry, bare: BufferAttribute, panes: readonly Pane[]): Float32Array {
    const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), out = new Float32Array(pos.count * 3), p = [0, 0, 0], n = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
        p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
        n[0] = nor.getX(i); n[1] = nor.getY(i); n[2] = nor.getZ(i);
        const k = skyAt(p, n, panes);
        out[i * 3] = bare.getX(i) * (SKY[0] * k + ROUND[0]); out[i * 3 + 1] = bare.getY(i) * (SKY[1] * k + ROUND[1]); out[i * 3 + 2] = bare.getZ(i) * (SKY[2] * k + ROUND[2]);
    }
    return out;
}

/** The daylight (0..1) in steps, so that a room's colours are made anew only now and then. */
export const dayStep = (daylight: number) => Math.round(Math.min(1, Math.max(0, daylight)) * STEPS) / STEPS;

/** The lamps' colours with this much of the day's, none past white, written in `to`, which may have been let go of since it was last sent
 *  to the graphics card (world/letGo.ts); `lamps` may not: a copy that is on no geometry. */
export function addDay(lamps: BufferAttribute, day: Float32Array, k: number, to: BufferAttribute): BufferAttribute {
    if (to.array.length !== lamps.array.length) to.array = lamps.array.slice();
    for (let i = 0, o = 0; i < to.count; i++, o += 3) to.setXYZ(i, Math.min(1, lamps.getX(i) + day[o]! * k), Math.min(1, lamps.getY(i) + day[o + 1]! * k), Math.min(1, lamps.getZ(i) + day[o + 2]! * k));
    to.needsUpdate = true;
    return to;
}
