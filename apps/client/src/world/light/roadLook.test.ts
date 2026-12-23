// Country roads as they are drawn: how wide, the mouths where they meet, what lies along their edges. On made-up roads, and on every road between the towns.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { roadsNear } from './lightWork.ts';
import { mouthOf, outOf, shaped, FLARE, type Laid } from './roadEnds.ts';
import { asDrawn, SHOULDER } from './roadLook.ts';
import { middleLine, pointsOf, roadMesh, type FarRoad, type RoadMesh } from './roads.ts';

type XZ = [number, number];
const n = 51, step = 5, flat = { x0: 0, z0: 0, step, n, heights: new Array(n * n).fill(50) };
const road = (p: XZ[], over: Partial<FarRoad> = {}): FarRoad => ({ k: 'unclassified', w: 6.5, l: 2, p: p.flatMap(([x, z]) => [x * 10, z * 10]), ...over });
const partsOf = (roads: FarRoad[]) => roadsNear(roads, 0, 0, new Float32Array(0), () => 50).parts, lay = (roads: FarRoad[]) => roadMesh(flat, partsOf(roads))!;
/** The corners of a mesh that lie `lift` over the ground, of a kind. */
const corners = (m: RoadMesh, kind: number) => Array.from({ length: m.pos.length / 3 }, (_, v) => v).filter((v) => m.srf[v * 3] === kind).map((v) => ({ x: m.pos[v * 3]!, y: m.pos[v * 3 + 1]! - 50, z: m.pos[v * 3 + 2]!, r: m.col[v * 3]! }));

describe('country roads as they are drawn', () => {
    it('the small ones are narrower than the file has them, and have no line in the middle', () => {
        const [gravel, paved, large, drive] = asDrawn([road([[0, 0], [1, 0]], { g: 1 }), road([[0, 0], [1, 0]]), road([[0, 0], [1, 0]], { k: 'tertiary' }), road([[0, 0], [1, 0]], { k: 'service', w: 3.5, l: 1 })]);
        expect([gravel!.w, paved!.w, large!.w, drive!.w]).toEqual([5, 6, 6.5, 3.5]);
        expect([paved, large].map((r) => middleLine(r!))).toEqual([false, true]);
    });

    const main = road([[0, 100], [120, 100], [250, 100]], { k: 'tertiary' }), side = road([[120, 100], [120, 200]], { g: 1 });
    it('a gravel road ends where the asphalt it comes out on does, wider there, and lies under it', () => {
        const [t, s] = asDrawn([main, side]), m = lay([t!, s!]), g = corners(m, 2).filter((c) => c.y > 0.045);
        const near = Math.min(...g.map((c) => c.z));
        expect(near).toBeCloseTo(103.1, 2);
        const across = (z: number) => { const l = g.filter((c) => Math.abs(c.z - z) < 0.05).map((c) => c.x); return Math.max(...l) - Math.min(...l); };
        expect(across(near)).toBeCloseTo(5 + 2 * FLARE.road, 0);
        expect(across(150)).toBeCloseTo(5, 0);
    });

    it('along the asphalt lies gravel on both sides, a line within its edge, but neither before the mouth', () => {
        const m = lay(asDrawn([main, side])), low = corners(m, 2).filter((c) => c.y < 0.045), on = (s: 1 | -1) => low.filter((c) => (c.z - 100) * s > 0);
        expect(on(-1).some((c) => Math.abs(c.x - 120) < 3)).toBe(true);
        expect(on(1).length).toBeGreaterThan(20);
        expect(on(1).filter((c) => Math.abs(c.x - 120) < 4.5)).toEqual([]);
        for (const c of low) { expect(Math.abs(c.z - 100)).toBeGreaterThan(3.24); expect(Math.abs(c.z - 100)).toBeLessThan(3.66); }
        const lines = corners(m, 4).filter((c) => Math.abs(c.z - 100) > 1);
        expect(lines.length).toBeGreaterThan(200);
        expect(lines.filter((c) => c.z > 100 && Math.abs(c.x - 120) < 4.5)).toEqual([]);
        expect(SHOULDER).toHaveLength(2);
    });

    it('a road that comes in along another is left as it is, and one that goes on as another has no mouth', () => {
        const [t] = asDrawn([main]), slip = road([[120, 100], [200, 125]]), on = road([[250, 100], [400, 110]], { k: 'tertiary' });
        const d: XZ = [0.954, 0.298];
        expect(outOf(mouthOf([t!, slip], slip, [120, 100], d)!, d)).toBeNull();
        expect(mouthOf([t!, on], on, [250, 100], [1, 0.07])).toBeNull();
    });

    it('is as wide as the town has it at the edge of a tile, and narrows after', () => {
        const [r] = asDrawn([road([[0, 60], [250, 60]], { g: 1 })]), l = shaped(partsOf([r!])[0]!, r!.w);
        expect(l.w[0]).toBeCloseTo(6.5); expect(l.w.at(-1)).toBeCloseTo(6.5); expect(Math.min(...l.w)).toBeCloseTo(5);
    });

    it('every road between the towns keeps its way: no part turns back, is wider than its mouth, or leaves its line', () => {
        const far = resolve(process.cwd(), '../../town/far'), bad: string[] = [];
        let mouths = 0;
        for (const f of readdirSync(far).filter((q) => /^r-?\d.*json$/.test(q))) {
            const roads = asDrawn((JSON.parse(readFileSync(`${far}/${f}`, 'utf8')) as { roads: FarRoad[] }).roads);
            for (const { r, ...part } of roads.flatMap((q) => { const [x, z] = pointsOf(q)[0]!; return roadsNear([q, ...roads.filter((o) => o !== q)], Math.floor(x / 250) * 250, Math.floor(z / 250) * 250, new Float32Array(0), () => 50).parts.filter((p) => p.r === q); })) {
                const l = shaped(part as Laid, r.w), line = (part as Laid).pts, say = (what: string) => bad.push(`${f} ${r.k} ${line[0]!.map(Math.round)}: ${what}`);
                if (l.first || l.last) mouths++;
                if (l.pts.length < 2 || l.w.length !== l.pts.length) { say('nothing left'); continue; }
                if (l.w.some((w) => !(w >= r.w - 0.01 && w <= Math.max(r.full ?? 0, 6.5, r.w + 2 * FLARE.road) + 0.01))) say(`${l.w}`);
                if (l.pts.some((p) => lineDist(line, ...p) > 0.6)) say('off its line');
                for (const c of [...l.first ?? [], ...l.last ?? []]) if (lineDist(line, ...c) > r.w / 2 + FLARE.road + 2) say(`a corner ${lineDist(line, ...c)} m out`);
            }
        }
        expect(bad).toEqual([]);
        expect(mouths).toBeGreaterThan(500);
    });
});
