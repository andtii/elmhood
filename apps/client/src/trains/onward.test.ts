import { expect, test } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { getOffNote, onwardNote } from './onward.ts';
import { putOffNote, rideStops } from './ride.ts';

const c = (o: Partial<TrainCall>): TrainCall => ({ id: 'x', ident: '11909', kind: 'pagatag', product: '', operator: '', from: '', to: 'Hässleholm', dir: 'S', track: '2', dep: 1, ...o });
const note = (o: Partial<TrainCall>, stops: string[], here = 'Älmhult') => { const t = c(o); return onwardNote(t, rideStops(t, new Map(stops.map((s) => [s, { ...t, arr: 2 }])), () => true), here); };

test('why one can\'t come along', () => {
    expect(note({}, [])).toBe('Tåget stannar inte i Killeberg eller Osby');
    expect(note({ dir: 'N', arr: 1, to: 'Stockholm C' }, [])).toBe('Tåget stannar inte i Diö');
    expect(note({ arr: 1, dep: undefined, dir: 'N', to: 'Älmhult' }, ['Osby'])).toBe('Tåget slutar i Älmhult');
    expect(note({ arr: 1 }, ['Osby'], 'Osby')).toBe('Tåget går ut ur spelets karta');
    expect(note({ arr: 1 }, ['Killeberg'], 'Killeberg')).toBe('Tåget stannar inte i Osby');
});
test('nothing to say when one can', () => {
    expect(note({}, ['Osby'])).toBe('');
});
test('in a train that ends here nobody reads that it goes on', () => {
    const ends = c({ arr: 1, dep: undefined, dir: 'N', to: 'Älmhult' });
    const all = [getOffNote(ends, 'Älmhult', 'stay', false), getOffNote(ends, 'Älmhult', 'stay', true), getOffNote(ends, 'Älmhult', 'told', false), putOffNote('Älmhult', 'Älmhult', true)];
    for (const t of all) { expect(t).toMatch(/^Tåget slutar i Älmhult – /); expect(t).not.toMatch(/går|stängs/); }
    expect(putOffNote('Älmhult', 'Osby', true)).toBe('Du är framme i Älmhult');
    expect(getOffNote(c({}), 'Älmhult', 'told', false)).toBe('Dörrarna stängs snart – dags att kliva av');
    expect(getOffNote(c({}), 'Älmhult', 'stay', true)).toMatch(/titta in/);
});
