// The footbridge at Älmhult station (resecentrum, glazed 2016) as plain geometry, so it can be
// tested without a scene. See refs.md for the sources; bridge-site.ts has the numbers.
//
//   - the span: a galvanised steel truss (verticals and Warren diagonals) outside full-height
//     point-fixed glass, a rounded aluminium roof edge, a timber ceiling on glulam beams with
//     downlights, a concrete floor, stainless handrails, a strip of light under the deck edge;
//     board-marked concrete piers with steel crossheads between the tracks;
//   - three glazed lift towers on light steel frames with crossed braces, north of the deck, at
//     platform 1, the island platform and the IKEA side: the lift layer runs their cars (lifts.ts);
//   - the island stair (tracks 2 and 3), covered, down onto the island, which runs on north under
//     the bridge to its lift;
//   - on the station side: open steel flights down to a walkway at half height, one stair on south
//     towards platform 1 and the Art Center, and a covered stair north to the square by the station
//     building's south gable; the dark tiled block between them, glazed at the top;
//   - on the IKEA side a landing and a long covered stair west.
//
// Returns vertex-coloured geometries by material, one trimesh of everything you walk on or into,
// lamps for the night, signs, and walking routes for the commuters.
import { Color, type BufferGeometry } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { onRail } from '@elmhood/protocol';
import {
    CAR, DECK, GAP, GLASS_O, ISLAND_EDGE, ISLAND_END, ISLAND_END_Y, ISLAND_NORTH, ISLAND_Y, LIFT_SITES,
    P, PLATFORM1_Y, ROOM, S, SHAFT_WALL, T0, T1, TRACK2, TRACK3, TRUSS_O, U, carAt, tOf, type P3, type XZ,
} from './bridge-site.ts';
import { add2, beam, concrete, dist2, left2, lerp2, patch, planStair, post, strut, tube, unit2, type Stair, type StairPlan } from './bridge-parts.ts';

const C = {
    galv: new Color('#a8adb0'), galvDark: new Color('#8d9296'), steel: new Color('#3d4145'), stainless: new Color('#c8cbcd'),
    roof: new Color('#c4c8cb'), soffit: new Color('#9ba1a5'), floor: new Color('#8f8d88'), slab: new Color('#7b7a77'),
    concrete: new Color('#b2ada3'), tread: new Color('#a19d95'), nosing: new Color('#d8d4c8'), wood: new Color('#c08f5e'),
    glulam: new Color('#a87545'), tactile: new Color('#e4e1d8'), joint: new Color('#5b6064'), tile: new Color('#2d3133'),
    grout: new Color('#4c5153'), granite: new Color('#cfccc3'), paving: new Color('#8a8985'), line: new Color('#f1efe8'),
    glow: new Color('#fff1d6'), green: new Color('#2f9a4a'), screen: new Color('#1d2a33'),
};

export type BridgeLamp = { x: number; y: number; z: number; r: number; k: number };
export type BridgeSign = { left: P3; right: P3; h: number; text: string; fg: string; bg: string };

export type Footbridge = {
    deckY: number; paths: Record<string, P3[]>; lamps: BridgeLamp[]; signs: BridgeSign[];
    frame: BufferGeometry; matte: BufferGeometry; glass: BufferGeometry; glow: BufferGeometry;
    collider: { vertices: Float32Array; indices: Uint32Array };
};

/** The footbridge built whole, at once. */
export function buildFootbridge(h: (x: number, z: number) => number): Footbridge {
    const parts = footbridgeParts(h);
    for (;;) { const r = parts.next(); if (r.done) return r.value; }
}

/** Takes nothing in. */
class Unseen extends MeshBuilder { override quad() { /* not drawn */ } }

/** What one stands on and walks into of it, at once: the same build without what is drawn. */
export function footbridgeSolid(h: (x: number, z: number) => number): Footbridge['collider'] {
    const parts = footbridgeParts(h, Unseen);
    for (;;) { const r = parts.next(); if (r.done) return r.value.collider; }
}

/** The same build in parts: it yields between them (its sections, its stairs, its geometries), each a
 *  few tens of ms on a phone, and returns the footbridge. `Drawn`: what takes in the drawn parts. */
export function* footbridgeParts(h: (x: number, z: number) => number, Drawn = MeshBuilder): Generator<void, Footbridge> {
    const frame = new Drawn();  // galvanised and dark steel, stainless, aluminium
    const matte = new Drawn();  // concrete, floors, timber, tiles
    const glass = new Drawn();
    const glow = new Drawn();   // light fittings
    const solid = new MeshBuilder();  // collider only
    const lamps: BridgeLamp[] = [];
    const signs: BridgeSign[] = [];
    /** Walking routes (deck -> foot), as [x, y, z] feet positions: for the commuters. */
    const paths: Record<string, P3[]> = {};
    const at = (p: XZ, y: number): P3 => [p[0], y, p[1]];
    const Pt = (t: number, o: number, y: number): P3 => at(P(t, o), y);

    /** glass from plan a to b, its bottom at ya .. yb, `hg` high, solid to walk into */
    const pane = (a: XZ, b: XZ, ya: number, yb: number, hg: number) => {
        glass.quad([a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], yb + hg, b[1]], [a[0], ya + hg, a[1]], C.joint);
        beam(solid, a, b, ya, yb, 0.1, hg, C.joint);
    };
    /** a flat walkable slab (drawn and solid) between plan points, `w` wide, top at y */
    const slab = (a: XZ, b: XZ, y: number, w: number, col: Color, t = 0.3, m = matte) => {
        beam(m, a, b, y - t, y - t, w, t, col);
        beam(solid, a, b, y - 0.3, y - 0.3, w, 0.3, col);
    };

    // ======================================================================== the span =========
    type Open = { side: -1 | 1; t0: number; t1: number };
    const east = LIFT_SITES[0], mid = LIFT_SITES[1], west = LIFT_SITES[2];
    const ISLAND_T = mid.t, S1_T = east.t;
    const openings: Open[] = [
        { side: -1, t0: east.t - 0.85, t1: T1 },          // passage to the platform 1 lift
        { side: 1, t0: S1_T - 0.85, t1: T1 },             // the steps down on the station side
        { side: -1, t0: mid.t - 0.85, t1: mid.t + 0.85 }, // passage to the island lift
        { side: 1, t0: ISLAND_T - 1.3, t1: ISLAND_T + 1.3 }, // the island stair
        { side: -1, t0: T0, t1: west.t + 0.85 },          // passage to the IKEA side lift
        { side: 1, t0: T0, t1: 0.95 },                    // the IKEA side landing
    ];
    const isOpen = (side: number, t0: number, t1: number) => openings.some((o) => o.side === side && t1 > o.t0 + 1e-6 && t0 < o.t1 - 1e-6);
    /** [t0, t1] stretches of a side not taken by an opening */
    const free = (side: number): [number, number][] => {
        const cuts = openings.filter((o) => o.side === side).map((o) => [Math.max(T0, o.t0), Math.min(T1, o.t1)] as [number, number]).sort((a, b) => a[0] - b[0]);
        const out: [number, number][] = [];
        let t = T0;
        for (const [a, b] of cuts) { if (a > t + 0.05) out.push([t, a]); t = Math.max(t, b); }
        if (T1 > t + 0.05) out.push([t, T1]);
        return out;
    };
    // truss nodes: bays of 4.55 m, one bay centred on the island stair and lift
    const nodes = [T0];
    for (let k = -7; k <= 4; k++) nodes.push(33.47 + k * 4.554);
    nodes.push(T1);

    const yBot = DECK - 0.18, yTop = DECK + ROOM - 0.05;
    // deck: concrete slab, the floor, its edge and the light strip under it
    beam(matte, P(T0, 0), P(T1, 0), DECK - 0.6, DECK - 0.6, 2 * TRUSS_O + 0.1, 0.58, C.slab);
    beam(solid, P(T0, 0), P(T1, 0), DECK - 0.5, DECK - 0.5, 2 * GLASS_O + 0.1, 0.5, C.slab);
    matte.quad(Pt(T0, -GLASS_O, DECK), Pt(T0, GLASS_O, DECK), Pt(T1, GLASS_O, DECK), Pt(T1, -GLASS_O, DECK), C.floor, [0, 1, 0]);
    for (const sg of [-1, 1] as const) {
        const o = sg * TRUSS_O;
        beam(frame, P(T0, o), P(T1, o), DECK - 0.62, DECK - 0.62, 0.26, 0.44, C.galv);          // bottom chord
        beam(frame, P(T0, o), P(T1, o), yTop, yTop, 0.26, 0.34, C.galv);                          // top chord
        beam(glow, P(T0, o + sg * 0.135), P(T1, o + sg * 0.135), DECK - 0.56, DECK - 0.56, 0.02, 0.04, C.glow); // light strip
        for (let i = 0; i < nodes.length; i++) {
            const t = nodes[i];
            post(frame, P(t, o), yBot, yTop, 0.11, C.galv, U);
            if (i === nodes.length - 1) continue;
            const t1 = nodes[i + 1];
            if (t1 - t < 3 || isOpen(sg, t, t1)) continue;
            const up = i % 2 === 0;
            strut(frame, Pt(t, o, up ? yBot : yTop), Pt(t1, o, up ? yTop : yBot), 0.17, C.galv);
        }
        // a post either side of each opening, where no node stands
        for (const op of openings.filter((q) => q.side === sg)) for (const t of [op.t0, op.t1]) {
            if (t > T0 + 0.1 && t < T1 - 0.1 && !nodes.some((n) => Math.abs(n - t) < 0.4)) post(frame, P(t, o), yBot, yTop, 0.09, C.galv, U);
        }
        // glass between the chords, in panels of about 1.5 m on point fixings, and two stainless rails
        const og = sg * GLASS_O, oi = sg * (GLASS_O - 0.02);
        for (const [a, b] of free(sg)) {
            const n = Math.max(1, Math.round((b - a) / 1.5));
            for (let k = 0; k < n; k++) {
                const ta = a + ((b - a) * k) / n, tb = a + ((b - a) * (k + 1)) / n;
                pane(P(ta, og), P(tb, og), DECK, DECK, ROOM - 0.03);
                // the joint, and its fixings top and bottom
                beam(frame, P(ta, oi), P(ta + 0.02, oi), DECK, DECK, 0.02, ROOM - 0.03, C.joint);
                for (const y of [DECK + 0.28, DECK + ROOM - 0.32]) patch(frame, Pt(ta + 0.01, oi - sg * 0.012, y), [-sg * S[0], 0, -sg * S[1]], 0.035, C.stainless);
            }
            const or = sg * (GLASS_O - 0.08);
            for (const y of [DECK + 0.62, DECK + 0.92]) tube(frame, Pt(a + 0.1, or, y), Pt(b - 0.1, or, y), 0.022, C.stainless, 6);
            for (let t = a + 0.4; t < b - 0.2; t += 1.5) strut(frame, Pt(t, or, DECK + 0.92), Pt(t, og, DECK + 0.92), 0.02, C.stainless);
        }
    }
    // the ends: glass across, a frame round it
    for (const t of [T0, T1]) {
        pane(P(t, -GLASS_O), P(t, GLASS_O), DECK, DECK, ROOM - 0.03);
        beam(frame, P(t, -TRUSS_O), P(t, TRUSS_O), yTop, yTop, 0.22, 0.34, C.galv);
        beam(frame, P(t, -TRUSS_O), P(t, TRUSS_O), DECK - 0.62, DECK - 0.62, 0.22, 0.44, C.galv);
    }
    // roof: aluminium over a soffit, rounded edges; inside a timber ceiling on glulam beams
    const yRoof = DECK + ROOM + 0.29, RO = 2.2;
    beam(frame, P(T0 - 0.3, 0), P(T1 + 0.3, 0), yRoof, yRoof, 2 * RO, 0.14, C.roof);
    for (const sg of [-1, 1]) {
        tube(frame, Pt(T0 - 0.3, sg * RO, yRoof + 0.07), Pt(T1 + 0.3, sg * RO, yRoof + 0.07), 0.24, C.roof, 10);
        matte.quad(Pt(T0 - 0.3, sg * GLASS_O, yRoof - 0.01), Pt(T1 + 0.3, sg * GLASS_O, yRoof - 0.01), Pt(T1 + 0.3, sg * RO, yRoof - 0.01), Pt(T0 - 0.3, sg * RO, yRoof - 0.01), C.soffit, [0, -1, 0]);
        for (let t = T0 + 1.1; t < T1; t += 2.3) patch(glow, Pt(t, sg * 1.98, yRoof - 0.02), [0, -1, 0], 0.07, C.glow);
    }
    matte.quad(Pt(T0, -GLASS_O, DECK + ROOM), Pt(T1, -GLASS_O, DECK + ROOM), Pt(T1, GLASS_O, DECK + ROOM), Pt(T0, GLASS_O, DECK + ROOM), C.wood, [0, -1, 0]);
    let beamNo = 0;
    for (let t = T0 + 0.55; t < T1 - 0.3; t += 1.15, beamNo++) {
        beam(matte, P(t, -GLASS_O), P(t, GLASS_O), DECK + ROOM - 0.24, DECK + ROOM - 0.24, 0.1, 0.24, C.glulam);
        if (beamNo % 2 === 0) patch(glow, Pt(t + 0.575, 0, DECK + ROOM - 0.03), [0, -1, 0], 0.09, C.glow);
    }
    for (let t = T0 + 1.5; t < T1; t += 4.6) lamps.push({ ...xyz(P(t, 0), DECK + 2.3), r: 6, k: 0.55 });

    // piers: board-marked concrete, a steel crosshead under the deck
    const piers: [number, number, number][] = [[48.0, 0.5, 0.7], [ISLAND_T - 1.95, 0.35, 0.6], [19.25, 0.33, 0.33], [7.85, 0.45, 0.6], [west.t, 0.45, 0.6]];
    for (const [t, hl, hw] of piers) {
        const p = P(t, 0), g = h(...p) - 0.3;
        concrete(matte, p, U, hl, hw, g, DECK - 1.08, C.concrete);
        beam(solid, add2(p, U, -hl), add2(p, U, hl), g, g, 2 * hw, DECK - 1.08 - g, C.concrete);
        beam(frame, P(t, -TRUSS_O - 0.1), P(t, TRUSS_O + 0.1), DECK - 1.1, DECK - 1.1, 0.32, 0.48, C.galvDark);
    }

    yield;
    // ======================================================================== stairs ===========
    type Look = { steel: boolean; canopy: boolean; glassRail: boolean };
    const balustrade = (a: XZ, b: XZ, ya: number, yb: number, look: Look) => {
        if (look.glassRail) {
            pane(a, b, ya, yb, 1.0);
            tube(frame, [a[0], ya + 1.02, a[1]], [b[0], yb + 1.02, b[1]], 0.03, C.stainless, 6);
        } else {
            beam(frame, a, b, ya + 0.98, yb + 0.98, 0.05, 0.05, C.steel);   // top rail
            beam(frame, a, b, ya + 0.1, yb + 0.1, 0.04, 0.04, C.steel);     // bottom rail
            const n = Math.max(1, Math.round(dist2(a, b) / 0.12));
            for (let i = 0; i <= n; i += 1) {
                const p = lerp2(a, b, i / n), y = ya + ((yb - ya) * i) / n;
                post(frame, p, y + 0.1, y + 0.98, i % 10 === 0 ? 0.025 : 0.008, C.steel);
            }
            beam(solid, a, b, ya, yb, 0.08, 1.0, C.steel);
        }
    };
    /** handrail inside a balustrade (from a to b, `inward` the unit plan vector towards the stair) */
    const handrail = (a: XZ, b: XZ, ya: number, yb: number, inward: XZ) => {
        const A = add2(a, inward, 0.07), B = add2(b, inward, 0.07);
        tube(frame, [A[0], ya + 0.9, A[1]], [B[0], yb + 0.9, B[1]], 0.022, C.stainless, 6);
    };
    /** posts from the ground (or platform) up to y under plan point p, where it is high enough */
    const legs = (p: XZ, y: number, r = 0.08, col = C.steel) => {
        const g = h(...p) - 0.2;
        if (y - g > 0.8) { post(frame, p, g, y, r, col); post(solid, p, g, y, r, col); }
    };
    /** canopy over a stretch of stair or landing: glass on a steel frame, 2.5 m over the walking line */
    const canopy = (a: XZ, b: XZ, ya: number, yb: number, w: number, postsAt: ('a' | 'b')[]) => {
        const d = unit2(a, b), n = left2(d), hw = w / 2 + 0.25, H = 2.55;
        const c = (p: XZ, s: number): XZ => add2(p, n, s);
        glass.quad(at(c(a, -hw), ya + H + 0.06), at(c(b, -hw), yb + H + 0.06), at(c(b, hw), yb + H + 0.06), at(c(a, hw), ya + H + 0.06), C.joint);
        for (const s of [-hw, hw]) beam(frame, c(a, s), c(b, s), ya + H - 0.12, yb + H - 0.12, 0.08, 0.18, C.steel);
        const L = dist2(a, b), k = Math.max(1, Math.round(L / 1.2));
        for (let i = 0; i <= k; i++) {
            const p = lerp2(a, b, i / k), y = ya + ((yb - ya) * i) / k;
            beam(frame, c(p, -hw), c(p, hw), y + H - 0.06, y + H - 0.06, 0.06, 0.08, C.steel);
        }
        for (const e of postsAt) for (const s of [-(w / 2 + 0.2), w / 2 + 0.2]) {
            const p = c(e === 'a' ? a : b, s), y = e === 'a' ? ya : yb;
            post(frame, p, y - 0.3, y + H, 0.05, C.steel);
            post(solid, p, y - 0.3, y + H, 0.05, C.steel);
        }
        lamps.push({ ...xyz(lerp2(a, b, 0.5), (ya + yb) / 2 + 2.2), r: 5, k: 0.5 });
    };

    /**
     * A straight stair (planStair): treads (steel plate or concrete), stringers, balustrades,
     * handrails, landings, legs, a canopy if covered, and a smooth ramp to walk on. `open` leaves
     * out the balustrade on a side of the head landing over the first `n` metres (where it joins
     * a deck or walkway from the side). Returns the plan and a route down it.
     */
    const stair = (s: Stair, look: Look, open: { left?: number; right?: number } = {}): { plan: StairPlan; route: P3[] } => {
        const plan = planStair(s), d = s.dir, n = left2(d), hw = s.width / 2;
        const sideOf = (p: XZ, k: number) => add2(p, n, k * (hw + 0.05));
        const route: P3[] = [at(s.top, s.topY)];
        // the head landing
        if (plan.head) {
            const { a, b, y } = plan.head;
            slab(a, b, y, s.width + 0.2, look.steel ? C.steel : C.tread, 0.25, look.steel ? frame : matte);
            for (const k of [1, -1]) {
                const skip = (k === 1 ? open.left : open.right) ?? 0;
                const a2 = add2(a, d, skip);
                if (dist2(a, b) - skip > 0.1) { balustrade(sideOf(a2, k), sideOf(b, k), y, y, look); handrail(sideOf(a2, k), sideOf(b, k), y, y, add2([0, 0], n, -k)); }
            }
            if (look.canopy) canopy(a, b, y, y, s.width, ['a']);
            for (const k of [1, -1]) legs(sideOf(b, k), y - 0.25);
            route.push(at(b, y));
        }
        plan.flights.forEach((f, fi) => {
            const steps = f.risers - 1;
            for (let k = 1; k <= steps; k++) {
                const a0 = add2(f.a, d, f.tread * (k - 1) - 0.02), a1 = add2(f.a, d, f.tread * k), y = f.ya - plan.rise * k;
                if (look.steel) {
                    beam(frame, a0, a1, y - 0.05, y - 0.05, s.width, 0.05, C.steel);
                    beam(frame, a0, add2(a0, d, 0.05), y - 0.05, y - 0.05, s.width, 0.051, C.galv);   // a light nosing
                } else {
                    beam(matte, a0, a1, y - 0.2, y - 0.2, s.width, 0.2, C.tread);
                    beam(matte, a0, add2(a0, d, 0.06), y - 0.2, y - 0.2, s.width, 0.205, C.nosing);
                }
            }
            // the ramp you really walk on: along the nosings, flush with the floor above and below
            beam(solid, f.a, add2(f.b, d, f.tread), f.ya - 0.06, f.yb - 0.06, s.width, 0.06, C.tread);
            for (const k of [1, -1]) {
                const A = sideOf(f.a, k), B = sideOf(f.b, k);
                beam(frame, add2(A, n, k * 0.02), add2(B, n, k * 0.02), f.ya - 0.42, f.yb - 0.42, 0.08, 0.4, look.steel ? C.steel : C.galv); // stringer
                balustrade(A, B, f.ya - plan.rise * 0.5, f.yb + plan.rise * 0.5, look);
                handrail(A, B, f.ya - plan.rise * 0.5, f.yb + plan.rise * 0.5, add2([0, 0], n, -k));
            }
            if (look.canopy) canopy(f.a, f.b, f.ya, f.yb, s.width, fi === plan.flights.length - 1 ? ['b'] : []);
            // legs under its middle where it is high
            const m = lerp2(f.a, f.b, 0.5), ym = (f.ya + f.yb) / 2;
            if (ym - h(...m) > 2.4) for (const k of [1, -1]) legs(sideOf(m, k), ym - 0.45);
            route.push(at(f.a, f.ya), at(f.b, f.yb));
            const l = plan.landings[fi];
            if (l) {
                slab(l.a, l.b, l.y, s.width + 0.2, look.steel ? C.steel : C.tread, 0.25, look.steel ? frame : matte);
                for (const k of [1, -1]) {
                    balustrade(sideOf(l.a, k), sideOf(l.b, k), l.y, l.y, look);
                    handrail(sideOf(l.a, k), sideOf(l.b, k), l.y, l.y, add2([0, 0], n, -k));
                    legs(sideOf(l.a, k), l.y - 0.25); legs(sideOf(l.b, k), l.y - 0.25);
                }
                if (look.canopy) canopy(l.a, l.b, l.y, l.y, s.width, ['a', 'b']);
            }
        });
        route.push(at(add2(plan.foot, d, 1.2), s.footY));
        return { plan, route };
    };

    // ---- the island stair (tracks 2 and 3), covered -----------------------------------------
    {
        const top = P(ISLAND_T, GLASS_O), foot: XZ = [-3.5, -13.79];
        const { route } = stair({ top, dir: unit2(top, foot), topY: DECK, foot, footY: onRail(142.8), width: 2.4, maxRisers: 14, landing: 1.6 }, { steel: false, canopy: true, glassRail: true });
        paths.island = [Pt(ISLAND_T, 0, DECK), ...route];
        tactile(P(ISLAND_T - 1.2, 1.0), P(ISLAND_T + 1.2, 1.0), DECK, 0.5);
        hang(P(ISLAND_T, 0.4), DECK + 2.42, U, 1.9, 'Spår 2 och 3  ↓');
    }

    yield;
    // ---- the station side: open steel flights to a walkway at half height ------------------
    {
        const top = P(S1_T, GLASS_O);
        const s1: Stair = { top, dir: S, topY: DECK, foot: add2(top, S, 3.64), footY: DECK - 14 * 0.171, width: 1.6, maxRisers: 14 };
        const r1 = stair(s1, { steel: true, canopy: false, glassRail: false });
        const yW = s1.footY;                                // the walkway's floor
        // the walkway: along the bridge, from west of the first flight to past the square stair
        const oN = 1.66 + 3.64, oS = oN + 2.0, w0 = S1_T - 1.1, w1 = 61.9;
        const wa = P(w0, (oN + oS) / 2), wb = P(w1, (oN + oS) / 2);
        slab(wa, wb, yW, 2.0, C.steel, 0.25, frame);
        for (const t of [w0 + 0.1, (w0 + w1) / 2, w1 - 0.1]) for (const o of [oN + 0.1, oS - 0.1]) legs(P(t, o), yW - 0.25, 0.1, C.galvDark);
        // its railings: south side but for the stair down to platform 1; north side but for the
        // flight up to the bridge and the square stair
        const S2_T = 58.7, S3_T = 60.75;
        const runs: [number, number, number][] = [[oS, w0, S2_T - 0.95], [oS, S2_T + 0.95, w1], [oN, w0, S1_T - 0.85], [oN, S1_T + 0.85, S3_T - 1.05], [oN, S3_T + 1.05, w1]];
        for (const [o, a, b] of runs) if (b - a > 0.1) balustrade(P(a, o), P(b, o), yW, yW, { steel: true, canopy: false, glassRail: false });
        for (const t of [w0, w1]) balustrade(P(t, oN), P(t, oS), yW, yW, { steel: true, canopy: false, glassRail: false });
        canopy(P(S1_T + 0.9, (oN + oS) / 2), wb, yW, yW, 2.0, ['a', 'b']);

        // south: on down to the ground by the Art Center, towards platform 1
        const top2 = P(S2_T, oS), foot2: XZ = [19.2, -14.3];
        const r2 = stair({ top: top2, dir: unit2(top2, foot2), topY: yW, foot: foot2, footY: h(...foot2), width: 1.8, maxRisers: 14, landing: 1.2 }, { steel: true, canopy: false, glassRail: false });
        // north: the covered stair down to the square, by the station building's gable
        const top3 = P(S3_T, oN), foot3: XZ = [25.06, -34.41];
        const r3 = stair({ top: top3, dir: unit2(top3, foot3), topY: yW, foot: foot3, footY: h(...foot3), width: 2.0, maxRisers: 14, landing: 1.6 }, { steel: false, canopy: true, glassRail: true });
        // the foot of the square stair: paving out to the square, clear of the gable
        const sq = h(...foot3);
        const along = (p: XZ, t: number) => add2(p, U, t);
        const mid1: P3 = at(P(S1_T, (oN + oS) / 2), yW);
        paths.platform1 = [Pt(S1_T, 0, DECK), ...r1.route.slice(0, -1), mid1, at(P(S2_T, (oN + oS) / 2), yW), ...r2.route, at([16.5, -12.4], h(16.5, -12.4)), at([12.6, -12.0], PLATFORM1_Y)];
        paths.square = [Pt(S1_T, 0, DECK), ...r1.route.slice(0, -1), mid1, at(P(S3_T, (oN + oS) / 2), yW), ...r3.route, at(along(add2(foot3, unit2(top3, foot3), 1.6), 2.0), sq), at([28.7, -35.3], h(28.7, -35.3))];
        tactile(P(S1_T - 0.8, 1.0), P(S1_T + 0.8, 1.0), DECK, 0.5);
        hang(P(S1_T, 0.4), DECK + 2.42, U, 1.6, 'Spår 1 · Centrum  ↓');

        // the dark tiled block between the flights and the gable, glazed at the top
        tiledBlock([[19.4, -29.25], [22.4, -28.7], [23.5, -35.5], [20.65, -36.1]], onRail(142.6), DECK + ROOM + 0.55, DECK - 0.25);
    }

    yield;
    // ---- the IKEA side: a landing, then a long covered stair west ---------------------------
    {
        const la = P(T0, 2.76), lb = P(0.95, 2.76);
        slab(la, lb, DECK, 2.2, C.floor);
        for (const k of [-1, 1]) legs(add2(la, S, k * 1.0), DECK - 0.3);
        pane(P(0.95, GLASS_O), P(0.95, 3.86), DECK, DECK, 1.0);        // across its east end
        balustrade(P(T0, 3.9), P(0.95, 3.9), DECK, DECK, { steel: false, canopy: false, glassRail: true });
        canopy(lb, la, DECK, DECK, 2.2, ['a']);
        const top: XZ = add2(la, U, -0.0), foot: XZ = [-55.67, -42.35];
        const { route } = stair({ top, dir: unit2(top, foot), topY: DECK, foot, footY: h(...foot), width: 2.2, maxRisers: 13, landing: 2.0 }, { steel: false, canopy: true, glassRail: true }, { left: 0, right: 0 });
        paths.west = [Pt(3.0, 0, DECK), Pt(0.2, 0, DECK), Pt(-0.4, 2.2, DECK), ...route];
        tactile(P(T0 + 0.2, 1.0), P(0.8, 1.0), DECK, 0.5);
        hang(P(0.0, 0.4), DECK + 2.42, U, 2.0, 'Västra sidan · IKEA  ↓');
    }

    yield;
    // ======================================================================== lift towers ======
    for (const l of LIFT_SITES) {
        const { c } = carAt(l);
        const hwI = CAR.width / 2 + GAP, hdI = CAR.depth / 2 + GAP;    // the shaft's inside, along U and S
        const hwO = hwI + SHAFT_WALL, hdO = hdI + SHAFT_WALL;
        const g0 = Math.min(h(...c), l.bottom) - 0.25, top = DECK + ROOM + 1.35;
        const Q = (u: number, s: number): XZ => add2(add2(c, U, u), S, s);
        const stops = [l.bottom, DECK];
        const dw = CAR.doorWidth / 2 + 0.06, dh = CAR.doorHeight + 0.06;
        // corner columns, ring beams at the stops, the top and the bottom
        for (const [u, s] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) post(frame, Q(u * (hwO + 0.06), s * (hdO + 0.06)), g0, top, 0.09, C.galv, U);
        const rings = [g0 + 0.3, ...stops.map((y) => y + dh + 0.1), DECK - 0.55, top - 0.1];
        for (const y of rings) {
            const R = (u: number, s: number) => Q(u * (hwO + 0.06), s * (hdO + 0.06));
            beam(frame, R(-1, -1), R(1, -1), y, y, 0.12, 0.14, C.galv); beam(frame, R(1, -1), R(1, 1), y, y, 0.12, 0.14, C.galv);
            beam(frame, R(1, 1), R(-1, 1), y, y, 0.12, 0.14, C.galv); beam(frame, R(-1, 1), R(-1, -1), y, y, 0.12, 0.14, C.galv);
        }
        // crossed braces on the two sides and the back, storey by storey
        const levels = [g0 + 0.3, (g0 + DECK) / 2, DECK - 0.55, top - 0.1];
        const faces: [XZ, XZ][] = [[Q(-hwO - 0.06, -hdO - 0.06), Q(-hwO - 0.06, hdO + 0.06)], [Q(hwO + 0.06, -hdO - 0.06), Q(hwO + 0.06, hdO + 0.06)], [Q(-hwO - 0.06, -hdO - 0.06), Q(hwO + 0.06, -hdO - 0.06)]];
        for (const [a, b] of faces) for (let i = 0; i < levels.length - 1; i++) {
            strut(frame, at(a, levels[i]), at(b, levels[i + 1]), 0.07, C.galv);
            strut(frame, at(b, levels[i]), at(a, levels[i + 1]), 0.07, C.galv);
        }
        // glass all round (doorways left open on the front), and the shaft's walls you bump into
        const wallPane = (a: XZ, b: XZ, y0: number, y1: number) => { if (y1 - y0 > 0.02) pane(a, b, y0, y0, y1 - y0); };
        // each wall's glass in the middle of its thickness: its inner face (the landing doors' plane
        // on the front) at depth/2 + 0.15 from the car's middle, as the lift layer wants
        const wW = hwI + SHAFT_WALL / 2, wD = hdI + SHAFT_WALL / 2;
        wallPane(Q(-wW, -wD), Q(-wW, wD), g0 + 0.3, top - 0.1);
        wallPane(Q(wW, -wD), Q(wW, wD), g0 + 0.3, top - 0.1);
        wallPane(Q(-wW, -wD), Q(wW, -wD), g0 + 0.3, top - 0.1);
        const F = (u: number) => Q(u, wD);              // the front (door) wall
        wallPane(F(-wW), F(-dw), g0 + 0.3, top - 0.1);
        wallPane(F(dw), F(wW), g0 + 0.3, top - 0.1);
        wallPane(F(-dw), F(dw), g0 + 0.3, stops[0]);
        wallPane(F(-dw), F(dw), stops[0] + dh, stops[1]);
        wallPane(F(-dw), F(dw), stops[1] + dh, top - 0.1);
        // the call button beside each landing door (its frame, doors and sill are the lift layer's)
        const Fo = (u: number) => Q(u, hdO);           // the front wall's outer face
        for (const y of stops) {
            beam(frame, add2(Fo(dw + 0.22), S, 0.015), add2(Fo(dw + 0.34), S, 0.015), y + 0.95, y + 0.95, 0.03, 0.3, C.stainless);
            patch(glow, at(add2(Fo(dw + 0.28), S, 0.035), y + 1.12), [S[0], 0, S[1]], 0.025, C.glow);
        }
        // the head: a metal-clad machine room with a roof over the shaft
        const HH = top + 0.05;
        beam(frame, Q(-hwO - 0.15, 0), Q(hwO + 0.15, 0), HH, HH, 2 * hdO + 0.3, 0.12, C.roof);
        beam(matte, Q(-hwO, 0), Q(hwO, 0), DECK + ROOM + 0.4, DECK + ROOM + 0.4, 2 * hdO, HH - DECK - ROOM - 0.4, C.soffit);
        // a concrete base
        // a concrete base, its top below the car's floor slab at the bottom stop
        const baseY = l.bottom - 0.32, base0 = Math.min(g0, baseY - 0.3);
        beam(matte, Q(-hwO - 0.2, 0), Q(hwO + 0.2, 0), base0, base0, 2 * hdO + 0.4, baseY - base0, C.concrete);
        // the passage from the deck to the top door: floor, glass both sides, roof
        const o0 = -GLASS_O + 0.05, o1 = l.door;   // the floor reaches the landing doors' plane
        const pt0 = Math.max(T0, l.t - 0.85), pt1 = Math.min(T1, l.t + 0.85);
        beam(matte, P((pt0 + pt1) / 2, o0), P((pt0 + pt1) / 2, o1), DECK - 0.6, DECK - 0.6, pt1 - pt0, 0.6, C.slab);
        beam(solid, P((pt0 + pt1) / 2, o0 + 0.1), P((pt0 + pt1) / 2, o1), DECK - 0.5, DECK - 0.5, pt1 - pt0, 0.5, C.slab);
        matte.quad(Pt(pt0, o1, DECK + 0.004), Pt(pt1, o1, DECK + 0.004), Pt(pt1, o0, DECK + 0.004), Pt(pt0, o0, DECK + 0.004), C.floor, [0, 1, 0]);
        tactile(P(l.t - 0.6, l.door + 0.45), P(l.t + 0.6, l.door + 0.45), DECK, 0.45);
        for (const t of [pt0, pt1]) if (t > T0 + 0.05 && t < T1 - 0.05) pane(P(t, o0 - 0.05), P(t, o1), DECK, DECK, ROOM - 0.03);
        beam(frame, P((pt0 + pt1) / 2, -GLASS_O), P((pt0 + pt1) / 2, l.door + SHAFT_WALL), DECK + ROOM + 0.29, DECK + ROOM + 0.29, pt1 - pt0 + 0.2, 0.14, C.roof);
        matte.quad(Pt(pt0, o1, DECK + ROOM), Pt(pt0, o0, DECK + ROOM), Pt(pt1, o0, DECK + ROOM), Pt(pt1, o1, DECK + ROOM), C.wood, [0, -1, 0]);
        hang(P(l.t, -1.0), DECK + 2.42, U, 0.8, 'Hiss');
        // at the bottom: a paved landing in front of the door (the island has its platform)
        if (l.id !== 'mitt') {
            const b0 = P(l.t, l.door), b1 = P(l.t, l.door + 2.2);
            beam(matte, b0, b1, l.bottom - 0.5, l.bottom - 0.5, 2.4, 0.5 + 0.004, C.paving);
            beam(solid, b0, b1, l.bottom - 0.5, l.bottom - 0.5, 2.4, 0.5, C.paving);
            tactile(P(l.t - 0.6, l.door + 0.55), P(l.t + 0.6, l.door + 0.55), l.bottom, 0.45);
        }
        lamps.push({ ...xyz(Q(0, hdO + 1.0), l.bottom + 2.6), r: 5, k: 0.5 });
    }

    yield;
    // ======================================================================== the island platform runs on under the bridge
    {
        // its north end is the island lift's landing doors' plane: the shaft stands beyond it
        const onDoorLine = (edge: (z: number) => number): XZ => {
            let p = P(mid.t, mid.door);
            for (let i = 0; i < 4; i++) p = P(tOf([edge(p[1]), p[1]]), mid.door);
            return p;
        };
        const sw = ISLAND_END[0], se = ISLAND_END[1];
        const nw = onDoorLine((z) => TRACK3(z) + ISLAND_EDGE[0]), ne = onDoorLine((z) => TRACK2(z) - ISLAND_EDGE[1]);
        // heights: the OSM end's, sloping on as the platform's tops do towards ISLAND_NORTH
        const k = (p: XZ) => (p[1] - sw[1]) / (ISLAND_NORTH - sw[1]);
        const ySW = ISLAND_END_Y[0], ySE = ISLAND_END_Y[1];
        const yNW = ySW + (ISLAND_Y[0] - ySW) * k(nw), yNE = ySE + (ISLAND_Y[1] - ySE) * k(ne);
        const v = (p: XZ, y: number): V3 => [p[0], y, p[1]];
        // the paving, and a white line and the light edge stones 0.3 m in from each long edge
        const inset = (a: XZ, b: XZ, k: number): [XZ, XZ] => { const n = left2(unit2(a, b)); return [add2(a, n, k), add2(b, n, k)]; };
        matte.quad(v(sw, ySW), v(se, ySE), v(ne, yNE), v(nw, yNW), C.paving, [0, 1, 0]);
        solid.quad(v(sw, ySW), v(se, ySE), v(ne, yNE), v(nw, yNW), C.paving, [0, 1, 0]);
        for (const [a, b, ya, yb] of [[nw, sw, yNW, ySW], [se, ne, ySE, yNE]] as [XZ, XZ, number, number][]) {
            // the side face down to the bed
            const no = left2(unit2(a, b)), out: V3 = [-no[0], 0, -no[1]];
            matte.quad(v(a, h(...a) - 0.1), v(b, h(...b) - 0.1), v(b, yb), v(a, ya), C.granite, out);
            solid.quad(v(a, h(...a) - 0.1), v(b, h(...b) - 0.1), v(b, yb), v(a, ya), C.granite, out);
            const [ia, ib] = inset(a, b, 0.35), [la, lb] = inset(a, b, 0.75), [ka, kb] = inset(a, b, 0.85);
            matte.quad(v(a, ya + 0.006), v(b, yb + 0.006), v(ib, yb + 0.006), v(ia, ya + 0.006), C.granite, [0, 1, 0]);
            matte.quad(v(la, ya + 0.007), v(lb, yb + 0.007), v(kb, yb + 0.007), v(ka, ya + 0.007), C.line, [0, 1, 0]);
        }
        matte.quad(v(ne, h(...ne) - 0.1), v(nw, h(...nw) - 0.1), v(nw, yNW), v(ne, yNE), C.granite, [0, 0, -1]);
        solid.quad(v(ne, h(...ne) - 0.1), v(nw, h(...nw) - 0.1), v(nw, yNW), v(ne, yNE), C.granite, [0, 0, -1]);
        lamps.push({ x: (nw[0] + ne[0]) / 2, y: 146, z: (nw[1] + ne[1]) / 2 + 4, r: 9, k: 0.6 });
    }

    // a ticket machine on the deck, by the station-side steps
    {
        const p = P(S1_T - 3.2, 1.2), q = P(S1_T - 2.6, 1.2);
        beam(frame, p, q, DECK, DECK, 0.42, 1.72, C.stainless);
        const f = (t: number, y: number): P3 => Pt(t, 1.2 - 0.215, y);
        frame.quad(f(S1_T - 3.15, DECK + 1.45), f(S1_T - 2.65, DECK + 1.45), f(S1_T - 2.65, DECK + 1.7), f(S1_T - 3.15, DECK + 1.7), C.green, [-S[0], 0, -S[1]]);
        frame.quad(f(S1_T - 3.1, DECK + 1.0), f(S1_T - 2.7, DECK + 1.0), f(S1_T - 2.7, DECK + 1.35), f(S1_T - 3.1, DECK + 1.35), C.screen, [-S[0], 0, -S[1]]);
        beam(solid, p, q, DECK, DECK, 0.42, 1.72, C.stainless);
        signs.push({ left: f(S1_T - 2.67, DECK + 1.5), right: f(S1_T - 3.13, DECK + 1.5), h: 0.14, text: 'Köp biljett här', fg: '#ffffff', bg: '#2f9a4a' });
    }

    // ======================================================================== helpers needing the builders
    function xyz(p: XZ, y: number) { return { x: p[0], y, z: p[1] }; }
    /** a white strip of studded paving across a, b (warning before stairs and lift doors) */
    function tactile(a: XZ, b: XZ, y: number, w: number) {
        const d = unit2(a, b), n = left2(d), hw = w / 2;
        matte.quad(at(add2(a, n, -hw), y + 0.006), at(add2(b, n, -hw), y + 0.006), at(add2(b, n, hw), y + 0.006), at(add2(a, n, hw), y + 0.006), C.tactile, [0, 1, 0]);
    }
    /** a dark blue sign hung from the ceiling, readable from both ways along `along` */
    function hang(c: XZ, y: number, along: XZ, w: number, text: string) {
        const n = left2(along);
        const L = add2(c, n, -w / 2), R = add2(c, n, w / 2);
        beam(frame, add2(c, n, -w / 2 + 0.05), add2(c, n, w / 2 - 0.05), y + 0.29, y + 0.29, 0.06, 0.04, C.steel);
        for (const s of [-w / 2 + 0.1, w / 2 - 0.1]) post(frame, add2(c, n, s), y + 0.3, DECK + ROOM - 0.24, 0.01, C.steel);
        const f = (p: XZ, k: number) => add2(p, along, k * 0.012);
        // seen walking along `along` your left hand is +n; walking back, -n
        signs.push({ left: at(f(R, -1), y), right: at(f(L, -1), y), h: 0.3, text, fg: '#ffffff', bg: '#1e3a5f' });
        signs.push({ left: at(f(L, 1), y), right: at(f(R, 1), y), h: 0.3, text, fg: '#ffffff', bg: '#1e3a5f' });
        beam(matte, f(L, 0), f(R, 0), y, y, 0.02, 0.3, new Color('#1e3a5f'));
    }
    /** the dark tiled block: large dark tiles up to `glazedFrom`, a glazed storey above, a coping */
    function tiledBlock(ring: XZ[], y0: number, y1: number, glazedFrom: number) {
        const T = 0.6, G = 0.012;
        for (let f = 0; f < ring.length; f++) {
            const a = ring[f], b = ring[(f + 1) % ring.length], L = dist2(a, b), d = unit2(a, b), out: XZ = [-d[1], d[0]];
            // the ring runs east along its south side first: outward is to the left of each edge in (x, z)
            const o = (p: XZ, k: number): XZ => add2(p, out, k);
            matte.quad(at(o(a, -0.01), y0), at(o(b, -0.01), y0), at(o(b, -0.01), glazedFrom), at(o(a, -0.01), glazedFrom), C.grout, [out[0], 0, out[1]]);
            const cols = Math.max(1, Math.round(L / T)), rows = Math.floor((glazedFrom - y0) / T);
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
                const k = Math.sin(i * 12.9898 + j * 78.233 + f * 3.1) * 43758.5453, s = 0.88 + 0.16 * (k - Math.floor(k));
                const col = new Color(C.tile.r * s, C.tile.g * s, C.tile.b * s);
                const p0 = o(lerp2(a, b, i / cols + G / L), 0), p1 = o(lerp2(a, b, (i + 1) / cols - G / L), 0);
                matte.quad(at(p0, y0 + j * T + G), at(p1, y0 + j * T + G), at(p1, y0 + (j + 1) * T - G), at(p0, y0 + (j + 1) * T - G), col, [out[0], 0, out[1]]);
            }
            glass.quad(at(a, glazedFrom), at(b, glazedFrom), at(b, y1 - 0.3), at(a, y1 - 0.3), C.joint);
            for (let i = 0; i <= Math.round(L / 1.4); i++) post(frame, o(lerp2(a, b, i / Math.round(L / 1.4)), 0.02), glazedFrom, y1 - 0.3, 0.04, C.galvDark);
            beam(frame, o(a, 0.05), o(b, 0.05), y1 - 0.3, y1 - 0.3, 0.14, 0.32, C.roof);   // coping
            beam(solid, a, b, y0, y0, 0.2, y1 - y0, C.tile);
        }
        // its roof and a floor in the glass storey
        frame.quad(at(ring[0], y1 - 0.02), at(ring[3], y1 - 0.02), at(ring[2], y1 - 0.02), at(ring[1], y1 - 0.02), C.roof, [0, 1, 0]);
        matte.quad(at(ring[0], glazedFrom), at(ring[3], glazedFrom), at(ring[2], glazedFrom), at(ring[1], glazedFrom), C.slab, [0, 1, 0]);
        lamps.push({ ...xyz(lerp2(ring[0], ring[2], 0.5), glazedFrom + 2), r: 5, k: 0.4 });
    }

    yield;
    built.paths = paths;
    const collider = solid.trimesh(), frameGeo = frame.geometry();
    yield;
    const matteGeo = matte.geometry(), glassGeo = glass.geometry(), glowGeo = glow.geometry();
    return { deckY: DECK, paths, lamps, signs, frame: frameGeo, matte: matteGeo, glass: glassGeo, glow: glowGeo, collider };
}

/** The walking routes over the bridge, as the last build made them (plain data, the same for any build),
 *  and a whole build nobody has taken yet. */
const built: { paths: Record<string, P3[]> | null; spare: Footbridge | null } = { paths: null, spare: null };

/** The one build under way: the tile (`footbridgeInParts`) and the commuters (`footbridgePathsSoon`)
 *  both make its parts, so the bridge is built once whichever asks first, a part at a time. */
let making: Generator<void, Footbridge> | null = null;

/** Makes one more part of the build under way (started if none is); the footbridge once it is whole. */
function step(h: (x: number, z: number) => number): Footbridge | null {
    if (built.spare) return built.spare;
    making ??= footbridgeParts(h);
    let r: IteratorResult<void, Footbridge>;
    // a part that throws (no ground there yet: commuters/routes.ts) ends the build: the next try starts anew
    try { r = making.next(); } catch (e) { making = null; throw e; }
    if (!r.done) return null;
    making = null;
    built.spare = r.value;
    return r.value;
}

/** The walking routes over the bridge, for the commuters (commuters.ts): null until the bridge has been
 *  built, each call making one more part of it. */
export function footbridgePathsSoon(h: (x: number, z: number) => number): Record<string, P3[]> | null {
    return built.paths ?? step(h)?.paths ?? null;
}

/** The footbridge for the tile (tile.tsx), a part a yield: the build the commuters started, or one of
 *  its own. */
export function* footbridgeInParts(h: (x: number, z: number) => number): Generator<void, Footbridge> {
    let fb: Footbridge | null;
    while (!(fb = step(h))) yield;
    built.spare = null;
    return fb;
}
