// Where the rabbits are. Town rabbits live in small groups on lawns, parks and the grass between
// houses, nibbling and hopping a few metres on now and then. Deterministic per tile like the deer
// (see herds.ts): every client sees the same rabbits.
import { hashString } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../world/nature/rand.ts';
import { greenSpots } from './boars.ts';
import { buildHerd, inCentre, type Herd, type HerdOpts, type XZ } from './herds.ts';

const OPTS: HerdOpts = { clear: 2.5, spread: [0.8, 1.6], jitter: [0, 3], tries: 5, period: [22, 25], carParks: true };

export function makeRabbits(t: GenTile): Herd[] {
    const r = rng(hashString(`rabbit:${t.id}`));
    const pool: XZ[] = greenSpots(t);
    for (const [x, z, , hint] of t.trees) if (hint === 'g') pool.push([x, z]);   // garden lawns
    if (pool.length < 15) return [];
    const centre = inCentre(t.tx, t.ty);
    if (!centre && r() > 0.6) return [];
    const out: Herd[] = [];
    const n = 1 + (pool.length > 120 ? 1 : 0) + (pool.length > 400 && r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
        const adults = 1 + Math.floor(r() * 3);
        const young = r() < 0.4 ? 1 + Math.floor(r() * 3) : 0;
        const h = buildHerd(t, r, `${t.id}^${i}`, pool, pool, adults, young, OPTS, 0.65);
        if (h) out.push(h);
    }
    return out;
}
