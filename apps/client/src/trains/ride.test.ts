import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleTrains, sampleOthers, lineArrAt, lineDepAt, type TrainCall } from '@elmhood/protocol';
import type { RailData } from '../world/rail/railData.ts';
import { makePlans, poseAt, type Pose } from './plan.ts';
import { onLine, type LineStop } from './line.ts';
import { CLOSING, TOLD, boardingRefused, within, canBoard, doorsOpen, FADE_V, lastStop, offYaw, platformSide, putOffNote, rideLost, rideStops, rideView, stationSpot, staying, voiceTogether } from './ride.ts';

const now = Date.parse('2026-12-08T13:05:00Z');
const trains = sampleTrains(now), others = sampleOthers(trains);
const callsOf = (id: string) => new Map<string, TrainCall>(others.flatMap((b) => b.trains.filter((c) => c.id === id).map((c) => [b.station, c] as [string, TrainCall])));
const today = (s: string) => s === 'Älmhult' || s === 'Diö';     // the stations with tiles now
const all = () => true;
const krosa = (dir: 'N' | 'S') => trains.find((c) => c.kind === 'krosatag' && c.dir === dir)!;

describe('where a rider gets on and off', () => {
    it('northbound from Älmhult to Diö: on in Älmhult, put off in Diö', () => {
        const c = krosa('N'), list = rideStops(c, callsOf(c.id), today);
        expect(list.map((s) => s.station)).toEqual(['Älmhult', 'Diö']);
        expect(canBoard(list, 'Älmhult')).toBe(true);
        expect(canBoard(list, 'Diö')).toBe(false);
        expect(lastStop(list, 'Diö')).toBe(true);
    });
    it('southbound: on in Diö, put off in Älmhult while Killeberg and Osby have no tiles', () => {
        const c = krosa('S'), list = rideStops(c, callsOf(c.id), today);
        expect(list.map((s) => s.station)).toEqual(['Diö', 'Älmhult']);
        expect(canBoard(list, 'Diö')).toBe(true);
        expect(canBoard(list, 'Älmhult')).toBe(false);   // nowhere with ground after it
        expect(lastStop(list, 'Älmhult')).toBe(true);
        // once they are built, from the built towns, not a fixed list
        expect(rideStops(c, callsOf(c.id), all).map((s) => s.station)).toEqual(['Diö', 'Älmhult', 'Killeberg', 'Osby']);
    });
    it('not past Älmhult where a train starts or ends there, nor at a station it passes or is cancelled at', () => {
        const c = krosa('N'), calls = callsOf(c.id);
        expect(rideStops({ ...c, dep: undefined, depEst: undefined }, calls, all).map((s) => s.station)).toEqual(['Osby', 'Killeberg', 'Älmhult'].filter((s) => calls.has(s) || s === 'Älmhult'));
        expect(rideStops({ ...c, arr: undefined, arrEst: undefined }, calls, all).map((s) => s.station)).toEqual(['Älmhult', 'Diö']);
        expect(rideStops({ ...c, pass: true }, calls, today).map((s) => s.station)).toEqual(['Diö']);
        const gone = new Map(calls); gone.set('Diö', { ...calls.get('Diö')!, canceled: true });
        expect(canBoard(rideStops(c, gone, today), 'Älmhult')).toBe(false);
    });
});

describe('the ride', () => {
    it('nobody in a game gets on (a round starting between the towns would leave them there)', () => {
        expect(boardingRefused(true)).toBe('Inte medan du är med i ett spel');
        expect(boardingRefused(false)).toBe('');
    });
    it('a train that gets shorter keeps the rider in a car and at a door it has', () => {
        const doors = (c: number) => (c === 0 ? 2 : 3);
        expect(within(3, 2, 4, doors)).toEqual({ car: 3, door: 2 });
        expect(within(3, 2, 2, doors)).toEqual({ car: 1, door: 2 });     // four cars became two
        expect(within(1, 2, 1, doors)).toEqual({ car: 0, door: 1 });     // one car, with two doors
    });
    it('the doors open 4 s after the stop and are shut 5 s before it leaves', () => {
        expect(doorsOpen(3000, 60000)).toBe(0);
        expect(doorsOpen(6000, 60000)).toBe(1);
        expect(doorsOpen(30000, 5000)).toBe(0);
    });
    it('faster than a train, or nowhere on its plan: the picture fades', () => {
        expect(rideView(true, 44)).toBe('ride');
        expect(rideView(true, FADE_V + 1)).toBe('fade');
        expect(rideView(false, 0)).toBe('fade');
        expect(rideLost(true, false, 10, 20)).toBe(false);
        expect(rideLost(false, false, 10, 20)).toBe(true);
        expect(rideLost(true, true, 10, 20)).toBe(true);
        expect(rideLost(true, false, 30, 20)).toBe(true);
    });
    it('getting off on the platform\'s side, and a station\'s spot for a ride that ended without the train', () => {
        const plats = [{ station: 'Diö', a: [0, 0] as [number, number], b: [0, -100] as [number, number] }];
        expect(platformSide({ x: 3, z: -50 }, { x: -3, z: -50 }, plats)).toBe(0);
        expect(platformSide({ x: 8, z: -50 }, { x: 2, z: -50 }, plats)).toBe(1);
        expect(stationSpot(plats, 'Diö')).toEqual({ x: 0, z: -50 });
        expect(stationSpot(plats, 'Osby')).toBeNull();
    });
    it('riders call riders; somebody on foot only while the train stands', () => {
        expect(voiceTogether(true, false, true, false)).toBe(true);
        expect(voiceTogether(false, false, false, true)).toBe(true);
        expect(voiceTogether(true, false, false, true)).toBe(false);
        expect(voiceTogether(true, true, false, false)).toBe(true);
        expect(voiceTogether(false, true, true, false)).toBe(false);
        expect(voiceTogether(false, false, true, true)).toBe(true);
    });
});

describe('a southbound ride whose plan loses its run before Älmhult (3+ minutes earlier than settled)', () => {
    const lineData = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
    it('the rider waits in the dark and rides on once the train is in Älmhult, never lost', () => {
        const c0 = krosa('S');
        let checked = 0;
        for (let d = -6; d <= -3; d++) {
            const b: TrainCall = { ...c0, lineArr: lineArrAt(c0), lineDep: lineDepAt(c0), arrEst: (c0.arr ?? 0) + d * 60000, depEst: (c0.dep ?? 0) + d * 60000 };
            const alone = makePlans([b])[0]!, p = onLine(alone, lineData, callsOf(c0.id));
            if (p.t0 !== alone.t0) continue;   // there was room after all
            checked++;
            const q: Pose = { line: null as never, head: 0, v: 0, flipped: false };
            for (let t = alone.t0 - 10 * 60000; t < alone.t0; t += 5000) {
                const posed = !!poseAt(p, t, q);
                expect(posed).toBe(false);
                expect(rideView(posed, 0)).toBe('fade');
                expect(rideLost(true, false, t, p.t1)).toBe(false);
            }
            expect(rideView(!!poseAt(p, alone.t0 + 1000, q), q.v)).toBe('ride');
        }
        expect(checked).toBeGreaterThan(0);
    });
});

describe('looking into a train that goes no farther for us', () => {
    it('may be done until its doors close, and one is told well before', () => {
        expect(staying(false, 300000)).toBe('stay');
        expect(staying(false, CLOSING + TOLD - 1)).toBe('told');
        expect(staying(false, CLOSING + 1000)).toBe('told');
        // put off while the doors are still open
        expect(staying(false, CLOSING + 300)).toBe('off');
        expect(doorsOpen(60000, CLOSING + 300)).toBe(1);
    });
    it('ends with having arrived for who came from elsewhere, not with being left behind', () => {
        expect(putOffNote('Osby', 'Älmhult')).toBe('Du är framme i Osby');
        expect(putOffNote('Osby', '')).toBe('Du är framme i Osby');   // (back in the train after a reload)
        expect(putOffNote('Osby', 'Älmhult')).not.toMatch(/utan dig|kvar/);
    });
    it('and with staying for who only stepped in here to look', () => {
        expect(putOffNote('Älmhult', 'Älmhult')).toBe('Tåget går nu – du står kvar i Älmhult');
        expect(putOffNote('Älmhult', 'Älmhult')).not.toMatch(/framme/);
    });
    it('is never asked of who rides on', () => { for (const until of [300000, CLOSING, 0]) expect(staying(true, until)).toBe('stay'); });
});

describe('getting off', () => {
    it('one looks along the train towards the way off the platform, never away from its side', () => {
        const look = (y: number) => [-Math.sin(y), -Math.cos(y)];
        const s = Math.SQRT1_2;
        for (const [ux, uz] of [[s, -s], [-s, s]]) {    // whichever way the train's axis is told
            const [x, z] = look(offYaw({ x: 10, z: 10 }, ux!, uz!, { x: 60, z: -20 }));
            expect(x).toBeCloseTo(s); expect(z).toBeCloseTo(-s);
            const [bx, bz] = look(offYaw({ x: 10, z: 10 }, ux!, uz!, { x: -60, z: 60 }));
            expect(bx).toBeCloseTo(-s); expect(bz).toBeCloseTo(s);
        }
    });
});
