// A place to stand at a bus stop between the towns, and at those in the region's villages where the road has no
// pavement (`stopsIn`, `room`): there a stop is a pole on the verge, so it gets what country stops have, a low kerbed strip of asphalt along the road's edge, from behind the
// bus's rear door to a little ahead of the pole, with a ramp down to the verge at each end. Pure, no three (tested);
// drawn and made solid by StopPlaces.tsx.
import { pointAt, project, type Line, type Prepared } from '@elmhood/buses';
import { inRing, lineDist, onBuiltUp, outsideDist, streetEdges } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { DRIVE, builtUpIn } from '../world/ground/carriageway.ts';
import { ownPole } from './ownPole.ts';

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
/** How close together the ground under it is looked at (m). */
const FOLD = 0.25;
/** So much higher its verge side may be than its kerb (m, over 2.5 m). */
const LEAN = 0.25;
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

/** The stops in the plan's town, each with the way its buses take past it: which of them have room for a strip the tile says (`room`). */
export function stopsIn(p: Prepared): StopOut[] {
    const out: StopOut[] = [], seen = new Set<string>();
    p.tt.stops.forEach((s, i) => {
        if (p.away.has(i) || p.between.has(i)) return;
        const at = ownPole(p, i);
        if (!at) return;
        // (the map's sign may be on the road's other side, for the buses both ways: then no strip by it)
        const l = p.lines[at.line]!, [x, z] = s.pole.length === 3 ? [s.pole[0]!, s.pole[1]!] : [at.x, at.z], o = { x: 0, z: 0, dx: 0, dz: -1 };
        pointAt(l, project(l, x, z).s, o);
        const side = (x - o.x) * -o.dz + (z - o.z) * o.dx, key = `${x.toFixed(0)},${z.toFixed(0)}`;
        if (side < INNER + 0.3 || side > OUTER - 0.3 || seen.has(key)) return;
        seen.add(key);
        out.push({ key: `bus-stop-${s.id}`, x, z, line: l, behind: BEHIND });
    });
    return out;
}

/** A path this near the pole (m) is where one stands already; and so far from a strip's edge nothing else may be. */
const PATH_NEAR = 3.5, CLEAR = 0.3;
const FOOT = new Set(['footway', 'cycleway', 'path', 'pedestrian', 'steps']);
/** Is there no pavement at a stop, and room for the strip `p` beside the road? On the tile `t` it is on: off every other road, path and yard, out of houses, fences and trees. */
export function room(s: Pick<StopOut, 'x' | 'z'>, p: readonly Section[], t: Pick<GenTile, 'roads' | 'areas' | 'buildings' | 'trees' | 'barriers'>): boolean {
    const roads = t.roads.filter((r) => !r.tunnel && r.pts.length > 1), past = (r: (typeof roads)[0], x: number, z: number) => lineDist(r.pts, x, z) - r.width / 2;
    if (roads.some((r) => FOOT.has(r.kind) && past(r, s.x, s.z) < PATH_NEAR)) return false;
    const by = roads.filter((r) => DRIVE.has(r.kind)).map((r) => ({ r, d: past(r, s.x, s.z) })).sort((a, b) => a.d - b.d)[0];
    if (!by || by.d < 0 || by.d > 2 || streetEdges(by.r, onBuiltUp(by.r.pts, builtUpIn(t))).pave) return false;
    for (const c of p) for (const u of [0.1, 0.4, 0.7, 1]) {
        const x = c.in[0] + (c.out[0] - c.in[0]) * u, z = c.in[1] + (c.out[1] - c.in[1]) * u;
        if (roads.some((r) => past(r, x, z) < (u < 0.2 ? -0.25 : 0))) return false;
        if (t.areas.some((a) => HARD.has(a.kind) && inRing(a.ring, x, z))) return false;
        if (t.buildings.some((b) => outsideDist(b.footprint, x, z) < 1)) return false;
        if (t.barriers?.some((b) => lineDist(b.pts, x, z) < CLEAR)) return false;
        if (t.trees.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.6)) return false;
    }
    return true;
}
/** Land that is paved, or water: one stands there already, or can't. */
const HARD = new Set(['paved', 'parking', 'platform', 'bus_station', 'water', 'pitch']);

/** A line across the strip: its kerb side and its verge side, their heights, and where along the road (m from the pole). */
export type Section = { a: number; in: [number, number]; out: [number, number]; yIn: number; yOut: number };

/** The strip of a stop on the ground `at`; null where some of the ground isn't there yet. */
export function stopPlace({ line: l, x, z, behind }: Omit<StopOut, 'key'>, at: (x: number, z: number) => number | null): Section[] | null {
    const s0 = project(l, x, z).s, o = { x: 0, z: 0, dx: 0, dz: -1 };
    const along = [-behind - RAMP], n = Math.round((behind + AHEAD) / STEP);
    for (let k = 0; k < n; k++) along.push(-behind + (k * (behind + AHEAD)) / n);
    along.push(AHEAD, AHEAD + RAMP);
    const out: Section[] = [];
    /** The ground under the strip from `from` to `to` m along it, each place with how far across it is (0..1). Null where some isn't there yet. */
    const under = (from: number, to: number) => {
        const all: [number, number][] = [];
        for (let k = 0, n = Math.ceil((to - from) / FOLD); k <= n; k++) {
            const s = s0 + from + ((to - from) * k) / n, m = Math.ceil((OUTER - INNER) / FOLD);
            if (s < 0 || s > l.len) continue;
            pointAt(l, s, o);
            for (let q = 0; q <= m; q++) { const v = INNER + ((OUTER - INNER) * q) / m, g = at(o.x - o.dz * v, o.z + o.dx * v); if (g === null) return null; all.push([q / m, g + OVER]); }
        }
        return all;
    };
    for (const [i, a] of along.entries()) {
        const s = s0 + a;
        if (s < 0 || s > l.len) continue;
        pointAt(l, s, o);
        // to the right of the way it drives: (-dz, dx), x east and z south
        const side = (m: number): [number, number] => [o.x - o.dz * m, o.z + o.dx * m];
        const pIn = side(INNER), pOut = side(OUTER), gIn = at(...pIn), gOut = at(...pOut), road = at(...side(ROAD_AT));
        if (gIn === null || gOut === null || road === null) return null;
        if (i === 0 || i === along.length - 1) { out.push({ a, in: pIn, out: pOut, yIn: gIn + LOW, yOut: gOut + LOW }); continue; }
        // over the ground of the pieces at both sides of it, folds in their middle too (but for the ramps: they go down to it)
        const ground = under(i > 1 ? along[i - 1]! : a, i < along.length - 2 ? along[i + 1]! : a);
        if (!ground) return null;
        // the kerb no higher than it must be: where the verge rises the strip leans up with it, so much at the most
        let yIn = Math.max(road + ROAD_LIFT + TOP, ...ground.filter(([v]) => v < 0.3).map(([, g]) => g));
        const yOut = Math.max(yIn, ...ground.filter(([v]) => v >= 0.3).map(([v, g]) => yIn + (g - yIn) / v));
        yIn = Math.max(yIn, yOut - LEAN);
        out.push({ a, in: pIn, out: pOut, yIn, yOut });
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
