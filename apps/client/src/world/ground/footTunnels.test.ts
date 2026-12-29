import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { isWood } from '../light/tileColour.ts';
import { footTunnels } from './footTunnels.ts';

const read = (id: string) => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8')) as GenTile;

it('a foot tunnel is as wide as the ways down to it, and what has none is left alone', () => {
    const road = (edge: string, width: number, pts: [number, number][], o: object) => ({ edge, kind: 'path', width, lanes: 0, pts, ...o }) as unknown as GenTile['roads'][number];
    const h = [1, 1], list = [road('a:0', 1.5, [[0, 0], [10, 0]], { h }), road('b:0', 1, [[10, 0], [20, 0]], { h, tunnel: true }), road('c:0', 2, [[20, 0], [30, 0]], { h }), road('d:0', 1, [[30, 0], [40, 0]], {})];
    expect(footTunnels(list).map((r) => r.width)).toEqual([2, 2, 2, 1]);
    const plain = [list[0]!, list[3]!];
    expect(footTunnels(plain)).toBe(plain);
});

it('Strandtunneln is one way all along, and nothing of the wood grows in it', () => {
    const t = read('+2_+9'), roads = footTunnels(t.roads), ways = roads.filter((r) => ['w94999693:2', 'w179320007:0', 'w179320030:0'].includes(r.edge));
    expect(ways.length).toBe(5); expect(new Set(ways.map((r) => r.width))).toEqual(new Set([2.5]));
    for (const r of ways) for (const [x, z] of r.pts) if (!r.tunnel) expect(isWood({ ...t, roads }, x, z)).toBe(false);
    expect(isWood({ ...t, roads }, 597, -2399)).toBe(true);
});
