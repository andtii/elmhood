import { describe, expect, it } from 'vitest';
import { allThere, lookAgain } from './handWall.ts';

describe('looking for a hand-made shop wall', () => {
    it('looks when something is mounted, and again when more is mounted or built', () => {
        const none = { mounted: 0, built: 0 };
        expect(lookAgain(none, 0, 0)).toBe(false);
        expect(lookAgain(none, 1, 0)).toBe(true);
        expect(lookAgain({ mounted: 1, built: 0 }, 1, 0)).toBe(false);
        expect(lookAgain({ mounted: 1, built: 0 }, 2, 0)).toBe(true);    // another building came
        expect(lookAgain({ mounted: 2, built: 3 }, 2, 4)).toBe(true);    // one built in parts is done
    });
    it('gives up (the footprint will do) only when every own building is mounted and none is still being built', () => {
        expect(allThere(5, 6, 0)).toBe(false);
        expect(allThere(6, 6, 1)).toBe(false);
        expect(allThere(6, 6, 0)).toBe(true);
        expect(allThere(7, 6, 0)).toBe(true);                             // and the tile's own layer
    });
});
