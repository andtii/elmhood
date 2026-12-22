import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import { tileData } from '../world/tileIndex.ts';
import { hallsOf, loadedHalls } from './found.ts';

const read = (id: string) => JSON.parse(readFileSync(`../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile;

it('has the halls of the tiles that are here, and the same list until one comes, goes or is made again', () => {
    expect(loadedHalls()).toEqual([]);
    const a = read('+0_+0'), b = read('-1_-2');
    tileData.set(a.id, a);
    const one = loadedHalls();
    expect(one).toEqual(hallsOf(a));
    expect(one.length).toBeGreaterThan(1);
    expect(loadedHalls()).toBe(one);
    tileData.set(b.id, b);
    expect(new Set(loadedHalls())).toEqual(new Set([...hallsOf(a), ...hallsOf(b)]));
    const again = read('+0_+0');
    tileData.set(a.id, again);
    expect(loadedHalls()).toContain(hallsOf(again)[0]);
    expect(loadedHalls()).not.toContain(one[0]);
    tileData.clear();
    expect(loadedHalls()).toEqual([]);
});
