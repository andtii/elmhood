// The red squirrels in the town's trees (Squirrels.tsx draws them): which trees each has, and where it is at a moment of the shared clock: by a tree with something
// to eat, off over the grass in leaps to the next, up its trunk, a while there, and down again. The same for every client, nothing sent. What it does about the
// local player is each page's own (`Scare`). Pure, tested.
import { hashString } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { segDist } from '../../../../packages/protocol/src/segment.ts';
import { rng } from '../world/nature/rand.ts';
import { trunkAt } from '../world/nature/trunkLine.ts';
import { obstaclesNear, type XZ } from './herds.ts';

export type Tree = { x: number; z: number; /** its trunk at the ground (m) */ r: number; /** how far out its roots reach (else: none) */ foot?: number; /** the trunk's points (nature/trunkLine.ts), and how high up one may be (m) */ line?: readonly (readonly [number, number, number, number])[]; top?: number };
export type Squirrel = { id: string; trees: Tree[]; shift: number; seed: number };
/** `h`: over the ground (m). `up`: 0 on the ground, 1 head up on a trunk, -1 head down. `rear`: 1 along the trunk, between 0 and 1 in the leap on or off it. `sit`: 0..1. `v`: m/s along its way. */
export type SquirrelPose = { x: number; z: number; h: number; yaw: number; up: number; rear: number; sit: number; v: number; tree: number };
export const newSquirrelPose = (): SquirrelPose => ({ x: 0, z: 0, h: 0, yaw: 0, up: 0, rear: 0, sit: 0, v: 0, tree: 0 });

/** Those of the loaded tiles, for the probe. */
export const liveSquirrels = new Map<string, Squirrel[]>();

/** One goes round between so many trees, none farther from the next than this (m). */
const MOST = 5, FAR = 24, NEAR = 3.5;
/** So many of the tiles with trees enough have one, or two. */
const SHARE = 0.6, TWO = 0.3;
/** So far from the roots it eats, about (m). */
const EATS_AT = 1.3;
/** What it keeps clear of is so far from the line between two trees: it eats within that of them (m). */
const REACH = 1.8;
/** Seconds a round, and how it goes: leaps over the ground, climbs (m/s). */
export const ROUND = 34;
/** Ground it keeps off as it does houses. */
const HARD = new Set(['parking', 'bus_station', 'pedestrian', 'paved', 'platform', 'railway']);
const LEAPS = 3.2, CLIMBS = 1.5;

/** Those of a tile. `trees`: its town trees with trunks, no spruces (nobody sees one there). */
export function squirrelsOf(t: GenTile, trees: readonly Tree[]): Squirrel[] {
    const r = rng(hashString(`squirrel:${t.id}`)), out: Squirrel[] = [], taken = new Set<Tree>();
    if (trees.length < 3 || r() >= SHARE) return out;
    const many = r() < TWO ? 2 : 1, ways = t.roads.filter((w) => w.kind !== 'footway' && w.kind !== 'path');
    const solid = { ...t, buildings: [...t.buildings, ...t.areas.filter((a) => HARD.has(a.kind)).map((a) => ({ footprint: a.ring }))] } as GenTile;
    for (let k = 0; k < 14 && out.length < many; k++) {
        const home = trees[Math.floor(r() * trees.length)]!;
        if (taken.has(home)) continue;
        const walls = obstaclesNear(solid, [home.x, home.z], 3 * FAR), mine = [home];
        if (walls.inside([home.x, home.z])) continue;
        // over no street, through no house, past no other trunk
        const free = (a: Tree, b: Tree) => {
            const p: XZ = [a.x, a.z], q: XZ = [b.x, b.z];
            return walls.clearance(p, q) > REACH && ways.every((w) => w.pts.every((s, i) => { const e = w.pts[i + 1] ?? s; return Math.min(segDist(s[0], s[1], p, q), segDist(e[0], e[1], p, q), segDist(p[0], p[1], s, e), segDist(q[0], q[1], s, e)) > w.width / 2 + 1 && !cross(p, q, s, e); }))
                && trees.every((o) => o === a || o === b || segDist(o.x, o.z, p, q) > (o.foot ?? o.r) + 0.4);
        };
        for (const o of [...trees].sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z))) {
            if (mine.length >= MOST) break;
            if (taken.has(o) || mine.includes(o)) continue;
            // (from each of them it can go to every other)
            if (mine.every((m) => { const d = Math.hypot(m.x - o.x, m.z - o.z); return d < FAR && d > NEAR && free(m, o); })) mine.push(o);
        }
        if (mine.length < 2) continue;
        mine.forEach((m) => taken.add(m));
        out.push({ id: `squirrel:${t.id}:${out.length}`, trees: mine, shift: r() * ROUND, seed: Math.floor(r() * 2 ** 31) });
    }
    return out;
}
const cross = (a: XZ, b: XZ, c: XZ, d: XZ) => { const s = (p: XZ, q: XZ, o: XZ) => Math.sign((q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0])); return s(a, b, c) !== s(a, b, d) && s(c, d, a) !== s(c, d, b); };

const chance = (s: Squirrel, k: number, salt: number) => (hashString(`${s.seed}:${k}:${salt}`) >>> 0) / 4294967296;
/** The tree it goes to in round k: never the one it is by. */
export function treeAt(s: Squirrel, k: number): number {
    const n = s.trees.length, step = n > 3 ? (n % 2 ? 2 : 3) : 1;
    return ((((k * step + s.seed) % n) + n) % n);
}
/** Where it eats at the end of round k: beside that round's tree, on the side of the next. */
export function eatsAt(s: Squirrel, k: number, o: XZ): XZ {
    const a = s.trees[treeAt(s, k)]!, b = s.trees[treeAt(s, k + 1)]!, w = Math.atan2(b.x - a.x, b.z - a.z) + (chance(s, k, 1) - 0.5) * 1.2, d = footOf(a) - 0.1 + EATS_AT * (0.7 + 0.6 * chance(s, k, 2));
    o[0] = a.x + Math.sin(w) * d; o[1] = a.z + Math.cos(w) * d;
    return o;
}

const from: XZ = [0, 0], to: XZ = [0, 0];
const ease = (u: number) => u * u * (3 - 2 * u), yawOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** It leaps on to a trunk so high up and down again from there, over the roots (m). */
export const ON_AT = 0.68;
/** Where it leaps from and lands: so far from the tree's middle (m). */
const footOf = (t: Tree) => (t.foot ?? t.r) + 0.12;
const mid: [number, number, number] = [0, 0, 0];
/** On `t`'s bark, `h` up, `w` the side it is on (as atan2(dx, dz) out from the trunk), going up (1) or down (-1); under ON_AT in the leap between it and the ground. */
export function onBark(t: Tree, w: number, h: number, up: number, o: SquirrelPose): SquirrelPose {
    if (t.line) trunkAt(t.line, Math.max(h, ON_AT), mid); else { mid[0] = mid[1] = 0; mid[2] = t.r; }
    const e = Math.min(1, h / ON_AT), out = mid[2] * 0.92, sin = Math.sin(w), cos = Math.cos(w), f = footOf(t), far = f + (out - f) * e;
    o.x = t.x + mid[0] * e + sin * far; o.z = t.z + mid[1] * e + cos * far;
    o.h = h + 0.1 * Math.sin(Math.PI * e); o.up = up; o.rear = e; o.sit = 0;
    // (along the trunk it is turned as it goes up; in the leap it looks the way it goes)
    o.yaw = e < 1 && up < 0 ? yawOf(sin, cos) : yawOf(-sin, -cos);
    return o;
}

/** Where one is at `t` (s on the shared clock). */
export function squirrelPose(s: Squirrel, t: number, o: SquirrelPose): SquirrelPose {
    const T = t + s.shift, k = Math.floor(T / ROUND), i = treeAt(s, k), tree = s.trees[i]!;
    let u = T - k * ROUND;
    eatsAt(s, k - 1, from); eatsAt(s, k, to);
    const w0 = Math.atan2(from[0] - tree.x, from[1] - tree.z), w1 = Math.atan2(to[0] - tree.x, to[1] - tree.z), foot = footOf(tree), fx = tree.x + Math.sin(w0) * foot, fz = tree.z + Math.cos(w0) * foot;
    const far = Math.hypot(fx - from[0], fz - from[1]), runs = far / LEAPS, high = Math.min(tree.top ?? 9, 2 + 1.6 * chance(s, k, 3)), climbs = high / CLIMBS, stays = 3 + 5 * chance(s, k, 4);
    o.tree = i; o.sit = o.up = o.h = o.v = o.rear = 0;
    if (u < runs) {
        // over the grass, a stop on the way to look round
        const at = 0.35 + 0.3 * chance(s, k, 5), e = u / runs, q = e < at ? ease(e / at) * at : at + ease((e - at) / (1 - at)) * (1 - at), d = 0.01;
        const q2 = e + d < at ? ease((e + d) / at) * at : at + ease(Math.min(1, (e + d - at) / (1 - at))) * (1 - at);
        o.x = from[0] + (fx - from[0]) * q; o.z = from[1] + (fz - from[1]) * q;
        o.yaw = yawOf(fx - from[0], fz - from[1]); o.v = ((q2 - q) * far) / (d * runs);
        return o;
    }
    u -= runs;
    // up round the trunk, a while with its head up, and down on the side it goes off to
    let turn = w1 - w0; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    const top = w0 + turn * 0.5 + (chance(s, k, 6) < 0.5 ? 0.7 : -0.7);
    if (u < climbs) { const e = u / climbs; onBark(tree, w0 + (top - w0) * ease(e), high * e, 1, o); o.v = CLIMBS; return o; }
    u -= climbs;
    if (u < stays) return onBark(tree, top, high, u < stays - 0.5 ? 1 : 1 - 4 * (u - stays + 0.5), o);
    u -= stays;
    if (u < climbs) { const e = u / climbs; onBark(tree, top + (w1 - top) * ease(e), high * (1 - e), -1, o); o.v = CLIMBS; return o; }
    u -= climbs;
    // two leaps off, and there it sits and eats
    const hop = 0.7, gx = tree.x + Math.sin(w1) * foot, gz = tree.z + Math.cos(w1) * foot, e = ease(Math.min(1, u / hop));
    o.x = gx + (to[0] - gx) * e; o.z = gz + (to[1] - gz) * e;
    o.v = u < hop ? Math.hypot(to[0] - gx, to[1] - gz) / hop : 0;
    o.yaw = yawOf(to[0] - gx, to[1] - gz) + (u < hop ? 0 : 0.6 * Math.sin((u - hop) * 0.35));
    const left = ROUND - runs - 2 * climbs - stays - u;
    o.sit = Math.max(0, Math.min(1, (u - hop) / 0.4, left / 0.4));
    return o;
}

/** What one page's squirrel does about its player: off to the nearest of its trees, up on the far side of it until they have gone, and home to where the clock has it. */
export type Scare = { does: '' | 'runs' | 'hides' | 'home'; /** where it is on the ground */ x: number; z: number; /** the tree it went for, the side of it it is on, how high */ tree: number; w: number; h: number; /** s since they left */ calm: number };
export const newScare = (): Scare => ({ does: '', x: 0, z: 0, tree: 0, w: 0, h: 0, calm: 0 });
/** It is off when somebody is so near, and comes down when they are so far away for so long (m, s); how high it goes, and how fast it runs. */
export const SCARES = 4.5;
const GONE = 8, QUIET = 3, HIGH = 3.2, BOLTS = 5;
const round = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** `dt` s on, the player at (px, pz): `o` is where the clock has it, and becomes where this page does. Whether that is another place. */
export function scared(s: Squirrel, c: Scare, dt: number, px: number, pz: number, o: SquirrelPose): boolean {
    const x = c.does ? c.x : o.x, z = c.does ? c.z : o.z;
    if ((!c.does && o.h < 1.5 || c.does === 'home') && Math.hypot(x - px, z - pz) < SCARES) {
        const far = (t: Tree) => Math.hypot(t.x - x, t.z - z);
        c.tree = s.trees.reduce((m, t, i) => (far(t) < far(s.trees[m]!) ? i : m), 0);
        c.x = x; c.z = z; c.h = c.does ? 0 : o.h; c.calm = 0; c.does = c.h > 0.05 ? 'hides' : 'runs';
        c.w = Math.atan2(x - s.trees[c.tree]!.x, z - s.trees[c.tree]!.z);
    }
    if (!c.does) return false;
    const t = s.trees[c.tree]!;
    /** a stretch over the ground to a point; whether it is there */
    const goes = (tx: number, tz: number) => {
        const dx = tx - c.x, dz = tz - c.z, l = Math.hypot(dx, dz), m = Math.min(l, BOLTS * dt);
        if (l > 1e-6) { c.x += (dx / l) * m; c.z += (dz / l) * m; o.yaw = yawOf(dx, dz); }
        o.x = c.x; o.z = c.z; o.h = o.up = o.sit = o.rear = 0; o.v = BOLTS;
        return l <= BOLTS * dt;
    };
    if (c.does === 'runs') {
        if (goes(t.x + Math.sin(c.w) * footOf(t), t.z + Math.cos(c.w) * footOf(t))) c.does = 'hides';
        o.tree = c.tree;
        return true;
    }
    if (c.does === 'hides') {
        const on = o.h < 0.05;
        c.calm = Math.hypot(t.x - px, t.z - pz) > GONE ? c.calm + dt : 0;
        const down = c.calm > QUIET && on, was = c.h, turn = down ? 0 : round(Math.atan2(t.x - px, t.z - pz) - c.w);
        c.w += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
        c.h = Math.max(0, Math.min(HIGH, t.top ?? HIGH, c.h + (down ? -2 : 2.4) * dt));
        onBark(t, c.w, c.h, down ? -1 : 1, o);
        o.v = c.h !== was || Math.abs(turn) > 0.1 ? CLIMBS : 0; o.tree = c.tree;
        c.x = t.x + Math.sin(c.w) * footOf(t); c.z = t.z + Math.cos(c.w) * footOf(t);
        if (down && c.h === 0) c.does = 'home';
        return true;
    }
    const bx = o.x, bz = o.z;
    if (goes(bx, bz)) c.does = '';
    return true;
}
