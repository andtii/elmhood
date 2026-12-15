import { describe, expect, it } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import type { Phase, Plan } from '../plan.ts';
import { signText } from './sign.ts';

const T = 1_000_000, S = 1000;
const run = (from: number, to: number): Phase => ({ line: null as never, from: T + from * S, to: T + to * S, head: () => 0, v: () => 1 });
const stand = (at: string, from: number, to: number): Phase => ({ ...run(from, to), stand: true, at });
const plan = (phases: Phase[], calls?: string[]): Plan => ({ call: { to: 'Växjö' } as TrainCall, cars: [], length: 50, phases, set: '', t0: T, t1: T + 999 * S, calls });

describe('the display inside a train', () => {
    const p = plan([run(0, 100), stand('Killeberg', 100, 160), run(160, 500), stand('Älmhult', 500, 560), run(560, 700)], ['Killeberg', 'Älmhult', 'Diö']);
    it('says the next station, and at the platform which one it is', () => {
        expect(signText(p, T + 50 * S)).toBe('Nästa: Killeberg');
        expect(signText(p, T + 120 * S)).toBe('Killeberg');
        expect(signText(p, T + 155 * S)).toBe('Nästa: Älmhult');
        expect(signText(p, T + 530 * S)).toBe('Älmhult');
    });
    it('knows the next one before the line is loaded, and past the last one where the train goes', () => {
        expect(signText(p, T + 600 * S)).toBe('Nästa: Diö');
        expect(signText(plan(p.phases, ['Killeberg', 'Älmhult']), T + 600 * S)).toBe('Växjö');
        expect(signText(plan(p.phases), T + 600 * S)).toBe('Växjö');
        expect(signText(plan([run(0, 10)]), T)).toBe('Växjö');
    });
});
