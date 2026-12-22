// The taxi rank: where the taxis stand when nobody drives them (docs/design/taxi.md). Plain data and
// small sums, tested. A taxi is a bicycle to the server (protocol bikes.ts), as a board is: its id is
// its bay. No open data we have says where the town's real rank is; to move it, change RANK.
import { bikeId } from '@elmhood/protocol';

/** The middle of the row, which way the taxis face (yaw 0: north, positive to the left), how far along the row each stands and how far to the left the lane is (m). */
export const RANK = { name: 'Taxi', x: 57.19, z: -32.1, yaw: -1.7606, at: [-8.9, 0.6, 8.4], out: 2.6 };

export type Bay = { id: number; x: number; z: number; yaw: number };
export const BAYS: readonly Bay[] = RANK.at.map((d) => {
    const x = RANK.x - Math.sin(RANK.yaw) * d, z = RANK.z - Math.cos(RANK.yaw) * d;
    return { id: bikeId(x, z), x, z, yaw: RANK.yaw };
});
const byId = new Map(BAYS.map((b) => [b.id, b]));

export const bayOf = (id: number | undefined): Bay | undefined => (id === undefined ? undefined : byId.get(id));
/** Is this bicycle id a taxi? */
export const isTaxiId = (id: number | undefined): boolean => bayOf(id) !== undefined;

/** Is (x, z) in the rank? No parked car stands there (parking/parked.ts). */
export function inRank(x: number, z: number): boolean {
    const dx = x - RANK.x, dz = z - RANK.z, s = Math.sin(RANK.yaw), c = Math.cos(RANK.yaw);
    return Math.abs(dx * s + dz * c) < 16 && Math.abs(dx * c - dz * s) < 2.5;
}
