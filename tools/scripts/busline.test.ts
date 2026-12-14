// A line that goes on out of the kommun is cut some way past its border (busline.ts outArea, busgtfs.ts `keep`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimetable } from './busgtfs.ts';
import { LINE_OUT, outArea } from './busline.ts';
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
