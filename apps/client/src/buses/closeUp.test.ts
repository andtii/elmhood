// The buses from close by (models.ts, interior.ts): the wheels turn in wells that nothing of the inside reaches into, the lamps have something behind their glass.
import { describe, expect, it } from 'vitest';
import { HEAD, TAIL } from '../vehicles/builder.ts';
import { buildShell } from './interior.ts';
import { busModels } from './models.ts';
import { WELL, seatPlan } from './seats.ts';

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
});
