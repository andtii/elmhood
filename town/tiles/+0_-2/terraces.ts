// The brick terraces between Knutsgatan and Södra Esplanaden: low houses of red brick under brown
// tiles, white gable edges, yellow eaves and posts, plain brick gables to the streets.
import { LocalFrame, MeshBuilder, awning, bigDoor, downpipe, footprintUV, frameBox, glaze, type GenBuilding } from '@elmhood/town-kit';
import { col, gableOver, spread, type Site } from './kit.tsx';

const BRICK = col('#9c604c'), FOOT = col('#97938b'), WHITE = col('#eeebe2'), YELLOW = col('#d9b25f'), TILE = col('#4c3a33'), DOOR = col('#7a5232'), FLOOR = col('#5b5c5e'), STONE = col('#a39f96'), CLOTH = col('#c9a24e');
const FL = 0.15, EAVE = 2.75;
const PITCH = 0.68;

function shell(s: Site) {
    const us = s.ring.map((p) => p[0]), vs = s.ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), W = (v1 - v0) / 2;
    const H = W * PITCH;
    gableOver(s, [u0, u1, v0, v1], 'u', EAVE, H, { roof: TILE, wall: BRICK, trim: WHITE, gutter: WHITE, over: 0.55, gableOver: 0.18 });
    for (const w of [...s.facing(1, 0), ...s.facing(-1, 0)]) w.tri([0, EAVE], [w.len, EAVE], [w.len / 2, EAVE + H], BRICK, 0.02);
    return { u0, u1, v0, v1, W, H };
}

/** A row of houses; `front`: the long side with the doors (v > 0: 1, v < 0: -1). */
export function terrace(s: Site, front: 1 | -1) {
    shell(s);
    const o = { frame: WHITE, sill: FOOT, cols: 2 };
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.brick(0, w.len, FL, EAVE, BRICK);
        if (Math.abs(w.nu) > 0.8) continue;
        w.block(0, w.len, EAVE - 0.5, EAVE - 0.1, 0, 0.1, YELLOW);
        const n = Math.max(2, Math.round(w.len / 8.6)), b = w.len / n;
        for (let i = 0; i < n; i++) {
            // neighbours mirror each other
            const at = (d: number) => i * b + (i % 2 ? b - d : d);
            if (w.nv * front > 0) {
                const y = Math.max(FL, s.gnd(w, at(1.6)) + 0.12);
                w.door(at(1.6), y, 1.0, Math.min(2.1, EAVE - 0.4 - y), { colour: DOOR, casing: WHITE, glazed: 0.35, crown: false, casingW: 0.07 });
                w.block(at(1.6) - 0.8, at(1.6) + 0.8, y - 1, y, 0, 1.1, STONE);
                glaze(w, at(3.3), FL + 1.3, 0.8, 0.8, { frame: WHITE, sill: FOOT });
                glaze(w, at(6), FL + 0.85, 1.9, 1.3, o);
            } else {
                // the garden side: a glass door to a patio, brick screens between the neighbours
                glaze(w, at(2.4), FL + 0.02, 1.7, 2.1, { frame: WHITE, cols: 2 });
                glaze(w, at(5.8), FL + 0.85, 2.1, 1.3, o);
                const d = at(2.4);
                w.block(d - 1.7, d + 1.7, s.low, FL, 0, 2.6, STONE);
                if (i % 3 !== 1) awning(s.m, w, d, 2.4, EAVE - 0.4, CLOTH, 1.1, 0.35, 0.18);
                if (i > 0) w.block(i * b - 0.11, i * b + 0.11, s.low - 0.5, 1.9, 0, 3.2, BRICK);
            }
            downpipe(w, i * b + 0.25, FL, EAVE - 0.1, WHITE);
        }
    }
}

/** A carport's posts along its open side. */
function posts(u0: number, u1: number) {
    const n = Math.round((u1 - u0) / 2.8);
    return Array.from({ length: n - 1 }, (_, i) => u0 + ((u1 - u0) * (i + 1)) / n);
}

/** A carport between brick gables; `open`: the side the cars drive in from. */
export function carport(s: Site, open: 1 | -1) {
    const { u0, u1, v0, v1 } = shell(s);
    const { m, f } = s;
    for (const w of s.outer) {
        if (w.nv * open > 0.8) continue;
        w.plain(0, w.len, s.low, FL, FOOT);
        w.brick(0, w.len, FL, EAVE, BRICK);
    }
    // the inside: back and end walls, floor, ceiling
    const back = open > 0 ? v0 + 0.15 : v1 - 0.15, mouth = open > 0 ? v1 : v0;
    const inner = open > 0 ? s.wall(u0, back, u1, back) : s.wall(u1, back, u0, back);
    inner.timber(0, inner.len, -0.6, EAVE, col('#6f5a45'));
    for (const [u, t] of [[u0 + 0.15, 1], [u1 - 0.15, -1]] as const) {
        const w = t * open > 0 ? s.wall(u, mouth, u, back) : s.wall(u, back, u, mouth);
        w.plain(0, w.len, -0.8, EAVE, BRICK);
    }
    const p = (u: number, v: number, y: number) => f.P(u, v, y);
    m.quad(p(u0, v0, FL - 0.2), p(u1, v0, FL - 0.2), p(u1, v1, FL - 0.2), p(u0, v1, FL - 0.2), FLOOR, [0, 1, 0]);
    m.quad(p(u0, v0, EAVE), p(u1, v0, EAVE), p(u1, v1, EAVE), p(u0, v1, EAVE), YELLOW, [0, -1, 0]);
    frameBox(m, f, u0, u1, mouth - 0.12, mouth + 0.12, EAVE - 0.5, EAVE - 0.1, YELLOW);
    for (const u of posts(u0, u1)) frameBox(m, f, u - 0.09, u + 0.09, mouth - 0.09, mouth + 0.09, s.low, EAVE - 0.4, YELLOW);
}

/** What of a carport is solid: the back, the ends, the posts and the roof. */
export function carportSolid(g: GenBuilding, open: 1 | -1) {
    const m = new MeshBuilder(), f = LocalFrame.of(g), ring = footprintUV(g), us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), low = (g.ground ?? g.base) - g.base - 1;
    const back = open > 0 ? v0 : v1 - 0.15, mouth = open > 0 ? v1 : v0;
    frameBox(m, f, u0, u1, back, back + 0.15, low, EAVE, BRICK);
    for (const u of [u0, u1 - 0.15]) frameBox(m, f, u, u + 0.15, v0, v1, low, EAVE, BRICK);
    for (const u of posts(u0, u1)) frameBox(m, f, u - 0.09, u + 0.09, mouth - 0.09, mouth + 0.09, low, EAVE, YELLOW);
    frameBox(m, f, u0, u1, v0, v1, EAVE - 0.1, EAVE + ((v1 - v0) / 2) * PITCH * 0.6, TILE);
    return m.trimesh();
}

/** The shared wash and bicycle house. */
export function washHouse(s: Site) {
    shell(s);
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.brick(0, w.len, FL, EAVE, BRICK);
        if (Math.abs(w.nu) > 0.8) { glaze(w, w.len / 2, FL + 1.2, 1.6, 0.8, { frame: WHITE, cols: 2 }); continue; }
        w.block(0, w.len, EAVE - 0.5, EAVE - 0.1, 0, 0.1, YELLOW);
        if (w.nv > 0) for (const a of spread(4, 0.6, w.len - 0.6)) glaze(w, a, FL + 1.3, 1.3, 0.7, { frame: WHITE, cols: 2 });
        else {
            bigDoor(w, 2.6, 0.1, 2.2, 2.1, YELLOW);
            for (const a of [6, 8.4]) w.door(a, FL, 1.0, 2.0, { colour: DOOR, casing: WHITE, crown: false });
        }
    }
}
