import { expect, it } from 'vitest';
import { BRAKE_GLARE, TAIL_GLARE } from './headlights.ts';
import { carModels } from '../traffic/models.ts';

it('a tail lamp glows red, weaker than a headlamp, and much stronger when it brakes', () => {
    for (const c of [TAIL_GLARE, BRAKE_GLARE]) expect(Math.max(c.g, c.b)).toBeLessThan(c.r * 0.1);
    expect(TAIL_GLARE.r).toBeLessThan(1);
    expect(BRAKE_GLARE.r).toBeGreaterThan(TAIL_GLARE.r * 3);
});
it('every car has its tail lamps on its tail, within its sides and under its roof', () => {
    for (const m of carModels()) {
        const [x, y, z] = m.tail;
        expect(z).toBe(m.len / 2);
        expect(x).toBeGreaterThan(m.width * 0.25); expect(x).toBeLessThan(m.width / 2);
        expect(y).toBeGreaterThan(0.45); expect(y).toBeLessThan(m.height * 0.8);
    }
});
