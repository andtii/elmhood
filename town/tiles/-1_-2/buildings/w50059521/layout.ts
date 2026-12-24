// What stands in Lokstallarna, stall by stall (stalls counted 0..14 from the north end; see the
// idea canvas "Lokstallarna: neon arcade bar"). Pure: the drawing, the collider and the tile's
// arcade.ts all read it. Distances `d` are metres in from the door wall's yard face along a stall's
// middle line, `w` metres across it (+ towards the next stall to the south).
import { stallFrame, WALL_T, type Ring, type StallFrame, type XZ } from './ring.ts';

export type Zone = { k: number; name: string; colour: string };
/** Each stall's name over it, and its neon colour. */
export const ZONES: Zone[] = [
    { k: 0, name: 'SCEN', colour: '#ff3ea5' },
    { k: 1, name: 'LOUNGE', colour: '#2de2e6' },
    { k: 2, name: 'ARENA', colour: '#ff6b3d' },
    { k: 3, name: 'ARENA', colour: '#ff6b3d' },
    { k: 4, name: 'FLIPPER', colour: '#9b7bff' },
    { k: 5, name: 'FLIPPER', colour: '#9b7bff' },
    { k: 6, name: 'BAREN', colour: '#ffc845' },
    { k: 7, name: 'VÄNDSKIVAN', colour: '#ffc845' },
    { k: 8, name: 'BAREN', colour: '#ffc845' },
    { k: 9, name: 'RETRO', colour: '#ff3ea5' },
    { k: 10, name: 'RETRO', colour: '#2de2e6' },
    { k: 11, name: 'RACING', colour: '#3dff9b' },
    { k: 12, name: 'RULLBOLL', colour: '#3dff9b' },
    { k: 13, name: 'DART', colour: '#2de2e6' },
    { k: 14, name: 'LOKET', colour: '#ffc845' },
];

/** The stalls with a carpet, and how far it lies from the end walls and from the lines to the next stalls (m). */
export const CARPETS = [2, 3, 9, 10, 11, 12], CARPET_END = 0.7, CARPET_SIDE = 0.35;

/** A piece of furniture: a box of size w (across) × l (along its facing) × h, standing at (x, z),
 *  its front facing (fx, fz). `kind` says how it is drawn. */
export type Piece = { kind: string; x: number; z: number; fx: number; fz: number; w: number; l: number; h: number; y?: number; colour?: string };

/** Where a guest sits (on a stool or a sofa, the seat's top `y` over the floor) or stands at a
 *  table with a drink, facing (fx, fz): for the arcade's crew (apps/client/src/arcade/crew.ts). */
export type Spot = { x: number; z: number; fx: number; fz: number; kind: 'stool' | 'sofa' | 'table'; y: number };
/** The floor staff's way along the hall, and the ways in from it to where they look in on things. */
export type Rounds = { arc: XZ[]; spurs: { at: number; pts: XZ[]; fx: number; fz: number }[] };

export type PlacedMachine = { id: string; kind: 'upright' | 'quad' | 'table' | 'pinball' | 'racer' | 'lane' | 'dart'; game: string; x: number; z: number; fx: number; fz: number; trim: string };

const neg = (v: XZ): XZ => [-v[0], -v[1]];
/** The floor staff's way runs through stalls 0..13 (the engine fills the last one). */
const STALLS_WITH_ARC = 14;

/** The four upright games, in turn. */
const UPRIGHTS = ['ralsrusch', 'tegelkross', 'vandskivan', 'algen'];
const TRIMS = ['#ff3ea5', '#2de2e6', '#ffc845', '#3dff9b', '#9b7bff', '#ff6b3d'];

/** The round bar in the middle stall: its centre (d, w) and the radius of the counter's outside. */
export const BAR = { k: 7, d: 12.6, w: 0, r: 2.7, top: 1.1 };
/** The stage at the back of stall 0: from d0 to the back wall, raised by h. */
export const STAGE = { k: 0, d0: 12.5, h: 0.45 };

/** The floor staff's way runs this far in from the door walls (m). */
export const ARC_D = 2.6;

export function layout(r: Ring) {
    const pieces: Piece[] = [], machines: PlacedMachine[] = [], spots: Spot[] = [];
    const rounds: Rounds = { arc: [], spurs: [] };
    /** A seat or a place to stand at (d, w) in stall f, facing the point (td, tw) in it. */
    const spot = (f: StallFrame, kind: Spot['kind'], d: number, w: number, td: number, tw: number, y: number) => {
        const [x, z] = f.at(d, w), [tx, tz] = f.at(td, tw), l = Math.hypot(tx - x, tz - z) || 1;
        spots.push({ x, z, fx: (tx - x) / l, fz: (tz - z) / l, kind, y });
    };
    /** A high table with three stools round it (a guest on each, or two standing at it). */
    const highTable = (f: StallFrame, d: number, w: number, stools: boolean) => {
        put(f, 'hitable', d, w, f.out, [0.7, 0.7, 1.1]);
        if (stools) for (const a of [0, Math.PI * 0.66, Math.PI * 1.33]) {
            const sd = d + Math.cos(a) * 0.7, sw = w + Math.sin(a) * 0.7;
            put(f, 'stool', sd, sw, f.out, [0.4, 0.4, 0.78]);
            spot(f, 'stool', sd, sw, d, w, 0.78);
        }
        else for (const a of [0.6, Math.PI + 0.6]) spot(f, 'table', d + Math.cos(a) * 0.62, w + Math.sin(a) * 0.62, d, w, 0);
    };
    /** Where the floor staff stop in stall k: in along its middle to d, then to (d2, w2) if given, facing `face`. */
    const stop = (k: number, d: number, face: XZ, to?: [number, number]) => {
        const f = F(k), pts: XZ[] = [f.at(d, 0)];
        if (to) pts.push(f.at(to[0], to[1]));
        rounds.spurs.push({ at: k, pts, fx: face[0], fz: face[1] });
    };
    const F = (k: number) => stallFrame(r, k);
    const put = (f: StallFrame, kind: string, d: number, w: number, face: XZ, size: [number, number, number], extra: Partial<Piece> = {}) => {
        const [x, z] = f.at(d, w);
        pieces.push({ kind, x, z, fx: face[0], fz: face[1], w: size[0], l: size[1], h: size[2], ...extra });
    };
    let n = 0;
    const machine = (f: StallFrame, kind: PlacedMachine['kind'], game: string, d: number, w: number, face: XZ) => {
        const [x, z] = f.at(d, w);
        machines.push({ id: `m${++n}`, kind, game, x, z, fx: face[0], fz: face[1], trim: TRIMS[n % TRIMS.length]! });
    };
    const back = (f: StallFrame) => f.depth - WALL_T;      // the back wall's inside face, d

    // 0 · Scen: a stage across the back, a DJ booth on it, speakers either side
    {
        const f = F(0), d1 = back(f) - 0.05, wd = f.width(STAGE.d0) - 1.4;
        put(f, 'stage', (STAGE.d0 + d1) / 2, 0, neg(f.out), [wd, d1 - STAGE.d0, STAGE.h]);
        put(f, 'booth', STAGE.d0 + 1.8, 0, neg(f.out), [2.4, 0.8, 1.05], { y: STAGE.h });
        for (const s of [-1, 1]) put(f, 'speaker', STAGE.d0 + 1.0, s * (wd / 2 - 0.6), neg(f.out), [0.8, 0.7, 1.9], { y: STAGE.h });
        for (const [d, w] of [[6, -2], [6, 2], [8.5, 0]] as const) highTable(f, d, w, false);
    }
    // 1 · Lounge: two sofas facing the back wall's screen, a low table, an armchair
    {
        const f = F(1);
        put(f, 'sofa', 10.5, 0, f.out, [3.2, 0.95, 0.85], { colour: '#5a2a6e' });
        put(f, 'sofa', 13.6, -2.6, f.across, [2.4, 0.95, 0.85], { colour: '#2a4a6e' });
        put(f, 'lowtable', 13.3, 0, f.out, [1.6, 0.9, 0.42]);
        put(f, 'sofa', 6.2, 0, neg(f.out), [3.2, 0.95, 0.85], { colour: '#5a2a6e' });
        put(f, 'lowtable', 4.6, 0, f.out, [1.4, 0.8, 0.42]);
        // the seats: a sofa's back is on the side it doesn't face
        for (const w of [-0.95, 0, 0.95]) { spot(f, 'sofa', 10.55, w, 20, w, 0.42); spot(f, 'sofa', 6.15, w, 0, w, 0.42); }
        for (const d of [13.0, 14.1]) spot(f, 'sofa', d, -2.55, d, 5, 0.42);
    }
    // 2, 3 · Arena: four-player cabinets on the back wall, air hockey tables, two-player cabinets
    for (const k of [2, 3]) {
        const f = F(k), b = back(f);
        machine(f, 'quad', 'sparvaxel', b - 0.65, -2.4, neg(f.out));
        machine(f, 'quad', 'sparvaxel', b - 0.65, 2.4, neg(f.out));
        machine(f, 'table', 'luftpuck', 10.5, 0, f.across);
        for (const [i, w] of [-1, 1].entries()) machine(f, 'upright', UPRIGHTS[(k + i) % 4]!, 5, w * (f.width(5) / 2 - 0.8), w > 0 ? neg(f.across) : f.across);
    }
    // 4, 5 · Flipper: three tables down each side, played from the aisle, over the glazed pit
    {
        const tables = ['anga', 'mockeln', 'platta'];
        for (const k of [4, 5]) {
            const f = F(k);
            [6, 10, 14].forEach((d, i) => {
                for (const s of [-1, 1]) machine(f, 'pinball', tables[(i + (s > 0 ? 1 : 0) + k) % 3]!, d, s * (f.width(d) / 2 - 1.15), s > 0 ? neg(f.across) : f.across);
            });
        }
    }
    // 6 · the bar's north wing: high tables with stools
    // 8 · the south wing: the same, the score wall on the back wall
    for (const k of [6, 8]) {
        const f = F(k);
        for (const [d, w] of [[5, -2], [5, 2], [9, -2.6], [9, 2.6], [14, -3.2], [14, 3.2]] as const) highTable(f, d, w, true);
    }
    // 7 · Vändskivan: the round bar, stools round it
    {
        const f = F(BAR.k);
        put(f, 'bar', BAR.d, BAR.w, f.out, [BAR.r * 2, BAR.r * 2, BAR.top]);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            put(f, 'stool', BAR.d + Math.cos(a) * (BAR.r + 0.55), BAR.w + Math.sin(a) * (BAR.r + 0.55), f.out, [0.4, 0.4, 0.78]);
            spot(f, 'stool', BAR.d + Math.cos(a) * (BAR.r + 0.55), BAR.w + Math.sin(a) * (BAR.r + 0.55), BAR.d, BAR.w, 0.78);
        }
    }
    // 9, 10 · Retro: uprights down each side and back to back in the middle
    for (const k of [9, 10]) {
        const f = F(k);
        let g = k * 3;
        for (const d of [4.2, 5.2, 6.2, 7.2, 8.2]) for (const s of [-1, 1]) machine(f, 'upright', UPRIGHTS[g++ % 4]!, d, s * (f.width(d) / 2 - 0.75), s > 0 ? neg(f.across) : f.across);
        for (const d of [12.4, 13.4, 14.4]) for (const s of [-1, 1]) machine(f, 'upright', UPRIGHTS[g++ % 4]!, d, s * 0.42, s > 0 ? f.across : neg(f.across));
    }
    // 11 · Racing: four seats side by side facing the back wall
    {
        const f = F(11);
        for (const w of [-3, -1, 1, 3]) machine(f, 'racer', 'ralsrusch', 12.5, w * 0.95, neg(f.out));
    }
    // 12 · Rullboll: three lanes up towards the back wall
    {
        const f = F(12);
        for (const w of [-2.4, 0, 2.4]) machine(f, 'lane', 'rullboll', back(f) - 3.6, w, neg(f.out));
    }
    // 13 · Dart: three electronic dartboards on the back wall (played from the line 2.37 m out), a
    // shuffleboard table, high tables
    {
        const f = F(13);
        for (const w of [-1.7, 0, 1.7]) machine(f, 'dart', 'dart', back(f) - 0.28, w, neg(f.out));
        put(f, 'shuffle', 10, 0, f.across, [0.7, 6, 0.8]);
        for (const [d, w] of [[5, -2.2], [5, 2.2], [14, -3.4], [14, 3.4]] as const) highTable(f, d, w, false);
    }
    // 14 · Loket: the old engine on its track, a rope round it
    {
        const f = F(14);
        put(f, 'loco', 8.5, 0, f.out, [2.6, 9.5, 3.9]);
    }
    // 11 · by the racing seats: a photo booth and a change machine at the front
    {
        const f = F(11);
        put(f, 'photo', 5, -(f.width(5) / 2 - 1.0), f.across, [1.5, 1.1, 2.1]);
        put(f, 'change', 4.6, f.width(4.6) / 2 - 0.5, neg(f.across), [0.7, 0.55, 1.7]);
    }
    // 12 · two claw machines in front of the lanes
    {
        const f = F(12);
        for (const s of [-1, 1]) put(f, 'claw', 5.5, s * (f.width(5.5) / 2 - 0.75), s > 0 ? neg(f.across) : f.across, [0.95, 0.95, 2.1], { colour: s > 0 ? '#ff3ea5' : '#2de2e6' });
    }
    // 13 · a snack machine between the far tables
    {
        const f = F(13);
        put(f, 'vending', 14.2, 0, neg(f.out), [1.0, 0.85, 1.9]);
    }
    // big plants in pots by the door walls of the stage, the lounge and the darts
    for (const k of [0, 1, 13]) {
        const f = F(k);
        for (const s of [-1, 1]) put(f, 'plant', 1.3, s * (f.width(1.3) / 2 - 0.75), f.out, [0.6, 0.6, 1.9]);
    }
    // the floor staff's rounds: along the hall by the doors, in to the machines and the rooms
    for (let k = 0; k < STALLS_WITH_ARC; k++) rounds.arc.push(F(k).at(ARC_D, 0));
    {
        const st = (k: number) => F(k);
        stop(0, 7, st(0).out);
        stop(1, 8.3, st(1).out);
        for (const k of [2, 3]) { const f = st(k), wm = f.width(5) / 2 - 0.8 - 0.75; stop(k, 5, f.across, [5, wm]); stop(k, 9.3, f.out); }
        for (const k of [4, 5]) { const f = st(k); stop(k, 10, f.across, [10, 0.3]); }
        for (const k of [6, 8]) stop(k, 7, st(k).out);
        stop(7, 8.4, st(7).out);
        for (const k of [9, 10]) { const f = st(k); stop(k, 6.2, f.across); stop(k, 10.4, f.out); }
        stop(11, 10.6, st(11).out);
        { const f = st(12); stop(12, back(f) - 6.4, f.out); stop(12, 5.5, f.across); }
        stop(13, 8.5, st(13).out);
    }
    return { pieces, machines, spots, rounds };
}
