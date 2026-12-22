import { test } from 'node:test';
import assert from 'node:assert/strict';
import { islands, leftovers, slivers, type GapInput } from './gaps.ts';

type XZ = [number, number];
const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const area = (...b: [number, number, number, number]) => ({ outer: box(...b), holes: [] });
// a living street along +x, 6 m wide; a car park 4 m beside it; paving at both ends: 20 x 4 m left over
const street = { id: 'w1:0', drivable: true, kind: 'living_street', surface: 'paving_stones', width: 6, pts: [[-30, 0], [60, 0]] as XZ[] };
const town = (over: Partial<GapInput> = {}): GapInput => ({
    edges: [street], buildings: [], builtUp: [area(-200, -200, 200, 200)], keep: [], parking: [area(-5, 7, 25, 25)],
    paved: [{ ring: box(-5, 2, 0, 8), road: 'w1:0', level: 'road' }, { ring: box(20, 2, 25, 8), road: 'w1:0', level: 'road' }],
    shops: [[0, -10], [5, -10], [10, -10], [15, -10], [20, -10]], trees: [], lines: [], fences: [], left: [], ...over,
});

test('a piece shut in between a street, paving and a car park becomes what lies along most of it', () => {
    const [g, ...more] = leftovers(town());
    assert.equal(more.length, 0);
    assert.equal(g!.m2, 80);
    assert.equal(g!.level, 'road');
    assert.equal(g!.road, 'w1:0');
    const xs = g!.ring.map((p) => p[0]), zs = g!.ring.map((p) => p[1]);
    assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 20 && Math.min(...zs) < 3 && Math.max(...zs) > 7, 'in under its neighbours all round');
});

test('beside a paved street it is paved, however long the car park is; beside asphalt the longest edge decides', () => {
    const parking = [{ outer: [[-5, 3], [25, 3], [25, 25], [-5, 25]] as XZ[], holes: [box(0, 2, 20, 9)] }];   // round three sides
    const of = (surface: string) => leftovers(town({ paved: [], parking, edges: [{ ...street, surface }] })).map((g) => [g.road, g.level]);
    assert.deepEqual(of('paving_stones'), [['w1:0', 'road']]);
    assert.deepEqual(of('asphalt'), [['', 'road']]);
});

test('it stays as it is', () => {
    const stays: Record<string, Partial<GapInput>> = {
        'outside the middle': { shops: [[0, -10], [5, -10], [10, -10], [15, -10]] },
        'open to the land round it': { paved: [] },
        'a mapped lawn': { keep: [area(0, 3, 20, 7)] },
        'beside a mapped lawn': { keep: [area(0, 5, 20, 7)] },
        'a tree in it': { trees: [[10, 5]] },
        'a hedge in it': { lines: [[[2, 6], [18, 6]]] },
        'a fence through it': { fences: [[[10, 2], [10, 7]]] },
        'something placed there by hand': { left: [[10, 5]] },
        'a house that keeps its garden': { buildings: [{ footprint: box(5, 5, 10, 9), town: false }] },
        'too large': { parking: [area(-5, 12, 25, 25)], paved: [{ ring: box(-5, 2, 0, 13), road: 'w1:0', level: 'road' }, { ring: box(20, 2, 25, 13), road: 'w1:0', level: 'road' }] },
        'a gravel path beside it': { edges: [street, { id: 'w2:0', drivable: false, kind: 'footway', surface: 'gravel', width: 2, pts: [[10, 2], [10, 8]] }] },
    };
    for (const [why, over] of Object.entries(stays)) assert.deepEqual(leftovers(town(over)), [], why);
});

test("a car park's own fence round it doesn't keep the piece beside it", () => {
    assert.equal(leftovers(town({ fences: [[[-4, 6.5], [24, 6.5]]] })).length, 1);
});

test('a yard mostly between walls stays; a shop along one side of it does not matter', () => {
    const shop = (z0: number, z1: number) => ({ footprint: box(-5, z0, 25, z1), town: true });
    assert.equal(leftovers(town({ parking: [], buildings: [shop(7, 15)] })).length, 1);
    const walls = [{ footprint: box(-5, 7, 25, 15), town: true }, { footprint: box(-5, 3, 25, 3.5), town: true }];
    assert.equal(leftovers(town({ parking: [], buildings: walls })).length, 0);
});

// a pavement's paving with a hole of 3 x 3 m in it, no shops anywhere near
const slab = (over: Partial<GapInput> = {}): GapInput => town({
    edges: [], parking: [], shops: [],
    paved: [{ ring: box(10, 10, 20, 13), road: 'w1:0', level: 'pavement' }, { ring: box(10, 16, 20, 20), road: 'w1:0', level: 'pavement' }, { ring: box(10, 13, 13, 16), road: 'w1:0', level: 'pavement' }, { ring: box(16, 13, 20, 16), road: 'w1:0', level: 'pavement' }], ...over,
});
test('outside the middle a scrap of grass in the midst of one surface is paved as it', () => {
    assert.deepEqual(slivers(slab()).map((g) => [g.id, g.road, g.level, g.m2]), [['scrap:0_0:0', 'w1:0', 'pavement', 9]]);
});
test('a verge between two surfaces, an island, a front garden and the country keep their grass', () => {
    const p = slab().paved, stays: Record<string, Partial<GapInput>> = {
        'asphalt along one side': { paved: p.slice(0, 3), parking: [area(16, 13, 20, 16)] },
        'too large': { paved: [{ ...p[0]!, ring: box(10, 10, 20, 11) }, { ...p[1]!, ring: box(10, 17, 20, 20) }, { ...p[2]!, ring: box(10, 11, 13, 17) }, { ...p[3]!, ring: box(16, 11, 20, 17) }] },
        'beside a house with a garden': { buildings: [{ footprint: box(15, 13, 20, 16), town: false }] },
        'no built-up land': { builtUp: [] },
    };
    for (const [why, over] of Object.entries(stays)) assert.deepEqual(slivers(slab(over)), [], why);
});
test('a scrap at the fringe of a middle, where shops stand near that are of no middle themselves, is paved like one outside', () => {
    // the piece has five shops within 100 m, but the outermost of them has not
    const fringe: XZ[] = [[-60, -10], [-55, -10], [-50, -10], [-45, -10], [100, -10]], small = { parking: [area(-5, 5, 25, 25)] };
    assert.deepEqual([leftovers(town({ ...small, shops: fringe })).length, slivers(town({ ...small, shops: fringe, paved: [{ ring: box(-5, 2, 0, 8), road: 'w1:0', level: 'road' }, { ring: box(5, 2, 25, 8), road: 'w1:0', level: 'road' }] })).length], [0, 1]);
});

test('a scrap by a street of stone is paved, whatever else it lies beside: such a street has no verges', () => {
    const of = (surface: string) => slivers(town({ shops: [], edges: [{ ...street, surface }], parking: [area(-5, 5, 25, 25)], paved: [{ ring: box(-5, 2, 0, 8), level: 'pavement' }, { ring: box(5, 2, 25, 8), level: 'pavement' }] })).length;
    assert.deepEqual([of('paving_stones'), of('asphalt')], [1, 0]);
});

test('a scrap is the same whichever tiles are built, and there only for those near it', () => {
    assert.deepEqual(slivers(slab(), [{ tx: 0, ty: -1 }]), slivers(slab()));
    assert.deepEqual(slivers(slab(), [{ tx: 5, ty: 5 }]), []);
});

/** A turning loop 6 m wide round 14 x 14 m, on a works' land. */
const loop = (over: Partial<GapInput> = {}): GapInput => town({
    edges: [{ id: 'w3:0', drivable: true, kind: 'service', roundabout: true, surface: 'asphalt', width: 6, pts: [[90, 90], [110, 90], [110, 110], [90, 110], [90, 90]] as XZ[] }], parking: [], paved: [], shops: [], ...over,
});
const works = [area(50, 50, 150, 150)];

test('the middle of a roundabout or a turning loop on works land is a green island', () => {
    const [g, ...more] = islands(loop(), works, []);
    assert.equal(more.length, 0);
    assert.equal(g!.id, 'island:0_0:0');
    assert.ok(Math.abs(g!.m2 - 196) < 8, `${g!.m2} m2`);
    assert.equal(islands(loop({ trees: [[100, 100]] }), works, []).length, 1, 'with a tree on it too');
});

test('between the drives of a car park with only its drives in the map there are cars, not grass; at the end of a row there is', () => {
    const drives = loop().edges.map((e) => ({ ...e, roundabout: false }));
    assert.deepEqual(islands(loop({ edges: drives }), works, []), []);
    assert.equal(islands(loop({ edges: drives, parking: [area(93, 93, 107, 100)] }), works, []).length, 1);
});

test('the rim between a mapped lawn and the street round it is grass too', () => {
    const lawn = area(96, 96, 104, 104), [g, ...more] = islands(loop({ keep: [lawn] }), works, [lawn]);
    assert.equal(more.length, 0);
    assert.equal(g!.holes.length, 1);
    assert.ok(Math.abs(g!.m2 - (196 - 64)) < 8, `${g!.m2} m2`);
});

test('no island: other land, a house in it, a mapped lawn or gravel beside it, a place left as it is, a whole yard', () => {
    assert.deepEqual(islands(loop(), [area(300, 300, 400, 400)], []), []);
    const not: Record<string, Partial<GapInput>> = {
        'a hall': { buildings: [{ footprint: box(95, 95, 105, 105), town: true }] },
        'water': { keep: [area(95, 95, 105, 105)] },
        'gravel': { edges: loop().edges.map((e) => ({ ...e, surface: 'gravel' })) },
        'left': { left: [[100, 100]] },
        'too large': { edges: [{ ...loop().edges[0]!, pts: [[60, 60], [140, 60], [140, 140], [60, 140], [60, 60]] }] },
    };
    for (const [why, over] of Object.entries(not)) assert.deepEqual(islands(loop(over), works, []), [], why);
});
