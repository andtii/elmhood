// From inside a house no tag hangs over its own places: every room one can walk into, with the town's
// real places (a pub's cellar runs out past its street door, where "behind the wall" doesn't tell).
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { TownPlace } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import town from '../../../../town/places.gen.json';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { hallsByTile } from '../hall/found.ts';
import { inHouse, lookedAt } from './fronts.ts';

const list = town.places as unknown as TownPlace[];
const tiles = new Map<string, GenTile>();
function tile(id: string): GenTile {
    let t = tiles.get(id);
    if (!t) tiles.set(id, t = JSON.parse(readFileSync(`${process.cwd()}/../../town/tiles/${id}/tile.gen.json`, 'utf8')) as GenTile);
    return t;
}

/** The places whose tag shows somewhere in a room, whichever way one looks. */
function seen(name: string, skip: boolean): string[] {
    const out = new Set<string>();
    for (const [id, halls] of hallsByTile) for (const h of halls(tile(id))) {
        if (h.name !== name) continue;
        const xs = h.floor.map((p) => p[0]), zs = h.floor.map((p) => p[1]);
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.7) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.7) {
            if (!inRing(h.floor, x, z)) continue;
            for (let a = 0; a < 6.28; a += 0.2) {
                const p = lookedAt(list, x, z, x, z, Math.sin(a), Math.cos(a), skip ? (q) => inHouse(q, x, z, tile(q.tile).buildings) : undefined);
                if (p) out.add(p.name);
            }
        }
    }
    return [...out].toSorted();
}

it('in a pub, its cellar or kommunhuset: no tag of a place in that house', () => {
    for (const room of ['Blackbird', 'Two Guys', 'Two Guys, källaren', 'Idéverkstan', 'Historiken']) {
        expect(seen(room, false).length, `${room}: nothing to leave out, the test says nothing`).toBeGreaterThan(0);
        expect(seen(room, true), room).toEqual([]);
    }
});

it('other houses seen through the windows keep theirs', () => {
    expect(seen('Vänthallen', true)).toContain('Älmhult Arts Center');
});
