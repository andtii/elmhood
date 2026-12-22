import { describe, expect, it } from 'vitest';
import { BEHIND, BY, Follow, SIDE, type Owner } from './follow.ts';

const DT = 1 / 60;
const owner = (o: Partial<Owner> = {}): Owner => ({ x: 0, y: 10, z: 0, yaw: 0, speed: 0, away: false, emote: '', ...o });
const flat = () => 10;
/** The owner goes `m` metres the way (dx, dz) at `v` m/s. */
function go(f: Follow, o: Owner, dx: number, dz: number, m: number, v: number, each?: () => void) {
    o.speed = v; o.yaw = Math.atan2(-dx, -dz);
    for (let s = 0; s < m; s += v * DT) { o.x += dx * v * DT; o.z += dz * v * DT; f.update(DT, o, flat); each?.(); }
}
function stand(f: Follow, o: Owner, sec: number, each?: () => void) {
    o.speed = 0;
    for (let t = 0; t < sec; t += DT) { f.update(DT, o, flat); each?.(); }
}
const apart = (f: Follow, o: Owner) => Math.hypot(f.x - o.x, f.z - o.z);

describe('an animal that follows', () => {
    it('walks a little behind, on the left', () => {
        const f = new Follow(), o = owner();
        go(f, o, 0, -1, 20, 2);
        expect(f.z - o.z).toBeCloseTo(BEHIND, 0);
        expect(f.x - o.x).toBeCloseTo(-SIDE, 1);
        expect(f.v).toBeCloseTo(2, 1);
        expect(f.sit).toBeLessThan(0.05);
    });

    it('keeps up with a runner and a bicycle', () => {
        for (const v of [7, 11]) {
            const f = new Follow(), o = owner();
            go(f, o, 1, 0, 60, v);
            expect(apart(f, o)).toBeLessThan(3.2);
        }
    });

    it('comes up, sits when the owner stands still, and gets up again', () => {
        const f = new Follow(), o = owner();
        go(f, o, 0, -1, 10, 3);
        stand(f, o, 4);
        expect(f.v).toBe(0);
        expect(f.sit).toBeGreaterThan(0.95);
        expect(apart(f, o)).toBeLessThan(Math.hypot(BY, SIDE) + 0.3);
        go(f, o, 0, -1, 6, 2);
        expect(f.sit).toBeLessThan(0.05);
    });

    it('goes round a corner in the owner\'s footsteps, not across it', () => {
        const f = new Follow(), o = owner();
        go(f, o, 0, -1, 10, 4);
        let worst = 0;
        // (never farther from the two legs of the way than it goes beside them)
        go(f, o, 1, 0, 10, 4, () => { worst = Math.max(worst, Math.min(Math.abs(f.x), Math.abs(f.z - o.z))); });
        expect(worst).toBeLessThan(SIDE + 0.25);
    });

    it('waits while the owner is away and comes the same way after', () => {
        const f = new Follow(), o = owner();
        go(f, o, 0, -1, 5, 2);
        o.away = true;
        stand(f, o, 1);
        const x = f.x, z = f.z;
        go(f, o, 1, 0, 15, 5);
        expect([f.x, f.z]).toEqual([x, z]);
        expect(f.sit).toBeGreaterThan(0.9);
        o.away = false;
        let top = 0;
        stand(f, o, 6, () => { top = Math.max(top, f.v); });
        expect(top).toBeGreaterThan(6);
        expect(apart(f, o)).toBeLessThan(1.3);
        expect(f.grown).toBe(1);
    });

    it('turns up beside an owner who jumped, rode far off or took a lift, never on the way there', () => {
        for (const move of [(o: Owner) => { o.x += 900; }, (o: Owner) => { o.y += 30; }]) {
            const f = new Follow(), o = owner();
            stand(f, o, 1);
            o.away = true;
            const x = f.x;
            move(o);
            f.update(DT, o, flat);
            expect(f.x).toBe(x);
            o.away = false;
            f.update(DT, o, () => null);
            expect(apart(f, o)).toBeLessThan(1);
            expect(f.y).toBe(o.y);
            expect(f.grown).toBeLessThan(0.1);   // (it grows out of nothing, in a third of a second)
        }
    });

    it('is not there for somebody first seen in a bus', () => {
        const f = new Follow();
        f.update(DT, owner({ away: true }), flat);
        expect(f.here).toBe(false);
    });

    it('is glad for a wave, shakes its head at a fart, and sits down again', () => {
        const f = new Follow(), o = owner();
        stand(f, o, 3);
        o.emote = 'wave';
        stand(f, o, 0.5);
        expect(f.glad).toBeGreaterThan(0);
        expect(f.sit).toBeLessThan(0.2);
        o.emote = '';
        stand(f, o, 3);
        expect(f.glad).toBe(-1);
        expect(f.sit).toBeGreaterThan(0.9);
        o.emote = 'fart';
        stand(f, o, 0.5);
        expect(f.no).toBe(true);
        expect(f.sit).toBeGreaterThan(0.9);
    });

    it('stands on the slope beside its owner, but level on a bridge', () => {
        const slope = (x: number) => 10 + x * 0.3, f = new Follow(), o = owner();
        for (let i = 0; i < 300; i++) { o.z -= 2 * DT; o.speed = 2; f.update(DT, o, slope); }
        expect(f.y).toBeCloseTo(slope(f.x), 2);
        o.y = 16;
        const g = new Follow();
        for (let i = 0; i < 300; i++) { o.z -= 2 * DT; g.update(DT, o, slope); }
        expect(g.y).toBeCloseTo(16, 5);
    });
});
