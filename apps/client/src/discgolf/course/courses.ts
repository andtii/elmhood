// The disc golf courses as they stand in the world. A course's holes are its board's, in its tile's
// games.json (the server plays by the same ones); how it looks, what its signs say and which paths
// are lit comes from the same tile's discgolf.ts, found by path like skate.ts. So the tees, signs,
// baskets, map board, lamps and the fairways through the wood are the same for every course, and a
// new one is two plain files in a tile. Pure, tested.
import { placeChance, type GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { tileId, tileOfWorld, type Board, type CourseHole } from '@elmhood/protocol';
import { tileAt as tileOf } from '../../world/tileAt.ts';
import { BOARDS } from '../../games/boards.ts';
import type { Clearing, XZ } from '../../world/nature/clearings.ts';
import type { TileBench } from '../../world/props/tileBenches.ts';
import type { MeasuredTree } from '../../world/nature/placement.ts';

export type { XZ };

/** A second mat or a drop zone is scenery. Only the board's tee starts a turn. */
export type Marker = { at: XZ; length: number; left?: boolean; drop?: boolean; sign?: Beside | false; pad?: Pad };
export type HoleLook = { left?: boolean; width?: number; sign?: Beside; pad?: Pad; extra?: Marker[] };
/** A place beside a tee's middle, in metres: how far on along the line of play, how far to the right. */
export type Beside = [on: number, right: number];
/** A mat that isn't 3 by 1.5 m: its size, and with `deck` so much of a plank deck behind it. */
export type Pad = { l?: number; w?: number; deck?: number; /** without the white boards round it */ bare?: boolean; /** its sign lies on the deck, not on a post */ flat?: boolean };

/** What stands round the holes, in world metres; `a` turns it (a LocalFrame's angle: its long side along (cos a, sin a)). */
export type Thing =
    | { kind: 'rock'; at: XZ; r: number }
    | { kind: 'heap'; at: XZ; r: number; h: number }
    | { kind: 'table'; at: XZ; a: number }
    | { kind: 'log'; at: XZ; a: number; l: number; r: number }
    | { kind: 'stump'; at: XZ; r: number; h: number }
    /** words or an arrow, its lower edge `y` over the ground, read by who looks along (-sin a, cos a) turned about: on a post, on two, or on a trunk */
    | { kind: 'plate'; at: XZ; a: number; y: number; w: number; h: number; text: string; ink: string; paper: string; posts: 0 | 1 | 2 };

/** What a tile says of a course whose board it has (town/tiles/<id>/discgolf.ts, `courses`). */
export type CourseLook = {
    /** its board's id in games.json */
    board: string;
    /** the title on the map board */
    title: string;
    /** the two lines of the name on each hole's sign */
    sign: [string, string];
    /** where the map board stands; the print faces the path */
    at: XZ;
    /** what the map board shows, east up: world x and z */
    map: { x0: number; x1: number; z0: number; z1: number };
    parking?: XZ;
    /** the note on a hole's sign, by its number (a few words: wait, mandatory, out of bounds) */
    notes?: Record<number, string>;
    details?: Record<number, HoleLook>;
    trees?: MeasuredTree[];
    benches?: TileBench[];
    things?: Thing[];
    /** its mats lie on the wood's floor, a row of rubber tiles before each, not on a bed of gravel */
    floor?: boolean;
    /** the colour of its map board's posts, where they are bent into one pipe over it */
    pipe?: string;
    /** the wood it lies in is beech: what the pipeline scatters inside this ring is grown as one */
    beech?: XZ[];
};

/** A tile's discgolf.ts. `lit`: the paths (OSM ways) with lamps along them, for the evening. */
export type CourseFile = { courses: CourseLook[]; lit?: string[] };

/** A course: its look and its holes. */
export type Course = CourseLook & { holes: CourseHole[] };

/** A hole's line of play: the tee, the bends, the basket. */
export const fairwayOf = (h: CourseHole): XZ[] => [h.tee, ...(h.via ?? []), h.basket].map((p) => [p.x, p.z]);

/** The display line starts at this marker. A drop zone points straight to the target. */
export function fromMarker(hole: CourseHole, marker: Marker): CourseHole {
    const [x, z] = marker.at;
    return { ...hole, tee: { x, z }, length: marker.length, via: marker.drop ? [] : hole.via };
}

/** The courses of these files whose board has holes. */
export function coursesOf(files: CourseFile[], boards: Board[]): Course[] {
    return files.flatMap((f) => f.courses).flatMap((c) => {
        const holes = boards.find((b) => b.id === c.board && b.kind === 'discgolf')?.holes;
        return holes?.length ? [{ ...c, holes }] : [];
    });
}

const files = Object.values(import.meta.glob<CourseFile>('../../../../../town/tiles/*/discgolf.ts', { eager: true }));

/** Every course in the town. */
export const COURSES: Course[] = coursesOf(files, BOARDS);
/** The paths with lamps along them. */
export const LIT: ReadonlySet<string> = new Set(files.flatMap((f) => f.lit ?? []));

/** Half-widths in metres, measured on the trees the pipeline scatters: its spruces' lowest
 *  branches reach 4 m and more from the trunk, so an 11 m lane keeps a clear way about 3 m wide
 *  down the middle of each fairway, and room round the tee pad and its sign and round the basket.
 *  On a dogleg a narrower cut straight from the tee to the basket lets you see the basket from the
 *  tee while the bend still has its corner of wood. */
const FAIRWAY = 5.5, TEE = 6.5, BASKET = 6, SIGHT = 4, BOARD = 3;

/** Where the pipeline's scattered trees must not stand for a course. */
export function clearingsOf(c: Pick<Course, 'holes' | 'at' | 'details' | 'trees' | 'benches'>): Clearing[] {
    return [
        ...c.holes.flatMap((h) => {
            const line = fairwayOf(h), tee = line[0]!, basket = line.at(-1)!;
            const look = c.details?.[h.n];
            return [
                { pts: line, r: look?.width ? look.width / 2 : FAIRWAY },
                ...(look?.extra ?? []).map((m) => ({ pts: [m.at], r: m.drop ? 2 : TEE })),
                { pts: [tee], r: TEE },
                { pts: [basket], r: BASKET },
                ...(line.length > 2 ? [{ pts: [tee, basket], r: SIGHT }] : []),
            ];
        }),
        { pts: [c.at], r: BOARD },
        ...(c.benches ?? []).map(({ p }) => ({ pts: [p], r: 2 })),
        ...(c.trees ?? []).map(([x, z]) => ({ pts: [[x, z] as XZ], r: 2.5 })),
    ];
}

/** The clearings of every course: for the tiles they reach into (world/tileIndex.ts). */
export const COURSE_CLEARINGS: Clearing[] = COURSES.flatMap(clearingsOf);

/** The tile a spot lies in. */
export const tileAt = ([x, z]: XZ): string => tileOf(x, z);

const benches = COURSES.flatMap((c) => c.benches ?? []);
export const courseBenches = (id: string) => benches.filter((b) => tileAt(b.p) === id);

const beeches = COURSES.flatMap((c) => (c.beech ? [c.beech] : []));
/** An old beech wood is open: so many of the trees the pipeline scatters in a ring stay. With the measured ones that is the 0.8 on
 *  100 m² the laser counts at Älmhult's course, where all of them would be nearly twice as many. By the place, so they are always the same. */
const OPEN = 0.47;
/** The tile with a course's beech wood: the scattered trees in it of that kind and fewer, and its floor of leaves, over the
 *  forest's and under what else the map has there. The same object where there is none. */
export function beechWood<T extends Pick<GenTile, 'trees' | 'areas' | 'bounds'>>(t: T, rings: readonly XZ[][] = beeches): T {
    const { minX, minZ, maxX, maxZ } = t.bounds, near = rings.filter((r) => Math.min(...r.map((p) => p[0])) < maxX && Math.max(...r.map((p) => p[0])) > minX && Math.min(...r.map((p) => p[1])) < maxZ && Math.max(...r.map((p) => p[1])) > minZ);
    const wood = t.areas.findLastIndex((a) => a.kind === 'forest');
    if (!near.length || wood < 0) return t;
    const areas = near.map((ring): GenTile['areas'][number] => ({ id: 'beech', kind: 'beech', ring: ring.map(([x, z]): XZ => [x, z]) }));
    return {
        ...t, areas: [...t.areas.slice(0, wood + 1), ...areas, ...t.areas.slice(wood + 1)],
        trees: t.trees.flatMap((q): GenTile['trees'] => (q[3] !== 'f' || !near.some((r) => inRing(r, q[0], q[1])) ? [q] : placeChance(q[0], q[1], 7) < OPEN ? [[q[0], q[1], q[2], 'fk']] : [])),
    };
}

/** Keep real trunks after the filler trees are cleared. They go through the ordinary
 * tile worker, instancing, collision and flight crown index just like the surrounding wood. */
export const courseTrees = new Map<string, MeasuredTree[]>();
for (const c of COURSES) for (const tree of c.trees ?? []) {
    const id = tileAt([tree[0], tree[1]]);
    const list = courseTrees.get(id);
    if (list) list.push(tree); else courseTrees.set(id, [tree]);
}

/** The tiles a course's map board shows. */
export function windowTiles({ map }: Pick<CourseLook, 'map'>): string[] {
    const a = tileOfWorld(map.x0, map.z1), b = tileOfWorld(map.x1, map.z0), out: string[] = [];
    for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) out.push(tileId(tx, ty));
    return out;
}
