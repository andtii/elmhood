// The snow stakes along the country roads: in the winter only, at the edge of the paved public ones, clear of what comes out on them.
import { describe, expect, it } from 'vitest';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { stakesOut } from '../../sky/season.ts';
import { countrySigns } from './countrySigns.ts';
import type { Crossing } from './crossings.ts';
import { roadsNear } from './lightWork.ts';
import { mouthsOf } from './roadEnds.ts';
import { STAKE, snowStake } from './roadLook.ts';
import { pointsOf, roadMesh, type FarRoad } from './roads.ts';

const road = (k: string, p: [number, number][], over: Partial<FarRoad> = {}): FarRoad => ({ k, w: 6, l: 2, p: p.flatMap(([x, z]) => [x * 10, z * 10]), ...over });
const heights = new Array<number>(51 * 51).fill(50), g = { x0: 0, z0: 0, step: 5, n: 51, heights };
const lay = (roads: FarRoad[], winter: boolean, crossings: Crossing[] = []) => roadMesh(g, roadsNear(roads, 0, 0, new Float32Array(0), () => 50).parts, [], [], () => 50, [], crossings, [], [], countrySigns(roads), undefined, winter)!;
const orange = snowStake(0).col.slice(0, 3);
/** Where they stand: the orange under the ground, a stake's feet together. */
function feet(roads: FarRoad[], crossings: Crossing[] = []): [number, number][] {
    const m = lay(roads, true, crossings), out: [number, number][] = [];
    for (let v = 0; v < m.pos.length / 3; v++) {
        if (m.pos[v * 3 + 1]! > 49.9 || orange.some((c, k) => Math.abs(m.col[v * 3 + k]! - c) > 1e-5)) continue;
        const x = m.pos[v * 3]!, z = m.pos[v * 3 + 2]!;
        if (!out.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.2)) out.push([x, z]);
    }
    return out;
}

describe('snow stakes', () => {
    it('stand from 1 November to 15 April', () => {
        expect(['2026-11-01', '2026-12-24', '2027-01-20', '2027-04-15'].every(stakesOut)).toBe(true);
        expect(['2026-10-31', '2027-04-16', '2027-07-01'].some(stakesOut)).toBe(false);
    });
    it('one every 50 m on either side at the asphalt\'s edge, in the roads\' own mesh, a dozen triangles each, and nothing to walk into', () => {
        const main = [road('tertiary', [[-50, 125], [300, 125]])], at = feet(main);
        expect(at).toHaveLength(10);
        for (const [, z] of at) expect(Math.abs(Math.abs(z - 125) - 3 - STAKE.out)).toBeLessThan(0.08);
        const [a, b] = [lay(main, false), lay(main, true)];
        expect((b.idx.length - a.idx.length) / 3).toBe(10 * 12);
        expect(b.crosses).toBeNull(); expect(b.solid).toEqual(a.solid);
    });
    it('none along gravel, drives and tracks', () => {
        for (const r of [road('unclassified', [[0, 125], [250, 125]], { g: 1 }), road('service', [[0, 125], [250, 125]]), road('track', [[0, 125], [250, 125]])]) expect(feet([r])).toEqual([]);
    });
    it('none in a mouth, on another road or by the rails', () => {
        const roads = [road('tertiary', [[0, 125], [125, 125], [250, 125]]), road('unclassified', [[125, 250], [125, 125]])], at = feet(roads);
        expect(at.length).toBeGreaterThan(8);
        for (const [x, z] of at) {
            for (const r of roads) expect(lineDist(pointsOf(r), x, z)).toBeGreaterThan(r.w / 2 + 0.2);
            for (const m of mouthsOf(roads)) expect(Math.hypot(m.x - x, m.z - z)).toBeGreaterThan(m.r - 0.8);
        }
        const by = feet(roads)[0]!, rails = { x: by[0], z: by[1], ux: 1, uz: 0, w: 6, kind: 'tertiary', tracks: [] } as unknown as Crossing;
        expect(feet(roads, [rails]).every(([x, z]) => Math.hypot(x - by[0], z - by[1]) > 11.8)).toBe(true);
    });
});
