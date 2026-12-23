// The ways out of the homes' front doors for the townsfolk's walking network (walknet.ts): from right before the door one sees, over its
// landing and down its steps, along its garden's own path (and its drive, beside a car that stands in it) to the street. The houses and
// gardens are laid out as the game does it, so nobody walks through a hedge, and nothing of it is written down anywhere. Pure.
import { FacadeStyle, buildingFacade, facadeStyle, houseLook, isHouse, outOfDoor, outOfStairs, stairDoors, type XZ } from '../../packages/town-kit/src/index.ts';
import { sampleGrid } from '../../packages/protocol/src/pastEdge.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { nearestOnSeg } from '../../packages/protocol/src/segment.ts';
import { barriersOff } from '../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { openings } from '../../apps/client/src/world/gardens/ways.ts';
import { cutLine } from '../../apps/client/src/world/nature/gaps.ts';
import { layOut, type Garden } from '../../apps/client/src/world/gardens/plan.ts';
import { flatYards } from '../../apps/client/src/world/flatYard.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { byHand, standingIn } from '../../apps/client/src/world/standing.ts';
import type { Loaded } from './loadedTiles.ts';

/** One door's way: its points from the door to the street, each with how far over the ground one walks there (cm). */
export type DoorWay = [x: number, z: number, lift: number][];
/** By the map's building: its doors' ways (a row of homes has one each); and every garden's plot, and as lines what nobody walks through in it: hedges, fences (the map's too, with their openings), stones, trees, sheds. */
export type DoorWays = { ways: Map<string, DoorWay[]>; plots: { house: string; ring: XZ[] }[]; fences: XZ[][] };

/** A garden's path lies so far over the ground (cm). */
const PATH = 3;
/** One passes a car in a drive so far from the drive's middle (m), and one within this of the way is passed. */
const BESIDE = 1.35;
/** What one may step on or brush past, and what is no wider than a post. */
const FLAT = /^(flowers|bush|thuja|mailbox|mailboxes)$/, SMALL = /^(stone|tree|grill|dryer)$/;
/** The map's building a home is (part) of: a row is cut into `<id>~2` and so on (town-kit's split-rows.ts). */
export const mapped = (id: string) => id.split('~')[0]!;

const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** From `from` along the strips of garden `g`: each from its beginning to its end, and on along the one it ends on. */
function along(g: Garden, from: XZ): XZ[] {
    const out: XZ[] = [], left = new Set(g.strips.filter((s) => !s.down)), cars = g.things.filter((x) => x.kind === 'car');
    let at = from;
    for (let k = 0; k < 24; k++) {
        let best: { s: Garden['strips'][0]; q: XZ; d: number } | null = null;
        for (const s of left) {
            const n = nearestOnSeg(at[0], at[1], s.a, s.b);
            // (a path before a drive, and the one that goes on from here before one that is only crossed)
            const d = n.d + (s.kind === 'drive' ? 0.5 : 0);
            if (n.d < s.w / 2 + (out.length ? 0.25 : 0.6) && (!best || d < best.d - 1e-6)) best = { s, q: n.q as XZ, d };
        }
        if (!best) break;
        const { s, q } = best, l = dist(s.a, s.b) || 1, ux = (s.b[0] - s.a[0]) / l, uz = (s.b[1] - s.a[1]) / l;
        left.delete(s);
        if (dist(q, s.b) < 0.05) continue;
        let side = 0;
        if (s.kind === 'drive' && cars.some((c) => nearestOnSeg(c.x, c.z, q, s.b).d < 2.4)) side = (at[0] - q[0]) * -uz + (at[1] - q[1]) * ux < 0 ? -BESIDE : BESIDE;
        const p = (v: XZ): XZ => [v[0] - uz * side, v[1] + ux * side];
        if (dist(at, p(q)) > 0.3) out.push(p(q));
        out.push(at = p(s.b));
    }
    return out;
}

type Out = NonNullable<ReturnType<typeof outOfDoor>>;

/** The ways out of tile `l`'s homes, but for those made by hand. `parts`: of the seen gardens that reach over its edges, what lies in it (edgeWays.ts `seenParts`). */
export function doorWays(l: Loaded, parts: readonly Garden[] = []): DoorWays {
    const { t, streets, hand } = l, skip = (id: string) => hand.has(id), site = siteOf(t, [...(streets ? standingIn(streets) : []), ...byHand(t.id)]), g0 = t.terrain[0]!;
    const { out: gardens, guests } = layOut(t, skip, site, () => true, undefined, { parts }), flats = flatYards(t, skip, site, gardens).gardens;
    const of = new Map([...gardens, ...flats].map((g) => [g.id, g])), ways = new Map<string, DoorWay[]>();
    const add = (id: string, way: DoorWay) => { const l = ways.get(mapped(id)); if (l) l.push(way); else ways.set(mapped(id), [way]); };
    const lift = (x: number, z: number, y: number | null) => (y === null ? PATH : Math.max(PATH, Math.round((y - sampleGrid(g0, x, z)) * 100)));
    /** On from the door `out` of home `id` along its garden's path. */
    const walk = (id: string, base: number, out: Out, g?: Garden) => {
        let foot = out[out.length - 1]!, on = g ? along(g, [foot.x, foot.z]) : [];
        // (a path that turns off right before the landing: there)
        const a = out[0]!, edge = out[out.length - 2], off = !on.length && g && edge ? along(g, [edge.x, edge.z]) : [];
        if (off.some((p) => dist(p, [a.x, a.z]) > dist([foot.x, foot.z], [a.x, a.z]))) { on = off; out = out.slice(0, -1); foot = edge!; }
        // (what of the path lies under the steps is behind one already)
        const far = dist([a.x, a.z], [foot.x, foot.z]);
        while (on.length > 1 && dist(on[0]!, [a.x, a.z]) < far) on.shift();
        const way = [...out.map(({ x, z, y }): DoorWay[0] => [x, z, lift(x, z, y === null ? null : base + y)]), ...on.map(([x, z]): DoorWay[0] => [x, z, PATH])];
        // (nowhere steeper than steps are)
        for (let i = 1; i < way.length; i++) { const p = way[i - 1]!, q = way[i]!; q[2] = Math.max(q[2], Math.round(p[2] - 25 - 70 * dist([p[0], p[1]], [q[0], q[1]]))); }
        add(id, way);
    };
    for (const b of t.buildings) {
        if (skip(b.id)) continue;
        const g = of.get(b.id), how = site.door(b);
        if (isHouse(b)) {
            const f = buildingFacade(b, { ...how, style: houseLook(b).style }), out = f && outOfDoor(b, f, how);
            if (!out) continue;
            // (out of a porch the map has as a building of its own one comes on its far side: gardens/doorPath.ts)
            const d = g?.doors?.[0], near = site.near(out[0]!.x, out[0]!.z, 6), porch = d && out.some((p) => near.houses.some(({ it }) => it.id !== b.id && inRing(it.footprint, p.x, p.z)));
            walk(b.id, b.base, porch ? [{ x: d.x, z: d.z, y: null }] : out, g);
        } else if (facadeStyle(b) === FacadeStyle.Apartments) {
            const f = buildingFacade(b, how);
            for (const d of f ? stairDoors(b, f, how) : []) walk(b.id, b.base, outOfStairs(d, sampleGrid(g0, d.x + d.nx, d.z + d.nz) - b.base), g);
        }
    }
    const all = [...gardens, ...guests, ...flats], barriers = barriersOff(t, DRIVE), gaps = openings(all, barriers);
    /** A thing as a cross of two lines. */
    const cross = (x: number, z: number, r: number): XZ[][] => [[[x - r, z - r], [x + r, z + r]], [[x - r, z + r], [x + r, z - r]]];
    return {
        ways, plots: [...gardens, ...guests].map((g) => ({ house: mapped(g.id), ring: g.plot })),
        fences: [
            ...all.flatMap((g) => [...g.fences.map((f) => f.pts), ...g.things.flatMap((x) => (FLAT.test(x.kind) ? [] : cross(x.x, x.z, SMALL.test(x.kind) ? 0.25 : 0.8)))]),
            ...barriers.flatMap((b) => cutLine(b.pts as XZ[], gaps)),
        ],
    };
}
