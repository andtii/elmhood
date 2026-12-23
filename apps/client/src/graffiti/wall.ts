// The graffiti wall by Älmhult's skatepark: where it stands and where its tags are on it (pure, tested).
// West of the slab, between it and the school's car park, along the way one rides, so in nobody's run.
import { freeSlot, SLOT_COLS, SLOT_ROWS, type Tag } from '@elmhood/protocol';

/** The middle of its face at the ground, the way it faces (a unit vector) and its size (m). */
export const WALL = { x: 480.6, z: -788.5, out: { x: 1, z: 0 }, w: 12.4, h: 2.45, d: 0.22 };
/** A tag's side (m), and how high the lower row begins over the highest ground by the wall. */
export const TAG_M = 1, FOOT = 0.25;
/** How far from the wall one reaches it. */
export const REACH = 2.6;

/** Along the wall from its left end as one looks at it (m), and out from its face. */
export function onWall(x: number, z: number): { a: number; out: number } {
    const dx = x - WALL.x, dz = z - WALL.z, o = WALL.out;
    return { a: WALL.w / 2 + dx * o.z - dz * o.x, out: dx * o.x + dz * o.z };
}
/** A point so far along it and out from it, in the world. */
export function wallPoint(a: number, out: number): { x: number; z: number } {
    const o = WALL.out, s = a - WALL.w / 2;
    return { x: WALL.x + o.x * out + o.z * s, z: WALL.z + o.z * out - o.x * s };
}
const EDGE = (WALL.w - SLOT_COLS * TAG_M) / 2;
/** A place's left edge along the wall and its lower one over the wall's foot; the first row is the lower one. */
export const slotAt = (slot: number) => ({ a: EDGE + (slot % SLOT_COLS) * TAG_M, y: FOOT + Math.floor(slot / SLOT_COLS) * TAG_M });

/** Whether one stands before it, near enough. */
export function atWall(x: number, z: number): boolean {
    const { a, out } = onWall(x, z);
    return out > 0 && out < REACH && a > 0 && a < WALL.w;
}
/** The column one stands before. */
export const columnAt = (x: number, z: number) => Math.max(0, Math.min(SLOT_COLS - 1, Math.floor((onWall(x, z).a - EDGE) / TAG_M)));
/** The place a new tag gets: the empty one nearest to where one stands, the one at eye height first (0 on a full wall: the server gives it the oldest's). */
export const slotFor = (tags: readonly Pick<Tag, 'slot'>[], x: number, z: number) => Math.max(0, freeSlot(tags, columnAt(x, z) + SLOT_COLS * (SLOT_ROWS - 1)));
/** The tags before one, the upper first. */
export const tagsAt = <T extends Pick<Tag, 'slot'>>(tags: readonly T[], x: number, z: number): T[] =>
    tags.filter((t) => t.slot % SLOT_COLS === columnAt(x, z)).sort((a, b) => b.slot - a.slot);
