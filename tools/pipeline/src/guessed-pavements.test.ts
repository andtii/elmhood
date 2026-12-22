import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetEdges, type XZ } from '@elmhood/protocol';
import { guessPavements } from './guessed-pavements.ts';

// a street 6 m wide from west to east: its right side is the south (z > 0), its pavements' middles 4.15 m out
const street = (more: object = {}) => ({ id: 'w1:0', drivable: true, kind: 'residential', width: 6, pts: [[0, 0], [100, 0]] as XZ[], ...more });
const house = (x: number, z0: number, z1: number, kind = 'yes') => ({ kind, footprint: [[x, z0], [x + 5, z0], [x + 5, z1], [x, z1]] as XZ[] });
const guess = (e: ReturnType<typeof street>, houses: ReturnType<typeof house>[], town = true) => { guessPavements([e], houses, () => town); return (e as { noPave?: string }).noPave; };

test('a guessed pavement gives way to a house in it, on its own side', () => {
    assert.equal(guess(street(), [house(40, 4, 12)]), 'right');
    assert.equal(guess(street(), [house(40, -12, -4)]), 'left');
    assert.equal(guess(street(), [house(40, 4, 12), house(70, -12, -3.5)]), 'both');
});

test('a house at its back edge leaves room to walk, and it stays', () => {
    assert.equal(guess(street(), [house(40, 4.4, 12), house(40, -12, -4.4)]), undefined);
});

test('what the map says stands, and where no pavement is guessed nothing is written', () => {
    assert.equal(guess(street({ sidewalk: 'both' }), [house(40, 4, 12)]), undefined);
    assert.equal(guess(street(), [house(40, 4, 12)], false), undefined);
    assert.equal(guess(street({ kind: 'service' }), [house(40, 4, 12)]), undefined);
});

test('one walks under a canopy', () => {
    assert.equal(guess(street(), [house(40, 4, 12, 'roof'), house(60, 4, 12, 'carport')]), undefined);
});

test('it only takes away: no pavement comes where the street has left the built-up area', () => {
    const e = { kind: 'residential', noPave: 'right' };
    assert.equal(streetEdges(e, true).pave, 'left');
    assert.deepEqual(streetEdges(e, false), { kerb: false, pave: null });
    assert.equal(streetEdges({ ...e, sidewalk: 'both' }, false).pave, 'both'); // seen or mapped goes before
});
