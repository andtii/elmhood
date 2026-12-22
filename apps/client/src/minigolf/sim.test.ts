import { describe, expect, it } from 'vitest';
import type { Hole } from './course.ts';
import { HOLES } from './holes.ts';
import { BALL_R, CUP_R, heightOf, moverAt, onLane, pathAt, ready, shoot, speedOf, V_MAX } from './sim.ts';
import { solve } from './solve.ts';

const straight: Hole = { n: 0, name: 't', theme: 't', par: 2, rings: [[[-0.5, 0], [0.5, 0], [0.5, 8], [-0.5, 8]]], tee: [0, 0.5], cup: [0, 6], line: [[0, 0.5], [0, 6]] };

describe('the ball', () => {
    it('rolls straight up a plain lane and stops short when hit softly', () => {
        const s = shoot(straight, 0, 0.5, 0, 1.5, 0);
        expect(s.holed).toBe(false);
        expect(s.x).toBeCloseTo(0, 6);
        // v² / 2a on felt (0.5 m/s²): 2.25 m
        expect(s.y - 0.5).toBeGreaterThan(2.1);
        expect(s.y - 0.5).toBeLessThan(2.4);
    });

    it('drops into the cup at a gentle speed, and lips past it when far too fast', () => {
        expect(shoot(straight, 0, 0.5, 0, 2.5, 0).holed).toBe(true);
        const fast = shoot(straight, 0, 0.5, 0, V_MAX, 0);
        expect(fast.holed).toBe(false);
        expect(fast.events.some((e) => e.k === 'lip')).toBe(true);
    });

    it('bounces off a wall and stays on the lane', () => {
        const s = shoot(straight, 0, 0.5, 0.6, 3, 0);
        expect(s.events.some((e) => e.k === 'wall')).toBe(true);
        expect(onLane(straight, s.x, s.y)).toBe(true);
        expect(Math.abs(s.x)).toBeLessThan(0.5);
    });

    it('is the same every time for the same putt and clock', () => {
        const h = HOLES[0]!, a = shoot(h, 0, 0.6, 0.02, 4, 12.3), b = shoot(h, 0, 0.6, 0.02, 4, 12.3);
        expect(a.x).toBe(b.x); expect(a.y).toBe(b.y); expect(a.path.length).toBe(b.path.length);
    });

    it('plays back along its path', () => {
        const s = shoot(straight, 0, 0.5, 0, 1.5, 0), mid = pathAt(s, s.time / 2);
        expect(mid.y).toBeGreaterThan(0.5); expect(mid.y).toBeLessThan(s.y);
        expect(pathAt(s, s.time + 1).y).toBe(s.y);
    });

    it('goes up a ramp only fast enough, and rolls back down otherwise', () => {
        const h: Hole = { ...straight, zones: [{ k: 'ramp', box: [-0.5, 2, 0.5, 3], along: 'y', rise: 0.3 }] };
        expect(heightOf(h, 0, 4)).toBeCloseTo(0.3, 6);
        expect(shoot(h, 0, 0.5, 0, 1.6, 0).y).toBeLessThan(2.6);
        expect(shoot(h, 0, 0.5, 0, 3.4, 0).y).toBeGreaterThan(3);
    });

    it('splashes in water', () => {
        const h: Hole = { ...straight, zones: [{ k: 'water', box: [-0.5, 2, 0.5, 3] }] };
        const s = shoot(h, 0, 0.5, 0, 3, 0);
        expect(s.water).toBe(true);
        expect(s.events.at(-1)!.k).toBe('splash');
    });

    it('goes through a tunnel and out at its far end, or rolls back when too slow for a loop', () => {
        const h: Hole = { ...straight, rings: [[[-0.5, 0], [0.5, 0], [0.5, 3], [-0.5, 3]], [[-0.5, 4], [0.5, 4], [0.5, 8], [-0.5, 8]]], tunnels: [{ a: [0, 2.7], ar: 0.3, to: [{ b: [0, 4.3], dir: 0 }], need: 2, look: 'loop' }] };
        const ok = shoot(h, 0, 0.5, 0, 4, 0);
        expect(ok.events.some((e) => e.k === 'tunnel')).toBe(true);
        expect(ok.y).toBeGreaterThan(4);
        expect(ok.path.some((p) => p.hidden)).toBe(true);
        const slow = shoot(h, 0, 0.5, 0, 2.2, 0);
        expect(slow.events.some((e) => e.k === 'back')).toBe(true);
        expect(slow.y).toBeLessThan(3);
    });

    it('is turned back by a barrier that is down, and gets past it when it is up', () => {
        const h: Hole = { ...straight, movers: [{ k: 'gate', p0: [0, 3], len: 0.5, r: 0.04, period: 10, on: 5, look: 'boom' }] };
        expect(moverAt(h.movers![0]!, 1)).not.toBeNull();
        expect(moverAt(h.movers![0]!, 6)).toBeNull();
        expect(shoot(h, 0, 0.5, 0, 2.5, 0).y).toBeLessThan(3);
        expect(shoot(h, 0, 0.5, 0, 2.5, 5.5).holed).toBe(true);
    });

    it('turns the meter into a speed from gentle to the hardest putt', () => {
        expect(speedOf(0)).toBeGreaterThan(0.1);
        expect(speedOf(1)).toBe(V_MAX);
        expect(speedOf(0.25)).toBeLessThan(1.2);
    });
});

describe('the course', () => {
    it('has 18 holes numbered in order, each with its tee and cup on the lane', () => {
        expect(HOLES.map((h) => h.n)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
        for (const h of HOLES) {
            expect(onLane(h, h.tee[0], h.tee[1]), `hole ${h.n} tee`).toBe(true);
            expect(onLane(h, h.cup[0], h.cup[1], ready(h).cup.i), `hole ${h.n} cup`).toBe(true);
            for (const r of ready(h).floors.flatMap((f) => f.rings)) for (const [x, y] of r) {
                expect(Math.abs(x), `hole ${h.n} width`).toBeLessThanOrEqual(2.3);
                expect(y, `hole ${h.n} length`).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(7.6);
            }
            expect(CUP_R).toBeGreaterThan(BALL_R);
        }
    });

    it('keeps every ball on its lane, whatever the putt', () => {
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (const h of HOLES) for (let i = 0; i < 60; i++) {
            const s = shoot(h, h.tee[0], h.tee[1], rnd() * 2 * Math.PI, speedOf(rnd()), rnd() * 30);
            if (!s.water) expect(onLane(h, s.x, s.y, s.s), `hole ${h.n}: (${s.x.toFixed(2)}, ${s.y.toFixed(2)})`).toBe(true);
        }
    });

    // "fullt spelbart": every hole can be holed, within par + 1 at best
    for (const h of HOLES) {
        it(`hole ${h.n}, ${h.name}, can be played through (par ${h.par})`, () => {
            const s = solve(h, 0, h.par + 1);
            expect(s, `hole ${h.n} found no way into the cup`).not.toBeNull();
            // the solution replays: every stroke from where the last one stopped, the last one in
            let x = h.tee[0], y = h.tee[1];
            for (const [i, k] of s!.strokes.entries()) {
                expect(Math.hypot(k.x - x, k.y - y)).toBeLessThan(1e-9);
                const r = shoot(h, k.x, k.y, k.aim, k.v, k.t);
                x = r.x; y = r.y;
                if (i === s!.strokes.length - 1) expect(r.holed).toBe(true);
            }
        }, 60000);
    }
});
