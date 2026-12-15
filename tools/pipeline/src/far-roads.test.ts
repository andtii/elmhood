import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byBlock, farRoads, outsideTiles, simplify, type RoadLine } from './far-roads.ts';

const road = (pts: [number, number][], over: Partial<RoadLine> = {}): RoadLine => ({ way: 'w1', kind: 'tertiary', width: 6.5, lanes: 2, oneway: false, pts, ...over });

test('a road leaving a town is cut exactly at the edge of its last tile', () => {
    // tile +0_+0 is the town (x 0..250, z -250..0); the road runs east out of it
    const parts = outsideTiles([[100, -100], [600, -100]], (tx, ty) => tx === 0 && ty === 0);
    assert.equal(parts.length, 1);
    assert.deepEqual(parts[0]![0], [250, -100]);
    assert.deepEqual(parts[0]![parts[0]!.length - 1], [600, -100]);
    // through the town and out again: two parts, each from an edge
    const through = outsideTiles([[-200, -100], [400, -100]], (tx, ty) => tx === 0 && ty === 0);
    assert.equal(through.length, 2);
    assert.deepEqual(through[0]![through[0]!.length - 1], [0, -100]);
    assert.deepEqual(through[1]![0], [250, -100]);
    // all inside: nothing
    assert.equal(outsideTiles([[10, -10], [200, -200]], () => true).length, 0);
});

test('simplifying keeps the line within its tolerance and its ends', () => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 100; i++) pts.push([i, Math.sin(i / 10) * 0.1]);       // nearly straight
    const s = simplify(pts, 0.3);
    assert.deepEqual(s[0], pts[0]); assert.deepEqual(s[s.length - 1], pts[100]);
    assert.ok(s.length < 10);
    const bend: [number, number][] = [[0, 0], [50, 0], [50, 50]];
    assert.equal(simplify(bend, 0.3).length, 3);
});

test('a road over a far block edge is cut there, a part in each block', () => {
    const m = byBlock([[4900, -100], [5100, -100]]);
    assert.deepEqual([...m.keys()].sort(), ['0_0', '1_0']);
    assert.deepEqual(m.get('0_0')![0]!.at(-1), [5000, -100]);
    assert.deepEqual(m.get('1_0')![0]![0], [5000, -100]);
});

test('the towns\' graphs win over the region\'s for a way; tunnels and paths are left out; same bytes every time', () => {
    const towns = [road([[300, -100], [400, -100]], { way: 'w7', width: 7 })];
    const region = [
        road([[300, -100], [700, -100]], { way: 'w7', width: 5 }),                  // the same way: the town's is kept
        road([[300, -300], [700, -300]], { way: 'w8', kind: 'track', surface: 'gravel' }),
        road([[300, -400], [700, -400]], { way: 'w9', tunnel: true }),
        road([[300, -500], [700, -500]], { way: 'w10', kind: 'footway' }),
    ];
    const a = farRoads(towns, region, () => false), b = farRoads(towns, region, () => false);
    assert.equal(JSON.stringify([...a]), JSON.stringify([...b]));
    const list = a.get('0_0')!;
    assert.equal(list.length, 2);
    assert.equal(list.find((r) => r.k === 'tertiary')!.w, 7);
    assert.equal(list.find((r) => r.k === 'track')!.g, 1);
});

test('a way two graphs cut at different junctions is drawn once, all of it', () => {
    const p: [number, number][] = [[1000, -100], [1100, -100], [1200, -150], [1300, -100], [1400, -100]];
    // the first knows a street at the third point, the second one at the fourth, the third none (and goes backwards)
    const first = [road(p.slice(0, 3)), road(p.slice(2, 4))], second = [road(p.slice(0, 4)), road(p.slice(3))], third = [road([...p].reverse())];
    const metres = (list: { p: number[] }[]) => list.reduce((s, r) => { for (let i = 2; i < r.p.length; i += 2) s += Math.hypot(r.p[i]! - r.p[i - 2]!, r.p[i + 1]! - r.p[i - 1]!) / 10; return s; }, 0);
    const all = metres(farRoads([], [road(p)], () => false).get('0_0')!);
    for (const graphs of [[...first, ...second, ...third], [...third, ...first], [...second, ...first]]) {
        assert.ok(Math.abs(metres(farRoads([], graphs, () => false).get('0_0')!) - all) < 0.5);
        assert.ok(Math.abs(metres(farRoads(graphs, [], () => false).get('0_0')!) - all) < 0.5);
    }
    // another way between the same points is a road of its own
    assert.ok(Math.abs(metres(farRoads([], [road(p), road(p, { way: 'w2' })], () => false).get('0_0')!) - 2 * all) < 0.5);
});
