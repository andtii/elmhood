// The ballast between two tracks near a tile's edge: it lies over the ground of the tile it is in, though its track is in the next one.
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Mesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { trianglesAt } from '../ground/trianglesAt.ts';
import { buildRailTile } from './trackMesh.ts';

const tile = (id: string) => JSON.parse(readFileSync(`../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile;
/** How high tile `t`'s ballast is at a place; -Infinity where it has none. */
const ballastOf = (t: GenTile) => {
    const all: Mesh[] = [];
    buildRailTile(t)!.object.traverse((q) => { if (q.name === 'ballast') all.push(q as Mesh); });
    const g = all[0]!.geometry, p = g.getAttribute('position').array, idx = g.index!.array, at = trianglesAt(p, idx);
    return (x: number, z: number) => Math.max(-Infinity, ...at(x, z).map((k) => {
        const [a, b, c] = [idx[k]! * 3, idx[k + 1]! * 3, idx[k + 2]! * 3], d = (p[b + 2]! - p[c + 2]!) * (p[a]! - p[c]!) + (p[c]! - p[b]!) * (p[a + 2]! - p[c + 2]!);
        const u = ((p[b + 2]! - p[c + 2]!) * (x - p[c]!) + (p[c]! - p[b]!) * (z - p[c + 2]!)) / d, v = ((p[c + 2]! - p[a + 2]!) * (x - p[c]!) + (p[a]! - p[c]!) * (z - p[c + 2]!)) / d;
        return u >= 0 && v >= 0 && u + v <= 1 ? u * p[a + 1]! + v * p[b + 1]! + (1 - u - v) * p[c + 1]! : -Infinity;
    }));
};

it('no grass comes up between two tracks at the station, where they go from one tile into the next', () => {
    const tiles = ['+0_+0', '-1_+0'].map(tile), high = tiles.map(ballastOf), bare: string[] = [];
    // (from w816860635 over to w300708707: 9.7 m)
    for (let z = -70; z <= -46; z += 0.5) for (let off = -4.8; off <= 4.8; off += 0.4) {
        const x = 3.95 - (z + 56) * 0.177 + off, over = Math.max(...high.map((h) => h(x, z))) - sampleGrid(tiles[x >= 0 ? 0 : 1]!.terrain[0]!, x, z);
        // (under half a centimetre is a fold of the ground at a shoulder's edge, which is capped: bedRow's FOLD)
        if (!(over > -0.005)) bare.push(`${x.toFixed(1)}, ${z}: ${over.toFixed(2)}`);
    }
    expect(bare).toEqual([]);
});
