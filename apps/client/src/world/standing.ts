// What the streets' data (streets.gen.json) puts on a tile that the gardens must keep clear of. Pure.
import type { XZ } from '@elmhood/town-kit';
import type { Bays, StreetData } from './ground/streetPaint.ts';
import type { Garden } from './gardens/plan.ts';
import { beforeGarage } from '../parking/parked.ts';

const along = (x: number, z: number, dx: number, dz: number, at: number[]): XZ[] => at.map((u) => [x + dx * u, z + dz * u]);

/** Points where a sign, a shelter, a stand or a parked car may stand (not one before a garage: its drive goes there). */
export function standingIn(s: StreetData): XZ[] {
    return [
        ...(s.signs ?? []).map((g) => g.p),
        ...(s.things ?? []).flatMap((t) => along(t.p[0], t.p[1], Math.cos(t.a), -Math.sin(t.a), t.k === 'shelter' || t.k === 'rack' ? [-1.4, 0, 1.4] : [0])),
        ...(s.bays ?? []).filter((r) => !beforeGarage(r)).flatMap((r) => r.at.flatMap(([x, z, a]) => along(x, z, Math.sin(a), Math.cos(a), [-1.7, 0, 1.7]))),
    ];
}

/** What a tile's own code (tile.tsx) puts by houses nobody has made by hand, which nothing here can know of: racks and a playhouse, by the
 *  middle, the way each runs and how far along it. A line goes when the thing does. */
const BY_HAND: Readonly<Record<string, readonly (readonly [number, number, number, number, number])[]>> = {
    '+1_+1': [[437.4, -321.5, -0.19, 0.98, 2.2], [466, -345.4, 0.98, 0.19, 2.2], [440.5, -303.5, 0.97, 0.2, 1.2], [419.6, -280, -0.16, 0.99, 1.7], [388.1, -314.2, -0.3, 0.95, 1.7]],
};
/** Points of what stands on tile `id` by hand, a metre or so apart. */
export const byHand = (id: string): XZ[] => (BY_HAND[id] ?? []).flatMap(([x, z, dx, dz, l]) => along(x, z, dx, dz, [-l, -l / 2, 0, l / 2, l]));

/** Takes a garden's car away where a bay is (`garages`: the rows before garages a car stands in): one of them would stand in the other. */
export function clearBays(gardens: Garden[], s: StreetData, garages: readonly Bays[] = []) {
    const bays = [...(s.bays ?? []).filter((r) => !beforeGarage(r)), ...garages].flatMap((r) => r.at);
    // (nor does a tree of theirs grow in one)
    for (const g of gardens) g.things = g.things.filter((t) => (t.kind !== 'car' && t.kind !== 'tree') || !bays.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < (t.kind === 'car' ? 5 : 2.2)));
}
