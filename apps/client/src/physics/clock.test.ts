// The sim clock steps exactly, follows the server clock without jumps, and snaps on big gaps.
import { describe, expect, it } from 'vitest';
import { SimClock, SNAP_MS } from './clock.ts';

const STEP = 1000 / 60;

describe('SimClock', () => {
    it('starts by snapping to the server clock', () => {
        const c = new SimClock();
        expect(c.tick(STEP, 1_000_000)).toBe(true);
        expect(c.t).toBe(1_000_000);
        expect(c.t - c.prev).toBeCloseTo(STEP);
    });

    it('advances one step per tick while in step with the server', () => {
        const c = new SimClock();
        let now = 5000;
        c.tick(STEP, now);
        for (let i = 0; i < 120; i++) {
            now += STEP;
            expect(c.tick(STEP, now)).toBe(false);
            expect(c.t - c.prev).toBeCloseTo(STEP, 6);
        }
        expect(c.t).toBeCloseTo(now, 6);
    });

    it('eases out drift instead of jumping', () => {
        const c = new SimClock();
        c.tick(STEP, 0);
        // the server clock is 200 ms ahead (a clock correction): steps grow a little, never jump
        let now = 200, maxStep = 0;
        for (let i = 0; i < 200; i++) {
            now += STEP;
            c.tick(STEP, now);
            maxStep = Math.max(maxStep, c.t - c.prev);
        }
        expect(maxStep).toBeLessThan(STEP + 0.06 * 200);
        expect(Math.abs(c.t - now)).toBeLessThan(1);
    });

    it('snaps when it falls too far behind (a slow device, a background tab)', () => {
        const c = new SimClock();
        c.tick(STEP, 0);
        expect(c.tick(STEP, SNAP_MS + 100)).toBe(true);
        expect(c.snapped).toBe(true);
        expect(c.t).toBe(SNAP_MS + 100);
        expect(c.tick(STEP, SNAP_MS + 100 + STEP)).toBe(false);
        expect(c.snapped).toBe(false);
    });

    it('renders between the last two ticks', () => {
        const c = new SimClock();
        c.tick(STEP, 1000);
        c.tick(STEP, 1000 + STEP);
        expect(c.renderTime(0)).toBeCloseTo(c.prev);
        expect(c.renderTime(1)).toBeCloseTo(c.t);
        expect(c.renderTime(0.5)).toBeCloseTo((c.prev + c.t) / 2);
        expect(c.renderTime(7)).toBeCloseTo(c.t);
    });
});
