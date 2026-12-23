// Where a jump from the town map lands: on the ground at the chosen spot, but never inside a
// building, in water, on a street, in a hedge or by a trunk, nor on the tracks or between them; the nearest
// clear spot instead, a pavement or a path rather than a lawn a little nearer. Going to a player lands a couple of metres beside them, facing them. Pure, tested
// (landing.test.ts); the tiles come from the ones loaded around the destination (landingTiles.ts).
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { edgeDist, lineDist, nearestOnSeg } from '../../../../packages/protocol/src/segment.ts';

type XZ = [number, number];

/** What a landing must keep clear of, from the tile.gen.json files around the spot. */
export type LandingTile = {
    buildings: { footprint: XZ[]; holes?: XZ[][] }[];
    areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[];
    roads: { kind: string; width: number; pts: XZ[]; tunnel?: boolean; sidewalk?: string }[];
    rails: { pts: XZ[] }[];
    barriers?: { kind: string; pts: XZ[] }[];
    trees?: readonly (readonly [number, number, ...unknown[]])[];
};

/** Ways a player may stand on (everything else in `roads` carries cars). */
const FOOT = new Set(['path', 'footway', 'steps', 'track', 'bridleway', 'cycleway', 'pedestrian']);

/** Clearances (m): from a wall, from a street's edge, from a rail, and how far to look. */
export const WALL = 0.8;
export const KERB = 0.6;
export const RAIL = 2.5;
/** With a track on either side nearer than this one is between them, and the way out is over the rails. */
export const BETWEEN = 14;
/** From the middle of a hedge, of a fence or a wall, and of a tree's trunk. */
const HEDGE = 0.95, FENCE = 0.45, TRUNK = 0.8;
export const SEARCH = 60;
/** What one walks on is taken instead of the nearest clear spot when it is so much farther at most: this share of the way, and this many metres. */
const RATHER = 0.4, RATHER_M = 3;
/** Beside a street this near its kerb one is on its pavement. */
const PAVEMENT = 1;
/** How far from a player the jump to them lands. */
export const BESIDE = 2.5;

type Shape = { rings: XZ[][]; minX: number; maxX: number; minZ: number; maxZ: number };
type Line = { pts: XZ[]; r: number; minX: number; maxX: number; minZ: number; maxZ: number };

/** The obstacles of `tiles` within `reach` m of (x, z), ready for many quick tests. */
export class Obstacles {
    private solid: Shape[] = [];
    private lines: Line[] = [];
    private rails: Line[] = [];
    private trunks: XZ[] = [];
    /** what one walks on: paths, pavements, platforms */
    private walks: Line[] = [];
    private floors: (Shape & { platform: boolean })[] = [];

    constructor(tiles: LandingTile[], x: number, z: number, reach: number) {
        const near = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, pad: number) =>
            b.maxX + pad >= x - reach && b.minX - pad <= x + reach && b.maxZ + pad >= z - reach && b.minZ - pad <= z + reach;
        for (const t of tiles) {
            for (const b of t.buildings) {
                const s = shape([b.footprint, ...(b.holes ?? [])]);
                if (near(s, WALL)) this.solid.push(s);
            }
            for (const a of t.areas) {
                if (a.kind === 'platform' || a.kind === 'paved') { const f = shape([a.ring, ...(a.holes ?? [])]); if (near(f, 0)) this.floors.push({ ...f, platform: a.kind === 'platform' }); }
                if (a.kind !== 'water') continue;
                const s = shape([a.ring, ...(a.holes ?? [])]);
                if (near(s, 0.5)) this.solid.push(s);
            }
            for (const r of t.roads) {
                if (r.tunnel || r.pts.length < 2) continue;
                if (FOOT.has(r.kind)) { const w = line(r.pts, r.width / 2); if (near(w, w.r)) this.walks.push(w); continue; }
                const l = line(r.pts, r.width / 2 + KERB);
                if (!near(l, l.r)) continue;
                this.lines.push(l);
                if (r.sidewalk && r.sidewalk !== 'no') this.walks.push(line(r.pts, l.r + PAVEMENT));
            }
            for (const r of t.rails) {
                if (r.pts.length < 2) continue;
                const l = line(r.pts, RAIL);
                if (near(l, BETWEEN)) { this.lines.push(l); this.rails.push(l); }
            }
            for (const b of t.barriers ?? []) {
                if (b.pts.length < 2) continue;
                const l = line(b.pts, b.kind === 'hedge' ? HEDGE : FENCE);
                if (near(l, l.r)) this.lines.push(l);
            }
            for (const [tx, tz] of t.trees ?? []) if (Math.abs(tx - x) <= reach && Math.abs(tz - z) <= reach) this.trunks.push([tx, tz]);
        }
    }

    /** Whether a player may land at (x, z). */
    clear(x: number, z: number): boolean {
        for (const s of this.solid) {
            if (x < s.minX - WALL || x > s.maxX + WALL || z < s.minZ - WALL || z > s.maxZ + WALL) continue;
            if (inside(s.rings, x, z) || s.rings.some((r) => edgeDist(r, x, z) < WALL)) return false;
        }
        for (const l of this.lines) {
            if (x < l.minX - l.r || x > l.maxX + l.r || z < l.minZ - l.r || z > l.maxZ + l.r) continue;
            if (lineDist(l.pts, x, z) < l.r) return false;
        }
        for (const [tx, tz] of this.trunks) if (Math.abs(tx - x) < TRUNK && Math.abs(tz - z) < TRUNK) return false;
        return !this.between(x, z);
    }

    /** Whether (x, z) has a track on either side of it, and is not on a platform. */
    private between(x: number, z: number): boolean {
        const to: XZ[] = [];
        for (const l of this.rails) {
            let best = BETWEEN, at: XZ | null = null;
            for (let i = 1; i < l.pts.length; i++) {
                const { q, d } = nearestOnSeg(x, z, l.pts[i - 1]!, l.pts[i]!), dx = q[0] - x, dz = q[1] - z;
                if (d < best) { best = d; at = [dx / (d || 1), dz / (d || 1)]; }
            }
            if (at) to.push(at);
        }
        return to.some((a, i) => to.slice(0, i).some((b) => a[0] * b[0] + a[1] * b[1] < -0.5)) && !this.floors.some((f) => f.platform && inside(f.rings, x, z));
    }

    /** Whether one walks on what is there: a path, a pavement, a platform. */
    walked(x: number, z: number): boolean {
        return this.walks.some((l) => x > l.minX - l.r && x < l.maxX + l.r && z > l.minZ - l.r && z < l.maxZ + l.r && lineDist(l.pts, x, z) < l.r)
            || this.floors.some((f) => x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ && inside(f.rings, x, z));
    }
}

/**
 * The clear spot nearest (x, z): the spot itself if it is clear, else the first clear point on
 * rings 1 m apart around it out to SEARCH m (points about 1 m apart on each ring, starting north
 * and going round the same way every time); but what one walks on when that is hardly farther.
 * Null when nothing within SEARCH m is clear.
 */
export function landingSpot(o: Obstacles, x: number, z: number): { x: number; z: number } | null {
    if (o.clear(x, z)) return { x, z };
    let first: { x: number; z: number } | null = null;
    for (let r = 1, last = SEARCH; r <= last; r++) {
        const n = Math.max(8, Math.ceil(2 * Math.PI * r));
        for (let i = 0; i < n; i++) {
            const a = (i / n) * 2 * Math.PI, px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r;
            if ((first && !o.walked(px, pz)) || !o.clear(px, pz)) continue;
            if (o.walked(px, pz)) return { x: px, z: pz };
            first = { x: px, z: pz }; last = Math.min(SEARCH, r + RATHER_M + r * RATHER);
        }
    }
    return first;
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
    for (const r of rings) if (inRing(r, x, z)) c = !c;
    return c;
}
