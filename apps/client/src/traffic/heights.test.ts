// The road under a car, all over the kommun: no step where it goes from one road over to the next (#842).
import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildGraph, type Graph, type Path } from '@elmhood/traffic';
import type { GenTile } from '@elmhood/town-kit';
import { tileData } from '../world/tileIndex.ts';
import { registerTerrain } from '../world/terrain.ts';
import { heightOn } from './heights.ts';
import { onRoad } from './joined.ts';

const TOWN = resolve(process.cwd(), '../../town');
const read = (f: string) => JSON.parse(readFileSync(`${TOWN}/${f}`, 'utf8'));
const graphs: { name: string; g: Graph }[] = [];

beforeAll(() => {
    for (const id of readdirSync(`${TOWN}/tiles`)) if (existsSync(`${TOWN}/tiles/${id}/tile.gen.json`)) {
        const t = read(`tiles/${id}/tile.gen.json`) as GenTile;
        tileData.set(id, t); registerTerrain(t);
    }
    graphs.push({ name: 'almhult', g: buildGraph(read('roads.gen.json')) });
    for (const a of readdirSync(`${TOWN}/areas`)) if (existsSync(`${TOWN}/areas/${a}/roads.gen.json`)) graphs.push({ name: a, g: buildGraph(read(`areas/${a}/roads.gen.json`)) });
}, 60000);

function at(p: Path, s: number): [number, number] {
    let i = 1;
    while (i < p.cum.length - 1 && p.cum[i]! < s) i++;
    const k = (s - p.cum[i - 1]!) / (p.cum[i]! - p.cum[i - 1]! || 1);
    return [p.xs[i - 1]! + (p.xs[i]! - p.xs[i - 1]!) * k, p.zs[i - 1]! + (p.zs[i]! - p.zs[i - 1]!) * k];
}

/** The ways over a node with a step of more than `most` metres at either end or on them. */
function steps(most: number, height: (g: Graph, i: number, s: number, x: number, z: number) => number | null): string[] {
    const bad: string[] = [];
    for (const { name, g } of graphs) g.paths.forEach((p, i) => {
        if (!p.conn || p.next[0] === undefined) return;
        const from = g.paths[p.from]!, to = g.paths[p.next[0]]!, n = Math.max(1, Math.ceil(p.len / 0.5));
        const a = at(from, from.len), b = at(to, 0), hs = [heightOn(onRoad(g, p.from, from.len), ...a)];
        for (let k = 0; k <= n; k++) hs.push(height(g, i, p.len * k / n, ...at(p, p.len * k / n)));
        hs.push(heightOn(onRoad(g, p.next[0], 0), ...b));
        if (hs.includes(null)) return;
        const step = Math.max(...hs.slice(1).map((h, k) => Math.abs(h! - hs[k]!)));
        if (step > most) bad.push(`${name} ${g.edgeIds[from.edge]} > ${g.edgeIds[to.edge]} at ${a.map(Math.round)}: ${step.toFixed(2)} m`);
    });
    return bad;
}

describe('the road under a car', () => {
    it('goes evenly from one road over to the next', () => {
        // but where the ground itself has a hollow under the road: over Danskatunneln, whose trench is in the terrain
        const hollow = /w24400203:6 > w260677136:0/;
        expect(steps(0.3, (g, i, s, x, z) => heightOn(onRoad(g, i, s), x, z)).filter((l) => !hollow.test(l))).toEqual([]);
    });
});
