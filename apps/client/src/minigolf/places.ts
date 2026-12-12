// The courses tiles declare (town/tiles/<id>/minigolf.ts), found by path like their halls, and
// where each one is entered: for the town map, which shows them and jumps to their doors.
import type { GenTile } from '@elmhood/town-kit';
import type { CourseModule } from './course.ts';

const modules = import.meta.glob<CourseModule['course']>('../../../../town/tiles/*/minigolf.ts', { import: 'course', eager: true });

/** Each tile's course maker, by tile id. */
export const coursesByTile = new Map<string, CourseModule['course']>();
for (const [p, f] of Object.entries(modules)) coursesByTile.set(p.match(/tiles\/([^/]+)\/minigolf\.ts$/)?.[1] ?? '', f);

/** A course on the map: its name, and the spot before its door (facing it) a jump lands on. */
export type CourseSpot = { id: string; name: string; x: number; z: number; yaw: number };

/** Every course's door. A course's place doesn't need its tile's data (only its drawing does). */
export const COURSE_SPOTS: CourseSpot[] = [...coursesByTile].flatMap(([id, fn]) => {
    const c = fn({ id } as GenTile), room = c?.room;
    const door = c?.passages.find((p) => !room || p.y > room.ceilingY);
    if (!c || !door) return [];
    const e = c.entrance;
    const yaw = e ? Math.atan2(door.x - e.x, door.z - e.z) : 0;   // facing the door: forward (−sin, −cos) points from the spot to it
    return [{ id: c.id, name: c.name, x: door.x, z: door.z, yaw }];
});
