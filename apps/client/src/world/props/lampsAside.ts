// The street lamps nobody has seen, which the pipeline sets out every 30 m along a street (their ids: `lamp-<road>-<n>`), give way
// where a garden has its drive, its path or its door: a few steps along the street. Those on the map, those set by hand and those of a street whose lamps were seen stay. Worked
// out in the tile worker with the gardens; pure, tested.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { LAMPS_SEEN } from '../../../../../packages/protocol/src/lampsSeen.ts';
import { distToLine } from '../nature/clearings.ts';
import type { Garden } from '../gardens/plan.ts';
import type { Site } from '../site.ts';

/** Which of a tile's props stands where instead. */
export type Aside = { i: number; p: XZ }[];
/** Room between a lamp and a drive or a path (m); a lamp nearer a door than this is before it; and how far one steps, `STEP` at a time. */
const ROOM = 0.35, DOOR = 1.1, FAR = 9, STEP = 0.5;

/** A lamp the pipeline made up, on a street where nobody has seen them. */
export const isMadeUp = (l: { kind: string; id: string }) => l.kind === 'lamp' && l.id.startsWith('lamp-') && !LAMPS_SEEN.has(/^lamp-(\w+):/.exec(l.id)?.[1] ?? '');

export function lampsAside(t: GenTile, gardens: readonly Garden[], site: Site): Aside {
    const strips = gardens.flatMap((g) => g.strips), doors = gardens.flatMap((g) => g.doors ?? []), fences = gardens.flatMap((g) => g.fences);
    const inWay = (p: XZ, room: number) => strips.some((s) => distToLine(p, [s.a, s.b]) < s.w / 2 + room) || doors.some((d) => Math.hypot(d.x - p[0], d.z - p[1]) < DOOR);
    return t.props.flatMap((l, i) => {
        if (!isMadeUp(l) || l.y !== undefined || !inWay(l.p, 0.1)) return [];
        // (its arm reaches out over the street: along the street is across that)
        const near = site.near(...l.p, FAR + 3), a = l.a ?? 0, ux = Math.cos(a), uz = -Math.sin(a);
        // (before or in a hedge if it must be)
        for (const hedges of [true, false]) for (let k = STEP; k <= FAR; k += STEP) for (const d of [k, -k]) {
            const p: XZ = [Math.round((l.p[0] + ux * d) * 100) / 100, Math.round((l.p[1] + uz * d) * 100) / 100];
            if (!inWay(p, ROOM) && !near.inHouse(...p) && !near.onRoad(...p, 0.3) && !(hedges && (near.atBarrier(...p, 0.3) || fences.some((f) => distToLine(p, f.pts) < 0.3)))
                && !near.points.some(({ it }) => (it[0] !== l.p[0] || it[1] !== l.p[1]) && Math.hypot(it[0] - p[0], it[1] - p[1]) < 1)) return [{ i, p }];
        }
        return [];
    });
}

/** The tile with those lamps where they stand; the very same when none moves. */
export const setAside = (t: GenTile, aside: Aside): GenTile => {
    if (!aside.length) return t;
    const props = [...t.props];
    for (const { i, p } of aside) props[i] = { ...props[i]!, p };
    return { ...t, props };
};
