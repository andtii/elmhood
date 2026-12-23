// What stands on OakValley's floor: drawn (inside.ts), solid (tile.tsx) and sat on (halls.ts) from the same calls. All made up (refs.md).
import { Color } from 'three';
import { frameBox, LocalFrame, PubFurniture, type PubParts } from '@elmhood/town-kit';
import { BACK_X, CEIL, COUNTER, FLOOR, FOUL_X, LANES, LANE_W, RACK, RACK_LEN, WALL, Z1, laneZ } from './oakvalley.ts';

/** The floor's frame: P(x, z, y) is world (x, FLOOR + y, z). */
export const W = new LocalFrame(0, 0, 0, FLOOR);
/** The lanes' outer sides (z). */
export const LANES_N = laneZ(0) - LANE_W / 2, LANES_S = laneZ(LANES - 1) + LANE_W / 2;
/** Between every two lanes: where the balls come back, and the sofa behind (z). */
export const PAIRS = Array.from({ length: LANES / 2 }, (_, k) => laneZ(2 * k) + LANE_W / 2);
/** The ball return on the approach, from x0 to x1. */
export const RETURN = { x0: FOUL_X + 2.2, x1: FOUL_X + 3.9 };
/** The lounge's tables along the south wall. */
export const LOUNGE = { xs: [-1983, -1979.5, -1976, -1972.5, -1969, -1965.5], z: Z1 - WALL - 2.25 };

const C = (h: string) => new Color(h);
const SOFAS = [C('#e0662f'), C('#2fb3a8')], TOP = C('#e6d9bd'), LEG = C('#33363d'), DARK = C('#23252b'), HOOD = C('#3f52a8'), OAK = C('#a9713f'), SLAT = C('#8a5830'), STEEL = C('#7d848e'), LOW = C('#3a4682'), CAP = C('#b98d5c'), SHADE = C('#e0662f');

export function furnish(p: PubParts) {
    const f = new PubFurniture(p, W, 0), west = Math.PI / 2;
    /** Drawn and solid. */
    const both = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: Color) => { for (const m of [p.m, p.solid]) if (m) frameBox(m, W, x0, x1, z0, z1, y0, y1, c, { under: y0 > 0.02 }); };
    // low walls along the lanes, so one walks onto them only from the approaches
    for (const z of [LANES_N - 0.05, LANES_S + 0.05]) { both(BACK_X, FOUL_X + 0.2, z - 0.05, z + 0.05, 0, 0.86, LOW); both(BACK_X, FOUL_X + 0.22, z - 0.08, z + 0.08, 0.86, 0.9, CAP); }
    // a sofa and a small table for every two lanes, with room between them to walk through to the approaches
    PAIRS.forEach((z, k) => {
        both(RETURN.x0, RETURN.x1, z - 0.24, z + 0.24, 0, 0.56, DARK);
        for (const s of [-1, 1]) both(RETURN.x0, RETURN.x1 - 0.5, z + s * 0.23 - 0.035, z + s * 0.23 + 0.035, 0.56, 0.64, STEEL);
        both(RETURN.x1 - 0.5, RETURN.x1, z - 0.3, z + 0.3, 0.56, 0.95, HOOD);
        f.booth(-1958.7, z, 2.1, west, SOFAS[k % 2]!, { back: 0.95, base: DARK });
        f.table(-1960.2, z, 0.6, 0.8, TOP, { h: 0.55, legs: LEG });
    });
    // the ball rack
    const z0 = RACK.z - RACK_LEN / 2, z1 = RACK.z + RACK_LEN / 2, x = RACK.x;
    both(x - 0.6, x, z0, z1, 0, 0.12, DARK);
    for (const z of [z0, RACK.z, z1]) both(x - 0.6, x - 0.5, z - 0.04, z + 0.04, 0, 1.45, STEEL);
    for (const y of [0.32, 0.74, 1.16]) both(x - 0.55, x - 0.02, z0, z1, y - 0.04, y, STEEL);
    // the counter, right of the way in
    f.counter(COUNTER.x0, COUNTER.x1, COUNTER.z0, COUNTER.z1, { top: TOP, front: OAK, panel: SLAT });
    // the lounge: a table for two under a lamp of its own, looking at the lanes; and high tables in the front room's corner
    LOUNGE.xs.forEach((x, i) => {
        f.table(x, LOUNGE.z, 0.9, 0.7, TOP, { legs: LEG });
        for (const e of [-1, 1]) f.chair(x, LOUNGE.z + e * 0.8, e < 0 ? 0 : Math.PI, SOFAS[i % 2]!, { shell: true });
        f.pendant(x, LOUNGE.z, CEIL, 2.1, { shade: SHADE, reach: 4.2, light: [0.95, 0.74, 0.46], size: 1.3 });
    });
    for (const x of [-1955.5, -1953]) {
        const z = Z1 - WALL - 1.6;
        f.table(x, z, 0.7, 0.7, TOP, { h: 1.1, legs: LEG });
        for (const [a, b, t] of [[0, -0.65, 0], [-0.65, 0, -west], [0.65, 0, west]] as const) f.stool(x + a, z + b, SOFAS[1]!, t);
        f.pendant(x, z, CEIL, 2.3, { shade: SHADE, reach: 4.2, light: [0.95, 0.74, 0.46], size: 1.3 });
    }
}
