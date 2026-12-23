// When the refuse truck is in anybody's way. Pure, tested in refuse.test.ts.
import { TRUCK, TRUCK_WIDTH } from '@elmhood/protocol';

/** A player is this wide, half of it, with a little to spare (m). */
const BODY = 0.45;

/** Is (px, pz) in the truck that stands at (x, z) facing `yaw`, or right by its side? */
export function inside(x: number, z: number, yaw: number, px: number, pz: number): boolean {
    const dx = px - x, dz = pz - z, s = Math.sin(yaw), c = Math.cos(yaw);
    return Math.abs(dx * c - dz * s) < TRUCK_WIDTH / 2 + BODY && Math.abs(dx * s + dz * c) < TRUCK / 2 + BODY;
}

/**
 * Is it solid to this player? Not while it backs: a blind street has a fence or a wall at the end of it, and nobody is to be
 * pressed against that, nor by its nose as that swings round. It goes through whoever stays there, beeping. And it becomes
 * solid again only once they are out of it.
 */
export const solidTo = (backs: boolean, x: number, z: number, yaw: number, px: number, pz: number, was: boolean): boolean =>
    !backs && (was || !inside(x, z, yaw, px, pz));
