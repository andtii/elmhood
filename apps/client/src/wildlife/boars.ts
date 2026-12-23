// Where the wild boar are. A sounder (a sow or two with this year's young) roams the town's green
// areas (lawns, parks, the grass between houses), rooting in the turf, and moves on now and then.
// Deterministic per tile like the deer (see herds.ts): every client sees the same boar.
import { hashString } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../world/nature/rand.ts';
import { buildHerd, inCentre, type Herd, type HerdOpts, type XZ } from './herds.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

/** Green areas boar root in. */
const GREEN = new Set(['grass', 'park', 'village_green', 'meadow', 'recreation_ground']);
const MIN_AREA = 1500;    // m²: smaller lawns are someone's garden
const STEP = 7;           // metres between candidate spots inside a green area
const OPTS: HerdOpts = { clear: 4, spread: [1.2, 2], jitter: [0, 2.5], tries: 4, period: [55, 50] };

function ringArea(ring: XZ[]) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    return Math.abs(a / 2);
}

/** Candidate spots on a grid inside the tile's larger green areas (and by its park trees); another
 *  species may ask for other kinds of area, larger ones and no park trees (the moose: fields). */
export function greenSpots(t: GenTile, kinds: ReadonlySet<string> = GREEN, minArea = MIN_AREA, parkTrees = true, step = STEP): XZ[] {
    const out: XZ[] = [];
    for (const a of t.areas) {
        if (!kinds.has(a.kind) || ringArea(a.ring) < minArea) continue;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of a.ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
        // grid aligned to the world, so a lawn split across tiles gets the same points
        for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
            for (let z = Math.ceil(minZ / step) * step; z <= maxZ; z += step) {
                const p: XZ = [x, z];
                if (x < t.bounds.minX || x >= t.bounds.maxX || z < t.bounds.minZ || z > t.bounds.maxZ) continue;
                if (inRing(a.ring, p[0], p[1]) && !(a.holes ?? []).some((h) => inRing(h, p[0], p[1]))) out.push(p);
            }
        }
    }
    if (parkTrees) for (const [x, z, , hint] of t.trees) if (hint === 'p') out.push([x, z]);
    return out;
}

export function makeSounders(t: GenTile): Herd[] {
    const r = rng(hashString(`boar:${t.id}`));
    const green = greenSpots(t);
    if (green.length < 25) return [];
    const centre = inCentre(t.tx, t.ty);
    // always around the station, otherwise about every other tile with real green space
    if (!centre && r() > 0.5) return [];
    const out: Herd[] = [];
    const n = green.length > 400 && r() < 0.35 ? 2 : 1;
    for (let i = 0; i < n; i++) {
        const sows = r() < 0.7 ? 1 : 2;
        const young = r() < 0.15 ? 0 : 2 + Math.floor(r() * 4);
        const h = buildHerd(t, r, `${t.id}~${i}`, green, green, sows, young, OPTS, 0.5);
        if (h) out.push(h);
    }
    return out;
}
