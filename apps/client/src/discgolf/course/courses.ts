// The disc golf courses as they stand in the world. A course's holes are its board's, in its tile's
// games.json (the server plays by the same ones); how it looks, what its signs say and which paths
// are lit comes from the same tile's discgolf.ts, found by path like skate.ts. So the tees, signs,
// baskets, map board, lamps and the fairways through the wood are the same for every course, and a
// new one is two plain files in a tile. Pure, tested.
import { tileId, tileOfWorld, type Board, type CourseHole } from '@elmhood/protocol';
import { BOARDS } from '../../games/boards.ts';
import type { Clearing, XZ } from '../../world/nature/clearings.ts';

export type { XZ };

/** What a tile says of a course whose board it has (town/tiles/<id>/discgolf.ts, `courses`). */
export type CourseLook = {
    /** its board's id in games.json */
    board: string;
    /** the title on the map board */
    title: string;
    /** the two lines of the name on each hole's sign */
    sign: [string, string];
    /** where the map board stands; one reads it looking east, as east is up on it */
    at: XZ;
    /** what the map board shows, east up: world x and z */
    map: { x0: number; x1: number; z0: number; z1: number };
    parking?: XZ;
    /** the note on a hole's sign, by its number (a few words: wait, mandatory, out of bounds) */
    notes?: Record<number, string>;
};

/** A tile's discgolf.ts. `lit`: the paths (OSM ways) with lamps along them, for the evening. */
export type CourseFile = { courses: CourseLook[]; lit?: string[] };

/** A course: its look and its holes. */
export type Course = CourseLook & { holes: CourseHole[] };

/** A hole's line of play: the tee, the bends, the basket. */
export const fairwayOf = (h: CourseHole): XZ[] => [h.tee, ...(h.via ?? []), h.basket].map((p) => [p.x, p.z]);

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
export function clearingsOf(c: Pick<Course, 'holes' | 'at'>): Clearing[] {
    return [
        ...c.holes.flatMap((h) => {
            const line = fairwayOf(h), tee = line[0]!, basket = line.at(-1)!;
            return [
                { pts: line, r: FAIRWAY },
                { pts: [tee], r: TEE },
                { pts: [basket], r: BASKET },
                ...(line.length > 2 ? [{ pts: [tee, basket], r: SIGHT }] : []),
            ];
        }),
        { pts: [c.at], r: BOARD },
    ];
}

/** The clearings of every course: for the tiles they reach into (world/tileIndex.ts). */
export const COURSE_CLEARINGS: Clearing[] = COURSES.flatMap(clearingsOf);

/** The tile a spot lies in. */
export const tileAt = ([x, z]: XZ): string => { const t = tileOfWorld(x, z); return tileId(t.tx, t.ty); };

/** The tiles a course's map board shows. */
export function windowTiles({ map }: Pick<CourseLook, 'map'>): string[] {
    const a = tileOfWorld(map.x0, map.z1), b = tileOfWorld(map.x1, map.z0), out: string[] = [];
    for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) out.push(tileId(tx, ty));
    return out;
}
