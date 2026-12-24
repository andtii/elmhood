// The give-way signs out in the country: who has one by the rule, on the right of whoever comes, clear of every road.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { OFF, OUT, countrySigns } from './countrySigns.ts';
import { mouthsOf } from './roadEnds.ts';
import { asDrawn } from './roadLook.ts';
import { pointsOf, roadMesh, type FarRoad } from './roads.ts';
import { roadsNear } from './lightWork.ts';
import { outline } from '../props/signFaces.ts';
import { yieldPost } from '../props/signModel.ts';

const road = (k: string, p: [number, number][], over: Partial<FarRoad> = {}): FarRoad => ({ k, w: 6, l: 2, p: p.flatMap(([x, z]) => [x * 10, z * 10]), ...over });
/** A main road to the east with a smaller one coming up on it from the south, at (100, 100). */
const main = (k = 'tertiary') => road(k, [[0, 100], [100, 100], [200, 100]]), side = (k: string, over: Partial<FarRoad> = {}) => road(k, [[100, 200], [100, 100]], over);

describe('give-way signs in the country', () => {
    it('one where a paved public road comes out on a larger one, on the right of whoever comes, facing them', () => {
        const [s, ...more] = countrySigns([main(), side('unclassified')]);
        expect(more).toEqual([]);
        expect(s!.x).toBeCloseTo(100 + 3 + OUT);                       // coming north, east is on the right
        expect(s!.z).toBeGreaterThan(104); expect(s!.z).toBeLessThan(114);
        expect(Math.cos(s!.yaw)).toBeCloseTo(1);                        // its front looks south
    });

    it('none for gravel, private ways and tracks, nor where a small road meets another, nor on a way out', () => {
        for (const roads of [[main(), side('unclassified', { g: 1 })], [main(), side('service')], [main(), side('track')], [main('unclassified'), side('residential')],
            [main('unclassified'), side('unclassified')], [main(), side('tertiary')]]) expect(countrySigns(roads)).toEqual([]);
        // one way: up to the junction, and away from it
        expect(countrySigns([main('primary'), side('primary_link', { o: 1 })])).toHaveLength(1);
        expect(countrySigns([main('primary'), road('primary_link', [[100, 100], [100, 200]], { o: 1 })])).toHaveLength(0);
    });

    it('both ways where it goes on over the larger one', () => {
        expect(countrySigns([main('primary'), road('tertiary', [[100, 0], [100, 100], [100, 200]])]).map((s) => Math.round(Math.cos(s.yaw))).sort()).toEqual([-1, 1]);
    });

    it('in the region: some 180, clear of every road and mouth, no two in one place', () => {
        const far = resolve(process.cwd(), '../../town/far'), all: { x: number; z: number }[] = [], bad: string[] = [];
        for (const f of readdirSync(far)) if (/^r.*\.json$/.test(f)) {
            const roads = asDrawn((JSON.parse(readFileSync(`${far}/${f}`, 'utf8')) as { roads: FarRoad[] }).roads), mouths = mouthsOf(roads);
            for (const s of countrySigns(roads)) {
                if (roads.some((r) => lineDist(pointsOf(r), s.x, s.z) < r.w / 2 + Math.min(OUT, OFF) - 0.25) || mouths.some((m) => Math.hypot(m.x - s.x, m.z - s.z) < m.r)
                    || all.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 3)) bad.push(`${f} ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
                all.push(s);
            }
        }
        expect(bad).toEqual([]);
        expect(all.length).toBeGreaterThan(150); expect(all.length).toBeLessThan(230);
    });

    it('stands on the ground in the crosses\' mesh, in the one cell it is in, and is solid', () => {
        const roads = [main(), side('unclassified')], signs = countrySigns(roads), n = 51, heights = new Array<number>(n * n).fill(50);
        const cell = (x0: number) => { const { parts } = roadsNear(roads, x0, 0, new Float32Array(0), () => 50); return parts.length ? roadMesh({ x0, z0: 0, step: 5, n, heights }, parts, [], [], () => 50, [], [], [], [], signs) : null; };
        const m = cell(0)!, c = m.crosses!;
        expect(c.idx.length).toBe(yieldPost().idx.length);
        const ys = c.pos.filter((_, i) => i % 3 === 1);
        expect(Math.min(...ys)).toBeCloseTo(49.8); expect(Math.max(...ys)).toBeCloseTo(52.8);
        expect(m.solid).not.toBeNull();
        expect(cell(250)?.crosses ?? null).toBeNull();
    });

    it('its front is one whole plate, the red round the yellow', () => {
        const g = yieldPost(), at = (i: number) => g.pos.slice(i * 3, i * 3 + 3);
        let front = 0;
        for (let t = 0; t < g.idx.length; t += 3) {
            const [a, b, c] = [at(g.idx[t]!), at(g.idx[t + 1]!), at(g.idx[t + 2]!)];
            if ([a, b, c].some((p) => Math.abs(p[2]! - 0.064) > 1e-9)) continue;
            const area = ((b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!)) / 2;
            expect(area).toBeGreaterThan(-1e-9);                         // wound to face whoever comes
            front += area;
        }
        const o = outline('tri');
        expect(front).toBeCloseTo(o.reduce((s, [x, y], i) => { const [u, v] = o[(i + 1) % o.length]!; return s + (x * v - y * u) / 2e4; }, 0), 6);
    });
});
