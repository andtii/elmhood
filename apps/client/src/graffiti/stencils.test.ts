// The stencils are compact, so nothing nasty can be put together of them (docs/design/graffiti.md), and stay in their tag.
import { describe, expect, it } from 'vitest';
import { STENCILS, TAG_GRID, TAG_SIZES, TAG_TURNS } from '@elmhood/protocol';
import { EDGE, gridAt, OUTLINES, placed } from './stencils.ts';

/** An outline's rings as points. */
function rings(d: string): [number, number][][] {
    const out: [number, number][][] = [];
    let at: [number, number] = [0, 0];
    for (const [, cmd, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
        const n = (rest!.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), P = (i: number): [number, number] => [n[i * 2]!, n[i * 2 + 1]!];
        const ring = out.at(-1)!;
        if (cmd === 'M') { at = P(0); out.push([at]); }
        for (let k = 0; cmd === 'L' && k < n.length / 2; k++) ring.push(at = P(k));
        const step = cmd === 'Q' ? 2 : 3;
        for (let k = 0; (cmd === 'Q' || cmd === 'C') && k < n.length / 2; k += step) {
            const pts = [at, ...Array.from({ length: step }, (_, i) => P(k + i))];
            for (let i = 1; i <= 12; i++) {
                let q = pts;
                while (q.length > 1) q = q.slice(1).map((b, j): [number, number] => [q[j]![0] + (b[0] - q[j]![0]) * (i / 12), q[j]![1] + (b[1] - q[j]![1]) * (i / 12)]);
                ring.push(q[0]!);
            }
            at = P(k + step - 1);
        }
    }
    return out;
}
const area = (r: [number, number][]) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]!; return s + x * b - a * y; }, 0)) / 2;

describe('the stencils', () => {
    it.each(STENCILS.map((n, i) => [n, i] as const))('%s is compact, with no long straight edge, and no circle', (_, i) => {
        const [outer, ...holes] = rings(OUTLINES[i]!), pts = outer!;
        expect(pts.length).toBeGreaterThan(9);
        // however it is turned: how long to how wide
        const wide = Array.from({ length: 36 }, (_, k) => { const a = (k * Math.PI) / 36, d = pts.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a)); return Math.max(...d) - Math.min(...d); });
        const long = Math.max(...wide), narrow = Math.min(...wide);
        expect(long / narrow).toBeLessThan(1.6);
        // no bar: a straight stretch is at most half the shape
        let straight = 0, run = 0;
        for (let k = 0; k < pts.length * 2; k++) {
            const [a, b, c] = [0, 1, 2].map((j) => pts[(k + j) % pts.length]!), l = Math.hypot(b![0] - a![0], b![1] - a![1]);
            run += l; straight = Math.max(straight, Math.min(run, long));
            const turn = Math.atan2(c![1] - b![1], c![0] - b![0]) - Math.atan2(b![1] - a![1], b![0] - a![0]);
            if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 0.05) run = 0;
        }
        expect(straight / long).toBeLessThan(0.6);
        // no circle: 4 pi area / (round it)² is 1 for one
        const round = pts.reduce((s, [x, y], k) => { const [a, b] = pts[(k + 1) % pts.length]!; return s + Math.hypot(a - x, b - y); }, 0);
        expect((4 * Math.PI * area(pts)) / round ** 2).toBeLessThan(0.93);
        // in its box, leaning too
        for (const [x, y] of pts) expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(50);
        for (const t of TAG_TURNS) { const a = (t * Math.PI) / 180; for (const [x, y] of pts) expect(Math.max(Math.abs(x * Math.cos(a) - y * Math.sin(a)), Math.abs(x * Math.sin(a) + y * Math.cos(a))) / 100).toBeLessThanOrEqual(EDGE); }
        for (const h of holes) expect(area(h)).toBeLessThan(area(pts) * 0.2);
    });

    it('stays inside its tag wherever it is put, and is put where it is dragged', () => {
        for (let z = 0; z < TAG_SIZES.length; z++) for (let x = 0; x < TAG_GRID; x++) for (let y = 0; y < TAG_GRID; y++) {
            const at = placed({ s: 0, c: 0, z, t: 0, x, y });
            for (const v of [at.x, at.y]) { expect(v - at.size * EDGE).toBeGreaterThanOrEqual(-1e-9); expect(v + at.size * EDGE).toBeLessThanOrEqual(1 + 1e-9); }
            expect(gridAt(at.x, at.y, z)).toEqual({ x, y });
        }
        expect(gridAt(-5, 9, 1)).toEqual({ x: 0, y: TAG_GRID - 1 });
    });
});
