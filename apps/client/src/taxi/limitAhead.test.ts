import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { buildGraph, type Graph, type RoadsJson } from '@elmhood/traffic';
import { TOWN } from './ahead.ts';
import { bendSpeed, mostAhead } from './limitAhead.ts';

const lane = (speed: number, xs: number[], zs: number[], next: number[]) => {
    const cum = [0];
    for (let i = 1; i < xs.length; i++) cum.push(cum[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!));
    return { speed, xs, zs, cum, len: cum.at(-1)!, next };
};
const graph = (...paths: ReturnType<typeof lane>[]) => ({ paths }) as unknown as Graph;
const V80 = 80 / 3.6, V60 = 60 / 3.6;

it('comes down to a lower limit before its sign, and only near it', () => {
    const g = graph(lane(V80, [0, 400], [0, 0], [1]), lane(V60, [400, 800], [0, 0], []));
    expect(mostAhead(g, 0, 0)).toBeGreaterThan(V80);
    expect(mostAhead(g, 0, 399.9)).toBeCloseTo(V60, 1);
    expect(mostAhead(g, 0, 370)).toBeGreaterThan(V60);
    expect(mostAhead(g, 0, 370)).toBeLessThan(V80);
});
it('never says less than 50: that is the driver\'s own', () => {
    const g = graph(lane(V80, [0, 100], [0, 0], [1]), lane(5, [100, 110], [0, 0], []));
    expect(mostAhead(g, 0, 99)).toBe(TOWN);
});
it('where the way parts it goes by the quickest', () => {
    const g = graph(lane(V80, [0, 100], [0, 0], [1, 2]), lane(5, [100, 100], [0, 10], []), lane(V80, [100, 500], [0, 0], []));
    expect(mostAhead(g, 0, 95)).toBeGreaterThan(V80);
});
it('slower before a bend than on a straight', () => {
    expect(bendSpeed([0, 15, 15], [0, 0, 15], 1)).toBeLessThan(TOWN);
    expect(bendSpeed([0, 50, 100], [0, 0, 0], 1)).toBeGreaterThan(50);
    const g = graph(lane(V80, [0, 200, 215, 215, 400], [0, 0, 6, 30, 200], []));
    expect(mostAhead(g, 0, 190)).toBeLessThan(V80);
});
it('lets the roads that allow 80 be driven at 80 most of the way', () => {
    const g = buildGraph(JSON.parse(readFileSync(resolve(process.cwd(), '../../town/roads.gen.json'), 'utf8')) as RoadsJson);
    let all = 0, full = 0;
    g.paths.forEach((p, i) => {
        if (p.conn || p.speed < V80 - 0.1) return;
        for (let s = 0; s < p.len; s += 10) { all++; if (mostAhead(g, i, s) >= p.speed - 0.5) full++; }
    });
    console.log(all, 'places,', (100 * full / all).toFixed(0), '% at the limit');
    expect(all).toBeGreaterThan(100);
    expect(full / all).toBeGreaterThan(0.6);
});
