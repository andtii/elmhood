// The roads on the light ground lie exactly on the ground drawn, leave gaps where they should, and keep trees off.
import { describe, expect, it } from 'vitest';
import { sampleGrid } from '../terrain.ts';
import { LINE_W, middleLine, onRoad, pointsOf, MEND_LIFT, ROAD_LIFT, ROAD_ROUGH, PAINT_LIFT, SHOULDER_LIFT, roadMesh, withoutGaps, type FarRoad, type RoadMesh } from './roads.ts';
import { strip } from '../ground/strip.ts';
import { roadsNear } from './lightWork.ts';

const n = 11, step = 5;
// a bumpy slope: steep enough that a ribbon laid from the line's own heights would sink and float
const heights = Array.from({ length: n * n }, (_, k) => { const i = k % n, j = Math.floor(k / n); return 100 + i * 0.8 + Math.sin(i * 1.7 + j) * 1.5; });
const g = { x0: 0, z0: 0, step, n, heights };
const grid = { origin: [0, 0] as [number, number], step, n, heights };
const road = (p: [number, number][], over: Partial<FarRoad> = {}): FarRoad => ({ k: 'tertiary', w: 6, l: 2, p: p.flatMap(([x, z]) => [x * 10, z * 10]), ...over });
/** Which layer a corner is of: the road's own asphalt has its roughness, what is mended on it another (ground/mends.ts); beside it lies gravel (roadLook.ts). */
const isRoad = (m: RoadMesh, v: number) => m.srf[v * 3] === 0 && Math.abs(m.srf[v * 3 + 1]! - ROAD_ROUGH) < 1e-4;
const liftOf = (m: RoadMesh, v: number) => (m.srf[v * 3] === 2 ? SHOULDER_LIFT : m.srf[v * 3] === 4 ? PAINT_LIFT : isRoad(m, v) ? ROAD_LIFT : MEND_LIFT);

describe('roads on the light ground', () => {
    it('lie exactly on the ground drawn (its triangles), a lift above it, and are cut at its cell', () => {
        const r = road([[-10, 12.3], [20, 30.1], [60, 22.7]]);
        const m = roadMesh(g, [{ r, pts: pointsOf(r), s0: 0 }])!;
        expect(m.idx.length).toBeGreaterThan(0);
        let worst = 0;
        for (let v = 0; v < m.pos.length / 3; v++) {
            const x = m.pos[v * 3]!, y = m.pos[v * 3 + 1]!, z = m.pos[v * 3 + 2]!;
            expect(x).toBeGreaterThanOrEqual(-1e-6); expect(x).toBeLessThanOrEqual(50 + 1e-6);     // within the cell
            const lift = liftOf(m, v);
            worst = Math.max(worst, Math.abs(y - lift - sampleGrid(grid, x, z)));
        }
        expect(worst).toBeLessThan(1e-3);
        // and every triangle is flat on one ground triangle: its middle too
        for (let t = 0; t < m.idx.length; t += 3) {
            const a = m.idx[t]!, b = m.idx[t + 1]!, c = m.idx[t + 2]!;
            const x = (m.pos[a * 3]! + m.pos[b * 3]! + m.pos[c * 3]!) / 3, y = (m.pos[a * 3 + 1]! + m.pos[b * 3 + 1]! + m.pos[c * 3 + 1]!) / 3, z = (m.pos[a * 3 + 2]! + m.pos[b * 3 + 2]! + m.pos[c * 3 + 2]!) / 3;
            const lift = liftOf(m, a);
            expect(Math.abs(y - lift - sampleGrid(grid, x, z))).toBeLessThan(1e-3);
        }
    });

    it('cover the road\'s full width with no holes or overlaps', () => {
        const flat = { ...g, heights: new Array(n * n).fill(50) };
        const r = road([[0, 25], [50, 25]], { l: 1 });
        const m = roadMesh(flat, [{ r, pts: pointsOf(r), s0: 0 }])!;
        let area = 0;
        for (let t = 0; t < m.idx.length; t += 3) {
            const a = m.idx[t]!, b = m.idx[t + 1]!, c = m.idx[t + 2]!;
            if (!isRoad(m, a)) continue;
            area += Math.abs((m.pos[b * 3]! - m.pos[a * 3]!) * (m.pos[c * 3 + 2]! - m.pos[a * 3 + 2]!) - (m.pos[b * 3 + 2]! - m.pos[a * 3 + 2]!) * (m.pos[c * 3]! - m.pos[a * 3]!)) / 2;
        }
        expect(area).toBeCloseTo(50 * 6, 3);
        // facing up
        for (let v = 0; v < m.nrm.length / 3; v++) expect(m.nrm[v * 3 + 1]!).toBeGreaterThan(0.99);
    });

    it('are mended as the towns\' streets are, within the road and off its paint; a gravel road is not', () => {
        const big = { ...g, n: 51, heights: new Array(51 * 51).fill(50) }, mended = (over: Partial<FarRoad>) => {
            const r = road([[0, 125], [250, 125]], over), m = roadMesh(big, [{ r, pts: pointsOf(r), s0: 0 }])!;
            return Array.from({ length: m.srf.length / 3 }, (_, v) => v).filter((v) => m.srf[v * 3] === 0 && !isRoad(m, v)).map((v) => ({ y: m.pos[v * 3 + 1]!, z: m.pos[v * 3 + 2]! }));
        };
        const all = mended({});
        expect(all.length).toBeGreaterThan(20);
        for (const { y, z } of all) { expect(Math.abs(z - 125)).toBeLessThan(3); expect(y - 50).toBeCloseTo(MEND_LIFT, 4); }
        // (as high as the paint, so clear of it)
        for (const { z } of all) expect(Math.abs(z - 125)).toBeGreaterThan(LINE_W / 2);
        expect(MEND_LIFT).toBe(PAINT_LIFT);
        expect(mended({ g: 1 })).toEqual([]);
    });

    it('draw a dashed middle line on a road of two lanes both ways only', () => {
        expect(middleLine(road([[0, 0], [1, 1]]))).toBe(true);
        expect(middleLine(road([[0, 0], [1, 1]], { o: 1 }))).toBe(false);
        expect(middleLine(road([[0, 0], [1, 1]], { g: 1 }))).toBe(false);
        expect(middleLine(road([[0, 0], [1, 1]], { k: 'service', l: 2 }))).toBe(false);
        const flat = { ...g, heights: new Array(n * n).fill(50) };
        const r = road([[0, 25], [50, 25]]);
        const m = roadMesh(flat, [{ r, pts: pointsOf(r), s0: 0 }])!;
        let paint = 0;
        for (let v = 0; v < m.srf.length / 3; v++) if (m.srf[v * 3] === 4) paint++;
        expect(paint).toBeGreaterThan(0);
    });

    it('leave out what lies in a gap, and mitre the bends', () => {
        const parts = withoutGaps([[0, 0], [100, 0]], [[40, 60]]);
        expect(parts.map((p) => [p.pts[0]![0], p.pts.at(-1)![0], p.s0])).toEqual([[0, 40, 0], [60, 100, 60]]);
        const q = strip([[0, 0], [10, 0], [10, 10]], 4);
        expect(q.length).toBe(4);
        // the segments share the mitred corner (left halves 0 and 2)
        expect(q[0]![1]).toBe(q[2]![0]);
    });

    it('leave a gap where a road meets the line on a bank, none at a level crossing; nothing of a bridge', () => {
        const r = road([[0, 25], [250, 25]]);
        const rail = new Float32Array([125, 108, -100, 125, 108, 200]);           // the line north-south at x = 125, top 108
        const level = roadsNear([r], 0, 0, rail, () => 107.9);
        expect(level.parts.length).toBe(1);
        const bank = roadsNear([r], 0, 0, rail, () => 100);                       // the line 8 m over the ground: a bridge over the road
        expect(bank.parts.length).toBe(2);
        expect(bank.parts[0]!.pts.at(-1)![0]).toBeCloseTo(125 - 14, 3);
        expect(roadsNear([road([[0, 25], [250, 25]], { b: 1 })], 0, 0, rail, () => 100).parts.length).toBe(0);
        // a road far from the cell isn't taken
        expect(roadsNear([road([[1000, 25], [1250, 25]])], 0, 0, rail, () => 100).lines.length).toBe(0);
    });

    it('keep trees off', () => {
        const lines = [{ pts: [[0, 0], [100, 0]] as [number, number][], w: 6 }];
        expect(onRoad(lines, 50, 5.7)).toBe(true);
        expect(onRoad(lines, 50, 6)).toBe(false);
    });

    it('know how far each point is from the road\'s edge: half its width in the middle, nothing at its edge (the snow and grime)', () => {
        const flat = { ...g, heights: new Array(n * n).fill(50) };
        const r = road([[0, 23.7], [50, 23.7]], { l: 1 });
        const m = roadMesh(flat, [{ r, pts: pointsOf(r), s0: 0 }])!;
        // every vertex's distance from the edge is what its place says, and the middle has the most
        let most = 0;
        for (let v = 0; v < m.pos.length / 3; v++) {
            if (!isRoad(m, v)) continue;
            const edge = m.srf[v * 3 + 2]!, z = m.pos[v * 3 + 2]!;
            expect(edge).toBeCloseTo(3 - Math.abs(z - 23.7), 4);
            most = Math.max(most, edge);
        }
        expect(most).toBeCloseTo(3, 4);
    });
});
