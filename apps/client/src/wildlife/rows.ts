// Birds in a row: on the ridge of a pitched roof, along the edge of a flat one, on a street lamp's arm. How high a
// roof is there is looked up on the roof as it is drawn, so nobody sits in a chimney or in the air. Pure.
import { addBuilding, MeshBuilder, roofParts, type GenBuilding, type GenTile } from '@elmhood/town-kit';
import { hashString } from '@elmhood/protocol';
import { isVilla } from '../../../../packages/town-kit/src/house-look.ts';
import { rng } from '../world/nature/rand.ts';
import { siteOf, type Site } from '../world/site.ts';
import { sampleGrid } from '../world/terrain.ts';
import { postOf } from '../world/props/lampArm.ts';
import { isMadeUp } from '../world/props/lampsAside.ts';
import { chance } from './forage.ts';
import type { BirdPose, Flock, Perch } from './birds.ts';

type P3 = { x: number; y: number; z: number };
/** How far apart they sit (m). */
export const APART = { jackdaw: 0.42, sparrow: 0.24 } as const;
/** So far from the flock's first tree (m), so many at most, and so many roofs looked at for them. */
const NEAR = 75, MOST = 3, LOOKED = 6;
/** A roof as even as this along a row is one line (m), looked up so often along it (m). */
const EVEN = 0.05, EVERY = 0.3;

/** A row of `n` places from the middle of a..b out, or null where there is no room. */
function rowOn(f: Flock, at: (u: number) => P3, u0: number, u1: number, along: number): Perch | null {
    const n = f.birds.length, gap = APART[f.kind], long = (n - 1) * gap;
    if (u1 - u0 < long) return null;
    const mid = (u0 + u1) / 2, m = at(mid);
    // (in no order, and not quite evenly)
    const row = Array.from({ length: n }, (_, i) => at(mid - long / 2 + ((i * (n > 2 && n % 3 ? 3 : 1)) % n) * gap + (chance(f, i, 0, 9) - 0.5) * gap * 0.3));
    return { ...m, r: long / 2, h: 0, row, along };
}

/** The street lamps near a flock that it sits on. */
export function onLamps(t: GenTile, f: Flock): Perch[] {
    const r = rng(hashString(`lamps:${f.id}`)), home = f.trees[0]!, villas = t.buildings.filter(isVilla), out: Perch[] = [];
    // (one whose place is made up may stand aside for a garden's drive: props/lampsAside.ts)
    const lamps = t.props.filter((p) => p.kind === 'lamp' && Math.hypot(p.p[0] - home.x, p.p[1] - home.z) < NEAR
        && !(isMadeUp(p) && villas.some((b) => Math.hypot(b.obb.cx - p.p[0], b.obb.cz - p.p[1]) < 45)));
    while (lamps.length && out.length < MOST) {
        const p = lamps.splice(Math.floor(r() * lamps.length), 1)[0]!, a = p.a ?? 0, h = p.h ?? 7, arm = postOf(h), top = (p.y ?? p.top ?? sampleGrid(t.terrain[0], p.p[0], p.p[1])) + h + arm.r;
        const c = rowOn(f, (u) => ({ x: p.p[0] + Math.sin(a) * u, y: top + arm.at(u / arm.out), z: p.p[1] + Math.cos(a) * u }), 0.12, arm.out - 0.1, a);
        if (c) out.push(c);
    }
    return out;
}

/** The height of what is drawn of a building over any point (−Infinity: nothing). */
export function topOf(b: GenBuilding, site: Site) {
    const m = new MeshBuilder(), opts = site.door(b);
    addBuilding(m, b, { ...opts, details: { solid: new MeshBuilder(), site: opts } });
    const v = m.trimesh().vertices;
    return (x: number, z: number) => {
        let top = -Infinity;
        for (let i = 0; i < v.length; i += 9) {
            const ax = v[i]!, az = v[i + 2]!, bx = v[i + 3]!, bz = v[i + 5]!, cx = v[i + 6]!, cz = v[i + 8]!, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
            if (Math.abs(d) < 1e-6) continue;
            const p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
            if (p >= -1e-6 && q >= -1e-6 && p + q <= 1 + 1e-6) top = Math.max(top, p * v[i + 1]! + q * v[i + 4]! + (1 - p - q) * v[i + 7]!);
        }
        return top;
    };
}

/** Where a row could sit on a building: the ridge, or on a flat roof its longest side just within the edge; from a, `long` m along (dx, dz). */
function lineOn(b: GenBuilding): { x: number; z: number; dx: number; dz: number; long: number } | null {
    if (b.roof.height > 0) {
        if (b.roof.shape !== 'gabled') return null;
        const p = roofParts(b)?.[0];
        if (!p) return null;
        const dx = Math.cos(p.angle), dz = Math.sin(p.angle);
        return { x: p.cx + dx * (p.u0 + 0.3), z: p.cz + dz * (p.u0 + 0.3), dx, dz, long: p.u1 - p.u0 - 0.6 };
    }
    const ring = b.footprint;
    let best = 0, out: ReturnType<typeof lineOn> = null, area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j]![0] * ring[i]![1] - ring[i]![0] * ring[j]![1];
    for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i]!, [bx, bz] = ring[(i + 1) % ring.length]!, L = Math.hypot(bx - ax, bz - az);
        if (L <= best || L < 2) continue;
        const dx = (bx - ax) / L, dz = (bz - az) / L, s = Math.sign(area) * 0.1;   // on the metal along the edge
        best = L;
        out = { x: ax + dx * 0.5 - dz * s, z: az + dz * 0.5 + dx * s, dx, dz, long: L - 1 };
    }
    return out;
}

/** The roofs near a flock that it sits on; a step for each roof looked at. */
export function* onRoofs(t: GenTile, f: Flock, hand?: { has(id: string): boolean }): Generator<void, Perch[]> {
    const r = rng(hashString(`roofs:${f.id}`)), home = f.trees[0]!, out: Perch[] = [], need = (f.birds.length - 1) * APART[f.kind];
    const near = t.buildings.filter((b) => !hand?.has(b.id) && b.area > 50 && b.height > 2.4 && b.kind !== 'roof' && b.kind !== 'carport' && Math.hypot(b.obb.cx - home.x, b.obb.cz - home.z) < NEAR);
    const site = near.length ? siteOf(t) : null;
    for (let i = 0; i < LOOKED && near.length && out.length < MOST; i++) {
        const b = near.splice(Math.floor(r() * near.length), 1)[0]!, l = lineOn(b);
        if (!l || l.long < need) continue;
        const top = topOf(b, site!), at = (u: number): P3 => ({ x: l.x + l.dx * u, y: 0, z: l.z + l.dz * u });
        // the longest even stretch of it: no chimney, no other roof running into it
        let from = 0, y = NaN, best = [0, -1, 0] as [number, number, number];
        for (let u = 0; u <= l.long; u += EVERY) {
            const p = at(u), h = top(p.x, p.z);
            if (!(Math.abs(h - y) < EVEN)) { from = u; y = h; }
            if (Number.isFinite(y) && u - from > best[1] - best[0]) best = [from, u, y];
        }
        yield;
        const c = rowOn(f, (u) => ({ ...at(u), y: best[2] }), best[0], best[1], Math.atan2(l.dx, l.dz));
        if (c) out.push(c);
    }
    return out;
}

/** Bird `m` of a flock in a row, at time `t` (s): across it, some the other way round, a look about now and then. */
export function inRow(f: Flock, m: number, p: Perch, t: number, out: BirdPose) {
    const b = f.birds[m]!, q = p.row![m]!, s = (t + b.phase) / 2.7, n = Math.floor(s), u = (s - n) * 2.7;
    out.x = q.x; out.y = q.y; out.z = q.z;
    out.yaw = p.along! + Math.PI / 2 + (chance(f, m, 0, 5) < 0.75 ? 0 : Math.PI) + (chance(f, m, n >> 3, 6) - 0.5) * 0.5;
    out.pitch = 0.32; out.peck = out.hop = out.stride = 0;
    out.look = chance(f, m, n, 7) < 0.5 ? 0 : (chance(f, m, n * 2 + (u > 1.3 ? 1 : 0), 8) - 0.5) * 2;
    out.high = true; out.ground = out.flying = false;
}
