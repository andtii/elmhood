// Where the roe deer are. Like the trains, deer are not network entities: every client derives the
// same herds from the tile data and the same positions from the shared server clock, so all
// players see the same deer in the same place without any per-frame traffic.
//
// A tile gets herds by its trees: forest tiles one or two small herds that roam among the forest
// trees, and now and then a single deer or a pair visits the gardens in town. Each herd picks a
// new spot (near a tree, not on it) every period, walks there and grazes until the next one.
import type { GenTile } from '@elmhood/town-kit';
import { hashStr, rng } from '../world/nature/rand.ts';

export type XZ = [number, number];

export type Herd = {
    id: string;
    /** spots the herd moves between (world x, z) */
    spots: XZ[];
    /** per member: offset from the herd's spot, and a phase for its idle behaviour */
    members: { ox: number; oz: number; phase: number }[];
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

/** Building walls and shorelines near a point, for keeping herds clear of them. */
function obstaclesNear(t: GenTile, [hx, hz]: XZ, radius: number) {
    const rings: XZ[][] = [];
    const close = (ring: XZ[]) => ring.some(([x, z]) => Math.abs(x - hx) < radius + 200 && Math.abs(z - hz) < radius + 200);
    for (const b of t.buildings) if (close(b.footprint)) rings.push(b.footprint);
    for (const a of t.areas) if (a.kind === 'water' && close(a.ring)) rings.push(a.ring);
    return {
        inside: ([x, z]: XZ) => rings.some((f) => {
            let c = false;
            for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
                if ((f[i][1] > z) !== (f[j][1] > z) && x < ((f[j][0] - f[i][0]) * (z - f[i][1])) / (f[j][1] - f[i][1]) + f[i][0]) c = !c;
            }
            return c;
        }),
        /** Smallest distance from the segment a-b to any wall. */
        clearance: (a: XZ, b: XZ) => {
            let best = Infinity;
            for (const f of rings) for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
                best = Math.min(best, segDist(a, b, f[j], f[i]));
                if (best === 0) return 0;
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

export function makeHerds(t: GenTile): Herd[] {
    const r = rng(hashStr(`deer:${t.id}`));
    const forest: XZ[] = [], garden: XZ[] = [];
    for (const [x, z, , hint] of t.trees) {
        if (isForest(hint)) forest.push([x, z]);
        else if (isGarden(hint)) garden.push([x, z]);
    }
    const herds: Herd[] = [];
    const add = (pool: XZ[], size: number) => {
        const home = pool[Math.floor(r() * pool.length)];
        const near = pool.filter(([x, z]) => Math.hypot(x - home[0], z - home[1]) < ROAM);
        const walls = obstaclesNear(t, home, ROAM + 10);
        // every spot sees every other one (no house or water in between), so any move is a
        // straight walk; the herd spreads a few metres, hence the clearance
        const spots: XZ[] = [];
        for (let i = 0; i < MAX_SPOTS * 3 && spots.length < MAX_SPOTS && near.length; i++) {
            const [x, z] = near[Math.floor(r() * near.length)];
            const a = r() * Math.PI * 2, d = 2 + r() * 3; // beside the trunk, not in it
            const p: XZ = [x + Math.cos(a) * d, z + Math.sin(a) * d];
            if (walls.inside(p) || walls.clearance(p, p) < CLEAR) continue;
            if (spots.every((q) => walls.clearance(p, q) >= CLEAR)) spots.push(p);
        }
        if (!spots.length) return;
        const members = Array.from({ length: size }, (_, i) => {
            const a = r() * Math.PI * 2, d = i === 0 ? 0 : 1.5 + r() * 2.5;
            return { ox: Math.cos(a) * d, oz: Math.sin(a) * d, phase: r() * 100 };
        });
        const period = 40 + r() * 40;
        herds.push({ id: `${t.id}#${herds.length}`, spots, members, period, shift: r() * period, seed: Math.floor(r() * 2 ** 31) });
    };
    if (forest.length >= 60) {
        const n = 1 + (r() < Math.min(0.7, forest.length / 2500) ? 1 : 0);
        for (let i = 0; i < n; i++) add(forest, 1 + Math.floor(r() * 3) + (r() < 0.15 ? 1 : 0));
    }
    if (garden.length >= 8 && r() < 0.3) add(garden, r() < 0.5 ? 1 : 2);
    return herds;
}

/** Spot index of a herd for move number k (deterministic). */
function spotAt(h: Herd, k: number): XZ {
    const i = (Math.imul((k | 0) ^ h.seed, 0x9e3779b1) >>> 7) % h.spots.length;
    return h.spots[i];
}

const smooth = (u: number) => u * u * (3 - 2 * u);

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
