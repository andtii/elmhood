// The apartment houses of tile +1_+0: brick or rendered blocks of flats from the 1950s to the
// 1970s. One builder for all of them, so each house is a page of choices: how many storeys, what
// its walls are made of, where the stairs and the balconies are, tiled gable roof or flat.
import { Color } from 'three';
import { FacadeStyle, downpipe, flatRoof, frameBox, gableRoof, type FacadeVertex, type Wall } from '@elmhood/town-kit';
import { spread, type Build } from './kit.ts';

export type Flats = {
    levels: number;
    /** lowest floor and eaves above the base (m); storey height */
    floor: number; eave: number; storey?: number;
    brick?: boolean;
    wall: Color; plinth: Color; frame: Color; roof: Color; trim: Color;
    /** rise per metre of a gable roof along the house; left out: a flat roof */
    pitch?: number;
    /** stair doors: places along a wall */
    stairs: { w: Wall; at: number[]; door: Color }[];
    /** walls with balconies, on every `every`th column of windows from `from`; their fronts' colour */
    balconies?: { w: Wall; every: number; from: number; front: Color }[];
    /** distance between the columns of windows */
    gap?: number;
    /** chimneys along the ridge (u) */
    chimneys?: number[];
};

/** A window at little cost: glass set in, one frame, a middle post, a sill. */
export function slimWindow(w: Wall, a: number, sill: number, wd: number, h: number, frame: Color, reveal: Color, posts = 1) {
    const a0 = a - wd / 2, a1 = a + wd / 2, y1 = sill + h, r = 0.1, t = 0.06, o = -r + 0.02, m = w.m, f = w.f;
    w.holes.push([a0, a1, sill, y1]);
    w.pane(a0, a1, sill, y1, -r, Math.abs((a * 7.31 + sill * 3.7 + w.ou) % 1));
    m.quad(w.at(a0, sill), w.at(a0, y1), w.at(a0, y1, -r), w.at(a0, sill, -r), reveal, f.N(w.tu, w.tv, 0));
    m.quad(w.at(a1, sill), w.at(a1, y1), w.at(a1, y1, -r), w.at(a1, sill, -r), reveal, f.N(-w.tu, -w.tv, 0));
    m.quad(w.at(a0, y1), w.at(a1, y1), w.at(a1, y1, -r), w.at(a0, y1, -r), reveal, [0, -1, 0]);
    w.rect(a0, a1, sill, sill + t, o, frame);
    w.rect(a0, a1, y1 - t, y1, o, frame);
    w.rect(a0, a0 + t, sill, y1, o, frame);
    w.rect(a1 - t, a1, sill, y1, o, frame);
    for (let i = 1; i <= posts; i++) { const x = a0 + (wd * i) / (posts + 1); w.rect(x - t / 2, x + t / 2, sill, y1, o, frame); }
    // the sill: top and front of a thin sheet
    m.quad(w.at(a0 - 0.04, sill + 0.01, -r), w.at(a1 + 0.04, sill + 0.01, -r), w.at(a1 + 0.04, sill - 0.02, 0.06), w.at(a0 - 0.04, sill - 0.02, 0.06), frame, [0, 1, 0]);
    w.rect(a0 - 0.04, a1 + 0.04, sill - 0.06, sill - 0.02, 0.06, frame);
}

/** A balcony: a slab, a closed front with a gap under a handrail, and its sides. */
export function balcony(w: Wall, a: number, y: number, wd: number, depth: number, slab: Color, front: Color, rail: Color) {
    const a0 = a - wd / 2, a1 = a + wd / 2;
    w.block(a0, a1, y - 0.16, y, 0, depth, slab);
    w.block(a0, a1, y + 0.08, y + 0.85, depth - 0.04, depth, front);
    w.rect(a0, a1, y + 0.08, y + 0.85, depth - 0.05, front);
    for (const [s, e] of [[a0, a0 + 0.04], [a1 - 0.04, a1]] as const) w.block(s, e, y + 0.08, y + 0.85, 0, depth, front);
    w.block(a0, a1, y + 0.98, y + 1.03, depth - 0.05, depth, rail);
    for (const e of [a0, a1 - 0.05]) w.block(e, e + 0.05, y, y + 1.03, depth - 0.05, depth, rail);
}

const CONCRETE = new Color('#9b978f'), METAL = new Color('#6f7275'), LAMP = new Color('#e9e4d2'), CHIMNEY = new Color('#7d4a3a');

export function flats(b: Build, o: Flats) {
    const { f, body, ring, walls, low, ground } = b;
    const S = o.storey ?? 2.85, gap = o.gap ?? 3.1, T = 0.16;
    const top = o.pitch ? o.eave - T : o.eave;
    const face = (w: Wall, y0: number, y1: number) => o.brick ? w.brick(0, w.len, y0, y1, o.wall) : w.plain(0, w.len, y0, y1, o.wall);
    const pl = Math.max(0.15, o.floor - 0.1);
    for (const w of walls) {
        w.plain(0, w.len, low, pl, o.plinth);
        face(w, pl, top);
        if (w.len < 2.4) continue;
        const st = o.stairs.find((s) => s.w === w), bal = o.balconies?.find((s) => s.w === w);
        const cols = spread(0.5, w.len - 0.5, gap).filter((a) => !st?.at.some((x) => Math.abs(x - a) < 1.9));
        cols.forEach((a, i) => {
            const hasBalcony = bal && i >= bal.from && (i - bal.from) % bal.every === 0;
            for (let k = 0; k < o.levels; k++) {
                const y = o.floor + k * S;
                if (hasBalcony && k > 0) {
                    slimWindow(w, a - 0.75, y + 0.1, 0.85, 2.05, o.frame, o.trim, 0);
                    slimWindow(w, a + 0.4, y + 0.8, 1.25, 1.35, o.frame, o.trim, 0);
                    balcony(w, a, y, 2.9, 1.35, CONCRETE, bal.front, METAL);
                } else if (i % 4 === 2 && !hasBalcony) slimWindow(w, a, y + 1.2, 0.7, 0.95, o.frame, o.trim, 0);
                else slimWindow(w, a, y + 0.85, i % 4 === 1 ? 1.9 : 1.45, 1.3, o.frame, o.trim, i % 4 === 1 ? 2 : 1);
            }
        });
        for (const a of st?.at ?? []) {
            const g = ground(...w.uv(a, 0.8)) + 0.12;
            w.door(a, g, 1.35, 2.15, { colour: st!.door, casing: o.frame, casingW: 0.07, glazed: 0.6, crown: false, fanlight: 0.3 });
            w.block(a - 1.2, a + 1.2, low, g, 0, 1.0, CONCRETE);
            w.block(a - 1.4, a + 1.4, g + 2.6, g + 2.75, 0, 1.15, CONCRETE);
            w.block(a + 0.77, a + 0.9, g + 1.95, g + 2.2, 0, 0.14, LAMP);
            // the stairs' windows stand between the floors
            for (let k = 0; k + 1 < o.levels; k++) {
                const y = o.floor + k * S + S / 2 + 1.1;
                if (y > g + 2.9 && y + 1.2 < top) slimWindow(w, a, y, 1.3, 1.15, o.frame, o.trim, 1);
            }
        }
    }
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const cv = (v0 + v1) / 2, W = (v1 - v0) / 2;
    if (o.pitch) {
        const ridge = o.eave + W * o.pitch;
        gableRoof(body, f.sub(0, cv, 0), { u0, u1, W, eave: o.eave, ridge, over: 0.55, gableOver: [0.3, 0.3], thick: T, colour: o.roof, under: o.trim, fascia: o.trim, steps: 0.9 });
        for (const w of walls) {
            if (Math.abs(w.nu) < 0.9 || w.len < W) continue;
            const apex = ridge - T, fv = (a: number, y: number): FacadeVertex | undefined => o.brick ? [a, y, w.len, -1, FacadeStyle.Brick, 3, apex + 1, 0.5] : undefined;
            body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, apex), o.wall, w.n, fv(0, top), fv(w.len, top), fv(w.len / 2, apex));
            // the attic's little window
            w.rect(w.len / 2 - 0.5, w.len / 2 + 0.5, top + 0.35, top + 1.25, 0.02, o.frame);
            w.pane(w.len / 2 - 0.43, w.len / 2 + 0.43, top + 0.42, top + 1.18, 0.03, 0.4);
        }
        for (const u of o.chimneys ?? []) {
            frameBox(body, f, u - 0.45, u + 0.45, cv - 0.35, cv + 0.35, ridge - 0.5, ridge + 1.1, CHIMNEY);
            frameBox(body, f, u - 0.52, u + 0.52, cv - 0.42, cv + 0.42, ridge + 1.1, ridge + 1.2, METAL);
        }
    } else {
        flatRoof(body, f, ring, o.eave, 0.18, 0.3, o.roof, o.trim, o.roof);
    }
    for (const w of walls) if (w.len > 12 && (!o.pitch || Math.abs(w.nv) > 0.9)) { downpipe(w, 0.25, low + 0.4, top, METAL); downpipe(w, w.len - 0.25, low + 0.4, top, METAL); }
}
