// Where the pole of a stop stands that the map has no sign for. The timetable's own place for it is rough: in the road, in a garden,
// on the wrong side. Its buses' front door stops at a known place on their way, so the pole stands beside that, as the map's signs do
// beside theirs. Pure, tested.
import { pointAt, type Prepared } from '@elmhood/buses';

/** So far to the right of the bus's way the pole stands (m), where the map's own signs do: some 0.7 m from the road's edge. */
export const POLE_SIDE = 2.33;

/** The pole of stop `i`: its place and which way its sign looks (towards the bus that comes); null for one no trip calls at. */
export function ownPole(p: Prepared, i: number): { x: number; z: number; a: number; line: number; s: number } | null {
    for (const t of p.tt.trips) for (let k = 0; k < t.c.length; k += 4) {
        if (t.c[k] !== i) continue;
        const o = { x: 0, z: 0, dx: 0, dz: -1 }, s = t.c[k + 3]!;
        pointAt(p.lines[t.sh]!, s, o);
        // (to the right of the way it drives: x east and z south)
        return { x: o.x - o.dz * POLE_SIDE, z: o.z + o.dx * POLE_SIDE, a: Math.atan2(-o.dx, -o.dz), line: t.sh, s };
    }
    return null;
}
