// GTFS -> town bus timetable on a tiny made-up feed (busgtfs.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { buildTimetable, parseCsv, secs, serviceDates, simplify, unzip, withoutOneOffs } from './busgtfs.ts';

const origin = { e: 446939, n: 6267733 };
const area = { minX: -500, maxX: 500, minZ: -500, maxZ: 500 };

test('csv: quotes, commas, BOM, CRLF', () => {
    const r = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n1,\r\n');
    assert.deepEqual(r, [{ a: 'x, y', b: 'say "hi"' }, { a: '1', b: '' }]);
    assert.equal(secs('25:01:30'), 90090);
});

test('calendar: weekdays in range plus added and removed dates', () => {
    const d = serviceDates(
        parseCsv('service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nW,1,1,1,1,1,0,0,20261207,20261213\n'),
        parseCsv('service_id,date,exception_type\nW,20261209,2\nW,20261212,1\nX,20261224,1\n'));
    assert.deepEqual([...d.get('W')!].sort(), ['20261207', '20261208', '20261210', '20261211', '20261212']);
    assert.deepEqual([...d.get('X')!], ['20261224']);
});

test('zip: reads stored and deflated entries', () => {
    const entry = (name: string, data: Buffer, method: number) => {
        const body = method === 8 ? deflateRawSync(data) : data;
        const n = Buffer.from(name);
        const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8);
        local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
        return { n, body, local, method, size: data.length };
    };
    const es = [entry('a.txt', Buffer.from('hello'), 0), entry('b.txt', Buffer.from('world '.repeat(50)), 8)];
    const parts: Buffer[] = [], cds: Buffer[] = [];
    let off = 0;
    for (const e of es) {
        const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(e.method, 10);
        cd.writeUInt32LE(e.body.length, 20); cd.writeUInt32LE(e.size, 24); cd.writeUInt16LE(e.n.length, 28); cd.writeUInt32LE(off, 42);
        cds.push(cd, e.n);
        parts.push(e.local, e.n, e.body);
        off += 30 + e.n.length + e.body.length;
    }
    const cdBuf = Buffer.concat(cds);
    const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(es.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(off, 16);
    const files = unzip(Buffer.concat([...parts, cdBuf, eocd]));
    assert.equal(files.get('a.txt')!.toString(), 'hello');
    assert.equal(files.get('b.txt')!.toString(), 'world '.repeat(50));
});

test('simplify keeps corners, drops points on a straight line', () => {
    assert.deepEqual(simplify([0, 1, 2, 3, 3], [0, 0, 0, 0, 5], 0.1), [0, 3, 4]);
});

// A straight north-south road through the station, 2 km long; stops at -800 (outside the box),
// 0 and +200 m north. Lat/lon from the grid origin, ~1e-5 deg = 1.1 m north.
const lat = (north: number) => 56.5509334 + north / 111200;
const LON = 14.1369001;
const feed = {
    feedInfo: 'feed_id,feed_version\nSE-test,2026-12-08\n',
    stops: 'stop_id,stop_name,stop_lat,stop_lon,location_type,parent_station,platform_code\n'
        + `far,Far away,${lat(-800)},${LON},0,,\nst,Älmhult station,${lat(0)},${LON + 0.0001},0,,B\nn,North,${lat(200)},${LON},0,,\nP,Älmhult station,${lat(0)},${LON},1,,\n`,
    routes: 'route_id,agency_id,route_short_name,route_long_name,route_type\nR1,A,1,,700\nT,A,,Krösatåg,2\n',
    trips: 'route_id,service_id,trip_id,trip_headsign,shape_id\nR1,W,t1,,S1\nT,W,train,,S1\n',
    stopTimes: 'trip_id,arrival_time,departure_time,stop_id,stop_sequence,stop_headsign,pickup_type,drop_off_type,shape_dist_traveled\n'
        + 't1,07:00:00,07:00:00,far,1,North,0,0,0\nt1,07:10:00,07:11:00,st,2,North,0,0,800\nt1,07:12:00,07:12:00,n,3,,0,0,1000\n'
        + 'train,07:00:00,07:00:00,st,1,,0,0,0\n',
    shapes: 'shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence,shape_dist_traveled\n'
        + Array.from({ length: 21 }, (_, i) => `S1,${lat(-800 + i * 50)},${LON},${i + 1},${i * 50}`).join('\n') + '\n',
    calendar: 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nW,1,1,1,1,1,0,0,20261201,20261231\n',
    calendarDates: '',
};

test('build: bus trips cut to the town box, with an entry call, times along the shape', () => {
    const tt = buildTimetable(feed, { origin, area, today: '20261209', built: 'x', poles: [{ x: 3, z: 1, a: 1.5 }] });
    assert.equal(tt.feed, 'SE-test 2026-12-08');
    assert.equal(tt.trips.length, 1);                 // the train is not a bus
    assert.deepEqual(tt.routes.map((r) => r.short), ['1']);
    assert.equal(tt.routes[0].town, true);
    const t = tt.trips[0];
    assert.equal(t.head, 'North');
    assert.equal(t.start, 7 * 3600);
    // calls: entry at the box edge (650 m south: -500 box - 150 margin), station, north
    const calls = [];
    for (let i = 0; i < t.c.length; i += 4) calls.push(t.c.slice(i, i + 4));
    assert.equal(calls.length, 3);
    assert.equal(calls[0][0], -1);
    // the cut starts at the first shape point inside the box: 150-200 m north of Far (07:00), of
    // the 800 m to the station (07:10)
    const entryDist = 800 - calls[1][3];
    assert.ok(entryDist >= 149 && entryDist <= 201, `${entryDist}`);
    assert.ok(Math.abs(calls[0][1] - (7 * 3600 + (600 * entryDist) / 800)) <= 1, `${calls[0][1]}`);
    assert.equal(tt.stops[calls[1][0]].name, 'Älmhult station');
    assert.equal(tt.stops[calls[1][0]].code, 'B');
    assert.deepEqual(tt.stops[calls[1][0]].pole, [3, 1, 1.5]);    // the map's sign 6 m away
    assert.deepEqual(tt.stops[calls[2][0]].pole, []);
    assert.deepEqual([calls[1][1], calls[1][2]], [7 * 3600 + 600, 7 * 3600 + 660]);
    assert.ok(Math.abs(calls[2][3] - calls[1][3] - 200) < 1);   // metres along the cut shape
    // the cut shape runs from the entry point north to the shape's end (+200 m north)
    const pts = tt.shapes[0].pts;
    assert.ok(Math.abs(pts[1] - (800 - entryDist)) < 1 && Math.abs(pts[pts.length - 1] - -200) < 1, JSON.stringify(pts));
    assert.equal(pts.length, 4);                       // a straight line needs two points
    assert.deepEqual(tt.dates[0], '20261209');
    assert.equal(tt.stops[calls[1][0]].deps, 1);
});

test('one-off runs are left out, with the stops, lines and services only they used', () => {
    const tt = {
        feed: 'x', built: '', origin: { e: 0, n: 0 }, dates: ['20270101', '20270102', '20270103', '20270104', '20270105', '20270306'],
        services: [[0, 1, 2, 3, 4], [5]],
        routes: [{ id: 'r1', short: '545', town: false }, { id: 'r2', short: '6820', town: false }],
        stops: [{ id: 'a', name: 'A', code: '', x: 0, z: 0, deps: 1, pole: [] }, { id: 'd', name: 'D', code: '', x: 9, z: 9, deps: 1, pole: [] }, { id: 'b', name: 'B', code: '', x: 5, z: 5, deps: 1, pole: [] }],
        shapes: [{ pts: [0, 0, 10, 10] }],
        trips: [
            { id: 't1', r: 0, svc: 0, head: 'B', sh: 0, start: 0, c: [-1, 0, 0, 0, 0, 10, 10, 5, 2, 20, 20, 9], hs: ['', '', ''] },
            { id: 't2', r: 1, svc: 1, head: 'D', sh: 0, start: 0, c: [-1, 0, 0, 0, 1, 10, 10, 5], hs: ['', ''] },
        ],
    };
    const out = withoutOneOffs(tt, 5);
    assert.deepEqual(out.trips.map((t) => t.id), ['t1']);
    assert.deepEqual(out.stops.map((s) => s.id), ['a', 'b']);
    assert.deepEqual(out.routes.map((r) => r.short), ['545']);
    assert.equal(out.services.length, 1);
    // the calls point at the stops as they are numbered now
    assert.deepEqual(out.trips[0].c.filter((_, i) => i % 4 === 0), [-1, 0, 1]);
    assert.equal(out.trips[0].r, 0);
    assert.equal(out.trips[0].svc, 0);
    assert.deepEqual(withoutOneOffs(tt, 1).trips.length, 2);
});
