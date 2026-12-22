import { expect, it } from 'vitest';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { tileAt } from './tileAt.ts';

it('is the tile a place is in, the same as tileOfWorld says, on both sides of every axis and edge', () => {
    const faults: string[] = [];
    for (const x of [-16000, -250.001, -250, -0.001, 0, 249.999, 250, 19750]) for (const z of [-17100, -250, -0.001, 0, 0.001, 250, 250.001, 7100]) for (let twice = 0; twice < 2; twice++) {
        const t = tileOfWorld(x, z);
        if (tileAt(x, z) !== tileId(t.tx, t.ty)) faults.push(`${x},${z}`);
    }
    expect(faults).toEqual([]);
});
