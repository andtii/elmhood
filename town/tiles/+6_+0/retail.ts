// What Handelsplatsen's shop buildings are put together from: gabled fronts, their roofs, the
// pitched porches over the entrances, glass entrances, doors, and the canopy along the fronts.
// Everything is in the building's own frame: u along the front, v out from it, y over its floor.
import { Color } from 'three';
import { CladWall, MeshBuilder, frameBox, glaze, type GenBuilding, type LocalFrame, type Site, type V3 } from '@elmhood/town-kit';

// each surface its own colour object: CladWall remembers what a wall is made of by it
export const PLINTH = new Color('#b3b0a8'), TRIM = new Color('#dcdcd8'), STEEL = new Color('#9aa0a3'), DARK = new Color('#2b2e31'), DOOR = new Color('#565d63'), SASH = new Color('#e9e8e4'), FRAME = new Color('#4a4f54');
const SOFFIT = new Color('#8d9194'), POST = new Color('#8f9699'), CANOPY = new Color('#b9bdbf'), UNDER = new Color('#7d8386');

/** What a gabled front is made of. */
export type Skin = { panel: Color; ribbed: Color; roof: Color; seam: Color };
/** A gable of a front: from a0 to a1, its ridge at `peak`, the eaves and the ridge this high, and the height of the ground in front of it. */
export type Gable = { a0: number; a1: number; peak: number; eave: number; top: number; floor: number };

/** How high the ground is over the frame's floor at (u, v). */
export function groundIn(s: Site, f: LocalFrame, floor: number) {
    return (u: number, v: number) => {
        const p = f.P(u, v, 0), dx = p[0] - s.f.cx, dz = p[2] - s.f.cz;
        return s.ground(dx * s.f.c + dz * s.f.s, -dx * s.f.s + dz * s.f.c) + s.g.base - floor;
    };
}

/** The same gable seen from behind, along a wall that starts at u = `e` and runs the other way. */
export const flip = (g: Gable, e: number, floor: number): Gable => ({ ...g, a0: e - g.a1, a1: e - g.a0, peak: e - g.peak, floor });

/** A gable's wall: a concrete foot, ribbed metal as high as the canopy (`ribs`), smooth panels over it. */
export function gableWall(w: CladWall, g: Gable, skin: Skin, ribs: boolean) {
    const y0 = g.floor + 0.8, y1 = ribs ? g.floor + 3.3 : y0;
    w.plain(g.a0, g.a1, g.floor - 2, y0, PLINTH);
    if (ribs) w.metal(g.a0, g.a1, y0, y1, skin.ribbed);
    w.panels(g.a0, g.a1, y1, g.eave, skin.panel, 6, 1.1);
    w.tri([g.a0, g.eave], [g.a1, g.eave], [g.peak, g.top], skin.panel);
}

/** A gable's roof: two slopes from the front to the back, with white boards along both gables. */
export function gableRoofs(m: MeshBuilder, f: LocalFrame, g: Gable, skin: Skin, back: number, first: boolean, last: boolean) {
    const over = 0.45, v0 = over, v1 = -back - over, lift = 0.16;
    for (const s of [-1, 1] as const) {
        const end = s < 0 ? g.a0 : g.a1, k = (g.top - g.eave) / Math.abs(g.peak - end), out = (s < 0 ? first : last) ? 0.5 : 0;
        const e = end + s * out, ye = g.eave + lift - out * k, yp = g.top + lift;
        m.quad(f.P(g.peak, v0, yp), f.P(g.peak, v1, yp), f.P(e, v1, ye), f.P(e, v0, ye), skin.roof, f.N(s * k, 0, 1));
        for (let t = 0.07; t < 1; t += 0.07) {
            const u = g.peak + (e - g.peak) * t, y = yp + (ye - yp) * t;
            m.quad(f.P(u, v0, y + 0.045), f.P(u, v1, y + 0.045), f.P(u, v1, y - 0.01), f.P(u, v0, y - 0.01), skin.seam, f.N(s, 0, 0.2));
        }
        for (const [v, d] of [[v0, 1], [v1, -1]] as const) {
            m.quad(f.P(g.peak, v, yp + 0.04), f.P(e, v, ye + 0.04), f.P(e, v, ye - 0.36), f.P(g.peak, v, yp - 0.36), TRIM, f.N(0, d, 0));
            m.quad(f.P(g.peak, v, yp - 0.2), f.P(e, v, ye - 0.2), f.P(e, v - d * over, ye - 0.2), f.P(g.peak, v - d * over, yp - 0.2), TRIM, [0, -1, 0]);
        }
        if (out) {
            frameBox(m, f, Math.min(e, e + s * 0.14), Math.max(e, e + s * 0.14), v1, v0, ye - 0.16, ye + 0.02, TRIM);
            m.quad(f.P(e, v0, ye - 0.1), f.P(e, v1, ye - 0.1), f.P(end, v1, ye - 0.1), f.P(end, v0, ye - 0.1), TRIM, [0, -1, 0]);
        }
    }
    frameBox(m, f, g.peak - 0.2, g.peak + 0.2, v1, v0, g.top + lift - 0.02, g.top + lift + 0.06, skin.seam);
}

/** The pitched porch over an entrance: its gable over the canopy's edge, its roof back to the wall. */
export function porch(m: MeshBuilder, f: LocalFrame, u: number, width: number, floor: number, front: Color, roof: Color) {
    const h = width / 2, v1 = 5.7, y0 = floor + 3.3, y1 = y0 + width * 0.27, t = 0.12, o = 0.35, k = (y1 - y0) / h;
    for (const d of [-1, 1]) {
        const ue = u + d * (h + o), ye = y0 - o * k + t;
        m.quad(f.P(u, 0, y1 + t), f.P(u, v1 + 0.2, y1 + t), f.P(ue, v1 + 0.2, ye), f.P(ue, 0, ye), roof, f.N(d * k, 0, 1));
        m.quad(f.P(u, 0, y1), f.P(u, v1 + 0.2, y1), f.P(ue, v1 + 0.2, ye - t), f.P(ue, 0, ye - t), SOFFIT, f.N(0, 0, -1));
        m.quad(f.P(u, v1 + 0.2, y1 + t + 0.03), f.P(ue, v1 + 0.2, ye + 0.03), f.P(ue, v1 + 0.2, ye - 0.24), f.P(u, v1 + 0.2, y1 - 0.14), TRIM, f.N(0, 1, 0));
        m.quad(f.P(ue, 0, ye), f.P(ue, v1 + 0.2, ye), f.P(ue, v1 + 0.2, ye - 0.16), f.P(ue, 0, ye - 0.16), TRIM, f.N(d, 0, 0));
    }
    const w = new CladWall(m, f, u - h, v1, 1, 0, 0, 1, width);
    w.metal(0, width, y0 - 0.35, y0, front);
    w.done();
    w.tri([0, y0], [width, y0], [h, y1], front);
    m.quad(f.P(u - h, 0, y0 - 0.02), f.P(u + h, 0, y0 - 0.02), f.P(u + h, v1, y0 - 0.02), f.P(u - h, v1, y0 - 0.02), SOFFIT, [0, -1, 0]);
    return w;
}

/** A shop's glass entrance: panes on both sides of a pair of glazed doors. */
export function entrance(w: CladWall, a: number, wd: number, y: number, top = 2.8) {
    const dw = 2.2, side = (wd - dw) / 2;
    for (const d of [-1, 1]) glaze(w, a + d * (dw / 2 + side / 2), y, side - 0.08, top, { frame: FRAME, cols: 2, rows: 1, fw: 0.08, depth: 0.14 });
    w.door(a, y, dw, top - 0.45, { colour: FRAME, casing: FRAME, casingW: 0.06, double: true, glazed: 0.9, fanlight: 0.4, sash: FRAME, crown: false });
}

/** A white-framed window, and a plain grey steel door. */
export const pane = (w: CladWall, a: number, y: number, wd = 1, h = 1.2) => glaze(w, a, y, wd, h, { frame: SASH, cols: Math.max(1, Math.round(wd / 1.6)), fw: 0.09 });
export const steelDoor = (w: CladWall, a: number, y: number, double = false) => w.door(a, y, double ? 1.8 : 1, 2.15, { colour: DOOR, casing: DOOR, casingW: 0.06, double, crown: false });

/** A stretch of canopy: a flat metal roof on two rows of posts. */
export type Canopy = { u0: number; u1: number; v0: number; v1: number; y: number; posts: number[] };

/** What of a canopy is solid: its posts and its roof. */
export function canopyFrame(m: MeshBuilder, f: LocalFrame, c: Canopy) {
    frameBox(m, f, c.u0, c.u1, c.v0, c.v1, c.y + 0.16, c.y + 0.28, CANOPY);
    for (const u of c.posts) for (const v of [c.v0 + 0.2, c.v1 - 0.2]) frameBox(m, f, u - 0.07, u + 0.07, v - 0.07, v + 0.07, c.y - 4.2, c.y, POST);
}

/** All of a canopy: the frame, its edges, and the corrugated sheet under it. */
export function canopy(m: MeshBuilder, f: LocalFrame, c: Canopy, edge = CANOPY) {
    canopyFrame(m, f, c);
    for (const v of [c.v0, c.v1 - 0.06]) frameBox(m, f, c.u0, c.u1, v, v + 0.06, c.y, c.y + 0.3, edge);
    for (const u of [c.u0, c.u1 - 0.06]) frameBox(m, f, u, u + 0.06, c.v0, c.v1, c.y, c.y + 0.3, edge);
    for (let u = c.u0 + 0.6; u < c.u1; u += 0.6) frameBox(m, f, u - 0.1, u + 0.1, c.v0 + 0.06, c.v1 - 0.06, c.y + 0.12, c.y + 0.18, UNDER);
    for (const u of c.posts) frameBox(m, f, u - 0.06, u + 0.06, c.v0, c.v1, c.y, c.y + 0.14, POST);
}

/** Posts every `step` or so from u0 to u1, none within 1.8 m of a door at `doors`. */
export function postsAlong(u0: number, u1: number, step: number, doors: readonly number[] = []): number[] {
    const n = Math.max(1, Math.round((u1 - u0) / step));
    return Array.from({ length: n + 1 }, (_, i) => u0 + ((u1 - u0) * i) / n).map((u) => (doors.some((d) => Math.abs(d - u) < 1.8) ? u + 2.4 : u));
}

/** A building's block and the canopies before it: what you bump into. */
export function blockAndCanopies(gen: GenBuilding, f: LocalFrame, canopies: readonly Canopy[]) {
    const m = new MeshBuilder(), r = gen.footprint, y0 = gen.base - 2.5, y1 = gen.base + gen.height;
    let area = 0;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const side = Math.sign(area) || 1;
    for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        m.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], DARK, [(q[1] - p[1]) * side, 0, (p[0] - q[0]) * side]);
    }
    for (const c of canopies) canopyFrame(m, f, c);
    return m.trimesh();
}

/** The two ends of a sign on a wall, for Signs.add. */
export const face = (w: CladWall, a: number, y: number, wd: number, out = 0.08): [V3, V3] => [w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out)];
