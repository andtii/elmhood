import { describe, expect, it } from 'vitest';
import { farLabels } from './farNames.ts';

describe('the names between the towns on the map', () => {
    it('villages and big lakes first, then hamlets, roads, farms; each from its own zoom; roads turned along', () => {
        const l = farLabels({
            places: [
                { n: 'Gården', k: 'isolated_dwelling', x: 1, z: 1, s: 0.16 },
                { n: 'Råshult', k: 'hamlet', x: 2, z: 2, s: 0.06 },
                { n: 'Möckeln', k: 'water', x: 3, z: 3, s: 0.015 },
                { n: 'Liatorp', k: 'village', x: 4, z: 4, s: 0.02 },
            ],
            roads: [{ n: 'Växjövägen', x: 5, z: 5, a: 1.2, s: 0.06 }],
        });
        expect(l.map((x) => x.text)).toEqual(['Möckeln', 'Liatorp', 'Råshult', 'Växjövägen', 'Gården']);
        expect(l.find((x) => x.text === 'Växjövägen')!.angle).toBe(1.2);
        expect(l.find((x) => x.text === 'Gården')!.minScale).toBe(0.16);
    });
});
