// The ground of every tile of the town as it is drawn, made once for all that is looked for in it (making it is most of
// the time): where a path meets another path, a drive, a square, a street or a zebra only one surface is there
// (layers.ts), two within millimetres of each other flicker; and nothing of furniture stands sunk in the street (tops.ts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BufferGeometry } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { workTile } from '../tileWork.ts';
import { signSpot } from '../props/signSpot.ts';
import { shapeGround } from './shape.ts';
import type { StreetData } from './streetPaint.ts';
import { OVER, propTops, topProps, type Surface } from './tops.ts';
import { trianglesAt } from './trianglesAt.ts';

// (what the kerbs of all of them are once kerbRuns has been over them)
const kerbs = vi.hoisted(() => ({ stubs: 0, gaps: 0, ends: 0 }));
vi.mock('./kerbRuns.ts', async (real) => {
    const m = await real<typeof import('./kerbRuns.ts')>();
    return { ...m, kerbRuns: (p: Parameters<typeof m.kerbRuns>[0]) => { const low = m.kerbRuns(p), n = m.shortRuns(p); kerbs.stubs += n.stubs; kerbs.gaps += n.gaps; kerbs.ends += n.ends; return low; } };
});

const TILES = resolve(process.cwd(), '../../town/tiles');
const json = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined);
type Parts = { pos: ArrayLike<number>; col: ArrayLike<number>; srf: ArrayLike<number>; idx: ArrayLike<number> };
type Tri = { p: number[]; look: string; path: boolean };
/** Two surfaces closer than this (m) are at the mercy of the depth buffer; a path stays 1 cm under a street. */
const APART = 0.009, CELL = 2, STEP = 0.5;

/** How high `t` is at (x, z); NaN beside it. */
function heightOn({ p }: Tri, x: number, z: number): number {
    const d = (p[5]! - p[8]!) * (p[0]! - p[6]!) + (p[6]! - p[3]!) * (p[2]! - p[8]!);
    const u = ((p[5]! - p[8]!) * (x - p[6]!) + (p[6]! - p[3]!) * (z - p[8]!)) / d, v = ((p[8]! - p[2]!) * (x - p[6]!) + (p[0]! - p[6]!) * (z - p[8]!)) / d;
    return u >= 0 && v >= 0 && u + v <= 1 ? u * p[1]! + v * p[4]! + (1 - u - v) * p[7]! : NaN;
}

/** Spots where a path lies within APART of something that looks different, or above it. */
function clashes(...parts: Parts[]): { n: number; paths: number; first: string } {
    const cells = new Map<number, { a: number; b: number; paths: Tri[]; others: Tri[] }>();
    let n = 0, paths = 0, first = '';
    // the paths first: only the squares they reach are looked at
    for (const path of [true, false]) for (const { pos, col, srf, idx } of parts) for (let i = 0; i < idx.length; i += 3) {
        const v = idx[i]! * 3, w = idx[i + 1]! * 3, q = idx[i + 2]! * 3;
        if (Math.abs(srf[v + 1]! - 0.95) < 1e-6 !== path) continue;
        const p = [pos[v]!, pos[v + 1]!, pos[v + 2]!, pos[w]!, pos[w + 1]!, pos[w + 2]!, pos[q]!, pos[q + 1]!, pos[q + 2]!];
        if (Math.abs((p[3]! - p[0]!) * (p[8]! - p[2]!) - (p[5]! - p[2]!) * (p[6]! - p[0]!)) < 1e-4) continue;   // a kerb's side
        let tri: Tri | null = null;
        const x1 = Math.max(p[0]!, p[3]!, p[6]!) / CELL, z1 = Math.max(p[2]!, p[5]!, p[8]!) / CELL;
        for (let a = Math.floor(Math.min(p[0]!, p[3]!, p[6]!) / CELL); a <= x1; a++) for (let b = Math.floor(Math.min(p[2]!, p[5]!, p[8]!) / CELL); b <= z1; b++) {
            const key = (a + 32768) * 65536 + b + 32768;
            let cell = cells.get(key);
            if (!cell) { if (!path) continue; cells.set(key, cell = { a, b, paths: [], others: [] }); }
            cell[path ? 'paths' : 'others'].push(tri ??= { p, look: `${srf[v]} ${col[v]!.toFixed(3)}`, path });
        }
    }
    for (const c of cells.values()) for (let x = c.a * CELL + 0.137; x < (c.a + 1) * CELL; x += STEP) for (let z = c.b * CELL + 0.113; z < (c.b + 1) * CELL; z += STEP) {
        const at = (l: Tri[]) => l.flatMap((t): [number, Tri][] => { const y = heightOn(t, x, z); return Number.isNaN(y) ? [] : [[y, t]]; });
        const on = at(c.paths);
        if (!on.length) continue;
        const all = [...on, ...at(c.others)];
        for (const [y, t] of on) {
            paths++;
            const bad = all.find(([h, o]) => o.look !== t.look && (o.path || h - y < APART));
            if (bad) { n++; first ||= `at ${x.toFixed(1)}, ${z.toFixed(1)}: ${t.look} and ${bad[1].look}, ${((bad[0] - y) * 1000).toFixed(0)} mm over it`; }
        }
    }
    return { n, paths, first };
}

/** How many square metres of the paths of `parts` in `t` the ground comes up through. */
function grass(t: GenTile, { pos, srf, idx }: Parts): number {
    let m2 = 0;
    for (let i = 0; i < idx.length; i += 3) {
        const c = [0, 1, 2].map((k) => idx[i + k]! * 3) as [number, number, number], [a, b, d] = c;
        if (Math.abs(srf[a + 1]! - 0.95) > 1e-6) continue;
        const area = Math.abs((pos[b]! - pos[a]!) * (pos[d + 2]! - pos[a + 2]!) - (pos[b + 2]! - pos[a + 2]!) * (pos[d]! - pos[a]!)) / 2, n = Math.ceil(Math.sqrt(area) * 3);
        for (let u = 0; u < n; u++) for (let v = 0; v < n - u; v++) {
            const w = [1 - (u + v + 0.66) / n, (u + 0.33) / n, (v + 0.33) / n], [x, y, z] = [0, 1, 2].map((k) => c.reduce((s, q, j) => s + pos[q + k]! * w[j]!, 0)) as [number, number, number];
            // (beyond the tile's edge the ground is its neighbour's)
            if (x > t.bounds.minX && x < t.bounds.maxX && z > t.bounds.minZ && z < t.bounds.maxZ && sampleGrid(t.terrain[0]!, x, z) > y) m2 += (area * 2) / (n * (n + 1));
        }
    }
    return m2;
}

/** The furniture of `t` that stands below the street's surface under its middle; how much was looked at and how much of it was lifted. */
function sunk(t: GenTile, streets: StreetData | undefined, surfaces: (Surface | null)[]) {
    let n = 0, lifted = 0;
    const low: string[] = [], near = surfaces.map((s) => s && trianglesAt(s.position, s.index));
    topProps(t, propTops(t, streets, surfaces));
    for (const p of t.props) {
        if (p.y !== undefined) continue;
        n++;
        // (a bus stop's sign where it stands: props/signSpot.ts)
        const [x, z] = p.kind === 'bus_stop' ? signSpot(p.p[0], p.p[1], t.props) : p.p, land = sampleGrid(t.terrain[0], x, z), y = p.top ?? land;
        if (p.top !== undefined) lifted++;
        // the highest surface triangle over its middle, found the long way
        let under = land;
        surfaces.forEach((s, i) => {
            if (!s) return;
            const v = s.position, ix = s.index;
            for (const k of near[i]!(x, z)) {
                const a = ix[k]! * 3, b = ix[k + 1]! * 3, c = ix[k + 2]! * 3;
                const d = (v[b + 2]! - v[c + 2]!) * (v[a]! - v[c]!) + (v[c]! - v[b]!) * (v[a + 2]! - v[c + 2]!);
                if (Math.abs(d) < 1e-7) continue;
                const u = ((v[b + 2]! - v[c + 2]!) * (x - v[c]!) + (v[c]! - v[b]!) * (z - v[c + 2]!)) / d, w = ((v[c + 2]! - v[a + 2]!) * (x - v[c]!) + (v[a]! - v[c]!) * (z - v[c + 2]!)) / d;
                if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
                const h = u * v[a + 1]! + w * v[b + 1]! + (1 - u - w) * v[c + 1]!;
                if (h > under && h < land + OVER) under = h;
            }
        });
        if (y < under - 0.005) low.push(`${t.id} ${p.kind} ${p.id}: ${(under - y).toFixed(2)} m under`);
    }
    return { n, lifted, low };
}

let looked: { paths: number; grass: string[]; crossed: string[]; props: number; lifted: number; low: string[] } | undefined;
/** Every tile, gone through once: whichever test comes first does it. */
function everyTile() {
    if (looked) return looked;
    const o = { paths: 0, grass: [] as string[], crossed: [] as string[], props: 0, lifted: 0, low: [] as string[] };
    for (const id of readdirSync(TILES)) {
        const t = json(`${TILES}/${id}/tile.gen.json`) as GenTile | undefined;
        if (!t) continue;
        const streets = json(`${TILES}/${id}/streets.gen.json`) as StreetData | undefined, ground = shapeGround(t, streets), top = ground.surface,
            green = top ? grass(t, { pos: top.attributes.position!.array, col: [], srf: top.attributes.surf!.array, idx: top.index!.array }) : 0,
            // (the paint in a tunnel's trench or on a bridge may well lie under or over a path)
            c = clashes(...[[ground.surface, Infinity], [ground.marks, ground.onStreets]].flatMap(([g, most]) => { const q = g as BufferGeometry | null; return q ? [{ pos: q.attributes.position!.array, col: q.attributes.color!.array, srf: q.attributes.surf!.array, idx: (q.index!.array as Uint32Array).subarray(0, most as number) }] : []; }));
        o.paths += c.paths;
        if (green > 0.2) o.grass.push(`tile ${id}: ${green.toFixed(1)} m2`);
        if (c.n) o.crossed.push(`tile ${id} ${c.n} spots, ${c.first}`);
        if (!t.props.length) continue;
        const f = sunk(t, streets, [ground.surface, ground.structures].map((s) => s && { position: s.attributes.position!.array, index: s.index!.array }));
        o.props += f.n; o.lifted += f.lifted; o.low.push(...f.low);
    }
    return looked = o;
}

describe('paths that cross', () => {
    it('in no tile lie within millimetres of each other, of a street or of its paint', () => {
        const { paths, crossed } = everyTile();
        expect(crossed).toEqual([]);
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

    it('nor does the grass come up through a path or a drive', () => {
        expect(everyTile().grass).toEqual([]);
        for (const id of ['+2_+6', '-5_-4', '-2_+2']) {
            const t = json(`${TILES}/${id}/tile.gen.json`) as GenTile, w = workTile({ tile: t, streets: json(`${TILES}/${id}/streets.gen.json`), hand: [], shops: [], gardens: true }), a = w.surface!.attributes;
            expect(grass(t, { pos: a.position!.array, col: [], srf: a.surf!.array, idx: w.surface!.index! }), `tile ${id}`).toBeLessThan(0.2);
        }
    }, 120_000);
});

describe('what furniture stands on', () => {
    it('in every tile: nothing of furniture stands below the street surface under its middle', () => {
        const { props, lifted, low } = everyTile();
        expect(props).toBeGreaterThan(3000);
        expect(lifted).toBeGreaterThan(1500);
        expect(low.slice(0, 10)).toEqual([]);
    }, 120_000);
});

describe('the kerbs', () => {
    it('in no tile break off for a step or stand as a stub by themselves', () => {
        everyTile();
        expect(kerbs.stubs).toBe(0); expect(kerbs.gaps).toBe(0);
        expect(kerbs.ends).toBeGreaterThan(1000);   // (at drives into yards, lanes without a kerb, where a pavement ends)
    }, 120_000);
});
