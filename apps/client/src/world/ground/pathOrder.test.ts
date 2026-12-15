// Where a path meets another path, a drive, a square, a street or a zebra only one surface is there (layers.ts): two
// within millimetres of each other flicker. Every tile of the town, as it is drawn.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { workTile } from '../tileWork.ts';
import { buildRoads } from './roads.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { Layers } from './layers.ts';
import { SURF } from './surf.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const json = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined);
type Parts = { pos: ArrayLike<number>; col: ArrayLike<number>; srf: ArrayLike<number>; idx: ArrayLike<number> };
type Tri = { p: number[]; look: string; path: boolean };
/** Two surfaces closer than this (m) are at the mercy of the depth buffer; a path stays 1 cm under a street. */
const APART = 0.009, CELL = 2, STEP = 0.5;

/** Spots where a path lies within APART of something that looks different, or above it. */
function clashes(...parts: Parts[]): { n: number; paths: number; first: string } {
    const cells = new Map<string, Tri[]>();
    let n = 0, paths = 0, first = '';
    for (const { pos, col, srf, idx } of parts) for (let i = 0; i < idx.length; i += 3) {
        const p = [0, 1, 2].flatMap((k) => { const v = idx[i + k]! * 3; return [pos[v]!, pos[v + 1]!, pos[v + 2]!]; }), v = idx[i]! * 3;
        if (Math.abs((p[3]! - p[0]!) * (p[8]! - p[2]!) - (p[5]! - p[2]!) * (p[6]! - p[0]!)) < 1e-4) continue;   // a kerb's side
        const tri = { p, look: `${srf[v]} ${col[v]!.toFixed(3)}`, path: Math.abs(srf[v + 1]! - 0.95) < 1e-6 };
        const x = [p[0]!, p[3]!, p[6]!], z = [p[2]!, p[5]!, p[8]!];
        for (let a = Math.floor(Math.min(...x) / CELL); a <= Math.max(...x) / CELL; a++) for (let b = Math.floor(Math.min(...z) / CELL); b <= Math.max(...z) / CELL; b++) {
            const key = `${a} ${b}`;
            (cells.get(key) ?? cells.set(key, []).get(key)!).push(tri);
        }
    }
    for (const [key, list] of cells) {
        if (!list.some((q) => q.path)) continue;
        const [a, b] = key.split(' ').map(Number) as [number, number];
        for (let x = a * CELL + 0.137; x < (a + 1) * CELL; x += STEP) for (let z = b * CELL + 0.113; z < (b + 1) * CELL; z += STEP) {
            const at: [number, Tri][] = [];
            for (const t of list) {
                const p = t.p, d = (p[5]! - p[8]!) * (p[0]! - p[6]!) + (p[6]! - p[3]!) * (p[2]! - p[8]!);
                const u = ((p[5]! - p[8]!) * (x - p[6]!) + (p[6]! - p[3]!) * (z - p[8]!)) / d, v = ((p[8]! - p[2]!) * (x - p[6]!) + (p[0]! - p[6]!) * (z - p[8]!)) / d;
                if (u >= 0 && v >= 0 && u + v <= 1) at.push([u * p[1]! + v * p[4]! + (1 - u - v) * p[7]!, t]);
            }
            for (const [y, t] of at) if (t.path) {
                paths++;
                const bad = at.find(([h, o]) => o.look !== t.look && (o.path || h - y < APART));
                if (bad) { n++; first ||= `at ${x.toFixed(1)}, ${z.toFixed(1)}: ${t.look} and ${bad[1].look}, ${((bad[0] - y) * 1000).toFixed(0)} mm over it`; }
            }
        }
    }
    return { n, paths, first };
}

describe('paths that cross', () => {
    it('in no tile lie within millimetres of each other, of a street or of its paint', () => {
        let paths = 0;
        for (const id of readdirSync(TILES)) {
            const t = json(`${TILES}/${id}/tile.gen.json`) as GenTile | undefined;
            if (!t) continue;
            const surface = new SurfaceBuilder(), marks = new SurfaceBuilder();
            buildRoads(t, surface, marks, json(`${TILES}/${id}/streets.gen.json`));
            const c = clashes(surface, marks);
            paths += c.paths;
            expect(c.n, `tile ${id} ${c.first}`).toBe(0);
        }
        expect(paths).toBeGreaterThan(100_000);
    }, 120_000);

    it('nor do the gardens\' own paths and drives', () => {
        for (const id of ['+2_+0', '+1_+1', '+1_+2']) {
            const w = workTile({ tile: json(`${TILES}/${id}/tile.gen.json`), streets: json(`${TILES}/${id}/streets.gen.json`), hand: [], shops: [], gardens: true });
            expect(w.gardens.length).toBeGreaterThan(0);
            const a = w.surface!.attributes, c = clashes({ pos: a.position!.array, col: a.color!.array, srf: a.surf!.array, idx: w.surface!.index! });
            expect(c.n, `tile ${id} ${c.first}`).toBe(0);
        }
    });
});

describe('Layers', () => {
    /** a flat square from (x, 0) to (x + 2, 2) at height y */
    const square = (x: number, y: number, solid = false) => {
        const b = new SurfaceBuilder(), v = [[0, 0], [2, 0], [2, 2], [0, 2]].map(([a, c]) => b.v(x + a!, y, c!, 0, 1, 0, tint('#888888'), x + a!, c!, SURF.gravel, 0.95));
        b.triUp(v[0]!, v[1]!, v[2]!, solid); b.triUp(v[0]!, v[2]!, v[3]!, solid);
        return b;
    };
    const area = (b: SurfaceBuilder, idx = b.idx) => {
        let s = 0;
        for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => [b.pos[idx[i + k]! * 3]!, b.pos[idx[i + k]! * 3 + 2]!]); s += ((r![0]! - p![0]!) * (q![1]! - p![1]!) - (r![1]! - p![1]!) * (q![0]! - p![0]!)) / 2; }
        return s;   // > 0: facing up
    };
    const under = (low: SurfaceBuilder, clear?: number) => { const l = new Layers(), out = new SurfaceBuilder(); l.over(square(1, 0.03)); l.lay(low, out, clear); return out; };

    it('cuts away just what lies under, facing up, and leaves what is solid whole', () => {
        const out = under(square(0, 0.03, true));
        expect(area(out)).toBeCloseTo(2, 3);
        expect(area(out, out.solid)).toBeCloseTo(4, 6);
    });
    it('closes the seam where the two differ in height, seen from the lower side', () => {
        const faces = (b: SurfaceBuilder) => { const out: { x: number; y: number[]; nx: number }[] = [];
            for (let i = 0; i < b.idx.length; i += 3) {
                const [p, q, r] = [0, 1, 2].map((k) => b.pos.slice(b.idx[i + k]! * 3, b.idx[i + k]! * 3 + 3)) as [number[], number[], number[]];
                if (p[0] === q[0] && q[0] === r[0]) out.push({ x: p[0]!, y: [p[1]!, q[1]!, r[1]!], nx: Math.sign((q[1]! - p[1]!) * (r[2]! - p[2]!) - (q[2]! - p[2]!) * (r[1]! - p[1]!)) });
            }
            return out; };
        const high = faces(under(square(0, 0.05))), low = faces(under(square(0, 0.01)));
        expect(high.length).toBeGreaterThan(1);
        for (const f of high) { expect([f.x, f.nx]).toEqual([1, 1]); expect(Math.min(...f.y)).toBeCloseTo(0.03); expect(Math.max(...f.y)).toBeCloseTo(0.05); }
        for (const f of low) expect([f.x, f.nx]).toEqual([1, -1]);
        expect(low.length).toBe(high.length);
        expect(faces(under(square(0, 0.03))).length).toBe(0);
        expect(faces(under(square(0, 0.025), 0.01)).length).toBe(0);   // up to a street: its own side is there
    });
    it('leaves what is clear of the upper one, or beside it', () => {
        expect(area(under(square(0, 0), 0.01))).toBeCloseTo(4, 6);
        expect(area(under(square(0, 0.025), 0.01))).toBeCloseTo(2, 3);
        expect(area(under(square(0, 0.05), 0.01))).toBeCloseTo(2, 3);
        expect(under(square(5, 0.03)).triangles).toBe(2);
    });
});
