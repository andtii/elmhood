// Göteryds kyrka (OSM w1192365341): J. E. Söderlund's church of 1856-58, white render under dark sheet, its tower at the
// southern end. Windows in pairs under round arches, a green door in a steep gable before the middle of each long side; the
// tower has a gable with a clock on every side, a gilded cross on each, and in their midst a white lantern of eight sides
// under a green copper spire. Built of the kit's church parts. The plan and the heights are measured, the rest was seen in
// photos (refs.md).
import { Color } from 'three';
import {
    CladWall, FacadeStyle, LocalFrame, MeshBuilder, ballAndCross, chancelEnd, churchDoor, churchLook, churchRoof, churchWalls, churchWindow, clockFace, downpipe, frameBox,
    gabledPorch, groundIn, manySided, roundWindow, type FacadeVertex, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { BAND, CHOIR, CHOIR_EAVE, CHOIR_RIDGE, CHURCH, CORNER, CORNICE, EAVE, LANTERN, NAVE, PORCH, RIDGE, SPIRE, TIP, TOP, TOWER } from './church.ts';

const C = churchLook({ render: '#f3f3f0', plinth: '#a3a19b', trim: '#e9e9e5', sash: '#c9cbc8', glass: '#2b3232', louvre: '#3f6b46', roof: '#4a4e53', under: '#e2e1dc', door: '#2f6d49', gold: '#d3a42a', clock: '#1b1c1e' });
const PIPE = new Color('#2c2e30'), COPPER = new Color('#5f8a78'), SHEET = new Color('#4b534f'), LINE = new Color('#d3d3ce'), TABLET = new Color('#1c1f24');

/** `ground(u, v)`: the ground's height above the base, in the church's frame. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (u: number, v: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), N = NAVE, T = TOWER, Y = (y: number) => y - g.base;
    const eave = Y(EAVE), gy = ground(0, N.v1 + 1), pl = gy + 0.3, sill = gy + 1.2;
    // where on a wall a place in the church's frame is, and the ground before it
    const on = (w: CladWall, u: number, v: number) => (u - w.ou) * w.tu + (v - w.ov) * w.tv;
    const by = (w: CladWall, a: number) => ground(w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv);

    // half a ring on a wall: the moulding over an arch
    const ring = (w: CladWall, a: number, y: number, r0: number, r1: number, out: number, col: Color) => {
        const at = (i: number, r: number) => w.at(a + Math.cos((i / 12) * Math.PI) * r, y + Math.sin((i / 12) * Math.PI) * r, out);
        for (let i = 0; i < 12; i++) m.quad(at(i, r0), at(i, r1), at(i + 1, r1), at(i + 1, r0), col, w.n);
    };
    // two narrow arched windows beside each other, in a round arch of their own
    const twin = (w: CladWall, a: number, y: number, h: number, wd = 0.72) => {
        const k = wd / 2 + 0.13, r = wd + 0.45;
        for (const d of [-1, 1]) churchWindow(w, a + d * k, y, wd, h, C, { panes: 0.5 });
        ring(w, a, y + h, r - 0.09, r, 0.03, LINE);
        for (const d of [-1, 1]) w.rect(a + d * (r - 0.045) - 0.045, a + d * (r - 0.045) + 0.045, y, y + h, 0.03, LINE);
        w.block(a - r - 0.05, a + r + 0.05, y - 0.12, y, 0, 0.12, PIPE);
    };
    // a door under two small lights in a round arch of three steps
    const portal = (w: CladWall, a: number, at: number, main: boolean) => {
        const s = Math.max(at + 0.16, pl - 0.1);
        churchDoor(w, a, at, s, 1.9, 2.7, C, { plain: true, main });
        twin(w, a, s + 3.05, 0.75, 0.62);
        for (const [r, out] of [[1.3, 0.05], [1.5, 0.08], [1.7, 0.11]] as const) {
            ring(w, a, s + 3.8, r - 0.06, r, out, LINE);
            for (const d of [-1, 1]) w.rect(a + d * (r - 0.03) - 0.03, a + d * (r - 0.03) + 0.03, pl, s + 3.8, out, LINE);
        }
    };
    // a corner's head over the eaves, under a low cap of sheet
    const head = (u: number, v: number, half: number, y0: number, y1: number) => {
        frameBox(m, f, u - half, u + half, v - half, v + half, y0, y1, C.render, { top: false });
        frameBox(m, f, u - half - 0.12, u + half + 0.12, v - half - 0.12, v + half + 0.12, y1, y1 + 0.18, C.trim);
        manySided(m, f, u, v, 4, [[half + 0.18, y1 + 0.18], [half + 0.18, y1 + 0.24], [0, y1 + 0.24 + half * 0.8]], SHEET, FacadeStyle.Sheet);
    };
    // a gilded cross on a small foot of sheet, its arms along u or v
    const cross = (u: number, v: number, y: number, along: boolean) => {
        const box = (a: number, y0: number, y1: number) => frameBox(m, f, u - (along ? a : 0.05), u + (along ? a : 0.05), v - (along ? 0.05 : a), v + (along ? 0.05 : a), y0, y1, C.gold);
        frameBox(m, f, u - 0.22, u + 0.22, v - 0.22, v + 0.22, y - 0.35, y + 0.18, SHEET);
        box(0.05, y + 0.18, y + 1.6); box(0.42, y + 1.05, y + 1.15);
    };

    // the nave's long sides: three pairs of windows, the door in its gable, three pairs
    const side = (w: CladWall) => {
        const v = w.nv > 0 ? N.v1 : N.v0, a = on(w, PORCH.u, v);
        for (const k of [6.5, 11.8, 17.1]) for (const d of [-1, 1]) twin(w, on(w, PORCH.u + d * k, v), sill, 3.2);
        for (const u of [PORCH.u - 3.6, PORCH.u + 3.6, N.u0 + 1.1, N.u1 - 1.6]) downpipe(w, on(w, u, v), by(w, on(w, u, v)), eave - 0.3, PIPE);
        w.block(0, w.len, eave - 0.55, eave - 0.3, 0, 0.12, C.trim);
        w.block(0, w.len, eave - 0.3, eave - 0.1, 0, 0.26, C.trim);
        gabledPorch(m, w, a, 5, low, pl, Y(PORCH.eave), Y(PORCH.ridge), 0.35, 4.4, { ...C, roof: SHEET }, (q) => portal(q, q.len / 2, by(w, a), false));
        for (const d of [-1, 1]) {
            w.block(a + d * 2.85 - 0.45, a + d * 2.85 + 0.45, pl, eave - 0.3, 0, 0.2, C.render);
            head(PORCH.u + d * 2.85, v + w.nv * 0.05, 0.42, eave - 0.3, eave + 0.45);
        }
        cross(PORCH.u, v + w.nv * 0.3, Y(PORCH.ridge) + 0.2, true);
    };
    const end = (w: CladWall) => { for (const v of [-7.1, 7.1]) twin(w, on(w, w.ou, v), sill, 3.2); };
    churchWalls(m, f, N, low, pl, eave, C, { s: side, n: side, e: end, w: end });
    churchRoof(m, f, N, eave, Y(RIDGE), [0, 0], C, 0.4);
    for (const u of [N.u0 + 0.35, N.u1 - 0.35]) for (const v of [N.v0 + 0.35, N.v1 - 0.35]) head(u, v, 0.5, eave - 0.2, eave + 0.6);
    cross(N.u0 + 0.1, 0, Y(RIDGE) + 0.1, false);

    // the choir, five sides round
    chancelEnd(m, f, CHOIR.u, 0, CHOIR.r, -1, 5, low, pl, Y(CHOIR_EAVE), Y(CHOIR_RIDGE), C, (w, i) => { if (i % 2) churchWindow(w, w.len / 2, sill, 0.9, 3, C, { panes: 0.5 }); });

    // the tower: a pair of windows or the door, a round window, a band of sheet, the bells, a clock in each gable
    const band = Y(BAND), corner = Y(CORNER), tip = Y(TIP), tu = (T.u0 + T.u1) / 2, half = (T.u1 - T.u0) / 2;
    const up = (w: CladWall, foot: boolean) => {
        const a = w.len / 2;
        if (foot) roundWindow(w, a, Y(143), 0.8, C);
        churchWindow(w, a, band + 0.5, 1.7, 3.9, C, { louvres: true });
        ring(w, a, band + 4.4, 1.2, 1.36, 0.08, PIPE);
        for (const d of [-1, 1]) {
            w.block(a + d * 1.3 - 0.22, a + d * 1.3 + 0.22, band + 4.25, band + 4.4, 0, 0.12, C.trim);
            // the corners stand out a little, the pipes run down beside them
            w.block(a + d * (half - 0.45) - 0.45, a + d * (half - 0.45) + 0.45, foot ? pl : eave, corner - 0.3, 0, 0.12, C.render);
            downpipe(w, a + d * (half - 1.05), foot ? by(w, a) : Y(RIDGE) - 1.5, corner - 0.1, PIPE);
        }
        w.block(-0.15, w.len + 0.15, band - 0.35, band - 0.12, 0, 0.2, C.trim);
        w.block(-0.2, w.len + 0.2, band - 0.12, band + 0.06, 0, 0.27, PIPE);
        w.tri([0, corner], [w.len, corner], [a, tip], C.render);
        clockFace(w, a, Y(155.25), 0.9, C, 10.2);
    };
    churchWalls(m, f, T, low, pl, corner, C, {
        s: (w) => { twin(w, w.len / 2, sill, 3.2); up(w, true); }, n: (w) => { twin(w, w.len / 2, sill, 3.2); up(w, true); }, w: (w) => up(w, false),
        e: (w) => { portal(w, w.len / 2, by(w, w.len / 2), true); w.block(w.len / 2 - 0.75, w.len / 2 + 0.75, Y(139.1), Y(139.6), 0, 0.05, TABLET); up(w, true); },
    });
    // its four gables' roofs, each from its tip in to the middle and down to the valleys
    const H = half + 0.28, k = (tip - corner) / half, top = tip + 0.18, foot = top - k * H, run = Math.hypot(H, top - foot);
    const fv = (a: number, y: number): FacadeVertex => [a, y, run, 0, FacadeStyle.Sheet, 0, 0, 0.5];
    for (const [du, dv] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
        const p = (o: number, s: number, y: number) => f.P(tu + du * o - dv * s, dv * o + du * s, y);
        for (const s of [-1, 1]) {
            m.tri(p(H, s * H, foot), p(H, 0, top), p(0, 0, top), SHEET, f.N(-dv * s * k, du * s * k, 1), fv(0, 0), fv(0, run), fv(H, run));
            m.quad(p(H, s * H, foot - 0.36), p(H, 0, top - 0.42), p(H, 0, top), p(H, s * H, foot), C.trim, f.N(du, dv, 0));
            m.quad(p(H, s * H, foot - 0.36), p(H, 0, top - 0.42), p(half, 0, top - 0.42), p(half, s * H, foot - 0.36), C.trim, [0, -1, 0]);
            head(tu + du * half - dv * s * half - du * 0.28 + dv * s * 0.28, dv * half + du * s * half - dv * 0.28 - du * s * 0.28, 0.5, corner - 0.3, corner + 0.75);
        }
        cross(tu + du * half, dv * half, top + 0.05, du === 0);
    }

    // the lantern and the spire
    const l = Y(LANTERN), o = Y(CORNICE), s = Y(SPIRE);
    manySided(m, f, tu, 0, 8, [[2.3, corner + 2], [2.3, l - 0.4], [2.55, l - 0.3], [2.55, l], [2.2, l + 0.12]], COPPER, FacadeStyle.Sheet);
    manySided(m, f, tu, 0, 8, [[2.2, l], [2.2, l + 2.2], [2.32, l + 2.24], [2.32, l + 2.4], [2.2, l + 2.44], [2.2, o - 0.6]], C.render);
    manySided(m, f, tu, 0, 8, [[2.2, o - 0.7], [2.38, o - 0.6], [2.38, o - 0.4], [2.65, o - 0.2], [2.65, o]], C.trim);
    manySided(m, f, tu, 0, 8, [[2.7, o], [2.7, o + 0.06], [1.8, o + 0.4], [0.2, s - 0.7], [0.38, s - 0.55], [0.38, s - 0.35], [0.12, s]], COPPER, FacadeStyle.Sheet);
    ballAndCross(m, f, tu, 0, s, Y(TOP), C, 0.34);
}

export default detail('Göteryds kyrka', (s) => church(s.m, s.g, s.low, groundIn(s, new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, s.g.base), s.g.base)));

/** What is solid: the nave to half its roof, the choir, the tower to its gables. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1;
    for (const [b, top] of [[NAVE, (EAVE + RIDGE) / 2], [TOWER, CORNER + 1]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top - g.base, k);
    manySided(m, f, CHOIR.u, 0, 10, [[CHOIR.r - 0.1, low], [CHOIR.r - 0.1, CHOIR_EAVE - g.base], [0, CHOIR_RIDGE - g.base]], k);
    return m.trimesh();
}
