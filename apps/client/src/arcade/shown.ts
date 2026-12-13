// Whether an arcade's inside is drawn and its screens and people run (pure, tested in shown.test.ts):
// as a pub's room (hall/room.ts, `roomShows`), only where one can look into it. To those inside; from
// outside only before its front (its open doors), at about its floor's height (not from its roof, a
// tower or the sky), within REACH of its door. From behind it, beside it, or far off it costs nothing.
// Its machines are loaded a little before they show, and let go only far off.

/** Drawn within this far of the door (m), from before its front. */
export const REACH = 60;
/** Loaded within this far (m): a step ahead of showing, so the first look in finds it made. */
export const LOAD = 85;
/** Let go beyond this far (m) from the door, when nobody is inside. */
export const DROP = 150;
/** How far below or above its floor (m) one can still look in through its doors. */
export const BELOW = 3, ABOVE = 8;

export type ArcadeDoor = { x: number; z: number; yaw: number };

/** Where the player is, seen from an arcade: how far from its door, how far out before its front (m,
 *  negative behind the door's line), how far above its floor, and whether inside it. */
export type ArcadeSight = { distance: number; front: number; up: number; inside: boolean };

/** Where (x, y, z) is from an arcade whose door is `door` (its yaw faces in) and floor `floor`. */
export function sightOf(door: ArcadeDoor, floor: number, x: number, y: number, z: number, inside: boolean): ArcadeSight {
    const dx = x - door.x, dz = z - door.z;
    // the door's yaw faces in: out of the front is (sin yaw, cos yaw)
    return { distance: Math.hypot(dx, dz), front: dx * Math.sin(door.yaw) + dz * Math.cos(door.yaw), up: y - floor, inside };
}

/** Whether it is drawn (or, with `reach` LOAD, made): `shown` is let be until a little farther off, so it doesn't flicker on the line. */
export function arcadeShows(at: ArcadeSight, shown: boolean, reach = REACH): boolean {
    if (at.inside) return true;
    if (at.front < -1.5 || at.up < -BELOW || at.up > ABOVE) return false;
    return at.distance < (shown ? reach * 1.15 : reach);
}
