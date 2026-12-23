// What stands where in a tile, for placing things that must keep clear of it: the houses' porches
// and gardens. Pure.
import type { GenBuilding, GenTile, XZ } from '@elmhood/town-kit';
import { isVilla } from '../../../../packages/town-kit/src/house-look.ts';
import { roomsAsBuildings } from '../../../../packages/town-kit/src/glass-room.ts';
import { distToLine } from './nature/clearings.ts';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { segsCross } from '../../../../packages/protocol/src/segment.ts';

type Box = { x0: number; x1: number; z0: number; z1: number };
const boxOf = (ring: readonly XZ[]): Box => {
    const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const [x, z] of ring) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); }
    return b;
};
const meets = (b: Box, x: number, z: number, r: number) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r;

/** Ground that isn't lawn. */
const OPEN = /^(grass|residential|farmland)$/;

const PAVED = /^(paved|parking|bus_station)$/;

type Part<T> = { it: T; box: Box };

/** From the middle of a railway track to where anything of ours may begin (m): the ballast and the
 *  strip beside it that the railway keeps clear. */
export const TRACK_CLEAR = 5;

/** A home's street is no farther than this from its middle (m). */
const FRONT = 35;

export class Site {
    // (Plain fields, not parameter properties: Node runs this file as it is, only without its types.)
    readonly houses: Part<GenBuilding>[];
    readonly roads: Part<GenTile['roads'][0]>[];
    readonly areas: Part<GenTile['areas'][0]>[];
    readonly barriers: Part<NonNullable<GenTile['barriers']>[0]>[];
    readonly points: Part<XZ>[];
    readonly rails: Part<GenTile['rails'][0]>[];
    readonly terrain?: GenTile['terrain'][0];

    constructor(
        houses: Site['houses'], roads: Site['roads'], areas: Site['areas'], barriers: Site['barriers'], points: Site['points'],
        rails: Site['rails'] = [], terrain?: Site['terrain'],
    ) {
        this.houses = houses;
        this.roads = roads;
        this.areas = areas;
        this.barriers = barriers;
        this.points = points;
        this.rails = rails;
        this.terrain = terrain;
    }

    /** The same, only what is within `r` metres of a point: quicker to ask. */
    near(x: number, z: number, r: number): Site {
        const f = <T>(l: Part<T>[]) => l.filter((p) => meets(p.box, x, z, r));
        return new Site(f(this.houses), f(this.roads), f(this.areas), f(this.barriers), f(this.points), f(this.rails), this.terrain);
    }
    /** Whether a point is in a building (but `own`). */
    inHouse(x: number, z: number, own = '') {
        return this.houses.some(({ it, box }) => it.id !== own && meets(box, x, z, 0) && inRing(it.footprint, x, z));
    }
    /** Whether a point is within `gap` metres of a road or path's edge. */
    onRoad(x: number, z: number, gap: number, paths = true) {
        return this.roads.some(({ it, box }) => (paths || it.width > 2) && meets(box, x, z, it.width / 2 + gap) && distToLine([x, z], it.pts) < it.width / 2 + gap);
    }
    /** Within `r` metres of the middle of a railway track. */
    onTrack(x: number, z: number, r: number) {
        return this.rails.some(({ it, box }) => meets(box, x, z, r) && distToLine([x, z], it.pts) < r);
    }
    /** In a building (but `own`) or on a street: no porch or door there. */
    taken(x: number, z: number, own = '') {
        return this.inHouse(x, z, own) || this.onRoad(x, z, 0.3, false);
    }
    /** In a building (but `b`) whose wall is as high as `b`'s windows: against `b`'s own wall it hides what is behind it. */
    against(x: number, z: number, b: GenBuilding) {
        return this.houses.some(({ it, box }) => it.id !== b.id && it.kind !== 'roof' && it.kind !== 'carport' && it.base + it.height > b.base + 1.8 && meets(box, x, z, 0) && inRing(it.footprint, x, z));
    }
    /** What a building's front door goes by: everything that draws the house, its steps or its garden asks with the same, so all mean the same door. */
    door(b: GenBuilding) {
        const { cx, cz } = b.obb, near = this.near(cx, cz, 45), g = this.terrain;
        return { street: this.front(b) ?? this.street(cx, cz), taken: (x: number, z: number, built?: boolean) => (built ? near.inHouse(x, z, b.id) : near.taken(x, z, b.id)), against: (x: number, z: number) => near.against(x, z, b), groundAt: g && ((x: number, z: number) => sampleGrid(g, x, z)) };
    }
    /** On paving, parking, water, a pitch, in a wood: nobody's lawn (`kinds`: on one of these only). */
    onArea(x: number, z: number, kinds?: RegExp) {
        return this.areas.some(({ it, box }) => (!kinds || kinds.test(it.kind)) && meets(box, x, z, 0) && inRing(it.ring, x, z) && !it.holes?.some((h) => inRing(h, x, z)));
    }
    /** On a street, a path, a car park or other paving: where a way may lead. */
    onPaving(x: number, z: number) {
        return this.onRoad(x, z, 0) || this.onArea(x, z, PAVED);
    }
    /** Within `r` metres of a hedge, fence or wall on the map (`but`: not of these kinds). */
    atBarrier(x: number, z: number, r: number, but?: RegExp) {
        return this.barriers.some(({ it, box }) => !but?.test(it.kind) && meets(box, x, z, r) && distToLine([x, z], it.pts) < r);
    }
    /** Within `r` metres of a tree, lamp, bench, bin. */
    atPoint(x: number, z: number, r: number) {
        return this.points.some(({ it }) => Math.abs(it[0] - x) < r && Math.hypot(it[0] - x, it[1] - z) < r);
    }
    /** The street a home looks to, also when a path runs nearer behind it: of the homes seen in life (looks.ts) with a path nearest, 26 of 27 do.
     *  None when it is farther than FRONT or another house stands before it: that home is reached by its path. */
    private front(b: GenBuilding): XZ | undefined {
        if (!isVilla(b)) return undefined;
        const { cx, cz } = b.obb, near = this.near(cx, cz, FRONT);
        const hidden = (q: XZ) => near.houses.some(({ it }) => it.id !== b.id && it.area >= 45 && it.footprint.some((p, i, r) => segsCross([cx, cz], q, p, r[(i + 1) % r.length]!)));
        return near.street(cx, cz, FRONT, (r, q) => r.width > 2 && r.kind !== 'cycleway' && !hidden(q));
    }
    /** The nearest point of a street or path within `far` m (`ok`: only of those): where the front door looks. */
    street(x: number, z: number, far = 60, ok?: (road: GenTile['roads'][0], at: XZ) => boolean): XZ | undefined {
        let best: XZ | undefined, bd = far * far;
        for (const { it, box } of this.roads) {
            if (it.kind === 'steps' || !meets(box, x, z, far)) continue;
            const p = it.pts;
            for (let i = 0; i + 1 < p.length; i++) {
                const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
                const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
                const qx = ax + s * dx, qz = az + s * dz, d = (qx - x) ** 2 + (qz - z) ** 2;
                if (d < bd && (!ok || ok(it, [qx, qz]))) { bd = d; best = [qx, qz]; }
            }
        }
        return best;
    }
}

/** `standing`: what else keeps its place clear (bus shelters, bicycle stands, parked cars). */
export function siteOf(t: GenTile, standing: readonly XZ[] = []): Site {
    const part = <T>(l: readonly T[], ring: (it: T) => readonly XZ[]) => l.map((it) => ({ it, box: boxOf(ring(it)) }));
    return new Site(
        part([...t.buildings, ...roomsAsBuildings(t.buildings)], (b) => b.footprint), part(t.roads.filter((r) => !r.tunnel && r.pts.length > 1), (r) => r.pts),
        part(t.areas.filter((a) => !OPEN.test(a.kind)), (a) => a.ring), part(t.barriers ?? [], (b) => b.pts),
        part([...t.trees.map(([x, z]): XZ => [x, z]), ...t.props.map((p) => p.p), ...standing], (p) => [p]),
        part(t.rails, (r) => r.pts), t.terrain?.[0],
    );
}
