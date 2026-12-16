// Where a jump puts one down once the ground there has loaded (Player.tsx): on the ground, or on a
// room's floor beside what stands in it. Everything about the room is asked for now, not when the jump
// was sent: a hall's floor is known only with its tile, and the house is solid only a moment after.
// Pure, tested.
import type { Hall } from '../hall/types.ts';
import { floorOver, roomAt, wayOut } from '../hall/geom.ts';
import { offFurniture } from '../map/landing.ts';

/** A floor to land on: its height, or where to ask for it when one lands (a hall whose tile isn't here yet). */
export type FloorY = number | (() => number);

/** How long a jump into a room waits for its house to be solid (s), before one is put before its door. */
export const ROOM_WAIT = 10;

export type Jump = { x: number; z: number; yaw: number; y?: FloorY; waited?: number };
export type Landed = { x: number; y: number; z: number; yaw: number };

/** Where jump `t` lands, or null: not yet. `ground`: the height there; `clear`: whether one can stand
 *  with the feet at (x, y, z) (PlayerBody.clearAt); `dt`: the time since it was last asked (s). */
export function landJump(t: Jump, ground: number, halls: readonly Hall[], clear: (x: number, y: number, z: number) => boolean, standAt: (x: number, z: number) => number | null, dt: number): Landed | null {
    const room = (typeof t.y === 'function' ? t.y() : t.y) ?? floorOver(halls, t.x, t.z, ground);
    if (room == null) return { x: t.x, y: ground, z: t.z, yaw: t.yaw };
    // a room's furniture isn't in the tiles' data: on a table or in a machine, beside it instead
    // (the body would be pushed up onto it). As high as the body is put (0.3 m up)
    const off = offFurniture(room, t.x, t.z, (px, pz) => clear(px, room + 0.3, pz));
    if (off) return { x: off.x, y: room, z: off.z, yaw: t.yaw };
    // no floor to stand on: the house (its building.tsx) is made solid after the ground
    t.waited = (t.waited ?? 0) + dt;
    if (t.waited < ROOM_WAIT) return null;
    // nothing near is free: out by the room's door, on the ground
    const w = roomAt(halls, t.x, room, t.z), o = w && wayOut(w), g = o && standAt(o.x, o.z);
    return o && g != null ? { x: o.x, y: g, z: o.z, yaw: o.yaw } : { x: t.x, y: room, z: t.z, yaw: t.yaw };
}
