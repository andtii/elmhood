// Rikets sal's yard (Knutsgatan 12, buildings/w554354773): a paved terrace in front of the north
// gable on a concrete retaining wall, with three young trees in beds along it and steps with
// handrails down to the car park on its west side; and the asphalt round it, from the drive in off
// Knutsgatan by the viaduct to the car park's rows. The car park itself (its drive and bays) is
// the pipeline's. See buildings/w554354773/refs.md.
import { Color } from 'three';
import { LocalFrame, bar, frameBox, placeChance, type GenTile, type Yard } from '@elmhood/town-kit';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';

const ID = 'w554354773';
const CONCRETE = new Color('#9d9b95'), SLABS = new Color('#aaa69d'), STEP = new Color('#a3a09a'), EARTH = new Color('#4a3a2c');
const STEEL = new Color('#5d6166'), FENCE = new Color('#7d8288'), ASPHALT = new Color('#45474b'), BARK = new Color('#5a4a3c');

// the building's frame (u south along Knutsgatan, v west) and its footprint there, as in building.tsx
const U0 = -11.43, U1 = 11.42, UW = -1.72, V0 = -9.52, VM = 2.45, V1 = 9.52;
// the terrace: from the north gable 4.3 m out, from the pavement to 2.4 m past the hall's west wall
const TU0 = U0 - 4.3, TV0 = V0 + 0.4, TV1 = VM + 2.4;
const TOP = -0.45;                      // its paving, under the building's base (see refs.md: the ground model falls faster here than the street)
const STAIR: [number, number] = [U0 - 3.6, U0 - 2.2];   // the steps down to the car park, across u
/** Where the trees stand on the terrace (frame u, v). */
const TREES: [number, number][] = [[U0 - 2.4, -4.2], [U0 - 2.4, 0.4], [U0 - 2.4, 3.6]];

const frameOf = (t: GenTile) => {
    const g = t.buildings.find((b) => b.id === ID);
    return g ? LocalFrame.of(g) : null;
};

/** The terrace, its wall, the steps and the asphalt round them. */
export function riketsSal(b: Yard, t: GenTile, heightAt: (x: number, z: number) => number) {
    const f = frameOf(t);
    if (!f) return;
    const gy = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - f.base; };
    const low = Math.min(gy(TU0, TV0), gy(TU0, TV1), gy(U0, TV1)) - 0.3;

    // the asphalt: off the car park's drive, round the terrace and up to the wing
    const ring: [number, number][] = [[23.6, 127.4], [49.1, 132.8], toXZ(f, TU0 - 0.1, TV0 - 0.1), toXZ(f, TU0 - 0.1, TV1 + 0.1),
        toXZ(f, U0, TV1 + 0.1), toXZ(f, UW + 0.05, VM + 0.05), toXZ(f, UW + 0.05, V1 + 0.6), [24.7, 140.2], [25.2, 134.0], [19.4, 132.9], [17.9, 130.6], [19.9, 128.1]];
    asphalt(b, ring, heightAt);

    // the retaining wall on three sides (a small upstand over the paving), the fill for walking on
    const W = 0.22;
    frameBox(b.m, f, TU0 - W, TU0, TV0 - W, TV1 + W, low, TOP + 0.1, CONCRETE);        // north
    frameBox(b.m, f, TU0, U0, TV0 - W, TV0, low, TOP + 0.1, CONCRETE);                 // east, along the pavement
    frameBox(b.m, f, TU0, STAIR[0], TV1, TV1 + W, low, TOP + 0.1, CONCRETE);           // west, either side of the steps
    frameBox(b.m, f, STAIR[1], U0, TV1, TV1 + W, low, TOP + 0.1, CONCRETE);
    frameBox(b.m, f, U0, U0 + 0.3, VM, TV1 + W, low, TOP + 0.1, CONCRETE);             // back to the hall's west wall
    const top = (u0: number, u1: number, v0: number, v1: number) =>
        b.m.quad(f.P(u0, v0, TOP), f.P(u1, v0, TOP), f.P(u1, v1, TOP), f.P(u0, v1, TOP), SLABS, f.N(0, 0, 1));
    top(TU0, U0, TV0, TV1);
    frameBox(b.solid, f, TU0 - W, U0, TV0 - W, TV1 + W, low, TOP, CONCRETE);

    // beds round the trees
    for (const [u, v] of TREES) {
        frameBox(b.m, f, u - 0.7, u + 0.7, v - 0.7, v + 0.7, TOP, TOP + 0.12, CONCRETE);
        frameBox(b.m, f, u - 0.58, u + 0.58, v - 0.58, v + 0.58, TOP + 0.1, TOP + 0.13, EARTH);
        frameBox(b.solid, f, u - 0.7, u + 0.7, v - 0.7, v + 0.7, TOP, TOP + 0.12, CONCRETE);
    }

    // the steps down to the car park, out of the west wall, with a handrail either side
    const ground = gy((STAIR[0] + STAIR[1]) / 2, TV1 + 3.2);
    const n = Math.max(2, Math.round((TOP - ground) / 0.17)), run = 0.3;
    for (let i = 0; i < n; i++) {
        const y = TOP - ((i + 1) * (TOP - ground)) / (n + 1);
        frameBox(b.m, f, STAIR[0], STAIR[1], TV1 + W + i * run, TV1 + W + (i + 1) * run, low, y, STEP);
        frameBox(b.solid, f, STAIR[0], STAIR[1], TV1 + W + i * run, TV1 + W + (i + 1) * run, low, y, STEP);
    }
    const end = TV1 + W + n * run;
    for (const u of [STAIR[0] - 0.05, STAIR[1] + 0.05]) {
        const a = f.P(u, TV1 - 0.4, TOP + 0.9), c = f.P(u, end, ground + 0.9);
        bar(b.m, a, c, 0.025, STEEL, 6);
        for (const [v, y] of [[TV1 - 0.4, TOP], [(TV1 + end) / 2, (TOP + ground) / 2], [end, ground]] as const)
            bar(b.m, f.P(u, v, y - 0.05), f.P(u, v, y + 0.9), 0.025, STEEL, 6);
    }
}

/** South of the building (seen on the dashcam films): concrete steps from the car park up to
 *  Knutsgatan between the hall's south gable and the neighbour, and a fence of grey boards on a
 *  concrete kerb along the wing's south side, the ground behind it higher than the car park. */
export function riketsSouth(b: Yard, t: GenTile, heightAt: (x: number, z: number) => number) {
    const f = frameOf(t);
    if (!f) return;
    const gy = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - f.base; };
    // the steps: a tread wherever the ground has climbed a riser's height since the last one
    const SU0 = U1 + 0.9, SU1 = U1 + 2.3, from = VM + 1.0, to = V0 - 0.6, d = 0.3;
    let y = gy((SU0 + SU1) / 2, from) + 0.02, v = from, start = from;
    const tread = (v0: number, v1: number, top: number) => {
        const lo = Math.min(gy(SU0, v0), gy(SU1, v0), gy(SU0, v1), gy(SU1, v1)) - 0.25;
        frameBox(b.m, f, SU0, SU1, Math.min(v0, v1), Math.max(v0, v1), lo, top, STEP);
        frameBox(b.solid, f, SU0, SU1, Math.min(v0, v1), Math.max(v0, v1), lo, top, STEP);
    };
    while (v - d > to) {
        const g = Math.max(gy(SU0, v - d), gy(SU1, v - d), gy((SU0 + SU1) / 2, v - d));
        if (g - y > 0.12) { tread(start, v, y); y += Math.min(0.17, g - y); start = v; }
        v -= d;
    }
    tread(start, to, y);
    // a kerb on the low side of the steps
    for (let s = from; s - 1 > to; s -= 1) {
        const top = Math.max(gy(SU1 + 0.15, s), gy(SU1 + 0.15, s - 1)) + 0.25;
        frameBox(b.m, f, SU1, SU1 + 0.15, s - 1, s, top - 0.6, top, CONCRETE);
    }

    // the fence along the wing: posts every 2.4 m, five grey boards, on a kerb
    const FU = U1 + 3.2, fv0 = VM, fv1 = V1 + 0.8;
    for (let a = fv0; a < fv1 - 0.01; a += 1) {
        const a1 = Math.min(a + 1, fv1), k = Math.max(gy(FU, a), gy(FU, a1)) + 0.3;
        frameBox(b.m, f, FU - 0.1, FU + 0.1, a, a1, k - 0.6, k, CONCRETE);
        frameBox(b.solid, f, FU - 0.1, FU + 0.1, a, a1, k - 0.6, k + 1.1, CONCRETE);
        for (let i = 0; i < 5; i++) frameBox(b.m, f, FU - 0.03, FU + 0.03, a, a1, k + 0.12 + i * 0.2, k + 0.27 + i * 0.2, FENCE);
    }
    for (let a = fv0; a <= fv1 + 0.01; a += 2.4) {
        const k = gy(FU, a) + 0.3;
        frameBox(b.m, f, FU - 0.05, FU + 0.05, a - 0.04, a + 0.04, k, k + 1.15, STEEL);
    }
}

/** The three young trees on the terrace, standing in their beds. */
export function riketsTrees(b: Yard, t: GenTile): TreeInst[] {
    const f = frameOf(t);
    if (!f) return [];
    return TREES.map(([u, v], i) => {
        const [x, , z] = f.P(u, v, 0), y = f.base + TOP + 0.12, s = 0.2 * (0.92 + 0.16 * placeChance(x, z, 4));
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.1, 0.1, -0.1, 0.1, 0, 2, BARK);
        return { sp: 'linden' as const, x, y, z, yaw: placeChance(x, z, 5) * 6.28 + i, s, sy: s * 1.5, hsl: [0.24, 0.42, 0.62] as [number, number, number] };
    });
}

const toXZ = (f: LocalFrame, u: number, v: number): [number, number] => { const [x, , z] = f.P(u, v, 0); return [x, z]; };

/** Asphalt over the ground inside `ring` (world x, z), in half-metre cells cut at its edge, just over the terrain. */
function asphalt(b: Yard, ring: [number, number][], heightAt: (x: number, z: number) => number) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), s = 0.5;
    const x0 = Math.floor(Math.min(...xs) / s) * s, z0 = Math.floor(Math.min(...zs) / s) * s;
    const y = (x: number, z: number) => heightAt(x, z) + 0.06;
    for (let x = x0; x < Math.max(...xs); x += s) for (let z = z0; z < Math.max(...zs); z += s) {
        const piece = clip(ring, x, z, x + s, z + s);
        for (let i = 1; i + 1 < piece.length; i++) {
            const [a, c, d] = [piece[0], piece[i], piece[i + 1]];
            b.m.tri([a[0], y(a[0], a[1]), a[1]], [c[0], y(c[0], c[1]), c[1]], [d[0], y(d[0], d[1]), d[1]], ASPHALT, [0, 1, 0]);
        }
    }
}

/** The part of `ring` inside the box (Sutherland-Hodgman, one side of the box at a time). */
function clip(ring: [number, number][], x0: number, z0: number, x1: number, z1: number): [number, number][] {
    let out = ring;
    const sides: [(p: [number, number]) => number][] = [[(p) => p[0] - x0], [(p) => x1 - p[0]], [(p) => p[1] - z0], [(p) => z1 - p[1]]];
    for (const [d] of sides) {
        const next: [number, number][] = [];
        for (let i = 0; i < out.length; i++) {
            const p = out[i], q = out[(i + 1) % out.length], dp = d(p), dq = d(q);
            if (dp >= 0) next.push(p);
            if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
        }
        out = next;
        if (out.length < 3) return [];
    }
    return out;
}
