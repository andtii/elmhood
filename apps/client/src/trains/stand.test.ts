// Every kind of train, long and short, both ways, at every station: where it stands.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Matrix4, Vector3 } from 'three';
import type { TrainCall } from '@elmhood/protocol';
import { commuterRoutes } from '../../../../town/tiles/+0_+0/commuters.ts';
import { at, project, rail, type RailData } from '../world/rail/railData.ts';
import { carFrame, newAt } from './carPose.ts';
import { carModel } from './cars/all.ts';
import { makePlans, type Phase, type Plan } from './plan.ts';
import { onLine, type LineStop } from './line.ts';
import { stationOn, WAY_IN } from './route.ts';
import { headAt } from './stand.ts';

const line = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const platforms: LineStop[] = [...rail.stops.map((s) => ({ ...s, station: 'Älmhult' }) as LineStop), ...(line.stops as LineStop[]).filter((s) => s.station !== 'Älmhult')];
const stations = [...new Set(platforms.map((s) => s.station))];
const T = 1.8e12;
const TRAINS: [string, string, string, number | undefined][] = [
    ['Krösatåg', 'krosatag', '', undefined], ['Pågatåg', 'pagatag', '', undefined], ['Öresundståg, one set', 'oresund', '', 3], ['Öresundståg, two sets', 'oresund', '', 6],
    ['X2000', 'sj', 'SJ Snabbtåg', undefined], ['InterCity', 'sj', 'SJ InterCity', undefined],
];
const TABLE = TRAINS.flatMap((t) => (['N', 'S'] as const).map((dir) => [`${t[0]} ${dir}`, t, dir] as const));

function plans([, kind, product, cars]: typeof TRAINS[number], dir: 'N' | 'S'): { town: Plan; line: Plan } {
    const c = { id: 'x', ident: dir === 'N' ? '1084' : '1085', kind, product, operator: '', from: '', to: '', dir, track: dir === 'N' ? '2' : '1', arr: T, dep: T + 120000, cars } as unknown as TrainCall;
    const town = makePlans([c])[0]!;
    return { town, line: onLine(town, line, new Map(stations.filter((s) => s !== 'Älmhult').map((s) => [s, { ...c }]))) };
}
/** A standing train against the platform beside it: its rear and front, and the platform's length (m from the end it comes to first). */
function against(p: Plan, ph: Phase) {
    const head = ph.head(ph.from), m = at(ph.line, head - p.length / 2, newAt());
    const beside = platforms.map((s) => {
        const a = project(ph.line, s.a[0], s.a[1]), b = project(ph.line, s.b[0], s.b[1]), near = Math.hypot((s.a[0] + s.b[0]) / 2 - m.x, (s.a[1] + s.b[1]) / 2 - m.z);
        return { station: s.station, p0: Math.min(a.s, b.s), p1: Math.max(a.s, b.s), d: near > 400 ? Infinity : Math.max(a.d, b.d) };
    }).sort((a, b) => a.d - b.d)[0]!;
    return { station: beside.station, rear: head - p.length - beside.p0, front: head - beside.p0, length: beside.p1 - beside.p0, middle: m };
}

describe.each(TABLE)('%s', (_name, t, dir) => {
    const { town, line: whole } = plans(t, dir), stands = whole.phases.filter((ph) => ph.stand).map((ph) => ({ ph, ...against(whole, ph) }));
    it('stands at every station, wholly along the platform when that is long enough, else as far out at either end', () => {
        // (the line between the towns may be cut short of the farthest station)
        for (const s of ['Älmhult', 'Diö', 'Killeberg']) expect(stands.map((q) => q.station)).toContain(s);
        for (const q of stands) {
            if (whole.length < q.length) {
                expect(q.rear, q.station).toBeGreaterThan(Math.min(12, (q.length - whole.length) / 2) - 0.1);
                expect(q.length - q.front, q.station).toBeGreaterThan(Math.min(12, (q.length - whole.length) / 2) - 0.1);
            } else expect(q.rear, q.station).toBeCloseTo(q.length - q.front, 0);
        }
    });
    it('stands by the way in at Älmhult, as near as its length lets it, and in the middle elsewhere', () => {
        for (const q of stands) {
            if (q.station !== 'Älmhult') { expect(Math.abs(q.rear - (q.length - q.front)), q.station).toBeLessThan(1); continue; }
            // the platforms end some 15 to 35 m beyond the way in: a train's middle can't come nearer than half of it and the edge
            expect(Math.abs(q.middle.z - WAY_IN[1])).toBeLessThan(whole.length / 2 + 25);
        }
    });
    it('stands at the same place for who is in town and who rides it there along the line', () => {
        const a = town.phases.find((ph) => ph.stand)!, b = stands.find((q) => q.station === 'Älmhult')!.ph;
        const p = at(a.line, a.head(a.from), newAt()), q = at(b.line, b.head(b.from), newAt());
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.01);
        expect([b.from, b.to]).toEqual([a.from, a.to]);
    });
    it('has a door by those who wait for it', () => {
        const ph = town.phases.find((x) => x.stand)!, m = new Matrix4(), doors: Vector3[] = [];
        for (const car of town.cars) { carFrame(ph.line, ph.head(ph.from), car, m, newAt(), newAt()); for (const d of carModel(car.type).doors) doors.push(new Vector3(d.x, 0, 0).applyMatrix4(m)); }
        const wait = stationRoutes().find((r) => r.platform === (dir === 'S' ? '1' : '2'))!.wait;
        const x = (wait[0]![0] + wait[1]![0]) / 2, z = (wait[0]![1] + wait[1]![1]) / 2;
        if (!doors.length) return;     // (the coaches behind a loco have no doors that open)
        expect(Math.min(...doors.map((d) => Math.hypot(d.x - x, d.z - z)))).toBeLessThan(25);
    });
});

describe('the Krösatåg from Diö', () => {
    it('stops at the station in Älmhult, not at the far end of the platform', () => {
        const { line: p } = plans(TRAINS[0]!, 'S'), q = p.phases.filter((ph) => ph.stand).map((ph) => against(p, ph)).find((s) => s.station === 'Älmhult')!;
        expect(Math.abs(q.middle.z - WAY_IN[1])).toBeLessThan(5);
    });
});

describe('headAt', () => {
    it('keeps a train within the platform, by the way in', () => {
        expect(headAt(100, 350, 50, 200)).toBe(225);        // room on both sides: its middle at the way in
        expect(headAt(100, 350, 50, 90)).toBe(162);         // the way in at the platform's end: 12 m from it
        expect(headAt(100, 350, 50, 400)).toBe(338);
        expect(headAt(100, 350, 240, 110)).toBe(345);       // hardly any room: the same at both ends
        expect(headAt(100, 220, 164, 110)).toBe(242);       // longer than the platform: as far out at either end
    });
});

describe('a train that passes', () => {
    it('is where it was: at the station at its time', () => {
        const c = { id: 'p', ident: '500', kind: 'sj', product: 'SJ Snabbtåg', operator: '', from: '', to: '', dir: 'S', track: '1', pass: true, arr: T, dep: T } as unknown as TrainCall;
        const [p] = makePlans([c]);
        expect(p!.phases).toHaveLength(1);
        expect(p!.phases[0]!.head(T)).toBeCloseTo(stationOn(p!.phases[0]!.line), 6);
    });
});

/** The station's commuter routes, asked until it has them (it may answer null while it builds its footbridge). */
function stationRoutes() {
    for (let i = 0; i < 100; i++) {
        const r = commuterRoutes(() => 0);
        if (r) return r;
    }
    throw new Error('the station never had its commuter routes');
}
