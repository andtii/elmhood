import { afterEach, describe, expect, it } from 'vitest';
import { getUp, seatRefused, seatStep, sitting, type SeatWorld } from './sitting.ts';
import { offerSeats, seatPress, seatUi, withdrawSeats } from './state.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import type { NamedSeat } from './types.ts';
import { benchSeats } from './benches.ts';

// a stool at (0, 0) facing −z; a body standing just in front of it
const stool: NamedSeat = { key: 'room/pub/0', x: 0, z: 0, y: 0, h: 0.76, yaw: 0 };
function body(clear = (_x: number, _z: number) => true) {
    const b = { curr: { x: 0, y: 0, z: -0.8 }, placed: null as null | number[], held: 0,
        reset() {}, moveTo(x: number, y: number, z: number) { b.held++; b.curr = { x, y: y - 0.87, z }; },
        place(x: number, y: number, z: number) { b.placed = [x, y, z]; b.curr = { x, y, z }; }, clearAt: (x: number, _y: number, z: number) => clear(x, z) };
    return b;
}
const world = (o: Partial<SeatWorld> = {}): SeatWorld => ({ can: true, offer: true, walk: 0, taken: () => false, ...o });
const yaw = { set: NaN };

afterEach(() => { if (sitting.seat) getUp(body() as unknown as PlayerBody); withdrawSeats('t'); seatPress.pressed = false; seatUi.note = ''; });

describe('sitting on a seat', () => {
    it('Z near a free seat sits one on it; Z again gets one up in front of it', () => {
        offerSeats('t', [stool]);
        const b = body();
        expect(seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw)).toBe(false);
        expect(seatUi.act).toBe('sit');
        seatPress.pressed = true;
        expect(seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw)).toBe(true);
        expect(sitting.seat?.key).toBe('room/pub/0');
        expect(seatUi.act).toBe('up');
        seatPress.pressed = true;
        expect(seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw)).toBe(false);
        expect(sitting.seat).toBeNull();
        expect(b.placed![2]).toBeCloseTo(-0.65);
    });
    it('another prompt near (the cue at a pool table) comes first: the seat\'s goes, one stays seated; taking the cue gets one up cleanly', () => {
        offerSeats('t', [stool]);
        const b = body((x, z) => !(z < -0.3 && z > -1.5));     // the table in front of the stool
        expect(seatStep(b as unknown as PlayerBody, world({ offer: false }), 1 / 60, yaw)).toBe(false);
        expect(seatUi.act).toBe('');                            // not offered beside the table
        seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw);
        seatPress.pressed = true;
        seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw);
        expect(sitting.seat).not.toBeNull();
        // the turn comes: the cue's prompt shows, the seat's doesn't
        expect(seatStep(b as unknown as PlayerBody, world({ offer: false }), 1 / 60, yaw)).toBe(true);
        expect(seatUi.act).toBe('');
        // the cue is taken (a game's session): up, beside the stool, not in the table
        expect(seatStep(b as unknown as PlayerBody, world({ can: false, offer: false }), 1 / 60, yaw)).toBe(false);
        expect(sitting.seat).toBeNull();
        expect(Math.abs(b.placed![0])).toBeGreaterThan(0.5);
    });
    it('a refused seat: up, with a word', () => {
        offerSeats('t', [stool]);
        const b = body();
        seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw);
        seatPress.pressed = true;
        seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw);
        seatRefused();
        expect(seatUi.note).toBe('Någon annan sitter där');
        expect(seatStep(b as unknown as PlayerBody, world(), 1 / 60, yaw)).toBe(false);
        expect(sitting.seat).toBeNull();
    });
    it('a seat somebody has is not offered', () => {
        offerSeats('t', [stool]);
        seatStep(body() as unknown as PlayerBody, world({ taken: (k) => k === 'room/pub/0' }), 1 / 60, yaw);
        expect(seatUi.act).toBe('');
    });
});

describe('a seat with nowhere to stand up', () => {
    it('is not offered (a bench inside something put there by hand)', () => {
        const inside: NamedSeat = { ...stool, key: 'room/bench-x/0' };
        offerSeats('t', [inside]);
        seatStep(body(() => false) as unknown as PlayerBody, world(), 1 / 60, yaw);
        expect(seatUi.act).toBe('');
    });
});

/** The pavement's top is 0.18 over the terrain (0): one can only stand on it, not in it. */
const paved = (_x: number, _z: number, y: number) => y >= 0.18 - 0.06;
/** Somebody standing on that pavement in front of a bench at (0, 0). */
const pavedBody = () => { const b = body(); b.curr = { x: 0, y: 0.18, z: 0.8 }; (b as { clearAt: unknown }).clearAt = (x: number, y: number, z: number) => paved(x, z, y); return b; };

describe('a bench on a pavement', () => {
    it("is offered as a seat when it stands on the pavement (its prop's top)", () => {
        offerSeats('t', benchSeats([{ id: 'n1', kind: 'bench', p: [0, 0], a: 0, top: 0.18 }], 0, 0, 10, () => 0));
        seatStep(pavedBody() as unknown as PlayerBody, world(), 1 / 60, yaw);
        expect(seatUi.act).toBe('sit');
    });
    it('was never offered at the terrain under it', () => {
        offerSeats('t', benchSeats([{ id: 'n2', kind: 'bench', p: [0, 0], a: 0 }], 0, 0, 10, () => 0));
        seatStep(pavedBody() as unknown as PlayerBody, world(), 1 / 60, yaw);
        expect(seatUi.act).toBe('');
    });
});
