// Köpmantunneln: Köpmangatan under the railway, west of Eriksgatan. One wide passage for the street and
// the cycle path beside it, with a low wall and a railing between them, down between planted banks and
// up again. The pipeline takes the heights of the street and the paths from here (tools/pipeline
// grade.ts), the client all it draws (world/ground/underpass.ts), so the cars, the people and the
// concrete agree.
//
// Laid out from OSM's line of the street. Heights and widths judged by eye from Street View (May 2026,
// looked at only): the heights are the cameras' (whole metres, about 2 m over the road) against the top
// of rail (141.8 m); the sign over the street says 3.0 m. So all its heights over the sea move with the rail
// (railTop.ts); widths and the heights of walls and the cycle path over the road don't.
import type { Bridge } from './bridge.ts';
import { onRail, railAlong, railLine } from './railTop.ts';

type XZ = Bridge['axis'][number];
/** A value along the street: at x, a smooth curve through these, west to east. */
type Along = [x: number, value: number][];

export const KOPMANTUNNELN = {
    /** the edges of the road graph that run in it */
    road: ['w343376240:0', 'w41978445:0', 'w41978446:0', 'w1237757125:0'],
    path: ['w378370383:1', 'w378370383:0', 'w178669213:0', 'w178669214:3', 'w178669214:2'],
    /** the footbridge over the street, and how high it is at its south and its north end */
    bridge: { edge: 'w178669218:0', south: [67.84, -253.08] as XZ, north: [68.49, -275.82] as XZ, h: [141.05, 140.55] },
    /** the stairs up to the houses: along their middle, from the cycle path: x, z, height */
    stairs: [
        { edge: 'w378370381:0', line: railLine([[20.45, -253.3, 137.08], [19.7, -255.6, 137.08], [18.6, -259, 139], [18.25, -260.1, 139], [19.2, -260.45, 139], [23.4, -262, 140.95], [21.77, -264.85, 140.95]]) },
        { edge: 'w178669223:0', line: railLine([[71.31, -270.42, 138], [71.28, -271.7, 138], [71.13, -276.9, 140.55], [71.12, -277.3, 140.55], [74.41, -277.05, 140.55]]) },
    ] as { edge: string; line: [x: number, z: number, h: number][] }[],
    /** the street's middle line, west to east */
    line: [[-50.55, -231.49], [-41.21, -233.35], [-19.01, -235.09], [-9.56, -235.99], [4.85, -240.17], [19.47, -246.08], [27.39, -249.64],
        [57.27, -260.22], [69, -263.16], [81.71, -262], [92.58, -259.97], [101.35, -256.19], [109.67, -252.35], [117, -248.7], [121.3, -245]] as XZ[],
    /** the road's height (m over the sea) */
    floor: [[-47, 140.5], [-40, 140.35], [-30, 140.1], [-19, 139.5], [-9.6, 138.95], [4.8, 138.05], ...railAlong([[19.5, 137], [27.4, 136.6], [42, 136.3], [57.3, 136.6]]),
        [69, 137.15], [81.7, 138.3], [92.6, 139.25], [101.3, 140.05], [107, 140.5], [112, 140.75]] as Along,
    /** how much higher the cycle path is */
    lift: [[-47, 0], [-38, 0.05], [-20, 0.15], [0, 0.3], [76, 0.3], [90, 0.2], [96, 0.25], [107, 0.4]] as Along,
    /** across, metres north of the middle line: the foot of the south wall, the low wall's south face, the
     *  cycle path's south and north edge */
    south: [[-50.55, -3.25], [-10, -3.5], [15, -4.2], [65, -4.2], [85, -3.9], [105, -3.4], [121.3, -3.25]] as Along,
    low: [[-50.55, 3.25], [-25, 3.4], [0, 4], [15, 4.2], [70, 4.2], [95, 3.8], [112, 3.3], [121.3, 3.25]] as Along,
    inner: [[-50.55, 3.6], [-25, 3.75], [0, 4.35], [15, 4.55], [70, 4.55], [88, 4.4], [96, 6.4], [103, 9.3], [107, 9.8]] as Along,
    north: [[-50.55, 7.2], [-10, 7.6], [20, 8.5], [65, 8.5], [88, 8.2], [96, 9.8], [103, 12.4], [107, 12.8]] as Along,
    /** how high the walls are: the south one and the low one over the road, the north one over the cycle path */
    walls: {
        south: [[-50.55, 0.13], [-4, 0.13], [4, 0.6], [18, 1.1], [70, 1], [85, 0.6], [97, 0.2], [102, 0.13], [121.3, 0.13]] as Along,
        low: [[-50.55, 0.13], [-20, 0.14], [-8, 0.45], [8, 0.8], [72, 0.8], [88, 0.55], [100, 0.4], [105, 0.2], [108, 0.13], [121.3, 0.13]] as Along,
        north: [[-50.55, 0.08], [0, 0.12], [12, 0.45], [20, 0.75], [64, 0.75], [78, 0.45], [94, 0.2], [107, 0.08]] as Along,
    },
    /** how high the ground is at the top of its banks */
    top: {
        south: [[-50.55, 141.05], [-35, 140.7], [-20, 140.9], [0, 141.1], ...railAlong([[16, 141.72], [28, 141.65], [58, 141.5]]), [62, 141.03], [72, 141.03], [76, 141.1], [91, 141.25], [106, 141.4], [118, 141.15], [121.3, 141]] as Along,
        north: [[-50.55, 140.25], [-35, 140.45], [-20, 140.8], [0, 140.95], ...railAlong([[16, 141.58], [28, 141.48], [60, 141.45], [64, 141.3]]), [66.5, 140.65], [71, 140.45], [76, 140.45], [88, 140.45], [100, 140.5], [107, 140.6], [107.5, 140.65], [110, 140.7], [118, 141.05], [121.3, 141.3]] as Along,
    },
    /** from where to where the street runs below the ground, and where the cycle path has come up to it */
    ends: [-47, 112] as [west: number, east: number],
    pathEast: 107,
    /** the underside of the slab the tracks lie on, and the top of its edges */
    ceiling: onRail(139.9), cap: onRail(142),
    /** the two faces of it: a point on each, and the way they run (along the tracks) */
    portals: { west: [29.8, -249.6] as XZ, east: [58.2, -260.4] as XZ, dir: [0.24, -0.971] as XZ },
};
type Tunnel = typeof KOPMANTUNNELN;

/** A smooth curve through the points that never overshoots them. */
export function along(P: Along, x: number): number {
    const n = P.length;
    if (x <= P[0][0]) return P[0][1];
    if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0;
    while (P[i + 1][0] < x) i++;
    const slope = (k: number) => (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]);
    const tangent = (k: number) => {
        if (k === 0) return slope(0);
        if (k === n - 1) return slope(n - 2);
        const a = slope(k - 1), c = slope(k);
        return a * c <= 0 ? 0 : (2 * a * c) / (a + c);
    };
    return hermite(P[i], P[i + 1], tangent(i), tangent(i + 1), x);
}

function hermite([x0, v0]: XZ, [x1, v1]: XZ, m0: number, m1: number, x: number): number {
    const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * h * m1;
}

/** The middle line at x: its z, and the way east and the way north there. */
export function tunnelLine(x: number, T: Tunnel = KOPMANTUNNELN): { p: XZ; t: XZ; n: XZ } {
    const L = T.line, n = L.length, at = (v: number) => {
        let i = 0;
        while (i + 2 < n && L[i + 1][0] < v) i++;
        const m = (k: number) => { const a = L[Math.max(0, k - 1)], c = L[Math.min(n - 1, k + 1)]; return (c[1] - a[1]) / (c[0] - a[0]); };
        if (v <= L[0][0]) return L[0][1] + m(0) * (v - L[0][0]);
        if (v >= L[n - 1][0]) return L[n - 1][1] + m(n - 1) * (v - L[n - 1][0]);
        return hermite(L[i], L[i + 1], m(i), m(i + 1), v);
    };
    const dz = at(x + 0.5) - at(x - 0.5), l = Math.sqrt(1 + dz * dz);
    return { p: [x, at(x)], t: [1 / l, dz / l], n: [dz / l, -1 / l] };
}

/** A place by the street: x on its middle line, u metres north of it. */
export function tunnelPoint(x: number, u: number): XZ {
    const { p, n } = tunnelLine(x);
    return [p[0] + n[0] * u, p[1] + n[1] * u];
}

/** Where a point is seen from the street: x on its middle line, u metres north of it. */
export function onTunnel(px: number, pz: number): { x: number; u: number } {
    let x = px;
    for (let k = 0; k < 12; k++) {
        const { p, t } = tunnelLine(x);
        x += ((px - p[0]) * t[0] + (pz - p[1]) * t[1]) * t[0] * 0.8;
        x = Math.max(KOPMANTUNNELN.line[0][0] - 20, Math.min(KOPMANTUNNELN.line[KOPMANTUNNELN.line.length - 1][0] + 20, x));
    }
    const { p, n } = tunnelLine(x);
    return { x, u: (px - p[0]) * n[0] + (pz - p[1]) * n[1] };
}

/** The road's height at x, and the cycle path's. */
export const tunnelFloor = (x: number): number => along(KOPMANTUNNELN.floor, x);
export const tunnelPath = (x: number): number => tunnelFloor(x) + along(KOPMANTUNNELN.lift, x);

type Kind = 'road' | 'path' | 'bridge' | 'stairs';
/** What the tunnel gives the heights of: the street in it, the cycle path, the footbridge over it and
 *  the stairs. */
export function tunnelEdge(edge: string): Kind | null {
    const T = KOPMANTUNNELN;
    return T.road.includes(edge) ? 'road' : T.path.includes(edge) ? 'path' : edge === T.bridge.edge ? 'bridge' : T.stairs.some((s) => s.edge === edge) ? 'stairs' : null;
}

/** How far a point is from the middle of the nearest stairs, and how high they are there. */
export function tunnelStairs(x: number, z: number): { d: number; h: number } {
    let d = Infinity, h = 0;
    for (const { line } of KOPMANTUNNELN.stairs) for (let i = 0; i + 1 < line.length; i++) {
        const [ax, az, ah] = line[i], [bx, bz, bh] = line[i + 1], dx = bx - ax, dz = bz - az;
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = ax + dx * k - x, ez = az + dz * k - z, e = Math.sqrt(ex * ex + ez * ez);
        if (e < d) { d = e; h = ah + (bh - ah) * k; }
    }
    return { d, h };
}

/** The height of such an edge at a point on it. */
export function tunnelHeight(kind: Kind, x: number, z: number): number {
    if (kind === 'stairs') return tunnelStairs(x, z).h;
    if (kind === 'bridge') {
        const { south, north, h } = KOPMANTUNNELN.bridge;
        return h[0] + (h[1] - h[0]) * Math.max(0, Math.min(1, (z - south[1]) / (north[1] - south[1])));
    }
    const at = onTunnel(x, z).x;
    return kind === 'road' ? tunnelFloor(at) : tunnelPath(Math.min(at, KOPMANTUNNELN.pathEast));
}

/** Where the street through the tunnel goes over into the streets on the ground: there is no kerb there. */
export function tunnelMouth(px: number, pz: number): boolean {
    const [w, e] = KOPMANTUNNELN.ends;
    if (px < w - 12 || px > e + 12 || pz < -285 || pz > -220) return false;
    const { x, u } = onTunnel(px, pz);
    return Math.min(Math.abs(x - w), Math.abs(x - e)) < 0.8 && Math.abs(u) < 3.2;
}

/** Whether a point lies in the street or on the cycle path, or within `by` metres of them. */
export function inTunnel(px: number, pz: number, by = 0): boolean {
    const T = KOPMANTUNNELN, L = T.line;
    if (px < L[0][0] - 10 || px > L[L.length - 1][0] + 10 || pz < -285 || pz > -220) return false;
    const { x, u } = onTunnel(px, pz);
    return x > T.ends[0] && x < T.pathEast && u > along(T.south, x) - by && u < along(T.north, x) + by;
}
