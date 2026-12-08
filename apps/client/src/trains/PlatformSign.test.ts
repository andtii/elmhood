import { describe, expect, it } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { nextTrain } from './PlatformSign.tsx';

const base = { kind: 'oresund', product: '', operator: '', from: 'Kalmar C', to: 'Malmö C', dir: 'S', track: '1' } as const;
const call = (id: string, o: Partial<TrainCall>): TrainCall => ({ id, ident: id, ...base, ...o } as TrainCall);

describe('platform sign', () => {
    const now = Date.UTC(2026, 11, 8, 12);
    it('shows the next stopping train, by expected time', () => {
        const calls = [
            call('a', { dep: now + 20 * 60000 }),
            call('b', { dep: now + 10 * 60000, depEst: now + 25 * 60000 }),  // late: after a
            call('c', { pass: true, dep: now + 5 * 60000 }),                 // passes: not on the sign
            call('d', { dep: now - 10 * 60000 }),                            // gone
        ];
        expect(nextTrain(calls, now)?.c.id).toBe('a');
        expect(nextTrain(calls, now + 21 * 60000)?.c.id).toBe('b');
    });
    it('is empty without trains', () => {
        expect(nextTrain([], now)).toBeNull();
    });
});
