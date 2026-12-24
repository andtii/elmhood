// The same buses, run by the client's TypeScript (apps/client/src/buses/road.test.ts) and by the Velt server
// (server/tests/busroad.test.velt): both must have them at the places in check.fixture.ts. Made-up streets and
// trips: one on time, one late by its GPS, one late by a prediction, one held at a closed level crossing, two at one
// stop. Plain TypeScript Velt compiles.
import type { BusLive, BusTimetable, BusTrip, QueueRoom } from '../../protocol/src/buses.ts';
import type { Closing, Crossing } from '../../protocol/src/crossings.ts';
import { refuseTimetable } from '../../protocol/src/refuse.ts';
import { liveDelays, prepare, serviceBase, type Live } from './plan.ts';
import { laid, wholeTimetable } from './lay.ts';
import { BusPlaces } from './road.ts';
import { askedAt, settleRoom } from './room.ts';
import type { CarThere } from '../../traffic/src/sim.ts';
import { BusWaits } from './waits.ts';

const DATE = '20270113', EIGHT = 8 * 3600;

/** An L of a street: 600 m east, round a corner, 500 m north; stops at 60, 480 and 1010 m, tracks over it at 800 m. */
export function checkTimetable(): BusTimetable {
    const pts: number[] = [];
    for (let x = 0; x <= 580; x += 20) { pts.push(x); pts.push(0); }
    // the corner, in steps a bus's way has
    pts.push(592); pts.push(-3); pts.push(602); pts.push(-10); pts.push(608); pts.push(-20); pts.push(610); pts.push(-32);
    for (let z = 50; z <= 550; z += 20) { pts.push(610); pts.push(-z); }
    const trip = (id: string, at: number, r: number): BusTrip => ({
        id, r, svc: 0, head: 'Torget', sh: 0, start: at, hs: ['', '', ''],
        c: [0, at, at, 60, 1, at + 60, at + 60, 480, 2, at + 180, at + 180, 1010],
    });
    return {
        feed: 'check', built: '', origin: { e: 450667.3, n: 6267582.3 }, dates: [DATE], services: [[0]],
        routes: [{ id: 'town', short: '1', town: true }, { id: 'far', short: '99', town: false }],
        stops: [0, 1, 2].map((i) => ({ id: `s${i}`, name: `Hållplats ${i}`, code: '', x: 0, z: 0, deps: 1, pole: [] })),
        shapes: [{ pts }],
        trips: [trip('a', EIGHT, 0), trip('b', EIGHT + 120, 1), trip('c', EIGHT + 125, 0), trip('d', EIGHT + 400, 1)],
    };
}
const CROSSING: Crossing = { id: 'x', name: 'x', x: 610, z: -215, dir: [0, -1], half: 3, line: 6, reach: 5, barriers: 'full', area: '', tracks: 1 };

/** Epoch ms of `s` seconds after eight that day. */
export const checkTime = (s: number): number => serviceBase(DATE) + (EIGHT + s) * 1000;

/** What the buses do that morning: the crossing closed as `a` comes, `b` told late, `d` seen 150 m on its way 35 s late. */
export function checkLive(tt: BusTimetable): Live {
    const p = prepare(tt), closed: Closing[] = [{ id: 'x', warn: checkTime(95), down: checkTime(105), from: checkTime(130), to: checkTime(150), up: checkTime(158) }];
    const feed: BusLive = {
        source: 'live', now: checkTime(20), updated: checkTime(20), note: '',
        vehicles: [{ trip: 'd', route: '', start: '', date: DATE, vehicle: '4', lat: 56.55, lon: 14.2, bearing: -1, speed: -1, t: checkTime(455) }],
        updates: [{ trip: 'b', stop: '', time: 0, delay: 45, canceled: false }],
    };
    const l = liveDelays(p, feed);
    return { delay: l.delay, canceled: l.canceled, ease: l.ease, waits: new BusWaits([CROSSING], () => closed) };
}

/** Every bus's places in turn (id, x, z, vx, vz), every 7.3 s for ten minutes. */
export function busSummary(): number[] {
    const tt = checkTimetable(), p = prepare(tt), live = checkLive(tt), places = new BusPlaces(), out: number[] = [];
    for (let s = -20; s < 640; s += 7.3) {
        const t = Math.floor(checkTime(s));
        for (const b of places.at(p, t, live)) { out.push(b.id); out.push(b.x); out.push(b.z); out.push(b.vx); out.push(b.vz); }
        out.push(0);
    }
    return out;
}

/** That morning's trips as they lie in files: `b` and `d` on a line, and the town's own `a`, `c` and `b` cut short. Laid
 *  together (lay.ts) each bus is where it was: how far off the worst is (m), and how many places were looked at. */
export function laidOff(): number[] {
    const tt = checkTimetable(), line = checkTimetable(), town = checkTimetable();
    line.trips = line.trips.filter((t) => t.id === 'b' || t.id === 'd');
    // (the line lists its stops the other way round, and its dates and its services after others)
    line.stops.reverse();
    for (const t of line.trips) for (let k = 0; k < t.c.length; k += 4) t.c[k] = 2 - t.c[k];
    line.dates = ['20270112', DATE];
    line.services = [[0], [1]];
    for (const t of line.trips) t.svc = 1;
    town.trips = town.trips.filter((t) => t.id !== 'd');
    for (const t of town.trips) if (t.id === 'b') t.c = t.c.slice(0, 8);
    const whole = wholeTimetable([line], [town])!, over = laid(town, line, true, false);
    let worst = 0, n = 0;
    for (const other of [whole, over]) {
        const p = prepare(tt), q = prepare(other), one = checkLive(tt), two = checkLive(other), a = new BusPlaces(), b = new BusPlaces();
        for (let s = -20; s < 640; s += 7.3) {
            const t = Math.floor(checkTime(s)), there = b.at(q, t, two);
            for (const x of a.at(p, t, one)) {
                const trip = Math.floor((-1 - x.id) / 2), k = (-1 - x.id) % 2, i = q.tripById.get(p.tt.trips[trip].id);
                if (i === undefined) continue;
                let off = 1e9;
                for (const y of there) if (y.id === -1 - (i * 2 + k)) off = Math.max(Math.abs(x.x - y.x), Math.abs(x.z - y.z));
                worst = Math.max(worst, off);
                n++;
            }
        }
    }
    return [worst, n, whole.trips.length, over.trips.length];
}

/** The same of one that drives past a street's mouth, backs 60 m into it and comes out again the other way (the refuse truck). */
export function backSummary(): number[] {
    const pts: number[] = [0, 0];
    const line = (n: number, dx: number, dz: number) => { for (let i = 0; i < n; i++) { pts.push(dx); pts.push(dz); } };
    // 200 m east; back 16 m, round a corner and 50 m north; out again, on west
    line(20, 1000, 0);
    line(3, -200, 0); line(1, -200, -80); line(1, -140, -140); line(1, -80, -200); line(10, 0, -500);
    line(10, 0, 500); line(1, -80, 200); line(1, -140, 140); line(1, -200, 80); line(10, -1000, 0);
    const p = prepare(refuseTimetable({ pts, back: [20, 36], stops: [EIGHT + 30, EIGHT + 39, 203.4, EIGHT + 85, EIGHT + 97, 268, EIGHT + 125, EIGHT + 125, 420], from: EIGHT, at: 3.4, homes: [], by: [] }, 'check', DATE));
    const live: Live = { delay: new Map<string, number>(), canceled: new Set<string>() }, places = new BusPlaces(1000), out: number[] = [];
    for (let s = 1; s < 125; s += 3.3) {
        for (const b of places.at(p, Math.floor(checkTime(s)), live)) { out.push(b.id); out.push(b.x); out.push(b.z); out.push(b.vx); out.push(b.vz); }
        out.push(0);
    }
    return out;
}

/** Two cars that stand before the crossing's line and a third that comes up to them, with one beside the road and one the other way: `s` seconds after eight. */
export function checkCars(s: number): CarThere[] {
    const car = (x: number, z: number, dz: number, len: number, v: number): CarThere => ({ x, z, dx: 0, dz, len, v });
    return [car(610, -205.7, -1, 4.6, 0), car(610.3, -198.9, -1, 5, 0), car(610, Math.max(-192, -s * 1.6 - 20), -1, 4.2, 1.6), car(614, -200, -1, 4.6, 0), car(609.5, -190, 1, 4.6, 9)];
}
/** `a` that morning with those cars before the crossing: what is settled, and its places every two seconds as it comes there, stands and goes on. */
export function roomSummary(): number[] {
    const tt = checkTimetable(), p = prepare(tt), out: number[] = [], places = new BusPlaces(), closed: Closing[] = [{ id: 'x', warn: checkTime(95), down: checkTime(105), from: checkTime(130), to: checkTime(150), up: checkTime(158) }];
    const told: { rooms: QueueRoom[] } = { rooms: [] }, waits = new BusWaits([CROSSING], () => closed, () => told.rooms);
    const live: Live = { delay: new Map<string, number>(), canceled: new Set<string>(), waits };
    for (let k = 0; k < 230; k++) {
        const s = 85 + k * 0.5, t = Math.floor(checkTime(s));
        for (const b of places.at(p, t, live)) if (k % 4 === 0 && b.id >= -2) { out.push(b.x); out.push(b.z); out.push(b.vz); }
        // the way they drive next: how far that is, and where it ends
        if (k % 12 === 0) for (let i = Math.max(0, places.ahead.length - 2); i < places.ahead.length; i++) out.push(places.ahead[i]);
        if (k % 12 === 0) out.push(places.ahead.length);
        if (askedAt(p, waits, t).length === 0) continue;
        const more = settleRoom(p, waits, t, checkCars(s));
        if (more.length === 0) continue;
        told.rooms = more;
        out.push(s); out.push(more.length); out.push(more[0].back); out.push(more[0].after);
    }
    return out;
}
