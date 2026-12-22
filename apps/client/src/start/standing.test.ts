import { beforeEach, expect, it, vi } from 'vitest';

let m: typeof import('./standing.ts');
beforeEach(async () => { vi.resetModules(); m = await import('./standing.ts'); });

it('what waits runs once, in turn, when the player stands', () => {
    const ran: number[] = [];
    m.whenStanding(() => ran.push(1)); m.whenStanding(() => ran.push(2));
    expect(ran).toEqual([]);
    m.stands(); m.stands();
    expect(ran).toEqual([1, 2]);
    expect(m.standing.on).toBe(true);
});

it('after that at once, also from one that waited', () => {
    const ran: string[] = [];
    m.whenStanding(() => m.whenStanding(() => ran.push('inner')));
    m.stands();
    m.whenStanding(() => ran.push('late'));
    expect(ran).toEqual(['inner', 'late']);
});
