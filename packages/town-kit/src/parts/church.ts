// What the villages' churches share: rendered walls on a plinth with tall round-arched windows, a roof hipped at the
// chancel or not, a rounded chancel end, the door under its fanlight, and the pieces a tower's top is stacked of: hoods,
// lanterns of any number of sides, gables, a spire, clock faces, a balustrade, the ball and the cross. Each church says
// where and how high (from the map and Lantmäteriet's laser), and what it was seen to have. First made for Virestad's.
// Stenbrohult's (town/sites/stenbrohult) is older and draws its own: its `wall`, `opening`, flared roof, lantern, clocks and
// cross could be `churchWalls`, `churchWindow`, `manySided`, `clockFace` and `ballAndCross`.
import { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import { FacadeStyle } from '../facade.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { CladWall } from './clad-wall.ts';
import { hipRoof } from './hip-roof.ts';
import { lathe, type UV } from './lathe.ts';
import { blockWalls } from './shop-house.ts';
import { steps } from './steps.ts';
import { wallFan } from './wall-fan.ts';

/** A part of a church in its own frame: u along the nave, v across it. */
export type ChurchBox = { u0: number; u1: number; v0: number; v1: number };

type Colours ='render' | 'plinth' | 'trim' | 'sash' | 'glass' | 'louvre' | 'roof' | 'under' | 'stone' | 'door' | 'gold' | 'clock';
/** A church's colours; `churchLook({...})` for one with some of its own. `courses`: walls of shingles or boards laid so high (m) instead of render. */
export type ChurchLook = Record<Colours, Color> & { courses?: number };
const LOOK = {
    render: '#f1f0ea', plinth: '#8e8c86', trim: '#e6e4dc', sash: '#f4f3ef', glass: '#2c3640', louvre: '#8d9091', roof: '#5f8a76', under: '#d9d7cf',
    stone: '#9a978f', door: '#6b4b33', gold: '#c9a227', clock: '#1d1f22',
};
export const churchLook = ({ courses, ...own }: Partial<Record<Colours, string>> & { courses?: number } = {}): ChurchLook =>
    ({ ...Object.fromEntries(Object.entries({ ...LOOK, ...own }).map(([k, c]) => [k, new Color(c)])) as Record<Colours, Color>, courses });

export type ChurchSides = Partial<Record<'n' | 'e' | 's' | 'w', (w: CladWall) => void>>;

const surface = (w: CladWall, a0: number, a1: number, y0: number, y1: number, c: ChurchLook) => (c.courses ? w.panels(a0, a1, y0, y1, c.render, 400, c.courses) : w.plain(a0, a1, y0, y1, c.render));

/** One wall from `low` to `top`, rendered over a plinth up to `plinth`, with what `open` puts in it. */
export function churchWall(w: CladWall, low: number, plinth: number, top: number, c: ChurchLook, open?: (w: CladWall) => void) {
    open?.(w);
    if (plinth > low) w.plain(0, w.len, low, plinth, c.plinth);
    surface(w, 0, w.len, Math.max(low, plinth), top, c);
    w.done();
}

/** A box's walls (s is +v, e is +u), each with what `open` puts in it; `skip`: sides that stand against another part. */
export function churchWalls(m: MeshBuilder, f: LocalFrame, b: ChurchBox, low: number, plinth: number, top: number, c: ChurchLook, open: ChurchSides = {}, skip = '') {
    const { front: s, right: e, back: n, left: w } = blockWalls(m, f, b.u0, b.u1, b.v1, b.v0);
    for (const [k, wall] of Object.entries({ s, e, n, w }) as ['n' | 'e' | 's' | 'w', CladWall][]) if (!skip.includes(k)) churchWall(wall, low, plinth, top, c, open[k]);
}

/** The head of an arch on a wall: half an ellipse over a chord `wd` wide at y, `rise` high (`wd / 2`: round). */
export function archHead(w: CladWall, a: number, y: number, wd: number, rise: number, out: number, col: Color, n = 10) {
    const at = (i: number) => { const t = (i / n) * Math.PI; return w.at(a + (Math.cos(t) * wd) / 2, y + Math.sin(t) * rise, out); };
    for (let i = 0; i < n; i++) w.m.tri(w.at(a, y, out), at(i), at(i + 1), col, w.n);
}

/** An opening with an arched head, `h` high up to where the arch begins: what fills it is drawn to the top of the arch, and the wall comes down round the head. */
function archedOpening(w: CladWall, a: number, y: number, wd: number, h: number, rise: number, deep: number, c: ChurchLook) {
    const n = 12, top = y + h + rise, at = (i: number): UV => { const t = (i / n) * Math.PI; return [a + (Math.cos(t) * wd) / 2, y + h + Math.sin(t) * rise]; };
    for (let i = 0; i < n; i++) {
        const p = at(i), q = at(i + 1), side = a + (i < n / 2 ? wd / 2 : -wd / 2), up = w.f.N(w.tu * (a - (p[0] + q[0]) / 2), w.tv * (a - (p[0] + q[0]) / 2), -rise * 0.7);
        w.tri(p, q, [side, top], c.render);
        w.m.quad(w.at(...p, 0), w.at(...q, 0), w.at(...q, -deep), w.at(...p, -deep), c.trim, up);
        // the moulding round it
        const k = (r: UV): UV => [a + (r[0] - a) * (1 + 0.2 / wd), y + h + (r[1] - y - h) * (1 + 0.1 / rise)];
        w.m.quad(w.at(...p, 0.02), w.at(...q, 0.02), w.at(...k(q), 0.02), w.at(...k(p), 0.02), c.trim, w.n);
    }
    w.tri([a, top], [a + wd / 2, top], at(n / 2 - 1), c.render); w.tri([a, top], [a - wd / 2, top], at(n / 2 + 1), c.render);
}

/** How an arched window is: `rise`: of its arch (round when left out); `louvres`: slats instead of glass, for the bells; `panes`: how high each pane is. */
export type ArchedWindow = { rise?: number; louvres?: boolean; panes?: number };

/** An arched window at `a`, `h` high up to where its arch begins, two casements with small panes. */
export function churchWindow(w: CladWall, a: number, sill: number, wd: number, h: number, c: ChurchLook, o: ArchedWindow = {}) {
    const rise = o.rise ?? wd / 2, H = h + rise, deep = 0.24;
    if (o.louvres) {
        w.holes.push([a - wd / 2, a + wd / 2, sill, sill + H]);
        w.reveal(a - wd / 2, a + wd / 2, sill, sill + H, deep, c.trim);
        w.rect(a - wd / 2, a + wd / 2, sill, sill + H, -deep, c.louvre.clone().multiplyScalar(0.7));
        for (let y = sill + 0.05; y < sill + H - 0.05; y += 0.24) w.block(a - wd / 2, a + wd / 2, y, y + 0.15, -deep, -deep + 0.07, c.louvre);
    } else w.window(a, sill, wd, H, { casing: c.trim, casingW: 0.001, crown: false, sash: c.sash, sashes: 2, grid: [2, Math.max(2, Math.round(H / (o.panes ?? 0.5)))], recess: deep, transom: h / H });
    archedOpening(w, a, sill, wd, h, rise, deep, c);
    for (const d of [-1, 1]) w.rect(a + d * (wd / 2 + 0.05) - 0.05, a + d * (wd / 2 + 0.05) + 0.05, sill, sill + h, 0.02, c.trim);
}

/** `n` of them evenly along a wall, or along a stretch of it. */
export function churchWindows(w: CladWall, n: number, sill: number, wd: number, h: number, c: ChurchLook, o: ArchedWindow = {}, from = 0, to = w.len) {
    for (let i = 0; i < n; i++) churchWindow(w, from + ((to - from) * (i + 0.5)) / n, sill, wd, h, c, o);
}

/** A round window. */
export function roundWindow(w: CladWall, a: number, y: number, r: number, c: ChurchLook) {
    wallFan(w, a, y, r + 0.15, 0, Math.PI * 2, 0.03, c.trim, 20);
    wallFan(w, a, y, r, 0, Math.PI * 2, 0.06, c.glass, 20);
    for (let i = 0; i < 3; i++) {
        const t = (i / 3) * Math.PI + Math.PI / 6, x = Math.cos(t), z = Math.sin(t), at = (p: number, q: number) => w.at(a + x * p - z * q, y + z * p + x * q, 0.075);
        w.m.quad(at(-r, -0.025), at(r, -0.025), at(r, 0.025), at(-r, 0.025), c.sash, w.n);
    }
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
    hipRoof(m, g, { u0: b.u0, u1: b.u1, W, eave, ridge, over, colour: c.roof, under: c.under, fascia: c.trim, hips, cover: FacadeStyle.Sheet });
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
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, run = Math.hypot(R, ridge - ye), S = FacadeStyle.Sheet;
        m.tri(f.P(...p, ye), f.P(...q, ye), f.P(u, v, ridge), c.roof, up, [-l, 0, run, 0, S, 0, 0, 0.5], [l, 0, run, 0, S, 0, 0, 0.5], [0, run, run, 0, S, 0, 0, 0.5]);
        m.quad(f.P(...p, ye - 0.24), f.P(...q, ye - 0.24), f.P(...q, ye), f.P(...p, ye), c.trim, f.N(-tv, tu, 0));
        m.quad(f.P(...q, ye - 0.2), f.P(...p, ye - 0.2), f.P(...a, ye - 0.2), f.P(...b, ye - 0.2), c.under, [0, -1, 0]);
    }
}

/** A part that stands `out` before a wall round a door, `wd` wide, under a gable: a pediment, or a steep one. Its roof runs `back` into what is behind. `open` puts the door in it. */
export function gabledPorch(m: MeshBuilder, w: CladWall, a: number, wd: number, low: number, plinth: number, eave: number, ridge: number, out: number, back: number, c: ChurchLook, open: (w: CladWall) => void) {
    const f = w.f, U = (x: number, o: number): UV => [w.ou + w.tu * x + w.nu * o, w.ov + w.tv * x + w.nv * o], a0 = a - wd / 2, a1 = a + wd / 2;
    const front = new CladWall(m, f, ...U(a0, out), w.tu, w.tv, w.nu, w.nv, wd);
    churchWall(front, low, plinth, eave, c, open);
    churchWall(new CladWall(m, f, ...U(a0, 0), w.nu, w.nv, -w.tu, -w.tv, out), low, plinth, eave, c);
    churchWall(new CladWall(m, f, ...U(a1, out), -w.nu, -w.nv, w.tu, w.tv, out), low, plinth, eave, c);
    front.tri([0, eave], [wd, eave], [wd / 2, ridge], c.render);
    // the band under the gable, the boards up its slopes and the roof on them
    front.block(-0.12, wd + 0.12, eave - 0.3, eave, -out - 0.02, 0.14, c.trim);
    const k = (ridge - eave) / (wd / 2), o = 0.22, F = out + 0.2, P = (x: number, y: number, z: number) => w.at(x, y, z), n = (d: number) => f.N(w.tu * d * k, w.tv * d * k, 1);
    for (const d of [-1, 1]) {
        const x = a + d * (wd / 2 + o), y = eave - o * k + 0.12, top = ridge + 0.12, face = w.n;
        const run = Math.hypot(wd / 2 + o, top - y), S = FacadeStyle.Sheet, L = F + back;
        m.quad(P(x, y, F), P(x, y, -back), P(a, top, -back), P(a, top, F), c.roof, n(d), [0, 0, run, 0, S, 0, 0, 0.5], [L, 0, run, 0, S, 0, 0, 0.5], [L, run, run, 0, S, 0, 0, 0.5], [0, run, run, 0, S, 0, 0, 0.5]);
        m.quad(P(x, y - 0.26, F), P(a, top - 0.3, F), P(a, top, F), P(x, y, F), c.trim, face);
        m.quad(P(x, y - 0.26, F), P(a, top - 0.3, F), P(a, top - 0.3, 0), P(x, y - 0.26, 0), c.under, [0, -1, 0]);
    }
}

// ---- a tower's top, piece upon piece. `n`: how many sides; `half`: from its middle to the middle of a side, the first of which faces +u

/** A body of `n` sides through `profile`, from the bottom up: [half, y]. A half of 0 closes it in a point. `cover`: FacadeStyle.Sheet for a roof. */
export function manySided(m: MeshBuilder, f: LocalFrame, u: number, v: number, n: number, profile: readonly UV[], col: Color, cover = 0) {
    const k = 1 / Math.cos(Math.PI / n);
    lathe(m, f.sub(u, v, -Math.PI / n), 0, 0, profile.map(([h, y]): UV => [h * k, y]), col, n, cover);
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

/** A clock standing on a hood, or rising over the eaves, in a round hub `deep` back from its face; `w`: the plane of its face, from sideWalls or a wall. `arched`: only over y, as a gable with a round head. */
export function clockDormer(w: CladWall, a: number, y: number, r: number, deep: number, hub: Color, c: ChurchLook, o: { arched?: boolean; hour?: number } = {}) {
    const from = o.arched ? 0 : -Math.PI / 2, n = o.arched ? 10 : 20, to = o.arched ? Math.PI : Math.PI * 1.5;
    const at = (i: number, out: number) => { const t = from + ((to - from) * i) / n; return w.at(a + Math.cos(t) * r, y + Math.sin(t) * r, out); };
    for (let i = 0; i < n; i++) {
        const t = from + ((to - from) * (i + 0.5)) / n;
        w.m.quad(at(i, 0), at(i + 1, 0), at(i + 1, -deep), at(i, -deep), o.arched ? c.roof : hub, w.f.N(w.tu * Math.cos(t), w.tv * Math.cos(t), Math.sin(t)));
        w.m.tri(w.at(a, y, 0), at(i, 0), at(i + 1, 0), hub, w.n);
    }
    clockFace(w, a, y, r * (o.arched ? 0.66 : 0.86), c, o.hour);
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
