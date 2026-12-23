// The townsfolk's cycling network (ridenet.ts), built from the real town.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { buildRideNet } from './ridenet.ts';
import { buildWalkNet, readTown } from './walknet.ts';
import { outOf, prepNet, Router } from '../../packages/walk/src/net.ts';
import { mountAt, ridePath } from '../../packages/walk/src/ride.ts';
import { pathAt } from '../../packages/walk/src/walk.ts';

const { roads, tiles, places } = readTown(resolve(import.meta.dirname, '..', '..'));
const json = buildRideNet(roads, tiles), ride = prepNet(json), walk = prepNet(buildWalkNet(roads, tiles, places));

test('one can cycle from home to work, without a jump, across the town', () => {
    const homes = walk.places.filter((p) => p.k === 'home'), works = walk.places.filter((p) => p.k === 'work'), r = new Router(ride);
    let found = 0, tried = 0;
    for (let i = 0; i < 60; i++) {
        const a = homes[i * 40], b = works[(i * 7) % works.length];
        const from = mountAt(walk, ride, a.v), to = mountAt(walk, ride, b.v);
        if (!from || !to) continue;
        if (Math.hypot(from.x - to.x, from.z - to.z) < 300) continue;
        tried++;
        const route = r.route(from.a, to.b), p = route && ridePath(walk, ride, r, from, to, route);
        if (!p) continue;
        found++;
        // (from the door, or the foot of its steps)
        const start = from.out[0]!, end = to.out[0]!;
        assert.ok(outOf(walk, a.v).includes(start) && walk.lift[start]! < 0.2 && Math.abs(p.x[0] - walk.x[start]!) < 1e-6 && Math.abs(p.z[p.z.length - 1] - walk.z[end]!) < 1e-6);
        const o = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        pathAt(p, 0, o);
        let x = o.x, z = o.z;
        for (let s = 0; s < p.len; s += 1) {
            pathAt(p, s, o);
            assert.ok(Math.hypot(o.x - x, o.z - z) < 1.01, `a jump at ${o.x}, ${o.z}`);
            assert.ok(Number.isFinite(o.x + o.z));
            x = o.x; z = o.z;
        }
        let last = -1;
        for (const c of p.cross) { assert.ok(c.from >= last && c.to >= c.from && c.to <= p.len, `${c.from}..${c.to} after ${last}`); last = c.from; }
    }
    assert.ok(tried > 30 && found > tried * 0.9, `${found} of ${tried}`);
});

test('a one-way street is ridden one way only', () => {
    const one = roads.edges.filter((e) => e.oneway && e.kind === 'residential');
    const flags = json.kinds.filter((k) => k[2] & 2);
    assert.equal(flags.length > 0, one.length > 0 || roads.edges.some((e) => e.roundabout));
    // every edge out of a vertex leads on
    for (let k = 0; k < ride.first[ride.n]; k++) assert.ok(ride.to[k] >= 0 && ride.to[k] < ride.n && ride.cost[k] > 0);
});

test('it is the same every time, and small', () => {
    const again = JSON.stringify(buildRideNet(roads, tiles));
    assert.equal(again, JSON.stringify(json));
    assert.ok(again.length < 350_000, `${again.length} bytes`);
});
