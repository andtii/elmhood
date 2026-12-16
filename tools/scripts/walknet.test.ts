// The townsfolk's walking network (walknet.ts), built from the real town.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { BENCH_FRONT, buildWalkNet, readTown, tileBenches, type NetTile } from './walknet.ts';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { benchPropId, withBenches } from '../../apps/client/src/world/props/tileBenches.ts';
import { prepNet, Router } from '../../packages/walk/src/net.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';

const { roads, tiles, places } = readTown(resolve(import.meta.dirname, '..', '..'));
const json = buildWalkNet(roads, tiles, places);
const net = prepNet(json);

/** Where the network's ways go through a building's footprint (by 25 m cells), at most five. */
function intoBuildings(tiles: NetTile[], net: ReturnType<typeof prepNet>): string[] {
    // by 25 m cells
    const cells = new Map<string, NetTile['buildings']>();
    const key = (x: number, z: number) => `${Math.floor(x / 25)},${Math.floor(z / 25)}`;
    for (const t of tiles) for (const b of t.buildings) {
        if (b.kind === 'roof' || b.kind === 'carport') continue;
        const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
        for (let x = Math.floor(Math.min(...xs) / 25) * 25; x <= Math.max(...xs); x += 25) for (let z = Math.floor(Math.min(...zs) / 25) * 25; z <= Math.max(...zs); z += 25) {
            const l = cells.get(key(x, z));
            if (l) l.push(b); else cells.set(key(x, z), [b]);
        }
    }
    const bad: string[] = [];
    for (let a = 0; a < net.n; a++) for (let k = net.first[a]; k < net.first[a + 1]; k++) {
        const b = net.to[k];
        if (b < a) continue;
        const l = Math.hypot(net.x[b] - net.x[a], net.z[b] - net.z[a]), n = Math.max(1, Math.ceil(l / 0.5));
        for (let i = 0; i <= n; i++) {
            const x = net.x[a] + ((net.x[b] - net.x[a]) * i) / n, z = net.z[a] + ((net.z[b] - net.z[a]) * i) / n;
            for (const h of cells.get(key(x, z)) ?? []) if (inRing(h.footprint, x, z)) bad.push(`${h.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
    }
    return bad.slice(0, 5);
}

test('nobody is led into a building', () => {
    assert.deepEqual(intoBuildings(tiles, net), []);
});

test('the town has homes, work, shops, food and schools, and one can walk between all of them', () => {
    const of = (k: string) => net.places.filter((p) => p.k === k);
    for (const [k, n] of [['home', 1500], ['work', 100], ['shop', 60], ['food', 15], ['school', 4], ['preschool', 6]] as const) assert.ok(of(k).length >= n, `${of(k).length} of ${k}`);
    // every place hangs together with the first one
    const seen = new Uint8Array(net.n), stack = [net.places[0].v];
    seen[stack[0]] = 1;
    while (stack.length) { const v = stack.pop()!; for (let k = net.first[v]; k < net.first[v + 1]; k++) if (!seen[net.to[k]]) { seen[net.to[k]] = 1; stack.push(net.to[k]); } }
    assert.ok(net.places.every((p) => seen[p.v]));
    const r = new Router(net), home = of('home');
    for (let i = 0; i < 20; i++) {
        const a = home[i * 70].v, shop = of('shop')[i].v;
        assert.ok(r.route(a, shop), `home ${a} to shop ${shop}`);
    }
});

test('people get to the benches that face a way, from in front of them', () => {
    const props = new Map(tiles.flatMap((t) => t.props.filter((p) => p.kind === 'bench' && p.a !== undefined).map((p) => [p.id, p] as const)));
    const benches = net.places.filter((p) => p.k === 'bench');
    assert.ok(benches.length >= props.size * 0.75, `${benches.length} of ${props.size} benches`);
    for (const b of benches) {
        const p = props.get(b.id)!;
        assert.ok(p, b.id);
        assert.deepEqual(b.s, [p.p[0], p.p[1], p.a].map((v, i) => Math.round(v! * (i < 2 ? 100 : 1000)) / (i < 2 ? 100 : 1000)));
        // its door: where one stands up, in front of the bench, not behind it
        const fx = net.x[b.v] - p.p[0], fz = net.z[b.v] - p.p[1];
        assert.ok(Math.abs(Math.hypot(fx, fz) - BENCH_FRONT) < 0.05, `${b.id}: ${Math.hypot(fx, fz).toFixed(2)} m off`);
        assert.ok(fx * Math.sin(p.a!) + fz * Math.cos(p.a!) > 0.7, `${b.id} reached from behind`);
    }
});

test("a tile's own benches (town/tiles/<id>/benches.ts) are read, and people get to them as to the map's", () => {
    const root = mkdtempSync(join(tmpdir(), 'benches-')), dir = join(root, 'town/tiles/+0_+0');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'benches.ts'), "export const benches = [{ id: 'by-the-door', p: [12.5, -40.25], a: 1.5 }];\n");
    assert.deepEqual(tileBenches(root, '+0_+0'), [{ id: 'by-the-door', p: [12.5, -40.25], a: 1.5 }]);
    assert.equal(tileBenches(root, '+1_+0'), undefined);
    // one beside a bench of the map's that people get to: they get to it too
    const near = net.places.find((p) => p.k === 'bench')!, [x, z, a] = near.s!;
    const t = tiles.find((q) => q.props.some((p) => p.id === near.id))!;
    const more = tiles.map((q) => (q === t ? withBenches(q, [{ id: 'beside', p: [x + Math.cos(a) * 2.5, z - Math.sin(a) * 2.5], a }]) : q));
    const got = buildWalkNet(roads, more, places).places.find((p) => p.id === benchPropId(t.id, 'beside'));
    assert.equal(got?.k, 'bench');
});

test('it is the same every time, and not too big to load on a phone', () => {
    const again = JSON.stringify(buildWalkNet(roads, tiles, places));
    assert.equal(JSON.stringify(json), again);
    assert.ok(again.length < 1_200_000, `${again.length} bytes`);
});

test('a town of the region has a network of its own, from its own tiles and roads, and as many people to a home', async () => {
    const root = resolve(import.meta.dirname, '..', '..');
    const { townPopulation, POPULATION } = await import('../../apps/client/src/townsfolk/plan.ts');
    const homes = (n: ReturnType<typeof buildWalkNet>) => n.places.reduce((a, p) => a + (p.k === 'home' ? p.w : 0), 0);
    const alm = homes(buildWalkNet(roads, tiles, places));
    const d = readTown(root, 'dio');
    assert.ok(d.places.length > 0 && d.places.every((p) => d.tiles.some((t) => t.id === p.tile)), 'Diö\'s own places');
    assert.ok(d.tiles.length > 50 && d.tiles.every((t) => !tiles.some((a) => a.id === t.id)), 'Diö\'s tiles only');
    const net = buildWalkNet(d.roads, d.tiles, d.places, d.opts);
    const people = townPopulation(homes(net), alm);
    assert.ok(net.places.filter((p) => p.k === 'home').length > 200);
    // Diö has some 900 inhabitants, Älmhult 9 800 played by 6 000
    assert.ok(people > 300 && people < 900, `${people} in Diö`);
    assert.equal(townPopulation(alm, alm), POPULATION);
    assert.equal(townPopulation(0, alm), 20);
});

test('Älmhult builds as before: no option of the towns\' applies to it', () => {
    assert.deepEqual(readTown(resolve(import.meta.dirname, '..', '..')).opts, {});
});

test('every town of the region: its people go to its shops, food and schools, live in its houses, and walk into no building', async () => {
    const root = resolve(import.meta.dirname, '..', '..');
    const { townPopulation } = await import('../../apps/client/src/townsfolk/plan.ts');
    const homes = (n: ReturnType<typeof buildWalkNet>) => n.places.reduce((a, p) => a + (p.k === 'home' ? p.w : 0), 0);
    const alm = homes(json);
    // [key, at least: homes, shops, food, schools]
    for (const [key, h, shop, food, school] of [['dio', 250, 1, 1, 1], ['liatorp', 30, 1, 1, 1]] as const) {
        const t = readTown(root, key), j = buildWalkNet(t.roads, t.tiles, t.places, t.opts), n = prepNet(j);
        const of = (k: string) => n.places.filter((p) => p.k === k).length;
        assert.ok(of('home') >= h, `${key}: ${of('home')} homes`);
        assert.ok(of('shop') >= shop && of('food') >= food && of('school') >= school, `${key}: ${of('shop')} shops, ${of('food')} food, ${of('school')} schools`);
        assert.deepEqual(intoBuildings(t.tiles, n), [], key);
        // every place hangs together with the others
        const seen = new Uint8Array(n.n), stack = [n.places[0].v];
        seen[stack[0]] = 1;
        while (stack.length) { const v = stack.pop()!; for (let k = n.first[v]; k < n.first[v + 1]; k++) if (!seen[n.to[k]]) { seen[n.to[k]] = 1; stack.push(n.to[k]); } }
        assert.ok(n.places.every((p) => seen[p.v]), key);
        assert.ok(townPopulation(homes(j), alm) > 20, key);
    }
});

test("people on foot go over the railway on the path at Skånevägen's crossing, and nowhere else", () => {
    const c = { x: 33, z: 786, dir: [0.415, -0.91], side: 5.45, at: -4.9 };
    const along = (v: number) => (net.x[v] - c.x) * c.dir[0] + (net.z[v] - c.z) * c.dir[1], right = (v: number) => (net.z[v] - c.z) * c.dir[0] - (net.x[v] - c.x) * c.dir[1];
    let over = 0;
    for (let a = 0; a < net.n; a++) for (let k = net.first[a]; k < net.first[a + 1]; k++) {
        const b = net.to[k], p: [number, number] = [net.x[a], net.z[a]], q: [number, number] = [net.x[b], net.z[b]];
        if (b < a || net.y[a] === net.y[a] || net.y[b] === net.y[b]) continue;     // (on a bridge)
        for (const t of tiles) for (const r of t.rails) for (let i = 0; i + 1 < r.pts.length; i++) {
            const [m, n] = [r.pts[i], r.pts[i + 1]], s = (u: number[], v: number[], w: number[]) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]) > 0;
            if (s(p, q, m) === s(p, q, n) || s(m, n, p) === s(m, n, q)) continue;
            assert.ok(Math.abs(along(a) - c.at) < 30 && Math.abs(right(a) - c.side) < 0.75, `over the railway from ${p} to ${q}`);
            over++;
        }
    }
    assert.ok(over > 0);
});
