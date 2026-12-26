// The town's houses and trees as things to keep clear of, for the tests of what flies over it (flight.test.ts, company.test.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { placeTrees } from '../world/nature/placement.ts';

export type Tall = { x: number; z: number; top: number; r: number; what: string };
/** In the tiles so many from the middle each way. */
export function tallThings(within = 5): Tall[] {
    const dir = resolve(process.cwd(), '../../town/tiles'), tall: Tall[] = [];
    for (const id of readdirSync(dir)) {
        const [tx, ty] = id.split('_').map(Number);
        if (Math.abs(tx!) > within || Math.abs(ty!) > within) continue;
        const t = JSON.parse(readFileSync(resolve(dir, id, 'tile.gen.json'), 'utf8')) as GenTile;
        // (6 m for a house's roof and chimney; a shed has only its own low roof)
        for (const b of t.buildings) for (const [x, z] of b.footprint) tall.push({ x, z, top: b.base + b.height + (b.kind === 'shed' ? b.roof.height + 1 : 6), r: 2, what: b.id });
        for (const q of placeTrees(t)) tall.push({ x: q.x, z: q.z, top: q.y + 22, r: 3, what: 'a tree' });
    }
    return tall;
}
