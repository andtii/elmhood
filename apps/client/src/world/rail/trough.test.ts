// The cable trough on the committed tracks: along one side of the line, clear of the tracks and the masts, in long pieces, and light.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { SurfaceBuilder } from '../ground/builder.ts';
import { sampleGrid } from '../terrain.ts';
import { getCatenary } from './catenary.ts';
import { nearestTrack, rail, type RailData } from './railData.ts';
import { edgeSections, landBy, toBorder } from './trackMesh.ts';
import { hasTrough, layTrough, sinks, TROUGH, troughIn, troughSide } from './trough.ts';

const line = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData;

describe('the cable trough', () => {
    it.each([['Älmhult', rail], ['the line', line]] as const)('lies clear of every track and mast, on one side only: %s', (_, data) => {
        const masts = getCatenary(data).masts, wrong: string[] = [];
        let long = 0, all = 0;
        for (const e of data.edges) for (const S of edgeSections(e)) {
            if (e.kind === 'main') all++;
            if (!hasTrough(e, S, data, () => false)) continue;
            long++;
            const s = troughSide(S), x = S.x - S.tz * s * TROUGH, z = S.z + S.tx * s * TROUGH;
            if (nearestTrack(x, z, 3, undefined, data)) wrong.push(`${x.toFixed(0)}, ${z.toFixed(0)}: by a track`);
            if (masts.some((m) => Math.hypot(m.x - x, m.z - z) < 0.45)) wrong.push(`${x.toFixed(0)}, ${z.toFixed(0)}: in a mast`);
        }
        expect(wrong).toEqual([]);
        // one of the two tracks has it, nearly everywhere
        expect(long / all).toBeGreaterThan(0.2); expect(long / all).toBeLessThan(0.55);
    });
    it('stands a little over the ground, and costs few triangles', () => {
        const b = new SurfaceBuilder(), S = (z: number) => ({ x: 0, y: 10, z, tx: 0, tz: 1, s: z });
        layTrough(b, S(0), S(3), () => 9, () => 100, 5.3, [true, false]);
        expect(b.triangles).toBe(8);
        const ys = b.pos.filter((_, k) => k % 3 === 1);
        expect(Math.max(...ys)).toBeCloseTo(9.05); expect(Math.min(...ys)).toBeLessThan(8.8);
    });
    it('goes down into the earth before a platform, and is as it was away from one', () => {
        const S = (z: number) => ({ x: 0, y: 10, z, tx: 0, tz: 1, s: z }), walled = (_: number, z: number) => z > 20;
        expect(sinks(S(0), walled)).toBe(0); expect(sinks(S(40), () => false)).toBe(0);
        expect(sinks(S(14), walled)).toBeGreaterThan(0.2); expect(sinks(S(17), walled)).toBeCloseTo(0.6);
        const b = new SurfaceBuilder();
        layTrough(b, S(15.5), S(18), () => 9, () => 100, 5.3, [false, true], (q) => sinks(q, walled));
        expect(Math.max(...b.pos.filter((_, k) => k % 3 === 1))).toBeLessThan(8.7);
    });
    it('goes on at the same height where one tile ends and the next begins, and is not under the ground', () => {
        const tiles = readdirSync(resolve(process.cwd(), '../../town/tiles')), ends = new Map<string, number[]>();
        let under = 0, all = 0;
        for (const id of tiles) {
            const t = JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8')) as GenTile, g = t.terrain[0]!, m = t.bounds;
            for (const e of rail.edges) {
                if (!e.pts.some((p) => p[0] > m.minX - 30 && p[0] < m.maxX + 30 && p[2] > m.minZ - 30 && p[2] < m.maxZ + 30)) continue;
                const S = edgeSections(e);
                for (const [a, b, first, last] of troughIn(S, m, (i) => hasTrough(e, S[i]!, rail, () => false))) {
                    const q = new SurfaceBuilder();
                    layTrough(q, a, b, (Q, o, d) => landBy(g, Q, o, d), (Q) => toBorder(g, Q, troughSide(Q) * TROUGH), 5.3, [first, last]);
                    // (a's and b's own corners, by the kerb's side)
                    for (const [k, s] of [[0, a], [3, b]] as const) {
                        const o = troughSide(s) * TROUGH, x = s.x - s.tz * o, z = s.z + s.tx * o, y = q.pos[k * 3 + 1]!;
                        all++;
                        if (y < sampleGrid(g, x, z) + 0.01) under++;
                        if (toBorder(g, s, o) < 0.001) { const key = `${x.toFixed(1)},${z.toFixed(1)}`; ends.set(key, [...ends.get(key) ?? [], y]); }
                    }
                }
            }
        }
        const steps = [...ends.values()].filter((y) => y.length === 2).map(([p, q]) => Math.abs(p! - q!));
        expect(steps.length).toBeGreaterThan(15);
        expect(Math.max(...steps)).toBeLessThan(0.02);
        expect(all).toBeGreaterThan(1500);
        expect(under).toBe(0);
    });
});
