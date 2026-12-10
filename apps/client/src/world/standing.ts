// What the streets' data (streets.gen.json) puts on a tile that the gardens must keep clear of. Pure.
import type { XZ } from '@elmhood/town-kit';
import type { StreetData } from './ground/streetPaint.ts';
import type { Garden } from './gardens/plan.ts';

const along = (x: number, z: number, dx: number, dz: number, at: number[]): XZ[] => at.map((u) => [x + dx * u, z + dz * u]);

/** Points where a sign, a shelter, a stand or a parked car may stand. */
export function standingIn(s: StreetData): XZ[] {
    return [
        ...(s.signs ?? []).map((g) => g.p),
        ...(s.things ?? []).flatMap((t) => along(t.p[0], t.p[1], Math.cos(t.a), -Math.sin(t.a), t.k === 'shelter' || t.k === 'rack' ? [-1.4, 0, 1.4] : [0])),
        ...(s.bays ?? []).flatMap((r) => r.at.flatMap(([x, z, a]) => along(x, z, Math.sin(a), Math.cos(a), [-1.7, 0, 1.7]))),
    ];
}

/** Takes a garden's car away where a bay is: one of them would stand in the other. */
export function clearBays(gardens: Garden[], s: StreetData) {
    const bays = (s.bays ?? []).flatMap((r) => r.at);
    for (const g of gardens) g.things = g.things.filter((t) => t.kind !== 'car' || !bays.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < 5));
}
