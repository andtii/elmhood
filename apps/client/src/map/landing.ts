// Where a jump from the town map lands: on the ground at the chosen spot, but never inside a
// building, in water, on a street or on the tracks; the nearest clear spot instead (a pavement,
// a lawn). Going to a player lands a couple of metres beside them, facing them. Pure, tested
// (landing.test.ts); the tiles come from the ones loaded around the destination (landingTiles.ts).

type XZ = [number, number];

/** What a landing must keep clear of, from the tile.gen.json files around the spot. */
export type LandingTile = {
    buildings: { footprint: XZ[]; holes?: XZ[][] }[];
    areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[];
    roads: { kind: string; width: number; pts: XZ[]; tunnel?: boolean }[];
    rails: { pts: XZ[] }[];
};

/** Ways a player may stand on (everything else in `roads` carries cars). */
const FOOT = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);

/** Clearances (m): from a wall, from a street's edge, from a rail, and how far to look. */
export const WALL = 0.8;
export const KERB = 0.6;
export const RAIL = 2.5;
export const SEARCH = 60;
/** How far from a player the jump to them lands. */
export const BESIDE = 2.5;

type Shape = { rings: XZ[][]; minX: number; maxX: number; minZ: number; maxZ: number };
type Line = { pts: XZ[]; r: number; minX: number; maxX: number; minZ: number; maxZ: number };

/** The obstacles of `tiles` within `reach` m of (x, z), ready for many quick tests. */
export class Obstacles {
    private solid: Shape[] = [];
    private lines: Line[] = [];

    constructor(tiles: LandingTile[], x: number, z: number, reach: number) {
        const near = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, pad: number) =>
            b.maxX + pad >= x - reach && b.minX - pad <= x + reach && b.maxZ + pad >= z - reach && b.minZ - pad <= z + reach;
        for (const t of tiles) {
            for (const b of t.buildings) {
                const s = shape([b.footprint, ...(b.holes ?? [])]);
                if (near(s, WALL)) this.solid.push(s);
            }
            for (const a of t.areas) {
                if (a.kind !== 'water') continue;
                const s = shape([a.ring, ...(a.holes ?? [])]);
                if (near(s, 0.5)) this.solid.push(s);
            }
            for (const r of t.roads) {
                if (r.tunnel || FOOT.has(r.kind) || r.pts.length < 2) continue;
                const l = line(r.pts, r.width / 2 + KERB);
                if (near(l, l.r)) this.lines.push(l);
            }
            for (const r of t.rails) {
                if (r.pts.length < 2) continue;
                const l = line(r.pts, RAIL);
                if (near(l, l.r)) this.lines.push(l);
            }
        }
    }

    /** Whether a player may land at (x, z). */
    clear(x: number, z: number): boolean {
        for (const s of this.solid) {
            if (x < s.minX - WALL || x > s.maxX + WALL || z < s.minZ - WALL || z > s.maxZ + WALL) continue;
            if (inside(s.rings, x, z) || edgeDist(s.rings, x, z) < WALL) return false;
        }
        for (const l of this.lines) {
            if (x < l.minX - l.r || x > l.maxX + l.r || z < l.minZ - l.r || z > l.maxZ + l.r) continue;
            if (polyDist(l.pts, x, z) < l.r) return false;
        }
        return true;
    }
}

/**
 * The clear spot nearest (x, z): the spot itself if it is clear, else the first clear point on
 * rings 1 m apart around it out to SEARCH m (points about 1 m apart on each ring, starting north
 * and going round the same way every time). Null when nothing within SEARCH m is clear.
 */
export function landingSpot(o: Obstacles, x: number, z: number): { x: number; z: number } | null {
    if (o.clear(x, z)) return { x, z };
    for (let r = 1; r <= SEARCH; r++) {
        const n = Math.max(8, Math.ceil(2 * Math.PI * r));
        for (let i = 0; i < n; i++) {
            const a = (i / n) * 2 * Math.PI, px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r;
            if (o.clear(px, pz)) return { x: px, z: pz };
        }
    }
    return null;
}

/** Where one may stand near (x, z) when the spot itself is taken by something solid the tiles don't
 *  know (a machine or a table in a room): the spot if `free`, else the first free point on rings
 *  0.5 m apart out to `reach` m (16 points each, starting north, the same order every time), else null. */
export function freeNear(x: number, z: number, free: (x: number, z: number) => boolean, reach = 4): { x: number; z: number } | null {
    if (free(x, z)) return { x, z };
    for (let r = 0.5; r <= reach + 1e-9; r += 0.5) {
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * 2 * Math.PI, px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r;
            if (free(px, pz)) return { x: px, z: pz };
        }
    }
    return null;
}

/** Where a jump puts one down at (x, z): when it lands on a room's floor (`room`, its height, from
 *  `floorOver`), beside what stands there (`freeNear`); outside exactly where it was asked (null:
 *  the ground's own bumps and kerbs are no furniture, and the town's data has the rest). */
export function offFurniture(room: number | null, x: number, z: number, free: (x: number, z: number) => boolean): { x: number; z: number } | null {
    return room == null ? null : freeNear(x, z, free);
}

/**
 * Beside a player at (x, z): the first clear point BESIDE m away (16 directions, starting behind
 * where we come from: `fromX, fromZ`), else the nearest clear spot farther out. Faces the player.
 */
export function besideSpot(o: Obstacles, x: number, z: number, fromX: number, fromZ: number): { x: number; z: number; yaw: number } {
    const a0 = Math.atan2(fromX - x, -(fromZ - z)); // the direction we come from, clockwise from north
    let spot: { x: number; z: number } | null = null;
    for (let i = 0; i < 16 && !spot; i++) {
        // 0, +1, -1, +2, -2 ... steps of 22.5° either side of the way we come from
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const a = a0 + (k * Math.PI) / 8, px = x + Math.sin(a) * BESIDE, pz = z - Math.cos(a) * BESIDE;
        if (o.clear(px, pz)) spot = { x: px, z: pz };
    }
    spot ??= landingSpot(o, x, z) ?? { x: x + BESIDE, z };
    return { ...spot, yaw: faceYaw(spot.x, spot.z, x, z) };
}

/** The yaw that faces from (x, z) toward (tx, tz) (forward is (-sin yaw, -cos yaw)). */
export function faceYaw(x: number, z: number, tx: number, tz: number): number {
    return Math.atan2(-(tx - x), -(tz - z));
}

// ---------------------------------------------------------------- geometry

function shape(rings: XZ[][]): Shape {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of rings[0]) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    return { rings, minX, maxX, minZ, maxZ };
}

function line(pts: XZ[], r: number): Line {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    return { pts, r, minX, maxX, minZ, maxZ };
}

/** Even-odd: inside the outer ring and not in a hole. */
export function inside(rings: XZ[][], x: number, z: number): boolean {
    let c = false;
    for (const r of rings) {
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [ax, az] = r[j], [bx, bz] = r[i];
            if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) c = !c;
        }
    }
    return c;
}

function segDist(x: number, z: number, a: XZ, b: XZ): number {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
    const t = l > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

function edgeDist(rings: XZ[][], x: number, z: number): number {
    let d = Infinity;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) d = Math.min(d, segDist(x, z, r[j], r[i]));
    return d;
}

function polyDist(pts: XZ[], x: number, z: number): number {
    let d = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1]));
    return d;
}
