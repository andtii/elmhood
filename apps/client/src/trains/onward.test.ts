import { expect, test } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { onwardNote } from './onward.ts';
import { rideStops } from './ride.ts';

const c = (o: Partial<TrainCall>): TrainCall => ({ id: 'x', ident: '11909', kind: 'pagatag', product: '', operator: '', from: '', to: 'Hässleholm', dir: 'S', track: '2', dep: 1, ...o });
const note = (o: Partial<TrainCall>, stops: string[], here = 'Älmhult') => { const t = c(o); return onwardNote(t, rideStops(t, new Map(stops.map((s) => [s, { ...t, arr: 2 }])), () => true), here); };

test('why one can\'t come along', () => {
    expect(note({}, [])).toBe('Tåget mot Hässleholm stannar inte i Killeberg eller Osby');
    expect(note({ dir: 'N', arr: 1, to: 'Stockholm C' }, [])).toBe('Tåget mot Stockholm C stannar inte i Diö');
    expect(note({ arr: 1, dep: undefined, dir: 'N', to: 'Älmhult' }, ['Osby'])).toBe('Tåget slutar i Älmhult');
    expect(note({ arr: 1 }, ['Osby'], 'Osby')).toBe('Tåget mot Hässleholm går ut ur spelets karta');
    expect(note({ arr: 1 }, ['Killeberg'], 'Killeberg')).toBe('Tåget mot Hässleholm stannar inte i Osby');
});
test('nothing to say when one can', () => {
    expect(note({}, ['Osby'])).toBe('');
});
