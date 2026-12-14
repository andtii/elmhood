// The road bridges on the light ground, on the real region: what the files say of each (judged once by the pipeline,
// tools/pipeline/src/far-bridges.ts), the one on the road Älmhult-Diö over Södra stambanan, and how a cell lays them.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIGHT, railsNear, roadsNear } from './lightWork.ts';
import { pointsOf, type FarRoad } from './roads.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const bridges = readdirSync(resolve(root, 'town/far')).filter((n) => /^r-?\d+_-?\d+\.json$/.test(n))
    .flatMap((n) => (JSON.parse(readFileSync(resolve(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads).filter((r) => r.b);

describe('bridges on the light ground', () => {
    it('every road bridge out there is judged: on the ground, or a reason for its gap', () => {
        const why: Record<string, number> = {};
        for (const r of bridges) why[String(r.b)] = (why[String(r.b)] ?? 0) + 1;
        expect(why['1']).toBeUndefined();
        expect(why.rail).toBe(5);
        expect(why.ground).toBeGreaterThan(90);
    });

    it('the bridge over Södra stambanan on the road Älmhult-Diö keeps its gap: the line is at ground level there (it needs ramps)', () => {
        const bridge = bridges.find((r) => pointsOf(r).some(([x, z]) => Math.hypot(x - 2895, z + 5530) < 30))!;
        expect(bridge.b).toBe('rail');
    });

    it('every cell lays its own part of a bridge on the ground, and none of one with a gap', () => {
        for (const r of bridges) {
            const pts = pointsOf(r), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
            let laid = 0;
            for (let tx = Math.floor(Math.min(...xs) / LIGHT); tx <= Math.floor(Math.max(...xs) / LIGHT); tx++)
                for (let ty = Math.floor(-Math.max(...zs) / LIGHT); ty <= Math.floor(-Math.min(...zs) / LIGHT); ty++) {
                    const x0 = tx * LIGHT, z0 = -(ty + 1) * LIGHT;
                    // (a level crossing's gap is the ground's own rule: none of these cross the line at its level)
                    laid += roadsNear([r], x0, z0, railsNear(line.edges, tx, ty), () => 0).parts.length;
                }
            if (r.b === 'ground') expect(laid).toBeGreaterThan(0);
            else expect(laid).toBe(0);
        }
    });
});
