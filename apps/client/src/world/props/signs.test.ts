// The railway's cross among a tile's street signs is the one at every other level crossing.
import { expect, it, vi } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { post, POST_TOP } from '../../crossings/post.ts';
import { buildSigns } from './signs.ts';

// (its textures are painted on canvases at import)
vi.mock('../nature/materials.ts', () => ({ propMaterial: () => null }));

const tile = { props: [], terrain: [{ step: 250, n: 2, origin: [0, 0], heights: [100, 100, 100, 100] }] } as unknown as GenTile;

it('a cross on foot over the railway: the level crossings\' own post, no plate', () => {
    const one = buildSigns(tile, [{ p: [20, 30], a: 0.5, s: ['railway'] }])!;
    expect(one.objects.map((o) => o.name)).toEqual(['sign-poles']);
    const geo = (one.objects[0] as unknown as { geometry: { getAttribute(n: string): { count: number } } }).geometry;
    expect(geo.getAttribute('position').count).toBe(post(false, 1).count);
    expect(one.posts).toEqual([{ x: 20, y: 100, z: 30, h: POST_TOP }]);
    one.dispose();
});
