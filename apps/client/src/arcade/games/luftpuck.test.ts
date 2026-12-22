import { expect, it } from 'vitest';
import { BOT, Luftpuck, MID, MR, PR, R, RECHARGE, TOP, WIN } from './luftpuck.ts';
import { NO_PAD } from './types.ts';

const idle = [NO_PAD, NO_PAD];
const dash = { ...NO_PAD, a: true };

it('both players can burst independently, brake and recharge', () => {
    const g = new Luftpuck(4);
    g.wait = 0;
    g.stepSeats(idle, [dash, NO_PAD]);
    expect(g.me.vy).toBeLessThan(-400);
    expect(g.cooldown).toEqual([RECHARGE, 0]);
    g.stepSeats([{ ...NO_PAD, b: true }, NO_PAD], [dash, dash]);
    expect(g.cpu.vy).toBeGreaterThan(400);
    expect(Math.abs(g.me.vy)).toBeLessThan(200);
    expect(g.cooldown).toEqual([RECHARGE - 1, RECHARGE]);
    g.stepSeats(idle, [dash, dash]);
    expect(g.cooldown).toEqual([RECHARGE - 2, RECHARGE - 1]);
});

it('a bank shot survives a guest frame and a winning goal only counts once', () => {
    const g = new Luftpuck(5), guest = new Luftpuck(9);
    g.wait = 0;
    g.goals[1] = WIN - 1;
    g.rally = 2;
    g.puck = { x: R - PR, y: MID, vx: 200, vy: 0 };
    g.stepSeats(idle, idle);
    expect(g.puck.vx).toBeLessThan(0);
    g.puck = { x: 120, y: BOT + PR - .1, vx: 0, vy: 220 };
    for (let i = 0; i < 10; i++) g.stepSeats(idle, idle);
    guest.unpack(g.pack());
    expect(guest.over).toBe(true);
    expect(guest.goalBanks).toBe(1);
    expect(guest.goals).toEqual([0, WIN]);
    expect(guest.scoreOf(1)).toBe(600);
    expect(guest.event.kind).toBe('goal');
    expect(guest.pack()).toBe(g.pack());
});

it('releases the puck from a stalled rally and keeps both sticks on their half', () => {
    const g = new Luftpuck(7);
    g.wait = 0;
    g.puck = { x: 40, y: MID, vx: 0, vy: 0 };
    for (let i = 0; i < 95; i++) g.stepSeats(idle, idle);
    expect(g.wait).toBeGreaterThan(0);
    expect(g.puck.y).toBe(MID);
    for (let i = 0; i < 180; i++) {
        g.stepSeats([{ ...NO_PAD, up: true }, { ...NO_PAD, down: true }], [dash, dash]);
        expect(g.me.y).toBeGreaterThanOrEqual(MID + MR);
        expect(g.cpu.y).toBeLessThanOrEqual(MID - MR);
        expect(g.cpu.y).toBeGreaterThanOrEqual(TOP + MR);
    }
});
