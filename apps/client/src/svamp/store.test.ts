import { describe, expect, it } from 'vitest';
import { readFound } from './store.ts';

describe('the mushrooms found today', () => {
    it('reads back what was kept, and anything else as nothing found', () => {
        expect(readFound({ v: 1, day: '2026-09-10', ids: ['a', 3, 'b'] })).toEqual({ v: 1, day: '2026-09-10', ids: ['a', 'b'] });
        // the stall's old save (a basket, kronor) is not one
        expect(readFound({ v: 1, day: '2026-09-10', picked: ['a'], basket: {}, coins: 4 })).toEqual({ v: 1, day: '', ids: [] });
        expect(readFound(null)).toEqual({ v: 1, day: '', ids: [] });
    });
});
