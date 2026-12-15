// Bridges measured on the spot rather than worked out from the map: where the deck runs, how high its
// road is and how it is laid out across. The pipeline takes its road heights and the ground of its
// ramps from here (tools/pipeline grade.ts, ground-fixes.ts, line-fixes.ts), the client its deck
// (world/ground/deck.ts), so the cars, the ground and the concrete agree.
//
// Hallandsvägen over Knutsgatan, the railway, Västergatan and Ikeagatan (about 300 m). Seen: Street
// View, May and June 2026, from the deck every 15 m and from the streets below (looked at only). The
// heights are the cameras' (whole metres, about 2 m over the road), checked against the top of rail
// (142.4 m): one long hump, highest over the tracks, no dips. Read against the rail, so they move with it (railTop.ts).
import { railAlong, railLine } from './railTop.ts';

type XZ = [number, number];

export type Bridge = {
    id: string;
    /** OSM ways that run on it: its carriageways with their ramps, and its pavements */
    ways: Record<string, 'road' | 'walk'>;
    /** the middle line between the carriageways, east to west, ramps included */
    axis: XZ[];
    /** road surface height (m over the sea) at x on the axis, east to west */
    profile: [x: number, y: number][];
    /** where the deck begins and ends (x on the axis, whole threes): beyond, the road lies on the ground */
    east: number; west: number;
    /** the abutments: the walls the deck's ends rest on, and the joints above them */
    abutments: [east: number, west: number];
    /** where the deck is on beams, over the tracks: between these joints. Beyond them it is a plain slab */
    joints: [east: number, west: number];
    /** the rows of columns, and where they stand across */
    bents: number[];
    columns: number[];
    /** lamps on the north and the south edge */
    lamps: { north: number[]; south: number[]; h: number };
    /** the screens over the tracks, on both edges */
    screens: [east: number, west: number];
    /** across, metres from the axis, south positive: the outer faces, the railings' concrete, the kerbs */
    across: { north: number; northWalk: number; northKerb: number; median: number; southKerb: number; southWalk: number; south: number };
    /** how much farther out the ramps' kerbs run: the deck's ease out to them over its last metres */
    ramps: { west: [north: number, south: number]; east: [north: number, south: number] };
};

export const HALLANDSBRON: Bridge = {
    id: 'hallandsbron',
    ways: {
        w1040197469: 'road', w4451993: 'road', w5667991: 'road', w5667990: 'road',
        w1040197470: 'road', w70187706: 'road', w39789272: 'road', w39789273: 'road',
        w343246601: 'walk', w343282668: 'walk',
    },
    axis: [[146.09, 133.74], [128.4, 130.77], [101.27, 125.98], [74.31, 120.9], [56.31, 117.34], [38.28, 113.62], [20.29, 110.14], [2.17, 106.12],
        [-15.83, 102.02], [-33.82, 97.88], [-51.9, 93.44], [-69.92, 88.81], [-97.03, 81.58], [-132.99, 71.64], [-169.24, 60.36], [-223.21, 42.87],
        [-250.32, 32.98], [-295.28, 16.07], [-331.51, 2.31], [-345, -2.9]],
    profile: [[160, 149.3], [130, 149.3], [100, 149.45], [70, 150.05], ...railAlong([[40, 151.2], [10, 151.45], [-15, 151.5], [-40, 151.25], [-73, 150.5], [-115, 149.35],
        [-146, 148.4], [-176, 147.4], [-205, 146.4], [-235, 145.4], [-265, 144.4], [-290, 143.6], [-314, 142.85], [-340, 142.1], [-362, 141.6]])],
    east: 78, west: -237,
    abutments: [65.5, -222.5],
    joints: [6, -108],
    columns: [-8.1, -2.9, 2.4, 7.5],
    bents: [46, 30, 18, 7.1, 4.9, -10, -24, -44.6, -55.6, -68.9, -82, -106.9, -109.1, -120, -134, -148, -162, -176, -190, -206],
    lamps: {
        north: [53, 25.5, -2, -29.5, -57, -84.5, -112, -139.5, -167, -194.5, -216],
        south: [36, 8.5, -19, -46.5, -74, -101.5, -129, -156.5, -184, -211.5], h: 10,
    },
    screens: [7, -62],
    across: { north: -10.45, northWalk: -10.1, northKerb: -7, median: 0.5, southKerb: 7, southWalk: 9.4, south: 9.75 },
    ramps: { west: [0.28, 0.53], east: [0.15, 0.11] },
};

export const BRIDGES: Bridge[] = [HALLANDSBRON];

/** The bridge a road edge ("w1040197469:0") or way runs on, if it is one of these. */
export const bridgeOf = (edge: string): Bridge | undefined => BRIDGES.find((b) => edge.split(':')[0] in b.ways);

/** Where a point is seen from the bridge: x on its axis, u metres south of it (north negative), how far off. */
export function onBridge(b: Bridge, x: number, z: number): { x: number; u: number; d: number } {
    let best = { x: 0, u: 0, d: Infinity };
    const A = b.axis;
    for (let i = 0; i + 1 < A.length; i++) {
        const [ax, az] = A[i], ex = A[i + 1][0] - ax, ez = A[i + 1][1] - az, l2 = ex * ex + ez * ez;
        let t = ((x - ax) * ex + (z - az) * ez) / l2;
        t = Math.max(i === 0 ? -Infinity : 0, Math.min(i + 2 === A.length ? Infinity : 1, t)); // straight on past the ends
        const qx = ax + ex * t, qz = az + ez * t, d = Math.sqrt((x - qx) * (x - qx) + (z - qz) * (z - qz));
        // the axis runs west: south is on its left
        if (d < best.d) best = { x: qx, u: ex * (z - qz) - ez * (x - qx) < 0 ? d : -d, d };
    }
    return best;
}

/** The point on the axis at x, and the way west to east there. */
export function axisAt(b: Bridge, x: number): { p: XZ; t: XZ } {
    const A = b.axis;
    let i = 0;
    while (i + 2 < A.length && A[i + 1][0] > x) i++;
    const u = (x - A[i][0]) / (A[i + 1][0] - A[i][0]);
    const dx = A[i][0] - A[i + 1][0], dz = A[i][1] - A[i + 1][1], l = Math.sqrt(dx * dx + dz * dz);
    return { p: [x, A[i][1] + (A[i + 1][1] - A[i][1]) * u], t: [dx / l, dz / l] };
}

/** A place on the deck: x on the axis, u metres south of it. */
export function deckPoint(b: Bridge, x: number, u: number): XZ {
    const { p, t } = axisAt(b, x);
    return [p[0] - t[1] * u, p[1] + t[0] * u];
}

/** The road's height at x on the axis: a smooth curve through the profile that never overshoots it. */
export function bridgeHeight(b: Bridge, x: number): number {
    const P = b.profile, n = P.length;
    if (x >= P[0][0]) return P[0][1];
    if (x <= P[n - 1][0]) return P[n - 1][1];
    let i = 0;
    while (P[i + 1][0] > x) i++;
    const slope = (k: number) => (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]);
    const tangent = (k: number) => {
        if (k === 0 || k === n - 1) return 0;
        const a = slope(k - 1), c = slope(k);
        return a * c <= 0 ? 0 : (2 * a * c) / (a + c);
    };
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * tangent(i) + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h * tangent(i + 1);
}

/** The cycle tunnel under Hallandsvägen by the second roundabout (Hallandstunneln), and the paths down to
 *  it: their heights (m over the sea), judged from Street View (May 2026): the floor some 4 m under the
 *  road, yellow walls, the paths rising through grass. Read against the rail, as the bridge's. */
export const UNDERPASS = {
    tunnel: 'w1409396037', walls: '#d9a92c',
    /** the ways whose heights are along `lines`, where they are within 3 m of one */
    ways: ['w1409396037', 'w70186140', 'w70186141', 'w70186143'],
    lines: ([
        // north end to south end, and up to Bäckgatan south
        [[-338.1, -17, 138], [-350, 15, 138], [-352.6, 18.3, 138.2], [-360.1, 24, 139.1], [-366.1, 27.5, 139.7], [-375.2, 32.8, 140.6], [-382.4, 39.3, 141.3], [-385.4, 42.9, 141.55]],
        // from the north end along Bäckgatan north
        [[-338.1, -17, 138], [-337.2, -19, 138.1], [-344.6, -25.4, 138.9], [-350.1, -30.3, 139.5], [-355.9, -38, 140.3], [-360.1, -47.7, 141.1], [-362.4, -57.8, 141.9]],
        // and up beside Hallandsvägen
        [[-337.2, -19, 138.1], [-330, -15.6, 138.9], [-321, -11.3, 140.1], [-313, -7.5, 141.3], [-307.2, -4.8, 142.2]],
    ] as [number, number, number][][]).map((l) => railLine(l)),
};

/** The height of the nearest of the underpass's lines, and how far off it is. */
export function underpassAt(x: number, z: number, lines = UNDERPASS.lines): { h: number; d: number } {
    let best = { h: 0, d: Infinity };
    for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
        const [ax, az, ah] = l[i], [bx, bz, bh] = l[i + 1], dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        const ox = x - ax - dx * t, oz = z - az - dz * t, d = Math.sqrt(ox * ox + oz * oz);
        if (d < best.d) best = { h: ah + (bh - ah) * t, d };
    }
    return best;
}

/** The road's height at a point on the deck or its ramps. */
export const bridgeHeightAt = (b: Bridge, x: number, z: number): number => bridgeHeight(b, onBridge(b, x, z).x);
