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
export const STAIR_TOP: XZ = [25.33, -35.89];  // long stair beside the station's south end
export const STAIR_FOOT: XZ = [23.35, -23.95];
export const MID_TOP: XZ = [-0.2, -33.5];      // stair down to the island platform
export const MID_FOOT: XZ = [-3.5, -13.8];
export const EAST_FOOT: XZ = [16.4, -24.9];    // stair tower down to platform 1
export const WEST_TURN: XZ = [-36.3, -37.4];   // IKEA side: landing, then the stair down to the west
export const WEST_FOOT: XZ = [-55.7, -42.4];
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

    /** A straight stair from `top` (at topY) down to `foot` (at footY): treads, stringers, glass
     *  balustrades with a stainless handrail, posts to the ground, and a smooth ramp collider. */
    const stair = (top: XZ, foot: XZ, topY: number, footY: number, w: number, postsAt: number[] = []) => {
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
            pane(a, b, topY, footY, 0.95);
        }
        for (const t of postsAt) {
            const p = lerp(top, foot, t), y = topY + (footY - topY) * t;
            if (y - h(...p) > 1.2) post(steel, p, h(...p) - 0.2, y - 0.5, 0.14, STEEL);
        }
    };

    /** A flat landing between two plan points at deck level, `w` wide, glazed on both sides. */
    const landing = (a: XZ, b: XZ, y: number, w: number, glazed = true) => {
        beam(deck, a, b, y - 0.45, y - 0.45, w, 0.45, DECK);
        beam(walk, a, b, y - 0.45, y - 0.45, w, 0.45, DECK);
        if (!glazed) return;
        for (const s of [-w / 2, w / 2]) {
            const [p, q] = side(a, b, s);
            beam(steel, p, q, y + 1.05, y + 1.05, 0.08, 0.06, STEEL);
            pane(p, q, y, y, 1.1);
        }
    };

    // ---- bridge span -----------------------------------------------------------------------
    // Openings in the glass where a stair or a lift passage leaves the bridge, as [side, t0, t1]
    // along WEST -> EAST (side -1 = north, +1 = south).
    const span = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
    const along = (p: XZ) => ((p[0] - WEST[0]) * (EAST[0] - WEST[0]) + (p[1] - WEST[1]) * (EAST[1] - WEST[1])) / (span * span);
    const tMid = along(MID_TOP), gap = 1.9 / span;
    // middle stair south; both ends: stair or landing south, lift passage north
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
    // the west end is closed: glass across the end, between the landing (south) and the lift passage (north)
    {
        const [n, so] = [side(WEST, EAST, -WIDTH / 2)[0], side(WEST, EAST, WIDTH / 2)[0]];
        const back = unit(EAST, WEST);
        const [en, es] = [add(n, back, 0.05), add(so, back, 0.05)];
        pane(lerp(en, es, 0.3), lerp(en, es, 0.7), deckY, deckY, TRUSS_H);
        post(steel, lerp(en, es, 0.3), deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
        post(steel, lerp(en, es, 0.7), deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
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

    // ---- east: landing + long stair down to the square --------------------------------------
    landing(EAST, STAIR_TOP, deckY, WIDTH, false);
    {
        // a pad in the stair's own direction first: the landing from the bridge runs south-west, so
        // its south edge crosses over the top of the steps, and you would bump your head on its
        // underside going up. The foot moves a metre further onto the square to keep the pitch.
        const sd = unit(STAIR_TOP, STAIR_FOOT);
        const pad = add(STAIR_TOP, sd, 2.4), foot = add(STAIR_FOOT, sd, 0.9);
        landing(STAIR_TOP, pad, deckY, 2.6, false);
        stair(pad, foot, deckY, h(...foot), 2.2, [0.3, 0.65]);
        paths.square = [at(EAST, deckY), at(STAIR_TOP, deckY), at(pad, deckY), at(foot, h(...foot)), at(add(foot, sd, 1.5), h(...foot))];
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
        let y = deckY;
        // down: along the deck to the tower, then each flight in turn, turning on the landings
        // (the extra point before the first flight keeps walkers clear of its balustrade's end)
        const route: [number, number, number][] = [at(back, deckY), at(near, deckY), at(add(add(near, r, lane(0)), d, -0.7), deckY)];
        for (let i = 0; i < flights; i++) {
            const [n0, f0] = [add(near, r, lane(i)), add(far, r, lane(i))];
            const [a, b] = i % 2 === 0 ? [n0, f0] : [f0, n0];
            stair(a, b, y, y - drop, W);
            route.push(at(a, y), at(b, y - drop));
            y -= drop;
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
        // glazed long sides, ground to handrail height above the top landing
        for (const s of [-W - 0.15, W + 0.15]) {
            const a = add(c0, r, s), b = add(c1, r, s);
            const g = Math.min(h(...a), h(...b));
            pane(a, b, g, g, deckY + 1.1 - g);
        }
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
        stair(top, WEST_FOOT, deckY, h(...WEST_FOOT), 2.4, [0.3, 0.6]);
        paths.west = [at(add(WEST, unit(WEST, EAST), 1.0), deckY), at(add(WEST_TURN, unit(WEST_TURN, WEST), 0.6), deckY), at(top, deckY), at(WEST_FOOT, h(...WEST_FOOT)), at(add(WEST_FOOT, d, 1.5), h(...WEST_FOOT))];
    }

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
        for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4];
            glass.quad([a[0], g0, a[1]], [b[0], g0, b[1]], [b[0], g1, b[1]], [a[0], g1, a[1]], STEEL);
        }
        beam(walk, [c[0] - 1.3, c[1]], [c[0] + 1.3, c[1]], g0, g0, 2.6, g1 - g0, STEEL); // solid shaft
    }

    return { deckY, paths, steel: steel.geometry(), deck: deck.geometry(), glass: glass.geometry(), collider: walk.trimesh() };
}
