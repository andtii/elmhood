// The town for a load test's players (packages/load/src/town.ts): the townsfolk's walking and cycling
// networks with the height of what one stands on at every point, and the bicycles in their stands.
// Älmhult only. The client build writes it as a file of its own; nothing is committed.
//
//   node tools/scripts/loadtown.ts        prints what it found
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { standsOf } from '../../apps/client/src/bikes/slots.ts';
import { BAYS } from '../../apps/client/src/taxi/rank.ts';
import { sampleGrid } from '../../apps/client/src/world/terrain.ts';
import type { GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId, tileOfWorld } from '../../packages/protocol/src/grid.ts';
import type { NetJson } from '../../packages/walk/src/net.ts';
import type { StandingBike, TownFile } from '../../packages/load/src/town.ts';
import { buildRideNet } from './ridenet.ts';
import { buildWalkNet, readTown } from './walknet.ts';

type Ground = (x: number, z: number) => number;
/** Between two points the way is straight: it may lie this far off the ground (m)... */
const OFF = 0.05;
/** ...looked at so often (m). */
const LOOK = 2;

/** `net` with a height at every point, and points added where the ground bends between two. */
export function grounded(net: NetJson, ground: Ground): NetJson {
    const n = net.lift.length, x: number[] = [], z: number[] = [], lift = [...net.lift], y: number[] = [];
    for (let i = 0, a = 0, b = 0; i < n; i++) { a += net.v[i * 2]!; b += net.v[i * 2 + 1]!; x.push(a); z.push(b); }
    const given = new Map(net.y);
    for (let i = 0; i < n; i++) y.push(given.get(i) ?? Math.round(ground(x[i]! / 100, z[i]! / 100) * 100) + lift[i]!);
    const e: [number, number, number][] = [];
    const split = (a: number, b: number, kind: number) => {
        // a bridge or an underpass is as straight as the network has it
        if (!(given.has(a) && given.has(b))) {
            const l = Math.hypot(x[b]! - x[a]!, z[b]! - z[a]!) / 100, k = Math.floor(l / LOOK);
            let worst = OFF * 100, at = 0;
            for (let i = 1; i < k; i++) {
                const t = i / k, up = lift[a]! + (lift[b]! - lift[a]!) * t;
                const off = Math.abs(ground((x[a]! + (x[b]! - x[a]!) * t) / 100, (z[a]! + (z[b]! - z[a]!) * t) / 100) * 100 + up - (y[a]! + (y[b]! - y[a]!) * t));
                if (off > worst) { worst = off; at = t; }
            }
            if (at) {
                const m = x.length;
                x.push(Math.round(x[a]! + (x[b]! - x[a]!) * at)); z.push(Math.round(z[a]! + (z[b]! - z[a]!) * at));
                lift.push(Math.round(lift[a]! + (lift[b]! - lift[a]!) * at));
                y.push(Math.round(ground(x[m]! / 100, z[m]! / 100) * 100) + lift[m]!);
                split(a, m, kind);
                split(m, b, kind);
                return;
            }
        }
        e.push([a, b, kind]);
    };
    for (let k = 0, a = 0; k < net.e.length; k += 3) { a += net.e[k]!; split(a, a + net.e[k + 1]!, net.e[k + 2]!); }
    let last = 0;
    return {
        v: x.flatMap((a, i) => (i ? [a - x[i - 1]!, z[i]! - z[i - 1]!] : [a, z[i]!])), lift,
        y: y.map((h, i) => [i, h]),
        e: e.flatMap(([a, b, kind]) => { const d = a - last; last = a; return [d, b - a, kind]; }),
        kinds: net.kinds, places: [],
    };
}

export function buildLoadTown(root: string): TownFile {
    const { roads, tiles, places, opts } = readTown(root, '', false), byId = new Map(tiles.map((t) => [t.id, t as unknown as GenTile]));
    const ground: Ground = (x, z) => {
        const t = tileOfWorld(x, z), g = byId.get(tileId(t.tx, t.ty));
        return g ? sampleGrid(g.terrain[0], x, z) : 140;
    };
    const walk = grounded(buildWalkNet(roads, tiles, places, opts), ground), ride = grounded(buildRideNet(roads, tiles), ground);
    // the bicycles that stand by a street or cycle path: near enough to be got on from there
    const at: [number, number][] = [];
    for (let i = 0, a = 0, b = 0; i < ride.lift.length; i++) { a += ride.v[i * 2]!; b += ride.v[i * 2 + 1]!; at.push([a / 100, b / 100]); }
    /** What stands at (x, z), if there is a point of the network near it to get on from. */
    const stands = (id: number, x: number, z: number, near: number): StandingBike | null => {
        let v = -1, best = near;
        at.forEach(([px, pz], i) => { const d = Math.hypot(px - x, pz - z); if (d < best) { best = d; v = i; } });
        return v < 0 ? null : [id, Math.round(x * 100) / 100, Math.round(ground(x, z) * 100) / 100, Math.round(z * 100) / 100, v];
    };
    const bikes: StandingBike[] = [];
    for (const [id, t] of byId) {
        const f = join(root, 'town/tiles', id, 'streets.gen.json');
        for (const s of standsOf(t, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined)) for (const b of s.slots) {
            if (!b.bike) continue;
            const s = stands(b.id, b.x, b.z, 5.5);
            if (s) bikes.push(s);
        }
    }
    // the taxis in their rank (apps/client/src/taxi/rank.ts)
    const taxis = BAYS.map((b) => stands(b.id, b.x, b.z, 6)).filter((b) => b !== null);
    return { walk, ride, bikes, taxis };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
    const t0 = Date.now(), t = buildLoadTown(resolve(import.meta.dirname, '..', '..'));
    console.log(`walking ${t.walk.lift.length} points, cycling ${t.ride.lift.length}, ${t.bikes.length} bicycles, ${JSON.stringify(t).length} bytes, ${Date.now() - t0} ms`);
}
