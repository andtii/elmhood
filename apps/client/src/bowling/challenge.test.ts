import { assert, test } from 'vitest';
import { cleanFrames } from './challenge.ts';

test('closed frames count even while waiting for bonuses but fill balls never count twice', () => {
    assert.equal(cleanFrames([7, 0, 8, 2, 10, 4]), 2);
    assert.equal(cleanFrames(Array(12).fill(10)), 10);
    assert.equal(cleanFrames([...Array(9).fill(10), 0, 10, 10]), 10);
    assert.equal(cleanFrames([...Array(9).fill(10), 8, 1]), 9);
});
