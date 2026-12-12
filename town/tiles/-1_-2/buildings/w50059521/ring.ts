// Gamla lokstallarna (OSM w50059521): the old railway roundhouse west of the tracks, now an arcade
// bar. Fifteen engine stalls in a half ring round the turntable, measured from the footprint: each
// stall's walls are straight chords between pillars where rays from the turntable's middle cross
// the mapped outline (inner face 34 m out, outer face 53..55 m). Pure: the drawing, the collider,
// the halls and the arcade's machines all lay out from this.
import type { GenBuilding } from '@elmhood/town-kit';

export const STALLS = 15;
/** The turntable's middle (world x, z): the circle through the footprint's inner (door) side. */
export const CENTRE: [number, number] = [-104.27, 415.11];
/** The pillar rays, degrees as atan2(z - cz, x - cx): from the north end round the west to the south end. */
export const A0 = -75.75, A1 = -260;
/** Brick walls' thickness, the door wall's and the back wall's height over the floor. */
export const WALL_T = 0.5, H_IN = 7, H_OUT = 5.6;
/** A stall's door: width and height. */
export const DOOR_W = 4.4, DOOR_H = 5;
/** The stalls whose doors stand open (0-based, from the north end): the middle three, where the
 *  yard is as high as the floor. */
export const OPEN = [6, 7, 8];
/** What is under the ceiling (the halls' tops). */
export const CEILING = 5.2;

export type XZ = [number, number];

export type Ring = {
    /** the floor's height (the building's base) and the lowest ground along it */
    y0: number;
    ground: number;
    /** the pillar angles (radians), STALLS + 1 */
    ang: number[];
    /** inner (door side, yard face) and outer (back wall, outside face) pillar points, STALLS + 1 each */
    inner: XZ[];
    outer: XZ[];
};

const rad = (d: number) => (d * Math.PI) / 180;

/** Where a ray from the centre at angle `a` crosses the footprint's edges: distances, nearest first. */
function crossings(fp: readonly XZ[], a: number): number[] {
    const [cx, cz] = CENTRE, dx = Math.cos(a), dz = Math.sin(a), out: number[] = [];
    for (let i = 0; i < fp.length; i++) {
        const [ax, az] = fp[i]!, [bx, bz] = fp[(i + 1) % fp.length]!;
        const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((ax - cx) * ez - (az - cz) * ex) / den, s = ((ax - cx) * dz - (az - cz) * dx) / den;
        if (t > 0 && s >= 0 && s <= 1) out.push(t);
    }
    return out.sort((p, q) => p - q);
}

function nearest(fp: readonly XZ[], x: number, z: number): XZ {
    let best = fp[0]!, d = Infinity;
    for (const p of fp) { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; best = p; } }
    return [best[0], best[1]];
}

export function ring(g: Pick<GenBuilding, 'footprint' | 'base' | 'ground'>): Ring {
    const ang: number[] = [], inner: XZ[] = [], outer: XZ[] = [];
    const [cx, cz] = CENTRE;
    for (let k = 0; k <= STALLS; k++) {
        const a = rad(A0 + ((A1 - A0) * k) / STALLS);
        ang.push(a);
        if (k === 0 || k === STALLS) {
            // the end walls aren't radial: their corners are the footprint's own
            inner.push(nearest(g.footprint as XZ[], cx + Math.cos(a) * 34, cz + Math.sin(a) * 34));
            outer.push(nearest(g.footprint as XZ[], cx + Math.cos(a) * 54, cz + Math.sin(a) * 54));
            continue;
        }
        const t = crossings(g.footprint as XZ[], a);
        const ri = t.length >= 2 ? t[0]! : 34, ro = t.length >= 2 ? t[t.length - 1]! : 54;
        inner.push([cx + Math.cos(a) * ri, cz + Math.sin(a) * ri]);
        outer.push([cx + Math.cos(a) * ro, cz + Math.sin(a) * ro]);
    }
    return { y0: g.base, ground: g.ground ?? g.base, ang, inner, outer };
}

const lerp = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/**
 * A point in stall k: `s` 0..1 across it (from pillar k to pillar k + 1), `t` 0..1 from the door
 * wall's yard face to the back wall's outside face (the stall is a quadrilateral, so this is
 * bilinear).
 */
export function inStall(r: Ring, k: number, s: number, t: number): XZ {
    return lerp(lerp(r.inner[k]!, r.inner[k + 1]!, s), lerp(r.outer[k]!, r.outer[k + 1]!, s), t);
}

/** Stall k's frame: its middle line from the door wall's middle outwards, the unit vector out
 *  (towards the back wall) and the unit vector across (towards pillar k + 1), and its depth. */
export function stallFrame(r: Ring, k: number) {
    const a = inStall(r, k, 0.5, 0), b = inStall(r, k, 0.5, 1);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    // across: perpendicular to out, pointing from pillar k to pillar k + 1
    const p = r.inner[k]!, q = r.inner[k + 1]!;
    let across: XZ = [-out[1], out[0]];
    if ((q[0] - p[0]) * across[0] + (q[1] - p[1]) * across[1] < 0) across = [out[1], -out[0]];
    /** The width of the stall at distance d from the door wall's face (inside the walls). */
    const width = (d: number) => {
        const t = d / L, l = lerp(r.inner[k]!, r.outer[k]!, t), m = lerp(r.inner[k + 1]!, r.outer[k + 1]!, t);
        return Math.hypot(m[0] - l[0], m[1] - l[1]);
    };
    /** World x, z at d metres in from the door wall's face along the middle line and w across. */
    const at = (d: number, w: number): XZ => [a[0] + out[0] * d + across[0] * w, a[1] + out[1] * d + across[1] * w];
    /** The player's yaw facing along (dx, dz): forward is (−sin yaw, −cos yaw). */
    const yawOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);
    return { k, origin: a, out, across, depth: L, width, at, yawOf };
}
export type StallFrame = ReturnType<typeof stallFrame>;

/** Is (x, z) inside the ring's floor (within the walls)? */
export function onFloor(r: Ring, x: number, z: number): boolean {
    const [cx, cz] = CENTRE;
    let a = Math.atan2(z - cz, x - cx);
    // the ring runs from A0 down through −180° to A1 (= 100.2°): unwrap to that range
    if (a > rad(A0)) a -= Math.PI * 2;
    if (a < rad(A1) || a > rad(A0)) return false;
    const k = Math.min(STALLS - 1, Math.floor(((a - rad(A0)) / (rad(A1) - rad(A0))) * STALLS));
    const quad = [r.inner[k]!, r.inner[k + 1]!, r.outer[k + 1]!, r.outer[k]!];
    let c = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
        const [xi, zi] = quad[i]!, [xj, zj] = quad[j]!;
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
}
