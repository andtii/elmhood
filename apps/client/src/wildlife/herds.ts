// Where the roe deer are. Like the trains, deer are not network entities: every client derives the
// same herds from the tile data and the same positions from the shared server clock, so all
// players see the same deer in the same place without any per-frame traffic.
//
// A tile gets herds by its trees: forest tiles one or two small herds that roam among the forest
// trees, and now and then a single deer or a pair visits the gardens in town. Town tiles also get
// a deer or two that wander the streets and squares (always in the town centre). Each herd picks
// a new spot every period, walks there and grazes (or stands) until the next one.
import type { GenTile } from '@elmhood/town-kit';
import { hashStr, rng } from '../world/nature/rand.ts';
import { tileOfWorld } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { placedRings } from './placed.ts';

export type XZ = [number, number];

export type Member = { ox: number; oz: number; phase: number; scale?: number; young?: boolean };

export type Herd = {
    id: string;
    /** spots the herd moves between (world x, z) */
    spots: XZ[];
    /** per member: offset from the herd's spot, a phase for its idle behaviour, and (young ones,
     *  like piglets) a smaller size */
    members: Member[];
    period: number;   // seconds per move
    shift: number;    // seconds, so herds don't all move at once
    seed: number;
};

/** Pose of one deer at one moment, before local reactions (fleeing) are added. */
export type DeerPose = { x: number; z: number; yaw: number; moving: boolean; speed: number; graze: number };

const ROAM = 90;          // metres: how far a herd's spots spread from its home tree
const MAX_SPOTS = 24;
const WALK = 1.1;         // m/s
const MAX_WALK_SHARE = 0.65; // of the period; farther spots are trotted to

const CLEAR = 4;          // metres between a herd's paths and any wall or shore
const STREET_CLEAR = 1.5; // the same on streets, where houses stand close
/** Streets and squares deer may wander (not the main roads or footpaths in the woods). */
const STREETS = new Set(['residential', 'living_street', 'pedestrian', 'service', 'unclassified', 'tertiary', 'footway']);
const STEP = 6;           // metres between candidate spots along a street

/** Building walls, shorelines and what is placed in the town (placed.ts) near a point, for keeping herds clear of them. */
export function obstaclesNear(t: GenTile, [hx, hz]: XZ, radius: number) {
    type Ring = { f: XZ[]; minX: number; maxX: number; minZ: number; maxZ: number };
    const rings: Ring[] = [];
    const take = (f: XZ[]) => {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of f) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
        if (maxX < hx - radius || minX > hx + radius || maxZ < hz - radius || minZ > hz + radius) return;
        rings.push({ f, minX, maxX, minZ, maxZ });
    };
    for (const b of t.buildings) take(b.footprint);
    for (const a of t.areas) if (a.kind === 'water') take(a.ring);
    for (const f of placedRings()) take(f as XZ[]);
    return {
        inside: ([x, z]: XZ) => rings.some(({ f, minX, maxX, minZ, maxZ }) => {
            if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
            let c = false;
            for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
                if ((f[i][1] > z) !== (f[j][1] > z) && x < ((f[j][0] - f[i][0]) * (z - f[i][1])) / (f[j][1] - f[i][1]) + f[i][0]) c = !c;
            }
            return c;
        }),
        /** Smallest distance from the segment a-b to any wall (exact below `limit`). */
        clearance: (a: XZ, b: XZ, limit = 10) => {
            const sx0 = Math.min(a[0], b[0]) - limit, sx1 = Math.max(a[0], b[0]) + limit;
            const sz0 = Math.min(a[1], b[1]) - limit, sz1 = Math.max(a[1], b[1]) + limit;
            let best = Infinity;
            for (const { f, minX, maxX, minZ, maxZ } of rings) {
                if (maxX < sx0 || minX > sx1 || maxZ < sz0 || minZ > sz1) continue; // too far to matter
                for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
                    best = Math.min(best, segDist(a, b, f[j], f[i]));
                    if (best === 0) return 0;
                }
            }
            return best;
        },
    };
}

function pointSeg([px, pz]: XZ, [ax, az]: XZ, [bx, bz]: XZ) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
    return Math.hypot(ax + dx * u - px, az + dz * u - pz);
}

function segDist(a: XZ, b: XZ, c: XZ, d: XZ) {
    const cross = (o: XZ, p: XZ, q: XZ) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) return 0; // they cross
    return Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b));
}

const isForest = (hint: string | undefined) => hint !== undefined && hint[0] === 'f';
const isGarden = (hint: string | undefined) => hint === undefined || hint === 'g' || hint === 'p';

export type HerdOpts = {
    /** metres to keep from walls and shores */
    clear: number;
    /** how far a member stands from the herd's spot: [min, extra] for the leader-relative offset */
    spread: [number, number];
    /** jitter of a spot around the pool point: on a street, near its middle; in woods, beside the trunk */
    jitter: [number, number];
    tries: number;
    period: [number, number];
};
const WOODS: HerdOpts = { clear: CLEAR, spread: [1.5, 2.5], jitter: [2, 3], tries: 3, period: [40, 40] };
const STREET: HerdOpts = { clear: STREET_CLEAR, spread: [0.8, 0.7], jitter: [0, 1], tries: 8, period: [40, 40] };

/** One herd that moves between spots picked from `pool` near a home picked from `homes`; every
 *  spot sees every other one (no house or water in between), so any move is a straight walk. The
 *  members are the leader first, then the rest (`young` ones are smaller and stay close). */
export function buildHerd(t: GenTile, r: () => number, id: string, pool: XZ[], homes: XZ[], adults: number, young: number, o: HerdOpts, youngScale = 0.45): Herd | null {
    const home = homes[Math.floor(r() * homes.length)];
    const near = pool.filter(([x, z]) => Math.hypot(x - home[0], z - home[1]) < ROAM);
    const walls = obstaclesNear(t, home, ROAM + 10);
    const spots: XZ[] = [];
    for (let i = 0; i < MAX_SPOTS * o.tries && spots.length < MAX_SPOTS && near.length; i++) {
        const [x, z] = near[Math.floor(r() * near.length)];
        const a = r() * Math.PI * 2, d = o.jitter[0] + r() * o.jitter[1];
        const p: XZ = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        if (walls.inside(p) || walls.clearance(p, p) < o.clear) continue;
        if (spots.every((q) => walls.clearance(p, q) >= o.clear)) spots.push(p);
    }
    if (!spots.length) return null;
    const members: Member[] = [];
    for (let i = 0; i < adults + young; i++) {
        const y = i >= adults;
        const a = r() * Math.PI * 2, d = i === 0 ? 0 : y ? 0.5 + r() * 1.2 : o.spread[0] + r() * o.spread[1];
        const m: Member = { ox: Math.cos(a) * d, oz: Math.sin(a) * d, phase: r() * 100 };
        if (y) { m.young = true; m.scale = youngScale * (0.9 + r() * 0.2); }
        members.push(m);
    }
    const period = o.period[0] + r() * o.period[1];
    return { id, spots, members, period, shift: r() * period, seed: Math.floor(r() * 2 ** 31) };
}

export function makeHerds(t: GenTile): Herd[] {
    const r = rng(hashStr(`deer:${t.id}`));
    const forest: XZ[] = [], garden: XZ[] = [];
    for (const [x, z, , hint] of t.trees) {
        if (isForest(hint)) forest.push([x, z]);
        else if (isGarden(hint)) garden.push([x, z]);
    }
    const herds: Herd[] = [];
    const add = (pool: XZ[], size: number, street = false, homes: XZ[] = pool) => {
        const h = buildHerd(t, r, `${t.id}#${herds.length}`, pool, homes, size, 0, street ? STREET : WOODS);
        if (h) herds.push(h);
    };
    if (forest.length >= 60) {
        const n = 1 + (r() < Math.min(0.7, forest.length / 2500) ? 1 : 0);
        for (let i = 0; i < n; i++) add(forest, 1 + Math.floor(r() * 3) + (r() < 0.15 ? 1 : 0));
    }
    if (garden.length >= 8 && r() < 0.3) add(garden, r() < 0.5 ? 1 : 2);
    // streets and squares: always in the town centre, now and then elsewhere in town
    const { streets, squares } = streetSpots(t);
    const centre = inCentre(t.tx, t.ty);
    if (streets.length >= 30 && (r() < 0.45 || centre)) add(streets, r() < 0.7 ? 1 : 2, true, squares.length ? squares : streets);
    return herds;
}

/** The tiles in the middle of each town of the region (town/region.json; Älmhult's is its station's, 0, 0). */
const CENTRES = (region.towns as { x: number; z: number }[]).map((c) => tileOfWorld(c.x, c.z));
/** Whether tile (tx, ty) is in a town's centre, within one tile of its middle: there the street deer,
 *  boar and rabbits always are (and now and then elsewhere). The same for every client: plain data. */
export const inCentre = (tx: number, ty: number) => CENTRES.some((c) => Math.abs(tx - c.tx) <= 1 && Math.abs(ty - c.ty) <= 1);

/** Candidate spots on the tile's streets (every STEP metres) and squares; squares are also
 *  pedestrian streets and living streets, where a street herd prefers to start. */
function streetSpots(t: GenTile): { streets: XZ[]; squares: XZ[] } {
    const out: XZ[] = [], sq: XZ[] = [];
    for (const road of t.roads) {
        if (!STREETS.has(road.kind) || road.tunnel || road.bridge) continue;
        const square = road.kind === 'pedestrian' || road.kind === 'living_street';
        const p = road.pts;
        for (let i = 0; i + 1 < p.length; i++) {
            const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az);
            for (let s = 0; s < l; s += STEP) {
                const q: XZ = [ax + ((bx - ax) * s) / l, az + ((bz - az) * s) / l];
                out.push(q);
                if (square) sq.push(q);
            }
        }
    }
    // squares (mapped as parking or pedestrian areas): their middle, if it lies inside
    for (const a of t.areas) {
        if (a.kind !== 'parking' && a.kind !== 'pedestrian') continue;
        const n = a.ring.length;
        const c: XZ = [a.ring.reduce((s, q) => s + q[0], 0) / n, a.ring.reduce((s, q) => s + q[1], 0) / n];
        let inside = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
            const [xi, zi] = a.ring[i], [xj, zj] = a.ring[j];
            if ((zi > c[1]) !== (zj > c[1]) && c[0] < ((xj - xi) * (c[1] - zi)) / (zj - zi) + xi) inside = !inside;
        }
        if (inside) { out.push(c); sq.push(c); }
    }
    const within = ([x, z]: XZ) => x >= t.bounds.minX && x < t.bounds.maxX && z >= t.bounds.minZ && z <= t.bounds.maxZ;
    return { streets: out.filter(within), squares: sq.filter(within) };
}

/** Spot index of a herd for move number k (deterministic). */
function spotAt(h: Herd, k: number): XZ {
    const i = (Math.imul((k | 0) ^ h.seed, 0x9e3779b1) >>> 7) % h.spots.length;
    return h.spots[i];
}

const smooth = (u: number) => u * u * (3 - 2 * u);

/** A car at one moment: its middle, heading (unit vector) and length (traffic/passing.ts). */
export type Passing = { x: number; z: number; hx: number; hz: number; len: number };
export const CAR_NEAR = 30;  // metres ahead of a car within which animals step out of its way
export const CAR_CLEAR = 3;  // metres from a car's centre line they keep
const CAR_BEHIND = 20;       // metres behind a car over which they drift back

/**
 * Where an animal at (x, z) stands once it has stepped out of the way of the cars: sideways off
 * the path of every car coming within CAR_NEAR, to CAR_CLEAR from its centre line, and back
 * again once the car has gone by. A pure function of the cars at one moment, so every client
 * moves the same animal the same way; it changes smoothly as the cars drive on.
 */
export function keepClear(x: number, z: number, cars: Passing[], n: number, out: XZ): XZ {
    let ox = 0, oz = 0;
    for (let i = 0; i < n; i++) {
        const c = cars[i];
        const dx = x - c.x, dz = z - c.z;
        const along = dx * c.hx + dz * c.hz;
        const back = -c.len / 2;
        if (along > CAR_NEAR || along < back - CAR_BEHIND) continue;
        const lat = dx * -c.hz + dz * c.hx; // to the car's right
        const off = Math.abs(lat);
        if (off >= CAR_CLEAR) continue;
        const w = along > 10 ? (CAR_NEAR - along) / (CAR_NEAR - 10) : along < back ? 1 - (back - along) / CAR_BEHIND : 1;
        const push = (CAR_CLEAR - off) * smooth(w) * (lat >= 0 ? 1 : -1);
        ox += -c.hz * push; oz += c.hx * push;
    }
    out[0] = x + ox; out[1] = z + oz;
    return out;
}

/** Where member m of herd h is at time t (seconds on the shared clock). */
export function deerPose(h: Herd, m: number, t: number, out: DeerPose): DeerPose {
    const mem = h.members[m];
    const s = t + h.shift;
    const k = Math.floor(s / h.period), u = s - k * h.period;
    const [ax, az] = spotAt(h, k - 1), [bx, bz] = spotAt(h, k);
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
    const speed = Math.max(WALK, d / (h.period * MAX_WALK_SHARE));
    const start = m * 1.2 + (mem.phase % 1.5);           // followers set off a little later
    const walk = d / speed;
    const pathYaw = d > 0.01 ? Math.atan2(-dx, -dz) : 0;
    const w = d > 0.01 ? Math.min(Math.max((u - start) / walk, 0), 1) : 1;
    const e = smooth(w);
    out.x = ax + dx * e + mem.ox;
    out.z = az + dz * e + mem.oz;
    out.moving = w > 0 && w < 1;
    out.speed = out.moving ? speed * 6 * w * (1 - w) : 0; // derivative of smoothstep, scaled
    if (w < 1) out.yaw = pathYaw;
    else {
        // grazing: drifts slowly around, starting from the direction it arrived in
        const g = u - start - walk;
        out.yaw = pathYaw + 0.7 * (Math.sin(g * 0.05 + mem.phase) - Math.sin(mem.phase));
    }
    // head down most of the time while grazing, up now and then to look around
    out.graze = w < 1 ? 0 : (Math.sin(t * 0.21 + mem.phase) + Math.sin(t * 0.077 + mem.phase * 2) > -0.6 ? 1 : 0);
    return out;
}
