// The buses from close by (models.ts, interior.ts): the wheels turn in wells that nothing of the inside reaches into, the lamps have something behind their glass.
import { describe, expect, it } from 'vitest';
import { GLASS, HEAD, INSIDE, SLIDES, TAIL } from '../vehicles/builder.ts';
import { buildGlass, buildShell } from './interior.ts';
import { busModels } from './models.ts';
import { REAR_PANE, WELL, leavesOf, seatPlan } from './seats.ts';

const all = Object.entries(busModels());

describe('a bus from close by', () => {
    it('has nothing of its inside in its wheels', () => {
        for (const [name, { spec: s }] of all) {
            const p = buildShell(s, seatPlan(s)).getAttribute('position'), n: string[] = [];
            for (let i = 0; i < p.count; i += 3) {
                // the triangle, looked at in its corners, its middle and half way between
                for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]] as const) {
                    const at = (g: (k: number) => number) => a * g(i) + b * g(i + 1) + c * g(i + 2);
                    const x = Math.abs(at((k) => p.getX(k))), y = at((k) => p.getY(k)), z = at((k) => p.getZ(k));
                    // (the side walls are in the skin, beyond the tyre)
                    if (x > WELL(s) + 0.01 && x < s.width / 2 - 0.08 && s.axles.some((q) => Math.hypot(z - q, y - s.wheelR) < s.wheelR)) n.push(`${name}: ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
                }
            }
            expect(n).toEqual([]);
        }
    });
    it('has lamps with something behind their glass near by, and plain ones far off', () => {
        for (const [name, { body }] of all) {
            const surf = body.getAttribute('aSurf'), part = body.getAttribute('aPart'), index = body.index!;
            for (const kind of [HEAD, TAIL]) for (const key of ['near', 'far'] as const) {
                const [from, count] = body.userData[key] as [number, number], drawn = new Set<boolean>();
                for (let i = from; i < from + count; i++) if (surf.getX(index.getX(i)) === kind) drawn.add(part.getZ(index.getX(i)) === 1);
                expect([...drawn], `${name} ${key}`).toEqual([key === 'near']);
            }
        }
    });
    it('has doors of glass: a frame round a pane, and a pane of its real inside in the same place that slides as far', () => {
        for (const [name, { body, spec: s }] of all) {
            const surf = body.getAttribute('aSurf'), part = body.getAttribute('aPart'), pos = body.getAttribute('position'), glass = buildGlass(s), at = glass.getAttribute('position'), kind = glass.getAttribute('aKind');
            for (const [z0, z1] of s.doors) for (const { far, a, e, y0, y1, pane: [p, q, lo, hi] } of leavesOf(s, z0, z1)) {
                // most of a leaf is its pane
                expect(((q - p) * (hi - lo)) / ((e - a) * (y1 - y0)), name).toBeGreaterThan(0.7);
                const mine = (g: typeof pos, i: number) => g.getX(i) > 0 && g.getZ(i) > p - 0.01 && g.getZ(i) < q + 0.01 && g.getY(i) > lo - 0.01 && g.getY(i) < hi + 0.01;
                let panes = 0, own = 0;
                for (let i = 0; i < pos.count; i++) if (surf.getX(i) === GLASS && part.getW(i) === SLIDES && mine(pos, i)) { panes++; expect(part.getX(i)).toBeCloseTo(far, 4); expect(part.getY(i)).toBe(-1); }
                for (let i = 0; i < at.count; i++) if (Math.abs(kind.getX(i)) > 50 && mine(at, i)) { own++; expect(kind.getX(i) - 100 * Math.sign(far)).toBeCloseTo(far, 4); }
                expect(panes, name).toBeGreaterThan(3); expect(own, name).toBeGreaterThan(3);
            }
        }
    });
    it('has a rear window one sees in through: no dark pane once it has a real inside, a pane of that there, and no wall behind it', () => {
        for (const [name, { body, spec: s }] of all) {
            const r = s.len / 2, surf = body.getAttribute('aSurf'), part = body.getAttribute('aPart'), pos = body.getAttribute('position'), glass = buildGlass(s).getAttribute('position'), shell = buildShell(s, seatPlan(s)).getAttribute('position');
            const there = (p: typeof pos, i: number) => p.getZ(i) > r - 0.005 && Math.abs(p.getX(i)) < REAR_PANE(s) + 0.01 && p.getY(i) > s.winLo - 0.01 && p.getY(i) < s.winHi + 0.01;
            let dark = 0, own = 0;
            for (let i = 0; i < pos.count; i++) if (surf.getX(i) === GLASS && there(pos, i)) { dark++; expect(part.getY(i), name).toBe(-1); }
            for (let i = 0; i < glass.count; i++) if (there(glass as typeof pos, i)) own++;
            expect(dark, name).toBeGreaterThan(3); expect(own, name).toBeGreaterThan(3);
            // a triangle of the back wall whose middle is in the window
            const mid = (g: (k: number) => number, i: number) => (g(i) + g(i + 1) + g(i + 2)) / 3;
            for (let i = 0; i < shell.count; i += 3) {
                const x = mid((k) => shell.getX(k), i), y = mid((k) => shell.getY(k), i), z = [0, 1, 2].map((k) => shell.getZ(i + k));
                expect(Math.abs(x) < REAR_PANE(s) - 0.05 && y > s.winLo + 0.02 && y < s.winHi - 0.02 && z.every((q) => q > r - 0.09), name).toBe(false);
            }
        }
    });
    it('keeps nothing of its painted entrance across the aisle once it has a real inside', () => {
        for (const [name, { body, spec: s }] of all) {
            const surf = body.getAttribute('aSurf'), pos = body.getAttribute('position'), w = s.width / 2;
            for (let i = 0; i < pos.count; i++) if (pos.getX(i) < -w + 0.4 && pos.getX(i) > -w + 0.15 && pos.getY(i) > s.floor + 0.3 && pos.getY(i) < s.winHi && s.doors.some(([a, b]) => pos.getZ(i) >= a && pos.getZ(i) <= b)) expect(surf.getX(i), name).toBe(INSIDE);
        }
    });
});
