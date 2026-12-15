// The banks under the ramps of the bridges over the line (banks.ts): the road comes down along its ramp to the ground,
// as the pipeline wrote it, with no step on the way.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { bankAt, banksNear, FRONT, SIDE, type Bank } from './banks.ts';
import type { FarRoad } from './roads.ts';

/** A ramp 4 m wide either side of its middle, 2 m pieces at 6 %, `turn` radians to the left a piece. */
function ramp(n: number, turn = 0): Bank {
    const pts: [number, number, number][] = [[0, 0, 110]];
    for (let i = 1, a = 0; i <= n; i++, a += turn) pts.push([pts[i - 1]![0] + 2 * Math.cos(a), pts[i - 1]![1] - 2 * Math.sin(a), 110 - 0.12 * i]);
    return { w: 4, pts, deck: true, x0: -1e3, x1: 1e3, z0: -1e3, z1: 1e3 };
}

describe('bankAt', () => {
    it('a straight ramp comes down all its way, and falls off past its foot and its sides', () => {
        const b = [ramp(60)];
        for (let x = 0; x <= 120; x += 1) for (const z of [-3.9, 0, 3.9]) expect(bankAt(b, x, z)).toBeCloseTo(110 - 0.06 * x, 6);
        expect(bankAt(b, 130, 0)).toBeCloseTo(102.8 - 10 / SIDE, 6);
        expect(bankAt(b, 60, 10)).toBeCloseTo(106.4 - 6 / SIDE, 6);
        // before the deck's end: level for FRONT m, then its front
        expect(bankAt(b, -FRONT, 0)).toBeCloseTo(110, 6);
        expect(bankAt(b, -FRONT - 6, 0)).toBeCloseTo(107, 6);
    });

    it('in a bend the road keeps its height at every point, and its whole width with it', () => {
        for (const turn of [0.05, -0.05]) {
            const r = ramp(40, turn);
            r.pts.forEach(([x, z, y]) => expect(bankAt([r], x, z)).toBeCloseTo(y, 6));
            for (let i = 1; i + 1 < r.pts.length; i++) {
                const [a, p, c] = [r.pts[i - 1]!, r.pts[i]!, r.pts[i + 1]!], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
                for (const u of [-3.5, 3.5]) expect(Math.abs(bankAt([r], p[0] - ((c[1] - a[1]) / l) * u, p[1] + ((c[0] - a[0]) / l) * u) - p[2])).toBeLessThan(0.05);
            }
        }
    });

    it('every ramp of the region is where its road was laid, down to its foot', () => {
        const dir = resolve(process.cwd(), '../../town/far');
        let n = 0;
        for (const f of readdirSync(dir).filter((x) => /^r-?\d+_-?\d+\.json$/.test(x))) {
            for (const r of (JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as { roads: FarRoad[] }).roads) {
                if (r.b !== 'over') continue;
                for (const b of banksNear([r], r.p[0]! / 10, r.p[1]! / 10, 1, 1000).banks) {
                    n++;
                    for (const [x, z, y] of b.pts) expect(Math.abs(bankAt([b], x, z) - y), `${f} at ${x}, ${z}`).toBeLessThan(0.02);
                }
            }
        }
        expect(n).toBeGreaterThan(5);
    });
});
