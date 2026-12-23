import { expect, it } from 'vitest';
import { waterOf } from './farFiles.ts';
import { BLOCK, levelAt } from './levels.ts';
import { lakeRoom, surfaceAt } from './surface.ts';

it('shelters Broka sjö more than Möckeln even where both are deep', async () => {
    const x = -16865.6, z = 4860.3; // town/far/names.json
    const block = await waterOf(Math.floor(x / BLOCK), Math.floor(-z / BLOCK));
    const level = levelAt(x, z, () => block);
    expect(level).toBeCloseTo(129.95);
    expect(lakeRoom(level)).toBeGreaterThan(0.1);
    expect(lakeRoom(level)).toBeLessThan(0.4);
    expect(lakeRoom(136.38)).toBe(1);
    expect(surfaceAt(x, z, 42, 0, level)).toBeCloseTo(0);
});
