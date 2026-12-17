import { describe, expect, it } from 'vitest';
import { BUMPS, DROP, FINISH, LENGTH, PIPE, RAILS, RINGS, START, baseAt, bumpAlong, groundAt, mid, normalAt, railEnds, sectionAt, snowAt, widthAt, worldOf } from './course.ts';

describe('Paradisfjället, the run', () => {
    it('goes down all the way, a few hundred metres, from a flat top to a flat finish', () => {
        expect(DROP).toBeGreaterThan(300);
        expect(DROP).toBeLessThan(450);
        for (let s = 0; s < LENGTH; s += 5) expect(baseAt(s + 5)).toBeLessThan(baseAt(s));
        expect(baseAt(START) - baseAt(0)).toBeGreaterThan(-2);
        expect(FINISH).toBeLessThan(LENGTH);
        expect(sectionAt(10).name).toBe('Toppen');
        expect(sectionAt(FINISH + 20).name).toBe('Målet');
    });
    it('has its height everywhere, finite, and the run lower than its sides', () => {
        for (let s = 0; s < LENGTH; s += 7) for (let d = -80; d <= 80; d += 9) {
            const x = mid(s) + d, y = groundAt(x, -s);
            expect(Number.isFinite(y)).toBe(true);
        }
        for (let s = 50; s < LENGTH; s += 50) expect(groundAt(mid(s) + widthAt(s) / 2 + 25, -s)).toBeGreaterThan(snowAt(s, mid(s)) + 4);
    });
    it('has a halfpipe with walls nearly upright to their lip', () => {
        const s = (PIPE.from + PIPE.to) / 2, x0 = mid(s), floor = groundAt(x0, -s);
        const lip = groundAt(x0 + PIPE.half + PIPE.r * 0.985, -s);
        expect(lip - floor).toBeGreaterThan(PIPE.r * 0.75);
        const n = normalAt(x0 + PIPE.half + PIPE.r * 0.95, -s);
        expect(n.y).toBeLessThan(0.35);
    });
    it('has jumps whose lips stand over the snow, and a ravine in the gap', () => {
        for (const b of BUMPS) {
            if (b.kind === 'kicker') expect(bumpAlong(b, b.len - 0.01)).toBeCloseTo(b.h, 1);
            if (b.kind === 'table') expect(bumpAlong(b, b.len + 1)).toBeCloseTo(b.h, 5);
            if (b.kind === 'gap') expect(bumpAlong(b, b.len + 7)).toBeLessThan(-3);
        }
        expect(BUMPS.filter((b) => b.kind === 'kicker').length).toBeGreaterThanOrEqual(9);
    });
    it('has rails and boxes above the snow, clear of the jumps', () => {
        expect(RAILS.length).toBeGreaterThanOrEqual(8);
        for (const r of RAILS) {
            const { a, b } = railEnds(r);
            for (const t of [0, 0.5, 1]) {
                const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
                const above = y - groundAt(x, z);
                expect(above).toBeGreaterThan(0.25);
                expect(above).toBeLessThan(1.6);
            }
        }
    });
    it('has its rings over the snow', () => {
        for (const g of RINGS) {
            const [x, y, z] = worldOf(g.s, g.d, g.h);
            expect(y - groundAt(x, z)).toBeGreaterThan(g.r * 0.6);
        }
    });
});
