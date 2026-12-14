// A car handed over between two towns' graphs at a link (@elmhood/traffic links.ts), as the client sees it: the linked
// town's graph is fetched near the hand-over, and the car is drawn once, without a gap, whichever town's message comes
// first (areas.ts, joined.ts).
import { describe, expect, it } from 'vitest';
import { encodeCars, type CarSeg } from '@elmhood/protocol';
import { buildGraph, withLinks, type LinkFile, type RoadsJson } from '@elmhood/traffic';
import region from '../../../../town/region.json';
import type { TownBox } from '../world/stream/towns.ts';
import { HANDOVER_WAIT, keptUnlessFailed, RETRY_AFTER, TrafficAreas, type RoadsLoader } from './areas.ts';
import { JoinedView } from './joined.ts';

const towns = region.towns as TownBox[];
// a road north-south through the real hand-over (between Älmhult and Diö), each graph its half
const X = 2840, Z = -6368, L = 600;
const file: LinkFile = {
    links: [{ a: '', b: 'dio', node: 'link', x: X, z: Z, length: 2 * L }],
    graphs: [
        { key: '', nodes: [{ id: 'link', x: X, z: Z, control: 'link' }], edges: [{ id: 'link:a', from: 'A1', to: 'link', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[X, Z + L / 2], [X, Z]] }], cut: [] },
        { key: 'dio', nodes: [{ id: 'link', x: X, z: Z, control: 'link' }], edges: [{ id: 'link:b', from: 'link', to: 'B1', kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[X, Z], [X, Z - L / 2]] }], cut: [] },
    ],
};
const road = (id: string, z0: number, z1: number): RoadsJson => ({
    nodes: [{ id: `${id}0`, x: X, z: z0 }, { id: `${id}1`, x: X, z: z1 }],
    edges: [{ id: `${id}e`, from: `${id}0`, to: `${id}1`, kind: 'tertiary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[X, z0], [X, z1]] }],
});
const graphs: Record<string, RoadsJson> = { '': withLinks(road('A', Z + L, Z + L / 2), '', file), dio: withLinks(road('B', Z - L, Z - L / 2), 'dio', file) };
const ga = buildGraph(graphs['']!), gb = buildGraph(graphs.dio!);
// the lane into the hand-over in Älmhult's graph (going north, -z), and the lane on out of it in Diö's
const into = ga.paths.findIndex((p) => !p.conn && ga.nodeLink[p.node]);
const out = gb.paths.findIndex((p) => !p.conn && gb.nodeLink[p.start]);
const tick = () => new Promise((r) => setTimeout(r, 0));

function setup() {
    let now = 10_000;
    const joined = new JoinedView();
    const roadsOf = (k: string): RoadsLoader | undefined => k === 'dio' ? () => Promise.resolve({ default: graphs.dio! }) : undefined;
    const t = new TrafficAreas(towns, roadsOf, (k) => (k === 'dio' ? gb.hash : ga.hash), () => now, () => {}, file.links, () => { joined.version++; });
    return { t, joined, at: (ms: number) => { now = ms; }, now: () => now };
}
const seg = (id: number, lane: number, s: number, t: number): CarSeg => ({ id, t, lane, step: 0, s, v: 12, a: 0, vt: 12, kind: 35 });

describe('a car handed over between two towns', () => {
    it('near the hand-over the linked town\'s graph is fetched and its cars drawn with the town\'s own', async () => {
        const { t } = setup();
        await t.load('', () => Promise.resolve({ default: graphs['']! }));
        t.follow(X + 20, Z + 100);
        await tick();
        expect(t.area).toBe('');
        expect(t.linked).toEqual(['dio']);
        expect(t.drawn().length).toBe(2);
        // far from it: only the town's own
        t.follow(X, Z + 2500);
        expect(t.linked).toEqual([]);
    });

    for (const first of ['dio', 'almhult'] as const) it(`drawn once and without a gap when ${first}'s message comes first`, async () => {
        const { t, joined, at } = setup();
        await t.load('', () => Promise.resolve({ default: graphs['']! }));
        t.follow(X + 20, Z + 100);
        await tick();
        const views = () => t.drawn().map((a) => a.view!).filter(Boolean);
        // car 77 drives up to the hand-over in Älmhult's graph
        t.onCars(encodeCars(10_000, [seg(77, into, ga.paths[into]!.len - 30, 10_000)], [], ''));
        at(12_400);
        const has = () => views().filter((v) => v.cars.has(77)).length;
        expect(has()).toBe(1);
        // at 12.5 s it reached the hand-over: Älmhult's graph lets it go, Diö's takes it on, in two messages
        const gone = encodeCars(12_500, [], [77], ''), on = encodeCars(12_500, [seg(77, out, 0.2, 12_500)], [], 'dio');
        at(12_500);
        t.onCars(first === 'dio' ? on : gone);
        expect(has(), 'between the two messages').toBe(1);
        t.onCars(first === 'dio' ? gone : on);
        expect(has(), 'after both').toBe(1);
        expect(t.areas.get('dio')!.view!.cars.has(77)).toBe(true);
        joined.views = views();
        expect(joined.cars.has(77)).toBe(true);
    });

    it('a car gone at the hand-over that no other town takes on is gone a moment later; one gone elsewhere at once', async () => {
        const { t, at } = setup();
        await t.load('', () => Promise.resolve({ default: graphs['']! }));
        t.follow(X + 20, Z + 100);
        await tick();
        const a = t.areas.get('')!.view!;
        t.onCars(encodeCars(10_000, [seg(5, into, ga.paths[into]!.len - 2, 10_000), seg(6, into, 20, 10_000)], [], ''));
        at(10_100);
        t.onCars(encodeCars(10_100, [], [5, 6], ''));
        expect(a.cars.has(5)).toBe(true);
        expect(a.cars.has(6)).toBe(false);
        at(10_100 + HANDOVER_WAIT + 1);
        t.follow(X + 20, Z + 100);
        expect(a.cars.has(5)).toBe(false);
    });
});

describe('the southern links: Älmhult - Killeberg - Osby', () => {
    // the real links' places, each town a small graph of its own
    const real = [{ a: '', b: 'killeberg', node: 'link:ak', x: -609.53, z: 4741.56, length: 3390 }, { a: 'killeberg', b: 'osby', node: 'link:ko', x: -4507.08, z: 12501.08, length: 5495 }];
    const tiny = (x: number, z: number): RoadsJson => road('T', z, z - 100);
    const roads: Record<string, RoadsJson> = { '': graphs['']!, killeberg: tiny(-2500, 8400), osby: tiny(-8000, 18000) };
    const loads: string[] = [];
    const roadsOf = (k: string): RoadsLoader | undefined => (k === 'killeberg' || k === 'osby') ? () => { loads.push(k); return Promise.resolve({ default: roads[k]! }); } : undefined;
    const where = (t: TrafficAreas) => `${t.area || 'almhult'} + [${t.linked.join(',')}] loaded [${[...t.areas.keys()].map((k) => k || 'almhult').sort().join(',')}]`;

    it('near a hand-over both its towns\' cars are drawn, whichever town the player counts as in, and let go farther off', async () => {
        const t = new TrafficAreas(towns, roadsOf, (k) => buildGraph(roads[k]!).hash, () => 10_000, () => {}, real, () => {});
        await t.load('', () => Promise.resolve({ default: roads['']! }));
        const at = async (x: number, z: number) => { t.follow(x, z); await tick(); return where(t); };
        expect(await at(0, 0)).toBe('almhult + [] loaded [almhult]');
        // at Älmhult-Killeberg's hand-over: Killeberg's graph comes too
        expect(await at(-600, 4700)).toBe('almhult + [killeberg] loaded [almhult,killeberg]');
        // in Killeberg: its own; no hand-over within reach
        expect(await at(-2500, 8400)).toBe('killeberg + [] loaded [almhult,killeberg]');
        // at Killeberg-Osby's hand-over, 3 km from either town: both, the player counted as in Älmhult (nearTown)
        expect(await at(-4500, 12500)).toBe('almhult + [killeberg,osby] loaded [almhult,killeberg,osby]');
        // in Osby, and back home: the others are let go (they have no cars left)
        expect(await at(-8000, 18000)).toBe('osby + [] loaded [almhult,osby]');
        expect(await at(0, 0)).toBe('almhult + [] loaded [almhult]');
        // and a graph is never fetched farther off than the town's own reach or a hand-over's
        expect(loads).toEqual(['killeberg', 'osby']);
    });
});

describe('Diö - Liatorp: two roads, a hand-over on each', () => {
    const real = [{ a: 'dio', b: 'liatorp', node: 'link:dl', x: 6729.18, z: -11260, length: 2379 }, { a: 'dio', b: 'liatorp', node: 'link:dl2', x: 7107.89, z: -11146.44, length: 1659 }];
    const roads: Record<string, RoadsJson> = { '': graphs['']!, dio: road('D', -9100, -9200), liatorp: road('L', -12400, -12500) };
    const roadsOf = (k: string): RoadsLoader | undefined => (k === 'dio' || k === 'liatorp') ? () => Promise.resolve({ default: roads[k]! }) : undefined;

    it('between the two, both towns\' cars are drawn; in either town only its own', async () => {
        const t = new TrafficAreas(towns, roadsOf, (k) => buildGraph(roads[k]!).hash, () => 10_000, () => {}, real, () => {});
        await t.load('', () => Promise.resolve({ default: roads['']! }));
        const at = async (x: number, z: number) => { t.follow(x, z); await tick(); return `${t.area || 'almhult'} + [${t.linked.join(',')}]`; };
        expect(await at(4760, -9160)).toBe('dio + []');
        expect(await at(6729, -11260)).toBe('dio + [liatorp]');
        expect(await at(7108, -11146)).toBe('dio + [liatorp]');
        expect(await at(7300, -11800)).toBe('liatorp + [dio]');
        expect(await at(7920, -12490), 'kept to LINK_FAR').toBe('liatorp + [dio]');
        expect(await at(8500, -13800)).toBe('liatorp + []');
    });
});

describe('a fetch that fails (a phone losing signal for a moment)', () => {
    it('the links file: the next load fetches it again, then all share the one that came', async () => {
        let calls = 0, fail = true;
        const load = keptUnlessFailed(() => { calls++; return fail ? Promise.reject(new Error('offline')) : Promise.resolve(file); });
        await expect(load()).rejects.toThrow('offline');
        fail = false;
        await expect(load()).resolves.toBe(file);
        await load();
        expect(calls).toBe(2);
    });

    it('Älmhult\'s graph: fetched again after RETRY_AFTER, and the cars told meanwhile are drawn once it comes', async () => {
        let now = 10_000, fail = true, calls = 0;
        const warn = console.warn;
        console.warn = () => {};
        const almhult: RoadsLoader = () => { calls++; return fail ? Promise.reject(new Error('offline')) : Promise.resolve({ default: graphs['']! }); };
        const t = new TrafficAreas(towns, (k) => (k === '' ? almhult : undefined), () => ga.hash, () => now, () => {}, file.links);
        await t.load('', almhult);
        expect(t.areas.get('')!.graph).toBe(null);
        t.onCars(encodeCars(10_000, [seg(5, into, 10, 10_000)], [], ''));
        fail = false;
        t.follow(X, Z + 900);
        await tick();
        expect(calls, 'not before its time').toBe(1);
        now += RETRY_AFTER;
        t.follow(X, Z + 900);
        await tick();
        console.warn = warn;
        expect(calls).toBe(2);
        expect(t.areas.get('')!.view!.cars.has(5)).toBe(true);
    });
});
