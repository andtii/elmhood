// The cable trough on the committed tracks: along one side of the line, clear of the tracks and the masts, in long pieces, and light.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SurfaceBuilder } from '../ground/builder.ts';
import { getCatenary } from './catenary.ts';
import { nearestTrack, rail, type RailData } from './railData.ts';
import { edgeSections } from './trackMesh.ts';
import { hasTrough, layTrough, TROUGH, troughSide } from './trough.ts';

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
        layTrough(b, S(0), S(3), () => 9, 5.3, [true, false]);
        expect(b.triangles).toBe(8);
        const ys = b.pos.filter((_, k) => k % 3 === 1);
        expect(Math.max(...ys)).toBeCloseTo(9.05); expect(Math.min(...ys)).toBeLessThan(8.8);
    });
});
