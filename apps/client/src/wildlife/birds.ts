// Where the birds are. Small flocks sit in the crowns of a tile's trees and now and then fly
// together to another tree nearby, in a low arc. Two kinds: jackdaws (kajor) in bigger, slower
// flocks in town, and sparrows (gråsparvar / pilfinkar) in small quick ones, in town and woods.
// Like the deer, the flocks are derived from the tile data and the shared clock, so every client
// sees the same birds; scaring a flock off (birdPose's `scare`) is local to one client.
import { hashString } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../world/nature/rand.ts';
import { placeTrees, type TreeInst } from '../world/nature/placement.ts';

export type BirdKind = 'jackdaw' | 'sparrow';

/** A tree a flock can sit in: its crown as an ellipsoid (world centre, radius `r` across and half
 *  height `h`). Birds sit on its top surface, where they are seen against the sky. */
export type Perch = { x: number; y: number; z: number; r: number; h: number };

export type Bird = { a: number; d: number; dy: number; phase: number; delay: number };

export type Flock = {
    id: string;
    kind: BirdKind;
    trees: Perch[];
    birds: Bird[];
    period: number;   // seconds per tree
    shift: number;
    seed: number;
};

/** Crown of each species of tree at reference size (scale 1), from species.ts: centre height,
 *  radius and half height, where the leaves read as solid from the ground. */
const CROWN: Record<string, { y: number; r: number; h: number }> = {
    linden: { y: 7.4, r: 3.5, h: 3.8 },
    maple: { y: 6.6, r: 4.1, h: 3.3 },
    birch: { y: 9.2, r: 2.3, h: 3.7 },
    spruce: { y: 11.5, r: 1.8, h: 5.0 },
    pine: { y: 14.5, r: 2.4, h: 1.9 },
};

export const KINDS: Record<BirdKind, { speed: number; size: [number, number]; period: [number, number]; flap: number }> = {
    jackdaw: { speed: 9, size: [5, 6], period: [45, 50], flap: 4.5 },
    sparrow: { speed: 7, size: [3, 4], period: [25, 30], flap: 12 },
};

const SPREAD = 110;      // metres: how far a flock's trees lie from its home tree
const MIN_APART = 12;    // metres between two trees of a flock
const MAX_TREES = 10;

export function perchOf(t: TreeInst): Perch {
    const c = CROWN[t.sp] ?? CROWN.linden;
    return { x: t.x, y: t.y + c.y * t.sy, z: t.z, r: c.r * t.s, h: c.h * t.sy };
}

function buildFlock(r: () => number, id: string, kind: BirdKind, pool: TreeInst[]): Flock | null {
    if (!pool.length) return null;
    const home = pool[Math.floor(r() * pool.length)];
    const near = pool.filter((p) => Math.hypot(p.x - home.x, p.z - home.z) < SPREAD);
    const trees: Perch[] = [perchOf(home)];
    for (let i = 0; i < MAX_TREES * 6 && trees.length < MAX_TREES; i++) {
        const p = perchOf(near[Math.floor(r() * near.length)]);
        if (trees.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= MIN_APART)) trees.push(p);
    }
    if (trees.length < 2) return null;
    const K = KINDS[kind];
    const n = K.size[0] + Math.floor(r() * K.size[1]);
    const birds: Bird[] = [];
    for (let i = 0; i < n; i++) birds.push({ a: r() * Math.PI * 2, d: 0.1 + r() * 0.65, dy: -0.15 + r() * 0.2, phase: r() * 100, delay: r() * 1.4 });
    const period = K.period[0] + r() * K.period[1];
    return { id, kind, trees, birds, period, shift: r() * period, seed: Math.floor(r() * 2 ** 31) };
}

export function makeFlocks(t: GenTile): Flock[] {
    const r = rng(hashString(`birds:${t.id}`));
    const all = placeTrees(t);
    const town = all.filter((_, i) => (t.trees[i][3] ?? 'g')[0] !== 'f');
    const woods = all.filter((_, i) => (t.trees[i][3] ?? 'g')[0] === 'f');
    const out: Flock[] = [];
    const add = (kind: BirdKind, pool: TreeInst[]) => { const f = buildFlock(r, `${t.id}*${out.length}`, kind, pool); if (f) out.push(f); };
    if (town.length >= 6) {
        add('sparrow', town);
        if (town.length >= 20) add('jackdaw', town);
        if (town.length >= 60 && r() < 0.6) add('sparrow', town);
    }
    if (woods.length >= 40) add('sparrow', woods);
    return out;
}

/** Index of the tree a flock sits in during its move number k (never the same twice in a row). */
export function treeAt(f: Flock, k: number): number {
    const n = f.trees.length;
    if (n === 2) return k & 1;
    const h = (k: number) => (Math.imul((k | 0) ^ f.seed, 0x9e3779b1) >>> 7) % n;
    if ((k & 1) === 0) return h(k);
    // odd moves step around both even neighbours, which are plain hashes
    const a = h(k - 1), b = h(k + 1);
    let i = h(k);
    while (i === a || i === b) i = (i + 1) % n;
    return i;
}

export type BirdPose = { x: number; y: number; z: number; yaw: number; pitch: number; flying: boolean; k: number };

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Seconds a flight from tree a to tree b takes. */
export function flightTime(f: Flock, a: Perch, b: Perch) {
    return Math.hypot(b.x - a.x, b.z - a.z) / KINDS[f.kind].speed + 1.2;
}

function seat(f: Flock, b: Bird, p: Perch, t: number, out: BirdPose) {
    out.x = p.x + Math.cos(b.a) * b.d * p.r;
    out.z = p.z + Math.sin(b.a) * b.d * p.r;
    out.y = p.y + p.h * Math.sqrt(1 - b.d * b.d) + b.dy;   // on top of the crown
    // turns now and then on its branch, in quick hops
    out.yaw = b.a + Math.round(Math.sin(t * 0.23 + b.phase) * 2) * 0.9;
    out.pitch = 0.2;
    out.flying = false;
}

function fly(b: Bird, a: Perch, c: Perch, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, w: number, out: BirdPose) {
    const e = 0.5 * w + 0.5 * smooth(w);
    const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
    const arc = (2 + d * 0.12) * 4 * w * (1 - w);
    const side = Math.sin(w * Math.PI * 2 + b.phase) * 0.9 * Math.sin(Math.PI * w);
    const nx = d > 0 ? -dz / d : 0, nz = d > 0 ? dx / d : 0;
    out.x = from.x + dx * e + nx * side;
    out.z = from.z + dz * e + nz * side;
    out.y = from.y + (to.y - from.y) * e + arc;
    out.yaw = Math.atan2(-dx, -dz);
    const climb = (to.y - from.y) / Math.max(d, 1) + (2 + d * 0.12) * 4 * (1 - 2 * w) / Math.max(d, 1);
    out.pitch = Math.max(-0.6, Math.min(0.6, Math.atan(climb)));
    out.flying = w > 0 && w < 1;
    void a; void c;
}

// the bird's places in its two trees (birdPose alone uses them, in one go)
const pa = { x: 0, y: 0, z: 0 }, pb = { x: 0, y: 0, z: 0 };

/**
 * Where bird m of flock f is at time t (seconds on the shared clock). During move k the flock sits
 * in tree k and, at the end of the period, flies to tree k + 1, each bird a moment after the other.
 * `scare` (local to a client): the flock was flushed at time `at` during move `k`, so it flies to
 * tree k + 1 right away and waits there for the next move.
 */
export function birdPose(f: Flock, m: number, t: number, out: BirdPose, scare?: { k: number; at: number }): BirdPose {
    const b = f.birds[m];
    const s = t + f.shift;
    const k = Math.floor(s / f.period), u = s - k * f.period;
    out.k = k;
    const A = f.trees[treeAt(f, k)], B = f.trees[treeAt(f, k + 1)];
    const D = flightTime(f, A, B);
    seat(f, b, A, t, out); pa.x = out.x; pa.y = out.y; pa.z = out.z;
    seat(f, b, B, t, out); pb.x = out.x; pb.y = out.y; pb.z = out.z;
    const start = scare && scare.k === k ? scare.at + f.shift - k * f.period + b.delay * 0.4 : f.period - D - 1.4 + b.delay;
    const w = (u - start) / (D - 0.2);
    if (w <= 0) seat(f, b, A, t, out);
    else if (w >= 1) seat(f, b, B, t, out);
    else fly(b, A, B, pa, pb, w, out);
    return out;
}
