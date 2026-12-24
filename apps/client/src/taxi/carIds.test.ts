import { expect, test } from 'vitest';
import { isBicycle } from '../bikes/store.ts';
import { TRUCK_BAYS } from '../monster/depot.ts';
import { isCarId } from './carIds.ts';
import { BAYS } from './rank.ts';

test('the taxis\' and the monster trucks\' ids are cars, and no bicycles', () => {
    for (const b of [...BAYS, ...TRUCK_BAYS]) {
        expect(isCarId(b.id)).toBe(true);
        expect(isBicycle(b.id)).toBe(false);
    }
    expect(isCarId(undefined)).toBe(false);
    expect(isCarId(12345)).toBe(false);
    expect(isBicycle(12345)).toBe(true);
});
