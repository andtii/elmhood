// What the villages' churches share: rendered walls on a plinth with tall round-arched windows, a roof hipped at the
// chancel or not, a rounded chancel end, the door under its fanlight, and the pieces a tower's top is stacked of: hoods,
// lanterns of any number of sides, gables, a spire, clock faces, a balustrade, the ball and the cross. Each church says
// where and how high (from the map and Lantmäteriet's laser), and what it was seen to have. First made for Virestad's.
import { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { archWindow } from './arch-window.ts';
import { CladWall } from './clad-wall.ts';
import { hipRoof } from './hip-roof.ts';
import { lathe, type UV } from './lathe.ts';
import { blockWalls } from './shop-house.ts';
import { steps } from './steps.ts';
import { wallFan } from './wall-fan.ts';

/** A part of a church in its own frame: u along the nave, v across it. */
export type ChurchBox = { u0: number; u1: number; v0: number; v1: number };

/** A church's colours; `churchLook({...})` for one with some of its own. */
export type ChurchLook = Record<'render' | 'plinth' | 'trim' | 'sash' | 'glass' | 'louvre' | 'roof' | 'under' | 'stone' | 'door' | 'gold' | 'clock', Color>;
const LOOK = {
    render: '#f1f0ea', plinth: '#8e8c86', trim: '#e6e4dc', sash: '#f4f3ef', glass: '#2c3640', louvre: '#8d9091', roof: '#5f8a76', under: '#d9d7cf',
    stone: '#9a978f', door: '#6b4b33', gold: '#c9a227', clock: '#1d1f22',
};
export const churchLook = (own: Partial<Record<keyof ChurchLook, string>> = {}): ChurchLook =>
    Object.fromEntries(Object.entries({ ...LOOK, ...own }).map(([k, c]) => [k, new Color(c)])) as ChurchLook;

export type ChurchSides = Partial<Record<'n' | 'e' | 's' | 'w', (w: CladWall) => void>>;

/** One wall from `low` to `top`, rendered over a plinth up to `plinth`, with what `open` puts in it. */
export function churchWall(w: CladWall, low: number, plinth: number, top: number, c: ChurchLook, open?: (w: CladWall) => void) {
    open?.(w);
    if (plinth > low) w.plain(0, w.len, low, plinth, c.plinth);
    w.plain(0, w.len, Math.max(low, plinth), top, c.render);
    w.done();
}

/** A box's walls (s is +v, e is +u), each with what `open` puts in it; `skip`: sides that stand against another part. */
export function churchWalls(m: MeshBuilder, f: LocalFrame, b: ChurchBox, low: number, plinth: number, top: number, c: ChurchLook, open: ChurchSides = {}, skip = '') {
    const { front: s, right: e, back: n, left: w } = blockWalls(m, f, b.u0, b.u1, b.v1, b.v0);
    for (const [k, wall] of Object.entries({ s, e, n, w }) as ['n' | 'e' | 's' | 'w', CladWall][]) if (!skip.includes(k)) churchWall(wall, low, plinth, top, c, open[k]);
}

/** A round-arched window at `a`, `h` high up to where its arch begins; with `louvres` slats instead of glass, for the bells. */
export function churchWindow(w: CladWall, a: number, sill: number, wd: number, h: number, c: ChurchLook, louvres = false) {
    archWindow(w, a, sill, wd, h, {
        casing: c.trim, sash: louvres ? c.louvre : c.sash, sashes: louvres ? 1 : 2, grid: [1, Math.max(1, louvres ? Math.round(h / 0.29) : Math.round(h / 0.55) - 1)], recess: 0.2, transom: null,
    }, c.trim, louvres ? c.louvre : c.glass);
}

/** `n` of them evenly along a wall, or along a stretch of it. */
export function churchWindows(w: CladWall, n: number, sill: number, wd: number, h: number, c: ChurchLook, from = 0, to = w.len) {
    for (let i = 0; i < n; i++) churchWindow(w, from + ((to - from) * (i + 0.5)) / n, sill, wd, h, c);
}

/** A round window. */
export function roundWindow(w: CladWall, a: number, y: number, r: number, c: ChurchLook) {
    wallFan(w, a, y, r + 0.15, 0, Math.PI * 2, 0.03, c.trim, 20);
    wallFan(w, a, y, r, 0, Math.PI * 2, 0.06, c.glass, 20);
    for (const [x, z] of [[r, 0.03], [0.03, r]]) w.block(a - x, a + x, y - z, y + z, 0.05, 0.08, c.sash);
}

/** Double doors with steps up from the ground at `gy`, under a round fanlight unless `plain`; `main`: the way in (see DoorOptions). */
export function churchDoor(w: CladWall, a: number, gy: number, sill: number, wd: number, h: number, c: ChurchLook, o: { main?: boolean; plain?: boolean; single?: boolean } = {}) {
    w.door(a, sill, wd, h, { colour: c.door, casing: c.trim, casingW: 0.18, double: !o.single, crown: !!o.plain, main: o.main });
    if (sill > gy + 0.05) steps(w, a - wd / 2 - 0.5, a + wd / 2 + 0.5, gy, sill, c.stone, 0.6);
    if (o.plain) return;
    wallFan(w, a, sill + h, wd / 2 + 0.15, 0, Math.PI, 0.03, c.trim, 14);
    wallFan(w, a, sill + h, wd / 2 - 0.02, 0, Math.PI, 0.05, c.glass, 14);
}

/** The roof over a box, its ridge along u: `hips` as hipRoof's (0: a gable, with its wall drawn here). Heights over the wall lines. */
export function churchRoof(m: MeshBuilder, f: LocalFrame, b: ChurchBox, eave: number, ridge: number, hips: readonly [number, number], c: ChurchLook, over = 0.5) {
    const v = (b.v0 + b.v1) / 2, W = (b.v1 - b.v0) / 2, g = f.sub(0, v, 0);
    hipRoof(m, g, { u0: b.u0, u1: b.u1, W, eave, ridge, over, colour: c.roof, under: c.under, fascia: c.trim, hips });
    for (const [i, u, d] of [[0, b.u0, -1], [1, b.u1, 1]] as const) if (hips[i] === 0) {
        new CladWall(m, f, u, v + d * W, 0, -d, d, 0, 2 * W).tri([0, eave], [2 * W, eave], [W, ridge - 0.1], c.render);
    }
}

/** A chancel end of `n` flat sides round half a circle of radius `r` about (u, v), towards `d` (1: +u, -1: -u), under half a cone. `open` puts something in each wall. */
export function chancelEnd(m: MeshBuilder, f: LocalFrame, u: number, v: number, r: number, d: 1 | -1, n: number, low: number, plinth: number, eave: number, ridge: number, c: ChurchLook, open?: (w: CladWall, i: number) => void, over = 0.4) {
    const at = (i: number, q: number): UV => { const t = -Math.PI / 2 + (i / n) * Math.PI; return [u + d * Math.cos(t) * q, v + d * Math.sin(t) * q]; };
    const R = r + over, ye = eave - ((ridge - eave) * over) / r;
    for (let i = 0; i < n; i++) {
        // from left to right as seen from outside
        const a = at(i + 1, r), b = at(i, r), L = Math.hypot(b[0] - a[0], b[1] - a[1]), tu = (b[0] - a[0]) / L, tv = (b[1] - a[1]) / L;
        churchWall(new CladWall(m, f, a[0], a[1], tu, tv, -tv, tu, L), low, plinth, eave, c, open && ((w) => open(w, i)));
        const p = at(i + 1, R), q = at(i, R), up = f.N(-tv * (ridge - eave), tu * (ridge - eave), r);
        m.tri(f.P(...p, ye), f.P(...q, ye), f.P(u, v, ridge), c.roof, up);
        m.quad(f.P(...p, ye - 0.24), f.P(...q, ye - 0.24), f.P(...q, ye), f.P(...p, ye), c.trim, f.N(-tv, tu, 0));
        m.quad(f.P(...q, ye - 0.2), f.P(...p, ye - 0.2), f.P(...a, ye - 0.2), f.P(...b, ye - 0.2), c.under, [0, -1, 0]);
    }
}

// ---- a tower's top, piece upon piece. `n`: how many sides; `half`: from its middle to the middle of a side, the first of which faces +u

/** A body of `n` sides through `profile`, from the bottom up: [half, y]. A half of 0 closes it in a point. */
export function manySided(m: MeshBuilder, f: LocalFrame, u: number, v: number, n: number, profile: readonly UV[], col: Color) {
    const k = 1 / Math.cos(Math.PI / n);
    lathe(m, f.sub(u, v, -Math.PI / n), 0, 0, profile.map(([h, y]): UV => [h * k, y]), col, n);
}

/** Its walls one by one, each from left to right as seen from outside. */
export function sideWalls(m: MeshBuilder, f: LocalFrame, u: number, v: number, n: number, half: number): CladWall[] {
    const s = half * Math.tan(Math.PI / n);
    return Array.from({ length: n }, (_, i) => {
        const t = (i / n) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t);
        return new CladWall(m, f, u + c * half - q * s, v + q * half + c * s, q, -c, c, q, 2 * s);
    });
}

/** A hood's curve from [half, y] to [half, y], hanging in between (`hang` 0: straight, 1: much). */
export function hoodCurve([h0, y0]: UV, [h1, y1]: UV, hang = 0.4, steps = 5): UV[] {
    return Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, e = t + hang * t * (1 - t); return [h0 + (h1 - h0) * e, y0 + (y1 - y0) * t]; });
}

/** A cornice round a box's walls, `out` out, from y0 to y1. */
export const cornice = (m: MeshBuilder, f: LocalFrame, b: ChurchBox, y0: number, y1: number, out: number, c: ChurchLook) => frameBox(m, f, b.u0 - out, b.u1 + out, b.v0 - out, b.v1 + out, y0, y1, c.trim);

/** A clock's face on a wall, its hands at `hour`. */
export function clockFace(w: CladWall, a: number, y: number, r: number, c: ChurchLook, hour = 10.15, out = 0.04) {
    wallFan(w, a, y, r, 0, Math.PI * 2, out, c.gold, 22);
    wallFan(w, a, y, r * 0.89, 0, Math.PI * 2, out + 0.02, c.clock, 22);
    const hand = (turn: number, l: number, t: number) => {
        const s = Math.sin(turn * Math.PI * 2), k = Math.cos(turn * Math.PI * 2), at = (p: number, q: number) => w.at(a + s * p + k * q, y + k * p - s * q, out + 0.04);
        w.m.quad(at(-0.1 * r, t), at(-0.1 * r, -t), at(l, -t * 0.5), at(l, t * 0.5), c.gold, w.n);
    };
    hand((hour % 12) / 12, r * 0.5, r * 0.06);
    hand(hour % 1, r * 0.76, r * 0.045);
}

/** A balustrade round a box, `inset` in from its edge. */
export function balustrade(m: MeshBuilder, f: LocalFrame, b: ChurchBox, y: number, h: number, c: ChurchLook, inset = 0.15) {
    const { u0, u1, v0, v1 } = b, e = inset;
    const row = (p: UV, q: UV) => {
        const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.45));
        for (let i = 0; i < n; i++) { const t = i / n, u = p[0] + (q[0] - p[0]) * t, v = p[1] + (q[1] - p[1]) * t, w = i ? 0.06 : 0.13; frameBox(m, f, u - w, u + w, v - w, v + w, y, y + h - 0.12, c.trim, { top: false, under: false }); }
    };
    const ring: UV[] = [[u0 + e, v0 + e], [u1 - e, v0 + e], [u1 - e, v1 - e], [u0 + e, v1 - e]];
    ring.forEach((p, i) => row(p, ring[(i + 1) % 4]!));
    for (const [a, z] of [[v0, v0 + 2 * e], [v1 - 2 * e, v1]] as const) frameBox(m, f, u0, u1, a, z, y + h - 0.13, y + h, c.trim);
    for (const [a, z] of [[u0, u0 + 2 * e], [u1 - 2 * e, u1]] as const) frameBox(m, f, a, z, v0 + 2 * e, v1 - 2 * e, y + h - 0.13, y + h, c.trim);
}

/** The gilded ball at y and the cross on it, up to `top`, its arms along v. */
export function ballAndCross(m: MeshBuilder, f: LocalFrame, u: number, v: number, y: number, top: number, c: ChurchLook, r = 0.24) {
    const h = top - y - 2 * r, t = 0.05, arm = Math.min(0.55, h * 0.32), bar = top - h * 0.36;
    lathe(m, f, u, v, [[0.001, y], [r * 0.8, y + r * 0.4], [r, y + r], [r * 0.8, y + r * 1.6], [0, y + 2 * r]], c.gold, 8);
    frameBox(m, f, u - t, u + t, v - t, v + t, y + 2 * r - 0.05, top, c.gold);
    frameBox(m, f, u - t, u + t, v - arm, v + arm, bar - t, bar + t, c.gold);
}
