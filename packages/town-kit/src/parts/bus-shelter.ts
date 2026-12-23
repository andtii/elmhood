// A bus shelter of glass and steel: a flat roof on four posts, panes at the back and both ends, a bench, a timetable in its case, a lamp under the roof. The streets' (the
// client's props/streetThings.ts) and any that a tile stands up by hand are this one. World coordinates, into a Yard and, for
// the panes, a see-through mesh's builder.
import { Color } from 'three';
import { frameBox } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';
import { spot, type Yard } from '../yard.ts';

const hsl = (h: number, s: number, l: number) => new Color().setHSL(h, s, l);
const STEEL = hsl(0.6, 0.05, 0.22), WOOD = hsl(0.07, 0.42, 0.42), WHITE = hsl(0.1, 0.05, 0.85);

export interface ShelterLook { steel?: Color; /** under the roof */ lining?: Color; seat?: Color }

const PAPER = hsl(0.12, 0.1, 0.86), INK = hsl(0.6, 0.05, 0.45), BAND = hsl(0.6, 0.55, 0.3);
/** A timetable in its case, about its middle, `w` wide, `h` high and `deep` (m): the paper, a coloured head and its lines, no words, each so far out from the case
 *  (`out`) that they don't flicker into each other from afar. A shelter's and a stop's pole's (the client's props/signs.ts). */
export const TIMETABLE: { w: number; h: number; deep: number; sheets: readonly { from: readonly [number, number]; to: readonly [number, number]; out: number; col: Color }[] } = {
    w: 0.54, h: 0.75, deep: 0.03,
    sheets: [
        { from: [-0.235, -0.34], to: [0.235, 0.255], out: 0.008, col: PAPER }, { from: [-0.235, 0.255], to: [0.235, 0.34], out: 0.008, col: BAND },
        ...Array.from({ length: 6 }, (_, i) => ([[-0.2, -0.13], [-0.09, i % 2 ? 0.12 : 0.19]] as const).map(([a, b]) => ({ from: [a, -0.295 + i * 0.085] as const, to: [b, -0.27 + i * 0.085] as const, out: 0.015, col: INK }))).flat(),
    ],
};
/** How high its panes reach, from and to, and the lamp under its roof (m over its floor). */
export const SHELTER_PANE: readonly [number, number] = [0.3, 1.95], SHELTER_LAMP: readonly [number, number] = [2.235, 2.272];
/** Its roof is over this (m over its floor): what is lower has no snow on it. */
export const UNDER_ROOF = 2.35;

/** What one bumps into in a shelter `l` long and `w` deep: boxes in its own frame, [u, v, half along, half across, height]; it is open to +v. */
export const shelterSolid = (l: number, w: number): [number, number, number, number, number][] => [
    [0, -w / 2 + 0.06, l / 2, 0.06, 2.4], ...[-1, 1].map((s): [number, number, number, number, number] => [s * (l / 2 - 0.08), -0.1, 0.05, w / 2 - 0.18, 2.4]), [0, -w / 2 + 0.35, Math.min(1, l / 2 - 0.3), 0.2, 0.46],
];

/** A shelter with its middle at (x, z), `l` along u and `w` along v, open to +v. */
export function busShelter(b: Yard, glass: MeshBuilder, x: number, z: number, angle: number, l = 3.2, w = 1.4, { steel = STEEL, lining = WHITE, seat = WOOD }: ShelterLook = {}) {
    const f = spot(b, x, z, angle), L = l / 2, W = w / 2, m = b.m, bench = Math.min(1, L - 0.3);
    // posts at the corners, and between them where it is long
    const n = Math.max(1, Math.round((l - 0.16) / 3.1));
    for (let i = 0; i <= n; i++) for (const v of [-W + 0.06, W - 0.25]) {
        if (v > 0 && i > 0 && i < n) continue; // (none in the way of whoever gets on)
        const u = -L + 0.08 + ((l - 0.16) * i) / n;
        frameBox(m, f, u - 0.04, u + 0.04, v - 0.04, v + 0.04, -0.3, 2.3, steel);
    }
    frameBox(m, f, -L, L, -W, W, 2.3, 2.42, steel);
    frameBox(m, f, -L + 0.1, L - 0.1, -W + 0.1, W - 0.1, 2.28, 2.3, lining);
    for (const y of [0.25, 1.95]) frameBox(m, f, -L + 0.08, L - 0.08, -W + 0.04, -W + 0.08, y, y + 0.05, steel);
    for (let i = 0; i < 3; i++) frameBox(m, f, -bench, bench, -W + 0.2 + i * 0.13, -W + 0.31 + i * 0.13, 0.43, 0.47, seat);
    for (const u of [-bench + 0.2, bench - 0.2]) frameBox(m, f, u - 0.03, u + 0.03, -W + 0.22, -W + 0.5, -0.2, 0.43, steel);
    // the timetable, in its case on the inside of one end
    const e = -L + 0.1, c = -0.12, T = TIMETABLE, mid = 1.325;
    frameBox(m, f, e, e + T.deep, c - T.w / 2, c + T.w / 2, mid - T.h / 2, mid + T.h / 2, steel);
    for (const { from: [v0, y0], to: [v1, y1], out, col } of T.sheets) m.quad(f.P(e + T.deep + out, c + v0, mid + y0), f.P(e + T.deep + out, c + v1, mid + y0), f.P(e + T.deep + out, c + v1, mid + y1), f.P(e + T.deep + out, c + v0, mid + y1), col, f.N(1, 0, 0));
    frameBox(m, f, -Math.min(0.6, L - 0.5), Math.min(0.6, L - 0.5), -0.05, 0.05, ...SHELTER_LAMP, PAPER);
    // the panes: the back and both ends, a sheet each. A corner's colour is where it is on its pane: how far along and how far up (m), and how long that is
    const pane = (u0: number, v0: number, u1: number, v1: number, n: V3) => {
        const from = glass.pos.length / 3, long = Math.hypot(u1 - u0, v1 - v0), [y0, y1] = SHELTER_PANE;
        glass.quad(f.P(u0, v0, y0), f.P(u1, v1, y0), f.P(u1, v1, y1), f.P(u0, v0, y1), WHITE, n);
        const p = glass.pos, o = f.P(u0, v0, y0), col = glass.col;
        for (let i = from; i < p.length / 3; i++) col.set([Math.hypot(p[i * 3]! - o[0], p[i * 3 + 2]! - o[2]), p[i * 3 + 1]! - o[1] + y0, long], i * 3);
    };
    pane(-L + 0.1, -W + 0.06, L - 0.1, -W + 0.06, f.N(0, -1, 0));
    for (const s of [-1, 1]) pane(s * (L - 0.08), -W + 0.1, s * (L - 0.08), W - 0.28, f.N(s, 0, 0));
    for (const [u, v, hu, hv, h] of shelterSolid(l, w)) frameBox(b.solid, f, u - hu, u + hu, v - hv, v + hv, -0.3, h, steel);
}
