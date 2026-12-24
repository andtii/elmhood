import { expect, test } from 'vitest';
import { feel, truckFeel } from './feel.ts';

test('a landing pushes the body down on its springs, and it comes back up without bouncing on', () => {
    feel(1 / 60, 6, 0, 0);
    let most = 0;
    for (let i = 0; i < 120; i++) { feel(1 / 60, 0, 0, 0); most = Math.max(most, truckFeel.dip); }
    expect(most).toBeGreaterThan(0.1);
    expect(Math.abs(truckFeel.dip)).toBeLessThan(0.01);
});

test('a bend leans it, a little', () => {
    for (let i = 0; i < 120; i++) feel(1 / 60, 0, 1, 10);
    expect(truckFeel.lean).toBeGreaterThan(0.05);
    expect(truckFeel.lean).toBeLessThanOrEqual(0.08);
});
