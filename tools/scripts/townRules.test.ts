// The town audit's rules (townRules.ts), each on a small made-up place that has the fault and one that hasn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { BARE, Plan, Raster, along, cutPavements, doorFaults, endFaults, halfWay, hollows, joined, lineFaults, meantAlike, overPaths, overlapFaults, places, posOf, scraps, seen, standingFaults, streetFaults, stripGap, surfaceFlips, thingFaults, topOf, twins, type Edge, type Fault, type House, type Road } from './townRules.ts';
import type { Mesh } from '../../apps/client/src/world/triangles.ts';

const SURF = { asphalt: 0, slabs: 1, gravel: 2, setts: 7, grass: 6 }, T = '+0_+0', BOUNDS = { minX: 0, maxX: 60, minZ: 0, maxZ: 60 };
const kinds = (l: Fault[]) => l.map((f) => f.kind).sort();
/** A flat rectangle at height y. */
const rect = (x0: number, z0: number, x1: number, z1: number, y = 0): Mesh => ({ position: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], index: [0, 1, 2, 0, 2, 3] });
const square = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const road = (o: Partial<Road> = {}): Road => ({ edge: 'w1:0', kind: 'residential', width: 6, pts: [[0, 30], [60, 30]], surface: 'asphalt', sidewalk: 'none', ...o });
/** A place of 60 m with these surfaces, [mesh, what of], and roads. */
function place(laid: [Mesh, number][], roads: Road[] = [road()], houses: { footprint: XZ[] }[] = [], parking: { ring: XZ[] }[] = [], strips: { ring: XZ[]; road?: string }[] = []) {
    const r = new Raster(0, 0, 60);
    for (const [m, s] of laid) r.lay(m, [s, 0, s, 0, s, 0, s, 0], 2);
    return new Plan(r, roads, houses, (k) => k !== 'path' && k !== 'footway', () => false, parking, strips);
}
const WHOLE: [Mesh, number] = [rect(0, 27, 60, 33, 0.06), SURF.asphalt];

test('a raster shows the highest surface, and the ground where that is higher', () => {
    const r = new Raster(0, 0, 10);
    r.lay(rect(0, 0, 10, 10, 1), [2, 2, 2, 2], 1); r.lay(rect(0, 0, 5, 10, 2), [0, 0, 0, 0], 1); r.lay(rect(0, 0, 10, 10, 0), [7, 7, 7, 7], 1);
    assert.deepEqual([r.shows[r.at(2, 2)], r.shows[r.at(8, 2)], r.at(-1, 2)], [1, 3, -1]);
    r.grow((x) => (x > 5 ? 1.2 : 0), (_, z) => z > 5);
    assert.deepEqual([r.shows[r.at(8, 2)], r.shows[r.at(8, 8)], r.shows[r.at(2, 2)]], [BARE, 3, 1]);
});

test('a whole street has nothing wrong with it', () => assert.deepEqual(streetFaults(T, place([WHOLE]), SURF), []));

test('a hole in the asphalt, and the ground coming up through it, are found where they are', () => {
    const [hole] = streetFaults(T, place([[rect(0, 27, 20, 33), 0], [rect(24, 27, 60, 33), 0]]), SURF);
    assert.equal(hole!.kind, 'road-ground');
    assert.ok(Math.abs(hole!.x - 22) < 1 && Math.abs(hole!.z - 30) < 1 && Math.abs(hole!.size - 20) < 6);
    const p = place([WHOLE]);
    p.r.grow((x, z) => (Math.hypot(x - 40, z - 30) < 2 ? 0.5 : 0), () => false);
    assert.match(streetFaults(T, p, SURF)[0]!.what, /comes up through/);
});

test('stone spilling into an asphalt street is another surface; a car park\'s asphalt over a gravel road is neither', () => {
    const spill = streetFaults(T, place([WHOLE, [rect(20, 28, 30, 33, 0.07), SURF.slabs]]), SURF);
    assert.deepEqual(kinds(spill), ['road-other']);
    const lane = road({ kind: 'service', surface: 'gravel', width: 4 });
    const parked = place([[rect(0, 20, 60, 40), SURF.asphalt]], [lane], [], [{ ring: square(0, 20, 60, 40) }]);
    assert.deepEqual(streetFaults(T, parked, SURF), []);
    assert.deepEqual(kinds(streetFaults(T, place([[rect(0, 20, 60, 40), SURF.asphalt]], [lane]), SURF)), ['road-other']);
});

test('a lane of another surface begins at the edge of the street it comes to, not in the middle of it', () => {
    const lane = road({ edge: 'w2:0', name: 'Gränden', surface: 'sett', pts: [[30, 30], [30, 60]] }), through = [road({ pts: [[0, 30], [30, 30]] }), road({ edge: 'w1:1', pts: [[30, 30], [60, 30]] })];
    const from = (z: number) => place([WHOLE, [rect(27, z, 33, 60, 0.07), SURF.slabs]], [lane, ...through]);
    assert.deepEqual(streetFaults(T, from(33), SURF), []);
    assert.deepEqual(kinds(streetFaults(T, from(29), SURF)), ['road-other']);
    // but for a little of it, which is how the drawing rounds the crossing; the same patch down the street is one
    const bit = (x: number) => kinds(streetFaults(T, place([WHOLE, [rect(x, 28, x + 3, 32, 0.07), SURF.slabs], [rect(27, 33, 33, 60, 0.07), SURF.slabs]], [lane, ...through]), SURF)).filter((k) => k === 'road-other');
    assert.deepEqual([bit(28), bit(8)], [[], ['road-other']]);
    // where all that meet end there, whichever is laid whole
    const others = [road({ edge: 'w3:0', pts: [[0, 30], [30, 30]] }), road({ edge: 'w4:0', pts: [[30, 30], [60, 30]] })];
    for (const z of [30, 33]) assert.deepEqual(streetFaults(T, place([WHOLE, [rect(27, z, 33, 60, 0.07), SURF.slabs]], [lane, ...others]), SURF), [], String(z));
    // a street's own paving at its side, where a lane comes out through it
    const strip = (road?: string) => place([[rect(0, 27, 60, 37, 0.06), SURF.asphalt], [rect(27, 37, 33, 60), SURF.slabs]], [lane, ...through], [], [], [{ ring: square(0, 33, 60, 37), road }]);
    assert.deepEqual([kinds(streetFaults(T, strip('w1:0'), SURF)), kinds(streetFaults(T, strip(), SURF))], [[], ['road-other']]);
});

test('a seam in a stair of squares, not one that is straight, at any slant', () => {
    const gravel = road({ edge: 'w2:0', surface: 'gravel', pts: [[30, 30], [60, 30]] }), west = road({ pts: [[0, 30], [30, 30]] });
    const seams = (stone: [Mesh, number][]) => streetFaults(T, place([WHOLE, ...stone], [west, gravel]), SURF).filter((f) => f.kind === 'seam-steps');
    const [stair, more] = seams([0, 1, 2, 3, 4, 5].map((i): [Mesh, number] => [rect(28 + (i >> 1), 27 + i, 60, 28 + i, 0.07), SURF.gravel]));
    assert.ok(stair && !more && Math.abs(stair.x - 29) <= 1.5 && Math.abs(stair.z - 30) <= 3, JSON.stringify(stair));
    for (const lean of [0, 0.6, 1.5, 3, 6]) assert.deepEqual(seams([[{ position: [28, 0.07, 27, 60, 0.07, 27, 60, 0.07, 33, 28 + lean, 0.07, 33], index: [0, 1, 2, 0, 2, 3] }, SURF.gravel]]), [], String(lean));
});

test('grass in a pavement', () => {
    const both = road({ sidewalk: 'both' }), walks: [Mesh, number][] = [[rect(0, 33, 60, 35.5), SURF.slabs], [rect(0, 24.5, 30, 27), SURF.slabs], [rect(40, 24.5, 60, 27), SURF.slabs]];
    assert.deepEqual(kinds(streetFaults(T, place([WHOLE, ...walks], [both]), SURF)), ['pavement-ground']);
});

test('under a bridge or on a ramp the ground is nobody\'s fault; over a tunnel it is', () => {
    const other = (o: Partial<Road>) => road({ edge: 'w2:0', pts: [[30, 0], [30, 60]], ...o }), laid: [Mesh, number][] = [[rect(0, 27, 28, 33), 0], [rect(32, 27, 60, 33), 0]];
    assert.deepEqual(streetFaults(T, place(laid, [road(), other({ bridge: true })]), SURF), []);
    assert.deepEqual(kinds(streetFaults(T, place(laid, [road(), other({ tunnel: true })]), SURF)), ['road-ground']);
});

test('a scrap of grass is small, shut in, and mostly by street', () => {
    const frame = (w: number): [Mesh, number][] => [[rect(0, 0, 60, 20), 0], [rect(0, 20 + w, 60, 60), 0], [rect(0, 20, 20, 20 + w), 0], [rect(23, 20, 60, 20 + w), 0]];
    assert.deepEqual(scraps(T, place(frame(3), [])).map((f) => f.size), [9]);
    assert.deepEqual(scraps(T, place(frame(10), [])), []);
    assert.deepEqual(scraps(T, place([], [])), []);
    // a verge between slabs and asphalt, and the lawn beside a garden's own path, are none
    assert.deepEqual(scraps(T, place([...frame(3).slice(1), [frame(3)[0]![0], SURF.slabs]], [])), []);
    assert.deepEqual(scraps(T, place(frame(3), []), { garden: () => true }), []);
    assert.deepEqual(scraps(T, place(frame(3), []), { island: (x, z) => x > 20 && z > 20 }), [], 'an island in its own kerb');
    // nor one between a path and a pavement, both of slabs, nor the strip along a wall; a piece 3 m deep before a wall is one
    assert.deepEqual(scraps(T, place(frame(3), []), { walk: (_x, z) => z < 20 }), []);
    const by = (z: number) => scraps(T, place(frame(3), [], [{ footprint: square(20, z, 23, 23) }])).length;
    assert.deepEqual([by(21), by(22.5)], [0, 1]);
});

const edge = (id: string, from: string, to: string, pts: XZ[], o: Partial<Edge> = {}): Edge => ({ id, from, to, kind: 'residential', drivable: true, width: 6, pts, surface: 'asphalt', name: 'Gatan', ...o });
test('a stretch of a street laid otherwise than both its neighbours', () => {
    const street = (mid: string, last = 'asphalt') => [edge('a:0', 'n0', 'n1', [[0, 0], [50, 0]]), edge('b:0', 'n1', 'n2', [[50, 0], [80, 0]], { surface: mid }), edge('c:0', 'n2', 'n3', [[80, 0], [150, 0]], { surface: last })];
    const [f] = surfaceFlips(street('gravel'), () => T);
    assert.deepEqual([f!.kind, f!.x, f!.size], ['surface-flips', 65, 30]);
    assert.deepEqual(surfaceFlips(street('asphalt'), () => T), []);
    assert.deepEqual(surfaceFlips(street('gravel', 'gravel'), () => T), []);
});

test('a street that dips over a tunnel, not one that dips by itself', () => {
    const e = edge('a:0', 'n0', 'n1', [[0, 0], [100, 0]]), dip = (x: number) => 100 - 2 * Math.max(0, 1 - Math.abs(x - 50) / 6);
    const [f] = hollows([e], [{ pts: [[50, -30], [50, 30]] }], dip, () => T);
    assert.ok(f!.kind === 'tunnel-hollow' && f!.x === 50 && Math.abs(f!.size - 2) < 1e-9);
    assert.deepEqual(hollows([e], [], dip, () => T), []);
    // level round a bend, whatever the land beside it does
    const bend = edge('b:0', 'n0', 'n1', [[20, 0], [50, 0], [50, 30]]);
    assert.deepEqual(hollows([bend], [{ pts: [[50, -30], [50, 30]] }], (x, z) => (x > 53 || z < -3 ? 104 : 100), () => T), []);
    assert.deepEqual(hollows([{ ...e, h: [1, 1] }], [{ pts: [[50, -30], [50, 30]] }], dip, () => T), []);
});

test('a hedge on the track, in the roadway, or clear of both; a thing by its middle', () => {
    const p = place([WHOLE]), rails = [{ pts: [[10, 0], [10, 60]] as XZ[] }];
    assert.deepEqual(kinds(lineFaults(T, p, rails, [[5, 10], [15, 10]], 'a hedge')), ['on-track']);
    const [on] = lineFaults(T, p, [], [[30, 20], [30, 40]], 'a hedge');
    assert.ok(on!.kind === 'on-road' && Math.abs(on!.z - 30) < 1 && Math.abs(on!.size - 5) < 1.1);
    assert.deepEqual(lineFaults(T, p, rails, [[20, 20], [50, 20]], 'a hedge'), []);
    assert.deepEqual([[10.5, 5], [30, 30], [30, 45]].map((q) => kinds(thingFaults(T, p, rails, q as XZ, 0.3, 'a tree'))), [['on-track'], ['on-road'], []]);
});

test('a fence over a path, where it crosses', () => {
    const path = road({ kind: 'path', pts: [[0, 10], [60, 10]] });
    const [f] = overPaths(T, BOUNDS, [path], [[20, 0], [20, 20]], 'a fence');
    assert.deepEqual([f!.x, f!.z], [20, 10]);
    assert.deepEqual(overPaths(T, BOUNDS, [path], [[20, 0], [20, 9]], 'a fence'), []);
});

const house = (o: Partial<House> = {}): House => ({ id: 'w9', kind: 'house', footprint: square(10, 10, 20, 20), base: 101, ground: 100, ...o });
test('a building with air under it, one in the ground, and one that stands', () => {
    const at = (h: (x: number) => number) => kinds(standingFaults(T, house(), (x) => h(x), 0.6));
    assert.deepEqual(at((x) => (x > 15 ? 98 : 100)), ['floating']);
    assert.deepEqual(at((x) => (x > 15 ? 101.6 : 100)), ['sunk']);
    assert.deepEqual(at((x) => (x > 15 ? 101 : 100)), []);
    // one whose floor is laid by the ground in front may have its plot rise behind it, up to its windows
    assert.deepEqual([101.7, 101.95].map((h) => kinds(standingFaults(T, house({ foot: 0.2 }), (x) => (x > 15 ? h : 100), 0.6))), [[], ['sunk']]);
});

test('buildings in the roadway and in each other; not a roof on posts', () => {
    const over = (...h: House[]) => kinds(overlapFaults(T, place([WHOLE], undefined, h), h));
    assert.deepEqual(over(house({ footprint: square(10, 20, 20, 30) })), ['house-on-road']);
    // the drive that ends in a garage is its own, a street that does isn't, nor is a lane that goes by
    const gate = [house({ footprint: square(10, 25, 20, 35) })], into = (o: Partial<Road>) => kinds(overlapFaults(T, place([WHOLE], [road({ width: 4, ...o })], gate), gate));
    assert.deepEqual([into({ kind: 'service', pts: [[40, 30], [18, 30]] }), into({ pts: [[40, 30], [18, 30]] }), into({ kind: 'service', pts: [[40, 34], [2, 34]] })], [[], ['house-on-road'], ['house-on-road']]);
    assert.deepEqual(over(house(), house({ id: 'w8', footprint: square(17, 10, 25, 20) })), ['house-in-house']);
    // a garage built onto it, surveyed apart; and a narrow shed the map has twice
    assert.deepEqual(over(house(), house({ id: 'w8', footprint: square(19.2, 10, 25, 20) })), []);
    assert.deepEqual(over(house(), house({ id: 'w8', footprint: square(18, 18, 25, 25) })), [], 'only its corner');
    assert.deepEqual(over(house(), house({ id: 'w8', footprint: square(18.8, 10, 20, 20) })), ['house-in-house']);
    assert.deepEqual(over(house(), house({ id: 'w8', footprint: square(20, 10, 25, 20) })), []);
    assert.deepEqual(over(house({ kind: 'roof', footprint: square(10, 20, 20, 30) })), []);
});

test('doors: none, in the air, in the ground, into a wall, away from the street', () => {
    const d = { x: 15, z: 10, nx: 0, nz: -1 }, at = (o: object) => kinds(doorFaults(T, house(), [15, 15], d, { sill: 101, before: 101, ...o }));
    assert.deepEqual(kinds(doorFaults(T, house(), [15, 15], null, { sill: 0, before: 0 })), ['no-door']);
    assert.deepEqual([{}, { before: 100 }, { before: 102 }, { wall: 'a fence' }, { street: [15, 40] }, { street: [15, 0] }].map(at), [[], ['door-air'], ['door-buried'], ['door-wall'], ['door-away'], []]);
    // in the gable of a house close by its street: sideways, from the house's middle
    assert.deepEqual(kinds(doorFaults(T, house(), [15, 15], { x: 25, z: 15, nx: 1, nz: 0 }, { sill: 101, before: 101, street: [15, 8] })), []);
});

test('a path that stops short of the street, one that ends in nothing, one that comes to a door', () => {
    const street = edge('s:0', 'n0', 'n1', [[0, 0], [100, 0]]), path = (z: number) => edge('p:0', 'n2', 'n3', [[50, 60], [50, z]], { kind: 'path', drivable: false, width: 2, name: undefined });
    const ends = (z: number, goal = (_: XZ) => 100, wild = false) => endFaults([street, path(z)], { goal, wild: () => wild, known: (p) => p[1] > 2 && p[1] < 60, paved: () => false }, () => T);
    const [short] = ends(7);
    assert.ok(short!.kind === 'path-short' && Math.abs(short!.size - 4) < 1e-9);
    assert.deepEqual(kinds(ends(30)), ['path-nowhere']);
    assert.deepEqual([ends(30, undefined, true), ends(30, () => 1), ends(3.2)], [[], [], []]);
    // a stub that comes from the very street it ends beside
    const beside = (from: string) => endFaults([street, edge('p:0', from, 'n3', [[0, 0], [50, 7]], { kind: 'path', drivable: false, width: 2, name: undefined })], { goal: () => 100, wild: () => false, known: (p) => p[1] > 2, paved: () => false }, () => T);
    assert.deepEqual([kinds(beside('n9')), kinds(beside('n0'))], [['path-short'], []]);
    // drawn on from there, or a road that ends in a yard
    const nowhere = (e: Edge, more: object) => endFaults([e], { goal: () => 100, wild: () => false, known: (p) => p[1] > 2 && p[1] < 60, paved: () => false, ...more }, () => T).length;
    const alone = path(30);
    assert.equal(nowhere(alone, {}), 1);
    assert.equal(nowhere(alone, { led: () => true }), 0);
    assert.equal(nowhere(alone, { yard: () => true }), 1);
    assert.equal(nowhere({ ...alone, drivable: true }, { yard: () => true }), 0);
    // a nameless service road ends where it was laid to; a street, or one with a name, had somewhere to go
    const road = { ...alone, drivable: true, kind: 'service' };
    assert.deepEqual([nowhere(road, {}), nowhere(road, { goal: () => 20 }), nowhere({ ...road, name: 'Storgatan' }, {}), nowhere({ ...road, kind: 'residential' }, {})], [0, 0, 1, 1]);
    // a scrap of the map's, and a street's own corner beside it
    assert.equal(nowhere({ ...alone, pts: [[50, 31], [50, 30]] }, {}), 0);
    const corner = (name: string) => endFaults([edge('s:0', 'n0', 'n1', [[0, 0], [100, 0]], { name: 'Storgatan' }), edge('s:1', 'n4', 'n2', [[50, 12], [50, 7]], { name })], { goal: () => 100, wild: () => false, known: (p) => p[1] > 2 && p[1] < 10, paved: () => false }, () => T).length;
    assert.deepEqual([corner('Storgatan'), corner('Lillgatan')], [0, 1]);
});

test('how far a garden\'s path is from what it leads to', () => {
    const { r } = place([WHOLE]);
    assert.ok(Math.abs(stripGap(r, [30, 10], [30, 24], 1)! - 2.5) <= 0.5);
    assert.ok(Math.abs(stripGap(r, [30, 10], [30, 24], 3)! - 1.5) <= 0.5);
    assert.equal(stripGap(r, [30, 10], [30, 26.9], 1), 0);
    assert.equal(stripGap(r, [30, 20], [30, 12], 1), 10);
    assert.equal(stripGap(r, [30, 10], [30, 3], 1), null);
    // its own round end is no street
    const own = place([WHOLE, [rect(28.5, 10, 31.5, 25.5), SURF.gravel]]).r;
    assert.ok(stripGap(own, [30, 10], [30, 24], 3)! > 0.5);
});

test('small sums', () => {
    assert.equal(topOf(rect(0, 0, 4, 4, 2), 1, 1, 3), 2);
    assert.equal(topOf(rect(0, 0, 4, 4, 2), 1, 1, 1), -Infinity);
    assert.deepEqual(halfWay([[0, 0], [10, 0], [10, 10]]), [10, 0]);
    assert.equal(along(square(0, 0, 2, 2), 1).length, 8);
});

test('what is seen most: the bigger, the nearer, the more central; and one place once', () => {
    const f = (o: Partial<Fault> = {}): Fault => ({ kind: 'on-road', tile: T, x: 150, z: -150, size: 1, what: '', ...o });
    assert.ok(seen(f({ size: 4 }), 5) > seen(f(), 5) && seen(f(), 5) > seen(f(), 50) && seen(f(), 5) > seen(f({ x: 2000 }), 5));
    assert.deepEqual(joined([f(), f({ x: 151, size: 3 }), f({ kind: 'sunk' })], 5).map((q) => q.size), [3, 1]);
    assert.deepEqual(places([f(), f({ x: 155 }), f({ x: 170 })]).map((p) => p.length), [2, 1]);
});

test('the link stands before what it shows and looks at it', () => {
    assert.equal(posOf(100, 50), '?pos=100,60,0.00');
    const [x, z, yaw] = posOf(100, 50, [-1, 0]).slice(5).split(',').map(Number) as [number, number, number];
    assert.ok(Math.hypot(x - Math.sin(yaw) * 10 - 100, z - Math.cos(yaw) * 10 - 50) < 0.1);
});

test('homes are meant to be alike when both were seen, or both stand in rows', () => {
    const seen = { seen: true }, made = { seen: false }, row = (r: string) => ({ row: r, seen: false });
    assert.deepEqual([meantAlike(seen, seen), meantAlike(seen, made), meantAlike(made, made), meantAlike(row('a'), row('a')), meantAlike(row('a'), row('b')), meantAlike(row('a'), made)], [true, false, false, true, true, false]);
});

test('two houses alike are twins, but not far apart, nor in one row', () => {
    const h = (id: string, x: number, look: string, row = '') => ({ id, x, z: 10, tile: T, look, row });
    const find = (...l: ReturnType<typeof h>[]) => twins(l, 45, (a, b) => a.look === b.look, (a, b) => !!a.row && a.row === b.row).map((f) => [f.x, f.size]);
    assert.deepEqual(find(h('a', 0, 'red'), h('b', 30, 'red'), h('c', 40, 'white')), [[0, 15], [30, 15]]);
    assert.deepEqual(find(h('a', 0, 'red'), h('b', 50, 'red')), []);
    assert.deepEqual(find(h('a', 0, 'red', 'r'), h('b', 10, 'red', 'r')), []);
    assert.deepEqual(find(h('a', 44, 'red'), h('b', 46, 'red')).length, 2);   // over a cell's edge
});

test('a pavement that is in one tile and not in the next', () => {
    const r: Road = { edge: 'w1:0', kind: 'residential', width: 6, pts: [[-20, 0], [20, 0]], name: 'Gatan' }, at = (p: readonly [number, number]) => (p[0] < 0 ? 'a' : 'b');
    const two = (a: Partial<Road>, landA: boolean, b: Partial<Road>, landB: boolean) => cutPavements([{ tile: 'a', r: { ...r, ...a }, land: landA }, { tile: 'b', r: { ...r, ...b }, land: landB }], at);
    const [f] = two({}, true, {}, false);
    assert.equal(f!.kind, 'pavement-cut');
    assert.deepEqual([f!.x, f!.z], [0, 0]);
    assert.equal(two({}, true, {}, true).length, 0);
    assert.equal(two({}, true, { built: true }, false).length, 0);
    assert.equal(two({ sidewalk: 'left' }, true, { sidewalk: 'right' }, true).length, 1);
    assert.equal(two({}, true, { bridge: true }, false).length, 0);
});
