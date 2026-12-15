// What a photo of a real building shows (photo jobs: photos.ts, AGENTS.md section 34): which
// building somebody stands at, which of its sides they photograph, and what that side is called.
// Shared by the phone page (apps/client/src/foto/) and `pnpm photos` (tools/scripts/photos.ts).
// Pure, tested.
//
// Every building has four sides, however many corners: its walls are sorted by which way they
// face, along the building's own main direction. A phone's GPS is 3..10 m off and its compass
// 10..20°, so finer than that would be guessing.
import { wrapAngle } from './angle.ts';

export type Pt = [number, number];          // [x, z] world metres (z = -north)

/** A side of a building: the walls that face one way. */
export type Side = {
    /** 0..3, clockwise seen from above (the next one is round the corner to the right) */
    i: number;
    /** unit normal, out of the building */
    nx: number; nz: number;
    /** compass bearing it faces, degrees from north, clockwise */
    bearing: number;
    /** how wide it is, seen straight on (m) */
    width: number;
    /** its walls, as corner pairs */
    walls: { a: Pt; b: Pt; len: number }[];
};

/** Compass directions as Swedish and English adjectives, every 45° from north. */
const SV = ['norra', 'nordöstra', 'östra', 'sydöstra', 'södra', 'sydvästra', 'västra', 'nordvästra'];
const EN = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const eighth = (bearing: number) => Math.round((((bearing % 360) + 360) % 360) / 45) % 8;

/** "norra sidan". */
export const sideNameSv = (s: Side) => `${SV[eighth(s.bearing)]} sidan`;
/** "north side". */
export const sideNameEn = (s: Side) => `${EN[eighth(s.bearing)]} side`;

/** Compass bearing (degrees) of a world direction. */
export const bearingOf = (dx: number, dz: number) => ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;

/** World direction [dx, dz] of a compass bearing. */
export function directionOf(bearing: number): Pt {
    const r = (bearing * Math.PI) / 180;
    return [Math.sin(r), -Math.cos(r)];
}

/** The game's yaw (0 faces north, grows to the left) for a compass bearing. */
export const yawOf = (bearing: number) => {
    const y = (-bearing * Math.PI) / 180;
    return wrapAngle(y);
};

/** Which way a phone's back camera points, from a DeviceOrientation reading whose alpha counts
 *  from north (all in degrees): the compass bearing (null when it points nearly straight up or
 *  down) and how far above the horizon. */
export function cameraDirection(alpha: number, beta: number, gamma: number): { bearing: number | null; pitch: number } {
    const r = Math.PI / 180;
    const cX = Math.cos(beta * r), sX = Math.sin(beta * r), cY = Math.cos(gamma * r), sY = Math.sin(gamma * r);
    const cZ = Math.cos(alpha * r), sZ = Math.sin(alpha * r);
    const east = -cZ * sY - sZ * sX * cY, north = -sZ * sY + cZ * sX * cY;
    const pitch = (Math.asin(Math.max(-1, Math.min(1, -cX * cY))) * 180) / Math.PI;
    if (Math.hypot(east, north) < 0.25) return { bearing: null, pitch };
    return { bearing: ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360, pitch };
}

function area2(ring: Pt[]): number {
    let a = 0;
    for (let i = 0; i < ring.length; i++) {
        const [x0, z0] = ring[i]!, [x1, z1] = ring[(i + 1) % ring.length]!;
        a += x0 * z1 - x1 * z0;
    }
    return a;
}

/** The four sides of a footprint (a ring, either way round, first corner not repeated). A side
 *  no wall belongs to (a triangle) is left out. */
export function sidesOf(ring: Pt[]): Side[] {
    const sign = area2(ring) > 0 ? 1 : -1;
    const edges: { a: Pt; b: Pt; len: number; nx: number; nz: number }[] = [];
    // the main direction: every wall votes with its length, walls at right angles for the same one
    let c4 = 0, s4 = 0;
    for (let i = 0; i < ring.length; i++) {
        const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const nx = (sign * dz) / len, nz = (-sign * dx) / len;
        edges.push({ a, b, len, nx, nz });
        const t = 4 * Math.atan2(nz, nx);
        c4 += len * Math.cos(t);
        s4 += len * Math.sin(t);
    }
    const base = Math.atan2(s4, c4) / 4;
    const out: Side[] = [];
    for (let i = 0; i < 4; i++) {
        const t = base + (i * Math.PI) / 2, nx = Math.cos(t), nz = Math.sin(t);
        const walls: Side['walls'] = [];
        let lo = Infinity, hi = -Infinity;
        for (const e of edges) {
            const d = Math.atan2(nx * e.nz - nz * e.nx, nx * e.nx + nz * e.nz);
            // half open, so a wall exactly between two sides belongs to one of them
            if (d < -Math.PI / 4 || d >= Math.PI / 4) continue;
            walls.push({ a: e.a, b: e.b, len: e.len });
            for (const p of [e.a, e.b]) { const u = -p[0] * nz + p[1] * nx; lo = Math.min(lo, u); hi = Math.max(hi, u); }
        }
        if (walls.length) out.push({ i, nx, nz, bearing: bearingOf(nx, nz), width: hi - lo, walls });
    }
    return out;
}

export function inside(ring: Pt[], x: number, z: number): boolean {
    let on = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i]!, [xj, zj] = ring[j]!;
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) on = !on;
    }
    return on;
}

/** Metres from a point to a footprint's walls; 0 inside it. */
export function distanceTo(ring: Pt[], x: number, z: number): number {
    if (inside(ring, x, z)) return 0;
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i]!, [bx, bz] = ring[(i + 1) % ring.length]!;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
        best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    return best;
}

/** The middle of the footprint's box along its sides. */
function centreOf(ring: Pt[], sides: Side[]): { x: number; z: number; hu: number; hv: number; ux: number; uz: number } {
    const s = sides[0]!, ux = s.nx, uz = s.nz;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of ring) {
        const u = x * ux + z * uz, v = -x * uz + z * ux;
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    return { x: u * ux - v * uz, z: u * uz + v * ux, hu: Math.max(0.5, (u1 - u0) / 2), hv: Math.max(0.5, (v1 - v0) / 2), ux, uz };
}

/** Where somebody stood (world metres, with the position's accuracy) and which way the camera
 *  pointed (compass bearing); either may be unknown. */
export type Pose = { x?: number; z?: number; acc?: number; bearing?: number };

/**
 * The side (its `i`) a photo of the building most likely shows, or null when nothing is known.
 * The side that faces the camera's direction, and the one the photographer stands in front of;
 * a position less sure than the building is big counts for less.
 */
export function sideSeen(ring: Pt[], pose: Pose): number | null {
    const sides = sidesOf(ring);
    if (!sides.length) return null;
    const score = new Map(sides.map((s) => [s.i, 0]));
    let known = false;
    if (pose.bearing !== undefined) {
        known = true;
        const [dx, dz] = directionOf(pose.bearing);
        for (const s of sides) score.set(s.i, score.get(s.i)! - (s.nx * dx + s.nz * dz));
    }
    if (pose.x !== undefined && pose.z !== undefined && !inside(ring, pose.x, pose.z)) {
        const c = centreOf(ring, sides);
        // in the box's own units, so in front of a long side counts as in front of it
        const px = pose.x - c.x, pz = pose.z - c.z;
        const u = (px * c.ux + pz * c.uz) / c.hu, v = (-px * c.uz + pz * c.ux) / c.hv;
        const l = Math.hypot(u, v) || 1;
        const sure = 1 / (1 + (pose.acc ?? 5) / 10);
        known = true;
        for (const s of sides) {
            const su = s.nx * c.ux + s.nz * c.uz, sv = -s.nx * c.uz + s.nz * c.ux;
            score.set(s.i, score.get(s.i)! + sure * 1.5 * ((su * u + sv * v) / l));
        }
    }
    if (!known) return null;
    return [...score].sort((a, b) => b[1] - a[1])[0]![0];
}

/** The building somebody at (x, z) most likely means: the nearest within `reach`, one the camera
 *  points at before one behind them. */
export function buildingAt<T extends { footprint: Pt[] }>(all: Iterable<T>, x: number, z: number, bearing?: number, reach = 40): T | null {
    let best: T | null = null, bestCost = Infinity;
    for (const b of all) {
        const d = distanceTo(b.footprint, x, z);
        if (d > reach) continue;
        let cost = d;
        if (bearing !== undefined && d > 0) {
            const [dx, dz] = directionOf(bearing);
            let cx = 0, cz = 0;
            for (const [px, pz] of b.footprint) { cx += px / b.footprint.length; cz += pz / b.footprint.length; }
            const l = Math.hypot(cx - x, cz - z) || 1;
            cost += 8 * (1 - ((cx - x) * dx + (cz - z) * dz) / l);
        }
        if (cost < bestCost) { best = b; bestCost = cost; }
    }
    return best;
}

/** The side that faces a point (the pavement outside its address): the front. */
export const frontSide = (ring: Pt[], x: number, z: number) => sideSeen(ring, { x, z, acc: 0 });
