import { expect, test } from 'vitest';
import { drawnY } from './taxis.ts';

test('somebody else\'s car sits on the ground when near it, flies where they are when well above, and never jumps between', () => {
    expect(drawnY(10, 10.2)).toBe(10);
    expect(drawnY(10, 13)).toBe(13);
    let was = drawnY(10, 10), most = 0;
    for (let y = 10; y <= 12; y += 0.01) { const d = drawnY(10, y); most = Math.max(most, d - was); expect(d).toBeGreaterThanOrEqual(was - 1e-9); was = d; }
    expect(most).toBeLessThan(0.03);   // (0.01 m of pose: no step of 0.6 m as before)
});
