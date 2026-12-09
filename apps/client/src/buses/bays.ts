// Bus bays: where a bus stands at a stop when the map knows better than the timetable.
//
// The GTFS feed puts Älmhult station's stops D-H on one point and every route's shape starts or
// ends right there, so buses stood across the terminal in the shape's direction (east or west),
// not in their bays. OSM maps each bay: a stop_position per letter and the kerb of its bus platform.
// A bay is the spot the front door stops at (1.6 m out from that kerb, level with the stop
// position) and the heading along the kerb with the kerb on the bus's right (the door side).
// Computed from OSM (stop_position nodes "Älmhult station" A-H, bus platform ways A-H; see the
// comments); a bus eases off its shape into the bay over its last BLEND metres and back out.
import type { Prepared } from './plan.ts';

export type Bay = { x: number; z: number; dx: number; dz: number };

/** Älmhult station, by platform letter: the front door's spot and the heading (unit, x east, z south). */
export const STATION_BAYS: Record<string, Bay> = {
    A: { x: 65.2, z: 42.0, dx: -0.189, dz: 0.982 },   // Knutsgatan, southbound, platform w1428080597
    B: { x: 62.0, z: 14.4, dx: 0.281, dz: -0.960 },   // east strip, northbound, platform w343276750
    C: { x: 51.1, z: 23.2, dx: -0.305, dz: 0.952 },   // east side of island C/E, southbound, w343276526
    D: { x: 47.1, z: 41.2, dx: -0.313, dz: 0.950 },   // east side of island D/F, southbound, w343276527
    E: { x: 46.9, z: 11.5, dx: 0.282, dz: -0.959 },   // west side of island C/E, northbound, w343276524
    F: { x: 39.8, z: 38.5, dx: 0.310, dz: -0.951 },   // west side of island D/F, northbound, w343276525
    G: { x: 30.4, z: 49.0, dx: -0.190, dz: 0.982 },   // shelter island, south part, southbound, w1428080599
    H: { x: 34.4, z: 26.0, dx: -0.262, dz: 0.965 },   // shelter island, north part, southbound, w1428080598
};
const BAYS_BY_NAME: Record<string, Record<string, Bay>> = { 'Älmhult station': STATION_BAYS };

/** Metres of shape over which a bus moves between its shape and its bay. */
export const BLEND = 28;

/** The bay of each stop index of the timetable (or undefined). */
export function bayIndex(p: Prepared): (Bay | undefined)[] {
    return p.tt.stops.map((s) => BAYS_BY_NAME[s.name]?.[s.code]);
}

/** 0 on the shape, 1 in the bay: d = metres between the bus and its bay's stop along the shape. */
export function bayWeight(d: number): number {
    const u = Math.max(0, Math.min(1, 1 - Math.abs(d) / BLEND));
    return u * u * (3 - 2 * u);
}

type P = { x: number; z: number };

/**
 * Moves the axle points A (front) and B (rear) of a bus `w` of the way into its bay. `back` is how
 * far the bus's centre stands behind the front door (half its length minus the door's distance
 * from the nose, plus any queue in front of it); `half` is the axle's distance from the centre.
 */
export function intoBay(bay: Bay, w: number, back: number, half: number, A: P, B: P) {
    if (w <= 0) return;
    const cx = bay.x - bay.dx * back, cz = bay.z - bay.dz * back;
    const ax = cx + bay.dx * half, az = cz + bay.dz * half, bx = cx - bay.dx * half, bz = cz - bay.dz * half;
    A.x += (ax - A.x) * w; A.z += (az - A.z) * w;
    B.x += (bx - B.x) * w; B.z += (bz - B.z) * w;
}
