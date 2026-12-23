// Roads that meet, and roads that run into a town's tile: no wedge of grass between them (roadEnds.ts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIGHT, roadsNear } from './lightWork.ts';
import { endOf } from './roadEnds.ts';
import { ROAD_ROUGH, pointsOf, roadMesh, type FarRoad } from './roads.ts';

const n = 51, step = 5, flat = (x0: number, z0: number) => ({ x0, z0, step, n, heights: new Array(n * n).fill(50) });
const road = (p: [number, number][], over: Partial<FarRoad> = {}): FarRoad => ({ k: 'unclassified', w: 6.5, l: 1, p: p.flatMap(([x, z]) => [x * 10, z * 10]), ...over });
type Mesh = NonNullable<ReturnType<typeof roadMesh>>;
const lay = (roads: FarRoad[], x0 = 0, z0 = 0) => roadMesh(flat(x0, z0), roadsNear(roads, x0, z0, new Float32Array(0), () => 50).parts)!;
/** Is (x, z) under a triangle of the road's surface? */
function covered(m: Mesh, x: number, z: number): boolean {
    for (let t = 0; t < m.idx.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => [m.pos[m.idx[t + k]! * 3]!, m.pos[m.idx[t + k]! * 3 + 2]!]) as [[number, number], [number, number], [number, number]];
        const s = (p: [number, number], q: [number, number]) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
        if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-3) continue;
        const u = s(a, b), v = s(b, c), w = s(c, a);
        if ((u >= -1e-4 && v >= -1e-4 && w >= -1e-4) || (u <= 1e-4 && v <= 1e-4 && w <= 1e-4)) return true;
    }
    return false;
}

describe('where country roads meet', () => {
    // beside Linnés Råshult's old house: two pieces of one road meet in a bend of 35°
    const a = road([[60, 60], [100, 100]]), b = road([[100, 100], [160, 110]]);
    it('the outside of the bend is road, and the two pieces do not lie over each other', () => {
        const both = lay([a, b]), out: [number, number] = [100 - 3 * 0.46, 100 + 3 * 0.89];
        expect(covered(both, ...out)).toBe(true);
        expect(covered(lay([a]), ...out) || covered(lay([b]), ...out)).toBe(false);          // (each alone ends square)
        let area = 0;
        const m = both;
        for (let t = 0; t < m.idx.length; t += 3) { const [i, j, k] = [m.idx[t]!, m.idx[t + 1]!, m.idx[t + 2]!]; if (Math.abs(m.srf[i * 3 + 1]! - ROAD_ROUGH) < 1e-4) area += /* (not what is mended on it) */ Math.abs((m.pos[j * 3]! - m.pos[i * 3]!) * (m.pos[k * 3 + 2]! - m.pos[i * 3 + 2]!) - (m.pos[j * 3 + 2]! - m.pos[i * 3 + 2]!) * (m.pos[k * 3]! - m.pos[i * 3]!)) / 2; }
        expect(area).toBeCloseTo(6.5 * (Math.hypot(40, 40) + Math.hypot(60, 10)), 1);
    });
    it('whichever way each is drawn', () => {
        const back = (r: FarRoad) => ({ ...r, p: pointsOf(r).reverse().flatMap(([x, z]) => [x * 10, z * 10]) });
        for (const l of [[back(a), b], [a, back(b)], [back(a), back(b)], [b, a]]) expect(covered(lay(l), 100 - 3 * 0.46, 100 + 3 * 0.89)).toBe(true);
    });
    it('a side road there is joined by neither: the two that run on are one', () => {
        const side = road([[100, 100], [95, 160]], { w: 3.5 });
        expect(endOf([a, b, side], [100, 100], [60, 60], 6.5).bend).toBeDefined();
        expect(endOf([a, b, side], [100, 100], [95, 160], 3.5)).toEqual({});
    });
    it('a hairpin and a bridge with a deck are left as they are', () => {
        expect(endOf([a, road([[100, 100], [60, 70]])], [100, 100], [60, 60], 6.5)).toEqual({});
        expect(endOf([a, { ...b, b: 'over' }], [100, 100], [60, 60], 6.5)).toEqual({});
    });
});

describe("where a country road runs into a town's tile", () => {
    it('it covers its whole width up to the edge, however it crosses', () => {
        // it ends at x = 250, crossing at 30° from the square
        const m = lay([road([[150, 100], [250, 157.735]])]);
        for (const z of [154.3, 157.7, 161.2]) expect(covered(m, 249.9, z), `${z}`).toBe(true);
        for (const z of [153, 162.5]) expect(covered(m, 249.9, z), `${z}`).toBe(false);
        for (let v = 0; v < m.pos.length; v += 3) expect(m.pos[v]).toBeLessThanOrEqual(LIGHT + 1e-6);      // and no farther
    });
    it('on the committed roads: every one that ends at a tile reaches the edge on both sides', () => {
        const town = join(import.meta.dirname, '../../../../../town'), has = (tx: number, ty: number) => existsSync(join(town, `tiles/${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}/tile.gen.json`));
        let seen = 0;
        for (const f of readdirSync(join(town, 'far')).filter((f) => /^r-?\d+_-?\d+\.json$/.test(f))) {
            const roads = (JSON.parse(readFileSync(join(town, 'far', f), 'utf8')) as { roads: FarRoad[] }).roads;
            for (const r of roads) {
                const p = pointsOf(r);
                for (const [e, q] of [[p[0]!, p[1]!], [p.at(-1)!, p.at(-2)!]] as const) {
                    const l = Math.hypot(e[0] - q[0], e[1] - q[1]), d = [(e[0] - q[0]) / l, (e[1] - q[1]) / l] as const;
                    const on = [e[0] + d[0] * 0.5, e[1] + d[1] * 0.5] as const;
                    if ((r.b && r.b !== 'ground') || !has(Math.floor(on[0] / 250), Math.floor(-on[1] / 250)) || has(Math.floor((e[0] - d[0] * 0.5) / 250), Math.floor(-(e[1] - d[1] * 0.5) / 250))) continue;
                    const { past, bend } = endOf(roads, e, q, r.w);
                    if (bend) continue;
                    seen++;
                    expect(past, `${f} ${e}`).toBeDefined();
                    // both corners of the end lie past the edge it crosses
                    const ax = Math.abs(e[0] - Math.round(e[0] / 250) * 250) < 0.06 ? 0 : 1, way = Math.sign(d[ax]!);
                    for (const s of [-1, 1]) expect((([past![0] - d[1] * s * r.w / 2, past![1] + d[0] * s * r.w / 2][ax]!) - e[ax]!) * way, `${f} ${e}`).toBeGreaterThan(0);
                }
            }
        }
        expect(seen).toBeGreaterThan(60);
    });
});
