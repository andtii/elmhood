// Where the wild boar are. A sounder (a sow or two with this year's young) roams the town's green
// areas (lawns, parks, the grass between houses), rooting in the turf, and moves on now and then.
// Deterministic per tile like the deer (see herds.ts): every client sees the same boar.
import type { GenTile } from '@elmhood/town-kit';
import { hashStr, rng } from '../world/nature/rand.ts';
import { buildHerd, type Herd, type HerdOpts, type XZ } from './herds.ts';

/** Green areas boar root in. */
const GREEN = new Set(['grass', 'park', 'village_green', 'meadow', 'recreation_ground']);
const MIN_AREA = 1500;    // m²: smaller lawns are someone's garden
const STEP = 7;           // metres between candidate spots inside a green area
const OPTS: HerdOpts = { clear: 4, spread: [1.2, 2], jitter: [0, 2.5], tries: 4, period: [55, 50] };

function inRing([x, z]: XZ, ring: XZ[]) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
}

function ringArea(ring: XZ[]) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    return Math.abs(a / 2);
}

/** Candidate spots on a grid inside the tile's larger green areas (and by its park trees). */
export function greenSpots(t: GenTile): XZ[] {
    const out: XZ[] = [];
    for (const a of t.areas) {
        if (!GREEN.has(a.kind) || ringArea(a.ring) < MIN_AREA) continue;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of a.ring) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
        // grid aligned to the world, so a lawn split across tiles gets the same points
        for (let x = Math.ceil(minX / STEP) * STEP; x <= maxX; x += STEP) {
            for (let z = Math.ceil(minZ / STEP) * STEP; z <= maxZ; z += STEP) {
                const p: XZ = [x, z];
                if (x < t.bounds.minX || x >= t.bounds.maxX || z < t.bounds.minZ || z > t.bounds.maxZ) continue;
                if (inRing(p, a.ring) && !(a.holes ?? []).some((h) => inRing(p, h))) out.push(p);
            }
        }
    }
    for (const [x, z, , hint] of t.trees) if (hint === 'p') out.push([x, z]);
    return out;
}

export function makeSounders(t: GenTile): Herd[] {
    const r = rng(hashStr(`boar:${t.id}`));
    const green = greenSpots(t);
    if (green.length < 25) return [];
    const centre = Math.abs(t.tx) <= 1 && Math.abs(t.ty) <= 1;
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
