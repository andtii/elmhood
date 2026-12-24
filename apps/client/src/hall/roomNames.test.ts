// A room (useRoom) finds the hall it is the inside of by name. One that names no hall is drawn only near its door, and vanishes round
// whoever walks on in: OakValley's did, for giving the hall's id.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import type { Hall } from './types.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const halls = import.meta.glob<{ halls(t: GenTile): Hall[] }>('../../../../town/tiles/*/halls.ts');
/** Each room in a tile's files: the tile, and the halls it says it is. */
const rooms = readdirSync(TILES, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx')).flatMap((f) => {
    const s = readFileSync(resolve(TILES, f), 'utf8');
    return [...s.matchAll(/useRoom\(\{\s*name: '([^']+)'(?:,\s*halls: \[([^\]]*)\])?/g)].map((m) => ({ tile: f.split(/[\\/]/)[0]!, names: m[2] ? [...m[2].matchAll(/'([^']+)'/g)].map((q) => q[1]!) : [m[1]!] }));
});

it('is the inside of a hall there is', async () => {
    expect(rooms.length).toBeGreaterThan(3);
    for (const { tile, names } of rooms) {
        const mod = await halls[`../../../../town/tiles/${tile}/halls.ts`]!();
        const there = mod.halls(JSON.parse(readFileSync(resolve(TILES, tile, 'tile.gen.json'), 'utf8')) as GenTile).map((h) => h.name);
        for (const n of names) expect(there, `tile ${tile}`).toContain(n);
    }
});
