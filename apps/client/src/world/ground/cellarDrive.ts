// A drive down to a garage in a house's cellar (looks.ts: a garage door whose `y` lies under the ground): how it is laid, the hole it makes in the ground's own
// triangles, its floor, and the low walls that hold the lawn. What is drawn, what is solid and `heightAt` (protocol's sunk.ts) all go by the same few numbers. Pure, tested.
import type { MeshBuilder, Paving, XZ } from '@elmhood/town-kit';
import { Color } from 'three';
import { floorAt, inSunk, onSunk, type Sunk } from '../../../../../packages/protocol/src/sunk.ts';
import { side, type Poly, type Samples } from './cut.ts';
import { tint, type SurfaceBuilder, type Tint } from './builder.ts';
import { SURF } from './surf.ts';

/** `beside`: its left (1) or right (-1) side is the house's own wall, from its lower end so far up. */
export type CellarDrive = Sunk & { paving: Paving; beside?: { side: 1 | -1; to: number } };

/** Level before the door (m); no steeper than this, which a bicycle rides up (18° is the most it does); and no hole shallower than this at the door is dug at all. */
export const APRON = 0.8, STEEP = Math.tan((16 * Math.PI) / 180), DUG = 0.5;
/** The least a slope is long (m). */
const SHORT = 2.4;

/** Its foot as high as the way out leaves room for, from as deep as it was seen; undefined where there is nothing to dig. `ground`: the lawn's height. */
export function layDown(line: { a: XZ; b: XZ; w: number; level: number }, seen: number, ground: (x: number, z: number) => number): Sunk | undefined {
    const L = Math.hypot(line.b[0] - line.a[0], line.b[1] - line.a[1]), at = (s: number, t: number) => ground(...onSunk(line, s, t)), run = L - line.level, top = [at(L, -line.w / 2), at(L, line.w / 2)] as const;
    if (run < SHORT) return undefined;
    const foot = Math.max(seen, Math.min(...top) - STEEP * run);
    return at(0.3, 0) - foot < DUG ? undefined : { ...line, foot, top };
}

/** The garage door: its wall and how long that is, its middle along it, its width, and how high its foot was seen. */
export type CellarDoor = { wall: { at(a: number, y: number, o: number): readonly [number, number, number]; n: readonly [number, number, number] }; long: number; a: number; w: number; foot: number };
/** How far off a front door and its steps a drive keeps (m), how wide it is at most, how far past its door at the least, and how wide one along the house is. */
const DOOR = 1.1, WIDE = 5.2, PAST = 0.3, ALONG = 3;

/** The drive down to a garage in the cellar: straight out to the street (`to`: the way there), or along the house, from a door in its side wall. `stretch`: how wide
 *  the drive was seen; `doors`: the house's other doors; `free`: ground of the plot, no street, pavement or house. */
export function cellarDrive({ wall, long, a, w, foot }: CellarDoor, to: XZ, paving: Paving, stretch: number, doors: readonly XZ[], free: (x: number, z: number) => boolean, ground: (x: number, z: number) => number): CellarDrive | undefined {
    const P = (q: number, o: number): XZ => { const [x, , z] = wall.at(q, 0, o); return [x, z]; }, [u0, u1] = [P(0, 0), P(1, 0)], along: XZ = [u1[0] - u0[0], u1[1] - u0[1]], out = wall.n[0] * to[0] + wall.n[2] * to[1], up = along[0] * to[0] + along[1] * to[1];
    let from: XZ, dir: XZ, wide: number, level = APRON, beside: CellarDrive['beside'];
    if (out > 0.7) {
        let lo = Math.max(0, a - w / 2 - PAST), hi = Math.min(long, a + w / 2 + PAST);
        const more = Math.max(0, Math.min(stretch, WIDE) - (hi - lo));
        [lo, hi] = [Math.max(0, lo - more / 2), Math.min(long, hi + more / 2)];
        for (const d of doors) { const q = (d[0] - u0[0]) * along[0] + (d[1] - u0[1]) * along[1], o = (d[0] - u0[0]) * wall.n[0] + (d[1] - u0[1]) * wall.n[2]; if (o > -0.5 && o < 3) { if (q < a) lo = Math.min(a - w / 2, Math.max(lo, q + DOOR)); else hi = Math.max(a + w / 2, Math.min(hi, q - DOOR)); } }
        // (what stands beside the way, a shed or the neighbour's hedge, makes it narrower, as far as its door)
        const clear = (q: number) => [0.4, 1.4, 2.4, 3.4].every((o) => free(...P(q, o)));
        while (lo < a - w / 2 - 0.1 && !clear(lo)) lo += 0.1;
        while (hi > a + w / 2 + 0.1 && !clear(hi)) hi -= 0.1;
        [from, dir, wide] = [P((lo + hi) / 2, -IN), [wall.n[0], wall.n[2]], hi - lo];
    } else if (Math.abs(up) > 0.7) {
        // (from past the door's far edge, level until it is by, and up along the wall)
        const k = up > 0 ? 1 : -1, back = Math.min(w / 2 + 0.5, k > 0 ? a : long - a), start = a - k * back;
        wide = ALONG; level = back + w / 2 + 0.3; dir = [along[0] * k, along[1] * k]; from = P(start, ALONG / 2 - IN);
        // (its left as one goes up is where `onSunk` has t over 0)
        beside = { side: dir[1] * -wall.n[0] - dir[0] * -wall.n[2] > 0 ? 1 : -1, to: k > 0 ? long - start : start };
    } else return undefined;
    const at = (s: number, t: number): XZ => [from[0] + dir[0] * s + dir[1] * t, from[1] + dir[1] * s - dir[0] * t], sides = [-0.5, -0.25, 0, 0.25, 0.5].map((k) => k * (wide - 0.3));
    let L = 0.4;
    while (L < 24 && sides.every((t) => free(...at(L, t)))) L += 0.1;
    const line = { a: from, b: at(L - 0.1, 0), w: wide };
    // (close to the street the level before the door is shorter, so the slope is as long as it can be)
    const laid = L < 24 ? layDown({ ...line, level }, foot, ground) ?? (beside ? undefined : layDown({ ...line, level: APRON / 2 }, foot, ground)) : undefined;
    return laid && { ...laid, paving, ...(beside && { beside }) };
}
/** It begins this far in under the house's wall (m), so no crack shows. */
const IN = 0.04;

type Vec = [number, number, number];
const area = (p: Poly) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]!; s += p[i]![0]! * q[2]! - q[0]! * p[i]![2]!; } return Math.abs(s) / 2; };

/** The ground's mesh without what is dug out of it: the triangles over a drive are cut along its sides, so nothing need be left out as it is drawn. `at`: each corner's
 *  numbers, so many each (a place first); `idx`: two triangles a square, row by row. */
export function digOut(g: Samples, at: readonly { of: Float32Array; each: number }[], idx: readonly number[], drives: readonly Sunk[]): { of: Float32Array[]; idx: number[] } {
    if (!drives.length) return { of: at.map((q) => q.of), idx: [...idx] };
    const hit = new Map<number, Poly[]>(), more: number[][] = at.map(() => []), last = g.n - 2, clamp = (v: number) => Math.min(last, Math.max(0, Math.floor(v)));
    const corner = (v: number) => at.flatMap((q) => Array.from(q.of.subarray(v * q.each, (v + 1) * q.each)));
    for (const d of drives) {
        const { L } = inSunk(d, ...d.b), h = d.w / 2, ring = ([[0, -h], [L, -h], [L, h], [0, h]] as const).map(([s, t]) => onSunk(d, s, t)), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
        for (let j = clamp((Math.min(...zs) - g.origin[1]) / g.step); j <= clamp((Math.max(...zs) - g.origin[1]) / g.step); j++) for (let i = clamp((Math.min(...xs) - g.origin[0]) / g.step); i <= clamp((Math.max(...xs) - g.origin[0]) / g.step); i++) for (const k of [0, 3]) {
            const n = (j * (g.n - 1) + i) * 6 + k, whole = hit.get(n) ?? [[0, 1, 2].map((c) => corner(idx[n + c]!))];
            let touched = false;
            const left = whole.flatMap((p) => {
                const out: Poly[] = [];
                let rest = p;
                for (let e = 0; e < 4 && rest.length > 2; e++) { const [a, b] = [ring[(e + 1) % 4]!, ring[e]!]; out.push(side(rest, a, b, -1)); rest = side(rest, a, b, 1); }
                if (rest.length < 3 || area(rest) < 1e-5) return [p];
                touched = true;
                return out.filter((q) => q.length > 2 && area(q) > 1e-5);
            });
            if (touched) hit.set(n, left);
        }
    }
    const out: number[] = [];
    let next = at[0]!.of.length / at[0]!.each;
    for (let n = 0; n < idx.length; n += 3) {
        const cut = hit.get(n);
        if (!cut) { out.push(idx[n]!, idx[n + 1]!, idx[n + 2]!); continue; }
        for (const p of cut) {
            for (const v of p) { let from = 0; at.forEach((q, k) => { more[k]!.push(...v.slice(from, from += q.each)); }); }
            for (let k = 1; k + 1 < p.length; k++) out.push(next, next + k, next + k + 1);
            next += p.length;
        }
    }
    return { of: at.map((q, k) => { const all = new Float32Array(q.of.length + more[k]!.length); all.set(q.of); all.set(more[k]!, q.of.length); return all; }), idx: out };
}

/** So far over the ground every drive's paving lies (shape.ts); its slope is drawn in so many pieces, or it would not follow a street that lies askew. */
const LIFT = 0.025, PIECES = 6;
const APRON_TINT = tint('#8f8c86'), GRATE = tint('#3a3b3c');

/** Its floor: the paving down the slope, and before the door a level piece of concrete with a grating across, where no puddle stands. */
export function drawFloor(b: SurfaceBuilder, d: CellarDrive, colour: Tint, type: number) {
    const { L } = inSunk(d, ...d.b), h = d.w / 2;
    const piece = (s0: number, s1: number, half: number, up: number, c: Tint, kind: number, solid: boolean) => {
        const slope = (floorAt(d, s1, 0, L) - floorAt(d, s0, 0, L)) / (s1 - s0), n = 1 / Math.hypot(1, slope), [ux, uz] = [(d.b[0] - d.a[0]) / L, (d.b[1] - d.a[1]) / L];
        const v = ([[s0, -half], [s0, half], [s1, half], [s1, -half]] as const).map(([s, t]) => { const [x, z] = onSunk(d, s, t); return b.v(x, floorAt(d, s, t, L) + up, z, -ux * slope * n, n, -uz * slope * n, c, t, s, kind, 0.95); });
        b.triUp(v[0]!, v[1]!, v[2]!, solid); b.triUp(v[0]!, v[2]!, v[3]!, solid);
    };
    piece(0, d.level, h, LIFT, APRON_TINT, SURF.plain, true);
    for (let i = 0; i < PIECES; i++) piece(d.level + ((L - d.level) * i) / PIECES, d.level + ((L - d.level) * (i + 1)) / PIECES, h, LIFT, colour, type, true);
    piece(d.level - 0.3, d.level - 0.14, h - 0.1, LIFT + 0.01, GRATE, SURF.plain, false);
}

/** The walls: so thick (m), and so far over the lawn where it is deep; none where the floor is less than this under it. */
const THICK = 0.18, OVER = 0.15, LOW = 0.06;
const CONCRETE = new Color('#a29f98');

/** The walls along it that hold the lawn, and across its lower end where no house stands there; drawn in `m`, and solid as drawn. `ground`: the lawn's height. */
export function drawWalls(out: readonly MeshBuilder[], d: CellarDrive, ground: (x: number, z: number) => number) {
    const { L } = inSunk(d, ...d.b), h = d.w / 2;
    /** Along a line at its edge, `o`: outwards, as [up along it, across]. */
    const wall = (from: XZ, to: XZ, o: XZ) => {
        const len = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.ceil(len / 1.2));
        const posts = Array.from({ length: n + 1 }, (_, i) => {
            const s = from[0] + ((to[0] - from[0]) * i) / n, t = from[1] + ((to[1] - from[1]) * i) / n, p = onSunk(d, s, t), q = onSunk(d, s + o[0] * THICK, t + o[1] * THICK), foot = floorAt(d, s, t, L), deep = Math.max(ground(...p), ground(...q)) - foot;
            return { p, q, foot, deep, low: ground(...q), top: foot + deep + Math.min(OVER, Math.max(0, deep) * 0.4) };
        });
        const [c, e] = [onSunk(d, 0, 0), onSunk(d, o[0], o[1])], [nx, nz] = [e[0] - c[0], e[1] - c[1]], at = (p: XZ, y: number): Vec => [p[0], y, p[1]];
        const end = (i: number, k: 1 | -1) => { const a = posts[i]!, b = posts[i + k]; const [x, z] = b ? [a.p[0] - b.p[0], a.p[1] - b.p[1]] : [0, 0]; for (const m of out) m.quad(at(a.p, a.foot - 0.1), at(a.q, a.foot - 0.1), at(a.q, a.top), at(a.p, a.top), CONCRETE, [x, 0, z]); };
        for (let i = 0; i < n; i++) {
            const a = posts[i]!, b = posts[i + 1]!;
            if (Math.max(a.deep, b.deep) < LOW) continue;
            for (const m of out) {
                m.quad(at(a.p, a.foot - 0.1), at(b.p, b.foot - 0.1), at(b.p, b.top), at(a.p, a.top), CONCRETE, [-nx, 0, -nz]);
                m.quad(at(a.p, a.top), at(b.p, b.top), at(b.q, b.top), at(a.q, a.top), CONCRETE, [0, 1, 0]);
                m.quad(at(a.q, a.low - 0.3), at(b.q, b.low - 0.3), at(b.q, b.top), at(a.q, a.top), CONCRETE, [nx, 0, nz]);
            }
            if (i === 0) end(0, 1);
            if (i === n - 1 || Math.max(b.deep, posts[i + 2]!.deep) < LOW) end(i + 1, -1);
        }
    };
    for (const k of [1, -1] as const) { const from = d.beside?.side === k ? Math.min(L, d.beside.to) : 0; if (L - from > 0.3) wall([from, k * h], [L, k * h], [0, k]); }
    if (d.beside) wall([0, -h - (d.beside.side < 0 ? 0 : THICK)], [0, h + (d.beside.side > 0 ? 0 : THICK)], [-1, 0]);
}
