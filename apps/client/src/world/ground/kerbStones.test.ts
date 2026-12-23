// A kerb's stones are laid by how far along it they lie (roads.ts kerbPiece, drawn by materials.ts): that runs on from piece to piece, so no stone is cut off.
import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { workTile } from '../tileWork.ts';
import { SURF } from './surf.ts';

it('a kerb is laid in stones from its one end to its other', () => {
    const { t, streets } = loadedTile(resolve(process.cwd(), '../..'), '-4_-2')!, { surface } = workTile({ tile: t, streets, hand: [], shops: [], gardens: true });
    const { position: { array: p }, tuv: { array: uv }, surf: { array: s } } = surface!.attributes as Record<string, { array: ArrayLike<number> }>;
    const at = new Map<string, Set<string>>();
    let corners = 0, longest = 0;
    for (let i = 0; i < p.length / 3; i++) {
        if (Math.abs(s[i * 3]! - SURF.kerb) > 0.01) continue;
        corners++;
        longest = Math.max(longest, uv[i * 2]!);
        const key = `${p[i * 3]!.toFixed(2)} ${p[i * 3 + 2]!.toFixed(2)}`;
        (at.get(key) ?? at.set(key, new Set()).get(key)!).add(uv[i * 2]!.toFixed(1));
    }
    expect(corners).toBeGreaterThan(2000);
    expect(longest).toBeGreaterThan(100);
    // (two only where a kerb comes round to where it began, or another begins)
    expect([...at.values()].filter((v) => v.size > 1).length / at.size).toBeLessThan(0.05);
});
