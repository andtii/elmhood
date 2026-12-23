// Getting on, riding and getting off a bus: the rules (board.ts).
import { describe, expect, it } from 'vitest';
import { TOWN, REGIONAL } from './models.ts';
import { seatPlan } from './seats.ts';
import { camInside, camPull, inside as insideBus, seatNear, toLocal, toWorld } from '../vehicles/cabin.ts';
import { actions, keepSolid, alightSpot, boardSpot, doorNear, nearestDoor, newFrame, putOff, seatSpot, standsIn, standSpot, type Situation } from './board.ts';
import { APART, beside, room, type Place } from '../player/beside.ts';

const o = () => ({ x: 0, y: 0, z: 0 });

describe('the bus frame', () => {
    it('world and bus frame are each other\'s inverse, on a slope and turned', () => {
        const f = { ...newFrame(), x: 100, y: 140, z: -50, yaw: 0.7, slope: 0.05 };
        for (const [x, y, z] of [[1, 0.4, -5], [-1.2, 2, 4], [0, 0, 0]] as const) {
            const w = toWorld(f, x, y, z, o()), l = toLocal(f, w.x, w.y, w.z, o());
            expect(l.x).toBeCloseTo(x, 9); expect(l.y).toBeCloseTo(y, 9); expect(l.z).toBeCloseTo(z, 9);
        }
        // the front (-z) points along (-sin yaw, -cos yaw), the doors' side (+x) along (cos yaw, -sin yaw)
        const ahead = toWorld({ ...f, slope: 0 }, 0, 0, -1, o()), right = toWorld({ ...f, slope: 0 }, 1, 0, 0, o());
        expect(ahead.x - f.x).toBeCloseTo(-Math.sin(0.7), 9); expect(ahead.z - f.z).toBeCloseTo(-Math.cos(0.7), 9);
        expect(right.x - f.x).toBeCloseTo(Math.cos(0.7), 9); expect(right.z - f.z).toBeCloseTo(-Math.sin(0.7), 9);
    });
});

describe('getting on and off', () => {
    for (const [name, spec] of [['town', TOWN], ['regional', REGIONAL]] as const) {
        const p = seatPlan(spec);
        it(`a ${name} bus: three through the same door stand beside each other, not in a seat`, () => {
            spec.doors.forEach((_, i) => {
                const on: Place[] = [], at = boardSpot(spec, p, i);
                for (let k = 0; k < 3; k++) {
                    const q = beside(at, { x: 0, z: (p.front + p.rear) / 2 }, on, (v) => standsIn(spec, p, v));
                    expect(room(q, on)).toBeGreaterThanOrEqual(APART - 1e-9);
                    on.push(q);
                }
            });
        });
        it(`a ${name} bus: one gets on from beside a door, lands inside, and gets off onto the kerb`, () => {
            spec.doors.forEach(([a, b], i) => {
                const z = (a + b) / 2;
                expect(doorNear(spec, { x: spec.width / 2 + 1, y: 0, z })).toBe(i);
                const at = boardSpot(spec, p, i);
                expect(insideBus(p, at)).toBe(true);
                expect(nearestDoor(spec, at)).toBe(i);
                const out = alightSpot(spec, i);
                expect(insideBus(p, out)).toBe(false);
                expect(doorNear(spec, out)).toBe(i);
            });
            // not from the other side, nor from far off, nor from the roof
            expect(doorNear(spec, { x: -spec.width / 2 - 1, y: 0, z: spec.doors[0]![0] })).toBe(-1);
            expect(doorNear(spec, { x: spec.width / 2 + 4, y: 0, z: spec.doors[0]![0] })).toBe(-1);
            expect(doorNear(spec, { x: spec.width / 2 + 1, y: 3.2, z: spec.doors[0]![0] })).toBe(-1);
            expect(insideBus(p, { x: 0, y: spec.height + 0.2, z: 0 })).toBe(false);
        });
        it(`a ${name} bus: one sits on a free seat near, never on a taken one, and stands up in the aisle`, () => {
            const i = p.seats.findIndex((s) => !s.fold && s.z < p.bench);
            const st = p.seats[i]!;
            const here = { x: 0, y: p.floor, z: st.z + 0.25 };
            expect(seatNear(p, here, new Set())).toBe(i);
            expect(seatNear(p, here, new Set([i]))).not.toBe(i);
            expect(seatNear(p, { x: 0, y: p.floor, z: st.z + 3 }, new Set(p.seats.map((_, k) => k)))).toBe(-1);
            expect(insideBus(p, seatSpot(p, i))).toBe(true);
            const up = standSpot(p, i);
            expect(Math.abs(up.x)).toBeLessThan(p.aisle);
            expect(insideBus(p, up)).toBe(true);
            const back = p.seats.findIndex((s) => s.z >= p.bench);
            expect(insideBus(p, standSpot(p, back))).toBe(true);
        });
        it(`a ${name} bus: the camera behind a rider stays inside`, () => {
            const head = { x: 0, y: p.floor + 1.5, z: 0 };
            const k = camInside(p, head, { x: 0, y: p.floor + 2.5, z: 4.5 });
            expect(k).toBeGreaterThan(0.2); expect(k).toBeLessThan(1);
            const at = { x: 0, y: head.y + (1) * k, z: 4.5 * k };
            expect(at.z).toBeLessThan(p.rear);
            expect(at.y).toBeLessThan(p.ceil);
            expect(camInside(p, head, { x: 0.3, y: head.y + 0.2, z: 0.8 })).toBe(1);
            expect(camInside(p, head, { x: 4, y: head.y, z: 0 }) * 4).toBeLessThan(p.wall);
        });
        it(`a ${name} bus: just in by its door, facing in, the camera pulled in from outside would be in the rider's head: the figure is hidden`, () => {
            const at = boardSpot(spec, p, 0), head = { x: at.x, y: at.y + 1.5, z: at.z };
            // the camera 4.5 m behind one facing in (-x) is out through the door (+x)
            expect(camPull(p, head, { x: head.x + 4.5, y: head.y + 1, z: head.z }).near).toBe(true);
            // in the aisle, the camera behind along the bus stays clear of the head
            expect(camPull(p, { x: 0, y: p.floor + 1.5, z: 0 }, { x: 0, y: p.floor + 2.5, z: 4.5 }).near).toBe(false);
        });
    }
});

describe('what the prompt offers', () => {
    const base: Situation = { can: true, inside: false, atDoor: false, open: false, stopAhead: true, asked: false, seated: false, nearSeat: false };
    it('outside: get on at an open door, unless something is in the way', () => {
        expect(actions({ ...base, atDoor: true })).toEqual({ main: 'on', seat: '' });
        expect(actions({ ...base, atDoor: true, can: false })).toEqual({ main: '', seat: '' });
        expect(actions(base)).toEqual({ main: '', seat: '' });
    });
    it('inside: off while the doors are open, stop while it drives, sit and stand', () => {
        const inn = { ...base, inside: true };
        expect(actions({ ...inn, open: true, nearSeat: true })).toEqual({ main: 'off', seat: 'sit' });
        expect(actions({ ...inn, nearSeat: true })).toEqual({ main: 'stop', seat: 'sit' });
        expect(actions({ ...inn, seated: true })).toEqual({ main: 'stop', seat: 'up' });
        expect(actions({ ...inn, seated: true, asked: true })).toEqual({ main: '', seat: 'up' });
        expect(actions({ ...inn, asked: true })).toEqual({ main: '', seat: '' });
        expect(actions({ ...inn, stopAhead: false, seated: true })).toEqual({ main: '', seat: 'up' });
    });
    it('the bus puts one off at an open door after stop was pressed, and where it goes no farther in town', () => {
        expect(putOff(true, true, true)).toBe(true);
        expect(putOff(true, false, true)).toBe(false);
        expect(putOff(true, false, false)).toBe(true);
        expect(putOff(false, true, true)).toBe(false);
    });
});

describe('which buses stay solid (riding.ts)', () => {
    type B = { inside?: object; model: { spec: object } };
    const spec = {}, bus: B = { inside: {}, model: { spec } };
    it('a bus near the player while it is the same live bus; not once it is far, gone or without an inside', () => {
        expect(keepSolid(bus, bus, false, false)).toBe(bus);
        expect(keepSolid(bus, bus, false, true)).toBeNull();
        expect(keepSolid(bus, undefined, false, false)).toBeNull();
        expect(keepSolid(bus, { model: { spec } }, false, false)).toBeNull();
        expect(keepSolid(bus, { inside: {}, model: { spec } }, false, false)).toBeNull();
    });
    it('the bus the player rides, wherever a new live delay puts it, and made anew with the same model', () => {
        // the live feed moved it on 230 m in one go: the rider was put off where it had been (14 Dec, a 539 past Marklunda)
        expect(keepSolid(bus, bus, true, true)).toBe(bus);
        const anew = { inside: {}, model: { spec } };
        expect(keepSolid(bus, anew, true, true)).toBe(anew);
        expect(keepSolid(bus, { inside: {}, model: { spec: {} } }, true, false)).toBeNull();
        expect(keepSolid(bus, undefined, true, false)).toBeNull();
    });
});
