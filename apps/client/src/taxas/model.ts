// What stands at Taxås (pure, tested): the railing, the stairs and the table on the klint, the old harbour's pier, the stone cist, the tables
// where the trails begin, and the posts with the trails' colours. Each built beside its own middle.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, beamBetween, bench, boulder, frameBox, picnicTable, placeChance, type Yard } from '@elmhood/town-kit';
import type { NamedSeat } from '../seats/types.ts';
import { alongLine } from '../world/alongLine.ts';
import { CIST, KLINT, PIER, REST } from './places.ts';

type XZ = [number, number];
type Ground = (x: number, z: number) => number;
export type Made = { m: MeshBuilder; solid: MeshBuilder; seats: NamedSeat[] };

const GREY_WOOD = new Color('#8b857a'), PLANK = new Color('#99907f'), WASTE = [new Color('#5d5f60'), new Color('#6d6e6b'), new Color('#535658')], TOP = new Color('#74736c');
const GRANITE = [new Color('#8f8a80'), new Color('#7f7b72'), new Color('#989486')];

/** Round (ox, oz), its ground there 0. */
function yard(ox: number, oz: number, ground: Ground): Yard & { solid: MeshBuilder } {
    const y0 = ground(ox, oz);
    return { m: new MeshBuilder(), solid: new MeshBuilder(), y: (x, z) => ground(ox + x, oz + z) - y0, month: 6 };
}

/** A table at world (x, z), and its six places, facing it. */
function table(b: Yard, o: XZ, ground: Ground, t: { x: number; z: number; yaw: number }, name: string): NamedSeat[] {
    picnicTable(b, t.x - o[0], t.z - o[1], t.yaw, PLANK);
    const f = new LocalFrame(t.x, t.z, t.yaw, 0);
    return [-1, 1].flatMap((s) => [-0.55, 0, 0.55].map((u, i) => {
        const [x, , z] = f.P(u, s * 0.75, 0);
        return { key: `room/taxas-${name}/${(s > 0 ? 3 : 0) + i}`, x, z, y: ground(t.x, t.z), h: 0.47, yaw: Math.atan2(-s * Math.sin(t.yaw), s * Math.cos(t.yaw)) };
    }));
}

/** The railing's posts stand so far apart at most (m), its boards so high. */
const POSTS = 2, BOARDS = [0.28, 0.55, 0.82, 1.08];
/** One step of the stairs along the slope (m), its half width, and how high over the ground a tread lies. */
const TREAD = 0.42, WIDE = 0.75, LIFT = 0.12;

/** The stairs' treads from the top down: how far along, and how high (world). */
export function treads(ground: Ground): { x: number; z: number; y: number }[] {
    const [[ax, az], [bx, bz]] = KLINT.stairs, l = Math.hypot(bx - ax, bz - az), n = Math.round(l / TREAD), nx = -(bz - az) / l, nz = (bx - ax) / l;
    return Array.from({ length: n + 1 }, (_, i) => {
        const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
        return { x, z, y: Math.max(...[-WIDE, 0, WIDE].map((v) => ground(x + nx * v, z + nz * v))) + LIFT };
    });
}

export function klint(ground: Ground): Made {
    const o: XZ = [KLINT.stairs[0][0], KLINT.stairs[0][1]], y0 = ground(...o), b = yard(...o, ground), { m, solid } = b;
    for (const line of KLINT.rails) for (let i = 0; i + 1 < line.length; i++) {
        const [ax, az] = line[i]!, [bx, bz] = line[i + 1]!, l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / POSTS);
        const at = (k: number): XZ => [ax + ((bx - ax) * k) / n - o[0], az + ((bz - az) * k) / n - o[1]];
        for (let k = 0; k <= n; k++) {
            const p = at(k), y = b.y(...p);
            if (k < n || i + 2 === line.length) frameBox(m, new LocalFrame(...p, Math.atan2(bz - az, bx - ax), y), -0.05, 0.05, -0.05, 0.05, -0.4, 1.16, GREY_WOOD);
            if (k === n) continue;
            const q = at(k + 1), yq = b.y(...q);
            for (const h of BOARDS) beamBetween(m, p, q, y + h, yq + h, 0.035, 0.13, PLANK);
            beamBetween(solid, p, q, y + 0.55, yq + 0.55, 0.1, 1.15, PLANK);
        }
    }
    // the stairs: a plank a step on two beams that follow the slope, and a handrail on either side
    const t = treads(ground).map((p) => ({ x: p.x - o[0], z: p.z - o[1], y: p.y - y0 })), e = t[t.length - 1]!, a = Math.atan2(e.z - t[0]!.z, e.x - t[0]!.x), n: XZ = [-Math.sin(a), Math.cos(a)];
    const side = (p: { x: number; z: number }, v: number): XZ => [p.x + n[0] * v, p.z + n[1] * v];
    t.forEach((p, i) => {
        frameBox(m, new LocalFrame(p.x, p.z, a, p.y), -0.17, 0.17, -WIDE, WIDE, -0.05, 0, i % 7 ? PLANK : GREY_WOOD);
        const q = t[i + 1];
        if (q) {
            solid.quad([...lift(side(p, -WIDE), p.y)], [...lift(side(p, WIDE), p.y)], [...lift(side(q, WIDE), q.y)], [...lift(side(q, -WIDE), q.y)], PLANK, [0, 1, 0]);
            for (const v of [-WIDE + 0.12, WIDE - 0.12]) beamBetween(m, side(p, v), side(q, v), p.y - 0.12, q.y - 0.12, 0.06, 0.16, GREY_WOOD);
        }
        if (i % 5 === 0) {
            const next = t[Math.min(t.length - 1, i + 5)]!;
            for (const v of [-WIDE - 0.04, WIDE + 0.04]) {
                const [x, z] = side(p, v);
                frameBox(m, new LocalFrame(x, z, a, p.y), -0.045, 0.045, -0.045, 0.045, -0.7, 0.95, GREY_WOOD);
                if (next !== p) beamBetween(m, [x, z], side(next, v), p.y + 0.95, next.y + 0.95, 0.06, 0.09, PLANK);
            }
        }
    });
    // the rock comes up along the edge
    for (let i = 0; i < 9; i++) { const z = -20 + i * 5 + 2 * placeChance(i, 3, 1); if (Math.abs(z) > 2.5) boulder(b, -1.6 - 1.4 * placeChance(i, 5, 2), z, 0.45 + 0.5 * placeChance(i, 7, 3), -0.25, WASTE[i % 3]); }
    const s = KLINT.bench;
    bench(b, s.x - o[0], s.z - o[1], -Math.PI / 2, 1.8, PLANK);
    return { m, solid, seats: [...table(b, o, ground, KLINT.table, 'klint'), ...[-0.55, 0, 0.55].map((u, i) => ({ key: `room/taxas-bank/${i}`, x: s.x, z: s.z + u, y: ground(s.x, s.z), h: 0.44, yaw: Math.PI / 2 }))] };
}
const lift = ([x, z]: XZ, y: number): [number, number, number] => [x, y, z];

/** How high the pier's top is over the lake (m). */
export const PIER_TOP = 0.95;
/** The pier of waste stone from the quarry, `level`: the lake's; beside its landward end, at the lake's level. */
export function pier(level: number, ground: Ground): Made {
    const [ox, oz] = PIER.from, dx = PIER.to[0] - ox, dz = PIER.to[1] - oz, l = Math.hypot(dx, dz), f = new LocalFrame(0, 0, Math.atan2(dz, dx), 0), h = PIER.half;
    const m = new MeshBuilder(), solid = new MeshBuilder(), heap: Yard = { m, solid: new MeshBuilder(), y: () => 0, month: 6 };
    const foot = Math.min(...[0, 0.5, 1].map((k) => ground(ox + dx * k, oz + dz * k))) - level - 0.5;
    // its core, wider at the bottom
    for (const s of [-1, 1]) m.quad(f.P(-3, s * h, PIER_TOP - 0.1), f.P(l, s * h, PIER_TOP - 0.1), f.P(l + 1, s * (h + 1.4), foot), f.P(-3, s * (h + 1.4), foot), WASTE[2]!, f.N(0, s, 0.5));
    m.quad(f.P(l, -h, PIER_TOP - 0.1), f.P(l, h, PIER_TOP - 0.1), f.P(l + 1, h + 1.4, foot), f.P(l + 1, -h - 1.4, foot), WASTE[2]!, f.N(1, 0, 0.5));
    m.quad(f.P(-3, -h, PIER_TOP - 0.1), f.P(-3, h, PIER_TOP - 0.1), f.P(-3, h, foot), f.P(-3, -h, foot), WASTE[2]!, f.N(-1, 0, 0));
    // a lower stone to step up by
    for (const b of [m, solid]) frameBox(b, f, -3.9, -3, -0.9, 0.8, foot, PIER_TOP - 0.32, WASTE[1]!);
    // the way out on it: flat stones, no two alike
    for (let u = -3; u < l - 0.2;) {
        const long = 0.9 + 0.8 * placeChance(u, 1, 1), end = Math.min(l, u + long), cut = -0.5 + placeChance(u, 2, 2);
        for (const [v0, v1] of [[-h, cut], [cut, h]] as const) frameBox(m, f, u, end - 0.04, v0, v1 - 0.04, PIER_TOP - 0.45, PIER_TOP - 0.07 * placeChance(u, v0, 3), placeChance(u, v1, 4) > 0.5 ? TOP : WASTE[1]!);
        u = end;
    }
    // and the blocks tipped along its sides
    for (let u = -1; u < l + 1; u += 1.05) for (const s of [-1, 1]) {
        const r = 0.5 + 0.45 * placeChance(u, s, 5), [x, , z] = f.P(u, s * (h + 0.35 + 0.4 * placeChance(u, s, 6)), 0);
        boulder(heap, x, z, r, -0.15 + 0.35 * placeChance(u, s, 7), WASTE[Math.floor(placeChance(u, s, 8) * 2.99)]);
    }
    for (const v of [-1, 0, 1]) { const [x, , z] = f.P(l + 0.6, v, 0); boulder(heap, x, z, 0.75, 0.05, WASTE[v + 1]); }
    frameBox(solid, f, -3, l + 0.2, -h, h, foot, PIER_TOP, TOP);
    return { m, solid, seats: [] };
}

/** The stone cist: slabs on edge in two rows, one across the end, two of its roof stones left. */
export function cist(ground: Ground): Made {
    const b = yard(CIST.x, CIST.z, ground), f = new LocalFrame(0, 0, CIST.yaw, 0), { m, solid } = b, n = 5, each = CIST.long / n;
    const slab = (u0: number, u1: number, v0: number, v1: number, top: number, c: Color) => { frameBox(m, f, u0, u1, v0, v1, -0.4, top, c); frameBox(solid, f, u0, u1, v0, v1, -0.4, top, c); };
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const q = placeChance(i, s, 1), u = -CIST.long / 2 + i * each, v = s * (0.85 + 0.08 * q);
        slab(u + 0.04, u + each - 0.05, v - 0.13, v + 0.13, 0.6 + 0.3 * q, GRANITE[Math.floor(placeChance(i, s, 2) * 2.99)]!);
    }
    slab(CIST.long / 2 - 0.12, CIST.long / 2 + 0.12, -0.75, 0.75, 0.75, GRANITE[1]!);
    for (const [u, w] of [[-2.1, 1.3], [0.5, 1.5]] as const) { frameBox(m, f, u, u + w, -1.15, 1.1, 0.88, 1.16, GRANITE[u > 0 ? 2 : 0]!); frameBox(solid, f, u, u + w, -1.15, 1.1, 0.88, 1.16, GRANITE[0]!); }
    return { m, solid, seats: [] };
}

export function rest(i: number, ground: Ground): Made {
    const r = REST[i]!, b = yard(r.x, r.z, ground), seats = table(b, [r.x, r.z], ground, r, `rast${i}`);
    return { m: b.m, solid: b.solid, seats };
}

/** A post with a trail's colour every so often along it (m), a step to its right. */
export const MARKS = 55, BESIDE = 1.1;
export const markPosts = (line: readonly number[]) => alongLine(line, MARKS, 12).map((p) => ({ x: p.x - p.uz * BESIDE, z: p.z + p.ux * BESIDE }));
export function markPost(m: MeshBuilder, x: number, y: number, z: number, colour: Color) {
    const f = new LocalFrame(x, z, placeChance(Math.round(x), Math.round(z), 1) * 0.6, y);
    frameBox(m, f, -0.05, 0.05, -0.05, 0.05, -0.4, 1.15, GREY_WOOD);
    frameBox(m, f, -0.054, 0.054, -0.054, 0.054, 0.9, 1.06, colour);
}
