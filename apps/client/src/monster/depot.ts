// The monster truck track: where it is, which way it lies, and the trucks standing at it. Plain data
// and small sums, tested. A truck is a bicycle to the server, as a taxi is (protocol bikes.ts): its id
// is its place. The place is the sand and gravel east of town by road 23 (OpenStreetMap natural=sand),
// flat to some 40 cm; to move the track, change TRACK.
import { bikeId } from '@elmhood/protocol';

/** The middle of the track, which way its long side runs (yaw 0: north), half its length and width (m). */
export const TRACK = { name: 'Monstertruckbanan', x: 1795, z: 205, yaw: 0.55, half: 34, wide: 19 };

const fwd = { x: -Math.sin(TRACK.yaw), z: -Math.cos(TRACK.yaw) }, left = { x: -Math.cos(TRACK.yaw), z: Math.sin(TRACK.yaw) };
/** The place `a` m along the track from its middle and `b` m to the left. */
export const onTrack = (a: number, b: number) => ({ x: TRACK.x + fwd.x * a + left.x * b, z: TRACK.z + fwd.z * a + left.z * b });
/** (x, z) in the track's own frame. */
export function inFrame(x: number, z: number): { a: number; b: number } {
    const dx = x - TRACK.x, dz = z - TRACK.z;
    return { a: dx * fwd.x + dz * fwd.z, b: dx * left.x + dz * left.z };
}
/** Is (x, z) on the track (`margin` m more round it)? */
export function onTrackArea(x: number, z: number, margin = 0) {
    const { a, b } = inFrame(x, z);
    return Math.abs(a) <= TRACK.half + margin && Math.abs(b) <= TRACK.wide + margin;
}

export type Bay = { id: number; x: number; z: number; yaw: number };
/** The two trucks, side by side at the track's south-west end, facing along it. */
export const TRUCK_BAYS: readonly Bay[] = [-6, 6].map((b) => {
    const p = onTrack(-TRACK.half + 7, b);
    return { id: bikeId(p.x, p.z), x: p.x, z: p.z, yaw: TRACK.yaw };
});
const byId = new Map(TRUCK_BAYS.map((b) => [b.id, b]));
export const truckBayOf = (id: number | undefined) => (id === undefined ? undefined : byId.get(id));
/** Is this bicycle id a monster truck? */
export const isTruckId = (id: number | undefined): boolean => truckBayOf(id) !== undefined;
