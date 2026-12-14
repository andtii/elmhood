import { describe, expect, it } from 'vitest';
import { away, DIST, follow, HIDDEN, HIGH, LOW, MARGIN, OVER, reach, rise, ROOF, start, turn, zoom, type Kind } from './orbit.ts';

const o3 = () => ({ x: 0, y: 0, z: 0 });
const KINDS: Kind[] = ['bus', 'train'];

describe('the view from outside', () => {
    it('starts behind and above what one sits in, and comes out from it', () => {
        for (const k of KINDS) {
            const o = start(k, 0), d = away(o, o3());     // going north (−z): behind is south
            expect(d.z, k).toBeGreaterThan(0.9);
            expect(Math.abs(d.x)).toBeLessThan(1e-9);
            expect(d.y).toBeGreaterThan(0.3);
            expect(o.now).toBeLessThan(o.dist);
            for (let i = 0; i < 300; i++) reach(o, Infinity, true, 1 / 60);
            expect(o.now).toBeCloseTo(DIST[k].start, 1);
            expect(OVER[k]).toBeGreaterThan(ROOF[k]);
        }
    });
    it('turns all round, and never below the roof or past straight above', () => {
        const o = start('bus', 1);
        turn(o, 0, -1);
        for (let i = 0; i < 100; i++) { turn(o, 0.2, -0.3); expect(o.up).toBe(LOW); expect(away(o, o3()).y).toBeGreaterThan(0); }
        expect(Math.abs(o.side)).toBeLessThanOrEqual(Math.PI);
        turn(o, 0, 9); expect(o.up).toBe(HIGH);
        const d = away(o, o3());
        expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 9);
    });
    it('zooms within its bounds, and a broken pinch changes nothing', () => {
        const o = start('train', 0);
        zoom(o, 'train', 100); expect(o.dist).toBe(DIST.train.max);
        zoom(o, 'train', 1e-4); expect(o.dist).toBe(DIST.train.min);
        for (const k of [0, NaN, Infinity, -1]) zoom(o, 'train', k);
        expect(o.dist).toBe(DIST.train.min);
    });
    it('a wall pulls it in at once, and it goes out softly after', () => {
        const o = start('bus', 0);
        for (let i = 0; i < 600; i++) reach(o, Infinity, true, 1 / 60);
        expect(reach(o, 5, false, 1 / 60)).toBeCloseTo(5 - MARGIN, 9);
        const next = reach(o, Infinity, true, 1 / 60);
        expect(next).toBeGreaterThan(5 - MARGIN);
        expect(next).toBeLessThan(5);
        expect(reach(o, 0.1, false, 1 / 60)).toBeGreaterThan(0);
    });
    it('goes on over a bridge the vehicle runs under, in the open; kept waiting under it, it comes in', () => {
        const o = start('train', 0);
        for (let i = 0; i < 600; i++) reach(o, Infinity, true, 1 / 60);
        const out = o.now;
        for (let i = 0; i < (HIDDEN - 0.5) * 60; i++) expect(reach(o, 2, true, 1 / 60)).toBe(out);
        for (let i = 0; i < 60; i++) reach(o, 2, true, 1 / 60);
        expect(o.now).toBeCloseTo(2 - MARGIN, 9);
        for (let i = 0; i < 600; i++) reach(o, Infinity, true, 1 / 60);
        expect(reach(o, 2, true, 1 / 60)).toBe(o.now);
        expect(o.now).toBeCloseTo(out, 1);           // the next bridge counts anew
    });
    it('rises over a house in the way, sinks again after, and stays where one is under a bridge', () => {
        const o = start('bus', 0), house = (up: number) => up > 0.7;
        for (let i = 0; i < 120; i++) rise(o, house, 1 / 60);
        expect(o.up).toBe(start('bus', 0).up);       // what one chose is kept
        expect(o.up + o.lift).toBeGreaterThan(0.7);
        expect(o.up + o.lift).toBeLessThan(1.1);
        expect(away(o, o3()).y).toBeCloseTo(Math.sin(o.up + o.lift), 9);
        const top = o.lift;
        rise(o, () => true, 1 / 60); expect(o.lift).toBeLessThan(top);
        for (let i = 0; i < 900; i++) rise(o, () => true, 1 / 60);
        expect(o.lift).toBeLessThan(0.01);
        for (let i = 0; i < 60; i++) rise(o, () => false, 1 / 60);
        expect(o.lift).toBeLessThan(0.01);
    });
    it('turns with the vehicle the short way round, keeping the side one chose', () => {
        const o = start('bus', 3.1);
        turn(o, 0.5, 0);
        const was = o.yaw;
        follow(o, -3.1, 0.1);
        expect(o.yaw).toBeGreaterThan(was);          // on past π, not back the long way
        expect(o.yaw - was).toBeLessThan(0.09);
        for (let i = 0; i < 300; i++) follow(o, -3.1, 1 / 60);
        expect(Math.cos(o.yaw + 3.1)).toBeCloseTo(1, 6);
        expect(o.side).toBeCloseTo(0.5, 9);
    });
});
