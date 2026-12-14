// The animals keep clear of what is placed in the town (placed.ts): in tile +0_+0, the event billboard's trailer.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { footprint, SOLIDS, SPOT } from '../events/place.ts';
import { buildHerd, makeHerds, obstaclesNear } from './herds.ts';
import { rng } from '../world/nature/rand.ts';
import { makeSounders } from './boars.ts';
import { makeRabbits } from './rabbits.ts';
import { placedRings, type XZ } from './placed.ts';

const tile = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+0_+0/tile.gen.json'), 'utf8')) as GenTile;
const trailer = SOLIDS.map((b) => footprint(b));

function inside(f: XZ[], [x, z]: XZ) {
    let c = false;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) if ((f[i]![1] > z) !== (f[j]![1] > z) && x < ((f[j]![0] - f[i]![0]) * (z - f[i]![1])) / (f[j]![1] - f[i]![1]) + f[i]![0]) c = !c;
    return c;
}
/** Does the straight walk a-b touch footprint f? */
function crosses(f: XZ[], a: XZ, b: XZ) {
    if (inside(f, a) || inside(f, b)) return true;
    const side = (o: XZ, p: XZ, q: XZ) => Math.sign((p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]));
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
        const c = f[j]!, d = f[i]!;
        if (side(c, d, a) !== side(c, d, b) && side(a, b, c) !== side(a, b, d)) return true;
    }
    return false;
}

describe('what is placed in the town', () => {
    it('holds the event billboard before any herd is made', () => {
        expect(placedRings().length).toBe(SOLIDS.length);
        // and the wall check finds a walk straight through it
        const walls = obstaclesNear(tile, [SPOT.x, SPOT.z], 30);
        expect(walls.inside([SPOT.x, SPOT.z])).toBe(true);
        expect(walls.clearance([SPOT.x - 15, SPOT.z], [SPOT.x + 15, SPOT.z])).toBe(0);
    });

    it('in tile +0_+0 no herd stands in the billboard or walks straight through it', () => {
        const herds = [...makeHerds(tile), ...makeSounders(tile), ...makeRabbits(tile)];
        // (some of them live by the square: the test would say nothing otherwise)
        const near = herds.filter((h) => h.spots.some(([x, z]) => Math.hypot(x - SPOT.x, z - SPOT.z) < 80));
        expect(near.length).toBeGreaterThan(0);
        for (const h of herds) {
            for (const p of h.spots) for (const f of trailer) expect(inside(f, p), `${h.id} stands in the billboard at ${p}`).toBe(false);
            for (let i = 0; i < h.spots.length; i++) for (let k = i + 1; k < h.spots.length; k++) {
                for (const f of trailer) expect(crosses(f, h.spots[i]!, h.spots[k]!), `${h.id} walks through the billboard`).toBe(false);
            }
        }
    });

    it('a herd offered spots on both sides of it never has both (it would walk through)', () => {
        // the trailer's long side runs east-west: spots north and south of it, a few metres off
        const pool: XZ[] = [];
        for (let dx = -4; dx <= 4; dx += 2) pool.push([SPOT.x + dx, SPOT.z - 9], [SPOT.x + dx, SPOT.z + 9]);
        let both = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const h = buildHerd(tile, rng(seed), `t${seed}`, pool, [[SPOT.x, SPOT.z]], 2, 0, { clear: 1.5, spread: [0.8, 0.7], jitter: [0, 1], tries: 8, period: [40, 40] });
            if (!h) continue;
            for (let i = 0; i < h.spots.length; i++) for (let k = i + 1; k < h.spots.length; k++) for (const f of trailer) {
                if (crosses(f, h.spots[i]!, h.spots[k]!)) both++;
            }
        }
        expect(both).toBe(0);
    });
});
