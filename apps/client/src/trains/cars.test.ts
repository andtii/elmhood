import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import type { TrainCall, TrainKind } from '@elmhood/protocol';
import { line, rail, type P3 } from '../world/rail/railData.ts';
import { bogieTurn, carFrame, newAt } from './carPose.ts';
import { KROSATAG_UNITS, RC6_UNITS, VECTRON_UNITS, consist, rakeOf, unitNumber } from './consist.ts';
import { sideOf } from './doorSide.ts';
import { setsOf } from './formation.ts';
import { carModel } from './cars/all.ts';
import { CARS, CAR_TYPES } from './models.ts';
import { route, stopOn } from './route.ts';
import { Rows } from './cars/atlas.ts';

const call = (kind: TrainKind, o: Partial<TrainCall> = {}): TrainCall => ({ id: 'x', ident: '1084', kind, product: '', operator: '', from: '', to: '', dir: 'S', track: '1', ...o });
const long = (kind: TrainKind, o: Partial<TrainCall> = {}) => consist(call(kind, o)).reduce((l, c) => l + c.len, 0);

describe('what a train is made of', () => {
    it('is as long as the real ones', () => {
        expect(long('pagatag')).toBeCloseTo(74.3, 1);            // X61
        expect(long('oresund')).toBeCloseTo(78.9, 1);            // X31K
        expect(long('oresund', { cars: 6 })).toBeCloseTo(157.8, 1);
        expect(long('krosatag')).toBeCloseTo(49.868, 3);         // X11
        expect(long('sj')).toBeCloseTo(17.447 + 5 * 24.95 + 21.98, 3);   // X2: a power car, five coaches, a driving trailer
    });
    it('has its cars one behind the other, a cab at each end', () => {
        for (const kind of ['pagatag', 'oresund', 'krosatag', 'sj'] as const) {
            const cars = consist(call(kind));
            let at = 0;
            for (const c of cars) { expect(c.offset).toBeCloseTo(at, 6); at += c.len; }
            expect([cars[0]!.flip, cars.at(-1)!.flip]).toEqual([false, true]);
            expect(carModel(cars[0]!.type).cab && carModel(cars.at(-1)!.type).cab).toBe(true);
        }
    });
    it('gives every unit a number of its class, the same each time', () => {
        for (let i = 0; i < 300; i++) {
            expect(unitNumber('pagatag', String(i), 0)).toMatch(/^0(0[1-9]|[1-9]\d)$/);
            expect(unitNumber('oresund', String(i), 0)).toMatch(/^4[35]\d\d$/);
            expect(KROSATAG_UNITS).toContain(Number(unitNumber('krosatag', String(i), 0)));
        }
        const double = consist(call('oresund', { cars: 6 }));
        expect(new Set(double.map((c) => c.number)).size).toBe(2);
        expect(double).toEqual(consist(call('oresund', { cars: 6 })));
    });
});

describe('one set or two', () => {
    const due = (day: string, o: Partial<TrainCall> = {}) => setsOf(call('oresund', { arr: Date.parse(`${day}+01:00`), ...o }));
    it('is what the timetable says, when it says', () => {
        expect(due('2026-12-16T07:30', { cars: 3 })).toBe(1);
        expect(due('2026-12-16T23:30', { cars: 6 })).toBe(2);
    });
    it('is else a guess by the hour and the day', () => {
        expect(['07:30', '16:10'].map((h) => due(`2026-12-16T${h}`))).toEqual([2, 2]);                          // a Wednesday's rush
        expect(['05:10', '09:00', '12:00', '18:00', '22:40'].map((h) => due(`2026-12-16T${h}`))).toEqual([1, 1, 1, 1, 1]);
        expect(due('2026-12-18T14:00')).toBe(2);                                                                // Friday
        expect([due('2026-12-19T07:30'), due('2026-12-19T16:00')]).toEqual([1, 1]);                             // Saturday
        expect([due('2026-12-20T10:00'), due('2026-12-20T17:00')]).toEqual([1, 2]);                             // Sunday
        expect(setsOf(call('pagatag', { arr: Date.parse('2026-12-16T07:30+01:00') }))).toBe(1);
    });
    it('stays the same when the train is late, and goes by Swedish time in summer too', () => {
        const arr = Date.parse('2026-12-16T08:50+01:00');
        for (const late of [0, 20, 90]) expect(setsOf(call('oresund', { arr, arrEst: arr + late * 60000, arrAct: arr + late * 60000 }))).toBe(2);
        expect(setsOf(call('oresund', { arr: Date.parse('2026-07-15T06:10+02:00') }))).toBe(2);
    });
    it('is what somebody has seen, on the days they saw it', () => {
        const known = [{ ident: '1084', days: [2], sets: 1 as const }], at = (d: string) => setsOf(call('oresund', { arr: Date.parse(`${d}T07:30+01:00`) }), known);
        expect([at('2026-12-16'), at('2026-12-17')]).toEqual([1, 2]);
    });
});

describe('the models', () => {
    it.each(CAR_TYPES)('%s: what is known without it is true of it', (t) => {
        const m = carModel(t), c = CARS[t];
        expect(m.len).toBeCloseTo(c.len, 6);
        expect(m.front).toBeCloseTo(c.front, 6);
        expect(m.rear).toBeCloseTo(c.rear, 6);
        const p = m.geo.attributes.position!;
        for (let i = 0; i < p.count; i++) {
            expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true);
            expect(Math.abs(p.getX(i))).toBeLessThan(m.len / 2 + 2);   // (a joint's bogie reaches under the next car)
            expect(p.getY(i)).toBeLessThan(5.6);                       // under the wire
            expect(Math.abs(p.getZ(i))).toBeLessThan(1.75);            // clear of the platforms
        }
    });
    it.each(['pagaEnd', 'pagaMid', 'pagaLow', 'x31First', 'x31Mid', 'x31Second', 'x11', 'x11Panto', 'x2Power', 'x2Coach', 'x2Bistro', 'x2Trailer', 'x55Panto', 'x55Mid', 'x55End', 'rc6', 'sjSeats', 'sjLift', 'sjSleeper', 'sjCouchette', 'snLoco', 'snNames', 'snTowns', 'snKrog', 'rd2', 'diesel', 'coilRed', 'coilBlue', 'boxRed', 'boxMixed', 'timber'] as const)('%s is cheap, far off much more so', (t) => {
        const { near, far } = carModel(t).geo.userData as { near: [number, number]; far: [number, number] };
        expect(near[1] / 3).toBeLessThan(4500);
        expect(far[1] / 3).toBeLessThan(1300);
    });
});

describe('where a car is', () => {
    const along: P3[] = [[0, 0, 0], [400, 0, 0]], straight = line(along), A = newAt(), B = newAt(), m = new Matrix4();
    it('touches the next one, whichever way round each is', () => {
        for (const kind of ['pagatag', 'oresund', 'krosatag', 'sj'] as const) {
            let tail = 300;
            for (const car of consist(call(kind))) {
                expect(carFrame(straight, 300, car, m, A, B)).not.toBeNull();
                const ends = [-1, 1].map((e) => new Vector3(e * car.len / 2, 0, 0).applyMatrix4(m).x).sort((a, b) => b - a);
                expect(ends[0]).toBeCloseTo(tail, 5);
                tail = ends[1]!;
                expect(bogieTurn(m, 1, 0, car.flip)).toBeCloseTo(0, 6);
            }
        }
    });
    it('keeps an articulated train together in a bend, and turns the bogies into it', () => {
        const R = 400, bend = line(Array.from({ length: 200 }, (_, i): P3 => [R * Math.sin(i / 100), 0, R * (1 - Math.cos(i / 100))]));
        let joint: Vector3 | null = null;
        for (const car of consist(call('pagatag'))) {
            const f = carFrame(bend, 500, car, m, A, B)!;
            const ahead = new Vector3(car.flip ? -car.len / 2 : car.len / 2, 0, 0).applyMatrix4(m), behind = new Vector3(car.flip ? car.len / 2 : -car.len / 2, 0, 0).applyMatrix4(m);
            if (joint) expect(ahead.distanceTo(joint)).toBeLessThan(0.1);
            joint = behind;
            // the line bends to the right (towards +z from +x): the bogie ahead turns that way
            const turn = bogieTurn(m, A.tx, A.tz, car.flip);
            expect(turn).toBeLessThan(0);
            expect(Math.abs(turn)).toBeLessThan(0.06);
            expect(f.s1).toBeGreaterThan(f.s2);
        }
    });
});

describe('the doors', () => {
    it('open on the side where the platform is', () => {
        const p = [{ a: [-100, 4], b: [100, 4] }] as const;
        expect(sideOf(0, 0, 1, 0, p)).toBe('right');       // going east, south (+z) is to the right
        expect(sideOf(0, 0, -1, 0, p)).toBe('left');
        expect(sideOf(0, 8, 1, 0, p)).toBe('left');
        expect(sideOf(0, 40, 1, 0, p)).toBe('both');
    });
    it('are all at the platform, whichever train stops in Älmhult', () => {
        for (const kind of ['pagatag', 'oresund', 'krosatag', 'sj'] as const) for (const cars of [3, 6]) for (const [dir, track] of [['S', '1'], ['N', '2']] as const) {
            const list = consist(call(kind, { cars, dir, track })), length = list.reduce((l, c) => l + c.len, 0);
            const l = route(dir, track, 'through')!, head = stopOn(l, track, length)!, stop = rail.stops.find((s) => s.tracks.includes(track))!;
            const dx = stop.b[0] - stop.a[0], dz = stop.b[1] - stop.a[1], L2 = dx * dx + dz * dz;
            for (const car of list) {
                const m = new Matrix4();
                carFrame(l, head, car, m, newAt(), newAt());
                for (const d of carModel(car.type).doors) {
                    const p = new Vector3(d.x, 0, 0).applyMatrix4(m), u = ((p.x - stop.a[0]) * dx + (p.z - stop.a[1]) * dz) / L2;
                    expect(u, `${kind} ${cars} ${dir} ${car.type}`).toBeGreaterThan(0.01);
                    expect(u, `${kind} ${cars} ${dir} ${car.type}`).toBeLessThan(0.99);
                }
            }
        }
    });
});

describe('the Krösatåg', () => {
    it('has one pantograph, on its first car, and both cars carry the same number', () => {
        const cars = consist(call('krosatag')), high = cars.map((c) => { const g = carModel(c.type).geo; g.computeBoundingBox(); return g.boundingBox!.max.y; });
        expect(high[0]).toBeGreaterThan(5.4);
        expect(high[1]).toBeLessThan(4.3);
        expect(cars[0]!.number).toBe(cars[1]!.number);
    });
});

describe('the X2000', () => {
    it('has its power car at the north end, whichever way it goes', () => {
        const ends = (dir: 'N' | 'S') => { const cars = consist(call('sj', { dir })); return [cars[0]!.type, cars.at(-1)!.type]; };
        expect(ends('N')).toEqual(['x2Power', 'x2Trailer']);
        expect(ends('S')).toEqual(['x2Trailer', 'x2Power']);
    });
    it('has a number at each end, of its kind of car', () => {
        for (let i = 0; i < 200; i++) {
            const n = consist(call('sj', { dir: 'N', ident: String(i) })).map((c) => c.number);
            expect(n[0]).toMatch(/^20([0-3]\d|4[0-3])$/);
            expect(n.at(-1)).toMatch(/^25([0-3]\d|4[0-3])$/);
            expect(n.slice(1, -1).join('')).toBe('');
        }
    });
    it('is as long as Trafikverket says: a coach more, or two sets', () => {
        const types = (order: string, dir = 'S') => consist(call('sj', { dir, order })).map((c) => c.type);
        expect(types('1-3-4-5-6-7')).toEqual(consist(call('sj', { dir: 'S' })).map((c) => c.type));
        expect(types('7-6-5-4-3-2-1').length).toBe(8);
        const two = types('14-13-12-11-10-8-7-6-5-4-3-1', 'N');
        expect(two.length).toBe(14);
        expect([two[0], two[6], two[7], two[13]]).toEqual(['x2Power', 'x2Trailer', 'x2Power', 'x2Trailer']);
        expect(two.filter((t) => t === 'x2Bistro').length).toBe(2);
        expect(new Set(consist(call('sj', { dir: 'N', order: '14-13-12-11-10-8-7-6-5-4-3-1' })).map((c) => c.number)).size).toBe(5);
    });
    it('opens its doors towards the middle of the car', () => {
        for (const t of ['x2Coach', 'x2Bistro', 'x2Trailer'] as const) for (const d of carModel(t).doors) expect(Math.sign(d.slides!)).toBe(-Math.sign(d.x));
    });
});

describe('the SJ 3000', () => {
    const train = (order: string, ident = '490') => consist(call('sj', { dir: 'N', product: 'SJ Snabbtåg', order, ident }));
    it('is a train told with four cars, as long as the real one', () => {
        const cars = train('1-2-3-4');
        expect(cars.map((c) => c.type)).toEqual(['x55Panto', 'x55Mid', 'x55Mid', 'x55End']);
        expect(cars.reduce((l, c) => l + c.len, 0)).toBeCloseTo(107.1, 3);
        expect(train('1-3-4-5-6-7')[0]!.type).toBe('x2Power');
    });
    it('has a cab at each end, and the same car first when the numbers run the other way', () => {
        expect(train('1-2-3-4').map((c) => c.flip)).toEqual([false, false, true, true]);
        const back = train('4-3-2-1');
        expect(back.map((c) => c.type)).toEqual(['x55End', 'x55Mid', 'x55Mid', 'x55Panto']);
        expect(back.map((c) => c.flip)).toEqual([false, false, true, true]);
    });
    it('has the numbers of one unit at its ends', () => {
        for (let i = 0; i < 100; i++) {
            const n = train('1-2-3-4', String(i)).map((c) => Number(c.number));
            expect(n[0]).toBeGreaterThanOrEqual(3341);
            expect(n[0]).toBeLessThanOrEqual(3360);
            expect(n).toEqual([n[0], 0, 0, n[0]! + 400]);
        }
    });
    it('has one pantograph up', () => {
        const high = (['x55Panto', 'x55Mid', 'x55End'] as const).map((t) => { const g = carModel(t).geo; g.computeBoundingBox(); return g.boundingBox!.max.y > 5; });
        expect(high).toEqual([true, false, false]);
    });
});

describe('a train coming in the dark', () => {
    it.each(['x31First', 'x11', 'rc6', 'rd2', 'diesel'] as const)('%s has its white lamps far off too (the others have theirs from the shader)', (t) => {
        const g = carModel(t).geo, kind = g.attributes.aKind!, [from, count] = g.userData.far as [number, number];
        let lamps = 0;
        for (let i = from; i < from + count; i++) if (kind.getX(g.index!.getX(i)) === 2) lamps++;
        expect(lamps / 3).toBeGreaterThanOrEqual(6);
    });
});

describe('trains with a loco', () => {
    const train = (product: string, dir: 'N' | 'S', ident = '381') => consist(call('sj', { product, dir, ident }));
    it('have the coaches Trafikverket tells of, in their order, behind the loco', () => {
        const of = (product: string, dir: string, order?: string) => consist(call('sj', { product, dir, order })).map((c) => c.type);
        for (const [product, south, north] of [['SJ InterCity', 'Lok-2-3-4-5-6-7-8-9', 'Lok-9-8-7-6-5-4-3-2'], ['SJ Nattåg', 'Lok-7-8-9-10-11-12-13-14-15-17', 'Lok-17-15-14-13-12-11-10-9-8-7'], ['Snälltåget', 'Lok-9-10-11-12-13-14-15-16', 'Lok-16-15-14-13-12-11-10-9']] as const) {
            expect(of(product, 'S', south)).toEqual(of(product, 'S'));
            expect(of(product, 'N', north)).toEqual(of(product, 'N'));
        }
        expect(of('SJ InterCity', 'N', 'Lok-11-10-9-8-7-6-5-4-3-2').indexOf('sjLift')).toBe(7);
        expect(of('SJ Nattåg', 'S', '17-16-15-14-13-12-11-10-9-8-7').length).toBe(12);
        expect(of('Snälltåget', 'N', 'Lok-15-14-Krog-11-10')).toEqual(['snLoco', 'snNames', 'snNames', 'snKrog', 'snTowns', 'snNames']);
        expect(of('RDC EuroNight', 'S', 'Lok-15-16-17-18-19-25-26-27-28-29-31-32').length).toBe(13);
        expect(of('SJ InterCity', 'S', 'Lok').length).toBe(9);
    });
    it('are told from the X2000 by their names', () => {
        expect(['SJ InterCity', 'SJ Nattåg', 'RDC EuroNight', 'SJ Regional', 'Snälltåget', 'SJ Snabbtåg', ''].map(rakeOf)).toEqual(['intercity', 'night', 'night', 'intercity', 'snalltaget', null, null]);
    });
    it('have the loco in front whichever way they go, and the coaches in the same order along the line', () => {
        for (const [product, loco] of [['SJ InterCity', 'rc6'], ['SJ Nattåg', 'rc6'], ['Snälltåget', 'snLoco']] as const) {
            const south = train(product, 'S'), north = train(product, 'N');
            for (const t of [south, north]) { expect(t[0]!.type).toBe(loco); expect(t.filter((c) => c.type === loco)).toHaveLength(1); }
            expect(north.slice(1).map((c) => c.type)).toEqual(south.slice(1).map((c) => c.type).reverse());
            expect(north[1]!.flip).not.toBe(south[1]!.flip);
        }
    });
    it('are as long as the real ones', () => {
        const length = (p: string) => train(p, 'S').reduce((l, c) => l + c.len, 0);
        expect(length('SJ InterCity')).toBeCloseTo(15.52 + 8 * 26.4, 3);
        expect(length('SJ Nattåg')).toBeCloseTo(15.52 + 10 * 26.4, 3);
        expect(length('Snälltåget')).toBeCloseTo(18.98 + 8 * 26.4, 3);
    });
    it('have beds only at night', () => {
        const beds = (p: string) => train(p, 'S').filter((c) => c.type === 'sjSleeper' || c.type === 'sjCouchette').length;
        expect([beds('SJ InterCity'), beds('SJ Nattåg')]).toEqual([0, 9]);
    });
    it("have a real loco's number", () => {
        for (let i = 0; i < 50; i++) {
            expect(RC6_UNITS).toContain(Number(train('SJ InterCity', 'S', String(i))[0]!.number));
            expect(VECTRON_UNITS).toContain(train('Snälltåget', 'S', String(i))[0]!.number);
        }
    });
    it('have the restaurant once in a Snälltåget', () => {
        expect(train('Snälltåget', 'N').filter((c) => c.type === 'snKrog')).toHaveLength(1);
    });
    it('write no word over a window: the panes are whole, the letters end beside them', () => {
        for (const t of ['snTowns', 'snKrog'] as const) {
            const { aKind: kind, position: p } = carModel(t).geo.attributes, index = carModel(t).geo.index!, panes: number[][] = [], words: number[][] = [];
            for (let i = 0; i < index.count; i += 3) {
                const v = [0, 1, 2].map((k) => index.getX(i + k)), is = kind!.getX(v[0]!);
                if (is !== 1 && is !== 10) continue;
                const xs = v.map((k) => p!.getX(k)), ys = v.map((k) => p!.getY(k));
                (is === 1 ? panes : words).push([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), Math.sign(p!.getZ(v[0]!))]);
            }
            expect(words.length).toBeGreaterThan(20);
            for (const w of words) for (const q of panes) expect(w[4] === q[4] && w[0]! < q[1]! && w[1]! > q[0]! && w[2]! < q[3]! && w[3]! > q[2]!).toBe(false);
        }
    });
    it.each(['rc6', 'snLoco'] as const)("turn the larger wheels of %s slower, by a share that has no jump when three turns are up", (t) => {
        const g = carModel(t).geo, kind = g.attributes.aKind!, data = g.attributes.aData!, turns = new Set<number>();
        for (let i = 0; i < kind.count; i++) if (kind.getY(i) >= 4) turns.add(Math.round(data.getW(i) * 1e4) / 1e4);
        expect([...turns]).toEqual([0.6667]);
    });
});

describe('rows of the atlas', () => {
    it('are written once, and the least lately asked for makes room', () => {
        const r = new Rows(2);
        expect(r.take('a')).toEqual({ row: 0, fresh: true });
        expect(r.take('b')).toEqual({ row: 1, fresh: true });
        expect(r.take('a')).toEqual({ row: 0, fresh: false });
        expect(r.take('c')).toEqual({ row: 1, fresh: true });
        expect(r.take('a').fresh).toBe(false);
        expect(r.take('b')).toEqual({ row: 1, fresh: true });
    });
});
