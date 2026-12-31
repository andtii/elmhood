import { beforeEach, describe, expect, it } from 'vitest';
import { bikeHomeX, bikeHomeZ, bikeId, type BikeMsg, type RideMsg } from '@elmhood/protocol';
import { addHandSlots, addSlots, alongs, away, bikes, freeSlot, leave, nearestBike, onBikes, paintOf, removeSlots, resetBikes, riders, slots, standing, take, tileSlotsCame, type Slot } from './store.ts';

const sent: (BikeMsg | RideMsg)[] = [];
let off = 0;
const slot = (x: number, z: number, bike: boolean): Slot => ({ id: bikeId(x, z), x, y: 100, z, a: 0, pitch: 0, bike });
const A = slot(10, -10, true), B = slot(10.75, -10, false), C = slot(11.5, -10, true);

beforeEach(() => {
    bikes.me = () => 7; bikes.send = (m) => { sent.push(m); }; bikes.putOff = () => { off++; };
    resetBikes(); removeSlots('+0_+0');
    sent.length = 0; off = 0;
    addSlots([A, B, C]);
});

describe('bicycles', () => {
    it('one is taken from its stand, and gone from it', () => {
        expect(nearestBike(10.1, 100, -9, 2)?.id).toBe(A.id);
        take(A.id, A.x, A.y, A.z);
        expect(standing(A)).toBe(0);
        expect(riders.get(7)).toBe(A.id);
        expect(freeSlot(10.1, 100, -9, 2)?.id).toBe(A.id);
        expect(sent).toMatchObject([{ action: 'take', bike: A.id }]);
    });
    it('parks in another place, and at home again', () => {
        take(A.id, A.x, A.y, A.z);
        leave(B.id, B.x, B.y, B.z, 0);
        expect(standing(B)).toBe(A.id);
        expect(standing(A)).toBe(0);
        expect(nearestBike(B.x, 100, B.z, 0.3)?.id).toBe(A.id);
        take(A.id, B.x, B.y, B.z);
        leave(A.id, A.x, A.y, A.z, 0);
        expect(standing(A)).toBe(A.id);
        expect(away.size).toBe(0);
    });
    it('stands loose where it is left, to be taken by anybody', () => {
        take(C.id, C.x, C.y, C.z);
        leave(0, 60, 101, -60, 1);
        expect(standing(C)).toBe(0);
        expect(nearestBike(60.5, 101, -60, 2)?.id).toBe(C.id);
        expect(nearestBike(60.5, 110, -60, 2)).toBeNull();
        onBikes([{ id: C.id, rider: 9, slot: 0, x: 60, y: 101, z: -60, yaw: 0 }], 1e9);
        expect(nearestBike(60.5, 101, -60, 2)).toBeNull();
        expect(riders.get(9)).toBe(C.id);
        onBikes([{ id: C.id, rider: 0, slot: C.id, x: 0, y: 0, z: 0, yaw: 0 }], 1e9);
        expect(standing(C)).toBe(C.id);
    });
    it('somebody else got it first', () => {
        take(A.id, A.x, A.y, A.z);
        onBikes([{ id: A.id, rider: 9, slot: 0, x: 0, y: 0, z: 0, yaw: 0 }]);
        expect(bikes.mine).toBe(0);
        expect(off).toBe(1);
    });
    it('late news of having got on does not put one back on', () => {
        take(A.id, A.x, A.y, A.z);
        const echo = { ...away.get(A.id)! };
        leave(0, 12, 100, -12, 0, 1000);
        onBikes([echo], 1100);
        expect(riders.size).toBe(0);
        sent.length = 0;
        // later it means the server didn't take the leaving
        onBikes([echo], 9000);
        expect(sent).toMatchObject([{ action: 'leave', bike: A.id, x: 12 }]);
    });
    it('a lost connection puts one off', () => {
        take(A.id, A.x, A.y, A.z);
        resetBikes();
        expect(off).toBe(1);
        expect(standing(A)).toBe(A.id);
    });
    it('a stand put out by hand over the border is back when the tile it stands in comes again', () => {
        const own = slot(260, -10, true), over = slot(249, -10, true);    // one stand, across x = 250
        addHandSlots([own, over]);
        removeSlots('+0_+0');
        expect([slots.has(own.id), slots.has(over.id)]).toEqual([true, false]);
        tileSlotsCame('+0_+0', [A]);
        expect([slots.has(A.id), slots.has(B.id), slots.has(over.id)]).toEqual([true, false, true]);
        expect(nearestBike(249, 100, -9, 2)?.id).toBe(over.id);
        removeSlots('+1_+0');
    });
    it('a tile leaves with its places; a bicycle has one colour everywhere', () => {
        removeSlots('+0_+0');
        expect(slots.size).toBe(0);
        expect(paintOf(A.id)).toBe(paintOf(bikeId(bikeHomeX(A.id), bikeHomeZ(A.id))));
    });
    it('who rides along in a taxi, and on which seat, until its driver is out', () => {
        const b = { id: C.id, rider: 8, slot: 0, x: 1, y: 2, z: 3, yaw: 0 };
        onBikes([{ ...b, along: [7, 0, 9] }]);
        expect([...alongs]).toEqual([[7, { id: C.id, seat: 0 }], [9, { id: C.id, seat: 2 }]]);
        expect(bikes.mine).toBe(0);
        onBikes([{ ...b, rider: 0 }]);
        expect(alongs.size).toBe(0);
    });
});
