import { describe, expect, it, vi } from 'vitest';
import type { PlayerBody } from '../physics/playerBody.ts';
import { roomSeat } from '../../../../packages/protocol/src/roomSeat.ts';
import { getUp, seatStep, sitting, type SeatWorld } from '../seats/sitting.ts';
import { offerSeats, seatPress, seatUi, withdrawSeats } from '../seats/state.ts';
import { SIT_TOP } from '../seats/types.ts';
import { toySeats } from './toyRide.ts';
import { Going, SLIDE_END, Slide, TOYS, sitsOn, slideAt, slideLean, toyOf } from './toys.ts';

vi.mock('./sound.ts', () => ({ creak() {}, leap() {}, land() {}, whoosh() {} }));

const DT = 1 / 60, one = (k: string) => TOYS.find((t) => t.kind === k)!;
const goes = (on: number, s = 6) => { const g = new Going(one('seesaw')); for (let t = 0; t < s; t += DT) g.tick(DT, on); return g; };
const most = (g: Going) => Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(g.tilt(i * 50))));

describe('what one can play on', () => {
    it('has places the server takes, each its own', () => {
        const keys = TOYS.flatMap((t) => t.seats.map((s) => s.key));
        expect(new Set(keys).size).toBe(keys.length);
        for (const k of keys) { expect(roomSeat(k)).toBe(k); expect(toyOf(k)!.seat.key).toBe(k); }
        expect(TOYS.filter((t) => t.kind === 'seesaw').every((t) => t.seats.length === 2)).toBe(true);
    });
    it('a seesaw lies on its one end alone, goes gently with one, farther with two, and comes to rest again', () => {
        expect(goes(0).tilt(1234)).toBe(one('seesaw').rest);
        expect(most(goes(1))).toBeGreaterThan(0.08);
        expect(most(goes(2))).toBeGreaterThan(most(goes(1)) * 1.8);
        // (no seat into the ground)
        expect(0.55 - 1.7 * Math.sin(most(goes(2)))).toBeGreaterThan(0.1);
        const g = goes(2);
        for (let t = 0; t < 8; t += DT) g.tick(DT, 0);
        expect([g.moves, g.tilt(777)]).toEqual([false, one('seesaw').rest]);
    });
    it('the one up looks down at the other, who leans back', () => {
        const t = one('seesaw'), [a, b] = t.seats.map((s) => sitsOn(t, s, 0, 0.2));
        expect(b!.y - a!.y).toBeCloseTo(3 * Math.sin(0.2));
        expect([a!.lean, b!.lean]).toEqual([0.2, -0.2]);
        // level, both sit on the seats
        expect(sitsOn(t, t.seats[0]!, 0, 0).y + SIT_TOP).toBeCloseTo(0.65);
    });
    it('a slide: up its ladder, and down along it to its foot, never through it', () => {
        const t = one('slide'), s = new Slide(t, 10), u = (p: { x: number; z: number }) => (p.x - t.x) * Math.cos(t.angle) + (p.z - t.z) * Math.sin(t.angle);
        let top = 0, time = 0, last = -Infinity;
        for (; !s.done; time += DT) {
            const p = s.tick(DT);
            top = Math.max(top, p.y);
            expect(time).toBeLessThan(6);
            if (s.climbs) continue;
            const seat = u(p) - Math.sin(p.lean) * SIT_TOP;
            expect(seat).toBeGreaterThanOrEqual(last - 1e-6); last = seat;
            expect(p.y + Math.cos(p.lean) * SIT_TOP - 10).toBeCloseTo(slideAt(seat).y, 5);
        }
        expect(top).toBeCloseTo(11.3, 1);
        expect(time).toBeGreaterThan(2.5);
        const mid = [t.x + Math.cos(t.angle), t.z + Math.sin(t.angle)] as const;
        expect(slideLean(t, ...mid)).toBeLessThan(-0.15);
    });
});

describe('playing', () => {
    const yaw = { set: NaN }, world = (o: Partial<SeatWorld> = {}): SeatWorld => ({ can: true, offer: true, walk: 0, taken: () => false, ...o });
    const begin = (kind: string) => {
        const t = one(kind), s = t.seats[0]!, at = [t.x + s.u * Math.cos(t.angle), t.z + s.u * Math.sin(t.angle)] as const;
        const b = { curr: { x: at[0], y: 0, z: at[1] }, reset() {}, moveTo(x: number, y: number, z: number) { b.curr = { x, y: y - 0.87, z }; }, place(x: number, y: number, z: number) { b.curr = { x, y, z }; }, clearAt: () => true };
        const step = (o: Partial<SeatWorld> = {}) => seatStep(b as unknown as PlayerBody, world(o), DT, yaw);
        offerSeats('toys', toySeats(t, 0, () => 0));
        step();
        const said = seatUi.says;
        seatPress.pressed = true;
        expect(step()).toBe(true);
        return { t, b, step, said, end: () => { if (sitting.seat) getUp(b as unknown as PlayerBody); withdrawSeats('toys'); } };
    };
    it('down a slide by itself, with nothing to press on the way, onto the ground past its foot', () => {
        const { t, b, step, said, end } = begin('slide');
        expect(said).toBe('Åk rutschkana');
        step(); expect([seatUi.act, sitting.ride?.anim]).toEqual(['', 'walk']);
        let n = 0;
        while (step({ walk: 1 })) expect(++n).toBeLessThan(400);
        expect(sitting.seat).toBeNull();
        expect(b.curr.y).toBe(0);
        expect(Math.hypot(b.curr.x - t.x, b.curr.z - t.z)).toBeCloseTo(SLIDE_END);
        end();
    });
    it.each(['seesaw', 'horse'])('on a %s until one stands up', (kind) => {
        const { step, end } = begin(kind);
        for (let i = 0; i < 120; i++) expect(step({ walk: 1 })).toBe(true);
        seatPress.pressed = true;
        expect(step()).toBe(false);
        expect(sitting.seat).toBeNull();
        end();
    });
});
