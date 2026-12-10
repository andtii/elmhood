// The wooden houses of tile +1_+0: villas, semi-detached houses and their outbuildings. A villa is
// one or two roofed blocks over its footprint (an L is two), walls of standing boards (or render)
// with white corners, cased windows, a door under a little porch roof.
import { Color } from 'three';
import { TileWall, downpipe, frameBox, gableRoof, hipRoof, outbuilding, type Wall } from '@elmhood/town-kit';
import { slimWindow } from './flats.ts';
import { spread, type Build } from './kit.ts';

/** A block of the house: its extent in the frame, and which way its ridge runs. */
export type Block = { u: [number, number]; v: [number, number]; ridge: 'u' | 'v'; pitch: number; hip?: boolean };

export type Villa = {
    levels: number;
    floor: number; eave: number;
    blocks: Block[];
    wall: Color; trim: Color; plinth: Color; frame: Color; roof: Color; door: Color;
    /** render instead of boards */
    render?: boolean;
    doors: { w: Wall; a: number; porch?: boolean }[];
    /** chimneys (u, v, top above the base) */
    chimneys?: [number, number, number][];
    gap?: number;
};

const STONE = new Color('#8d8a84'), BRICK = new Color('#7d4436'), METAL = new Color('#54575a'), LAMP = new Color('#e9e4d2');

/** A window in painted boards: the glass and its cross, casings round it. */
export function casedWindow(w: Wall, a: number, sill: number, wd: number, h: number, frame: Color, casing: Color) {
    slimWindow(w, a, sill, wd, h, frame, casing, wd > 0.8 ? 1 : 0);
    const a0 = a - wd / 2, a1 = a + wd / 2, c = 0.11, o = 0.03;
    if (wd > 0.8) w.rect(a0, a1, sill + h * 0.64, sill + h * 0.64 + 0.05, -0.075, frame);
    w.rect(a0 - c, a0, sill - c, sill + h + c, o, casing);
    w.rect(a1, a1 + c, sill - c, sill + h + c, o, casing);
    w.rect(a0, a1, sill + h, sill + h + c, o, casing);
    w.rect(a0, a1, sill - c, sill - 0.06, o, casing);
    w.block(a0 - c - 0.05, a1 + c + 0.05, sill + h + c, sill + h + c + 0.05, 0, 0.08, casing);
}

export function villa(b: Build, o: Villa) {
    const { f, body, walls, low, ground, g } = b;
    const T = 0.16, top = o.eave - T, S = (top - o.floor) / o.levels, seed = (g.area * 0.137) % 1;
    for (const w of walls) {
        w.plain(0, w.len, low, o.floor - 0.1, o.plinth);
        if (o.render) w.plain(0, w.len, o.floor - 0.1, top, o.wall); else w.boards(0, w.len, o.floor - 0.1, top, o.wall, seed);
        if (!o.render) {
            for (const a of [0, w.len - 0.13]) w.block(a, a + 0.13, o.floor - 0.1, top, 0, 0.03, o.trim);
            w.block(0, w.len, top - 0.2, top, 0, 0.035, o.trim);
            for (let k = 1; k < o.levels; k++) w.belt(0, w.len, o.floor + k * S - 0.1, 0.14, o.trim, 0.03);
        }
        if (w.len < 1.8) continue;
        const ds = o.doors.filter((d) => d.w === w);
        const h = Math.min(1.45, S - 1.35);
        for (const [i, a] of spread(0.4, w.len - 0.4, o.gap ?? 2.6).entries()) for (let k = 0; k < o.levels; k++) {
            if (k === 0 && ds.some((d) => Math.abs(d.a - a) < (d.porch ? 1.9 : 1.5))) continue;
            casedWindow(w, a, o.floor + k * S + 0.8, i % 4 === 2 && k === 0 ? 0.75 : 1.15, h, o.frame, o.trim);
        }
        for (const d of ds) {
            const gy = ground(...w.uv(d.a, 1.2)), fl = o.floor - 0.02;
            w.door(d.a, fl, 1.0, 2.1, { colour: o.door, casing: o.trim, casingW: 0.12, glazed: 0.35, crown: !d.porch });
            const n = Math.max(1, Math.ceil((fl - gy) / 0.18));
            for (let i = 0; i < n; i++) w.block(d.a - 0.95, d.a + 0.95, low, fl - (i * (fl - gy)) / n, 0, 0.9 + i * 0.3, STONE);
            w.block(d.a + 0.72, d.a + 0.86, fl + 1.75, fl + 2.0, 0, 0.14, LAMP);
            if (d.porch) {
                for (const s of [-0.85, 0.85]) w.block(d.a + s - 0.06, d.a + s + 0.06, fl, fl + 2.35, 0.76, 0.88, o.trim);
                const [pu, pv] = w.uv(d.a, 0.5);
                const turn = Math.atan2(w.nv, w.nu);
                gableRoof(body, f.sub(pu, pv, turn), { u0: -0.5, u1: 0.45, W: 1.0, eave: fl + 2.4, ridge: fl + 3.0, over: 0.2, gableOver: [0, 0.15], thick: 0.1, colour: o.roof, under: o.trim, fascia: o.trim });
            }
        }
    }
    for (const bl of o.blocks) {
        const cu = (bl.u[0] + bl.u[1]) / 2, cv = (bl.v[0] + bl.v[1]) / 2, du = (bl.u[1] - bl.u[0]) / 2, dv = (bl.v[1] - bl.v[0]) / 2;
        const along = bl.ridge === 'u', half = along ? du : dv, W = along ? dv : du;
        const rf = f.sub(cu, cv, along ? 0 : Math.PI / 2), ridge = o.eave + W * bl.pitch;
        const roof = { u0: -half, u1: half, W, eave: o.eave, ridge, over: 0.45, thick: T, colour: o.roof, under: o.trim, fascia: o.trim };
        if (bl.hip) { hipRoof(body, rf, roof); continue; }
        gableRoof(body, rf, { ...roof, gableOver: [0.35, 0.35], steps: 0.8 });
        for (const s of [-1, 1]) {
            // the gable over this end of the block (where it is inside the other block nobody sees it)
            const e = new TileWall(body, rf, s * half, s * W, 0, -s, s, 0, 2 * W);
            if (o.render) body.tri(e.at(0, top), e.at(2 * W, top), e.at(W, ridge - T), o.wall, e.n);
            else e.gable(0, 2 * W, top, W, ridge - T, o.wall, seed);
            e.done();
            // the attic's window, standing proud of the boards
            if (ridge - top > 2) {
                const y = top + 0.4;
                e.rect(W - 0.62, W + 0.62, y - 0.1, y + 1.2, 0.03, o.trim);
                e.pane(W - 0.5, W - 0.03, y, y + 1.1, 0.04, seed);
                e.pane(W + 0.03, W + 0.5, y, y + 1.1, 0.04, seed);
            }
        }
    }
    for (const [u, v, y] of o.chimneys ?? []) {
        frameBox(body, f, u - 0.4, u + 0.4, v - 0.3, v + 0.3, o.eave, y, BRICK);
        frameBox(body, f, u - 0.46, u + 0.46, v - 0.36, v + 0.36, y, y + 0.09, METAL);
    }
    for (const w of walls) if (w.len > 7) downpipe(w, 0.2, low + 0.4, top, o.trim);
}

/** A garage or shed: boards, a tiled roof, a wide door in one end and a small one in a side. */
export function shed(b: Build, o: { wall: Color; trim: Color; roof: Color; gate: Color; garage?: boolean; end?: 0 | 1; eave?: number; pitch?: number }) {
    const fl = b.ground(0, 0) + 0.05;
    const r = outbuilding(b.body, b.f, b.ring, fl, b.low, { eave: o.eave ?? 2.35, pitch: o.pitch ?? 0.5, wall: o.wall, trim: o.trim, roof: o.roof, plinth: STONE, boards: true });
    const gate = r.ends[o.end ?? 0] ?? r.walls[0], side = r.sides[0] ?? r.walls[1];
    if (o.garage) {
        const wd = Math.min(2.5, gate.len - 0.8), m = gate.len / 2;
        gate.block(m - wd / 2 - 0.1, m + wd / 2 + 0.1, fl - 0.1, fl + 2.15, 0, 0.03, o.trim);
        gate.block(m - wd / 2, m + wd / 2, fl - 0.1, fl + 2.05, 0, 0.05, o.gate);
        for (let y = fl + 0.4; y < fl + 2; y += 0.41) gate.block(m - wd / 2, m + wd / 2, y, y + 0.02, 0.05, 0.055, o.trim);
    } else gate.door(gate.len / 2, fl, 1.2, 2.0, { colour: o.gate, casing: o.trim, double: true, crown: false, casingW: 0.1 });
    casedWindow(side, side.len / 2, fl + 1.0, 0.75, 0.7, o.trim, o.trim);
    for (const w of r.walls) w.done();
}
