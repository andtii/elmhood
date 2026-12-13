import { describe, expect, it } from 'vitest';
import line from '../../../../town/line.gen.json';
import type { RailData } from '../world/rail/railData.ts';
import { flatLength, roundLine, roundPts, sharpest } from './roundLine.ts';
import { drawnAt } from './lineGraph.ts';

type P = [number, number, number];
const data = line as unknown as RailData;

describe('roundLine', () => {
    it('keeps the ends and the points kept, rounds a corner', () => {
        const pts: P[] = [[0, 0, 0], [12, 0, 0], [24, 0, 0], [36, 0, 0], [36, 0, 12], [36, 0, 24], [36, 0, 36]];
        const r = roundPts(pts, () => false);
        expect(r[0]).toEqual(pts[0]);
        expect(r[6]).toEqual(pts[6]);
        expect(sharpest(r)).toBeLessThan(sharpest(pts) / 2);
        expect(roundPts(pts, () => true)).toEqual(pts);
    });

    it('leaves a straight line straight', () => {
        const pts: P[] = Array.from({ length: 10 }, (_, i) => [i * 12, i * 0.1, -i * 5] as P);
        const r = roundPts(pts, () => false);
        for (let i = 0; i < pts.length; i++) for (let k = 0; k < 3; k++) expect(r[i]![k]).toBeCloseTo(pts[i]![k]!, 2);
    });

    it('the whole line: the towns\' points stay, corners are gentler, nothing moves far', () => {
        const r = roundLine(data, drawnAt);
        let worstBefore = 0, worstAfter = 0, moved = 0;
        for (let e = 0; e < data.edges.length; e++) {
            const a = data.edges[e]!, b = r.edges[e]!;
            expect(b.pts.length).toBe(a.pts.length);
            expect(b.len).toBeCloseTo(flatLength(b.pts), 2);
            for (let i = 0; i < a.pts.length; i++) {
                const p = a.pts[i]!, q = b.pts[i]!;
                if (drawnAt(p[0], p[2])) expect(q).toEqual(p);
                moved = Math.max(moved, Math.hypot(q[0] - p[0], q[2] - p[2]));
            }
            worstBefore = Math.max(worstBefore, sharpest(a.pts.filter((p) => !drawnAt(p[0], p[2]))));
            worstAfter = Math.max(worstAfter, sharpest(b.pts.filter((p) => !drawnAt(p[0], p[2]))));
        }
        expect(worstAfter).toBeLessThan(worstBefore);
        expect(moved).toBeLessThan(2);
        expect(worstAfter).toBeLessThan((8 * Math.PI) / 180);
        console.log(`sharpest corner ${(worstBefore * 180 / Math.PI).toFixed(1)}° -> ${(worstAfter * 180 / Math.PI).toFixed(1)}°, moved at most ${moved.toFixed(2)} m`);
    });

    it('is the same on every client (deterministic)', () => {
        expect(JSON.stringify(roundLine(data, drawnAt))).toBe(JSON.stringify(roundLine(data, drawnAt)));
    });
});
