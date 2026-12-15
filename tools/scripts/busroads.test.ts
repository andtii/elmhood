// The buses' paths: how they are laid on the roads (busroads.ts), and that the committed ones
// (town/buses.json) are ones a bus can drive: in the lane, on the asphalt, no turn too tight, and
// at each stop along the kerb. If a change to the roads breaks this, run `pnpm buses`.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';
import { asphalt } from './asphalt.ts';
import { BAYS, STATION } from './bus-terminal.ts';
import { bend, lanesOf, match, network, townRoads, type RoadsFile, type XZ } from './busroads.ts';
import { LINES, lineRoads, lineTowns, lineTownRoads, type BusLine } from './busline.ts';

const TOWN = join(resolve(import.meta.dirname, '..', '..'), 'town');
const read = (f: string) => JSON.parse(readFileSync(join(TOWN, f), 'utf8'));
const depth = asphalt(TOWN);
/** Älmhult's timetable and every town of the region's that has one (town/areas/<key>/buses.json). */
type Town = { name: string; dir: string; home: boolean; line?: BusLine };
const TOWNS: Town[] = [{ name: 'Älmhult', dir: '', home: true },
    ...readdirSync(join(TOWN, 'areas')).filter((k) => existsSync(join(TOWN, 'areas', k, 'buses.json'))).sort().map((k) => ({ name: k, dir: `areas/${k}/`, home: false })),
    // the lines between the towns (busline.ts): laid on the towns' graphs joined at their links, Älmhult's terminal too
    ...LINES.map((l) => ({ name: `line ${l.name}`, dir: `bus-lines/${l.name}`, home: true, line: l }))];
const tt: BusTimetable = read('buses.json');

/** A path as a function of the distance along it. */
function along(flat: number[]) {
    const n = flat.length / 2, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(flat[2 * i] - flat[2 * i - 2], flat[2 * i + 1] - flat[2 * i - 1]));
    const at = (s: number): XZ => {
        s = Math.max(0, Math.min(cum[n - 1], s));
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
        const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
        return [flat[2 * lo] + u * (flat[2 * hi] - flat[2 * lo]), flat[2 * lo + 1] + u * (flat[2 * hi + 1] - flat[2 * lo + 1])];
    };
    const head = (s: number, d = 3): XZ => { const a = at(s - d), b = at(s + d), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    return { len: cum[n - 1], at, head };
}
/** How far it turns between the 3 m behind a point and the 3 m ahead (radians). */
function turnAt(p: ReturnType<typeof along>, s: number): number {
    const a = p.at(s - 3), b = p.at(s), c = p.at(s + 3);
    const d = Math.abs(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]));
    return Math.min(d, 2 * Math.PI - d);
}

const paths = tt.shapes.map((sh) => along(sh.pts));
const nameOf = (si: number) => `line ${tt.routes[tt.trips.find((t) => t.sh === si)!.r].short}`;
const where = (q: XZ) => `${q[0].toFixed(0)},${q[1].toFixed(0)}`;

for (const town of TOWNS) {
    const lt = town.line && [...lineTowns(resolve(TOWN, '..'), town.line), ...lineTowns(resolve(TOWN, '..'), { ...town.line, towns: town.line.via ?? [] })];
    const tt: BusTimetable = lt ? read(`${town.dir}.json`) : read(`${town.dir}buses.json`);
    const roads: RoadsFile = lt ? lineRoads(resolve(TOWN, '..'), lt.map((t) => t.key), lt) as RoadsFile : read(`${town.dir}roads.gen.json`);
    // what the town says of its roads (tools/scripts/bus-towns/<key>.ts): yards paved wider than mapped, stops at a road's mouth
    const data = lt ? await lineTownRoads(lt.map((t) => t.key)) : await townRoads(town.home ? '' : town.name);

    const paths = tt.shapes.map((sh) => along(sh.pts));
    const nameOf = (si: number) => `line ${tt.routes[tt.trips.find((t) => t.sh === si)!.r].short}`;

    test(`${town.name}: no turn is tighter than a bus can make`, () => {
        let all = 0, tight = 0;
        paths.forEach((p, si) => {
            for (let s = 3; s < p.len - 3; s++) {
                const r = 3 / Math.max(turnAt(p, s), 1e-9), q = p.at(s);
                assert.ok(r > 6.5, `${nameOf(si)} turns on ${r.toFixed(1)} m at ${where(q)}`);
                if ((data.yards ?? []).some((y) => Math.hypot(q[0] - y.x, q[1] - y.z) < y.r)) continue;
                all++;
                if (r < 8.5) tight++;
            }
        });
        assert.ok(tight / all < 0.001, `${tight} of ${all} m of path are tighter than 8.5 m`);
    });

    test(`${town.name}: the wheels stay on the asphalt`, () => {
        paths.forEach((p, si) => {
            for (let s = 3; s < p.len - 3; s++) {
                const q = p.at(s), h = p.head(s);
                // a yard paved far wider than the asphalt drawn (bus-towns/<key>.ts): the drawn kerb isn't there
                if ((data.yards ?? []).some((y) => Math.hypot(q[0] - y.x, q[1] - y.z) < y.r)) continue;
                for (const side of [-1.1, 1.1]) {
                    const d = depth(q[0] - h[1] * side, q[1] + h[0] * side);
                    assert.ok(d === null || d > -0.35, `${nameOf(si)} is ${(-d!).toFixed(2)} m over the kerb at ${where(q)}`);
                }
            }
        });
    });

    test(`${town.name}: buses drive in their lane`, () => {
        // every lane with its direction, in 30 m squares
        const C = 30, grid = new Map<string, number[][]>();
        const net = network(roads, town.home, data), key = (x: number, z: number) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
        for (const pts of lanesOf(net)) {
            for (let i = 1; i < pts.length; i++) {
                const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
                for (let x = Math.floor(Math.min(ax, bx) / C) - 1; x <= Math.floor(Math.max(ax, bx) / C) + 1; x++)
                    for (let z = Math.floor(Math.min(az, bz) / C) - 1; z <= Math.floor(Math.max(az, bz) / C) + 1; z++) {
                        const k = `${x},${z}`;
                        let l = grid.get(k);
                        if (!l) grid.set(k, l = []);
                        l.push([ax, az, bx, bz]);
                    }
            }
        }
        // where roads meet, split or change width
        const deg = new Map<string, Set<string>>(), widths = new Map<string, Set<string>>();
        for (const e of roads.edges) if (e.drivable) for (const n of [e.from, e.to]) {
            (deg.get(n) ?? deg.set(n, new Set()).get(n)!).add(e.id);
            (widths.get(n) ?? widths.set(n, new Set()).get(n)!).add(`${e.width}|${e.oneway}`);
        }
        const spots = roads.nodes.filter((n) => (deg.get(n.id)?.size ?? 0) > 2 || (widths.get(n.id)?.size ?? 0) > 1);
        const nodes = new Map<string, XZ[]>();
        for (const n of spots) { const k = key(n.x, n.z); (nodes.get(k) ?? nodes.set(k, []).get(k)!).push([n.x, n.z]); }
        // and where a road bends sharply at one point (the roads between the towns are mapped coarsely: a corner of 80°)
        for (const e of roads.edges) if (e.drivable) for (let i = 1; i < e.pts.length - 1; i++) {
            const [ax, az] = e.pts[i - 1]!, [bx, bz] = e.pts[i]!, [cx, cz] = e.pts[i + 1]!;
            const ux = bx - ax, uz = bz - az, vx = cx - bx, vz = cz - bz;
            if ((ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz)) < Math.cos(Math.PI / 4)) { const k = key(bx, bz); (nodes.get(k) ?? nodes.set(k, []).get(k)!).push([bx, bz]); }
        }
        const free = (q: XZ) => {
            if (town.home && Math.hypot(q[0] - 50, q[1] - 35) < 65) return true;       // the terminal
            for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++)
                for (const n of nodes.get(key(q[0] + x * C, q[1] + z * C)) ?? []) if (Math.hypot(n[0] - q[0], n[1] - q[1]) < 25) return true;
            return false;
        };
        const bad: string[] = [];
        let all = 0, off = 0;
        paths.forEach((p, si) => {
            for (let s = 3; s < p.len - 3; s += 2) {
                const q = p.at(s), h = p.head(s);
                let best = 99;
                for (const [ax, az, bx, bz] of grid.get(key(...q)) ?? []) {
                    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
                    if (!L || (dx * h[0] + dz * h[1]) / L < 0.5) continue;              // a lane going another way
                    const u = Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - az) * dz) / (L * L)));
                    best = Math.min(best, Math.hypot(q[0] - ax - u * dx, q[1] - az - u * dz));
                }
                all++;
                if (best > 1) off++;
                // turning, a bus swings out; between the junctions it is in its lane
                const most = free(q) ? 4.5 : 1.5;
                if (best >= most) bad.push(`${nameOf(si)} is ${best.toFixed(1)} m off its lane at ${where(q)}`);
            }
        });
        assert.deepEqual(bad, []);
        assert.ok(off / all < 0.03, `${((off / all) * 100).toFixed(1)} % of the way is more than a metre off the lane`);
    });

    test(`${town.name}: at each stop a bus stands along the kerb, with its door at the stop`, () => {
        const done = new Set<string>(), bad: string[] = [], check = (ok: boolean, what: string) => { if (!ok) bad.push(what); };
        for (const t of tt.trips) for (let k = 0; k < t.c.length; k += 4) {
            const st = tt.stops[t.c[k]], s = t.c[k + 3], id = `${t.sh}|${t.c[k]}`;
            if (!st || done.has(id)) continue;
            done.add(id);
            const p = paths[t.sh], q = p.at(s), h = p.head(s, 2), name = `${st.name} ${st.code} (${nameOf(t.sh)})`;
            if (depth(...q) === null || st.name === 'Gemöskolan') continue;             // beyond the map; a car park
            // at the stop, or at its sign where the map has one (the door stops at the sign: busroads.ts spotOf)
            const off = Math.min(Math.hypot(q[0] - st.x, q[1] - st.z), st.pole.length === 3 ? Math.hypot(q[0] - st.pole[0], q[1] - st.pole[1]) : Infinity);
            check(off < (st.name === STATION ? 36 : 24), `${name}: the door is at ${where(q)}, the stop at ${st.x},${st.z}`);
            let kerb = 0;
            while (kerb < 8 && (depth(q[0] - h[1] * kerb, q[1] + h[0] * kerb) ?? 0) > 0) kerb += 0.1;
            if (!(data.mouths ?? []).includes(`${st.name} ${st.code}`)) check(kerb > 1.3 && kerb < 3.3, `${name}: the kerb is ${kerb.toFixed(1)} m to the right`);
            const b = p.head(Math.max(2, s - 9), 2), bent = Math.acos(Math.min(1, h[0] * b[0] + h[1] * b[1])) * 180 / Math.PI;
            check(bent < 15, `${name}: stands bent by ${bent.toFixed(0)}°`);
            check(s > 12, `${name}: no road behind the bus`);
        }
        assert.deepEqual(bad, []);
    });
}

test('at the station buses stand in the bays', () => {
    const used = new Set<string>();
    for (const t of tt.trips) for (let k = 0; k < t.c.length; k += 4) {
        const st = tt.stops[t.c[k]];
        if (st?.name !== STATION) continue;
        const [x, z] = paths[t.sh].at(t.c[k + 3]);
        const bay = Object.keys(BAYS).find((b) => Math.hypot(BAYS[b].x - x, BAYS[b].z - z) < 1.6);
        if (st.code !== 'A') assert.ok(bay, `bay ${st.code}, ${nameOf(t.sh)}: stands at ${x.toFixed(1)},${z.toFixed(1)}`);
        if (bay) used.add(bay);
    }
    for (const b of ['B', 'E', 'F', 'G', 'H']) assert.ok(used.has(b), `no bus uses bay ${b}`);
});

// ---------------------------------------------------------------- on made-up roads

const edge = (id: string, from: string, to: string, pts: XZ[], oneway = false) =>
    ({ id, from, to, kind: 'residential', drivable: true, oneway, lanes: 1, width: 6, pts });

test('matching takes a street the way it goes, not the nearest one', () => {
    // two parallel streets 14 m apart, the near one one-way against us
    const net = network({ nodes: [], edges: [
        edge('a:0', 'w', 'x', [[0, 0], [20, 0]]), edge('against:0', 'y', 'x', [[120, 0], [20, 0]], true),
        edge('b:0', 'x', 'p', [[20, 0], [20, 14]]), edge('b:1', 'p', 'q', [[20, 14], [120, 14]]), edge('b:2', 'q', 'y', [[120, 14], [120, 0]]),
        edge('c:0', 'y', 'z', [[120, 0], [160, 0]]),
    ] });
    const pts: XZ[] = Array.from({ length: 16 }, (_, i) => [i * 10 + 2, 1]);
    const m = match(net, [{ p: pts[0], call: 0 }, ...pts.slice(1, -1).map((p) => ({ p })), { p: pts[15], call: 1 }]);
    assert.deepEqual(m.route.map((k) => net.drives[k].id), ['a:0', 'b:0', 'b:1', 'b:2', 'c:0']);
    assert.equal(m.calls.length, 2);
});

test('a street corner is rounded to what a bus can turn, on the asphalt', () => {
    // a 90° corner of two 7 m streets, with the kerb's corner rounded as the town's are
    const inside = (x: number, z: number) => Math.max(Math.min(x < 3.5 ? 3.5 - Math.abs(z) : -9, 9), Math.min(z > -3.5 ? 3.5 - Math.abs(x) : -9, 9));
    const d = (x: number, z: number) => Math.max(inside(x, z), x < -3.5 && z > 3.5 && x > -9.5 && z < 9.5 ? Math.hypot(x + 9.5, z - 9.5) - 6 : -9);
    const out = bend([[-60, 1.75], [-1.75, 1.75], [-1.75, 60]], d, []);
    const p = along(out.flat());
    for (let s = 3; s < p.len - 3; s++) {
        assert.ok(3 / Math.max(turnAt(p, s), 1e-9) > 8, `radius ${(3 / turnAt(p, s)).toFixed(1)} at ${where(p.at(s))}`);
        assert.ok(d(...p.at(s)) > 0.9, `${d(...p.at(s)).toFixed(2)} m from the kerb at ${where(p.at(s))}`);
    }
});

test('a town of the region has no terminal: its roads are all kept, none of Älmhult\'s drives added', async () => {
    const { REPLACED, DRIVES } = await import('./bus-terminal.ts');
    const id = [...REPLACED][0];
    const roads = { nodes: [], edges: [edge(`${id}:0`, 'a', 'b', [[0, 0], [50, 0]])] } as unknown as RoadsFile;
    const home = network(roads), town = network(roads, false);
    assert.equal(home.drives.filter((d) => d.terminal).length, DRIVES.length);
    assert.ok(!home.drives.some((d) => d.id.startsWith(id)));
    assert.equal(town.drives.filter((d) => d.terminal).length, 0);
    assert.equal(town.drives.filter((d) => d.id.startsWith(id)).length, 2);
});

test('a town\'s roads no bus takes and turns none makes are left out of its network', () => {
    // a T at q: on along c, or left up b; and round the block from c back to b's far end
    const roads = { nodes: [], edges: [edge('a:0', 'p', 'q', [[0, 0], [50, 0]]), edge('b:0', 'q', 'r', [[50, 0], [50, 50]]), edge('c:0', 'q', 's', [[50, 0], [100, 0]]),
        edge('e:0', 's', 'r', [[100, 0], [100, 50], [50, 50]])] } as unknown as RoadsFile;
    const ids = (n: ReturnType<typeof network>) => new Set(n.drives.map((d) => d.id));
    assert.ok(ids(network(roads, false)).has('c:0'));
    assert.ok(!ids(network(roads, false, { avoid: ['c:0'] })).has('c:0'));
    const net = network(roads, false, { noTurns: ['a:0>b:0'] });
    assert.ok(net.noTurn!.has('a:0>b:0'));
    // to b's far end: with the turn barred it goes round the block instead
    const turns = (n: ReturnType<typeof network>, r: number[]) => r.some((k, i) => i > 0 && n.drives[r[i - 1]].id === 'a:0' && n.drives[k].id === 'b:0');
    const m = match(net, [{ p: [10, 0] }, { p: [40, 0] }, { p: [50, 45] }]);
    assert.ok(!turns(net, m.route));
    assert.ok(m.route.some((k) => net.drives[k].id === 'e:0'));
    const free = network(roads, false);
    assert.ok(turns(free, match(free, [{ p: [10, 0] }, { p: [40, 0] }, { p: [50, 45] }]).route));
});
