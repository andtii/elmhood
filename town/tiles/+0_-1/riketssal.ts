// Rikets sal's yard (Knutsgatan 12, buildings/w554354773), after the owner's photos (December 2026):
// - a raised bed of dark slate chips with young trees, in front of the north gable and in the corner
//   between the hall and the wing, behind a board-formed concrete wall over the car park;
// - steps up from the car park along the wing's north wall to its door, a handrail on the wall;
// - south of the wing, steps up from the car park to a paved forecourt along the south side, the
//   entrance under a tiled canopy on two posts, and the neighbour's slatted fence with bike racks;
// - the asphalt round it, from the drive in off Knutsgatan by the viaduct to the car park's rows.
// The car park itself (its drive and bays) is the pipeline's. See buildings/w554354773/refs.md.
import { Color } from 'three';
import { LocalFrame, bar, frameBox, placeChance, type GenTile, type MeshBuilder, type Yard } from '@elmhood/town-kit';
import type { TreeInst } from '../../../apps/client/src/world/nature/placement.ts';

const ID = 'w554354773';
const CONCRETE = new Color('#8f8c85'), STEP = new Color('#7f7d78'), SLATE = new Color('#4b4f56'), PAVING = new Color('#8e8a84');
const STEEL = new Color('#9fa3a7'), ASPHALT = new Color('#45474b'), BARK = new Color('#5a4a3c'), STAKE = new Color('#9a7a55');
const SLATS = new Color('#6b5a4a'), POST = new Color('#4e4238'), TILES = new Color('#80848a'), SOFFIT = new Color('#d8d8d4');

// the building's frame (u south along Knutsgatan, v west) and its footprint there, as in building.tsx
const U0 = -11.43, U1 = 11.42, UW = -1.72, V0 = -9.52, VM = 2.45, V1 = 9.52;
const COURT = 0.35;                         // the doors' sills on the car park side (building.tsx)
// the gravel bed: from the north gable 4.3 m out, from the pavement to the line of the wing's west gable
const TU0 = U0 - 4.3, TV0 = V0 + 0.4, VW = V1 - 0.2;
const WT = -0.3;                            // its wall's top, under the building's base (the ground model falls faster here than the street)
const NS: [number, number] = [UW - 1.7, UW];   // the steps along the wing's north wall, across u
const FORE = 0.2, FD = 4.2;                 // the forecourt's paving (above the base) and its depth south of the wall
/** Where the young trees stand in the gravel (frame u, v). */
const TREES: [number, number][] = [[U0 - 2.3, -6.0], [U0 - 2.3, -1.0], [U0 + 2.8, VM + 3.6], [UW - 3.4, VM + 2.4]];

const frameOf = (t: GenTile) => {
    const g = t.buildings.find((b) => b.id === ID);
    return g ? LocalFrame.of(g) : null;
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** How far (u, v) is from the building's walls. */
function apart(u: number, v: number) {
    const box = (a0: number, a1: number, b0: number, b1: number) => Math.hypot(Math.max(a0 - u, 0, u - a1), Math.max(b0 - v, 0, v - b1));
    return Math.min(box(U0, U1, V0, VM), box(UW, U1, VM, V1));
}
/** Steps from the ground at `foot` (v) up to `top`, rising towards the street (−v), across u0..u1; returns where the top step ends. */
function steps(b: Yard, f: LocalFrame, gy: (u: number, v: number) => number, u0: number, u1: number, foot: number, top: number) {
    const g = Math.min(gy(u0, foot), gy(u1, foot)), n = Math.max(1, Math.ceil((top - g) / 0.17)), run = 0.3;
    for (let i = 0; i < n; i++) {
        const y = g + ((i + 1) * (top - g)) / n, lo = Math.min(g, gy(u0, foot - (i + 1) * run)) - 0.2;
        for (const m of [b.m, b.solid]) frameBox(m, f, u0, u1, foot - (i + 1) * run, foot - i * run, lo, y, STEP);
    }
    return foot - n * run;
}

/** The gravel bed, its wall, the steps up to the wing's north door and the asphalt round them. */
export function riketsSal(b: Yard, t: GenTile, heightAt: (x: number, z: number) => number) {
    const f = frameOf(t);
    if (!f) return;
    const gy = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - f.base; };

    // the asphalt: off the car park's drive, round the gravel bed and up to the wing
    const ring: [number, number][] = [[23.6, 127.4], [49.1, 132.8], toXZ(f, TU0 - 0.1, TV0 - 0.1), toXZ(f, TU0 - 0.1, VW + 0.3),
        toXZ(f, NS[0] - 0.1, VW + 0.3), toXZ(f, NS[0] - 0.1, V1 + 0.6), toXZ(f, UW + 0.05, V1 + 0.6), [24.7, 140.2], [25.2, 134.0], [19.4, 132.9], [17.9, 130.6], [19.9, 128.1]];
    cells(b.m, ring, (x, z) => heightAt(x, z) + 0.06, ASPHALT);

    // the steps (their top a landing along the wall to the door) and the handrail is on the wall
    const stop = steps(b, f, gy, NS[0], NS[1], V1 + 0.4, COURT);
    for (const m of [b.m, b.solid]) frameBox(m, f, NS[0], NS[1], V1 - 4.4, stop, Math.min(gy(NS[0], stop), gy(NS[0], V1 - 4.4)) - 0.2, COURT, STEP);

    // the wall, board-formed concrete, round the bed's outer sides, a metre at a time so it stands
    // at least a little over the ground everywhere
    const W = 0.2;
    const run = (ua: number, va: number, ub: number, vb: number, side: [number, number, number, number]) => {
        const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.ceil(L));
        for (let i = 0; i < n; i++) {
            const k0 = i / n, k1 = (i + 1) / n;
            const pu0 = ua + (ub - ua) * k0, pv0 = va + (vb - va) * k0, pu1 = ua + (ub - ua) * k1, pv1 = va + (vb - va) * k1;
            const top = Math.max(WT, gy(pu0, pv0) + 0.15, gy(pu1, pv1) + 0.15), lo = Math.min(gy(pu0, pv0), gy(pu1, pv1)) - 0.3;
            const [du0, du1, dv0, dv1] = side;
            for (const m of [b.m, b.solid]) frameBox(m, f, Math.min(pu0, pu1) + du0, Math.max(pu0, pu1) + du1, Math.min(pv0, pv1) + dv0, Math.max(pv0, pv1) + dv1, lo, top, CONCRETE);
        }
    };
    run(TU0, TV0 - W, TU0, VW + W, [-W, 0, 0, 0]);       // north, over the drive
    run(TU0, VW, NS[0], VW, [0, 0, 0, W]);               // west, over the car park, to the steps
    run(TU0, TV0, U0, TV0, [0, 0, -W, 0]);               // east, along the pavement

    // the slate chips, heaped up towards the walls
    const bed: [number, number][] = [[TU0, TV0], [TU0, VW], [NS[0], VW], [NS[0], stop], [NS[1], stop], [NS[1], VM], [U0, VM], [U0, TV0]];
    const surf = (u: number, v: number) => Math.max(gy(u, v) + 0.05, WT - 0.05 + (COURT - 0.12 - WT) * clamp01(1 - apart(u, v) / 3.5));
    const toUV = (x: number, z: number): [number, number] => { const dx = x - f.cx, dz = z - f.cz; return [dx * f.c + dz * f.s, -dx * f.s + dz * f.c]; };
    const ringXZ = bed.map(([u, v]) => toXZ(f, u, v));
    for (const m of [b.m, b.solid]) cells(m, ringXZ, (x, z) => { const [u, v] = toUV(x, z); return f.base + surf(u, v); }, SLATE);

    // a lamp post in the bed by the steps' top
    const [lx, , lz] = f.P(UW - 2.2, V1 - 4.0, 0), ly = f.base + surf(UW - 2.2, V1 - 4.0);
    bar(b.m, [lx, ly, lz], [lx, ly + 3.9, lz], 0.06, STEEL, 6);
    frameBox(b.m, new LocalFrame(lx, lz, 0, ly), -0.3, 0.3, -0.3, 0.3, 3.9, 3.98, STEEL);
    frameBox(b.m, new LocalFrame(lx, lz, 0, ly), -0.18, 0.18, -0.18, 0.18, 3.75, 3.9, SOFFIT);
    frameBox(b.solid, new LocalFrame(lx, lz, 0, ly), -0.07, 0.07, -0.07, 0.07, 0, 3.9, STEEL);
}

/** South of the building: steps up from the car park along the wing's south wall, a paved
 *  forecourt to the street with the entrance under a tiled canopy, and the neighbour's slatted
 *  fence along its far side with a few bike racks. */
export function riketsSouth(b: Yard, t: GenTile, heightAt: (x: number, z: number) => number) {
    const f = frameOf(t);
    if (!f) return;
    const gy = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - f.base; };
    const stop = steps(b, f, gy, U1 + 0.05, U1 + 2.0, V1 + 0.4, FORE);
    const end = V0 - 0.6;

    // the paving, in squares of two shades
    for (let u = U1; u < U1 + FD - 0.01; u += 1.2) for (let v = stop; v > end + 0.01; v -= 1.2) {
        const u1 = Math.min(u + 1.2, U1 + FD), v1 = Math.max(v - 1.2, end), k = placeChance(u * 7.1, v * 3.3, 9);
        const col = PAVING.clone().multiplyScalar(0.94 + 0.1 * k), lo = Math.min(gy(u, v), gy(u1, v1)) - 0.25;
        frameBox(b.m, f, u + 0.01, u1 - 0.01, v1 + 0.01, v - 0.01, lo, FORE, col);
    }
    frameBox(b.solid, f, U1, U1 + FD, end, stop, Math.min(gy(U1 + FD, stop), gy(U1, stop)) - 0.3, FORE, PAVING);

    // the canopy over the entrance: tiles on a slope out from the wall, two posts at its edge
    const c0 = VM - 2.4, c1 = VM + 3.0, cu = U1 + 2.6, hi = 3.0, lo = 2.55;
    const P = f.P;
    b.m.quad(P(U1, c1, hi + 0.12), P(cu, c1, lo + 0.12), P(cu, c0, lo + 0.12), P(U1, c0, hi + 0.12), TILES, f.N(0.17, 0, 1));
    b.m.quad(P(U1, c0, hi), P(cu, c0, lo), P(cu, c1, lo), P(U1, c1, hi), SOFFIT, f.N(-0.17, 0, -1));
    frameBox(b.m, f, cu - 0.05, cu + 0.05, c0, c1, lo - 0.1, lo + 0.14, POST);
    for (const v of [c0 + 0.2, c1 - 0.2]) for (const m of [b.m, b.solid]) frameBox(m, f, cu - 0.2, cu - 0.08, v - 0.06, v + 0.06, FORE, lo, POST);

    // the neighbour's fence: horizontal slats with gaps on posts, from the steps' top to the street
    const FU = U1 + FD + 0.05;
    for (let i = 0; i < 12; i++) frameBox(b.m, f, FU, FU + 0.03, end, stop, FORE + 0.1 + i * 0.13, FORE + 0.19 + i * 0.13, SLATS);
    frameBox(b.solid, f, FU, FU + 0.1, end, stop, FORE, FORE + 1.7, SLATS);
    for (let v = stop; v > end - 0.01; v -= 2.0) frameBox(b.m, f, FU + 0.03, FU + 0.12, v - 0.05, v + 0.05, FORE - 0.1, FORE + 1.75, POST);
    // bike racks along it
    for (let i = 0; i < 4; i++) {
        const v = stop - 2.5 - i * 0.8;
        const a = P(FU - 0.9, v, FORE), c = P(FU - 0.1, v, FORE);
        bar(b.m, a, [a[0], a[1] + 0.75, a[2]], 0.02, STEEL, 4);
        bar(b.m, [a[0], a[1] + 0.75, a[2]], [c[0], c[1] + 0.75, c[2]], 0.02, STEEL, 4);
        bar(b.m, c, [c[0], c[1] + 0.75, c[2]], 0.02, STEEL, 4);
    }
}

/** The young trees in the gravel bed, each tied to two stakes. */
export function riketsTrees(b: Yard, t: GenTile): TreeInst[] {
    const f = frameOf(t);
    if (!f) return [];
    return TREES.map(([u, v], i) => {
        const [x, , z] = f.P(u, v, 0), y = f.base + WT - 0.05 + (COURT - 0.12 - WT) * clamp01(1 - apart(u, v) / 3.5), s = 0.14 * (0.9 + 0.2 * placeChance(x, z, 4));
        const tf = new LocalFrame(x, z, 0, y);
        frameBox(b.solid, tf, -0.08, 0.08, -0.08, 0.08, 0, 2, BARK);
        for (const d of [-0.25, 0.25]) frameBox(b.m, tf, -0.025, 0.025, d - 0.025, d + 0.025, 0, 1.5, STAKE);
        frameBox(b.m, tf, -0.02, 0.02, -0.25, 0.25, 1.2, 1.24, STAKE);
        return { sp: 'linden' as const, x, y, z, yaw: placeChance(x, z, 5) * 6.28 + i, s, sy: s * 1.6, hsl: [0.24, 0.42, 0.62] as [number, number, number] };
    });
}

const toXZ = (f: LocalFrame, u: number, v: number): [number, number] => { const [x, , z] = f.P(u, v, 0); return [x, z]; };

/** A surface over `ring` (world x, z), at the height `y` gives, in half-metre cells cut at its edge. */
function cells(m: MeshBuilder, ring: [number, number][], y: (x: number, z: number) => number, col: Color) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), s = 0.5;
    const x0 = Math.floor(Math.min(...xs) / s) * s, z0 = Math.floor(Math.min(...zs) / s) * s;
    for (let x = x0; x < Math.max(...xs); x += s) for (let z = z0; z < Math.max(...zs); z += s) {
        const piece = clip(ring, x, z, x + s, z + s);
        for (let i = 1; i + 1 < piece.length; i++) {
            const [a, c, d] = [piece[0], piece[i], piece[i + 1]];
            m.tri([a[0], y(a[0], a[1]), a[1]], [c[0], y(c[0], c[1]), c[1]], [d[0], y(d[0], d[1]), d[1]], col, [0, 1, 0]);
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
