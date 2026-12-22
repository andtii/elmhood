// A place to stand at a bus stop between the towns: out there a stop is a pole on the verge beside a road with no
// pavement, so it gets what country stops have, a low kerbed strip of asphalt along the road's edge, from behind the
// bus's rear door to a little ahead of the pole, with a ramp down to the verge at each end. Pure, no three (tested);
// drawn and made solid by StopPlaces.tsx.
import { pointAt, project, type Line, type Prepared } from '@elmhood/buses';

/** Across, from the middle of the bus's way (m): the kerb at the carriageway's edge, and the verge side. The pole
 *  stands between them (tools/scripts/busline.ts `polesOutThere`), and so does whoever gets off (board.ts alightSpot). */
export const INNER = 1.6, OUTER = 4.1;
/** Along the road from the pole (m): the level part behind it and ahead of it, the ramp beyond each, a section's length. */
export const BEHIND = 9, AHEAD = 2.5, RAMP = 1.5;
/** Stops (GTFS ids) with a side road's mouth right behind the pole: how far back the level part goes there (m). The
 *  test says when a line's stop needs one. */
const SHORT: Record<string, number> = {
    '9022007065076001': 3.5,   // Baggåsvägen (line 129, on G 657): the road it is named after joins right behind the pole
};
const STEP = 2;
/** Over the road (m): the top, and the least it is over the ground beside it. The ramps' feet lie LOW over the ground. */
const TOP = 0.13, OVER = 0.04, LOW = 0.02;
/** Where the road's own surface is asked for, and how it lies over the ground (world/ground/roads.ts ROAD_LIFT). */
const ROAD_AT = 1.2, ROAD_LIFT = 0.06;

/** A stop between the towns: its pole and the way its buses take past it. */
export type StopOut = { key: string; x: number; z: number; line: Line; behind: number };

/** The stops between the towns of a plan, each with the way its buses take past it: the one it stands to the right of, nearest. */
export function stopsOut(p: Prepared): StopOut[] {
    const out: StopOut[] = [], o = { x: 0, z: 0, dx: 0, dz: -1 };
    for (const i of p.between) {
        const s = p.tt.stops[i]!, [x, z] = s.pole.length === 3 ? [s.pole[0]!, s.pole[1]!] : [s.x, s.z];
        let line: Line | null = null, best = 8;
        for (const l of p.lines) {
            const at = project(l, x, z, best);
            if (at.off >= best) continue;
            pointAt(l, at.s, o);
            if ((x - o.x) * -o.dz + (z - o.z) * o.dx > 0) { best = at.off; line = l; }
        }
        if (line) out.push({ key: `bus-stop-${s.id}`, x, z, line, behind: SHORT[s.id] ?? BEHIND });
    }
    return out;
}

/** A line across the strip: its kerb side and its verge side, their heights, and where along the road (m from the pole). */
export type Section = { a: number; in: [number, number]; out: [number, number]; yIn: number; yOut: number };

/** The strip of a stop on the ground `at`; null where some of the ground isn't there yet. */
export function stopPlace({ line: l, x, z, behind }: Omit<StopOut, 'key'>, at: (x: number, z: number) => number | null): Section[] | null {
    const s0 = project(l, x, z).s, o = { x: 0, z: 0, dx: 0, dz: -1 };
    const along = [-behind - RAMP], n = Math.round((behind + AHEAD) / STEP);
    for (let k = 0; k < n; k++) along.push(-behind + (k * (behind + AHEAD)) / n);
    along.push(AHEAD, AHEAD + RAMP);
    const out: Section[] = [];
    for (const [i, a] of along.entries()) {
        const s = s0 + a;
        if (s < 0 || s > l.len) continue;
        pointAt(l, s, o);
        // to the right of the way it drives: (-dz, dx), x east and z south
        const side = (m: number): [number, number] => [o.x - o.dz * m, o.z + o.dx * m];
        const pIn = side(INNER), pOut = side(OUTER), gIn = at(...pIn), gOut = at(...pOut), road = at(...side(ROAD_AT));
        if (gIn === null || gOut === null || road === null) return null;
        if (i === 0 || i === along.length - 1) { out.push({ a, in: pIn, out: pOut, yIn: gIn + LOW, yOut: gOut + LOW }); continue; }
        const y = Math.max(road + ROAD_LIFT + TOP, gIn + OVER, gOut + OVER);
        out.push({ a, in: pIn, out: pOut, yIn: y, yOut: y });
    }
    return out.length > 1 ? out : null;
}

/** The strip's top at (x, z), or null beside it. */
export function placeTop(p: readonly Section[], x: number, z: number): number | null {
    for (let i = 0; i + 1 < p.length; i++) {
        const a = p[i]!, b = p[i + 1]!;
        // how far across (v, 0 at the kerb) at both sections, and how far between them (u): the strip bends so little
        // over two metres that each piece is taken as straight
        const ax = (a.in[0] + a.out[0]) / 2, az = (a.in[1] + a.out[1]) / 2, ex = (b.in[0] + b.out[0]) / 2 - ax, ez = (b.in[1] + b.out[1]) / 2 - az;
        const u = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez);
        if (u < 0 || u > 1) continue;
        const ix = a.in[0] + (b.in[0] - a.in[0]) * u, iz = a.in[1] + (b.in[1] - a.in[1]) * u;
        const wx = a.out[0] + (b.out[0] - a.out[0]) * u - ix, wz = a.out[1] + (b.out[1] - a.out[1]) * u - iz;
        const v = ((x - ix) * wx + (z - iz) * wz) / (wx * wx + wz * wz);
        if (v < 0 || v > 1) continue;
        const yi = a.yIn + (b.yIn - a.yIn) * u, yo = a.yOut + (b.yOut - a.yOut) * u;
        return yi + (yo - yi) * v;
    }
    return null;
}
