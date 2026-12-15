import { expect, it } from 'vitest';
import { estimate, MOST, readSetup } from '@elmhood/load';
import { arriveOf, clockOf, costText, PACES } from './loadText.ts';

it('how they come, how long it has been and what it costs', () => {
    expect([arriveOf(15, 10), arriveOf(1, 10), arriveOf(100, 0), arriveOf(50, 30)]).toEqual([84, 0, 5, 98]);
    expect([clockOf(0), clockOf(75.6), clockOf(1800)]).toEqual(['0:00', '1:15', '30:00']);
    expect(costText({ gigabytes: 0.01, dollars: 0.002 })).toBe('Servern skickar mindre än 0,1 GB. Det kostar mindre än en cent.');
    expect(costText({ gigabytes: 1.9, dollars: 0.058 })).toBe('Servern skickar högst ungefär 1,9 GB. Det kostar högst 6 cent (amerikanska).');
    expect(costText({ gigabytes: MOST.gigabytes, dollars: 0.8 })).toContain('stannar när det har skickat 30 GB');
    // the biggest test there is, at every pace
    for (const [pace] of PACES) {
        const s = readSetup({ name: 'Störst', players: MOST.players, minutes: MOST.minutes, arrive: arriveOf(MOST.players, pace), at: 'torget' });
        expect(typeof s === 'string' ? s : costText(estimate(s))).toMatch(/GB.*cent/);
    }
});
