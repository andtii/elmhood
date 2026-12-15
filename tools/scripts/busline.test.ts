// A line that goes on out of the kommun is cut some way past its border (busline.ts outArea, busgtfs.ts `keep`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimetable } from './busgtfs.ts';
import { LINE_OUT, lineKeep, ON_ROAD, outArea, sharedTrips } from './busline.ts';
import { MARGIN } from './busgtfs.ts';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';
import { lonLatToWorld } from '../../packages/protocol/src/sweref.ts';

const origin = { e: 446939, n: 6267733 };
// a kommun 4 x 4 km round the origin, and a road south out of it: the bus calls at the origin, and at two stops past the border
const border = { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000, rings: [[-2000, -2000, 2000, -2000, 2000, 2000, -2000, 2000]] };
const ll = (z: number) => {
    // (the other way round, by a few steps)
    let lon = 14.14, lat = 56.55;
    for (let i = 0; i < 6; i++) { const [x, w] = lonLatToWorld(origin, lon, lat); lon -= x / 61500; lat += (w - z) / 111300; }
    return { lon, lat };
};
const feed = () => {
    const pts = Array.from({ length: 61 }, (_, i) => `sh,${ll(i * 100).lat},${ll(i * 100).lon},${i},${i * 100}`);
    const stop = (id: string, z: number) => `${id},${id},${ll(z).lat},${ll(z).lon},`;
    return {
        stops: ['stop_id,stop_name,stop_lat,stop_lon,platform_code', stop('in', 0), stop('out', 2300), stop('far', 6000)].join('\n'),
        routes: 'route_id,route_short_name,route_long_name,route_type\nr,562,,700',
        trips: 'route_id,service_id,trip_id,trip_headsign,shape_id\nr,s,t,Far,sh',
        stopTimes: 'trip_id,arrival_time,departure_time,stop_id,stop_sequence,shape_dist_traveled,pickup_type,drop_off_type\nt,10:00:00,10:00:00,in,1,0,0,0\nt,10:05:00,10:05:00,out,2,2300,0,0\nt,10:10:00,10:10:00,far,3,6000,0,0',
        shapes: ['shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence,shape_dist_traveled', ...pts].join('\n'),
        calendar: 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\ns,1,1,1,1,1,1,1,20261214,20261231',
    };
};

test('the way out ends LINE_OUT past the border; the stops out there are not called at', () => {
    const tt = buildTimetable(feed(), { origin, ...outArea(border), today: '20261214' }), t = tt.trips[0]!, pts = tt.shapes[0]!.pts;
    const end = pts[pts.length - 1]!;
    assert.ok(end <= 2000 + LINE_OUT && end > 2000 + LINE_OUT - 100, `ends at ${end}`);
    assert.deepEqual(tt.stops.map((s) => s.id), ['in']);
    assert.equal(t.c.at(-4), -1);
});

test('a line has the trips of its routes that call in two of its towns at least', () => {
    const town = (trips: [string, string][]) => ({ routes: [{ short: '123' }, { short: '157' }, { short: '1' }], trips: trips.map(([id, r]) => ({ id, r: ['123', '157', '1'].indexOf(r) })) }) as unknown as BusTimetable;
    const line = { name: '123-157', op: 'krono', towns: ['Älmhult', 'Diö', 'Liatorp', 'Eneryda'], routes: ['123', '157'] };
    const almhult = town([['a', '123'], ['b', '157'], ['c', '1'], ['e', '123']]);
    const dio = town([['a', '123'], ['b', '157'], ['e', '123']]);
    const liatorp = town([['a', '123'], ['b', '157'], ['d', '123']]);
    const eneryda = town([['a', '123'], ['d', '123'], ['f', '123']]);
    // a: all four; b: 157, never in Eneryda; d: a 123 between Liatorp and Eneryda only; e: Älmhult and Diö only;
    // c: a town line; f: only in Eneryda (it turns there, coming from Växjö)
    assert.deepEqual([...sharedTrips(line, [almhult, dio, liatorp, eneryda])], ['a', 'b', 'd', 'e']);
    // a line of one town: all its trips of the line's routes
    assert.deepEqual([...sharedTrips({ ...line, towns: ['Älmhult'] }, [almhult])], ['a', 'b', 'e']);
});

test('a line keeps its towns and the box round each two a road joins, not the corner the two boxes leave', () => {
    // three towns in an L: a south-west, b north of it, c east of b; roads a-b and b-c
    const towns = [
        { key: 'a', minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 },
        { key: 'b', minX: 0, maxX: 1000, minZ: -5000, maxZ: -4000 },
        { key: 'c', minX: 5000, maxX: 6000, minZ: -5000, maxZ: -4000 },
    ];
    const keep = lineKeep(towns, [{ a: 'a', b: 'b' }, { a: 'b', b: 'c' }, { a: 'x', b: 'a' }]);
    assert.ok(keep(500, 500) && keep(500, -2500) && keep(3000, -4500), 'the towns and the ways between them');
    assert.ok(keep(1000 + MARGIN - 1, 500) && !keep(1000 + MARGIN + 1, 500), 'with the margin');
    assert.ok(!keep(4000, -1000), 'not the corner south of b-c and east of a-b');
    // no road: no box between
    assert.ok(!lineKeep(towns, [])(500, -2500));
});

test('between the towns a line keeps only what lies on its roads: a trip that turns off onto a road no graph holds ends there', () => {
    const towns = [
        { key: 'a', minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 },
        { key: 'b', minX: 0, maxX: 1000, minZ: -5000, maxZ: -4000 },
    ];
    // the line's road from a to b, straight north at x = 500
    const keep = lineKeep(towns, [{ a: 'a', b: 'b' }], [[[500, 0], [500, -2500], [500, -4000]]]);
    assert.ok(keep(500, -2500) && keep(500 + ON_ROAD - 1, -2000), 'on the road, within ON_ROAD');
    assert.ok(!keep(500 + ON_ROAD + 1, -2000) && !keep(900, -2500), 'beside it, on a road the line has not');
    assert.ok(keep(900, 500) && keep(-MARGIN + 1, -4500), 'anywhere in a town, with its margin');
    assert.ok(!keep(-3000, -2500), 'outside the box between them, road or not');
    // the shape's points, every few m along the road, and then off it
    for (let z = 0; z >= -4000; z -= 7) assert.ok(keep(500, z), `on the road at ${z}`);
});
