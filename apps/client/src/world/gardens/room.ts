// Where somebody can be in a garden as it is laid out: the villas' cats (wildlife/cats.ts) and those who work in theirs
// (townsfolk/yardwork.ts). In the tile worker, which knows the garden. Pure.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { edgeDist, segDist } from '../../../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../../../../../packages/protocol/src/pastEdge.ts';
import type { Site } from '../site.ts';
import type { Garden, ThingKind } from './plan.ts';

/** So far off a wall, a street's edge (its pavement counted in), and a fence (m). */
const WALL = 0.45, STREET = 2.6, FENCE = 0.45;
/** What nobody sits on or walks through, by how far it is out from its middle (m); all else in a garden: 0.7. */
const WIDE: Partial<Record<ThingKind, number>> = { shed: 2.4, playhouse: 1.7, trampoline: 2, swing: 1.8, table: 1.4, greenhouse: 2.2, car: 2.6 };

export type GardenRoom = {
    x0: number; x1: number; z0: number; z1: number;
    /** nothing stands at (x, z), nor within some half a metre, and `more` (m) */ free(x: number, z: number, more?: number): boolean;
    /** nothing in the way from the foot of the front steps to b, but the steps */ passes(a: XZ, b: XZ): boolean;
    /** nor on the straight way from a to b */ walks(a: XZ, b: XZ, more?: number): boolean;
    /** free, and not on a path or a drive */ lawn(x: number, z: number, more?: number): boolean;
    /** the first place by the front door that `ok` says yes to: so far out from its steps' foot (`foot`) or from it, so far to its right (m) */ byDoor(out: readonly number[], right: readonly number[], ok: (x: number, z: number) => boolean, foot?: boolean): XZ | null;
};

/** The room in garden `g`, or null where nobody can tell: a house of the next tile's, or ground that isn't level (a deck, a drive to a cellar). */
export function gardenRoom(t: Pick<GenTile, 'bounds'>, gardens: readonly Garden[], site: Site, g: Garden): GardenRoom | null {
    const door = g.doors?.find((d) => d.nx !== undefined), { minX, maxX, minZ, maxZ } = t.bounds;
    if (!g.id || !door || g.decks?.length || g.down) return null;
    const xs = g.plot.map((p) => p[0]), zs = g.plot.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const near = site.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 3);
    const about = gardens.filter((o) => o === g || o.plot.some(([x, z]) => x > x0 - 9 && x < x1 + 9 && z > z0 - 9 && z < z1 + 9));
    const inBox = (x: number, z: number, r: number) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
    // (only what may be in the way: this is asked thousands of times for a tile)
    const fences = about.flatMap((o) => o.fences.flatMap((f) => f.pts.slice(1).map((b, i) => ({ a: f.pts[i]!, b, x0: Math.min(f.pts[i]![0], b[0]) - 1, x1: Math.max(f.pts[i]![0], b[0]) + 1, z0: Math.min(f.pts[i]![1], b[1]) - 1, z1: Math.max(f.pts[i]![1], b[1]) + 1 }))))
        .filter((f) => f.x1 > x0 && f.x0 < x1 && f.z1 > z0 && f.z0 < z1);
    const things = about.flatMap((o) => o.things.filter((q) => inBox(q.x, q.z, 3))), strips = about.flatMap((o) => o.strips);
    // the front steps: a landing, and out from it as far as the door is high
    const nx = door.nx!, nz = door.nz!, b = near.houses.find(({ it }) => it.id === g.id)?.it, steps = 1.5 + 1.9 * Math.max(0, b && site.terrain ? b.base - sampleGrid(site.terrain, door.x + nx, door.z + nz) : 0.5);
    const onSteps = (x: number, z: number, more: number) => { const o = (x - door.x) * nx + (z - door.z) * nz; return o < steps + more && Math.abs((z - door.z) * nx - (x - door.x) * nz) < 1.15 + more; };
    const clear = (x: number, z: number, more = 0) => x > minX + 0.5 && x < maxX - 0.5 && z > minZ + 0.5 && z < maxZ - 0.5 && inRing(g.plot, x, z)
        && !near.onRoad(x, z, STREET, false) && !near.onRoad(x, z, 0.3) && !near.onArea(x, z) && !near.onTrack(x, z, 5) && !near.atBarrier(x, z, FENCE + more) && !near.atPoint(x, z, 0.5 + more)
        && !fences.some((f) => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && segDist(x, z, f.a, f.b) < FENCE + more) && !things.some((q) => Math.hypot(q.x - x, q.z - z) < (WIDE[q.kind] ?? 0.7) + more)
        && !near.houses.some(({ it, box }) => x > box.x0 - 1 && x < box.x1 + 1 && z > box.z0 - 1 && z < box.z1 + 1 && (inRing(it.footprint, x, z) || edgeDist(it.footprint, x, z) < WALL + more));
    const free = (x: number, z: number, more = 0) => !onSteps(x, z, more) && clear(x, z, more);
    const all = (a: XZ, b: XZ, ok: (x: number, z: number) => boolean) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35); for (let i = 1; i < n; i++) if (!ok(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
    return {
        x0, x1, z0, z1, free,
        passes: (a, b) => all(a, b, clear), walks: (a, b, more) => all(a, b, (x, z) => free(x, z, more)),
        lawn: (x, z, more = 0) => free(x, z, more) && !strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + 0.2 + more),
        byDoor(out, right, ok, foot = false) {
            for (const o of foot ? out.map((q) => q + steps) : out) for (const s of right) { const x = door.x + nx * o - nz * s, z = door.z + nz * o + nx * s; if (ok(x, z)) return [x, z]; }
            return null;
        },
    };
}
