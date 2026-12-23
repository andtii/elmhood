// The cats at the villas: about one house in ten has one. Which house, its coat and its places in the garden follow from the house's id
// alone, and it goes from one place to the next as the herds do (herds.ts), so everybody sees the same cat in the same place. What it does
// about the local player is each page's own. The places are worked out in the tile worker, which knows the garden. Pure, tested.
import { hashString, wrapAngle } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { edgeDist, segDist } from '../../../../packages/protocol/src/segment.ts';
import { rng } from '../world/nature/rand.ts';
import type { Garden, ThingKind } from '../world/gardens/plan.ts';
import type { Site } from '../world/site.ts';
import type { Doing } from '../pets/models.ts';
import { deerPose, spotAt, type DeerPose, type Herd } from './herds.ts';

/** So many of the houses have a cat, and it has so many places at most. */
export const SHARE = 0.1;
const PLACES = 6, TRIES = 60;
/** It keeps so far off a wall, a street's edge (its pavement counted in), a path or a drive where it sits, and a fence (m). */
const WALL = 0.45, STREET = 2.6, PATH = 0.2, FENCE = 0.45;
/** What it can't sit on or walk through, by how far it is out from its middle (m); all else in a garden: 0.7. */
const WIDE: Partial<Record<ThingKind, number>> = { shed: 2.4, playhouse: 1.7, trampoline: 2, swing: 1.8, table: 1.4, greenhouse: 2.2, car: 2.6 };

/** The cats of a tile's gardens. `site`: what stands in the tile. */
export function catsOf(t: Pick<GenTile, 'bounds'>, gardens: readonly Garden[], site: Site): Herd[] {
    const out: Herd[] = [], { minX, maxX, minZ, maxZ } = t.bounds;
    for (const g of gardens) {
        // (a garden without an id belongs to a house in the next tile; one with a deck or a cellar drive isn't level)
        const door = g.doors?.find((d) => d.nx !== undefined);
        if (!g.id || !door || g.decks?.length || g.down) continue;
        const seed = hashString(`cat:${g.id}`), r = rng(seed);
        if (r() >= SHARE) continue;
        const xs = g.plot.map((p) => p[0]), zs = g.plot.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        const near = site.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 3);
        const mine = <T>(of: (o: Garden) => readonly T[]) => gardens.flatMap((o) => (o.plot.some(([x, z]) => x > x0 - 9 && x < x1 + 9 && z > z0 - 9 && z < z1 + 9) || o === g ? of(o) : []));
        const fences = mine((o) => o.fences), things = mine((o) => o.things), strips = mine((o) => o.strips);
        const free = (x: number, z: number) => x > minX + 0.5 && x < maxX - 0.5 && z > minZ + 0.5 && z < maxZ - 0.5 && inRing(g.plot, x, z)
            && !near.houses.some(({ it }) => inRing(it.footprint, x, z) || edgeDist(it.footprint, x, z) < WALL)
            && !near.onRoad(x, z, STREET, false) && !near.onRoad(x, z, 0.3) && !near.onArea(x, z) && !near.onTrack(x, z, 5) && !near.atBarrier(x, z, FENCE) && !near.atPoint(x, z, 0.5)
            && !fences.some((f) => f.pts.some((p, i) => i > 0 && segDist(x, z, f.pts[i - 1]!, p) < FENCE)) && !things.some((q) => Math.hypot(q.x - x, q.z - z) < (WIDE[q.kind] ?? 0.7));
        const walks = (a: XZ, b: XZ) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35); for (let i = 1; i < n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
        const sits = (x: number, z: number) => free(x, z) && !strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + PATH);
        // the first is by the front door, beside its steps and its path
        const nx = door.nx!, nz = door.nz!, spots: XZ[] = [];
        for (const o of [1.3, 1.9, 2.6]) for (const s of [1.5, -1.5, 2.1, -2.1, 2.8, -2.8]) {
            const x = door.x + nx * o - nz * s, z = door.z + nz * o + nx * s;
            if (!spots.length && sits(x, z)) spots.push([x, z]);
        }
        if (!spots.length) continue;
        for (let i = 0; i < TRIES && spots.length < PLACES; i++) {
            const p: XZ = [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
            // (from any place it sees every other: whichever way it goes is free)
            if (spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 2) && sits(...p) && spots.every((q) => walks(p, q))) spots.push(p);
        }
        if (spots.length < 3) continue;
        const period = 70 + r() * 80;
        out.push({ id: g.id, spots, members: [{ ox: 0, oz: 0, phase: r() * 100 }], period, shift: r() * period, seed });
    }
    return out;
}

/** What it is like outside, as a cat sees it (sky/environment.ts has it all). */
export type Air = { rain: number; snowfall: number; snowCover: number; airTemperature: number };
/** Out and about, only by the door, or in the house. */
export type Whereabouts = 'out' | 'door' | 'in';
/** Where cat `seed` is in such weather. */
export function whereabouts(seed: number, a: Air): Whereabouts {
    const wet = a.rain + a.snowfall, foul = wet > 0.05 || a.snowCover > 0.3 || a.airTemperature < -1;
    if (!foul) return 'out';
    return (seed >>> 9) % 10 < (wet > 0.35 || a.airTemperature < -8 ? 1 : 4) ? 'door' : 'in';
}

/** One in so many lets people come right up to it. */
export const isTame = (seed: number) => (seed >>> 5) % 4 === 0;

/** From here on it looks at the player; so near it goes, and from somebody who runs so near (m). */
const LOOKS = 11, SHY = 3.2, SHY_RUN = 6;
/** How long after they have gone so far it goes back to what it did (s, m). */
const CALM = 6, GONE = 9;
const SLIPS = 4.2, STROLLS = 1;

export type Person = { x: number; z: number; speed: number; /** they aren't on the ground beside it (in a train, the air) */ away: boolean };
const pose: DeerPose = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };

/** One cat as this page has it. */
export class Cat implements Doing {
    x = 0; z = 0; yaw = 0;
    v = 0; gait = 0; sit = 0; low = 0; paw = 0; look = 0;
    readonly glad = -1; readonly no = false;
    private still = 0; private calm = 0;
    /** on a way of its own, from one of its places to another; else it is where everybody has it */
    private own: { a: XZ; b: XZ } | null = null;
    private readonly h: Herd;
    private readonly tame: boolean;

    constructor(h: Herd, t: number, door: boolean) {
        this.h = h;
        this.tame = isTame(h.seed);
        const k = Math.floor((t + h.shift) / h.period), a = spotAt(h, k - 1), b = spotAt(h, k);
        deerPose(h, 0, t, pose);
        this.x = pose.x; this.z = pose.z;
        this.yaw = a === b ? h.members[0]!.phase : Math.atan2(a[0] - b[0], a[1] - b[1]);
        if (door) { const d = h.spots[0]!; this.own = { a: d, b: d }; this.x = d[0]; this.z = d[1]; }
        if (door || !pose.moving) { this.sit = 1; this.still = 9; }
    }

    /** `dt` s on; `t`: the shared clock (s); `door`: it keeps by the door (`whereabouts`). */
    go(dt: number, t: number, who: Person, door: boolean) {
        const h = this.h, dx = this.x - who.x, dz = this.z - who.z, d = who.away ? Infinity : Math.hypot(dx, dz), wx = this.x, wz = this.z;
        deerPose(h, 0, t, pose);
        const k = Math.floor((t + h.shift) / h.period), goes = this.own ?? { a: spotAt(h, k - 1), b: spotAt(h, k) };
        const there = this.own ? Math.hypot(goes.b[0] - this.x, goes.b[1] - this.z) < 0.02 : !pose.moving;
        if (!this.tame && d < (who.speed > 3 ? SHY_RUN : SHY)) {
            // off to the place where they are not; on its way, to either end of it
            const from: XZ = there ? goes.b : [this.x, this.z], to = this.away(there ? h.spots : [goes.a, goes.b], from, who);
            if (to && to !== goes.b) this.own = { a: there ? goes.b : goes.a, b: to };
            else this.own ??= { a: goes.a, b: goes.b };
            this.calm = CALM;
        } else if (d > GONE) this.calm -= dt;
        if (this.own && there && this.calm <= 0) {
            const b = door ? h.spots[0]! : pose.moving ? null : spotAt(h, k);
            if (b === this.own.b && !door) this.own = null;
            else if (b && b !== this.own.b) this.own = { a: this.own.b, b };
        } else if (door && !this.own && there) this.own = { a: goes.b, b: h.spots[0]! };

        if (this.own) {
            const [bx, bz] = this.own.b, l = Math.hypot(bx - this.x, bz - this.z), top = this.calm > 0 && d < GONE ? SLIPS : STROLLS;
            const s = Math.min(l, Math.max(0.1, Math.min(top, this.v + 9 * dt, Math.sqrt(10 * l))) * dt);
            if (l > 0) { this.x += ((bx - this.x) / l) * s; this.z += ((bz - this.z) / l) * s; }
        } else { this.x = pose.x; this.z = pose.z; }

        const mx = this.x - wx, mz = this.z - wz, step = Math.hypot(mx, mz), v = dt > 0 ? Math.min(6, step / dt) : 0;
        this.v = v < 0.02 ? 0 : v;
        this.gait += step;
        const to = (at: number, goal: number, q: number) => at + (goal - at) * Math.min(1, dt * q);
        if (step > 0.0005) this.yaw += wrapAngle(Math.atan2(-mx, -mz) - this.yaw) * Math.min(1, dt * 10);
        this.still = this.v > 0 ? 0 : this.still + dt;
        const sits = this.still > 1.2, sees = d < LOOKS, a = wrapAngle(Math.atan2(dx, dz) - this.yaw);
        this.sit = to(this.sit, sits ? 1 : 0, sits ? 5 : 10);
        // with nobody about it washes now and then: licks a paw, and wipes its face with it
        const phase = h.members[0]!.phase, washes = sits && this.still > 4 && !sees && Math.sin(t * 0.11 + phase) > 0.1;
        this.paw = to(this.paw, washes ? 0.8 + 0.2 * Math.sin(t * 5.5) : 0, 6);
        this.low = to(this.low, washes ? 0.32 + 0.09 * Math.sin(t * 5.5 + 1) : 0, 6);
        this.look = to(this.look, this.v > 1.5 ? 0 : sees ? Math.max(-1.15, Math.min(1.15, a)) : washes ? 0.3 : 0.75 * Math.sin(t * 0.31 + phase) * Math.sin(t * 0.17), 4);
    }

    /** Which of `places` is farthest from `who`, with a way from `from` that doesn't lead past them. */
    private away(places: readonly XZ[], from: XZ, who: Person): XZ | null {
        let best: XZ | null = null, most = -Infinity;
        for (const p of places) {
            const past = segDist(who.x, who.z, from, p), here = Math.hypot(from[0] - who.x, from[1] - who.z);
            const s = Math.hypot(p[0] - who.x, p[1] - who.z) - (past < Math.min(1.5, here - 0.1) ? 20 : 0);
            if (s > most) { most = s; best = p; }
        }
        return best;
    }
}
