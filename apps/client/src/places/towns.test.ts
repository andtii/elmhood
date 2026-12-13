import { describe, expect, it } from 'vitest';
import type { TownPlace } from '@elmhood/protocol';
import { mergePlaces } from './towns.ts';

const p = (id: string, name = id) => ({ id, name, kind: 'shop', type: 'shop', x: 0, z: 0, tile: '+0_+0' }) as unknown as TownPlace;

describe('the towns\' places beside Älmhult\'s', () => {
    it('Älmhult\'s first, as they always were, then each town in the order of its key', () => {
        const merged = mergePlaces([p('a'), p('b')], new Map([['killeberg', [p('k')]], ['dio', [p('d')]]]));
        expect(merged.map((q) => q.id)).toEqual(['a', 'b', 'd', 'k']);
    });
    it('a place in two lists once, as Älmhult\'s has it', () => {
        const merged = mergePlaces([p('a', 'Älmhult\'s')], new Map([['dio', [p('a', 'the town\'s'), p('d')]]]));
        expect(merged.map((q) => q.name)).toEqual(['Älmhult\'s', 'd']);
    });
    it('no town yet: Älmhult\'s list unchanged', () => {
        const own = [p('a')];
        expect(mergePlaces(own, new Map())).toEqual(own);
    });
});
