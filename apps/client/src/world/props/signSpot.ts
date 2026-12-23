// Where a bus stop sign the map has stands (world/props/signs.ts draws it, buses/BusStops.tsx hangs
// the stop's name plate on it): where the map puts it, unless that is in a bench, as at Dihult in
// Diö, where the map's sign and bench are 0.3 m apart: then beside the bench's end; or out in the
// lanes of Älmhult's terminal, as all its bays' signs are: then on the kerb by the bay. Pure, tested.
import { BAYS, poleAt } from '@elmhood/buses';

type Prop = { kind: string; p: readonly [number, number] | number[]; a?: number };

/** A sign nearer a bench's middle than this (m) stands in it; a bench reaches this far either side of its middle (furniture.ts). */
export const IN_BENCH = 1.0, BENCH_HALF = 0.9;
/** How far beyond the bench's end the sign then stands (m). */
export const BESIDE = 0.4;

/** The spot of a sign mapped at (x, z), with the tile's `props` round it. */
export function signSpot(x: number, z: number, props: readonly Prop[]): [number, number] {
    for (const b of Object.values(BAYS)) if (Math.abs(b.sign[0] - x) < 0.05 && Math.abs(b.sign[1] - z) < 0.05) return poleAt(b);
    for (const b of props) {
        if (b.kind !== 'bench') continue;
        const dx = x - b.p[0]!, dz = z - b.p[1]!;
        if (dx * dx + dz * dz >= IN_BENCH * IN_BENCH) continue;
        // along the bench (its local +x, seats/benches.ts), to the end the sign is nearer
        const a = b.a ?? 0, ux = Math.cos(a), uz = -Math.sin(a), side = dx * ux + dz * uz < 0 ? -1 : 1, d = (BENCH_HALF + BESIDE) * side;
        return [b.p[0]! + ux * d, b.p[1]! + uz * d];
    }
    return [x, z];
}
