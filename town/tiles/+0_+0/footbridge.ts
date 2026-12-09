// The glazed footbridge at Älmhult station as plain geometry, so it can be tested without a scene
// (see tile.tsx for what it is and where the positions come from). Returns three vertex-coloured
// geometries (steel, deck and stairs, glass) and one trimesh of everything you can walk on or into.
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';

export type XZ = [number, number];
const STEEL = new Color('#2c3033'), DECK = new Color('#8e8b85'), ROOF = new Color('#3a3f43'), CONCRETE = new Color('#a8a59e');
const WOOD = new Color('#b98a57'), STAINLESS = new Color('#b9bcbe');

export const WEST: XZ = [-35.42, -39.94];      // bridge ends (world x, z)
export const EAST: XZ = [17.11, -30.35];
export const MID_TOP: XZ = [-0.2, -33.5];      // stair down to the island platform
export const MID_FOOT: XZ = [-3.5, -13.8];
export const EAST_FOOT: XZ = [16.4, -24.9];    // stair tower down to platform 1
export const WEST_TURN: XZ = [-36.3, -37.4];   // IKEA side: landing, then the stair down to the west
export const WEST_FOOT: XZ = [-55.7, -42.4];
export const SQUARE_TOP: XZ = [23.6, -24.2];  // covered stair from the tower's first landing down to
export const SQUARE_FOOT: XZ = [25.3, -35.9];  // the square, by the station building's south gable
export const LIFT_EAST: XZ = [16.8, -32.9];    // where the lift passages end
export const LIFT_WEST: XZ = [-34.5, -43.2];
export const PLATFORM_H = 0.75;                // platform top above the ground (see platforms.ts)
export const CLEAR = 7.2;   // deck above the rail level
export const WIDTH = 3.2, TRUSS_H = 2.6;


export function buildFootbridge(h: (x: number, z: number) => number) {
    const deckY = Math.max(h(...WEST), h(...EAST), h(-8, -35)) + CLEAR;

    const steel = new MeshBuilder(), deck = new MeshBuilder(), glass = new MeshBuilder();
    const walk = new MeshBuilder(); // collider surfaces only
    /** Walking routes from the bridge deck down to the foot of each way down, as [x, y, z] points
     *  (y = the surface walked on): for people who use the bridge. */
    const paths: Record<string, [number, number, number][]> = {};
    const at = (p: XZ, y: number): [number, number, number] => [p[0], y, p[1]];

    /** Oriented box between two points in plan, from y0 to y1, `w` wide. */
    const beam = (m: MeshBuilder, a: XZ, b: XZ, y0a: number, y0b: number, w: number, t: number, col: Color) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
        const c = (p: XZ, y: number, s: number): V3 => [p[0] + nx * s, y, p[1] + nz * s];
        const A0 = c(a, y0a, -1), A1 = c(a, y0a, 1), B0 = c(b, y0b, -1), B1 = c(b, y0b, 1);
        const T = (v: V3): V3 => [v[0], v[1] + t, v[2]];
        m.quad(T(A0), T(B0), T(B1), T(A1), col, [0, 1, 0]);
        m.quad(A0, B0, B1, A1, col, [0, -1, 0]);
        m.quad(A0, B0, T(B0), T(A0), col, [-nx, 0, -nz]);
        m.quad(A1, B1, T(B1), T(A1), col, [nx, 0, nz]);
        m.quad(A0, A1, T(A1), T(A0), col, [-dx, 0, -dz]);
        m.quad(B0, B1, T(B1), T(B0), col, [dx, 0, dz]);
    };
    const post = (m: MeshBuilder, p: XZ, y0: number, y1: number, r: number, col: Color) =>
        beam(m, [p[0] - r, p[1]], [p[0] + r, p[1]], y0, y0, r * 2, y1 - y0, col);
    const lerp = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const side = (a: XZ, b: XZ, s: number): [XZ, XZ] => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        const ox = (-dz / L) * s, oz = (dx / L) * s;
        return [[a[0] + ox, a[1] + oz], [b[0] + ox, b[1] + oz]];
    };
    const unit = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [dx / L, dz / L]; };
    const add = (p: XZ, d: XZ, s: number): XZ => [p[0] + d[0] * s, p[1] + d[1] * s];
    /** Glass panel between two plan points, bottom heights ya/yb, `hgt` high; solid to walk into. */
    const pane = (a: XZ, b: XZ, ya: number, yb: number, hgt: number) => {
        glass.quad([a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], yb + hgt, b[1]], [a[0], ya + hgt, a[1]], STEEL);
        beam(walk, a, b, ya, yb, 0.2, hgt, STEEL);
    };

    /** Roof, steel diagonals outside the glass and posts over a sloping run (a covered stair or walk). */
    const cover = (a: XZ, b: XZ, ya: number, yb: number, w: number) => {
        const H = 2.45, L = Math.hypot(b[0] - a[0], b[1] - a[1]), bays = Math.max(1, Math.round(L / 2.4));
        beam(steel, a, b, ya + H, yb + H, w + 0.5, 0.12, ROOF);
        for (const s of [-(w / 2 + 0.2), w / 2 + 0.2]) {
            const [p, q] = side(a, b, s);
            beam(steel, p, q, ya + H - 0.1, yb + H - 0.1, 0.12, 0.14, STEEL);      // top chord
            for (let i = 0; i <= bays; i++) {
                const t0 = i / bays, P = lerp(p, q, t0), y0 = ya + (yb - ya) * t0;
                post(steel, P, Math.min(y0 - 0.5, h(...P) - 0.2), y0 + H, 0.07, STEEL);
                if (i === bays) continue;
                const t1 = (i + 1) / bays, Q = lerp(p, q, t1), y1 = ya + (yb - ya) * t1;
                beam(steel, P, Q, y0 - 0.4, y1 + H - 0.15, 0.08, 0.1, STEEL);
            }
        }
    };

    /** A straight stair from `top` (at topY) down to `foot` (at footY): treads, stringers, glass
     *  balustrades with a stainless handrail, posts to the ground, and a smooth ramp collider.
     *  `covered`: glazed to the roof, with a roof, steel diagonals and a canopy over the foot. */
    const stair = (top: XZ, foot: XZ, topY: number, footY: number, w: number, postsAt: number[] = [], covered = false) => {
        const run = Math.hypot(foot[0] - top[0], foot[1] - top[1]);
        const steps = Math.max(4, Math.round((topY - footY) / 0.17), Math.round(run / 0.3));
        for (let i = 0; i < steps; i++) {
            const a = lerp(top, foot, i / steps), b = lerp(top, foot, (i + 1) / steps);
            const y = topY - ((i + 1) * (topY - footY)) / steps;
            beam(deck, a, b, y - 0.25, y - 0.25, w, 0.25, CONCRETE);
        }
        beam(walk, top, foot, topY - 0.05, footY - 0.05, w, 0.05, CONCRETE);
        for (const s of [-(w / 2 + 0.05), w / 2 + 0.05]) {
            const [a, b] = side(top, foot, s);
            beam(steel, a, b, topY - 0.5, footY - 0.4, 0.18, 0.35, STEEL);              // stringer
            beam(steel, a, b, topY + 0.95, footY + 0.95, 0.06, 0.05, STAINLESS);        // handrail
            pane(a, b, topY, footY, covered ? 2.3 : 0.95);
        }
        if (covered) {
            cover(top, foot, topY, footY, w);
            // a canopy over the foot, on two posts
            const out = add(foot, unit(top, foot), 1.6);
            beam(steel, foot, out, footY + 2.45, footY + 2.45, w + 0.5, 0.12, ROOF);
            for (const s of [-(w / 2 + 0.2), w / 2 + 0.2]) post(steel, side(foot, out, s)[1], footY - 0.1, footY + 2.45, 0.07, STEEL);
        }
        for (const t of postsAt) {
            const p = lerp(top, foot, t), y = topY + (footY - topY) * t;
            if (y - h(...p) > 1.2) post(steel, p, h(...p) - 0.2, y - 0.5, 0.14, STEEL);
        }
    };

    /** A flat landing between two plan points, `w` wide, glazed on both sides (`covered`: glazed
     *  to a roof, with steel diagonals, like the covered stairs). */
    const landing = (a: XZ, b: XZ, y: number, w: number, glazed = true, covered = false) => {
        beam(deck, a, b, y - 0.45, y - 0.45, w, 0.45, DECK);
        beam(walk, a, b, y - 0.45, y - 0.45, w, 0.45, DECK);
        if (!glazed) return;
        for (const s of [-w / 2, w / 2]) {
            const [p, q] = side(a, b, s);
            beam(steel, p, q, y + 1.05, y + 1.05, 0.08, 0.06, STEEL);
            pane(p, q, y, y, covered ? 2.3 : 1.1);
        }
        if (covered) cover(a, b, y, y, w);
    };

    // ---- bridge span -----------------------------------------------------------------------
    // Openings in the glass where a stair or a lift passage leaves the bridge, as [side, t0, t1]
    // along WEST -> EAST (side -1 = north, +1 = south).
    const span = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
    const along = (p: XZ) => ((p[0] - WEST[0]) * (EAST[0] - WEST[0]) + (p[1] - WEST[1]) * (EAST[1] - WEST[1])) / (span * span);
    const tMid = along(MID_TOP), gap = 1.9 / span;
    // middle stair south; both ends: stair tower or landing south, lift passage north
    const openings: [number, number, number][] = [[1, tMid - gap, tMid + gap], [-1, 1 - 2 * gap, 1.01], [1, 1 - 2 * gap, 1.01], [-1, -0.01, 2 * gap], [1, -0.01, 2 * gap]];
    const open = (s: number, t0: number, t1: number) => openings.some(([os, a, b]) => os === s && t1 > a && t0 < b);

    beam(deck, WEST, EAST, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    beam(walk, WEST, EAST, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    const bays = Math.round(span / 2.6);
    for (const sgn of [-1, 1]) {
        const s = (sgn * WIDTH) / 2;
        const [a, b] = side(WEST, EAST, s);
        beam(steel, a, b, deckY - 0.5, deckY - 0.5, 0.22, 0.3, STEEL);           // bottom chord
        beam(steel, a, b, deckY + TRUSS_H, deckY + TRUSS_H, 0.22, 0.25, STEEL); // top chord
        // the truss stands just outside the glass, its diagonals crossing in each bay
        const [oa, ob] = side(WEST, EAST, s + sgn * 0.14);
        for (let i = 0; i <= bays; i++) {
            const p = lerp(oa, ob, i / bays);
            post(steel, p, deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
            if (i === bays) continue;
            const q = lerp(oa, ob, (i + 1) / bays);
            beam(steel, p, q, deckY - 0.2, deckY + TRUSS_H - 0.15, 0.1, 0.12, STEEL);
            beam(steel, p, q, deckY + TRUSS_H - 0.15, deckY - 0.2, 0.1, 0.12, STEEL);
            // glazing, full height between the chords, except at the openings
            const t0 = i / bays, t1 = (i + 1) / bays;
            if (!open(sgn, t0, t1)) pane(lerp(a, b, t0), lerp(a, b, t1), deckY, deckY, TRUSS_H);
        }
        // stainless handrail inside, broken at the openings
        const [ia, ib] = side(WEST, EAST, s * 0.9);
        for (let i = 0; i < bays; i++) {
            const t0 = i / bays, t1 = (i + 1) / bays;
            if (!open(sgn, t0, t1)) beam(steel, lerp(ia, ib, t0), lerp(ia, ib, t1), deckY + 0.95, deckY + 0.95, 0.06, 0.05, STAINLESS);
        }
    }
    // both ends are closed with glass across the end: at the west end between the landing (south)
    // and the lift passage (north), at the east end from the lift passage to the south corner
    for (const [end, other, t1] of [[WEST, EAST, 0.7], [EAST, WEST, 1]] as [XZ, XZ, number][]) {
        const north = end === WEST ? -WIDTH / 2 : WIDTH / 2;  // side() flips with the direction
        const [n, so] = [side(end, other, north)[0], side(end, other, -north)[0]];
        const back = unit(other, end);
        const [en, es] = [add(n, back, 0.05), add(so, back, 0.05)];
        pane(lerp(en, es, 0.3), lerp(en, es, t1), deckY, deckY, TRUSS_H);
        post(steel, lerp(en, es, 0.3), deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
        post(steel, lerp(en, es, t1), deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
    }
    beam(steel, WEST, EAST, deckY + TRUSS_H + 0.25, deckY + TRUSS_H + 0.25, WIDTH + 0.6, 0.12, ROOF); // roof sheet
    // timber-slat ceiling running the length of the bridge
    for (let k = -5; k <= 5; k++) {
        const [a, b] = side(WEST, EAST, k * 0.28);
        beam(deck, a, b, deckY + TRUSS_H + 0.08, deckY + TRUSS_H + 0.08, 0.2, 0.08, WOOD);
    }

    // piers between the tracks
    for (const t of [0.22, 0.5, 0.78]) {
        const p = lerp(WEST, EAST, t);
        for (const s of [-1, 1]) {
            const [q] = side(p, EAST, s * (WIDTH / 2 - 0.2));
            post(steel, q, h(...q) - 0.3, deckY - 0.45, 0.18, STEEL);
        }
    }

    // ---- east: stair tower down to platform 1 (switchback flights beside the bridge end) ----
    {
        const d = unit(EAST, EAST_FOOT);                  // southwards, off the bridge
        const r: XZ = [-d[1], d[0]];                      // across the flights
        const W = 1.3, LAND = 1.3;
        // the bridge's south edge near its end, set back so the tower stands on platform 1 (whose
        // east edge runs just inside the OSM foot of the steps) and stays under the deck
        const back = add(EAST, r, 1.6);
        const start = add(back, d, WIDTH / 2);
        landing(back, start, deckY, 2 * W + 0.2, false); // deck patch over the corner
        const footY = h(...EAST_FOOT) + PLATFORM_H; // lands on the platform's top
        const runL = Math.max(4.5, Math.hypot(EAST_FOOT[0] - start[0], EAST_FOOT[1] - start[1]) - 2 * LAND);
        const flights = Math.max(2, Math.ceil((deckY - footY) / (runL * 0.62)));
        const drop = (deckY - footY) / flights;
        const lane = (i: number): number => (i % 2 === 0 ? -1 : 1) * (W / 2 + 0.05);
        const near = add(start, d, LAND), far = add(start, d, LAND + runL);
        // top landing joins the deck
        landing(start, near, deckY, 2 * W + 0.2, false);
        let y = deckY, y1 = deckY;
        // down: along the deck to the tower, then each flight in turn, turning on the landings
        // (the extra point before the first flight keeps walkers clear of its balustrade's end)
        const route: [number, number, number][] = [at(back, deckY), at(near, deckY), at(add(add(near, r, lane(0)), d, -0.7), deckY)];
        for (let i = 0; i < flights; i++) {
            const [n0, f0] = [add(near, r, lane(i)), add(far, r, lane(i))];
            const [a, b] = i % 2 === 0 ? [n0, f0] : [f0, n0];
            stair(a, b, y, y - drop, W);
            route.push(at(a, y), at(b, y - drop));
            y -= drop;
            if (i === 0) y1 = y;
            // landing at the turn (or the foot)
            const end = i % 2 === 0 ? far : near, out = add(end, d, i % 2 === 0 ? LAND : -LAND);
            if (i < flights - 1) {
                landing(end, out, y, 2 * W + 0.2, false);
                pane(add(out, r, -W - 0.1), add(out, r, W + 0.1), y, y, 1.1);   // glass across its outer edge
                const mid = add(end, d, i % 2 === 0 ? LAND / 2 : -LAND / 2);
                route.push(at(add(mid, r, lane(i)), y), at(add(mid, r, lane(i + 1)), y));
            }
        }
        const foot = route[route.length - 1];
        route.push(at(add([foot[0], foot[2]], d, flights % 2 === 1 ? LAND + 0.8 : -LAND - 0.8), footY));
        paths.platform1 = route;
        // the tower's frame: four corner posts and a roof
        const c0 = add(start, d, 0), c1 = add(start, d, 2 * LAND + runL);
        for (const p of [add(c0, r, -W - 0.15), add(c0, r, W + 0.15), add(c1, r, -W - 0.15), add(c1, r, W + 0.15)]) {
            post(steel, p, h(...p) - 0.2, deckY + TRUSS_H, 0.1, STEEL);
        }
        beam(steel, c0, c1, deckY + TRUSS_H, deckY + TRUSS_H, 2 * W + 0.6, 0.15, ROOF);
        // glazed long sides, ground to handrail height above the top landing; on the east side
        // (towards the station) a doorway onto the first landing, where the square stair joins
        const E = -W - 0.15;
        for (const s of [E, W + 0.15]) {
            const a = add(c0, r, s), b = add(c1, r, s);
            const g = Math.min(h(...a), h(...b));
            if (s !== E) { pane(a, b, g, g, deckY + 1.1 - g); continue; }
            const f = add(far, r, s);
            pane(a, f, g, g, deckY + 1.1 - g);
            pane(f, b, g, g, y1 - 0.45 - g);
            pane(f, b, y1 + 2.5, y1 + 2.5, deckY + 1.1 - y1 - 2.5);
        }

        // ---- the covered stair from the square, joining the tower at its first landing ----------
        // (OSM: the steps by the station building's gable rise to a walkway at the tower's mid level)
        const m = lerp(far, c1, 0.5), j0 = add(m, r, E);
        const sd = unit(SQUARE_TOP, SQUARE_FOOT);
        const top = add(SQUARE_TOP, sd, 0.9);
        // the walkway: from just inside the tower's doorway to the west side of the turn below
        const kw = add(SQUARE_TOP, [sd[1], -sd[0]], 1.1);
        landing(add(j0, unit(j0, kw), -0.1), kw, y1, 1.3, true, true);
        // the turn: a landing where the walkway (from the west) meets the stair (going north),
        // glazed to the roof on the east side, across its south end, and on the west side
        // either side of the walkway
        const corner = add(SQUARE_TOP, sd, -0.9);
        landing(corner, top, y1, 2.2, false);
        const [ce, te] = side(corner, top, 1.1), [cw, tw] = side(corner, top, -1.1);
        pane(ce, te, y1, y1, 2.3);
        pane(cw, ce, y1, y1, 2.3);
        pane(cw, lerp(cw, tw, 0.12), y1, y1, 2.3);
        pane(lerp(cw, tw, 0.88), tw, y1, y1, 2.3);
        cover(corner, top, y1, y1, 2.2);
        const sqY = h(...SQUARE_FOOT);
        stair(top, SQUARE_FOOT, y1, sqY, 2.0, [0.35, 0.7], true);
        const lane0 = add(m, r, lane(0));
        paths.square = [
            ...route.slice(0, 5),                       // down the tower's first flight
            at(lane0, y1), at(j0, y1), at(SQUARE_TOP, y1), at(top, y1),
            at(SQUARE_FOOT, sqY), at(add(SQUARE_FOOT, sd, 2.2), sqY),
        ];
    }

    // ---- middle: stair down to the island platform -------------------------------------------
    {
        const d = unit(MID_TOP, MID_FOOT);
        const top = add(MID_TOP, d, WIDTH / 2);
        stair(top, MID_FOOT, deckY, h(...MID_FOOT) + PLATFORM_H, 2.2, [0.35, 0.7]);
        paths.island = [at(add(MID_TOP, d, -0.3), deckY), at(top, deckY), at(MID_FOOT, h(...MID_FOOT) + PLATFORM_H), at(add(MID_FOOT, d, 1.5), h(...MID_FOOT) + PLATFORM_H)];
    }

    // ---- west (IKEA side): landing, then the stair down towards the path to the offices -------
    {
        landing(WEST, WEST_TURN, deckY, WIDTH);
        const d = unit(WEST_TURN, WEST_FOOT);
        const top = add(WEST_TURN, d, 1.2);
        landing(WEST_TURN, top, deckY, 2.6, false);
        stair(top, WEST_FOOT, deckY, h(...WEST_FOOT), 2.4, [0.3, 0.6], true);
        paths.west = [at(add(WEST, unit(WEST, EAST), 1.0), deckY), at(add(WEST_TURN, unit(WEST_TURN, WEST), 0.6), deckY), at(top, deckY), at(WEST_FOOT, h(...WEST_FOOT)), at(add(WEST_FOOT, d, 1.5), h(...WEST_FOOT))];
    }

    /** A square shaft (centre c, half side r) clad in dark tiles from y0 to y1, with a stainless
     *  lift door at the bottom on the face that looks most along `door`. */
    const tiles = (c: XZ, r: number, y0: number, y1: number, door: XZ) => {
        const T = 0.3, G = 0.012, GROUT = new Color('#55595b');
        beam(deck, [c[0] - r + 0.01, c[1]], [c[0] + r - 0.01, c[1]], y0, y0, 2 * r - 0.02, y1 - y0, GROUT);
        const faces: [XZ, XZ, XZ][] = [   // left corner, right corner, outward normal
            [[c[0] - r, c[1] + r], [c[0] + r, c[1] + r], [0, 1]], [[c[0] + r, c[1] + r], [c[0] + r, c[1] - r], [1, 0]],
            [[c[0] + r, c[1] - r], [c[0] - r, c[1] - r], [0, -1]], [[c[0] - r, c[1] - r], [c[0] - r, c[1] + r], [-1, 0]],
        ];
        const doorFace = faces.reduce((best, f) => (f[2][0] * door[0] + f[2][1] * door[1] > best[2][0] * door[0] + best[2][1] * door[1] ? f : best));
        const cols = Math.round((2 * r) / T), rows = Math.floor((y1 - y0) / T);
        const d0 = Math.floor(cols * 0.35) / cols, d1 = 1 - d0, dy = y0 + Math.round(2.4 / T) * T;
        for (const f of faces) {
            const [a, b, n] = f, nn: V3 = [n[0], 0, n[1]];
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
                const u0 = i / cols, u1 = (i + 1) / cols, ya = y0 + j * T + G, yb = y0 + (j + 1) * T - G;
                if (f === doorFace && u0 >= d0 - 1e-6 && u1 <= d1 + 1e-6 && yb < dy) continue;
                const k = Math.sin(i * 12.9898 + j * 78.233 + n[0] * 3 + n[1] * 7) * 43758.5453;
                const v = 0.9 + 0.12 * (k - Math.floor(k));
                const col = new Color(0.16 * v, 0.18 * v, 0.19 * v);
                const P = (u: number, y: number): V3 => {
                    const q = lerp(a, b, u + (u === u0 ? G / (2 * r) : -G / (2 * r)));
                    return [q[0] + n[0] * 0.01, y, q[1] + n[1] * 0.01];
                };
                deck.quad(P(u0, ya), P(u1, ya), P(u1, yb), P(u0, yb), col, nn);
            }
            if (f === doorFace) {   // stainless doors with a frame, set in the tiles
                const P = (u: number, y: number, o: number): V3 => { const q = lerp(a, b, u); return [q[0] + n[0] * o, y, q[1] + n[1] * o]; };
                steel.quad(P(d0, y0, 0.005), P(d1, y0, 0.005), P(d1, dy, 0.005), P(d0, dy, 0.005), STAINLESS, nn);
                steel.quad(P(0.498, y0, 0.012), P(0.502, y0, 0.012), P(0.502, dy, 0.012), P(0.498, dy, 0.012), STEEL, nn);
                const fr = (u0: number, u1: number, ya: number, yb: number) =>
                    steel.quad(P(u0, ya, 0.03), P(u1, ya, 0.03), P(u1, yb, 0.03), P(u0, yb, 0.03), STEEL, nn);
                fr(d0 - 0.02, d0, y0, dy + 0.05); fr(d1, d1 + 0.02, y0, dy + 0.05); fr(d0 - 0.02, d1 + 0.02, dy, dy + 0.05);
            }
        }
    };

    // ---- lift towers at both ends, where OSM's lift passages end -----------------------------
    for (const [from, to] of [[EAST, LIFT_EAST], [WEST, LIFT_WEST]] as [XZ, XZ][]) {
        const d = unit(from, to);
        const pass0 = add(from, d, WIDTH / 2 - 0.2);
        landing(pass0, to, deckY, 2.2);
        const c = add(to, d, 1.3);
        const g0 = h(...c) - 0.2, g1 = deckY + TRUSS_H + 0.6;
        for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) post(steel, [c[0] + ox, c[1] + oz], g0, g1, 0.1, STEEL);
        for (const y of [g0 + 0.3, deckY - 0.4, g1 - 0.15]) {
            beam(steel, [c[0] - 1.4, c[1] - 1.3], [c[0] + 1.4, c[1] - 1.3], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] - 1.4, c[1] + 1.3], [c[0] + 1.4, c[1] + 1.3], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] - 1.3, c[1] - 1.4], [c[0] - 1.3, c[1] + 1.4], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] + 1.3, c[1] - 1.4], [c[0] + 1.3, c[1] + 1.4], y, y, 0.12, 0.15, STEEL);
        }
        beam(steel, [c[0] - 1.5, c[1]], [c[0] + 1.5, c[1]], g1, g1, 3.0, 0.35, ROOF);
        const corners: XZ[] = [[c[0] - 1.3, c[1] - 1.3], [c[0] + 1.3, c[1] - 1.3], [c[0] + 1.3, c[1] + 1.3], [c[0] - 1.3, c[1] + 1.3]];
        // station side: a solid shaft of dark tiles up to the deck, the glass box on top of it
        const tiled = to === LIFT_EAST, gb = tiled ? deckY - 0.3 : g0;
        if (tiled) tiles(c, 1.32, g0, gb, d);
        for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4];
            glass.quad([a[0], gb, a[1]], [b[0], gb, b[1]], [b[0], g1, b[1]], [a[0], g1, a[1]], STEEL);
        }
        beam(walk, [c[0] - 1.3, c[1]], [c[0] + 1.3, c[1]], g0, g0, 2.6, g1 - g0, STEEL); // solid shaft
    }

    return { deckY, paths, steel: steel.geometry(), deck: deck.geometry(), glass: glass.geometry(), collider: walk.trimesh() };
}
