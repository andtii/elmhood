import { describe, expect, it, vi } from 'vitest';
import type { PlayerBody } from '../physics/playerBody.ts';
import { getUp, seatStep, sitting, type SeatWorld } from '../seats/sitting.ts';
import { offerSeats, seatPress, seatUi, withdrawSeats } from '../seats/state.ts';
import { roomSeat } from '../../../../packages/protocol/src/roomSeat.ts';
import { PLACES, facing, hung, placeOf } from './places.ts';
import { swingSeat } from './ride.ts';
import { FEET, HIGHEST, Swing, along, leapTo, outOf } from './swing.ts';

vi.mock('./sound.ts', () => ({ creak() {}, leap() {}, land() {} }));

const DT = 1 / 60;
const run = (s: Swing, seconds: number, ahead: number) => { let most = 0; for (let t = 0; t < seconds; t += DT) { s.tick(DT, ahead); most = Math.max(most, Math.abs(s.a)); } return most; };

describe('a swing', () => {
    it('goes higher while pumped, in a dozen times to and fro nearly as high as it gets, and never over', () => {
        const s = new Swing();
        const soon = run(s, 6, 1), later = run(s, 24, 1);
        expect(soon).toBeGreaterThan(0.15);
        expect(later).toBeGreaterThan(0.75);
        expect(run(s, 120, 1)).toBeLessThan(HIGHEST + 0.02);
    });
    it('goes on a good while by itself, and stands still soon when braked', () => {
        const s = new Swing();
        run(s, 30, 1);
        const high = s.high;
        run(s, 10, 0);
        expect(s.high).toBeGreaterThan(high * 0.75);
        run(s, 3, -1);
        expect(s.slow).toBe(true);
        run(s, 20, -1);
        expect([s.a, s.v]).toEqual([0, 0]);
    });
    it('left alone hangs still', () => { const s = new Swing(); run(s, 5, 0); expect(s.a).toBe(0); });
    it('is as far out as the feet say', () => {
        const h = { x: 10, y: 102.3, z: 20, yaw: 0.7 };
        for (const a of [-0.9, 0, 0.4]) expect(outOf(h, along(h, a, FEET))).toBeCloseTo(a, 6);
        // ahead of who sits there is where they look
        const p = along(h, 0.5, FEET);
        expect((p.x - h.x) * -Math.sin(h.yaw) + (p.z - h.z) * -Math.cos(h.yaw)).toBeGreaterThan(0);
    });
    it('a leap goes farther the faster and higher', () => { expect(leapTo(0.6, 2)).toBeGreaterThan(leapTo(0, 0)); expect(leapTo(1, 5)).toBeLessThanOrEqual(3.6); });
});

describe('the swings of the playgrounds', () => {
    it('each have a name the server takes, its own', () => {
        expect(PLACES.length).toBeGreaterThan(20);
        expect(new Set(PLACES.map((p) => p.key)).size).toBe(PLACES.length);
        for (const p of PLACES) { expect(roomSeat(p.key)).toBe(p.key); expect(placeOf(p.key)).toBe(p); }
        expect(placeOf('room/pub/0')).toBeUndefined();
    });
    it('one sits across the beam, to the side one looks', () => {
        const p = PLACES[0]!, a = facing(p, 1), b = facing(p, 1 + Math.PI);
        expect(Math.abs(Math.cos(a - b))).toBeCloseTo(1);
        expect(Math.cos(a - b)).toBeLessThan(0);
        expect(Math.cos(a - 1)).toBeGreaterThanOrEqual(0);
        expect(Math.sin(a) * Math.cos(p.angle) - Math.cos(a) * -Math.sin(p.angle)).toBeCloseTo(0);
    });
});

describe('swinging', () => {
    const p = PLACES[0]!, fwd = [Math.sin(p.angle), -Math.cos(p.angle)] as const, yaw = { set: NaN };
    const body = () => { const b = { curr: { x: p.x + fwd[0] * 0.8, y: 0, z: p.z + fwd[1] * 0.8 }, reset() {}, moveTo(x: number, y: number, z: number) { b.curr = { x, y: y - 0.87, z }; }, place(x: number, y: number, z: number) { b.curr = { x, y, z }; }, clearAt: () => true }; return b; };
    const world = (o: Partial<SeatWorld> = {}): SeatWorld => ({ can: true, offer: true, walk: 0, taken: () => false, ...o });
    const sit = () => {
        const b = body(), step = (o: Partial<SeatWorld> = {}) => seatStep(b as unknown as PlayerBody, world(o), DT, yaw);
        offerSeats('swings', [swingSeat(p, 0, b.curr.x, b.curr.z, () => 0)]);
        step(); expect(seatUi.act).toBe('sit');
        seatPress.pressed = true; expect(step()).toBe(true);
        return { b, step };
    };
    const outward = (b: { curr: { x: number; z: number } }) => (b.curr.x - p.x) * fwd[0] + (b.curr.z - p.z) * fwd[1];
    const end = () => { if (sitting.seat) getUp(body() as unknown as PlayerBody); withdrawSeats('swings'); };

    it('forward swings and doesn\'t get one up; Z brakes, then stands one up on the ground', () => {
        const { b, step } = sit();
        let out = 0;
        for (let t = 0; t < 20; t += DT) { expect(step({ walk: 1 })).toBe(true); out = Math.max(out, outward(b)); }
        expect(out).toBeGreaterThan(1);
        seatPress.pressed = true;
        let t = 0;
        while (step()) { t += DT; expect(t).toBeLessThan(6); }
        expect(sitting.seat).toBeNull();
        expect(b.curr.y).toBe(0);
        end();
    });
    it('a jump at speed is a leap off it, down ahead of it', () => {
        const { b, step } = sit();
        for (let t = 0; t < 16; t += DT) step({ walk: 1 });
        while (outward(b) < 0.8) step({ walk: 1 });
        step({ can: false, jump: true });
        let t = 0, top = 0;
        while (step()) { t += DT; top = Math.max(top, b.curr.y); }
        expect(t).toBeLessThan(0.7);
        expect(top).toBeGreaterThan(0.2);
        expect(sitting.seat).toBeNull();
        expect(outward(b)).toBeGreaterThan(1.4);
        expect(b.curr.y).toBe(0);
        end();
    });
    it('a game or a jump on the map gets one up at once', () => { const { step } = sit(); expect(step({ can: false })).toBe(false); expect(sitting.seat).toBeNull(); expect(hung(p, 0, 0).y).toBeCloseTo(2.3); end(); });
});
