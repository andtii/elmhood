import { expect, it, vi } from 'vitest';
import { loadAhead, loadTile } from './tileIndex.ts';

// (worked out from every tile there is, some 20 s of it: nothing here goes by it)
vi.mock('virtual:edge-ways', () => ({ default: {} }));

it('a tile asked for ahead is taken once, by the next who loads it; another one is not', async () => {
    loadAhead('+0_+0');
    const other = loadTile('+0_-1'), first = loadTile('+0_+0'), again = loadTile('+0_+0');
    expect((await other)!.id).toBe('+0_-1');
    const [a, b] = [await first, await again];
    expect([a!.id, b!.id]).toEqual(['+0_+0', '+0_+0']);
    expect(a).not.toBe(b);
});

it('one that is not listed is nothing, then as before', () => {
    loadAhead('+999_+999');
    expect(loadTile('+999_+999')).toBeUndefined();
});
