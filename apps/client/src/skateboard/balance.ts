import { BOARDS, type BoardKind } from './kinds.ts';

/** Positive is right of centre, lean left to bring the needle back.
 * The same timing and needle work on two wheels, a ledge or a rail. */
export type Balance = { time: number; balance: number; seed: number };

export function stepBalance(g: Balance, kind: BoardKind, steer: number, dt: number) {
    g.time += dt;
    const b = BOARDS[kind].balance;
    const drift = .55 * Math.sin(g.time * 1.9 + g.seed) + .35 * Math.sin(g.time * 3.7 + g.seed * 2);
    const correction = Math.abs(steer) > .14 ? steer * 2.25 : 0;
    g.balance += (drift * b * (.48 + g.time * .24) + g.balance * .86 * b + correction) * dt;
    return Math.abs(g.balance) < 1;
}

export type Manual = Balance & { nose: boolean };
export function manual(ahead: number, speed: number): Manual | null {
    if (speed < 1.2) return null;
    return { time: 0, balance: 0, seed: speed * .74, nose: ahead < -.35 };
}
