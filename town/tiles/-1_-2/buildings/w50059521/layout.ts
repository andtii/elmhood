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

/** A piece of furniture: a box of size w (across) × l (along its facing) × h, standing at (x, z),
 *  its front facing (fx, fz). `kind` says how it is drawn. */
export type Piece = { kind: string; x: number; z: number; fx: number; fz: number; w: number; l: number; h: number; y?: number; colour?: string };

export type PlacedMachine = { id: string; kind: 'upright' | 'quad' | 'table' | 'pinball' | 'racer' | 'lane'; game: string; x: number; z: number; fx: number; fz: number; trim: string };

const neg = (v: XZ): XZ => [-v[0], -v[1]];

/** The four upright games, in turn. */
const UPRIGHTS = ['ralsrusch', 'tegelkross', 'vandskivan', 'algen'];
const TRIMS = ['#ff3ea5', '#2de2e6', '#ffc845', '#3dff9b', '#9b7bff', '#ff6b3d'];

/** The round bar in the middle stall: its centre (d, w) and the radius of the counter's outside. */
export const BAR = { k: 7, d: 12.6, w: 0, r: 2.7, top: 1.1 };
/** The stage at the back of stall 0: from d0 to the back wall, raised by h. */
export const STAGE = { k: 0, d0: 12.5, h: 0.45 };

export function layout(r: Ring) {
    const pieces: Piece[] = [], machines: PlacedMachine[] = [];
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
        for (const [d, w] of [[6, -2], [6, 2], [8.5, 0]] as const) put(f, 'hitable', d, w, f.out, [0.7, 0.7, 1.1]);
    }
    // 1 · Lounge: two sofas facing the back wall's screen, a low table, an armchair
    {
        const f = F(1);
        put(f, 'sofa', 10.5, 0, f.out, [3.2, 0.95, 0.85], { colour: '#5a2a6e' });
        put(f, 'sofa', 13.6, -2.6, f.across, [2.4, 0.95, 0.85], { colour: '#2a4a6e' });
        put(f, 'lowtable', 13.3, 0, f.out, [1.6, 0.9, 0.42]);
        put(f, 'sofa', 6.2, 0, neg(f.out), [3.2, 0.95, 0.85], { colour: '#5a2a6e' });
        put(f, 'lowtable', 4.6, 0, f.out, [1.4, 0.8, 0.42]);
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
        for (const [d, w] of [[5, -2], [5, 2], [9, -2.6], [9, 2.6], [14, -3.2], [14, 3.2]] as const) {
            put(f, 'hitable', d, w, f.out, [0.7, 0.7, 1.1]);
            for (const a of [0, Math.PI * 0.66, Math.PI * 1.33]) put(f, 'stool', d + Math.cos(a) * 0.7, w + Math.sin(a) * 0.7, f.out, [0.4, 0.4, 0.78]);
        }
    }
    // 7 · Vändskivan: the round bar, stools round it
    {
        const f = F(BAR.k);
        put(f, 'bar', BAR.d, BAR.w, f.out, [BAR.r * 2, BAR.r * 2, BAR.top]);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            put(f, 'stool', BAR.d + Math.cos(a) * (BAR.r + 0.55), BAR.w + Math.sin(a) * (BAR.r + 0.55), f.out, [0.4, 0.4, 0.78]);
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
    // 13 · Dart: boards on the back wall (drawn with the wall), a shuffleboard table, high tables
    {
        const f = F(13);
        put(f, 'shuffle', 10, 0, f.across, [0.7, 6, 0.8]);
        for (const [d, w] of [[5, -2.2], [5, 2.2], [14, -3.4], [14, 3.4]] as const) put(f, 'hitable', d, w, f.out, [0.7, 0.7, 1.1]);
    }
    // 14 · Loket: the old engine on its track, a rope round it
    {
        const f = F(14);
        put(f, 'loco', 8.5, 0, f.out, [2.6, 9.5, 3.9]);
    }
    return { pieces, machines };
}
