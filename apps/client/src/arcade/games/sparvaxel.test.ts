import { expect, it } from 'vitest';
import { NX, Sparvaxel } from './sparvaxel.ts';
import { NO_PAD, type Pad } from './types.ts';

function race() {
    const g = new Sparvaxel(17);
    g.pause = 0;
    return g;
}

function advance(g: Sparvaxel, hit: Partial<Pad> = {}) {
    g.acc = g.period - .001;
    g.stepSeats([NO_PAD, NO_PAD, NO_PAD, NO_PAD], [{ ...NO_PAD, ...hit }]);
}

it('leaves a gap across three tiles, tracks the landing and queues a turn in flight', () => {
    const g = race(), q = g.riders[0]!, start = q.x + q.y * NX;
    g.grid[start - NX] = 3;
    advance(g, { a: true });
    expect(q.charges).toBe(0);
    advance(g, { right: true });
    advance(g);
    advance(g);
    expect(q.alive).toBe(true);
    expect(q.air).toBe(0);
    expect(g.grid[start - NX]).toBe(3);
    expect(g.grid[start - 2*NX]).toBe(0);
    expect(g.grid[start - 3*NX]).toBe(0);
    expect(g.grid[start - 4*NX]).toBe(5);
    advance(g);
    expect(q.d).toBe(0);
});

it('crashes on an occupied landing, even when the jump cleared the first track', () => {
    const g = race(), q = g.riders[0]!;
    g.grid[q.x + (q.y - 4)*NX] = 1;
    advance(g, { a: true });
    for (let i=0;i<3;i++) advance(g);
    expect(q.alive).toBe(false);
});

it('resolves a head-on tie before laying either rail', () => {
    const g = race();
    Object.assign(g.riders[0]!, { x: 10, y: 10, d: 0 });
    Object.assign(g.riders[1]!, { x: 12, y: 10, d: 2 });
    advance(g);
    expect(g.riders.map(q => q.alive)).toEqual([false,false,true,true]);
    expect(g.grid[11+10*NX]).toBe(0);
});

it('replicates tickets, score, jumps and the faster next round to a late guest', () => {
    const host = race(), guest = race();
    for(let i=0;i<10;i++) advance(host);
    expect(host.score).toBe(30);
    expect(host.riders[0]!.charges).toBe(2);
    advance(host,{a:true});
    guest.unpack(host.pack());
    expect(guest.tickets).toEqual(host.tickets);
    expect(guest.riders).toEqual(host.riders);
    const period = guest.period;
    for(const q of host.riders.slice(1)) q.alive = false;
    advance(host);
    guest.unpack(host.pack());
    expect(guest.round).toBe(2);
    expect(guest.winner).toBe(0);
    expect(guest.period).toBeLessThan(period);
    expect(guest.score).toBe(182);
    expect(guest.grid).toEqual(host.grid);
    expect(guest.pause).toBe(2);
});
